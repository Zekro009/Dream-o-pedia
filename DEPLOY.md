# Deploying Dream-o-pedia

The setup costs **₹0 a month for hosting**. The only paid item is an optional
domain name (about ₹550–1,000 a year).

| Part | Service | Plan | Cost |
|---|---|---|---|
| Website (React) | [Vercel](https://vercel.com) | Hobby | Free |
| API (Django) | [Render](https://render.com) | Free web service | Free |
| Database (Postgres) | [Neon](https://neon.com) | Free (1 GB, no time limit) | Free |
| Domain, e.g. `dreamopedia.in` | Any registrar | — | ~₹550–1,000/year |

**The one catch:** Render's free plan puts the API to sleep after 15 minutes
without visitors. The next visitor waits up to about a minute while it wakes up;
the site shows a "the dream server is waking up" message meanwhile. Once the site
has regular visitors this happens less often. If it starts to hurt, upgrading only
the API to Render's paid plan (from $7/month) removes it; nothing else changes.

Why not Render's free database? It is deleted after 30 days. Neon's free database
has no time limit.

Do the steps in this order. Sign up to each service with your GitHub account.

---

## 1. Database: Neon

1. Go to https://neon.com and sign up with GitHub.
2. Create a project:
   - **Name:** `dreamopedia`
   - **Postgres version:** the default
   - **Region:** AWS Asia Pacific (Singapore), the closest to India
3. On the project dashboard, click **Connect**. Turn **Connection pooling off**
   and copy the connection string. It looks like:
   `postgresql://neondb_owner:xxxx@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`
4. Keep it somewhere private. It is a password to your database; never put it in
   the code or on GitHub.

## 2. API: Render

1. Go to https://render.com and sign up with GitHub. Allow it to see the
   `Dream-o-pedia` repository.
2. Click **New → Blueprint**, pick the `Dream-o-pedia` repo. Render reads
   `render.yaml` and shows a service called `dreamopedia-api`.
3. Fill in the values it asks for:

   | Setting | Value |
   |---|---|
   | `DATABASE_URL` | The Neon connection string from step 1 |
   | `CORS_ALLOWED_ORIGINS` | For now: `https://example.com` (you'll fix it in step 4) |
   | `DJANGO_ALLOWED_HOSTS` | Leave empty for now |
   | `CSRF_TRUSTED_ORIGINS` | Leave empty for now |
   | `DJANGO_ADMIN_USERNAME` | Your admin login name (not your pen name) |
   | `DJANGO_ADMIN_EMAIL` | Your email |
   | `DJANGO_ADMIN_PASSWORD` | A long, unique password |

   `DJANGO_SECRET_KEY` is generated automatically.
4. Click **Apply**. The first deploy takes a few minutes (it installs packages,
   sets up the database tables and creates your admin account).
5. When it says **Live**, open
   `https://dreamopedia-api.onrender.com/api/health/` (your exact URL is shown
   at the top of the service page). You should see `{"status": "ok"}`.

## 3. Website: Vercel

1. Go to https://vercel.com and sign up/log in with GitHub.
   - If you already have an old Dream-o-pedia project there from 2025, open it and
     go to **Settings → General** to change the settings below. Otherwise click
     **Add New → Project** and import `Dream-o-pedia`.
2. Settings:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Create React App
   - **Environment Variable:** `REACT_APP_API_URL` =
     `https://dreamopedia-api.onrender.com/api` (your Render URL + `/api`)
3. Deploy. Vercel gives you a URL like `https://dream-o-pedia.vercel.app`.

## 4. Connect the two

Back in Render → `dreamopedia-api` → **Environment**:

- Set `CORS_ALLOWED_ORIGINS` to your Vercel URL, e.g.
  `https://dream-o-pedia.vercel.app` (no trailing slash).
- Save. Render redeploys automatically.

Open the Vercel URL: the site should load and you can sign up. 🎉

## 5. Before inviting anyone

- Fill in your name, contact email, city and launch date in
  `frontend/src/siteConfig.js` (they appear in the Privacy Policy and Terms).
  Commit and push; both services redeploy on their own.
- Log in to the admin panel at `https://dreamopedia-api.onrender.com/admin/`
  with the admin username and password from step 2. That's where you moderate
  reports, remove content, lock threads and manage categories.
- Post a few of your own dreams so the site isn't empty.

## 6. Email (for "Forgot password")

Render's free plan blocks normal email sending (SMTP), so the site sends email
through a provider's web API. **Brevo** is free for 300 emails a day and works
before you have a domain.

1. Sign up at https://www.brevo.com (free plan).
2. **Senders, domains & dedicated IPs → Senders → Add a sender**: use an email
   address you control (ideally a project address, not your personal one, since
   users will see it). Brevo sends a confirmation email; click the link.
3. **SMTP & API → API Keys → Generate a new API key**. Copy it; it's shown once.
4. Render → your API service → **Environment**, add:
   - `EMAIL_PROVIDER` = `brevo`
   - `EMAIL_API_KEY` = the key from step 3
   - `EMAIL_FROM` = the sender address from step 2
   - `FRONTEND_URL` = your website address, e.g. `https://dream-o-pedia-ssjx.vercel.app`
     (no trailing slash; reset links point here)
5. Save (Render redeploys), then test "Forgot password?" on the login page with
   your own account.

Once you have a domain, authenticate it in Brevo (**Senders, domains → Domains**)
so emails come from e.g. `hello@dreamopedia.in` and are less likely to land in
spam. Resend works too: set `EMAIL_PROVIDER=resend` and use a Resend API key and a
sender on a domain you've verified there.

Without these settings, password reset requests answer normally but no email is
sent (the email is only written to Render's log).

## 6b. "Tidy up text" (optional, uses the Claude API)

Voice typing works with no setup. The **Tidy up text** button, which fixes grammar
and punctuation in a dream, needs a Claude API key and stays hidden until you add one.

1. Sign in at https://platform.claude.com, add a little prepaid credit (Billing),
   and set a low monthly spend limit (Limits), e.g. $5.
2. API keys → Create key, name it `dreamopedia`. Copy it.
3. Render → dreamopedia-api → Environment → add `ANTHROPIC_API_KEY` with the key → Save.
   The service restarts and the button appears on the dream form.

Cost: it uses Claude Haiku. A typical dream costs well under ₹0.10 to tidy, and
each member can tidy at most 30 times a day. Optional `TIDY_MODEL` overrides the model.

## 7. Custom domain (optional, ~₹550–1,000/year)

1. Buy a domain such as `dreamopedia.in`. Compare the **renewal** price, not just
   the first-year offer; it's usually much higher.
2. Website: Vercel → project → **Settings → Domains** → add `dreamopedia.in` and
   `www.dreamopedia.in`, and create the DNS records Vercel shows at your registrar.
3. API (optional but tidy): Render → `dreamopedia-api` → **Settings → Custom
   Domains** → add `api.dreamopedia.in` and create the DNS record it shows. Then:
   - Render env: `DJANGO_ALLOWED_HOSTS=api.dreamopedia.in`,
     `CSRF_TRUSTED_ORIGINS=https://api.dreamopedia.in`
   - Vercel env: `REACT_APP_API_URL=https://api.dreamopedia.in/api`, then redeploy
4. Render env: `CORS_ALLOWED_ORIGINS=https://dreamopedia.in,https://www.dreamopedia.in`
   and `FRONTEND_URL=https://dreamopedia.in`
5. In the code, change the site address in three places, then push:
   - `frontend/.env.production`: `REACT_APP_SITE_URL` (link previews)
   - `frontend/public/robots.txt`: the `Sitemap:` line
   - `render.yaml`: `FRONTEND_URL`
   If the API moves to `api.dreamopedia.in`, also update the `/sitemap.xml`
   rewrite in `frontend/vercel.json`.
6. Submit `https://dreamopedia.in/sitemap.xml` in Google Search Console
   (https://search.google.com/search-console) so Google finds your pages.

HTTPS certificates are created automatically by both services.

---

## Day-to-day

- **Updating the site:** merge changes into `master` on GitHub. Vercel and Render
  redeploy automatically within a few minutes.
- **After changing the theme classifier:** Render's free plan has no command
  shell, so add `&& python manage.py categorise_dreams` to the end of the build
  command once (Render → Settings → Build Command), deploy, then remove it again.
- **Backups:** Neon keeps a short restore history on the free plan. Every few
  weeks, also download a copy with
  `pg_dump "<your Neon connection string>" > dreamopedia-backup.sql`
  and keep it somewhere private.
- **Limits to watch:** Neon's free 1 GB holds hundreds of thousands of text
  dreams; you'll get a warning long before it's full.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Site loads but dreams never appear, browser console mentions CORS | `CORS_ALLOWED_ORIGINS` on Render must exactly match the site's address, with `https://` and no trailing slash |
| Render deploy fails with "Set DJANGO_SECRET_KEY" | Check `DJANGO_SECRET_KEY` exists in Render's Environment tab (the blueprint generates it) |
| Render shows `DisallowedHost` / 400 errors on a custom domain | Add the domain to `DJANGO_ALLOWED_HOSTS` |
| Admin login says "CSRF verification failed" on a custom API domain | Add `https://api.yourdomain` to `CSRF_TRUSTED_ORIGINS` |
| Opening a page like `/dreams/5` directly gives a 404 | Vercel's Root Directory must be `frontend` (that's where `vercel.json` is) |
