/* Spoken counts, shared by the desktop app (app/voice.js) and the phone app (mobile/www/voice.js; npm run sync-core).

   SVoice.load(ac, which)      which = 'en' | 'es' (woman) | 'enM' | 'esM' (man) | 'mine'. Gets the sounds for counts 1 to 12 ready.
   SVoice.say(ac, n, when, gap) says count n at AudioContext time `when`; gap = seconds to the next count (falls back to a click if there's no sound).
   SVoice.setMine(buffers)     your own recorded counts (AudioBuffers, index 0 = "one").
   SVoice.split(buffer, n)     cuts one recording of someone saying "one, two, three…" into n separate counts, by
                               the quiet gaps between the words. Returns n AudioBuffers, or null if it can't find n.
   The built-in voices are recordings made with Higgsfield (ElevenLabs), cut into counts by build/make-voice.sh into
   app/voice-data.js, with a faster copy of each word at the same pitch for quick tempos (never sped up by changing pitch). */
(function (root) {
  'use strict';
  const VOICES = ['en', 'enM', 'es', 'esM'], bufs = { mine: null };
  let which = 'en';
  const known = w => w === 'mine' || VOICES.includes(w);
  function b64ToAb(b64) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
  const decode = (ac, ab) => new Promise((res, rej) => { const p = ac.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
  async function load(ac, w) {
    which = known(w) ? w : 'en';
    if (which === 'mine' || bufs[which] || !root.SVoiceData || !root.SVoiceData[which]) return ready();
    const get = k => root.SVoiceData[k] ? Promise.all(root.SVoiceData[k].map(b => decode(ac, b64ToAb(b)))) : null;
    try { const [n, f] = await Promise.all([get(which), get(which + 'F')]); bufs[which] = n; bufs[which + 'F'] = f; } catch (e) { bufs[which] = null; }
    return ready();
  }
  const ready = () => !!(bufs[which] && bufs[which].length);
  function setMine(list) { bufs.mine = list && list.length ? list : null; }
  function click(ac, when, accent) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = accent ? 1760 : 1175;
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(accent ? 0.22 : 0.13, when + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
    o.connect(g).connect(ac.destination); o.start(when); o.stop(when + 0.08);
  }
  // gap (optional): seconds until the next count. If the word wouldn't finish in time, the faster copy is used (same
  // pitch, so the voice stays natural), and each word fades out as the next one starts.
  let last = null;
  function say(ac, n, when, gap) {
    const L = bufs[which]; when = Math.max(when || 0, ac.currentTime);
    let b = L && L[(n - 1) % L.length];
    if (!b) { click(ac, when, n === 1); return null; }
    const LF = bufs[which + 'F'], fast = LF && LF[(n - 1) % LF.length];
    if (gap > 0 && b.duration > gap * 0.92 && fast) b = fast;
    const s = ac.createBufferSource(), g = ac.createGain(), vol = which === 'mine' ? 1 : 0.9; s.buffer = b;
    g.gain.setValueAtTime(vol, when);
    if (last && last.end > when) { try { last.g.gain.setValueAtTime(last.vol, Math.max(ac.currentTime, when - 0.03)); last.g.gain.linearRampToValueAtTime(0, when); } catch (_) {} }
    s.connect(g).connect(ac.destination); s.start(when);
    last = { g, vol, end: when + b.duration };
    return s;
  }
  // Cut a recording of "one, two, …" into n words at the quiet gaps.
  function split(buf, n) {
    const d = buf.getChannelData(0), sr = buf.sampleRate, fr = Math.round(sr * 0.01), F = Math.floor(d.length / fr), rms = new Float32Array(F);
    let peak = 0;
    for (let i = 0; i < F; i++) { let s = 0; for (let j = i * fr; j < (i + 1) * fr; j++) s += d[j] * d[j]; rms[i] = Math.sqrt(s / fr); peak = Math.max(peak, rms[i]); }
    if (peak < 0.01) return null;
    const thr = Math.max(0.006, peak * 0.12), segs = [];
    let st = -1, quiet = 0;
    for (let i = 0; i < F; i++) {
      if (rms[i] >= thr) { if (st < 0) st = i; quiet = 0; }
      else if (st >= 0 && ++quiet > 12) { segs.push([st, i - quiet]); st = -1; quiet = 0; }   // 120 ms of quiet ends a word
    }
    if (st >= 0) segs.push([st, F - 1]);
    // Some words have a short silent moment inside them ("six", "eight"). With too many pieces, join the ones with
    // the shortest gap between them (only gaps under 250 ms, so separate words never join) until there are n.
    while (segs.length > n) {
      let k = -1, best = 25;
      for (let i = 1; i < segs.length; i++) { const g = segs[i][0] - segs[i - 1][1]; if (g < best) { best = g; k = i; } }
      if (k < 0) break;
      segs.splice(k - 1, 2, [segs[k - 1][0], segs[k][1]]);
    }
    const words = segs.filter(([a, b]) => b - a >= 6);   // at least 60 ms
    if (words.length !== n) return null;
    return words.map(([a, b]) => {
      const s0 = Math.max(0, (a - 2) * fr), s1 = Math.min(d.length, (b + 4) * fr), len = s1 - s0, out = new AudioBuffer({ length: len, sampleRate: sr, numberOfChannels: 1 }), o = out.getChannelData(0);
      let m = 0; for (let i = 0; i < len; i++) m = Math.max(m, Math.abs(d[s0 + i]));
      const k = m > 0 ? Math.min(4, 0.9 / m) : 1, fade = Math.min(len >> 2, Math.round(sr * 0.015));
      for (let i = 0; i < len; i++) { let v = d[s0 + i] * k; if (i < fade) v *= i / fade; if (i > len - fade) v *= (len - i) / fade; o[i] = v; }
      return out;
    });
  }
  // AudioBuffer <-> plain numbers, so recordings can be kept in the app's storage.
  function pack(b) { const c = b.getChannelData(0), k = Math.max(1, Math.floor(b.sampleRate / 16000)), d = []; for (let i = 0; i + k <= c.length; i += k) { let s = 0; for (let j = 0; j < k; j++) s += c[i + j]; d.push(Math.round(s / k * 32767)); } return { sr: b.sampleRate / k, d }; }
  function unpack(o) { const b = new AudioBuffer({ length: o.d.length, sampleRate: o.sr, numberOfChannels: 1 }), c = b.getChannelData(0); o.d.forEach((v, i) => { c[i] = v / 32767; }); return b; }
  /* The settings panel, the same in both apps. o: {getAC, getMeta, setMeta, toast, count: () => how many counts to record} */
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function panelHtml(o) {
    const n = o.count();
    return `<div class="vc"><div class="vc-row"><select id="vcWhich" aria-label="Voice"><option value="en">Built-in voice (English, woman)</option><option value="enM">Built-in voice (English, man)</option><option value="es">Voz incorporada (español, mujer)</option><option value="esM">Voz incorporada (español, hombre)</option><option value="mine" ${bufs.mine ? '' : 'disabled'}>My own voice${bufs.mine ? '' : ' (record it first)'}</option></select>
      <button class="btn small" id="vcTest" data-icon="volume-2" type="button">Hear it</button></div>
      <p class="muted vc-help">Record your own: click <b>Record my counts</b>, then say ${esc(Array.from({ length: n }, (_, i) => i + 1).join(', '))} with a short gap between each, and click Stop.</p>
      <div class="vc-row"><button class="btn small" id="vcRec" data-icon="circle-stop" type="button">Record my counts</button><span class="muted" id="vcMsg"></span></div></div>`;
  }
  function bindPanel(r, o) {
    const q = s => r.querySelector(s), msg = t => { q('#vcMsg').textContent = t; };
    q('#vcWhich').value = which;
    q('#vcWhich').addEventListener('change', async e => { try { localStorage.setItem('voiceWhich', e.target.value); } catch (_) {} await load(o.getAC(), e.target.value); });
    q('#vcTest').addEventListener('click', async () => { const ac = o.getAC(); if (!ac) return; await load(ac, which); const t = ac.currentTime + 0.1; for (let i = 0; i < Math.min(8, o.count()); i++) say(ac, i + 1, t + i * 0.5, 0.5); });
    let rec = null;
    q('#vcRec').addEventListener('click', async () => {
      if (rec) { rec.mr.stop(); return; }
      let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch (e) { msg("Couldn't use the microphone. Allow it in settings and try again."); return; }
      const chunks = [], mr = new MediaRecorder(stream); rec = { mr };
      mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach(t => t.stop()); rec = null; q('#vcRec').textContent = 'Record my counts'; msg('Listening back…');
        const n = o.count(); let parts = null;
        try { parts = split(await decode(o.getAC(), await new Blob(chunks, { type: mr.mimeType }).arrayBuffer()), n); } catch (e) { parts = null; }
        if (!parts) { msg(`I couldn't hear ${n} separate counts. Try again, a little louder, with a short gap between each.`); return; }
        setMine(parts); await o.setMeta('voiceMine', parts.map(pack)); which = 'mine'; try { localStorage.setItem('voiceWhich', 'mine'); } catch (_) {}
        const sel = q('#vcWhich'), opt = sel.querySelector('option[value="mine"]'); opt.disabled = false; opt.textContent = 'My own voice'; sel.value = 'mine';
        msg(`Got all ${n}. Your voice now says the counts.`); o.toast && o.toast('Saved your counts.');
      };
      mr.start(); q('#vcRec').textContent = 'Stop'; msg('Recording… say the counts now.');
    });
  }
  // On start: your saved recording and the voice you chose last time.
  async function init(o) {
    try { const m = await o.getMeta('voiceMine', null); if (m && m.length) setMine(m.map(unpack)); } catch (_) {}
    let w = root.SI18N && root.SI18N.lang === 'es' ? 'es' : 'en'; try { const v = localStorage.getItem('voiceWhich'); if (known(v)) w = v; } catch (_) {}
    which = w === 'mine' && !bufs.mine ? 'en' : w;
  }
  root.SVoice = { panelHtml, bindPanel, init, decode, load, say, click, setMine, split, pack, unpack, ready, get which() { return which; }, hasMine: () => !!bufs.mine };
})(typeof window !== 'undefined' ? window : globalThis);
