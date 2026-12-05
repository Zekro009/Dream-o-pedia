from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from dreams.tidy import tidy_dream
from dreams.views import DreamViewSet, dream_options
from dreamopedia.sitemap import sitemap
from forum.views import CategoryViewSet, CommentViewSet, ReportViewSet, ThreadViewSet

router = DefaultRouter()
router.register(r"dreams", DreamViewSet, basename="dream")
router.register(r"forum/categories", CategoryViewSet, basename="category")
router.register(r"forum/threads", ThreadViewSet, basename="thread")
router.register(r"comments", CommentViewSet, basename="comment")
router.register(r"reports", ReportViewSet, basename="report")

def health(request):
    """Used by the host to check the app is up (and to wake it on the free plan)."""
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("api/health/", health, name="health"),
    path("api/sitemap.xml", sitemap, name="sitemap"),
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/dream-options/", dream_options, name="dream-options"),
    path("api/dreams/tidy/", tidy_dream, name="dream-tidy"),
    path("api/", include(router.urls)),
]
