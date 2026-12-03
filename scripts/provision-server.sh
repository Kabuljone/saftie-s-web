#!/bin/bash
# One-time setup of a fresh Ubuntu 24.04 VPS for SAFTAZ.MN. Run as root:
#   curl -fsSLO https://raw.githubusercontent.com/Kabuljone/saftie-s-web/main/scripts/provision-server.sh
#   DEPLOY_SSH_KEY="ssh-ed25519 AAAA... you@laptop" bash provision-server.sh
#
# What it does: updates the system, enables automatic security updates, creates the `deploy` user
# (SSH key login only), disables root/password SSH login, sets up a firewall (SSH + HTTP/HTTPS only),
# fail2ban, a 2 GB swap file, Docker Engine + Compose, and clones the repo to /srv/saftaz.
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/Kabuljone/saftie-s-web.git}"
APP_DIR="${APP_DIR:-/srv/saftaz}"
DEPLOY_USER="${DEPLOY_USER:-deploy}"
: "${DEPLOY_SSH_KEY:?Set DEPLOY_SSH_KEY to your public SSH key (the line from ~/.ssh/id_ed25519.pub)}"

[ "$(id -u)" -eq 0 ] || { echo "Run as root." >&2; exit 1; }
export DEBIAN_FRONTEND=noninteractive

echo "==> System update"
apt-get update -y
apt-get upgrade -y
apt-get install -y ca-certificates curl git ufw fail2ban unattended-upgrades
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> Deploy user"
id "$DEPLOY_USER" >/dev/null 2>&1 || adduser --disabled-password --gecos "" "$DEPLOY_USER"
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh"
grep -qxF "$DEPLOY_SSH_KEY" "/home/$DEPLOY_USER/.ssh/authorized_keys" 2>/dev/null || echo "$DEPLOY_SSH_KEY" >> "/home/$DEPLOY_USER/.ssh/authorized_keys"
chown "$DEPLOY_USER:$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh/authorized_keys"
chmod 600 "/home/$DEPLOY_USER/.ssh/authorized_keys"

echo "==> SSH hardening (key-only, no root login)"
cat > /etc/ssh/sshd_config.d/99-saftaz.conf <<'EOF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
EOF
sshd -t && systemctl reload ssh

echo "==> Firewall"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "==> fail2ban"
systemctl enable --now fail2ban

echo "==> Swap (2 GB)"
if ! grep -q /swapfile < <(swapon --show); then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> Docker"
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
usermod -aG docker "$DEPLOY_USER"
systemctl enable --now docker

echo "==> App folder"
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$APP_DIR"
if [ ! -d "$APP_DIR/.git" ]; then
  sudo -u "$DEPLOY_USER" git clone "$REPO_URL" "$APP_DIR"
fi
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$APP_DIR/nginx/certs" "$APP_DIR/backups"

cat <<MSG

Done. Next steps (as $DEPLOY_USER, see docs/LAUNCH.md):
  ssh $DEPLOY_USER@<server-ip>
  cd $APP_DIR
  cp .env.example .env && nano .env              # fill in secrets
  nano nginx/certs/origin.pem nginx/certs/origin.key && chmod 600 nginx/certs/origin.key
  docker compose build
  docker compose --profile setup run --rm setup
  docker compose up -d
Note: root SSH login is now disabled — keep your deploy key safe.
MSG
