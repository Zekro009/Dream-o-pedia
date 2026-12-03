from django.contrib import admin

from .models import Dream, Emotion, Tag


@admin.register(Dream)
class DreamAdmin(admin.ModelAdmin):
    list_display = ["title", "user", "dream_date", "visibility", "research_consent", "created_at"]
    list_filter = ["visibility", "is_lucid", "is_nightmare", "is_recurring", "sleep_type"]
    search_fields = ["title", "content", "user__username"]
    filter_horizontal = ["emotions", "tags"]


admin.site.register(Emotion)
admin.site.register(Tag)
