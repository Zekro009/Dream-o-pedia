"""
Sending email through an HTTPS API.

Render's free plan blocks the normal email (SMTP) ports, so emails go through a
provider's web API instead. Set EMAIL_PROVIDER to "brevo" or "resend" together
with EMAIL_API_KEY and EMAIL_FROM. Without a provider (local development), the
email is printed to the console instead of being sent.
"""
import json
import logging
import os
import urllib.error
import urllib.request

logger = logging.getLogger(__name__)


class EmailError(Exception):
    pass


def _post(url, headers, payload):
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "Accept": "application/json", **headers},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as res:
            return res.status
    except urllib.error.HTTPError as e:
        raise EmailError(f"{e.code}: {e.read()[:300]!r}") from e
    except urllib.error.URLError as e:
        raise EmailError(str(e)) from e


def send_email(to, subject, text, html=None):
    provider = os.getenv("EMAIL_PROVIDER", "").lower()
    api_key = os.getenv("EMAIL_API_KEY", "")
    sender = os.getenv("EMAIL_FROM", "")
    sender_name = os.getenv("EMAIL_FROM_NAME", "Dream-o-pedia")

    if not provider or not api_key or not sender:
        logger.warning("Email not configured; printing instead.\nTo: %s\nSubject: %s\n\n%s", to, subject, text)
        print(f"--- EMAIL (not sent) ---\nTo: {to}\nSubject: {subject}\n\n{text}\n------------------------")
        return

    if provider == "brevo":
        _post(
            "https://api.brevo.com/v3/smtp/email",
            {"api-key": api_key},
            {
                "sender": {"email": sender, "name": sender_name},
                "to": [{"email": to}],
                "subject": subject,
                "textContent": text,
                **({"htmlContent": html} if html else {}),
            },
        )
    elif provider == "resend":
        _post(
            "https://api.resend.com/emails",
            {"Authorization": f"Bearer {api_key}"},
            {
                "from": f"{sender_name} <{sender}>",
                "to": [to],
                "subject": subject,
                "text": text,
                **({"html": html} if html else {}),
            },
        )
    else:
        raise EmailError(f"Unknown EMAIL_PROVIDER '{provider}' (use 'brevo' or 'resend').")
