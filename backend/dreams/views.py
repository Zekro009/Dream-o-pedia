from django.db.models import Count, Q
from rest_framework import permissions, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from django.db.models import Prefetch

from .classifier import CATEGORIES
from .models import Dream, DreamTheme, Emotion, Tag, Theme
from .serializers import DreamSerializer
from .tidy import tidy_available


class IsOwnerOrReadOnly(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        return request.method in permissions.SAFE_METHODS or obj.user_id == request.user.id


class DreamViewSet(viewsets.ModelViewSet):
    """
    Anyone can read public and anonymous dreams. Signing in is needed to post,
    and only the author can edit or delete a dream or see their private ones.

    Query parameters for the list:
      q=<text>         search title and content
      tag=<name>       dreams with this tag
      emotion=<code>   dreams with this emotion
      theme=<slug>     dreams where this theme was detected
      type=lucid|nightmare|recurring
      sleep_type=night|nap
      mine=true        only my dreams (including private)
    """

    serializer_class = DreamSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]

    def get_queryset(self):
        user = self.request.user
        visible = Q(visibility__in=[Dream.Visibility.PUBLIC, Dream.Visibility.ANONYMOUS])
        if user.is_authenticated:
            visible |= Q(user=user)
        qs = (
            Dream.objects.filter(visible, audience=Dream.Audience.ADULT)
            .select_related("user")
            .annotate(
                comment_count=Count(
                    "comments",
                    filter=Q(comments__is_removed=False, comments__is_deleted=False),
                    distinct=True,
                )
            )
            .prefetch_related(
                "emotions",
                "tags",
                Prefetch("dream_themes", queryset=DreamTheme.objects.select_related("theme").order_by("theme__group", "theme__name")),
            )
        )

        params = self.request.query_params
        if params.get("mine") == "true" and user.is_authenticated:
            qs = qs.filter(user=user)
        if q := params.get("q"):
            qs = qs.filter(Q(title__icontains=q) | Q(content__icontains=q))
        if tag := params.get("tag"):
            qs = qs.filter(tags__name=tag)
        if theme := params.get("theme"):
            qs = qs.filter(dream_themes__theme__slug=theme, dream_themes__rejected=False)
        if emotion := params.get("emotion"):
            qs = qs.filter(emotions__code=emotion)
        dream_type = params.get("type")
        if dream_type in {"lucid", "nightmare", "recurring"}:
            qs = qs.filter(**{f"is_{dream_type}": True})
        if sleep_type := params.get("sleep_type"):
            qs = qs.filter(sleep_type=sleep_type)
        return qs.distinct().order_by("-created_at")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user, audience=Dream.Audience.ADULT)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def dream_options(request):
    """Choices the frontend needs to build the post form and filters."""
    popular_tags = (
        Tag.objects.filter(dreams__visibility__in=["public", "anonymous"])
        .annotate(n=Count("dreams"))
        .order_by("-n")[:20]
    )
    return Response(
        {
            "emotions": [{"code": e.code, "label": e.label} for e in Emotion.objects.all()],
            "sleep_types": [{"code": c, "label": l} for c, l in Dream.SleepType.choices],
            "visibility": [{"code": c, "label": l} for c, l in Dream.Visibility.choices],
            "popular_tags": [t.name for t in popular_tags],
            "themes": theme_counts(),
            "tidy_available": tidy_available(),
        }
    )


def theme_counts():
    """All themes, grouped, with how many public/anonymous dreams have each."""
    counts = dict(
        Theme.objects.filter(
            dreamtheme__rejected=False,
            dreamtheme__dream__visibility__in=["public", "anonymous"],
        )
        .annotate(n=Count("dreamtheme"))
        .values_list("slug", "n")
    )
    return [
        {"slug": c.slug, "name": c.name, "group": c.group, "count": counts.get(c.slug, 0)}
        for c in CATEGORIES
    ]
