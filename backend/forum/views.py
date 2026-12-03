from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import mixins, permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from dreams.models import Dream

from .models import Category, Comment, CommentVote, Thread, ThreadVote
from .serializers import CategorySerializer, CommentSerializer, ReportSerializer, ThreadSerializer


class IsAuthorOrReadOnly(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS or getattr(view, "action", "") == "vote":
            return True
        return obj.author_id == request.user.id and not obj.is_hidden


class ThrottledWritesMixin:
    """Rate-limit creating content; reads are never throttled."""

    throttle_classes = [ScopedRateThrottle]

    def get_throttles(self):
        scope = {"create": self.create_scope, "vote": "votes"}.get(self.action)
        if not scope:
            return []
        self.throttle_scope = scope
        return super().get_throttles()


class VoteMixin:
    vote_model = None
    vote_field = None

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated])
    def vote(self, request, pk=None):
        obj = self.get_object()
        if obj.is_hidden:
            return Response({"detail": "You can't vote on deleted content."}, status=400)
        try:
            value = int(request.data.get("value"))
        except (TypeError, ValueError):
            value = None
        if value not in (-1, 0, 1):
            return Response({"value": ["Must be 1, -1 or 0."]}, status=400)
        lookup = {"user": request.user, self.vote_field: obj}
        if value == 0:
            self.vote_model.objects.filter(**lookup).delete()
        else:
            self.vote_model.objects.update_or_create(**lookup, defaults={"value": value})
        obj.refresh_score()
        return Response({"score": obj.score, "my_vote": value})

    def my_votes(self, ids):
        user = self.request.user
        if not user.is_authenticated:
            return {}
        rows = self.vote_model.objects.filter(user=user, **{f"{self.vote_field}_id__in": ids})
        return {getattr(r, f"{self.vote_field}_id"): r.value for r in rows}

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["my_votes"] = getattr(self, "_my_votes", {})
        return ctx

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        items = page if page is not None else list(queryset)
        self._my_votes = self.my_votes([o.id for o in items])
        serializer = self.get_serializer(items, many=True)
        if page is not None:
            return self.get_paginated_response(serializer.data)
        return Response(serializer.data)

    def retrieve(self, request, *args, **kwargs):
        obj = self.get_object()
        self._my_votes = self.my_votes([obj.id])
        return Response(self.get_serializer(obj).data)

    def perform_destroy(self, instance):
        # Soft delete keeps the replies underneath readable, like Reddit.
        instance.is_deleted = True
        instance.save(update_fields=["is_deleted"])


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None
    lookup_field = "slug"

    def get_queryset(self):
        return Category.objects.annotate(
            thread_count=Count("threads", filter=Q(threads__is_removed=False, threads__is_deleted=False))
        ).order_by("position", "name")


SORTS = {"hot": ["-hot"], "new": ["-created_at"], "top": ["-score", "-created_at"]}


class ThreadViewSet(ThrottledWritesMixin, VoteMixin, viewsets.ModelViewSet):
    """
    Forum threads. List parameters: category=<slug>, sort=hot|new|top, q=<text>.
    """

    serializer_class = ThreadSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsAuthorOrReadOnly]
    vote_model = ThreadVote
    vote_field = "thread"
    create_scope = "threads"

    def get_queryset(self):
        qs = (
            Thread.objects.select_related("author", "category")
            .annotate(comment_count=Count("comments", filter=Q(comments__is_removed=False, comments__is_deleted=False)))
        )
        if self.action == "list":
            qs = qs.filter(is_removed=False, is_deleted=False)
            params = self.request.query_params
            if category := params.get("category"):
                qs = qs.filter(category__slug=category)
            if q := params.get("q"):
                qs = qs.filter(Q(title__icontains=q) | Q(body__icontains=q))
            qs = qs.order_by(*SORTS.get(params.get("sort"), SORTS["hot"]))
        return qs

    def perform_create(self, serializer):
        thread = serializer.save(author=self.request.user)
        ThreadVote.objects.create(user=self.request.user, thread=thread, value=1)
        thread.refresh_score()


class CommentViewSet(ThrottledWritesMixin, VoteMixin, viewsets.ModelViewSet):
    """
    Comments on a thread or a dream. List with ?thread=<id> or ?dream=<id>
    (and optionally sort=top|new). Returns every comment in the discussion as a
    flat list with parent ids; the client builds the tree.
    """

    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsAuthorOrReadOnly]
    pagination_class = None
    vote_model = CommentVote
    vote_field = "comment"
    create_scope = "comments"

    def visible_dreams(self):
        user = self.request.user
        visible = Q(visibility__in=[Dream.Visibility.PUBLIC, Dream.Visibility.ANONYMOUS])
        if user.is_authenticated:
            visible |= Q(user=user)
        return Dream.objects.filter(visible)

    def get_queryset(self):
        qs = Comment.objects.select_related("author", "thread", "dream").filter(
            Q(thread__isnull=False, thread__is_removed=False) | Q(dream__in=self.visible_dreams())
        )
        if self.action == "list":
            params = self.request.query_params
            if thread := params.get("thread"):
                qs = qs.filter(thread_id=thread)
            elif dream := params.get("dream"):
                qs = qs.filter(dream_id=dream)
            else:
                return qs.none()
            if params.get("sort") == "new":
                qs = qs.order_by("-created_at")
        return qs

    def perform_create(self, serializer):
        dream = serializer.validated_data.get("dream")
        if dream and not self.visible_dreams().filter(pk=dream.pk).exists():
            raise serializers.ValidationError({"dream": ["Dream not found."]})
        comment = serializer.save(author=self.request.user)
        CommentVote.objects.create(user=self.request.user, comment=comment, value=1)
        comment.refresh_score()


class ReportViewSet(mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = ReportSerializer
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "reports"

    def perform_create(self, serializer):
        serializer.save(reporter=self.request.user)

    def create(self, request, *args, **kwargs):
        super().create(request, *args, **kwargs)
        return Response({"detail": "Thanks, a moderator will take a look."}, status=status.HTTP_201_CREATED)
