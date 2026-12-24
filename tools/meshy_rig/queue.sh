#!/bin/bash
# queue.sh <jobs> <threads> <script> [slugs...]  - one Blender per model, bounded parallelism
J=$1; T=$2; S=$3; shift 3; cd /c/cc_heapstorm_swarm/scratch_lane4; mkdir -p logs
if [ $# -eq 0 ]; then set -- $(sort -t$'\t' -k4 -nr ../meshy_originals_slug_map.tsv | tr -d '\r' | cut -f1 | grep -v '^slug$'); fi
printf '%s\n' "$@" | xargs -P $J -I{} sh -c '"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" --background --threads '$T' --python '$S' -- --force {} > logs/'$(basename $S .py)'_{}.log 2>&1'
