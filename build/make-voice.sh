#!/usr/bin/env bash
# Builds app/voice-data.js: the built-in spoken counts (1 to 12).
# Source recordings in build/voice/, each one calm take of "One. Two. … Twelve." made with Higgsfield
# (ElevenLabs Eleven v4 Turbo, stability 0.8):
#   en.mp3, es.mp3     woman's voice ("Maeve"), English and Spanish
#   enM.mp3, esM.mp3   man's voice ("Holden"), English and Spanish
# Each take is cut at the pauses into 12 clips, trimmed and evened out. Every clip is also stored 1.35× faster at the
# same pitch (keys ending in F), which the app uses when the next count comes before the word would finish.
# Needs ffmpeg and python3.   bash build/make-voice.sh   then   npm run sync-core
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
KEYS="en es enM esM"
for key in $KEYS; do
  src="build/voice/$key.mp3"
  cuts=$(ffmpeg -hide_banner -i "$src" -af silencedetect=noise=-35dB:d=0.12 -f null - 2>&1 \
    | grep -o 'silence_\(start\|end\): [0-9.]*' | awk '{print $2}' | paste - - | awk '{printf "%.3f\n", ($1+$2)/2}')
  n=$(echo "$cuts" | wc -l)
  [ "$n" -ge 11 ] || { echo "expected 11+ pauses in $src, found $n" >&2; exit 1; }
  starts=(0 $(echo "$cuts" | head -11)); ends=($(echo "$cuts" | head -11) 999)
  TRIM="silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,afade=t=in:d=0.02,areverse,afade=t=in:d=0.005"
  for i in $(seq 0 11); do
    ffmpeg -loglevel error -y -ss "${starts[$i]}" -to "${ends[$i]}" -i "$src" -af "$TRIM,loudnorm=I=-16:TP=-2" -ar 24000 -ac 1 -c:a libmp3lame -b:a 40k "$tmp/$key$((i+1)).mp3"
    ffmpeg -loglevel error -y -ss "${starts[$i]}" -to "${ends[$i]}" -i "$src" -af "$TRIM,atempo=1.35,loudnorm=I=-16:TP=-2" -ar 24000 -ac 1 -c:a libmp3lame -b:a 40k "$tmp/${key}F$((i+1)).mp3"
  done
done
python3 - "$tmp" $KEYS <<'PY'
import base64, json, sys
d, keys = sys.argv[1], sys.argv[2:]
data = {}
for k in keys:
    for kk in (k, k + 'F'):
        data[kk] = [base64.b64encode(open(f'{d}/{kk}{i}.mp3', 'rb').read()).decode() for i in range(1, 13)]
open('app/voice-data.js', 'w').write('/* Built-in spoken counts 1 to 12 (MP3, base64), cut from build/voice/*.mp3 by build/make-voice.sh.\n   en/es: woman, enM/esM: man; keys ending in F are the same words 1.35x faster at the same pitch. */\n'
  "(function (root) { root.SVoiceData = " + json.dumps(data) + "; })(typeof window !== 'undefined' ? window : globalThis);\n")
PY
rm -r "$tmp"
echo "wrote app/voice-data.js"
