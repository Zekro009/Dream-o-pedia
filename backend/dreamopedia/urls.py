from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from dreams.views import DreamViewSet, dream_options

router = DefaultRouter()
router.register(r"dreams", DreamViewSet, basename="dream")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/dream-options/", dream_options, name="dream-options"),
    path("api/", include(router.urls)),
]
