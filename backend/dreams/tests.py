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
