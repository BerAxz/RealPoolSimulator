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
node_modules/.bin/playwright test online --reporter=line
'
