from django.core.cache import cache
from rest_framework.test import APITestCase

from accounts.tests import SIGNUP, years_ago
from forum.models import Report


class ForumTestCase(APITestCase):
    def setUp(self):
        cache.clear()  # reset rate limits between tests
        self.alice = self.signup("alice")
        self.bob = self.signup("bob")

    def signup(self, username):
        return self.client.post(
            "/api/auth/signup/",
            {**SIGNUP, "username": username, "email": f"{username}@example.com",
             "date_of_birth": years_ago(30)},
        ).data["token"]

    def as_user(self, token):
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}" if token else "")

    def new_thread(self, **extra):
        data = {"category": "lucid-dreaming", "title": "How do you stay lucid?", "body": "I always wake up.", **extra}
        return self.client.post("/api/forum/threads/", data, format="json")

    def comment(self, **data):
        return self.client.post("/api/comments/", data, format="json")


class ThreadTests(ForumTestCase):
    def test_categories_seeded(self):
        r = self.client.get("/api/forum/categories/")
        self.assertEqual(r.status_code, 200)
        slugs = [c["slug"] for c in r.data]
        self.assertEqual(slugs[0], "general")
        self.assertIn("lucid-dreaming", slugs)

    def test_create_thread_auto_upvotes_and_visitors_can_read(self):
        self.as_user(self.alice)
        r = self.new_thread()
        self.assertEqual(r.status_code, 201, r.data)
        self.as_user(None)
        t = self.client.get(f"/api/forum/threads/{r.data['id']}/").data
        self.assertEqual((t["score"], t["author"], t["my_vote"]), (1, "alice", 0))
        self.assertEqual(self.new_thread().status_code, 401)

    def test_voting(self):
        self.as_user(self.alice)
        tid = self.new_thread().data["id"]
        self.as_user(self.bob)
        url = f"/api/forum/threads/{tid}/vote/"
        self.assertEqual(self.client.post(url, {"value": 1}).data["score"], 2)
        self.assertEqual(self.client.post(url, {"value": -1}).data["score"], 0)
        self.assertEqual(self.client.post(url, {"value": 0}).data["score"], 1)
        self.assertEqual(self.client.post(url, {"value": 5}).status_code, 400)
        self.client.post(url, {"value": 1})
        self.assertEqual(self.client.get(f"/api/forum/threads/{tid}/").data["my_vote"], 1)

    def test_sorting_and_category_filter(self):
        self.as_user(self.alice)
        a = self.new_thread(title="A").data["id"]
        self.new_thread(title="B", category="nightmares")
        self.as_user(self.bob)
        self.client.post(f"/api/forum/threads/{a}/vote/", {"value": 1})
        titles = lambda q: [t["title"] for t in self.client.get(f"/api/forum/threads/?{q}").data["results"]]
        self.assertEqual(titles("sort=top"), ["A", "B"])
        self.assertEqual(titles("sort=new"), ["B", "A"])
        self.assertEqual(titles("category=nightmares"), ["B"])

    def test_anonymous_thread_hides_author(self):
        self.as_user(self.alice)
        tid = self.new_thread(is_anonymous=True).data["id"]
        self.as_user(self.bob)
        self.assertIsNone(self.client.get(f"/api/forum/threads/{tid}/").data["author"])

    def test_only_author_can_edit_and_delete_is_soft(self):
        self.as_user(self.alice)
        tid = self.new_thread().data["id"]
        self.as_user(self.bob)
        self.assertEqual(self.client.patch(f"/api/forum/threads/{tid}/", {"body": "x"}).status_code, 403)
        self.as_user(self.alice)
        r = self.client.patch(f"/api/forum/threads/{tid}/", {"body": "Edited"})
        self.assertEqual(r.data["body"], "Edited")
        self.assertIsNotNone(r.data["edited_at"])
        self.assertEqual(self.client.delete(f"/api/forum/threads/{tid}/").status_code, 204)
        t = self.client.get(f"/api/forum/threads/{tid}/").data
        self.assertEqual((t["body"], t["author"]), ("[deleted]", None))
        self.assertEqual(self.client.get("/api/forum/threads/").data["count"], 0)

    def test_thread_rate_limit(self):
        self.as_user(self.alice)
        codes = [self.new_thread(title=f"T{i}").status_code for i in range(11)]
        self.assertEqual(codes[-1], 429)


