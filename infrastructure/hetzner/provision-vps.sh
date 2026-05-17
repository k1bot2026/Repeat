#!/bin/bash
# Provision a new Hetzner VPS for Repeat
# Run on a freshly created CX32 (Ubuntu 24.04 LTS)
set -euo pipefail

echo "=== Repeat VPS provisioning ==="

# Update system
apt update && apt upgrade -y

# Install essentials
apt install -y curl wget git ufw fail2ban unattended-upgrades \
    ca-certificates gnupg lsb-release

# Docker installation
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | \
    gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu \
  $(lsb_release -cs) stable" | \
  tee /etc/apt/sources.list.d/docker.list > /dev/null

apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Create non-root user
useradd -m -s /bin/bash -G docker,sudo repeat
echo "repeat ALL=(ALL) NOPASSWD: /usr/bin/docker, /usr/bin/docker-compose" > /etc/sudoers.d/repeat

# UFW firewall
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# fail2ban for SSH
systemctl enable fail2ban
systemctl start fail2ban

# Unattended upgrades
dpkg-reconfigure --priority=low unattended-upgrades

# SSH hardening
sed -i 's/^#PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
sed -i 's/^#PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
sed -i 's/^PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
systemctl restart sshd

# Create app directory
mkdir -p /opt/repeat
chown repeat:repeat /opt/repeat

echo "=== Provisioning complete ==="
echo "Next steps:"
echo "1. Switch to 'repeat' user: su - repeat"
echo "2. Add your SSH key for the repeat user"
echo "3. Clone the repo to /opt/repeat"
echo "4. Set up .env file"
echo "5. cd /opt/repeat/infrastructure/docker && docker compose up -d"
