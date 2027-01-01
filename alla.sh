#!/bin/bash
# Kor personerna, hogst tre at gangen. Utskrifterna ligger i $LOGG.
cd "$(dirname "$0")"; export BAS=${BAS:-https://kvittobo.com} LOGG=${LOGG:-/tmp/kvittobo-test-kvall/logg}; mkdir -p "$LOGG"
printf '%s\n' ${@:-viktor david nora emma lina maja sara lydia klara} | xargs -P 3 -I{} sh -c 'node {}.mjs > "$LOGG/{}.txt" 2>&1; echo "{} klar: $(grep -c "^OK" "$LOGG/{}.txt") OK, $(grep -c "^FEL" "$LOGG/{}.txt") FEL"'
