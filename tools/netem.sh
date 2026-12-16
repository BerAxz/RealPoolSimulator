#!/bin/sh
set -eu
# All changes confined to a fresh network namespace, including loopback.
exec unshare -Urn sh -eu -c '
ip link set lo up
tc qdisc add dev lo root handle 1: prio bands 3 priomap 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0
tc qdisc add dev lo parent 1:3 handle 30: netem delay 75ms 15ms loss 2% seed 607
for port in sport dport; do
 tc filter add dev lo protocol ip parent 1: prio 1 u32 match ip "$port" 3000 0xffff flowid 1:3
done
trap "tc -s qdisc show dev lo" EXIT
if [ "${BLOCK_TCP:-0}" = 1 ]; then
 (
  attempts=0
  until tc -s qdisc show dev lo | grep -A1 "qdisc netem" | grep -Eq "Sent [2-9][0-9]{5,} bytes"; do
    attempts=$((attempts+1))
    [ "$attempts" -lt 1200 ] || exit 1
    sleep .1
  done
  tc qdisc change dev lo parent 1:3 handle 30: netem loss 100%
  echo "TCP blocked"
  sleep 2
  tc -s qdisc show dev lo
  tc qdisc change dev lo parent 1:3 handle 30: netem delay 75ms 15ms loss 2% seed 607
  echo "TCP restored"
 ) &
 blocker=$!
fi
node_modules/.bin/playwright test online --reporter=line
if [ -n "${blocker:-}" ]; then wait "$blocker"; fi
'
