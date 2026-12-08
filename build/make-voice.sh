#!/usr/bin/env bash
# Builds app/voice-data.js: the built-in spoken counts (1 to 12) in English and Spanish.
# The source recordings are build/voice/en.mp3 and build/voice/es.mp3: one take each of "One! Two! … Twelve!"
# made with Higgsfield (ElevenLabs Eleven v4 Turbo, voice "Brielle"). This script cuts each take at the pauses
# into 12 clips, trims and evens out the loudness, and stores them as base64 MP3. Needs ffmpeg and python3.
#   bash build/make-voice.sh   then   npm run sync-core   (copies it to the phone app)
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
for lang in en es; do
  src="build/voice/$lang.mp3"
  # the middle of each pause is where one count ends and the next begins
  cuts=$(ffmpeg -hide_banner -i "$src" -af silencedetect=noise=-35dB:d=0.12 -f null - 2>&1 \
    | grep -o 'silence_\(start\|end\): [0-9.]*' | awk '{print $2}' | paste - - | awk '{printf "%.3f\n", ($1+$2)/2}')
  n=$(echo "$cuts" | wc -l)
  [ "$n" -ge 11 ] || { echo "expected 11+ pauses in $src, found $n" >&2; exit 1; }
  starts=(0 $(echo "$cuts" | head -11))
  ends=($(echo "$cuts" | head -11) 999)
  for i in $(seq 0 11); do
    ffmpeg -loglevel error -y -ss "${starts[$i]}" -to "${ends[$i]}" -i "$src" \
      -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,afade=t=in:d=0.02,areverse,afade=t=in:d=0.005,loudnorm=I=-16:TP=-2" \
      -ar 24000 -ac 1 -c:a libmp3lame -b:a 48k "$tmp/$lang$((i+1)).mp3"
  done
done
python3 - "$tmp" <<'PY'
import base64, json, sys
d = sys.argv[1]
data = {lang: [base64.b64encode(open(f'{d}/{lang}{i}.mp3', 'rb').read()).decode() for i in range(1, 13)] for lang in ('en', 'es')}
open('app/voice-data.js', 'w').write('/* Built-in spoken counts 1 to 12 (MP3, base64), English and Spanish, cut from build/voice/*.mp3 by build/make-voice.sh. */\n'
  "(function (root) { root.SVoiceData = " + json.dumps(data) + "; })(typeof window !== 'undefined' ? window : globalThis);\n")
PY
rm -r "$tmp"
echo "wrote app/voice-data.js"
