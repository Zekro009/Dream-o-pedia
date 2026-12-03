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
| `DJANGO_SECRET_KEY` | dev-only key | **Must** be set in production |
| `DJANGO_DEBUG` | `True` | Set to `False` in production |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated hostnames |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | Where the frontend is served from |
| `DATABASE_URL` | local SQLite | e.g. a Postgres URL in production |

## API overview

| Endpoint | Who | What |
|---|---|---|
| `POST /api/auth/signup/` | anyone | Create account (18+); returns a token |
| `POST /api/auth/login/` | anyone | Username or email + password; returns a token |
| `POST /api/auth/logout/` | signed in | Invalidate token |
| `GET/PATCH /api/auth/me/` | signed in | Own profile |
| `GET /api/dreams/` | anyone | Public and anonymous dreams. Filters: `q`, `tag`, `emotion`, `type=lucid\|nightmare\|recurring`, `sleep_type`, `mine=true` |
| `POST /api/dreams/` | signed in | Publish a dream |
| `GET/PATCH/DELETE /api/dreams/<id>/` | read: anyone; edit: owner | Private dreams are visible only to their owner |
| `GET /api/dream-options/` | anyone | Emotion list, choices, popular tags |

Send the token as `Authorization: Token <token>`.

## Roadmap

1. ✅ Accounts, structured dream posts, privacy and research consent
2. Comments and discussion forum threads, moderation and reporting
3. Automatic categorisation (themes, emotions, Hall–Van de Castle style coding)
4. Statistics dashboard and anonymised research export
5. Separate teen section with parental consent (not yet built)
