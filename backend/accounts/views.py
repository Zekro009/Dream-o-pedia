import logging
import os

from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework.throttling import ScopedRateThrottle
from rest_framework import generics, permissions, status
from rest_framework.authtoken.models import Token
from rest_framework.response import Response
from rest_framework.views import APIView

from .pseudonyms import random_pseudonym
from .emails import EmailError, send_email
from .serializers import MeSerializer, SignupSerializer

logger = logging.getLogger(__name__)


def _auth_response(user, status_code=status.HTTP_200_OK):
    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "user": MeSerializer(user).data}, status=status_code)


class SignupView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = SignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return _auth_response(user, status.HTTP_201_CREATED)


class LoginView(APIView):
    """Log in with username or email plus password."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        identifier = (request.data.get("username") or "").strip()
        password = request.data.get("password") or ""
        if "@" in identifier:
            match = User.objects.filter(email__iexact=identifier).first()
            identifier = match.username if match else identifier
        user = authenticate(username=identifier, password=password)
        if user is None:
            return Response(
                {"detail": "Incorrect username/email or password."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return _auth_response(user)


class LogoutView(APIView):
    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = MeSerializer

    def get_object(self):
        return self.request.user

    def destroy(self, request, *args, **kwargs):
        """Permanently delete the account and all its dreams. Requires the password."""
        if not request.user.check_password(request.data.get("password") or ""):
            return Response(
                {"password": ["Incorrect password."]}, status=status.HTTP_400_BAD_REQUEST
            )
        request.user.delete()  # cascades to profile, dreams and token
        return Response(status=status.HTTP_204_NO_CONTENT)


class SuggestUsernameView(APIView):
    """Suggest a random, unused pseudonym for sign-up."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        for _ in range(20):
            name = random_pseudonym()
            if not User.objects.filter(username__iexact=name).exists():
                return Response({"username": name})
        return Response({"username": ""})


def _frontend_url():
    return os.getenv("FRONTEND_URL", "http://localhost:3000").rstrip("/")


class PasswordResetRequestView(APIView):
    """
    Email a password-reset link. Always answers the same way, so it can't be
    used to find out whether an email address has an account.
    """

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        email = (request.data.get("email") or "").strip()
        user = User.objects.filter(email__iexact=email, is_active=True).first() if email else None
        if user and user.has_usable_password():
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f"{_frontend_url()}/reset-password/{uid}/{token}"
            text = (
                f"Hi {user.username},\n\n"
                "Someone (hopefully you) asked to reset your Dream-o-pedia password.\n"
                f"Choose a new password here:\n\n{link}\n\n"
                "This link works once and expires in 3 days. If you didn't ask for this, "
                "you can ignore this email; your password won't change.\n\n"
                "Dream-o-pedia"
            )
            try:
                send_email(user.email, "Reset your Dream-o-pedia password", text)
            except EmailError:
                logger.exception("Could not send password reset email")
                return Response(
                    {"detail": "We couldn't send the email right now. Please try again later."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
        return Response(
            {"detail": "If an account uses that email, a reset link is on its way."}
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        invalid = Response(
            {"detail": "This reset link is invalid or has expired. Please request a new one."},
            status=status.HTTP_400_BAD_REQUEST,
        )
        try:
            uid = force_str(urlsafe_base64_decode(request.data.get("uid") or ""))
            user = User.objects.get(pk=uid, is_active=True)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            return invalid
        if not default_token_generator.check_token(user, request.data.get("token") or ""):
            return invalid
        password = request.data.get("new_password") or ""
        try:
            validate_password(password, user)
        except ValidationError as e:
            return Response({"new_password": list(e.messages)}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(password)
        user.save()
        Token.objects.filter(user=user).delete()  # sign out everywhere
        return _auth_response(user)


class ChangePasswordView(APIView):
    def post(self, request):
        user = request.user
        if not user.check_password(request.data.get("current_password") or ""):
            return Response({"current_password": ["Incorrect password."]}, status=status.HTTP_400_BAD_REQUEST)
        password = request.data.get("new_password") or ""
        try:
            validate_password(password, user)
        except ValidationError as e:
            return Response({"new_password": list(e.messages)}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(password)
        user.save()
        Token.objects.filter(user=user).delete()  # sign out other devices
        return _auth_response(user)
