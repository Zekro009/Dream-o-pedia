from django.contrib import admin

from .models import Category, Comment, Report, Thread


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "position"]
    prepopulated_fields = {"slug": ["name"]}


@admin.action(description="Remove (hide as [removed])")
def remove(modeladmin, request, queryset):
    queryset.update(is_removed=True)


@admin.action(description="Restore")
def restore(modeladmin, request, queryset):
    queryset.update(is_removed=False)


@admin.register(Thread)
class ThreadAdmin(admin.ModelAdmin):
    list_display = ["title", "category", "author", "is_anonymous", "score", "is_locked", "is_removed", "is_deleted", "created_at"]
    list_filter = ["category", "is_locked", "is_removed", "is_deleted"]
    search_fields = ["title", "body", "author__username"]
    actions = [remove, restore]


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ["__str__", "author", "thread", "dream", "score", "is_removed", "is_deleted", "created_at"]
    list_filter = ["is_removed", "is_deleted"]
    search_fields = ["body", "author__username"]
    raw_id_fields = ["thread", "dream", "parent"]
    actions = [remove, restore]


@admin.action(description="Mark resolved")
def resolve(modeladmin, request, queryset):
    queryset.update(resolved=True)


@admin.register(Report)
class ReportAdmin(admin.ModelAdmin):
    list_display = ["reason", "thread", "comment", "dream", "reporter", "resolved", "created_at"]
    list_filter = ["resolved", "reason"]
    raw_id_fields = ["thread", "comment", "dream"]
    actions = [resolve]