class CommentTests(ForumTestCase):
    def setUp(self):
        super().setUp()
        self.as_user(self.alice)
        self.tid = self.new_thread().data["id"]

    def test_nested_comments_and_counts(self):
        self.as_user(self.bob)
        c1 = self.comment(thread=self.tid, body="Try reality checks").data
        self.as_user(self.alice)
        c2 = self.comment(thread=self.tid, parent=c1["id"], body="Thanks!").data
        self.assertTrue(c2["is_op"])
        self.assertEqual(c2["parent"], c1["id"])
        comments = self.client.get(f"/api/comments/?thread={self.tid}").data
        self.assertEqual(len(comments), 2)
        self.assertEqual(self.client.get(f"/api/forum/threads/{self.tid}/").data["comment_count"], 2)

    def test_deleted_comment_keeps_replies(self):
        self.as_user(self.bob)
        c1 = self.comment(thread=self.tid, body="parent").data
        self.comment(thread=self.tid, parent=c1["id"], body="child")
        self.client.delete(f"/api/comments/{c1['id']}/")
        comments = {c["body"]: c for c in self.client.get(f"/api/comments/?thread={self.tid}").data}
        self.assertIn("[deleted]", comments)
        self.assertIn("child", comments)
        r = self.comment(thread=self.tid, parent=c1["id"], body="late reply")
        self.assertEqual(r.status_code, 400)

    def test_reply_must_stay_in_same_discussion(self):
        self.as_user(self.bob)
        c1 = self.comment(thread=self.tid, body="hi").data
        other = self.new_thread(title="Other").data["id"]
        self.assertEqual(self.comment(thread=other, parent=c1["id"], body="x").status_code, 400)

    def test_comment_needs_exactly_one_target(self):
        self.as_user(self.bob)
        self.assertEqual(self.comment(body="x").status_code, 400)

    def test_locked_thread(self):
        from forum.models import Thread
        Thread.objects.filter(pk=self.tid).update(is_locked=True)
        self.as_user(self.bob)
        self.assertEqual(self.comment(thread=self.tid, body="x").status_code, 400)

    def test_comment_voting(self):
        self.as_user(self.bob)
        cid = self.comment(thread=self.tid, body="hi").data["id"]
        self.as_user(self.alice)
        r = self.client.post(f"/api/comments/{cid}/vote/", {"value": 1})
        self.assertEqual(r.data["score"], 2)


class DreamCommentTests(ForumTestCase):
    def post_dream(self, visibility):
        return self.client.post(
            "/api/dreams/", {"title": "t", "content": "c", "visibility": visibility}, format="json"
        ).data["id"]

    def test_comments_on_dreams(self):
        self.as_user(self.alice)
        did = self.post_dream("public")
        self.as_user(self.bob)
        self.assertEqual(self.comment(dream=did, body="Lovely dream").status_code, 201)
        self.assertEqual(self.client.get(f"/api/dreams/{did}/").data["comment_count"], 1)

    def test_op_reply_on_anonymous_dream_stays_anonymous(self):
        self.as_user(self.alice)
        did = self.post_dream("anonymous")
        r = self.comment(dream=did, body="It was scary", is_anonymous=False)
        self.as_user(self.bob)
        c = self.client.get(f"/api/comments/?dream={did}").data[0]
        self.assertIsNone(c["author"])
        self.assertTrue(c["is_op"])

    def test_private_dream_comments_blocked(self):
        self.as_user(self.alice)
        did = self.post_dream("private")
        self.as_user(self.bob)
        self.assertEqual(self.comment(dream=did, body="x").status_code, 400)
        self.assertEqual(self.client.get(f"/api/comments/?dream={did}").data, [])


class ReportTests(ForumTestCase):
    def test_report(self):
        self.as_user(self.alice)
        tid = self.new_thread().data["id"]
        self.as_user(self.bob)
        r = self.client.post("/api/reports/", {"thread": tid, "reason": "spam"})
        self.assertEqual(r.status_code, 201)
        self.assertEqual(Report.objects.count(), 1)
        self.assertEqual(self.client.post("/api/reports/", {"reason": "spam"}).status_code, 400)
        self.as_user(None)
        self.assertEqual(self.client.post("/api/reports/", {"thread": tid, "reason": "spam"}).status_code, 401)
