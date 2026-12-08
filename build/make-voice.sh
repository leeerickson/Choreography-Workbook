#!/usr/bin/env bash
# Builds app/voice-data.js: the built-in spoken counts (1 to 12) in English and Spanish, made with espeak-ng
# (https://github.com/espeak-ng/espeak-ng). Needs espeak-ng, ffmpeg and python3.
#   bash build/make-voice.sh   then   npm run sync-core   (copies it to the phone app)
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
en=(one two three four five six seven eight nine ten eleven twelve)
es=(uno dos tres cuatro cinco seis siete ocho nueve diez once doce)
for i in $(seq 1 12); do
  espeak-ng -v en-us+f3 -s 190 -a 180 -w "$tmp/en$i.wav" "${en[$((i-1))]}"
  espeak-ng -v es-419+f3 -s 190 -a 180 -w "$tmp/es$i.wav" "${es[$((i-1))]}"
done
for f in "$tmp"/*.wav; do
  ffmpeg -loglevel error -y -i "$f" -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,afade=t=in:d=0.02,areverse,afade=t=in:d=0.008,adelay=15,loudnorm=I=-16:TP=-2" -ar 16000 -ac 1 -c:a libmp3lame -b:a 32k "${f%.wav}.mp3"
done
python3 - "$tmp" <<'PY'
import base64, json, sys
d = sys.argv[1]
data = {lang: [base64.b64encode(open(f'{d}/{lang}{i}.mp3', 'rb').read()).decode() for i in range(1, 13)] for lang in ('en', 'es')}
open('app/voice-data.js', 'w').write('/* Built-in spoken counts 1 to 12 (MP3, base64), English and Spanish, made with espeak-ng by build/make-voice.sh. */\n'
  "(function (root) { root.SVoiceData = " + json.dumps(data) + "; })(typeof window !== 'undefined' ? window : globalThis);\n")
PY
rm -r "$tmp"
echo "wrote app/voice-data.js"
