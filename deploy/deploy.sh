#!/usr/bin/env bash
# Deploys the tip of develop once GitHub Actions has verified it.
# Run by realpool-deploy.timer. No credentials are needed: the repository is public.
set -euo pipefail

main() {
  local root=/opt/realpool
  # shellcheck source=/dev/null
  . "$root/deploy.conf" # REPO, DOMAIN
  exec 9>"$root/lock"
  flock -n 9 || exit 0
  cd "$root/app"

  local next current
  git fetch -q origin develop
  next=$(git rev-parse FETCH_HEAD)
  current=$(cat "$root/current" 2>/dev/null || true)
  [ "$next" = "$current" ] && exit 0
  [ "$next" = "$(cat "$root/failed" 2>/dev/null || true)" ] && exit 0
  verified "$next" || exit 0
  free "$current" "$next" || exit 0

  echo "Desplegando $next"
  git checkout -qf --detach "$next"
  if run "$next" build && start "$next"; then
    echo "$next" >"$root/current"
    rm -f "$root/failed" "$root/waiting"
    clean "$next" "$current"
    echo "Desplegado $next"
    return
  fi
  echo "$next" >"$root/failed"
  echo "Fallo al desplegar $next"
  if [ -n "$current" ]; then
    git checkout -qf --detach "$current"
    start "$current" && echo "Restaurado $current"
  fi
  exit 1
}

run() {
  local version=$1
  shift
  DOMAIN=$DOMAIN VERSION=$version docker compose -p realpool "$@"
}

# The aggregate CI job must have succeeded for this exact commit.
verified() {
  curl -fsS --max-time 20 \
    "https://api.github.com/repos/$REPO/commits/$1/check-runs?check_name=verificado" |
    python3 -c 'import json, sys
runs = json.load(sys.stdin)["check_runs"]
sys.exit(not any(r["conclusion"] == "success" and r["app"]["slug"] == "github-actions" for r in runs))'
}

health() {
  curl -fsS --max-time 10 --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/health/ready"
}

# Restarting ends the rooms in progress: wait for them, half an hour at most.
free() {
  local rooms since
  [ -n "$1" ] || return 0
  rooms=$(health 2>/dev/null | python3 -c 'import json, sys; print(json.load(sys.stdin).get("rooms", 0))' 2>/dev/null || echo 0)
  [ "$rooms" = 0 ] && return 0
  [ "$(cut -d' ' -f1 /opt/realpool/waiting 2>/dev/null)" = "$2" ] || echo "$2 $(date +%s)" >/opt/realpool/waiting
  since=$(cut -d' ' -f2 /opt/realpool/waiting)
  [ $(($(date +%s) - since)) -ge 1800 ] && return 0
  echo "En espera: $rooms salas abiertas"
  return 1
}

# Healthy means the public address serves this version over valid TLS.
start() {
  run "$1" up -d --no-build --wait --wait-timeout 120 || return 1
  for _ in $(seq 30); do
    health 2>/dev/null | grep -q "$1" && return 0
    sleep 4
  done
  return 1
}

# Keep the running version and the previous one.
clean() {
  local image
  for image in $(docker images --format '{{.Repository}}:{{.Tag}}' | grep -E '^realpoolsimulator-(server|edge):'); do
    case "$image" in *":$1" | *":${2:-$1}") ;; *) docker rmi "$image" >/dev/null || true ;; esac
  done
  docker builder prune -f --filter until=168h >/dev/null || true
}

main "$@"
