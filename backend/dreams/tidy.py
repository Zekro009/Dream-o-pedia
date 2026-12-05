"""
"Tidy up": correct grammar and punctuation in a dream someone dictated or typed,
using Claude (Anthropic's API). The person always sees the result next to their
original and chooses which to keep; nothing is saved here.

Configure with ANTHROPIC_API_KEY (and optionally TIDY_MODEL). Without a key the
feature is switched off and the button is hidden.
"""
import json
import logging
import os
import urllib.error
import urllib.request

from rest_framework import permissions, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

logger = logging.getLogger(__name__)

API_URL = "https://api.anthropic.com/v1/messages"
API_VERSION = "2026-10-21"
DEFAULT_MODEL = "claude-haiku-5-5"
MAX_CHARS = 8000

SYSTEM_PROMPT = """You tidy up dream journal entries that people dictated by voice or typed quickly after waking up.

Fix spelling, grammar and punctuation, and add paragraph breaks where the scene changes. Remove filler words ("um", "uh", "like", "you know"), false starts and words repeated by mistake.

Keep everything else exactly as the dreamer told it:
- Keep their words, their voice and the first person. Don't make it more formal or literary.
- Keep every detail, person, place, feeling and event, in the same order, even if it seems strange, contradictory or unfinished. Dreams are often illogical; that is the point.
- Don't add anything, interpret the dream, summarise it, or explain it.
- Keep the language they used. If they mix languages (for example English with Hindi or Tamil words), keep the mix.
- Keep names and words you don't recognise as they are.

Reply with only the tidied dream text, nothing before or after it."""


def tidy_available():
    return bool(os.getenv("ANTHROPIC_API_KEY"))


class TidyError(Exception):
    pass


def call_claude(text):
    payload = {
        "model": os.getenv("TIDY_MODEL", DEFAULT_MODEL),
        "max_tokens": 4000,
        "system": SYSTEM_PROMPT,
        "messages": [{"role": "user", "content": text}],
    }
    req = urllib.request.Request(
        API_URL,
        data=json.dumps(payload).encode(),
        headers={
            "x-api-key": os.getenv("ANTHROPIC_API_KEY", ""),
            "anthropic-version": API_VERSION,
            "content-type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            data = json.load(res)
    except urllib.error.HTTPError as e:
        raise TidyError(f"{e.code}: {e.read()[:300]!r}") from e
    except (urllib.error.URLError, TimeoutError, ValueError) as e:
        raise TidyError(str(e)) from e
    text_out = "".join(b.get("text", "") for b in data.get("content", []) if b.get("type") == "text").strip()
    if not text_out:
        raise TidyError(f"Empty reply (stop_reason={data.get('stop_reason')})")
    return text_out


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([ScopedRateThrottle])
def tidy_dream(request):
    if not tidy_available():
        return Response({"detail": "Tidy up isn't available right now."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
    text = (request.data.get("text") or "").strip()
    if len(text) < 10:
        return Response({"text": ["Write or say a little more first."]}, status=status.HTTP_400_BAD_REQUEST)
    if len(text) > MAX_CHARS:
        return Response(
            {"text": [f"That's too long to tidy in one go (max {MAX_CHARS} characters)."]},
            status=status.HTTP_400_BAD_REQUEST,
        )
    try:
        tidied = call_claude(text)
    except TidyError:
        logger.exception("Tidy up failed")
        return Response(
            {"detail": "Couldn't tidy the text right now. Your dream is unchanged; try again in a minute."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return Response({"text": tidied})


tidy_dream.cls.throttle_scope = "tidy"
