"""
Reddit-style discussions: categories, threads, nested comments and voting.

Comments can belong either to a forum thread or to a dream, so the same
discussion system is used in both places.
"""
import math

from django.conf import settings
from django.db import models
from django.db.models import Q

from dreams.models import Dream

# Reddit's "hot" epoch offset; any fixed date works.
_EPOCH = 1134028003


def hot_score(score, created_at):
    """Reddit's hot ranking: newer posts and higher scores rise, older ones sink."""
    order = math.log10(max(abs(score), 1))
    sign = 1 if score > 0 else -1 if score < 0 else 0
    return round(sign * order + (created_at.timestamp() - _EPOCH) / 45000, 7)


class Category(models.Model):
    slug = models.SlugField(max_length=50, unique=True)
    name = models.CharField(max_length=80)
    description = models.CharField(max_length=255, blank=True)
    position = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["position", "name"]
        verbose_name_plural = "categories"

    def __str__(self):
        return self.name


class VotableContent(models.Model):
    """Fields shared by threads and comments."""

    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    body = models.TextField(max_length=20000)
    is_anonymous = models.BooleanField(default=False)
    score = models.IntegerField(default=0)
    hot = models.FloatField(default=0, db_index=True)
    is_deleted = models.BooleanField(default=False, help_text="Deleted by its author")
    is_removed = models.BooleanField(default=False, help_text="Removed by a moderator")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    edited_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        abstract = True

    def refresh_score(self):
        self.score = self.votes.aggregate(s=models.Sum("value"))["s"] or 0
        self.hot = hot_score(self.score, self.created_at)
        type(self).objects.filter(pk=self.pk).update(score=self.score, hot=self.hot)

    @property
    def is_hidden(self):
        return self.is_deleted or self.is_removed


class Thread(VotableContent):
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="threads")
    title = models.CharField(max_length=300)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="threads"
    )
    body = models.TextField(max_length=20000, blank=True)
    is_locked = models.BooleanField(default=False, help_text="No new comments")

    class Meta:
        ordering = ["-hot"]

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.hot:
            self.hot = hot_score(self.score, self.created_at)
            Thread.objects.filter(pk=self.pk).update(hot=self.hot)

    def __str__(self):
        return self.title


class Comment(VotableContent):
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="comments"
    )
    thread = models.ForeignKey(
        Thread, null=True, blank=True, on_delete=models.CASCADE, related_name="comments"
    )
    dream = models.ForeignKey(
        Dream, null=True, blank=True, on_delete=models.CASCADE, related_name="comments"
    )
    parent = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.CASCADE, related_name="replies"
    )

    class Meta:
        ordering = ["-score", "created_at"]
        constraints = [
            models.CheckConstraint(
                condition=(Q(thread__isnull=False) & Q(dream__isnull=True))
                | (Q(thread__isnull=True) & Q(dream__isnull=False)),
                name="comment_on_thread_xor_dream",
            )
        ]

    @property
    def target(self):
        return self.thread or self.dream

    def is_by_original_poster(self):
        if self.thread_id:
            return self.author_id == self.thread.author_id
        return self.author_id == self.dream.user_id

    def __str__(self):
        return self.body[:60]


class Vote(models.Model):
    VALUES = [(1, "Up"), (-1, "Down")]
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    value = models.SmallIntegerField(choices=VALUES)

    class Meta:
        abstract = True


class ThreadVote(Vote):
    thread = models.ForeignKey(Thread, on_delete=models.CASCADE, related_name="votes")

    class Meta:
        unique_together = [("user", "thread")]


class CommentVote(Vote):
    comment = models.ForeignKey(Comment, on_delete=models.CASCADE, related_name="votes")

    class Meta:
        unique_together = [("user", "comment")]


class Report(models.Model):
    class Reason(models.TextChoices):
        HARASSMENT = "harassment", "Harassment or hate"
        IDENTIFIES = "identifies", "Reveals someone's identity"
        MINORS = "minors", "Sexual content involving minors"
        SELF_HARM = "self_harm", "Someone may be at risk"
        SPAM = "spam", "Spam or advertising"
        OTHER = "other", "Something else"

    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    thread = models.ForeignKey(Thread, null=True, blank=True, on_delete=models.CASCADE)
    comment = models.ForeignKey(Comment, null=True, blank=True, on_delete=models.CASCADE)
    dream = models.ForeignKey(Dream, null=True, blank=True, on_delete=models.CASCADE)
    reason = models.CharField(max_length=20, choices=Reason.choices)
    details = models.TextField(blank=True, max_length=1000)
    resolved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["resolved", "-created_at"]

    def __str__(self):
        return f"{self.get_reason_display()} ({'resolved' if self.resolved else 'open'})"
