# Repeat — Production Deploy Runbook

> From zero to running production stack on Hetzner Cloud.
> Time estimate: 30–60 minutes for a fresh deploy.

## Prerequisites

On your local machine:
- `hcloud` CLI (`brew install hcloud` on macOS)
- `docker` CLI (with buildx — Docker Desktop satisfies this)
- SSH key pair uploaded to your Hetzner project

## Step 1: Provision the VPS

```bash
# Set your Hetzner API token (from Cloud Console → Project → API Tokens)
export HCLOUD_TOKEN=<your-token>

# Set the name of your SSH key as it appears in Hetzner
export HETZNER_SSH_KEY_NAME=<your-key-name>

# Run the provisioning script
bash infrastructure/provisioning/hetzner-setup.sh
```

The script prints the server's IPv4 address. Copy it — you'll need it in step 2.

**What gets created:**
- CX32 VPS (4 vCPU, 16 GB RAM) in Falkenstein, Germany
- Ubuntu 24.04 LTS
- Labels: `project=repeat`, `env=production`

## Step 2: Configure DNS

Point an A record at the VPS IP.

Example (Cloudflare DNS, no proxy — orange cloud OFF):
```
Type: A
Name: app          (creates app.yourdomain.nl)
Value: <vps-ip>
TTL: Auto
Proxy: OFF (DNS only)
```

DNS propagation typically takes 5–30 minutes. Verify:
```bash
dig +short app.yourdomain.nl
# Should return the VPS IP
```

## Step 3: Install Docker on the VPS

```bash
# Copy and run the setup script on the VPS
scp infrastructure/provisioning/install-docker.sh root@<vps-ip>:/tmp/
ssh root@<vps-ip> bash /tmp/install-docker.sh
```

This configures:
- Docker Engine + Compose plugin (official Docker repo)
- UFW firewall: ports 22, 80, 443 only
- fail2ban on SSH
- Unattended security upgrades
- `/opt/repeat` deployment directory

## Step 4: Copy deployment files to the VPS

```bash
VPS_IP=<your-vps-ip>

# Copy the compose file and configs
scp infrastructure/docker-compose.production.yml root@$VPS_IP:/opt/repeat/
scp infrastructure/postgres-init.sh root@$VPS_IP:/opt/repeat/
scp -r infrastructure/caddy root@$VPS_IP:/opt/repeat/
```

## Step 5: Configure secrets

```bash
# Copy the example file as a starting point
scp infrastructure/.env.production.example root@$VPS_IP:/opt/repeat/.env.production

# SSH in and edit the file
ssh root@$VPS_IP
nano /opt/repeat/.env.production
```

Fill in every value. See `infrastructure/secrets/README.md` for where to get each one.

Quick generation commands:
```bash
# Session/auth secrets
openssl rand -hex 32   # SESSION_SECRET, BETTER_AUTH_SECRET, INTERNAL_API_TOKEN
openssl rand -base64 32  # ENCRYPTION_KEY
openssl rand -hex 24   # POSTGRES_PASSWORD
openssl rand -hex 16   # N8N_ENCRYPTION_KEY
```

**After filling in, store the completed file in your password manager (Bitwarden/1Password).**

## Step 6: First deploy

On your local machine, from the monorepo root:
```bash
./scripts/deploy.sh <vps-ip>
```

This will:
1. Build the Docker image locally (takes 3–5 minutes on first build)
2. Transfer the image to the VPS via `docker save | ssh docker load`
3. Update `WEB_IMAGE` in `.env.production`
4. Start `docker compose up -d web`
5. Health-check until 200 OK

## Step 7: Start all services

On the VPS:
```bash
ssh root@<vps-ip>
cd /opt/repeat

# Pull all pinned images
docker compose -f docker-compose.production.yml --env-file .env.production pull

# Start everything
docker compose -f docker-compose.production.yml --env-file .env.production up -d

# Verify all services are running
docker compose -f docker-compose.production.yml --env-file .env.production ps
```

Expected output: all 5 services (caddy, web, postgres, redis, n8n) show `Up`.

## Step 8: Run initial database migrations

```bash
# From local machine
./scripts/db-migrate-prod.sh <vps-ip>
```

Or from the VPS directly:
```bash
cd /opt/repeat
docker compose -f docker-compose.production.yml --env-file .env.production exec web \
    node --experimental-vm-modules node_modules/.bin/tsx apps/web/scripts/migrate.ts
```

## Step 9: Verify everything works

```bash
# Health check
curl https://<your-domain>/api/health
# Expected: {"ok":true,"version":"<sha>","commit":"<sha>"}

# Check all container health statuses
ssh root@<vps-ip> "docker compose -f /opt/repeat/docker-compose.production.yml ps"

# Check Caddy got a TLS cert
curl -I https://<your-domain>
# Expected: HTTP/2 200, with valid TLS cert from Let's Encrypt
```

## Subsequent deploys

