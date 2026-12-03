from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from rest_framework import generics, permissions, status
from rest_framework.authtoken.models import Token
from rest_framework.response import Response
from rest_framework.views import APIView

from .pseudonyms import random_pseudonym
from .serializers import MeSerializer, SignupSerializer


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
