#!/usr/bin/env bash
# The social videos of docs/PROMO.md, from the game itself: records what they show (rec.mjs), renders their words in
# the game's font (texts.mjs), then edits them (v1_visages.py, v2_dodochr.py, v3_nuit.py).
#
#   tools/promo/make.sh [lang] [v1|v2|v3|all] [--sheet]
#
#   lang      fr (default) or en
#   --sheet   a contact sheet of each video (promo-out/chk/) instead of the video: to check the framing quickly
#
# Needs: the project's dependencies (npm ci) with Playwright's Chromium, ffmpeg, and Python 3 with Pillow and numpy.
# Everything goes to promo-out/ (or $PROMO_OUT): the recordings are kept from one run to the next. Delete one to
# record it again, or set REC=1 to record them all again (after a change to the game: a new sprite, a new line…).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
lang="${1:-fr}"
what="${2:-all}"
sheet="${3:-}"
out="${PROMO_OUT:-$repo/promo-out}"

# rec <job> <lang|-> : a recording of the game, in this language (- : one for every language: sound, wordless shots).
rec() {
  local job="$1" l="$2" dir
  if [[ "$l" == "-" ]]; then dir="$out/rec/$job"; l=fr; else dir="$out/$l/rec/$job"; fi
  if [[ -f "$dir/times.json" && -z "${REC:-}" ]]; then return 0; fi
  echo "· recording $job ($l)"
  rm -rf "$dir"
  node "$here/rec.mjs" "$here/jobs/$job.json" "$dir" "$l"
}

echo "· texts ($lang)"
node "$here/texts.mjs" "$lang" "$out/$lang/texts"
mkdir -p "$out/out" "$out/chk"

if [[ "$what" == all || "$what" == v1 ]]; then
  rec manege "$lang"; rec musique-manege -; rec sfx -
  python3 "$here/v1_visages.py" --lang "$lang" --work "$out" $sheet
fi
if [[ "$what" == all || "$what" == v2 ]]; then
  rec effacement "$lang"; rec regard "$lang"; rec regard-efface "$lang"; rec titre "$lang"
  rec musique-dodo -; rec sfx -
  python3 "$here/v2_dodochr.py" --lang "$lang" --work "$out" $sheet
fi
if [[ "$what" == all || "$what" == v3 ]]; then
  rec regard "$lang"; rec appel "$lang"; rec titre "$lang"
  for j in prologue c3-final final neons plage musique-void musique-dodo sfx; do rec "$j" -; done
  python3 "$here/v3_nuit.py" --lang "$lang" --work "$out" $sheet
fi