From your local machine:
```bash
# Standard deploy (no migrations)
./scripts/deploy.sh <vps-ip>

# Deploy + run migrations
./scripts/deploy.sh <vps-ip> && ./scripts/db-migrate-prod.sh <vps-ip>
```

Or via GitHub Actions: go to Actions → "Deploy to production" → "Run workflow".

---

## Accessing n8n admin

n8n's UI is NOT public. To access it:

```bash
# SSH tunnel: forward n8n's internal port to your local machine
ssh -N -L 5678:n8n:5678 root@<vps-ip>

# Then open in browser
open http://localhost:5678
```

After first login, set up the n8n API key:
1. n8n UI → Settings → API → Generate API key
2. Copy the key
3. On the VPS: `nano /opt/repeat/.env.production` → update `N8N_API_KEY=<key>`
4. Restart the web service: `docker compose -f docker-compose.production.yml --env-file .env.production up -d web`

---

## Reloading Caddy config

If you change the Caddyfile:

```bash
# Copy the new Caddyfile to the VPS
scp infrastructure/caddy/Caddyfile root@<vps-ip>:/opt/repeat/caddy/

# Reload Caddy without downtime
ssh root@<vps-ip> "docker exec repeat-caddy-1 caddy reload --config /etc/caddy/Caddyfile"
```

---

## Viewing logs

```bash
# All services
ssh root@<vps-ip> "cd /opt/repeat && docker compose -f docker-compose.production.yml logs --tail 100 -f"

# Single service
ssh root@<vps-ip> "docker compose -f /opt/repeat/docker-compose.production.yml logs web --tail 100"
ssh root@<vps-ip> "docker compose -f /opt/repeat/docker-compose.production.yml logs n8n --tail 50"
ssh root@<vps-ip> "docker compose -f /opt/repeat/docker-compose.production.yml logs postgres --tail 50"
```

---

## Troubleshooting

### TLS cert not issued / Caddy error

Caddy issues certs on first start. This requires:
- DNS A record pointing to the VPS IP (step 2)
- Port 80 + 443 open in UFW (done by install-docker.sh)
- `ACME_EMAIL` set in `.env.production`

Check Caddy logs:
```bash
ssh root@<vps-ip> "docker compose -f /opt/repeat/docker-compose.production.yml logs caddy"
```

Common error: `no such host` — DNS hasn't propagated yet. Wait 5–30 minutes.

### Port blocked / can't reach the app

```bash
# On VPS: verify UFW rules
ssh root@<vps-ip> "ufw status verbose"

# Verify Caddy is listening
ssh root@<vps-ip> "docker compose -f /opt/repeat/docker-compose.production.yml ps caddy"
```

### Web app container crashes on startup

Almost always a missing or invalid environment variable. Check:
```bash
ssh root@<vps-ip> "docker compose -f /opt/repeat/docker-compose.production.yml logs web --tail 50"
```

Look for `Invalid environment variables:` — the app prints exactly which vars are wrong.

### Database not reachable

Check Postgres is healthy:
```bash
ssh root@<vps-ip> "docker compose -f /opt/repeat/docker-compose.production.yml ps postgres"
# Status should be "Up (healthy)"

# Test connection from web container
ssh root@<vps-ip> "docker compose -f /opt/repeat/docker-compose.production.yml exec web \
    node -e 'const p = require(\"postgres\"); const s = p(process.env.DATABASE_URL); s\`SELECT 1\`.then(() => { console.log(\"DB OK\"); s.end(); }).catch(e => { console.error(e.message); s.end(); })'"
```

### n8n keeps restarting

Usually: Postgres isn't healthy yet (n8n depends on it), or `N8N_ENCRYPTION_KEY` changed.

```bash
ssh root@<vps-ip> "docker compose -f /opt/repeat/docker-compose.production.yml logs n8n --tail 50"
```

If `N8N_ENCRYPTION_KEY` changed after n8n already stored credentials, the credential data is now corrupt. Solution: clear n8n's data volume and restart (this loses all n8n credentials — users must reconnect):
```bash
# WARNING: destroys all n8n credential data
ssh root@<vps-ip> "
    cd /opt/repeat
    docker compose -f docker-compose.production.yml --env-file .env.production stop n8n
    docker volume rm repeat_n8n-data
    docker compose -f docker-compose.production.yml --env-file .env.production up -d n8n
"
```

### Out of disk space

```bash
# Check disk usage
ssh root@<vps-ip> "df -h"

# Clean up Docker
ssh root@<vps-ip> "docker system prune -f"

# Check volume sizes
ssh root@<vps-ip> "docker system df -v"
```

---

## Backups

Manual Postgres dump (until automated backups are set up — post-PoC):
```bash
ssh root@<vps-ip> "
    docker compose -f /opt/repeat/docker-compose.production.yml --env-file .env.production exec -T postgres \
        pg_dumpall -U repeat > /opt/repeat/backup-\$(date +%Y%m%d).sql
"
scp root@<vps-ip>:/opt/repeat/backup-*.sql ./backups/
```
