#!/usr/bin/env bash
# Prepares a server with Docker and Compose. Usage:
#   sudo bash install.sh usuario/repositorio dominio
set -euo pipefail
repo=${1:?usuario/repositorio} domain=${2:?dominio} root=/opt/realpool
install -d -m 755 "$root"
[ -d "$root/app/.git" ] || git clone -q --branch develop "https://github.com/$repo.git" "$root/app"
printf 'REPO=%s\nDOMAIN=%s\n' "$repo" "$domain" >"$root/deploy.conf"
install -m 644 "$root"/app/deploy/realpool-deploy.{service,timer} /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now realpool-deploy.timer
