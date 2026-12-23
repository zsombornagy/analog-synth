#!/bin/sh
# Prints each demo instrument's solo level before the master bus (needs a Python with numpy as $PY).
for i in 0 1 2 3 4 5 6; do
  SOLO=$i SECONDS=${SECONDS_:-56} npx vite-node scripts/render-demo.ts "$OUT/solo$i.wav" >/dev/null
  printf "inst %s " $i; $PY "$ANALYZE" "$OUT/solo$i.wav" 100 | head -1
done
