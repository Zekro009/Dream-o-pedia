import re

from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers

from .models import MINIMUM_AGE, Profile, age_on


class SignupSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    date_of_birth = serializers.DateField()
    gender = serializers.ChoiceField(choices=Profile.Gender.choices, required=False, allow_blank=True)
    country = serializers.CharField(max_length=100, required=False, allow_blank=True)
    accept_terms = serializers.BooleanField()

    def validate_username(self, value):
        value = value.strip()
        if not re.fullmatch(r"[A-Za-z0-9_.-]{3,30}", value):
            raise serializers.ValidationError(
                "Use 3–30 letters, numbers, dots, dashes or underscores (no spaces)."
            )
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("This username is taken.")
        return value

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value.lower()

    def validate_date_of_birth(self, value):
        age = age_on(value)
        if age < 0 or age > 120:
            raise serializers.ValidationError("Please enter a valid date of birth.")
        if age < MINIMUM_AGE:
            raise serializers.ValidationError(
                f"You must be at least {MINIMUM_AGE} to create an account. "
                "Anyone can still read dreams without an account."
            )
        return value

    def validate_accept_terms(self, value):
        if not value:
            raise serializers.ValidationError("You must accept the community guidelines.")
        return value

    def validate(self, attrs):
        validate_password(attrs["password"], User(username=attrs["username"], email=attrs["email"]))
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"],
        )
        Profile.objects.create(
            user=user,
            date_of_birth=validated_data["date_of_birth"],
            gender=validated_data.get("gender", ""),
            country=validated_data.get("country", ""),
        )
        return user


class MeSerializer(serializers.ModelSerializer):
    gender = serializers.CharField(source="profile.gender", allow_blank=True, required=False)
    country = serializers.CharField(source="profile.country", allow_blank=True, required=False)
    bio = serializers.CharField(source="profile.bio", allow_blank=True, required=False)
    age_range = serializers.CharField(source="profile.age_range", read_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "gender", "country", "bio", "age_range"]
        read_only_fields = ["id", "username", "email"]

    def validate_gender(self, value):
        if value and value not in Profile.Gender.values:
            raise serializers.ValidationError("Invalid choice.")
        return value

    def update(self, instance, validated_data):
        for field, value in validated_data.get("profile", {}).items():
            setattr(instance.profile, field, value)
        instance.profile.save()
        return instance
