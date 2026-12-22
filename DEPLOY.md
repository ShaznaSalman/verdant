# Deploying Verdant

Verdant is a single Node service that serves the API and the web app. It keeps its database and photos in one folder (`DATA_DIR`), so give it a persistent disk and run **one instance**: SQLite and the reminder scheduler both expect a single process.

Push notifications only work over **HTTPS**, so put the app behind a domain with a certificate (every option below does this).

Set at least `ANTHROPIC_API_KEY` and `PUBLIC_URL`. Set `AUTH_SECRET`, `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` too, so sessions and push subscriptions survive a rebuild of the disk:

```bash
openssl rand -base64 48              # AUTH_SECRET
npx web-push generate-vapid-keys     # VAPID keys
```

Don't change the VAPID keys once people have subscribed: their devices would stop receiving notifications until they turn them on again.

## Option A: any server with Docker

```bash
cp .env.example .env     # fill it in
docker compose up --build -d
```

The app listens on port 8080, with data in the `verdant-data` volume. For HTTPS, put Caddy in front:

```
# /etc/caddy/Caddyfile
verdant.example.com {
  reverse_proxy localhost:8080
}
```

## Option B: Fly.io

```bash
fly launch --no-deploy                       # uses the Dockerfile; pick a region near you
fly volumes create verdant_data --size 1
fly secrets set ANTHROPIC_API_KEY=... AUTH_SECRET=... VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... PUBLIC_URL=https://<app>.fly.dev
```

Add to `fly.toml`, then `fly deploy`:

```toml
[mounts]
  source = "verdant_data"
  destination = "/data"

[http_service]
  internal_port = 8080
  auto_stop_machines = "off"   # keep the scheduler running so reminders go out on time
  min_machines_running = 1
```

## Option C: Render or Railway

Create a web service from the repository using the Dockerfile, add a persistent disk mounted at `/data`, and set the environment variables above. Disks need a paid instance on Render. Keep it at one instance.

## Email (optional)

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` (for example a Gmail app password, or SMTP credentials from Brevo, SendGrid or Postmark). An "Email me too" switch then appears in Settings.

## Backups

Copy `DATA_DIR` (the `verdant.db*` files and `uploads/`). For a consistent copy while it runs: `sqlite3 /data/verdant.db ".backup /data/backup.db"`.

## Offline plant model

Without a Claude key, Verdant downloads its offline plant model (about 316 MB) into `DATA_DIR/models` on first start and keeps it on the data volume. Loaded, the server uses about 550 MB of RAM in total, so pick a server with at least 1 GB of memory. On very small free tiers, set `LOCAL_PLANT_MODEL=off` and rely on Pl@ntNet for identification.
