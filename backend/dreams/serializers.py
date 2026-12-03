from django.utils import timezone
from django.utils.text import slugify
from rest_framework import serializers

from .models import Dream, DreamTheme, Emotion, Tag
from .themes import apply_themes

MAX_TAGS = 10


class DreamSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    is_owner = serializers.SerializerMethodField()
    emotions = serializers.SlugRelatedField(
        many=True, slug_field="code", queryset=Emotion.objects.all(), required=False
    )
    tags = serializers.ListField(
        child=serializers.CharField(max_length=50), required=False, write_only=True
    )
    tag_names = serializers.SerializerMethodField()
    comment_count = serializers.IntegerField(read_only=True, default=0)
    themes = serializers.SerializerMethodField()
    rejected_themes = serializers.ListField(
        child=serializers.SlugField(), required=False, write_only=True
    )

    class Meta:
        model = Dream
        fields = [
            "id", "title", "content", "author", "is_owner",
            "dream_date", "sleep_type", "bedtime", "wake_time", "sleep_quality",
            "is_lucid", "is_nightmare", "is_recurring", "vividness",
            "emotions", "tags", "tag_names",
            "themes", "rejected_themes",
            "visibility", "research_consent", "comment_count",
            "created_at", "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]

    def get_author(self, obj):
        if obj.visibility == Dream.Visibility.ANONYMOUS:
            return None
        return obj.user.username

    def get_is_owner(self, obj):
        request = self.context.get("request")
        return bool(request and request.user.is_authenticated and obj.user_id == request.user.id)

    def get_themes(self, obj):
        """Detected themes. The owner also sees the ones they rejected."""
        is_owner = self.get_is_owner(obj)
        return [
            {
                "slug": dt.theme.slug,
                "name": dt.theme.name,
                "group": dt.theme.group,
                **({"matches": dt.matches, "rejected": dt.rejected} if is_owner else {}),
            }
            for dt in obj.dream_themes.all()
            if is_owner or not dt.rejected
        ]

    def _set_rejected(self, dream, slugs):
        if slugs is None:
            return
        for dt in dream.dream_themes.select_related("theme"):
            rejected = dt.theme.slug in slugs
            if dt.rejected != rejected:
                dt.rejected = rejected
                dt.save(update_fields=["rejected"])

    def get_tag_names(self, obj):
        return [t.name for t in obj.tags.all()]

    def to_representation(self, obj):
        data = super().to_representation(obj)
        # Consent and privacy settings are only shown to the owner.
        if not data["is_owner"]:
            data.pop("research_consent", None)
        return data

    def validate_dream_date(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("The dream date can't be in the future.")
        return value

    def validate_tags(self, value):
        cleaned = []
        for raw in value:
            name = slugify(raw)[:50]
            if name and name not in cleaned:
                cleaned.append(name)
        if len(cleaned) > MAX_TAGS:
            raise serializers.ValidationError(f"Use at most {MAX_TAGS} tags.")
        return cleaned

    def _set_tags(self, dream, names):
        dream.tags.set([Tag.objects.get_or_create(name=n)[0] for n in names])

    def create(self, validated_data):
        tags = validated_data.pop("tags", [])
        rejected = validated_data.pop("rejected_themes", None)
        dream = super().create(validated_data)
        self._set_tags(dream, tags)
        apply_themes(dream)
        self._set_rejected(dream, rejected)
        return dream

    def update(self, instance, validated_data):
        tags = validated_data.pop("tags", None)
        rejected = validated_data.pop("rejected_themes", None)
        text_changed = any(k in validated_data for k in ("title", "content"))
        dream = super().update(instance, validated_data)
        if tags is not None:
            self._set_tags(dream, tags)
        if text_changed:
            apply_themes(dream)
        self._set_rejected(dream, rejected)
        return dream
