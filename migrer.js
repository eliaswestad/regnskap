// Engangsflytting av bilag og arkiv til Supabase.
// Bruk: node migrer.js din@epost.no
// Leser SUPABASE_SECRET_KEY fra .env.local og sletter filen når flyttingen er ferdig.
// Kan trygt kjøres på nytt: alt som finnes fra før blir overskrevet med samme innhold.
const fs = require('fs'), path = require('path');
const ROOT = __dirname;
const ENV = path.join(ROOT, '.env.local');
const EPOST = (process.argv[2] || '').trim().toLowerCase();
const URL_ = 'https://wulqclipgyxxzkqznjut.supabase.co';
const KEY = fs.existsSync(ENV) ? (fs.readFileSync(ENV, 'utf8').match(/^SUPABASE_SECRET_KEY=(\S+)/m) || [])[1] : '';
const H = { apikey: KEY, authorization: 'Bearer ' + KEY };
const MIME = { '.pdf': 'application/pdf', '.xml': 'application/xml' };
const TERMIN = ['januar', 'mars', 'mai', 'juli', 'september', 'november'];

const ascii = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/Ø/g, 'O').replace(/æ/g, 'ae').replace(/Æ/g, 'AE')
  .replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/-\./g, '.');

function dokNavn(gruppe, fil) {
  const f = fil.normalize('NFC').replace(/\.(pdf|xml)$/i, '');
  if (gruppe === 'MVA-meldinger') return 'MVA-melding ' + f.replace(/^.*\(|\d{4}\)$/g, '').replace('-', '–');
  if (gruppe === 'Fakturaer') return f.replace(/^faktura/i, 'Faktura ').replace(/^kreditnota/i, 'Kreditnota ');
  if (gruppe === 'SAF-T') return 'SAF-T regnskapsfil';
  return f.replace(/^.* - [^-]*-/, '').replace(/-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}-\d{4}$/, '');
}

async function post(tabell, rader) {
  const r = await fetch(`${URL_}/rest/v1/${tabell}`, { method: 'POST', headers: { ...H, 'content-type': 'application/json', prefer: 'return=minimal,resolution=merge-duplicates' }, body: JSON.stringify(rader) });
  if (!r.ok) throw new Error(`${tabell}: ${r.status} ${await r.text()}`);
}
async function lastOpp(lokal, sti) {
  const r = await fetch(`${URL_}/storage/v1/object/regnskap/${sti}`, { method: 'POST', headers: { ...H, 'x-upsert': 'true', 'content-type': MIME[path.extname(lokal).toLowerCase()] }, body: fs.readFileSync(lokal) });
  if (!r.ok) throw new Error(`${sti}: ${r.status} ${await r.text()}`);
}

(async () => {
  if (!process.env.TORR) {
    if (!KEY || !/^(sb_secret_|eyJ)/.test(KEY)) throw new Error('Fant ingen secret key i .env.local. Kopier «Secret key» fra Supabase og kjør kommandoen på nytt.');
    if (KEY.startsWith('sb_publishable_')) throw new Error('Det ligger en publishable key i .env.local. Flyttingen trenger «Secret key».');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(EPOST)) throw new Error('Skriv e-postadressen du vil logge inn med: node migrer.js din@epost.no');
  }
  const db = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/bilag.json'), 'utf8'));
  const filer = []; // [lokal sti, sti i lageret]
  const dokumenter = [];

  for (const b of db.bilag) for (const f of [b.fil, b.faktura]) if (f) filer.push([path.join(ROOT, f), f]);

  for (const aar of fs.readdirSync(path.join(ROOT, 'arkiv')).filter(d => /^\d{4}$/.test(d))) {
    const legg = (gruppe, mappe) => {
      const dir = path.join(ROOT, 'arkiv', aar, mappe);
      if (!fs.existsSync(dir)) return;
      for (const f of fs.readdirSync(dir)) {
        const ext = path.extname(f).toLowerCase();
        if (!MIME[ext]) continue;
        const g = gruppe || (ext === '.xml' ? 'SAF-T' : 'Rapporter');
        const navn = dokNavn(g, f);
        const sti = ['arkiv', aar, mappe, g === 'SAF-T' ? 'SAF-T.xml' : ascii(g === 'Rapporter' || g === 'MVA-meldinger' ? navn + ext : f)].filter(Boolean).join('/');
        dokumenter.push({ sti, aar: +aar, gruppe: g, navn, rekkefolge: g === 'MVA-meldinger' ? TERMIN.findIndex(t => f.includes('(' + t)) : 0 });
        if (!filer.some(x => x[1] === sti)) filer.push([path.join(dir, f), sti]);
      }
    };
    legg('', ''); legg('MVA-meldinger', 'MVA'); legg('Fakturaer', 'Fakturaer');
  }
  const unike = new Set(dokumenter.map(d => d.sti));
  if (unike.size !== dokumenter.length) throw new Error('Like stier i dokumentlisten');

  if (process.env.TORR) return console.log(filer.length, 'filer', dokumenter.length, 'dokumenter', dokumenter.filter(d => d.gruppe !== 'Fakturaer').slice(0, 14).map(d => d.sti));

  let n = 0;
  const ko = [...filer];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let x; (x = ko.shift());) { await lastOpp(...x); if (++n % 40 === 0) console.log(n, '/', filer.length); }
  }));
  console.log('Filer lastet opp:', n);

  await post('firma', [{ id: 1, ...db.firma }]);
  await post('dokument', dokumenter);
  await post('bilag', db.bilag.map(b => ({ id: b.id, nr: b.nr, aar: b.aar, dato: b.dato, tekst: b.tekst, motpart: b.motpart, kilde: b.kilde, fil: b.fil, faktura: b.faktura, skjema: b.skjema || null, linjer: b.linjer })));
  await post('eier', [{ epost: EPOST }]);
  console.log('Rader:', db.bilag.length, 'bilag,', dokumenter.length, 'dokumenter');
  fs.rmSync(ENV);
  console.log(`Ferdig. ${EPOST} har tilgang, og nøkkelen er slettet fra denne maskinen.`);
})().catch(e => { console.error('FEIL:', e.message); process.exit(1); });
