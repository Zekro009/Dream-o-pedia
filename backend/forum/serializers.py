from django.utils import timezone
from rest_framework import serializers

from dreams.models import Dream

from .models import Category, Comment, Report, Thread

DELETED, REMOVED = "[deleted]", "[removed]"


class CategorySerializer(serializers.ModelSerializer):
    thread_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Category
        fields = ["slug", "name", "description", "thread_count"]


class ContentSerializerMixin(serializers.Serializer):
    """Author display, ownership, the viewer's vote, and hiding deleted content."""

    author = serializers.SerializerMethodField()
    is_owner = serializers.SerializerMethodField()
    my_vote = serializers.SerializerMethodField()

    def _viewer(self):
        request = self.context.get("request")
        return request.user if request and request.user.is_authenticated else None

    def get_author(self, obj):
        if obj.is_hidden or obj.is_anonymous:
            return None
        return obj.author.username

    def get_is_owner(self, obj):
        viewer = self._viewer()
        return bool(viewer and obj.author_id == viewer.id and not obj.is_hidden)

    def get_my_vote(self, obj):
        return self.context.get("my_votes", {}).get(obj.id, 0)

    def hide_if_needed(self, obj, data, fields):
        if obj.is_hidden:
            for f in fields:
                data[f] = REMOVED if obj.is_removed else DELETED
        return data


class ThreadSerializer(ContentSerializerMixin, serializers.ModelSerializer):
    category = serializers.SlugRelatedField(slug_field="slug", queryset=Category.objects.all())
    category_name = serializers.CharField(source="category.name", read_only=True)
    comment_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Thread
        fields = [
            "id", "category", "category_name", "title", "body", "author", "is_owner",
            "is_anonymous", "score", "my_vote", "comment_count", "is_locked",
            "created_at", "edited_at",
        ]
        read_only_fields = ["score", "is_locked", "created_at", "edited_at"]

    def get_fields(self):
        fields = super().get_fields()
        if self.instance is not None and not isinstance(self.instance, list):
            # Category and anonymity are fixed once posted.
            fields["category"].read_only = True
            fields["is_anonymous"].read_only = True
        return fields

    def to_representation(self, obj):
        return self.hide_if_needed(obj, super().to_representation(obj), ["body"])

    def update(self, instance, validated_data):
        validated_data["edited_at"] = timezone.now()
        return super().update(instance, validated_data)


class CommentSerializer(ContentSerializerMixin, serializers.ModelSerializer):
    is_op = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = [
            "id", "thread", "dream", "parent", "body", "author", "is_owner", "is_op",
            "is_anonymous", "score", "my_vote", "created_at", "edited_at",
        ]
        read_only_fields = ["score", "created_at", "edited_at"]
        extra_kwargs = {
            "thread": {"required": False},
            "dream": {"required": False},
            "parent": {"required": False},
        }

    def get_fields(self):
        fields = super().get_fields()
        if self.instance is not None:
            for f in ["thread", "dream", "parent", "is_anonymous"]:
                fields[f].read_only = True
        return fields

    def get_is_op(self, obj):
        return not obj.is_hidden and obj.is_by_original_poster()

    def to_representation(self, obj):
        return self.hide_if_needed(obj, super().to_representation(obj), ["body"])

    def validate_body(self, value):
        if not value.strip():
            raise serializers.ValidationError("Write something first.")
        return value

    def validate(self, attrs):
        if self.instance is not None:
            return attrs
        thread, dream, parent = attrs.get("thread"), attrs.get("dream"), attrs.get("parent")
        if bool(thread) == bool(dream):
            raise serializers.ValidationError("A comment must belong to one thread or one dream.")
        if thread and (thread.is_locked or thread.is_hidden):
            raise serializers.ValidationError("This thread is closed for comments.")
        if dream and dream.visibility == Dream.Visibility.PRIVATE:
            raise serializers.ValidationError("Private dreams can't be commented on.")
        if parent:
            if parent.thread_id != getattr(thread, "id", None) or parent.dream_id != getattr(dream, "id", None):
                raise serializers.ValidationError("You can only reply within the same discussion.")
            if parent.is_hidden:
                raise serializers.ValidationError("You can't reply to a deleted comment.")
        return attrs

    def create(self, validated_data):
        user = validated_data["author"]
        thread, dream = validated_data.get("thread"), validated_data.get("dream")
        # Protect anonymity: when the original poster of an anonymous dream or
        # thread replies in it, their pen name must not appear next to "OP".
        op_is_anonymous = (
            (thread and thread.is_anonymous and thread.author_id == user.id)
            or (dream and dream.visibility == Dream.Visibility.ANONYMOUS and dream.user_id == user.id)
        )
        if op_is_anonymous:
            validated_data["is_anonymous"] = True
        return super().create(validated_data)

    def update(self, instance, validated_data):
        validated_data["edited_at"] = timezone.now()
        return super().update(instance, validated_data)


class ReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = Report
        fields = ["id", "thread", "comment", "dream", "reason", "details"]

    def validate(self, attrs):
        targets = [attrs.get(k) for k in ("thread", "comment", "dream")]
        if sum(t is not None for t in targets) != 1:
            raise serializers.ValidationError("Report exactly one thread, comment or dream.")
        return attrs
