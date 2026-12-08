// Lists the interface text in the apps, for translating: node build/i18n-extract.js > strings.json
// HTML text and the placeholder/title/aria-label attributes, plus string literals in the scripts that look like
// sentences or labels. Template literals become patterns: `Formation ${i} of ${n}` -> "Formation {} of {}".
const fs = require('fs'), path = require('path');
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['app/index.html', 'mobile/www/index.html', 'app/voice.js', 'app/marks.js', 'app/stagecore.js'];
const out = new Set();
const looksLikeText = s => /[A-Za-z]{2}/.test(s) && !/^[a-z][a-zA-Z0-9]*$/.test(s) && !/^[#.\[]|^\w+\(|=>|^(https?:|data:|var\(|rgba?\(|#[0-9a-f]{3})/i.test(s) && !/^[a-z-]+(:[a-z-]+)?$/.test(s) && !/[{};]\s*$/.test(s) && !/^[\w.-]+\.(js|css|json|png|mp4|dance|html)$/.test(s) && !/^(application|video|audio|image|text)\//.test(s) && s.length < 400;
for (const f of files) {
  const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const html = f.endsWith('.html') ? src.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '') : '';
  for (const m of html.matchAll(/>([^<>]+)</g)) { const t = m[1].replace(/\s+/g, ' ').trim(); if (looksLikeText(t) && !/^&\w+;$/.test(t)) out.add(t); }
  for (const m of html.matchAll(/\b(?:placeholder|title|aria-label)="([^"]+)"/g)) if (looksLikeText(m[1])) out.add(m[1]);
  const js = f.endsWith('.html') ? [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n') : src;
  const code = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
  for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) { const s = (m[1] ?? m[2]).replace(/\\'/g, "'"); if (/\s/.test(s) && looksLikeText(s) && !/<\w/.test(s)) out.add(s); else if (/^[A-Z][a-z]+( [a-z]+)*[.!?]?$/.test(s) && looksLikeText(s)) out.add(s); }
  for (const m of code.matchAll(/`((?:[^`\\]|\\.)*)`/g)) {
    let s = m[1]; if (s.includes('<')) { for (const t of s.replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, '{}').matchAll(/>([^<>]+)</g)) { const x = t[1].replace(/\s+/g, ' ').trim(); if (looksLikeText(x.replace(/\{\}/g, ''))) out.add(x); } continue; }
    s = s.replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, '{}').replace(/\s+/g, ' ').trim();
    if (/[A-Za-z]{2}.*\s/.test(s.replace(/\{\}/g, '')) && looksLikeText(s)) out.add(s);
  }
}
console.log(JSON.stringify([...out].sort(), null, 1));
