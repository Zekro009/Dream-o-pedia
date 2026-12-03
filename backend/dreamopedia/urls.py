from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from dreams.views import DreamViewSet, dream_options
from forum.views import CategoryViewSet, CommentViewSet, ReportViewSet, ThreadViewSet

router = DefaultRouter()
router.register(r"dreams", DreamViewSet, basename="dream")
router.register(r"forum/categories", CategoryViewSet, basename="category")
router.register(r"forum/threads", ThreadViewSet, basename="thread")
router.register(r"comments", CommentViewSet, basename="comment")
router.register(r"reports", ReportViewSet, basename="report")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/dream-options/", dream_options, name="dream-options"),
    path("api/", include(router.urls)),
]
