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


from unittest import mock

from django.core.cache import cache


class PasswordResetTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.client.post("/api/auth/signup/", {**SIGNUP, "date_of_birth": years_ago(30)})

    def request_reset(self, email):
        with mock.patch("accounts.views.send_email") as send:
            r = self.client.post("/api/auth/password-reset/", {"email": email})
        return r, send

    def test_unknown_email_gets_same_answer_and_no_email(self):
        r, send = self.request_reset("nobody@example.com")
        self.assertEqual(r.status_code, 200)
        send.assert_not_called()

    def test_full_reset_flow(self):
        r, send = self.request_reset("LUNA@example.com")
        self.assertEqual(r.status_code, 200)
        to, subject, text = send.call_args.args
        self.assertEqual(to, "luna@example.com")
        link = next(w for w in text.split() if "/reset-password/" in w)
        uid, token = link.rstrip("/").split("/")[-2:]

        weak = self.client.post("/api/auth/password-reset/confirm/", {"uid": uid, "token": token, "new_password": "123"})
        self.assertEqual(weak.status_code, 400)
        self.assertIn("new_password", weak.data)

        ok = self.client.post("/api/auth/password-reset/confirm/", {"uid": uid, "token": token, "new_password": "brand-New-pass-77"})
        self.assertEqual(ok.status_code, 200)
        self.assertIn("token", ok.data)

        # Link can't be reused, old password no longer works, new one does
        again = self.client.post("/api/auth/password-reset/confirm/", {"uid": uid, "token": token, "new_password": "another-Pass-88"})
        self.assertEqual(again.status_code, 400)
        self.assertEqual(self.client.post("/api/auth/login/", {"username": "luna", "password": SIGNUP["password"]}).status_code, 400)
        self.assertEqual(self.client.post("/api/auth/login/", {"username": "luna", "password": "brand-New-pass-77"}).status_code, 200)

    def test_bad_token(self):
        r = self.client.post("/api/auth/password-reset/confirm/", {"uid": "MQ", "token": "nope", "new_password": "brand-New-pass-77"})
        self.assertEqual(r.status_code, 400)

    def test_email_failure_is_reported(self):
        from accounts.emails import EmailError
        with mock.patch("accounts.views.send_email", side_effect=EmailError("down")):
            r = self.client.post("/api/auth/password-reset/", {"email": "luna@example.com"})
        self.assertEqual(r.status_code, 503)

    def test_change_password(self):
        token = self.client.post("/api/auth/login/", {"username": "luna", "password": SIGNUP["password"]}).data["token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}")
        bad = self.client.post("/api/auth/change-password/", {"current_password": "wrong", "new_password": "brand-New-pass-77"})
        self.assertEqual(bad.status_code, 400)
        ok = self.client.post("/api/auth/change-password/", {"current_password": SIGNUP["password"], "new_password": "brand-New-pass-77"})
        self.assertEqual(ok.status_code, 200)
        self.assertNotEqual(ok.data["token"], token)  # old sessions signed out


class EmailSenderTests(APITestCase):
    def test_brevo_request_shape(self):
        from accounts import emails
        env = {"EMAIL_PROVIDER": "brevo", "EMAIL_API_KEY": "k", "EMAIL_FROM": "hi@example.com"}
        with mock.patch.dict("os.environ", env), mock.patch.object(emails, "_post") as post:
            emails.send_email("a@b.com", "Subj", "Body")
        url, headers, payload = post.call_args.args
        self.assertIn("brevo.com", url)
        self.assertEqual(headers, {"api-key": "k"})
        self.assertEqual(payload["to"], [{"email": "a@b.com"}])

    def test_resend_request_shape(self):
        from accounts import emails
        env = {"EMAIL_PROVIDER": "resend", "EMAIL_API_KEY": "k", "EMAIL_FROM": "hi@example.com"}
        with mock.patch.dict("os.environ", env), mock.patch.object(emails, "_post") as post:
            emails.send_email("a@b.com", "Subj", "Body")
        url, headers, payload = post.call_args.args
        self.assertIn("resend.com", url)
        self.assertEqual(payload["to"], ["a@b.com"])
