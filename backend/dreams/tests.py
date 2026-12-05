from datetime import date, timedelta

from rest_framework.test import APITestCase

from accounts.tests import SIGNUP, years_ago


class DreamTests(APITestCase):
    def signup(self, username):
        r = self.client.post(
            "/api/auth/signup/",
            {**SIGNUP, "username": username, "email": f"{username}@example.com",
             "date_of_birth": years_ago(30)},
        )
        return r.data["token"]

    def as_user(self, token):
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}" if token else "")

    def post_dream(self, **extra):
        data = {
            "title": "Flying over the sea",
            "content": "I was flying over a bright blue sea...",
            "is_lucid": True,
            "vividness": 5,
            "emotions": ["joy", "wonder"],
            "tags": ["Flying", "sea", "sea"],
            **extra,
        }
        return self.client.post("/api/dreams/", data, format="json")

    def setUp(self):
        self.alice = self.signup("alice")
        self.bob = self.signup("bob")

    def test_anonymous_visitor_can_read_but_not_post(self):
        self.as_user(self.alice)
        self.post_dream()
        self.as_user(None)
        r = self.client.get("/api/dreams/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["count"], 1)
        self.assertEqual(self.post_dream().status_code, 401)

    def test_create_cleans_tags_and_sets_emotions(self):
        self.as_user(self.alice)
        r = self.post_dream()
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["tag_names"], ["flying", "sea"])
        self.assertEqual(sorted(r.data["emotions"]), ["joy", "wonder"])
        self.assertEqual(r.data["author"], "alice")

    def test_unknown_emotion_and_bad_vividness_rejected(self):
        self.as_user(self.alice)
        self.assertEqual(self.post_dream(emotions=["hunger"]).status_code, 400)
        self.assertEqual(self.post_dream(vividness=9).status_code, 400)

    def test_future_date_rejected(self):
        self.as_user(self.alice)
        r = self.post_dream(dream_date=str(date.today() + timedelta(days=2)))
        self.assertEqual(r.status_code, 400)

    def test_private_dreams_only_visible_to_owner(self):
        self.as_user(self.alice)
        dream_id = self.post_dream(visibility="private").data["id"]
        self.as_user(self.bob)
        self.assertEqual(self.client.get("/api/dreams/").data["count"], 0)
        self.assertEqual(self.client.get(f"/api/dreams/{dream_id}/").status_code, 404)
        self.as_user(self.alice)
        self.assertEqual(self.client.get(f"/api/dreams/{dream_id}/").status_code, 200)

    def test_anonymous_dreams_hide_author_and_consent_hidden_from_others(self):
        self.as_user(self.alice)
        self.post_dream(visibility="anonymous", research_consent=True)
        self.as_user(self.bob)
        item = self.client.get("/api/dreams/").data["results"][0]
        self.assertIsNone(item["author"])
        self.assertNotIn("research_consent", item)

    def test_only_owner_can_edit_or_delete(self):
        self.as_user(self.alice)
        dream_id = self.post_dream().data["id"]
        self.as_user(self.bob)
        self.assertEqual(
            self.client.patch(f"/api/dreams/{dream_id}/", {"title": "x"}).status_code, 403
        )
        self.assertEqual(self.client.delete(f"/api/dreams/{dream_id}/").status_code, 403)
        self.as_user(self.alice)
        r = self.client.patch(
            f"/api/dreams/{dream_id}/", {"title": "Edited", "tags": ["ocean"]}, format="json"
        )
        self.assertEqual(r.data["tag_names"], ["ocean"])
        self.assertEqual(self.client.delete(f"/api/dreams/{dream_id}/").status_code, 204)

    def test_filters(self):
        self.as_user(self.alice)
        self.post_dream()
        self.post_dream(title="Chased", content="Something chased me", is_lucid=False,
                        is_nightmare=True, emotions=["fear"], tags=["chase"])
        self.as_user(None)
        get = lambda q: [d["title"] for d in self.client.get(f"/api/dreams/?{q}").data["results"]]
        self.assertEqual(get("type=nightmare"), ["Chased"])
        self.assertEqual(get("emotion=joy"), ["Flying over the sea"])
        self.assertEqual(get("tag=chase"), ["Chased"])
        self.assertEqual(get("q=blue"), ["Flying over the sea"])

    def test_options_endpoint(self):
        r = self.client.get("/api/dream-options/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(r.data["emotions"]), 14)


class ThemeTests(APITestCase):
    def setUp(self):
        t = DreamTests.signup(self, "alice")
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {t}")
        self.token_alice = t

    def post(self, content, **extra):
        return self.client.post(
            "/api/dreams/", {"title": "A dream", "content": content, **extra}, format="json"
        ).data

    def slugs(self, dream):
        return {t["slug"] for t in dream["themes"] if not t.get("rejected")}

    def test_themes_detected_on_create(self):
        d = self.post("Something was chasing me through my old school and I was trapped.")
        self.assertTrue({"being-chased", "school-exams", "trapped"} <= self.slugs(d))
        chased = next(t for t in d["themes"] if t["slug"] == "being-chased")
        self.assertIn("chasing", chased["matches"])

    def test_common_false_positives_avoided(self):
        d = self.post("My teeth were falling out. My late grandmother just watched.")
        self.assertNotIn("falling", self.slugs(d))
        self.assertNotIn("being-late", self.slugs(d))
        self.assertTrue({"teeth", "deceased"} <= self.slugs(d))

    def test_reclassified_when_text_edited(self):
        d = self.post("I was flying over the city.")
        self.assertIn("flying", self.slugs(d))
        d = self.client.patch(f"/api/dreams/{d['id']}/", {"content": "I was swimming in the ocean."}, format="json").data
        self.assertNotIn("flying", self.slugs(d))
        self.assertIn("water", self.slugs(d))

    def test_owner_can_reject_and_others_dont_see_rejected(self):
        d = self.post("I was flying over the city.")
        r = self.client.patch(f"/api/dreams/{d['id']}/", {"rejected_themes": ["city"]}, format="json").data
        city = next(t for t in r["themes"] if t["slug"] == "city")
        self.assertTrue(city["rejected"])
        # Rejection survives an edit that still matches
        self.client.patch(f"/api/dreams/{d['id']}/", {"content": "I was flying over the city at night."}, format="json")
        self.client.credentials()
        public = self.client.get(f"/api/dreams/{d['id']}/").data
        self.assertNotIn("city", {t["slug"] for t in public["themes"]})
        self.assertNotIn("matches", public["themes"][0])
        self.assertEqual(self.client.get("/api/dreams/?theme=city").data["count"], 0)
        self.assertEqual(self.client.get("/api/dreams/?theme=flying").data["count"], 1)

    def test_theme_counts_in_options(self):
        self.post("I was flying.")
        self.post("Flying again!", visibility="private")
        themes = {t["slug"]: t for t in self.client.get("/api/dream-options/").data["themes"]}
        self.assertEqual(themes["flying"]["count"], 1)
        self.assertEqual(themes["teeth"]["count"], 0)

    def test_backfill_command(self):
        from django.core.management import call_command
        from dreams.models import Dream, DreamTheme
        self.post("I was flying.")
        DreamTheme.objects.all().delete()
        call_command("categorise_dreams", stdout=open("/dev/null", "w"))
        self.assertTrue(DreamTheme.objects.filter(theme__slug="flying").exists())


class SitemapTests(APITestCase):
    def test_sitemap_lists_public_dreams_only(self):
        t = DreamTests.signup(self, "alice")
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {t}")
        pub = self.client.post("/api/dreams/", {"title": "a", "content": "b"}, format="json").data["id"]
        priv = self.client.post("/api/dreams/", {"title": "a", "content": "b", "visibility": "private"}, format="json").data["id"]
        self.client.credentials()
        r = self.client.get("/api/sitemap.xml")
        self.assertEqual(r.status_code, 200)
        body = r.content.decode()
        self.assertIn(f"/dreams/{pub}<", body)
        self.assertNotIn(f"/dreams/{priv}<", body)
        self.assertIn("/forum?category=lucid-dreaming", body)


from unittest import mock

from django.core.cache import cache


class TidyTests(APITestCase):
    URL = "/api/dreams/tidy/"
    TEXT = "um so I was like flying over the the river and uh the boats were tiny"

    def setUp(self):
        cache.clear()
        t = DreamTests.signup(self, "alice")
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {t}")

    def test_needs_login(self):
        self.client.credentials()
        self.assertEqual(self.client.post(self.URL, {"text": self.TEXT}).status_code, 401)

    def test_hidden_without_api_key(self):
        with mock.patch.dict("os.environ", {}, clear=False):
            import os
            os.environ.pop("ANTHROPIC_API_KEY", None)
            self.assertFalse(self.client.get("/api/dream-options/").data["tidy_available"])
            self.assertEqual(self.client.post(self.URL, {"text": self.TEXT}).status_code, 503)

    @mock.patch.dict("os.environ", {"ANTHROPIC_API_KEY": "test-key"})
    def test_tidies_text_and_sends_correct_request(self):
        reply = {"content": [{"type": "text", "text": "I was flying over the river, and the boats were tiny."}], "stop_reason": "end_turn"}
        fake = mock.MagicMock()
        fake.__enter__.return_value.read.return_value = __import__("json").dumps(reply).encode()
        with mock.patch("dreams.tidy.urllib.request.urlopen", return_value=fake) as urlopen:
            with mock.patch("dreams.tidy.json.load", return_value=reply):
                r = self.client.post(self.URL, {"text": self.TEXT})
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["text"], "I was flying over the river, and the boats were tiny.")
        req = urlopen.call_args.args[0]
        self.assertEqual(req.full_url, "https://api.anthropic.com/v1/messages")
        self.assertEqual(req.get_header("Anthropic-version"), "2026-10-21")
        self.assertEqual(req.get_header("X-api-key"), "test-key")
        body = __import__("json").loads(req.data)
        self.assertEqual(body["model"], "claude-haiku-5-5")
        self.assertNotIn("temperature", body)
        self.assertEqual(body["messages"], [{"role": "user", "content": self.TEXT}])
        self.assertTrue(self.client.get("/api/dream-options/").data["tidy_available"])

    @mock.patch.dict("os.environ", {"ANTHROPIC_API_KEY": "test-key"})
    def test_failure_leaves_text_unchanged(self):
        from dreams.tidy import TidyError
        with mock.patch("dreams.tidy.call_claude", side_effect=TidyError("down")):
            r = self.client.post(self.URL, {"text": self.TEXT})
        self.assertEqual(r.status_code, 503)
        self.assertIn("unchanged", r.data["detail"])

    @mock.patch.dict("os.environ", {"ANTHROPIC_API_KEY": "test-key"})
    def test_length_limits(self):
        self.assertEqual(self.client.post(self.URL, {"text": "hi"}).status_code, 400)
        self.assertEqual(self.client.post(self.URL, {"text": "a" * 8001}).status_code, 400)

    @mock.patch.dict("os.environ", {"ANTHROPIC_API_KEY": "test-key"})
    def test_daily_limit(self):
        with mock.patch("dreams.tidy.call_claude", return_value="ok text"):
            codes = [self.client.post(self.URL, {"text": self.TEXT}).status_code for _ in range(31)]
        self.assertEqual(codes[-1], 429)
        self.assertEqual(codes[0], 200)
