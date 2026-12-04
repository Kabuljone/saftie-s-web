# SAFTAZ.MN — Production launch guide

Everything needed to take the site from this repository to **https://saftaz.mn**, in order.
Steps marked **(you)** need your own accounts; everything else is already built into the repo.

Architecture: Cloudflare (DNS, HTTPS, CDN) → one Ubuntu VPS → Nginx :443 → Next.js website + NestJS API → PostgreSQL, all in Docker. Daily database backups on the server.

Rough monthly cost: VPS ≈ $10–25, `.mn` domain ≈ yearly fee from the registrar, Cloudflare free plan, Cloudflare R2 free tier (10 GB), Google/Discord/YouTube/Kick developer apps free.

---

## 1. Domain **(you)**

1. Register **saftaz.mn**. `.mn` domains are sold by the .MN registry (Datacom) and its resellers; registration can require Mongolian contact details.
2. Create a free **Cloudflare** account → *Add a site* → `saftaz.mn` → Free plan.
3. At the registrar, replace the nameservers with the two Cloudflare nameservers shown. Wait until Cloudflare shows the site as **Active** (minutes to a day).

## 2. Server **(you)**

1. Rent a VPS: **Ubuntu 24.04**, at least **2 vCPU / 4 GB RAM / 40 GB SSD** (Hetzner, DigitalOcean, Vultr or a Mongolian provider). Note its public IPv4 address.
2. On your laptop, make an SSH key if you have none: `ssh-keygen -t ed25519` and copy the line in `~/.ssh/id_ed25519.pub`.
3. Log in as root once and run the setup script (firewall, Docker, `deploy` user, key-only SSH, swap, automatic security updates):

   ```bash
   curl -fsSLO https://raw.githubusercontent.com/Kabuljone/saftie-s-web/main/scripts/provision-server.sh
   DEPLOY_SSH_KEY="ssh-ed25519 AAAA... you@laptop" bash provision-server.sh
   ```

   After this, root login is disabled; connect with `ssh deploy@<server-ip>`. The app lives in `/srv/saftaz`.

## 3. DNS and HTTPS (Cloudflare) **(you)**

1. **DNS → Records**, all **Proxied** (orange cloud):

   | Type | Name | Content |
   |---|---|---|
   | A | `saftaz.mn` (`@`) | server IP |
   | A | `www` | server IP |
   | A | `api` | server IP |
   | A | `admin` | server IP |

2. **SSL/TLS → Overview**: mode **Full (strict)**. **Edge Certificates**: turn on *Always Use HTTPS*.
3. **SSL/TLS → Origin Server → Create Certificate**: hostnames `saftaz.mn, *.saftaz.mn`, 15 years. Save the certificate as `/srv/saftaz/nginx/certs/origin.pem` and the private key as `/srv/saftaz/nginx/certs/origin.key` on the server (`chmod 600 origin.key`). These files are git-ignored; never commit them.

## 4. Developer apps and keys **(you)**

Redirect URLs below assume the API at `https://api.saftaz.mn`.

### Google login + YouTube
1. https://console.cloud.google.com → create project **SAFTAZ**.
2. **APIs & Services → OAuth consent screen**: External; app name *SAFTAZ*; support email; app domain **https://saftaz.mn**; privacy policy **https://saftaz.mn/privacy**; terms **https://saftaz.mn/terms**; authorised domain `saftaz.mn`; scopes `openid`, `email`, `profile`. Then **Publish app** (these basic scopes don't need Google's security review).
3. **Credentials → Create credentials → OAuth client ID** → *Web application*. Authorised redirect URI: `https://api.saftaz.mn/api/v1/auth/callback/google` → copy **Client ID / Client secret** to `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
4. **Library → YouTube Data API v3 → Enable.** **Credentials → Create credentials → API key**; restrict it to *YouTube Data API v3* (and, under *Application restrictions → IP addresses*, the server IP) → `YOUTUBE_API_KEY`. Daily quota is 10,000 units; the site uses a few hundred.

### Discord login
1. https://discord.com/developers/applications → **New Application** "SAFTAZ".
2. **OAuth2**: add redirect `https://api.saftaz.mn/api/v1/auth/callback/discord`; copy **Client ID / Client Secret** → `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET`.

### E-mail (sign-up and login codes)
E-mail + password accounts need e-mail for the 6-digit codes (sign-up, login from a new device, password reset). Without it, only Google/Discord login is offered.
1. Pick an e-mail sending service with SMTP, e.g. **Resend** (resend.com, 3 000 e-mails/month free) or **Brevo** (300/day free).
2. Verify the domain `saftaz.mn` there: it shows DNS records (SPF/DKIM, often DMARC) → add them in Cloudflare DNS (**DNS only**, grey cloud).
3. Create SMTP credentials → `SMTP_HOST`, `SMTP_PORT` (587), `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM=SAFTAZ <no-reply@saftaz.mn>`.
4. Test: sign up on the site with your own address; the code should arrive within a minute (check spam the first time).

