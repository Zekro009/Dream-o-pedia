# Dream-o-pedia

A community dream journal and open database for dream research. Anyone can read
dreams; members (18+) can publish them with structured details (sleep times,
lucidity, vividness, emotions, tags) and choose per dream whether it is public,
anonymous or private, and whether it may be included in an anonymised research
dataset.

- `backend/`: Django + Django REST Framework API
- `frontend/`: React app (Create React App)

## Run locally

### Backend (API on http://localhost:8000)

```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate    macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env               # Windows: copy .env.example .env
python manage.py migrate
python manage.py createsuperuser   # optional, for /admin
python manage.py runserver
```

### Frontend (http://localhost:3000)

```bash
cd frontend
npm install
npm start
```

The frontend talks to `http://localhost:8000/api` by default. Set
`REACT_APP_API_URL` to point it elsewhere.

### Tests

```bash
cd backend && python manage.py test
cd frontend && npm test
```

## Configuration (environment variables)

| Variable | Default | Purpose |
|---|---|---|
| `DJANGO_DEBUG` | `False` | `True` only for local development (set in `backend/.env`) |
| `DJANGO_SECRET_KEY` | none | Required whenever DEBUG is off |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated hostnames |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | Where the frontend is served from |
| `DATABASE_URL` | local SQLite | e.g. a Postgres URL in production |
| `CSRF_TRUSTED_ORIGINS` | none | HTTPS origin of the API, for the admin login on a custom domain |
| `FRONTEND_URL` | `http://localhost:3000` | Website address, used in reset emails and the sitemap |
| `EMAIL_PROVIDER` / `EMAIL_API_KEY` / `EMAIL_FROM` | none | `brevo` or `resend`; without them emails are printed to the log |
| `ANTHROPIC_API_KEY` | none | Turns on **Tidy up text** (Claude fixes grammar in a dream). `TIDY_MODEL` overrides the model (default `claude-haiku-5-5`) |
| `DJANGO_ADMIN_USERNAME` / `_EMAIL` / `_PASSWORD` | none | Creates the admin account on deploy (`manage.py ensure_admin`) |

## Deployment

See **[DEPLOY.md](DEPLOY.md)**: Vercel (website) + Render (API) + Neon (database),
all on free plans.

## API overview

| Endpoint | Who | What |
|---|---|---|
| `POST /api/auth/signup/` | anyone | Create account (18+); returns a token |
| `POST /api/auth/login/` | anyone | Username or email + password; returns a token |
| `POST /api/auth/logout/` | signed in | Invalidate token |
| `GET/PATCH/DELETE /api/auth/me/` | signed in | Own profile; DELETE (with password) deletes the account |
| `POST /api/auth/password-reset/` | anyone | `{email}`: emails a reset link (same answer whether or not the email exists) |
| `POST /api/auth/password-reset/confirm/` | anyone | `{uid, token, new_password}` from the emailed link |
| `POST /api/auth/change-password/` | signed in | `{current_password, new_password}`; signs out other devices |
| `GET /api/sitemap.xml` | anyone | Sitemap of public pages (served at `/sitemap.xml` on the website) |
| `GET /api/dreams/` | anyone | Public and anonymous dreams. Filters: `q`, `tag`, `emotion`, `theme`, `type=lucid\|nightmare\|recurring`, `sleep_type`, `mine=true` |
| `POST /api/dreams/` | signed in | Publish a dream |
| `GET/PATCH/DELETE /api/dreams/<id>/` | read: anyone; edit: owner | Private dreams are visible only to their owner |
| `POST /api/dreams/tidy/` | signed in | `{text}` → `{text}` with grammar fixed by Claude (30/day per member; 503 if no API key) |
| `GET /api/dream-options/` | anyone | Emotion list, choices, popular tags, themes with counts |
| `GET /api/forum/categories/` | anyone | Discussion categories with thread counts |
| `GET/POST /api/forum/threads/` | read: anyone; post: signed in | Threads. List filters: `category`, `sort=hot\|new\|top`, `q` |
| `GET/PATCH/DELETE /api/forum/threads/<id>/` | read: anyone; edit: author | Delete is a soft delete (`[deleted]`) |
| `POST /api/forum/threads/<id>/vote/` | signed in | `{"value": 1, -1 or 0}` |
| `GET /api/comments/?thread=<id>` or `?dream=<id>` | anyone | All comments in a discussion, flat with `parent` ids; `sort=top\|new` |
| `POST /api/comments/` | signed in | `{thread or dream, parent?, body, is_anonymous?}` |
| `PATCH/DELETE /api/comments/<id>/`, `POST .../vote/` | author / signed in | Edit, soft delete, vote |
| `POST /api/reports/` | signed in | Report a thread, comment or dream to moderators |

Send the token as `Authorization: Token <token>`.

## Moderation

Log in at `/admin` with a superuser account. Under **Forum** you can review open
**Reports**, and use the *Remove* / *Restore* actions on threads and comments
(removed content shows as `[removed]`). Tick *Is locked* on a thread to stop new
comments. Add, rename or reorder discussion categories under **Categories**.

## Automatic categorisation

`backend/dreams/classifier.py` detects themes (falling, being chased, teeth…),
settings (home, water, travel…) and characters (family, animals, strangers…) from
a dream's title and text using word patterns. It runs whenever a dream is posted or
its text is edited; the author can remove a wrongly detected theme on the dream's
page. Each detection stores the words that triggered it.

After changing the classifier, re-categorise existing dreams with:

```bash
python manage.py categorise_dreams
```

## Roadmap

1. ✅ Accounts, structured dream posts, privacy and research consent
2. ✅ Reddit-style discussions: categories, threads, nested comments (also on dreams),
   voting with hot/new/top sorting, reporting, rate limits, moderation in /admin
3. ✅ Automatic categorisation: 36 themes, settings and characters detected from each
   dream's text (see below)
4. Statistics dashboard and anonymised research export
5. Separate teen section with parental consent (not yet built)
