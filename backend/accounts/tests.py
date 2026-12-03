from datetime import date

from rest_framework.test import APITestCase


def years_ago(n, extra_days=0):
    today = date.today()
    try:
        d = today.replace(year=today.year - n)
    except ValueError:  # 29 Feb
        d = today.replace(year=today.year - n, day=28)
    return date.fromordinal(d.toordinal() + extra_days)


SIGNUP = {
    "username": "luna",
    "email": "luna@example.com",
    "password": "a-Strong-pass-123",
    "accept_terms": True,
}


class SignupTests(APITestCase):
    def test_adult_can_sign_up_and_gets_token(self):
        r = self.client.post("/api/auth/signup/", {**SIGNUP, "date_of_birth": years_ago(25)})
        self.assertEqual(r.status_code, 201, r.data)
        self.assertIn("token", r.data)
        self.assertEqual(r.data["user"]["age_range"], "25-34")

    def test_exactly_eighteen_today_is_allowed(self):
        r = self.client.post("/api/auth/signup/", {**SIGNUP, "date_of_birth": years_ago(18)})
        self.assertEqual(r.status_code, 201, r.data)

    def test_under_eighteen_is_rejected(self):
        r = self.client.post(
            "/api/auth/signup/", {**SIGNUP, "date_of_birth": years_ago(18, extra_days=1)}
        )
        self.assertEqual(r.status_code, 400)
        self.assertIn("date_of_birth", r.data)

    def test_terms_must_be_accepted(self):
        r = self.client.post(
            "/api/auth/signup/",
            {**SIGNUP, "accept_terms": False, "date_of_birth": years_ago(30)},
        )
        self.assertEqual(r.status_code, 400)

    def test_weak_password_rejected(self):
        r = self.client.post(
            "/api/auth/signup/",
            {**SIGNUP, "password": "12345678", "date_of_birth": years_ago(30)},
        )
        self.assertEqual(r.status_code, 400)

    def test_duplicate_email_rejected(self):
        self.client.post("/api/auth/signup/", {**SIGNUP, "date_of_birth": years_ago(30)})
        r = self.client.post(
            "/api/auth/signup/",
            {**SIGNUP, "username": "other", "date_of_birth": years_ago(30)},
        )
        self.assertEqual(r.status_code, 400)
        self.assertIn("email", r.data)


    def test_username_cannot_be_an_email_or_contain_spaces(self):
        for bad in ["luna@example.com", "Luna Sharma", "ab"]:
            r = self.client.post(
                "/api/auth/signup/",
                {**SIGNUP, "username": bad, "date_of_birth": years_ago(30)},
            )
            self.assertEqual(r.status_code, 400, bad)
            self.assertIn("username", r.data)

    def test_suggest_username(self):
        r = self.client.get("/api/auth/suggest-username/")
        self.assertEqual(r.status_code, 200)
        self.assertRegex(r.data["username"], r"^[A-Za-z]+\d{3}$")


class LoginTests(APITestCase):
    def setUp(self):
        self.client.post("/api/auth/signup/", {**SIGNUP, "date_of_birth": years_ago(30)})

    def test_login_with_username_or_email(self):
        for ident in ["luna", "LUNA@example.com"]:
            r = self.client.post("/api/auth/login/", {"username": ident, "password": SIGNUP["password"]})
            self.assertEqual(r.status_code, 200, ident)

    def test_wrong_password(self):
        r = self.client.post("/api/auth/login/", {"username": "luna", "password": "nope"})
        self.assertEqual(r.status_code, 400)

    def test_me_and_logout(self):
        token = self.client.post(
            "/api/auth/login/", {"username": "luna", "password": SIGNUP["password"]}
        ).data["token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}")
        r = self.client.patch("/api/auth/me/", {"country": "India"})
        self.assertEqual(r.data["country"], "India")
        self.assertEqual(self.client.post("/api/auth/logout/").status_code, 204)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)


class DeleteAccountTests(APITestCase):
    def test_delete_account_removes_user_and_dreams(self):
        from django.contrib.auth.models import User
        from dreams.models import Dream

        token = self.client.post(
            "/api/auth/signup/", {**SIGNUP, "date_of_birth": years_ago(30)}
        ).data["token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}")
        self.client.post("/api/dreams/", {"title": "t", "content": "c"}, format="json")
        self.assertEqual(Dream.objects.count(), 1)

        r = self.client.delete("/api/auth/me/", {"password": "wrong"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(User.objects.count(), 1)

        r = self.client.delete("/api/auth/me/", {"password": SIGNUP["password"]}, format="json")
        self.assertEqual(r.status_code, 204)
        self.assertEqual(User.objects.count(), 0)
        self.assertEqual(Dream.objects.count(), 0)
