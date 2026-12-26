#!/bin/sh
# Each kind of player in its own process: sh bots.sh <games each>
cd "$(dirname "$0")"; for b in careful leader moderate chatty idle militia; do node sim.test.js ${1:-12} '' $b & done; wait
