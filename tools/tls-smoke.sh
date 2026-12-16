#!/bin/sh
# Run from repository root on Linux with local Docker bridge access.
set -eu
name="rps06-$(node -p 'crypto.randomUUID()')"
cleanup(){
  docker stop -t 2 "$name-edge" "$name-server" >/dev/null || true
  for n in srv a b; do docker network rm "$name-$n" >/dev/null || true; done
}
trap cleanup EXIT
for n in srv a b; do docker network create --internal "$name-$n" >/dev/null; done
docker run --rm -d --read-only --network "$name-srv" --network-alias server --name "$name-server" -e ORIGIN=https://localhost realpoolsimulator-server
docker run --rm -d --network "$name-srv" --name "$name-edge" -e DOMAIN=localhost realpoolsimulator-edge
for n in a b; do docker network connect "$name-$n" "$name-edge"; done
sleep 2
address(){
  docker network inspect "$name-$1" -f '{{range .Containers}}{{.IPv4Address}}{{end}}' | cut -d/ -f1
}
node tools/tls-smoke.mjs "$(address a)" "$(address b)"