### Kick live status
1. On the Kick account, turn on **two-factor authentication** (required for developer tools).
2. https://kick.com/settings/developer → **Create app** (redirect URL can be `https://saftaz.mn`; it isn't used for status checks) → `KICK_CLIENT_ID` / `KICK_CLIENT_SECRET`. Channel: `KICK_CHANNEL_SLUG=saftaz`.

### Image uploads (Cloudflare R2)
1. Cloudflare → **R2** → create bucket `saftaz-media`.
2. Bucket → **Settings → Custom domain** → `media.saftaz.mn` (public URL → `R2_PUBLIC_URL=https://media.saftaz.mn`).
3. Bucket → **Settings → CORS policy**:
   ```json
   [{ "AllowedOrigins": ["https://saftaz.mn"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["Content-Type"], "MaxAgeSeconds": 3600 }]
   ```
4. **R2 → Manage API tokens → Create** (Object Read & Write, this bucket only) → `R2_ACCOUNT_ID`, `R2_ACCESS_KEY`, `R2_SECRET_KEY`, `R2_BUCKET_NAME=saftaz-media`.

### Error monitoring (optional)
https://sentry.io → two projects (Node.js "saftaz-backend", Next.js "saftaz-frontend") → `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`.

## 5. Configure and start

On the server as `deploy`:

```bash
cd /srv/saftaz
cp .env.example .env
openssl rand -hex 32      # → JWT_SECRET
openssl rand -base64 32   # → ENCRYPTION_KEY
openssl rand -hex 24      # → POSTGRES_PASSWORD (also put it inside DATABASE_URL)
nano .env                 # paste the keys from step 4; ADMIN_EMAILS = the Google/Discord emails of the admins
chmod 600 .env

docker compose build
docker compose --profile setup run --rm setup   # migrations + real streamer, channels and games (no demo data)
docker compose up -d
sh scripts/warm-cache.sh                        # refresh pages pre-rendered during the build
docker compose ps                               # all "healthy"/"running"
```

Then:
1. Open **https://saftaz.mn** → *Нэвтрэх* → Google with an `ADMIN_EMAILS` address → you are Admin.
2. **/admin**: fill in the bio, check the YouTube channel (`UCq893wRYZjtutVgpcAN0EKg`) and Kick (`saftaz`), press *Sync* for streams and videos; real YouTube videos appear within a minute.
3. Create the first giveaway / events.

## 6. Automatic deploys (optional)

GitHub repo → **Settings → Secrets and variables → Actions**:
- Secrets: `DEPLOY_HOST` (server IP), `DEPLOY_USER` (`deploy`), `DEPLOY_SSH_KEY` (a *separate* private key whose public half you added to `/home/deploy/.ssh/authorized_keys`), `DEPLOY_PATH` (`/srv/saftaz`).
- Variable: `DEPLOY_ENABLED=true`.

Every push to `main` then runs the tests, and if they pass, pulls, rebuilds, restarts and checks `/health` on the server.

## 7. Go-live checklist (spec §7.2)

| # | Check | How |
|---|---|---|
| 1 | Homepage on all devices | Phone, tablet, laptop; no sideways scrolling |
| 2 | Google / Discord login | New account → username + terms step → profile |
| 2b | E-mail sign-up | /signup with a new address → code by e-mail → username step → profile. Log in from another browser → asks for a code. 5 min idle → logged-out popup |
| 3 | LIVE / OFFLINE | Start a Kick or YouTube stream; badge turns LIVE within ~1 min, back to OFFLINE after |
| 4 | Videos | Real YouTube videos and thumbnails on /videos |
| 5 | Admin protection | A normal viewer gets "Хандах эрхгүй" on /admin and 403 from `/api/v1/admin/*` |
| 6 | Database CRUD | Create/edit/delete a video, event and giveaway in /admin |
| 7 | Secrets | `.env` and `nginx/certs` not in git; `https://api.saftaz.mn/api/v1/auth/dev-login` returns 404 |
| 8 | Backup restore | `scripts/restore-backup.sh backups/<latest>.sql.gz --verify` prints row counts |
| 9 | Performance | PageSpeed Insights on https://saftaz.mn ≥ 80 (mobile) |
| 10 | Deployment | `docker compose ps` healthy; Sentry receives no errors after a click-through |

## 8. Running it

- **Logs:** `docker compose logs -f backend` (or `frontend`, `nginx`).
- **Update by hand:** `git pull && docker compose up -d --build && sh scripts/warm-cache.sh`.
- **Backups:** daily into `/srv/saftaz/backups` (14 days). Copy them off the server regularly (e.g. `rclone` to R2 or download weekly) — a backup on the same disk doesn't survive losing the server.
- **Restore:** `scripts/restore-backup.sh backups/<file>.sql.gz` (asks for confirmation; `--verify` only tests).
- **Cloudflare IP list** (for real visitor IPs): `scripts/update-cloudflare-ips.sh` every few months.
- **Staging** (optional): see `docker-compose.staging.yml` and README.
