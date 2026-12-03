from django.urls import path

from .views import LoginView, LogoutView, MeView, SignupView, SuggestUsernameView

urlpatterns = [
    path("signup/", SignupView.as_view(), name="signup"),
    path("login/", LoginView.as_view(), name="login"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("suggest-username/", SuggestUsernameView.as_view(), name="suggest-username"),
    path("me/", MeView.as_view(), name="me"),
]
