#!/usr/bin/env bash
# Record the Discord teaser from a test-logseq-desktop instance (port 9347, or PORT=) that has Journal Grid loaded and the
# example December seeded (scripts/e2e/seed-month.js), then encode docs/media/journal-grid-teaser.mp4.
# Frames are CDP screencast frames; their timestamps drive the encode, so the video runs in real time.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); repo=$(cd "$here/../.." && pwd)
S=~/.claude/skills/test-logseq-desktop/scripts
work=$(mktemp -d); mkdir "$work/frames"
node "$S/frame.mjs" "$here/reset.js" --frame journal-grid --port "${PORT:-9347}"
REPO="$repo" DIR="$work/frames" node "$S/frame.mjs" "$here/teaser.js" --frame journal-grid --port "${PORT:-9347}"
python3 - "$work" <<'PY'
import os, re, sys
w = sys.argv[1]; fs = sorted(os.listdir(f"{w}/frames"))
ts = [float(re.search(r"_(\d+\.\d+)\.jpg", f).group(1)) for f in fs]
with open(f"{w}/list.txt", "w") as o:
    for i, f in enumerate(fs):
        o.write(f"file 'frames/{f}'\nduration {max((ts[i+1]-ts[i]) if i+1 < len(fs) else 1.0, 0.001):.4f}\n")
    o.write(f"file 'frames/{fs[-1]}'\n")
PY
(cd "$work" && ffmpeg -hide_banner -loglevel error -y -f concat -safe 0 -i list.txt \
  -vf "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p" -c:v libx264 -preset slow -crf 20 -movflags +faststart \
  "$repo/docs/media/journal-grid-teaser.mp4")
ls -lh "$repo/docs/media/journal-grid-teaser.mp4"
