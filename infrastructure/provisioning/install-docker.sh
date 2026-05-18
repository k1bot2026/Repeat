#!/usr/bin/env bash
# install-docker.sh — configure a fresh Ubuntu 24.04 VPS for Repeat.
#
# Run this script ON the VPS (as root), after SSH-ing in:
#   ssh root@<vps-ip>
#   curl -fsSL https://raw.githubusercontent.com/.../install-docker.sh | bash
#
# OR copy and run directly:
#   scp infrastructure/provisioning/install-docker.sh root@<vps-ip>:/tmp/
#   ssh root@<vps-ip> bash /tmp/install-docker.sh
#
# Idempotent: safe to re-run. Existing installs are not downgraded.
#
# What this script does:
#   1. System update + security packages
#   2. Docker Engine + Compose plugin (from Docker's official repo)
#   3. UFW firewall: allow 22/tcp, 80/tcp, 443/tcp; deny everything else
#   4. fail2ban on SSH (brute-force protection)
#   5. Unattended security upgrades (automatic kernel/package patches)
#   6. Create /opt/repeat deployment directory

set -euo pipefail

# ─── Must run as root ───────────────────────────────────────────────────────
if [[ "$(id -u)" -ne 0 ]]; then
    echo "ERROR: This script must run as root on the VPS."
    echo "Usage: ssh root@<vps-ip> bash install-docker.sh"
    exit 1
fi

echo "==> [1/6] Updating system packages..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get upgrade -qy

echo "==> [2/6] Installing base dependencies..."
apt-get install -qy \
    ca-certificates \
    curl \
    gnupg \
    lsb-release \
    ufw \
    fail2ban \
    unattended-upgrades \
    apt-listchanges

# ─── Docker ────────────────────────────────────────────────────────────────
echo "==> [3/6] Installing Docker Engine + Compose plugin..."

if ! command -v docker &>/dev/null; then
    # Add Docker's official GPG key
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
        -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc

    # Add Docker repository
    echo \
        "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
        https://download.docker.com/linux/ubuntu \
        $(lsb_release -cs) stable" \
        > /etc/apt/sources.list.d/docker.list

    apt-get update -q
    apt-get install -qy \
        docker-ce \
        docker-ce-cli \
        containerd.io \
        docker-buildx-plugin \
        docker-compose-plugin

    systemctl enable docker
    systemctl start docker
    echo "    Docker installed: $(docker --version)"
else
    echo "    Docker already installed: $(docker --version)"
fi

# ─── UFW Firewall ──────────────────────────────────────────────────────────
echo "==> [4/6] Configuring UFW firewall..."

# Ensure UFW is available
ufw --force reset

ufw default deny incoming
ufw default allow outgoing

# SSH — allow before enabling (otherwise we lock ourselves out)
ufw allow 22/tcp comment "SSH"
ufw allow 80/tcp comment "HTTP (Caddy → HTTPS redirect)"
ufw allow 443/tcp comment "HTTPS (Caddy)"

# Enable UFW (--force skips the interactive prompt)
ufw --force enable

echo "    UFW status:"
ufw status verbose

# ─── fail2ban ──────────────────────────────────────────────────────────────
echo "==> [5/6] Configuring fail2ban..."

cat > /etc/fail2ban/jail.local <<'EOF'
[DEFAULT]
bantime  = 3600
findtime = 600
maxretry = 5

[sshd]
enabled = true
port    = ssh
logpath = %(sshd_log)s
backend = %(syslog_backend)s
EOF

systemctl enable fail2ban
systemctl restart fail2ban
echo "    fail2ban configured (SSH: 5 retries → 1h ban)"

# ─── Unattended upgrades ───────────────────────────────────────────────────
echo "==> [6/6] Enabling unattended security upgrades..."

cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
EOF

cat > /etc/apt/apt.conf.d/50unattended-upgrades <<'EOF'
Unattended-Upgrade::Allowed-Origins {
    "${distro_id}:${distro_codename}-security";
};
Unattended-Upgrade::Automatic-Reboot "false";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
EOF

systemctl enable unattended-upgrades
echo "    Unattended upgrades enabled (security patches only, no auto-reboot)"

# ─── Deployment directory ──────────────────────────────────────────────────
echo "==> Creating deployment directory /opt/repeat..."
mkdir -p /opt/repeat/caddy

echo ""
echo "======================================================"
echo "  VPS setup complete."
echo "======================================================"
echo ""
echo "Docker version: $(docker --version)"
echo "Compose version: $(docker compose version)"
echo ""
echo "Next steps:"
echo "  1. Copy infrastructure/docker-compose.production.yml to /opt/repeat/"
echo "  2. Copy infrastructure/caddy/Caddyfile to /opt/repeat/caddy/"
echo "  3. Copy infrastructure/postgres-init.sh to /opt/repeat/"
echo "  4. Create /opt/repeat/.env.production (see infrastructure/.env.production.example)"
echo "  5. cd /opt/repeat && docker compose -f docker-compose.production.yml --env-file .env.production up -d"
echo ""
echo "See infrastructure/provisioning/README.md for the full runbook."
