const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const kr = n => nf.format(Math.abs(n) < 0.005 ? 0 : n);
const MND = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
const TYPE = { inntekt: 'Inntekt', kostnad: 'Kostnad', mva: 'MVA-oppgjør', betaling: 'Betaling', annet: 'Annet' };

// Nøkkelen under er den offentlige («publishable»). Tilgangen styres av innlogging og regler i databasen.
const sb = supabase.createClient('https://wulqclipgyxxzkqznjut.supabase.co', 'sb_publishable_xREq5_63kEx_mSlWTdqWQw_T_g4sWeH');
const LAGER = () => sb.storage.from('regnskap');
// Bekreftelseslenken i e-post må peke på nettsiden; Mac-appen har ingen adresse en e-post kan åpne.
const NETTSTED = location.protocol === 'app:' ? 'https://regnskap-tau.vercel.app' : location.origin;

// Kontoer som kan velges når et bilag føres for hånd.
const KOSTNAD = {
  '6551': 'Datautstyr', '6510': 'Håndverktøy og utstyr', '6400': 'Leie av utstyr', '6420': 'Programvare og abonnement',
  '6705': 'Regnskap', '6800': 'Kontorrekvisita', '6860': 'Kurs og møter', '6900': 'Telefon og internett',
  '6300': 'Leie av lokale', '7140': 'Reise', '7320': 'Reklame', '7500': 'Forsikring', '7770': 'Bankgebyr',
  '4360': 'Frakt, toll og spedisjon', '7798': 'Annen kostnad',
};
const INNTEKT = { '3000': 'Salg med MVA', '3200': 'Salg uten MVA', '3910': 'Annen inntekt' };
const BETALING = { '1921': 'Driftskonto', '1920': 'Privatkonto', '1900': 'Kontanter' };
const KONTOER = { ...KOSTNAD, ...INNTEKT, ...BETALING,
  '2701': 'Utgående merverdiavgift, 15 %', '2702': 'Utgående merverdiavgift, 12 %',
  '2711': 'Inngående merverdiavgift, 15 %', '2712': 'Inngående merverdiavgift, 12 %',
  ...{"1500": "Kundefordring", "1900": "Kontanter", "1920": "Privatkonto", "1921": "Driftskonto", "2050": "Annen egenkapital", "2400": "Leverandørgjeld", "2700": "Utgående merverdiavgift, høy sats", "2710": "Inngående merverdiavgift, høy sats", "2740": "Oppgjørskonto merverdiavgift", "3000": "Salgsinntekt, avgiftspliktig, høy sats", "3200": "Salgsinntekt, utenfor avgiftsområdet", "3910": "Annen driftsrelatert inntekt", "4360": "Frakt, toll og spedisjon", "6400": "Leie maskiner", "6510": "Håndverktøy", "6551": "Datautstyr", "6705": "Regnskap", "7798": "Annen kostnad, fradragsberettiget"} };
const iDag = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const valg = (par, v) => par.map(([k, n]) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('');
const sortert = o => Object.entries(o).sort((a, b) => a[1].startsWith('Annen') - b[1].startsWith('Annen') || a[1].localeCompare(b[1], 'nb'));
const MVAVALG = [[25, '25 %'], [15, '15 %'], [12, '12 %'], [0, 'Ingen MVA']];
const tilTall = t => r2(parseFloat(String(t).replace(/\s/g, '').replace(',', '.')) || 0);
const kortDato = d => `${+d.slice(8)}. ${MND[+d.slice(5, 7) - 1].slice(0, 3)}`;

const IKON = {
  bilag: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M2 3.5h10M2 7h10M2 10.5h10"/></svg>',
  oversikt: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M2.5 12V8M7 12V2M11.5 12V5.5"/></svg>',
  mva: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M11 3L3 11"/><circle cx="4" cy="4" r="1.6"/><circle cx="10" cy="10" r="1.6"/></svg>',
  arkiv: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M1.5 4.5V11a1 1 0 001 1h9a1 1 0 001-1V5.5a1 1 0 00-1-1H7L5.5 2.5h-3a1 1 0 00-1 1z"/></svg>',
  dok: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M3 1.5h5l3 3v8H3z"/><path d="M8 1.5v3h3"/></svg>',
  lukk: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3l8 8M11 3l-8 8"/></svg>',
};

let db;
let synlige = [];
let panelNokkel = '';
const S = { view: 'bilag', aar: 'alle', filter: 'alle', q: '', panel: null, fane: 'bilag' };

// ---------- Data ----------

const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

// Databasen gir maks 1000 rader per spørring. Hent side for side, så ingenting faller stille ut.
async function alle(tabell, nokkel) {
  const rader = [];
  for (let fra = 0; ; fra += 1000) {
    const side = ok(await sb.from(tabell).select('*').order(nokkel).range(fra, fra + 999));
    rader.push(...side);
    if (side.length < 1000) return rader;
  }
}

async function last() {
  const [bilag, arkiv, firma] = await Promise.all([alle('bilag', 'id'), alle('dokument', 'sti'), sb.from('firma').select('*').maybeSingle().then(ok)]);
  db = { bilag, arkiv, firma, kontoer: KONTOER, valg: { kostnad: KOSTNAD, inntekt: INNTEKT, betaling: BETALING } };
  db.bilag.forEach(avled);
  db.bilag.sort((a, b) => b.dato.localeCompare(a.dato) || b.aar - a.aar || b.nr - a.nr);
}


// Filene ligger i et privat lager og hentes som innlogget bruker.
const filer = new Map();
async function filUrl(sti) {
  if (!filer.has(sti)) filer.set(sti, URL.createObjectURL(ok(await LAGER().download(sti))));
  return filer.get(sti);
}
async function visFil(sti) {
  const nokkel = panelNokkel;
  try {
    const url = await filUrl(sti);
    if (nokkel !== panelNokkel) return;
    $('#panel iframe').src = url;
    $('#panel .faner a').href = url;
  } catch (x) { if (nokkel === panelNokkel) toast('Kunne ikke hente filen: ' + x.message); }
}

// «ferdig» brukes for bilag som ikke kommer fra skjemaet (MVA-avslutning) og har linjene klare.
async function lagreBilag(b, s, ferdig) {
  const felt = ferdig || { dato: s.dato, tekst: s.tekst, motpart: s.motpart, skjema: s, linjer: lagLinjer(s) };
  const aar = +felt.dato.slice(0, 4);
  if (b) {
    if (aar !== b.aar) throw new Error('Bilaget kan ikke flyttes til et annet år. Slett det og før det på nytt.');
    return ok(await sb.from('bilag').update(felt).eq('id', b.id).select().single());
  }
  for (let forsok = 0; ; forsok++) {
    const siste = ok(await sb.from('bilag').select('nr').eq('aar', aar).order('nr', { ascending: false }).limit(1));
    const nr = (siste[0]?.nr || 0) + 1;
    const svar = await sb.from('bilag').insert({ id: `${nr}-${aar}`, nr, aar, kilde: 'manuell', ...felt }).select().single();
    if (svar.error?.code === '23505' && forsok < 3) continue; // nummeret ble tatt i mellomtiden
    return ok(svar);
  }
}

function toast(tekst) {
  const t = $('#toast');
  t.textContent = tekst; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 3200);
}

const iAar = () => db.bilag.filter(b => S.aar === 'alle' || b.aar === +S.aar);

// ---------- Visning ----------

function render() {
  renderSide(); renderTopp(); renderInnhold(); renderPanel();
}

function renderSide() {
  const aar = [...new Set([new Date().getFullYear(), ...db.bilag.map(b => b.aar), ...db.arkiv.map(a => a.aar)])].sort((a, b) => b - a);
  const nav = (v, navn) => `<button class="nav ${S.view === v ? 'pa' : ''}" ${S.view === v ? 'aria-current="page"' : ''} data-view="${v}">${IKON[v]}${navn}</button>`;
  const ar = (a, navn, n) => `<button class="nav ${String(S.aar) === String(a) ? 'pa' : ''}" aria-pressed="${String(S.aar) === String(a)}" data-aar="${a}">${navn}<small>${n}</small></button>`;
  $('#side').innerHTML = `
    <div class="firma">${esc(db.firma.navn.split(' - ')[0])}</div>
    ${nav('bilag', 'Bilag')}${nav('oversikt', 'Oversikt')}${nav('mva', 'MVA')}${nav('arkiv', 'Arkiv')}
    <div class="etikett">År</div>
    ${ar('alle', 'Alle år', db.bilag.length)}
    ${aar.map(a => ar(a, a, db.bilag.filter(b => b.aar === a).length)).join('')}
    <button class="nav kopi" data-act="kopi" title="Laster ned alle bilag og vedlegg-listen som én fil">Last ned kopi</button>
    <button class="nav" data-act="loggut" title="${esc(bruker)}">Logg ut</button>`;
}

function renderTopp() {
  const titler = { bilag: 'Bilag', oversikt: 'Oversikt', mva: 'MVA', arkiv: 'Arkiv' };
  const chip = (f, navn) => `<button class="chip ${S.filter === f ? 'pa' : ''}" aria-pressed="${S.filter === f}" data-filter="${f}">${navn}</button>`;
  const mangler = iAar().filter(b => !b.fil).length;
  $('#topp').innerHTML = `<h1>${titler[S.view]}${S.aar === 'alle' ? '' : ' ' + S.aar}</h1>` + (S.view === 'bilag' ? `
    <div class="chips">${chip('alle', 'Alle')}${chip('inntekt', 'Inntekter')}${chip('kostnad', 'Kostnader')}${chip('annet', 'Annet')}${chip('mangler', `Mangler vedlegg${mangler ? ' · ' + mangler : ''}`)}</div>
    <input class="sok" id="sok" type="search" aria-label="Søk i bilag" placeholder="Søk  /" value="${esc(S.q)}" autocomplete="off">` : '<span class="fyll"></span>') +
    `<button class="knapp" data-act="import" title="Last opp flere bilag og få dem lest automatisk (U)">Last opp</button>
    <button class="knapp hoved" data-act="nytt" title="Nytt bilag (C)">Nytt bilag</button>`;
}

function renderInnhold() {
  $('#innhold').innerHTML = { bilag: visBilag, oversikt: visOversikt, mva: visMva, arkiv: visArkiv }[S.view]();
}

function visBilag() {
  const q = S.q.trim().toLowerCase();
  const liste = iAar().filter(b =>
    (S.filter === 'alle' || (S.filter === 'mangler' ? !b.fil : S.filter === 'annet' ? !['inntekt', 'kostnad'].includes(b.type) : b.type === S.filter)) &&
    (!q || `${b.id} ${b.tekst} ${b.motpart} ${kr(b.belop)} ${Math.abs(b.belop)}`.toLowerCase().includes(q)));
  synlige = liste.map(b => b.id);
  if (!liste.length) {
    return q || S.filter !== 'alle'
      ? `<div class="tom"><b>Ingen treff</b>Ingen bilag passer med søket og filteret.<br><br><button class="knapp" data-act="nullstill">Vis alle bilag</button></div>`
      : `<div class="tom"><b>Ingen bilag${S.aar === 'alle' ? '' : ' i ' + S.aar} ennå</b>Trykk <kbd>C</kbd> for å føre et nytt bilag, eller <kbd>U</kbd> for å laste opp flere.</div>`;
  }
  let ut = '', forrige = '';
  for (const b of liste) {
    const mnd = b.dato.slice(0, 7);
    if (mnd !== forrige) {
      forrige = mnd;
      ut += `<div class="gruppe">${MND[+mnd.slice(5) - 1]} ${mnd.slice(0, 4)}<small>${liste.filter(x => x.dato.startsWith(mnd)).length}</small></div>`;
    }
    const valgt = S.panel?.type === 'bilag' && S.panel.id === b.id;
    const farge = b.type === 'inntekt' && b.belop > 0 ? 'pluss' : ['inntekt', 'kostnad'].includes(b.type) ? '' : 'noytral';
    ut += `<button class="rad ${valgt ? 'pa' : ''}" data-bilag="${esc(b.id)}">
      <span class="id">${esc(b.id)}</span>
      <span class="txt">${esc(b.tekst)}</span>
      ${b.motpart ? `<span class="merke">${esc(b.motpart)}</span>` : '<span></span>'}
      <span class="dato">${kortDato(b.dato)}</span>
      <span class="belop ${farge}">${kr(b.belop)}</span>
    </button>`;
  }
  return ut;
}

function visOversikt() {
  const bilag = iAar();
  if (!bilag.length) return `<div class="tom"><b>Ingen tall${S.aar === 'alle' ? '' : ' for ' + S.aar} ennå</b>Oversikten fylles ut når du fører bilag.</div>`;
  let inn = 0, kost = 0;
  const perKonto = {}, perAar = {};
  const mnd = Array.from({ length: 12 }, () => ({ i: 0, k: 0 }));
  for (const b of bilag) {
    const m = +b.dato.slice(5, 7) - 1;
    const a = (perAar[b.aar] ||= { i: 0, k: 0 });
    for (const l of b.linjer) {
      const k = +l.konto;
      if (k >= 3000 && k <= 3999) { const v = l.kredit - l.debet; inn += v; mnd[m].i += v; a.i += v; }
      else if (k >= 4000 && k <= 8999) { const v = l.debet - l.kredit; kost += v; mnd[m].k += v; a.k += v; perKonto[l.konto] = (perKonto[l.konto] || 0) + v; }
    }
  }
  const kontoer = Object.entries(perKonto).filter(([, v]) => Math.abs(v) >= 0.5).sort((a, b) => b[1] - a[1]);
  const storst = Math.max(1, ...kontoer.map(([, v]) => v));
  const topp = Math.max(1, ...mnd.flatMap(m => [m.i, m.k]));
  const hoyde = v => Math.max(0, v) / topp * 100;

  const midt = S.aar === 'alle'
    ? `<section><h2>Per år</h2><table><tr><th>År</th><th>Inntekter</th><th>Kostnader</th><th>Resultat</th></tr>
        ${Object.entries(perAar).sort((a, b) => b[0] - a[0]).map(([a, v]) => `<tr><td>${a}</td><td>${kr(v.i)}</td><td>${kr(v.k)}</td><td>${kr(v.i - v.k)}</td></tr>`).join('')}</table></section>`
    : `<section><h2>Per måned</h2>
        <div class="soyler" role="img" aria-label="Inntekter og kostnader per måned">${mnd.map((m, i) => `<div class="soyle" title="${MND[i]}: inntekter ${kr(m.i)}, kostnader ${kr(m.k)}"><i style="height:${hoyde(m.i)}%"></i><i style="height:${hoyde(m.k)}%"></i></div>`).join('')}</div>
        <div class="mnd">${MND.map(m => `<span>${m.slice(0, 3)}</span>`).join('')}</div>
        <div class="forklaring"><span><i></i>Inntekter</span><span><i></i>Kostnader</span></div></section>`;

  return `<div class="side-inn">
    <div class="tall">
      <div class="kort"><span>Inntekter</span><b>${kr(inn)}</b></div>
      <div class="kort"><span>Kostnader</span><b>${kr(kost)}</b></div>
      <div class="kort"><span>Resultat</span><b class="${inn - kost > 0 ? 'pluss' : ''}">${kr(inn - kost)}</b></div>
    </div>
    ${midt}
    <section><h2>Kostnader per kategori</h2><table>
      ${kontoer.map(([k, v]) => `<tr><td>${esc(db.kontoer[k] || 'Konto')} <span class="noytral">${esc(k)}</span></td><td class="bar"><div class="strek" style="width:${Math.max(0, v) / storst * 100}%"></div></td><td>${kr(v)}</td></tr>`).join('') || '<tr><td class="noytral">Ingen kostnader</td></tr>'}
    </table></section>
  </div>`;
}

const langDato = d => `${+d.slice(8)}. ${MND[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
const tilGode = n => n < -0.005 ? `${kr(-n)} til gode` : kr(n);

function visMva() {
  const aarene = S.aar === 'alle' ? [...new Set(db.bilag.map(b => +b.dato.slice(0, 4)))].sort((a, b) => b - a) : [+S.aar];
  const naa = iDag();
  let ut = '';
  for (const aar of aarene) {
    const terminer = mvaTerminer(db.bilag, aar);
    if (!terminer.some(t => t.utgSum || t.innSum || t.avsluttet)) continue;
    const utg = r2(terminer.reduce((s, t) => s + t.utgSum, 0)), inn = r2(terminer.reduce((s, t) => s + t.innSum, 0));
    ut += `<section><h2>${S.aar === 'alle' ? aar : 'Hele året'}<small>beregnet fra bilagene</small></h2>
      <div class="tall">
        <div class="kort"><span>Utgående MVA</span><b>${kr(utg)}</b></div>
        <div class="kort"><span>Inngående MVA</span><b>${kr(inn)}</b></div>
        <div class="kort"><span>${utg - inn < 0 ? 'Til gode' : 'Å betale'}</span><b>${kr(Math.abs(utg - inn))}</b></div>
      </div></section>` + terminer.map(t => {
      const tom = !t.utgSum && !t.innSum && !t.avsluttet;
      const avvik = t.avsluttet && Math.abs(t.aBetale - t.oppgjort) >= 1;
      const status = tom ? '' : avvik ? `<span class="merke gul">Avsluttet med ${tilGode(t.oppgjort)}, men bilagene gir nå ${tilGode(t.aBetale)}</span>`
        : t.avsluttet ? '<span class="merke gronn">Avsluttet</span>'
        : naa.slice(0, 7) <= t.slutt ? `<span class="merke">Pågår, frist ${langDato(t.frist)}</span>`
        : naa > t.frist ? `<span class="merke rod">Ikke avsluttet, fristen var ${langDato(t.frist)}</span>`
        : `<span class="merke gul">Ikke avsluttet, frist ${langDato(t.frist)}</span>`;
      const rad = (navn, sats, v) => v ? `<tr><td>${navn} <span class="noytral">${sats} %</span></td><td>${kr(v / sats * 100)}</td><td>${kr(v)}</td></tr>` : '';
      const kanAvsluttes = !tom && !t.avsluttet && naa.slice(0, 7) > t.slutt;
      return `<section class="termin"><h3>${t.nr}. termin <span class="noytral">${MND[t.nr * 2 - 2]}–${MND[t.nr * 2 - 1]}</span>${status}</h3>` + (tom
        ? '<p class="noytral">Ingen bilag med MVA i terminen.</p>'
        : `<table><tr><th>Post</th><th>Grunnlag</th><th>MVA</th></tr>
          ${[25, 15, 12].map(s => rad('Utgående MVA', s, t.utg[s])).join('')}${[25, 15, 12].map(s => rad('Inngående MVA, fradrag', s, -t.inn[s])).join('')}
          <tr class="sum"><td>${t.aBetale < 0 ? 'Til gode' : 'Å betale'}</td><td></td><td>${kr(Math.abs(t.aBetale))}</td></tr></table>
          ${kanAvsluttes ? `<button class="knapp" data-act="avslutt" data-aar="${aar}" data-termin="${t.nr}">Før avslutning for ${t.nr}. termin</button>` : ''}`) + '</section>';
    }).join('');
  }
  if (!ut) return `<div class="tom"><b>Ingen MVA${S.aar === 'alle' ? '' : ' i ' + S.aar} ennå</b>Terminene fylles ut når du fører bilag med MVA.</div>`;
  return `<div class="side-inn mva">${ut}</div>`;
}

function visArkiv() {
  const dok = db.arkiv.filter(d => S.aar === 'alle' || d.aar === +S.aar);
  if (!dok.length) return `<div class="tom"><b>Ingen dokumenter${S.aar === 'alle' ? '' : ' for ' + S.aar}</b>Rapporter og MVA-meldinger fra Conta vises her.</div>`;
  let ut = '';
  for (const g of ['Rapporter', 'MVA-meldinger', 'Fakturaer', 'SAF-T']) {
    const i = dok.filter(d => d.gruppe === g).sort((a, b) => b.aar - a.aar || a.rekkefolge - b.rekkefolge || a.navn.localeCompare(b.navn, 'nb', { numeric: true }));
    if (!i.length) continue;
    ut += `<div class="gruppe" style="text-transform:none">${g}<small>${i.length}</small></div>` + i.map(d =>
      `<button class="dok ${S.panel?.sti === d.sti ? 'pa' : ''}" data-dok="${esc(d.sti)}" data-navn="${esc(d.navn + ' ' + d.aar)}">${IKON.dok}${esc(d.navn)}<small>${d.aar}</small></button>`).join('');
  }
  return ut;
}

function renderPanel() {
  const p = $('#panel');
  const nokkel = JSON.stringify([S.panel, S.fane, db.bilag.find(b => b.id === S.panel?.id)]);
  if (nokkel === panelNokkel) return;
  panelNokkel = nokkel;
  p.hidden = !S.panel;
  if (!S.panel) return (p.innerHTML = '');
  const lukk = `<button class="ikon fyll" data-act="lukk" title="Lukk (Esc)" aria-label="Lukk">${IKON.lukk}</button>`;

  if (S.panel.type === 'dok') {
    p.innerHTML = `<div class="p-topp"><span>${esc(S.panel.navn)}</span>${lukk}</div>
      <div class="faner" style="border-top:0"><a target="_blank">Åpne i ny fane ↗</a></div>
      <iframe title="${esc(S.panel.navn)}"></iframe>`;
    return visFil(S.panel.sti);
  }
  const b = db.bilag.find(x => x.id === S.panel.id);
  if (!b) { S.panel = null; p.hidden = true; return; }
  const manuell = b.kilde === 'manuell';
  const sti = S.fane === 'faktura' && b.faktura ? b.faktura : b.fil;
  p.innerHTML = `
    <div class="p-topp"><span>Bilag ${esc(b.id)}</span><span class="fyll"></span>
      ${manuell ? `${b.skjema ? '<button class="knapp" data-act="rediger">Rediger</button>' : ''}<button class="knapp fare" data-act="slett">Slett</button>` : ''}
      <button class="ikon" data-act="lukk" title="Lukk (Esc)" aria-label="Lukk">${IKON.lukk}</button></div>
    <div class="p-kropp">
      <h2>${esc(b.tekst)}</h2>
      <dl class="egenskaper">
        <dt>Dato</dt><dd>${+b.dato.slice(8)}. ${MND[+b.dato.slice(5, 7) - 1]} ${b.dato.slice(0, 4)}</dd>
        <dt>Type</dt><dd>${TYPE[b.type]}</dd>
        ${b.motpart ? `<dt>Motpart</dt><dd>${esc(b.motpart)}</dd>` : ''}
        <dt>Beløp</dt><dd>${kr(b.belop)} kr</dd>
        <dt>Kilde</dt><dd>${manuell ? 'Ført her' : 'Conta'}</dd>
      </dl>
      <table><tr><th>Konto</th><th>Debet</th><th>Kredit</th></tr>
        ${b.linjer.map(l => `<tr><td>${esc(l.konto)}<span>${esc(db.kontoer[l.konto] || '')}</span></td><td>${l.debet ? kr(l.debet) : ''}</td><td>${l.kredit ? kr(l.kredit) : ''}</td></tr>`).join('')}
      </table>
    </div>` + (sti ? `
    <div class="faner">
      <button class="chip ${S.fane !== 'faktura' ? 'pa' : ''}" data-act="fane" data-fane="bilag">${manuell ? 'Vedlegg' : 'Bilag'}</button>
      ${b.faktura ? `<button class="chip ${S.fane === 'faktura' ? 'pa' : ''}" data-act="fane" data-fane="faktura">Faktura</button>` : ''}
      ${manuell ? `<label class="chip" style="display:inline-flex;align-items:center;cursor:pointer">Bytt vedlegg<input type="file" id="bytt" accept=".pdf,.png,.jpg,.jpeg,.webp" hidden></label>` : ''}
      <a target="_blank">Åpne i ny fane ↗</a>
    </div>
    <iframe title="Vedlegg"></iframe>` : `
    <label class="slipp" id="slipp"><span><b>Mangler vedlegg</b>Slipp kvitteringen her, eller klikk for å velge fil</span>
      <input type="file" id="bytt" accept=".pdf,.png,.jpg,.jpeg,.webp" hidden></label>`);
  if (sti) visFil(sti);
}

// ---------- Nytt / rediger bilag ----------

function apneSkjema(b) {
  const s = b?.skjema || { type: 'kostnad', dato: iDag(), tekst: '', motpart: '', belop: '', mvaSats: 25, konto: '', betaltFra: '1921' };
  const m = apneDialog(b ? 'Rediger bilag' : 'Nytt bilag');
  let type = s.type, fil = null;
  m.innerHTML = `<form autocomplete="off">
    <div class="m-topp">
      <button type="button" class="chip" data-type="kostnad">Kostnad</button>
      <button type="button" class="chip" data-type="inntekt">Inntekt</button>
      <span class="fyll noytral">${b ? 'Bilag ' + esc(b.id) : 'Nytt bilag'}</span>
    </div>
    <input class="tittel" name="tekst" aria-label="Hva gjelder bilaget?" placeholder="Hva gjelder det?" maxlength="200" required value="${esc(s.tekst)}">
    <div class="felter">
      <label class="felt">Dato<input type="date" name="dato" required value="${esc(s.dato)}"></label>
      <label class="felt">Beløp inkl. MVA<input name="belop" inputmode="decimal" placeholder="0,00" required aria-describedby="belopfeil" value="${s.belop ? String(s.belop).replace('.', ',') : ''}"><span class="feilmelding" id="belopfeil" role="alert"></span></label>
      <label class="felt">MVA<select name="mvaSats">${valg(MVAVALG, s.mvaSats)}</select></label>
      <label class="felt">Kategori<select name="konto"></select></label>
      <label class="felt"><span id="betaltNavn"></span><select name="betaltFra">${valg(Object.entries(db.valg.betaling).reverse(), s.betaltFra)}</select></label>
      <label class="felt">Motpart<input name="motpart" maxlength="100" placeholder="Valgfritt" value="${esc(s.motpart)}"></label>
    </div>
    <div class="utregning" id="utregning"></div>
    ${b ? '' : `<label class="filvalg" id="filvalg"><span>Slipp kvittering eller faktura her, eller klikk for å velge</span><input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" hidden></label>`}
    <div class="m-bunn"><button type="button" class="knapp" data-lukk>Avbryt</button><button class="knapp hoved">${b ? 'Lagre' : 'Før bilag'}</button></div>
  </form>`;
  const f = $('form', m);
  const tall = () => tilTall(f.belop.value);

  const settType = (t, konto) => {
    type = t;
    m.querySelectorAll('[data-type]').forEach(k => k.classList.toggle('pa', k.dataset.type === t));
    f.konto.innerHTML = valg(t === 'kostnad' ? sortert(db.valg[t]) : Object.entries(db.valg[t]), konto);
    $('#betaltNavn').textContent = t === 'kostnad' ? 'Betalt fra' : 'Mottatt på';
    regn();
  };
  const regn = () => {
    const brutto = tall(), sats = +f.mvaSats.value;
    if (!(brutto > 0)) return ($('#utregning').textContent = '');
    const netto = Math.round(brutto / (1 + sats / 100) * 100) / 100;
    $('#utregning').textContent = sats ? `Netto ${kr(netto)} · MVA ${kr(brutto - netto)}` : 'Føres uten MVA';
  };
  const velgFil = x => {
    if (!x) return;
    fil = x;
    $('#filvalg span').textContent = x.name;
  };
  settType(type, s.konto);

  m.onclick = e => {
    if (e.target.dataset.type) settType(e.target.dataset.type);
    if (e.target === m || e.target.hasAttribute('data-lukk')) lukkSkjema();
  };
  f.oninput = () => { f.belop.removeAttribute('aria-invalid'); $('#belopfeil').textContent = ''; regn(); };
  f.mvaSats.onchange = () => { if (type === 'inntekt') f.konto.value = +f.mvaSats.value ? '3000' : '3200'; regn(); };
  const fv = $('#filvalg');
  if (fv) {
    $('input', fv).onchange = e => velgFil(e.target.files[0]);
    fv.ondragover = e => { e.preventDefault(); fv.classList.add('over'); };
    fv.ondragleave = () => fv.classList.remove('over');
    fv.ondrop = e => { e.preventDefault(); fv.classList.remove('over'); velgFil(e.dataTransfer.files[0]); };
  }
  f.onkeydown = e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); f.requestSubmit(); } };
  f.onsubmit = async e => {
    e.preventDefault();
    const kropp = { type, tekst: f.tekst.value.trim(), dato: f.dato.value, belop: tall(), mvaSats: +f.mvaSats.value, konto: f.konto.value, betaltFra: f.betaltFra.value, motpart: f.motpart.value.trim() };
    if (!(kropp.belop > 0)) {
      f.belop.setAttribute('aria-invalid', 'true');
      $('#belopfeil').textContent = 'Skriv et beløp større enn 0, for eksempel 1 250,00';
      return f.belop.focus();
    }
    const knapp = $('.knapp.hoved', f), for_ = knapp.innerHTML;
    if (knapp.disabled) return;
    knapp.disabled = true; knapp.textContent = 'Lagrer …';
    try {
      const ny = await lagreBilag(b, kropp);
      let feil = '';
      if (fil) await lastOpp(ny.id, fil, true).catch(x => (feil = x.message));
      lukkSkjema();
      await last();
      Object.assign(S, { view: 'bilag', panel: { type: 'bilag', id: ny.id }, fane: 'bilag' });
      if (S.aar !== 'alle') S.aar = String(ny.aar);
      render();
      toast(feil ? `Bilag ${ny.id} ført, men vedlegget ble ikke lagret: ${feil}` : b ? 'Lagret' : `Bilag ${ny.id} ført`);
    } catch (x) { knapp.disabled = false; knapp.innerHTML = for_; toast('Bilaget ble ikke lagret: ' + x.message); }
  };
  f.tekst.focus();
}
let forrigeFokus = null;
function apneDialog(navn) {
  const m = $('#modal');
  forrigeFokus = document.activeElement;
  m.setAttribute('aria-label', navn);
  m.hidden = false;
  return m;
}
function lukkSkjema() {
  importApen = false; $('#modal').hidden = true; $('#modal').innerHTML = '';
  if (forrigeFokus?.isConnected) forrigeFokus.focus();
  forrigeFokus = null;
}

async function lastOpp(id, fil, stille) {
  const ext = (fil.name.match(/\.(pdf|png|jpe?g|webp)$/i) || [''])[0].toLowerCase();
  if (!ext) throw new Error('Vedlegget må være PDF, PNG, JPG eller WEBP');
  if (fil.size > 25e6) throw new Error('Filen er større enn 25 MB');
  const sti = `vedlegg/${id.split('-')[1]}/${id}${ext}`;
  const gammel = db.bilag.find(b => b.id === id)?.fil;
  ok(await LAGER().upload(sti, fil, { upsert: true, contentType: fil.type || 'application/pdf' }));
  ok(await sb.from('bilag').update({ fil: sti }).eq('id', id));
  if (gammel && gammel !== sti) ok(await LAGER().remove([gammel]));
  filer.delete(sti);
  if (stille) return;
  await last(); render(); toast('Vedlegg lagret');
}

// ---------- Last opp mange bilag: OpenAI leser, du godkjenner ----------

let importApen = false;
const FILTYPER = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
const filtype = f => FILTYPER[(f.name.split('.').pop() || '').toLowerCase()];

function velgFiler() {
  const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: '.pdf,.png,.jpg,.jpeg,.webp' });
  i.onchange = () => i.files.length && apneImport([...i.files]);
  i.click();
}

const base64 = fil => new Promise((ja, nei) => {
  const r = new FileReader();
  r.onload = () => ja(r.result.slice(r.result.indexOf(',') + 1));
  r.onerror = () => nei(new Error('Kunne ikke lese filen'));
  r.readAsDataURL(fil);
});

async function lesBilag(fil) {
  if (fil.size > 10e6) throw new Error('Større enn 10 MB. Fyll ut selv.');
  const { data, error } = await sb.functions.invoke('les-bilag', { body: { fil: await base64(fil), type: filtype(fil) } });
  if (!error) return data;
  const detalj = await error.context?.json?.().catch(() => null);
  throw new Error(detalj?.feil || 'Kunne ikke lese bilaget automatisk');
}

function apneImport(filer) {
  const rader = filer.filter(filtype).map(fil => ({
    fil, url: URL.createObjectURL(fil), status: 'ko', med: true, merknad: '',
    f: { type: 'kostnad', tekst: fil.name.replace(/\.[^.]+$/, ''), dato: iDag(), belop: '', mvaSats: 25, konto: '7798', betaltFra: '1921', motpart: '' },
  }));
  if (!rader.length) return toast('Ingen av filene er PDF, PNG, JPG eller WEBP');
  if (rader.length < filer.length) toast(`${filer.length - rader.length} filer ble hoppet over (ikke PDF eller bilde)`);
  const m = apneDialog('Last opp bilag');
  importApen = true;
  m.onclick = null;
  m.innerHTML = `<form class="import" autocomplete="off">
    <div class="m-topp"><b>Last opp bilag</b><span class="fyll noytral" id="impstatus"></span></div>
    <div class="imp-liste">${rader.map((_, i) => `<div class="imp" data-i="${i}"></div>`).join('')}</div>
    <div class="m-bunn"><span class="noytral imp-hjelp">Forslagene er laget av OpenAI. Se over før du fører.</span>
      <button type="button" class="knapp" data-lukk>Avbryt</button><button class="knapp hoved" id="impfor"></button></div>
  </form>`;
  const f = $('form', m);
  const gyldig = r => r.f.tekst.trim() && /^\d{4}-\d{2}-\d{2}$/.test(r.f.dato) && r.f.belop > 0;

  const bunn = () => {
    const leser = rader.filter(r => r.status === 'ko' || r.status === 'leser').length;
    const klare = rader.filter(r => r.med && r.status !== 'ko' && r.status !== 'leser');
    $('#impstatus').textContent = leser ? `Leser ${rader.length - leser + 1} av ${rader.length} …` : `${rader.length} ${rader.length === 1 ? 'fil' : 'filer'} lest`;
    const k = $('#impfor');
    k.textContent = `Før ${klare.length} bilag`;
    k.disabled = !!leser || !klare.length || !klare.every(gyldig);
    const mangler = !leser && klare.some(r => !gyldig(r));
    $('.imp-hjelp', f).textContent = mangler ? 'Fyll ut feltene merket «Mangler» før du fører.' : 'Forslagene er laget av OpenAI. Se over før du fører.';
    $('.imp-hjelp', f).classList.toggle('feilmelding', mangler);
  };
  const tegn = i => {
    const r = rader[i], el = f.querySelector(`.imp[data-i="${i}"]`), s = r.f;
    const venter = r.status === 'ko' || r.status === 'leser';
    const merke = venter ? `<span class="merke">${r.status === 'ko' ? 'I kø' : 'Leser …'}</span>`
      : r.status === 'feil' ? `<span class="merke gul">Fyll ut selv</span>`
      : r.sikkerhet === 'hoy' && !r.merknad ? `<span class="merke gronn">Lest</span>` : `<span class="merke gul">Sjekk</span>`;
    el.classList.toggle('av', !r.med);
    el.innerHTML = `<div class="imp-topp">
        <input type="checkbox" name="med" ${r.med ? 'checked' : ''} aria-label="Før ${esc(r.fil.name)}">
        <a href="${r.url}" target="_blank" title="Åpne filen">${esc(r.fil.name)} ↗</a>${merke}</div>
      ${r.merknad ? `<p class="imp-merknad">${esc(r.merknad)}</p>` : ''}
      ${venter ? '' : `<div class="imp-felter">
        <label class="felt bred">Beskrivelse<input name="tekst" maxlength="200" placeholder="Mangler" ${s.tekst.trim() ? '' : 'aria-invalid="true"'} value="${esc(s.tekst)}"></label>
        <label class="felt">Motpart<input name="motpart" maxlength="100" value="${esc(s.motpart)}"></label>
        <label class="felt">Type<select name="type">${valg([['kostnad', 'Kostnad'], ['inntekt', 'Inntekt']], s.type)}</select></label>
        <label class="felt">Dato${s.dato ? '' : ' <span class="feilmelding">· Mangler</span>'}<input type="date" name="dato" ${s.dato ? '' : 'aria-invalid="true"'} value="${esc(s.dato)}"></label>
        <label class="felt">Beløp inkl. MVA<input name="belop" inputmode="decimal" placeholder="Mangler" ${s.belop > 0 ? '' : 'aria-invalid="true"'} value="${s.belop ? String(s.belop).replace('.', ',') : ''}"></label>
        <label class="felt">MVA<select name="mvaSats">${valg(MVAVALG, s.mvaSats)}</select></label>
        <label class="felt">Kategori<select name="konto">${valg(s.type === 'kostnad' ? sortert(KOSTNAD) : Object.entries(INNTEKT), s.konto)}</select></label>
        <label class="felt">${s.type === 'kostnad' ? 'Betalt fra' : 'Mottatt på'}<select name="betaltFra">${valg(Object.entries(BETALING).reverse(), s.betaltFra)}</select></label>
      </div>`}`;
  };

  const endret = e => {
    const el = e.target.closest('.imp');
    if (!el) return;
    const i = +el.dataset.i, r = rader[i], n = e.target.name;
    if (n === 'med') { r.med = e.target.checked; el.classList.toggle('av', !r.med); }
    else if (n === 'belop') r.f.belop = tilTall(e.target.value);
    else if (n === 'mvaSats') r.f.mvaSats = +e.target.value;
    else if (n === 'type') { r.f.type = e.target.value; r.f.konto = r.f.type === 'kostnad' ? '7798' : r.f.mvaSats ? '3000' : '3200'; tegn(i); }
    else r.f[n] = e.target.value;
    if (['tekst', 'dato', 'belop'].includes(n)) {
      const tom = n === 'belop' ? !(r.f.belop > 0) : !String(r.f[n]).trim();
      tom ? e.target.setAttribute('aria-invalid', 'true') : e.target.removeAttribute('aria-invalid');
      if (n === 'dato') e.target.parentElement.querySelector('.feilmelding')?.remove();
    }
    bunn();
  };
  f.oninput = endret;
  f.onchange = endret;
  m.onclick = e => {
    if (!e.target.hasAttribute('data-lukk')) return;
    const lest = rader.some(r => r.status === 'ok');
    if (!lest || confirm('Lukke uten å føre? Forslagene går tapt.')) { rader.forEach(r => URL.revokeObjectURL(r.url)); lukkSkjema(); }
  };

  f.onsubmit = async e => {
    e.preventDefault();
    const valgte = rader.filter(r => r.med && gyldig(r));
    $('#impfor').disabled = true;
    let fort = 0, sisteId = null;
    const feil = [];
    for (const r of valgte) {
      $('#impstatus').textContent = `Fører ${fort + 1} av ${valgte.length} …`;
      try {
        const ny = await lagreBilag(null, { ...r.f, tekst: r.f.tekst.trim(), motpart: r.f.motpart.trim() });
        sisteId = ny.id; fort++; r.med = false; r.fort = true;
        await lastOpp(ny.id, r.fil, true).catch(x => feil.push(`${ny.id}: vedlegget ble ikke lagret (${x.message})`));
      } catch (x) { feil.push(`${r.fil.name}: ${x.message}`); }
    }
    await last();
    if (feil.length) {
      // La vinduet stå med det som gjensto, så ingenting går tapt.
      rader.forEach((r, i) => { if (r.fort) f.querySelector(`.imp[data-i="${i}"]`).remove(); });
      render(); bunn();
      return toast(`${fort} bilag ført. ${feil.length} feilet: ${feil[0]}`);
    }
    rader.forEach(r => URL.revokeObjectURL(r.url));
    lukkSkjema();
    Object.assign(S, { view: 'bilag', filter: 'alle', q: '', panel: sisteId ? { type: 'bilag', id: sisteId } : null, fane: 'bilag' });
    if (S.aar !== 'alle') S.aar = 'alle';
    render();
    toast(`${fort} bilag ført`);
  };

  rader.forEach((_, i) => tegn(i));
  bunn();
  $('[data-lukk]', m).focus();

  // Les tre om gangen.
  let neste = 0;
  const arbeider = async () => {
    for (let i; (i = neste++) < rader.length;) {
      const r = rader[i];
      r.status = 'leser'; if (importApen) { tegn(i); bunn(); }
      try {
        const d = await lesBilag(r.fil);
        Object.assign(r.f, { type: d.type, tekst: d.tekst || r.f.tekst, dato: d.dato || '', belop: d.belop || '', mvaSats: d.mvaSats, konto: d.konto, motpart: d.motpart || '' });
        Object.assign(r, { status: 'ok', sikkerhet: d.sikkerhet, merknad: d.erBilag ? d.merknad : `Ser ikke ut som en kvittering eller faktura. ${d.merknad}`.trim(), med: !!d.erBilag });
      } catch (x) { Object.assign(r, { status: 'feil', merknad: x.message }); r.f.dato = ''; }
      if (!importApen || !f.isConnected) return;
      tegn(i); bunn();
    }
  };
  Promise.all([arbeider(), arbeider(), arbeider()]);
}

// ---------- Hendelser ----------

const handlinger = {
  nytt: () => apneSkjema(),
  import: velgFiler,
  loggut: () => sb.auth.signOut(),
  kopi: async () => {
    try {
      await last();
      const innhold = { eksportert: new Date().toISOString(), firma: db.firma,
        bilag: db.bilag.map(({ type, belop, ...b }) => b), dokumenter: db.arkiv };
      const a = Object.assign(document.createElement('a'), {
        href: URL.createObjectURL(new Blob([JSON.stringify(innhold, null, 1)], { type: 'application/json' })), download: `regnskap-${iDag()}.json` });
      a.click(); URL.revokeObjectURL(a.href);
      toast(`${db.bilag.length} bilag lastet ned. Vedleggene ligger fortsatt bare i Supabase.`);
    } catch (x) { toast('Kunne ikke lage kopien: ' + x.message); }
  },
  avslutt: async knapp => {
    const aar = +knapp.dataset.aar, t = mvaTerminer(db.bilag, aar)[knapp.dataset.termin - 1];
    const mnd = `${MND[t.nr * 2 - 2]} - ${MND[t.nr * 2 - 1]}`;
    const kroner = Math.round(t.aBetale);
    if (!confirm(`Føre MVA-avslutning for ${t.nr}. termin ${aar}?\n\n${kroner < 0 ? 'Til gode' : 'Å betale'}: ${kr(Math.abs(kroner))} kr\n\nBilaget tømmer MVA-kontoene for terminen. Selve MVA-meldingen sender du til Skatteetaten selv.`)) return;
    knapp.disabled = true; knapp.textContent = 'Fører …';
    try {
      const siste = new Date(Date.UTC(aar, t.nr * 2, 0)).toISOString().slice(0, 10);
      const linjer = mvaAvslutning(t).map(l => ({ ...l, tekst: 'MVA-avslutning' }));
      const ny = await lagreBilag(null, null, { dato: siste, tekst: `MVA-avslutning for ${t.nr}. termin (${mnd}) ${aar}`, motpart: '', skjema: null, linjer });
      await last(); render();
      toast(`Bilag ${ny.id} ført. ${t.nr}. termin er avsluttet.`);
    } catch (x) { knapp.disabled = false; knapp.textContent = `Før avslutning for ${t.nr}. termin`; toast('Avslutningen ble ikke ført: ' + x.message); }
  },
  nullstill: () => { S.q = ''; S.filter = 'alle'; render(); },
  lukk: () => { S.panel = null; render(); },
  fane: t => { S.fane = t.dataset.fane; render(); },
  rediger: () => apneSkjema(db.bilag.find(b => b.id === S.panel.id)),
  slett: async () => {
    const id = S.panel.id;
    if (!confirm(`Slette bilag ${id}? Vedlegget slettes også, og dette kan ikke angres.`)) return;
    try {
      const fil = db.bilag.find(b => b.id === id)?.fil;
      ok(await sb.from('bilag').delete().eq('id', id));
      const rest = fil ? (await LAGER().remove([fil])).error : null;
      S.panel = null; await last(); render();
      toast(rest ? `Bilag ${id} slettet, men vedlegget ble liggende igjen: ${rest.message}` : `Bilag ${id} slettet`);
    } catch (x) { toast(x.message); }
  },
};

document.addEventListener('click', e => {
  const t = e.target.closest('[data-view],[data-aar],[data-filter],[data-bilag],[data-dok],[data-act]');
  if (!t || t.closest('#modal')) return;
  const d = t.dataset;
  if (d.act) return handlinger[d.act](t);
  if (d.view) { S.view = d.view; S.panel = null; }
  else if (d.aar) S.aar = d.aar;
  else if (d.filter) S.filter = d.filter;
  else if (d.bilag) { S.panel = { type: 'bilag', id: d.bilag }; S.fane = 'bilag'; }
  else if (d.dok) S.panel = { type: 'dok', sti: d.dok, navn: d.navn };
  render();
});

document.addEventListener('input', e => {
  if (e.target.id === 'sok') { S.q = e.target.value; renderInnhold(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'bytt' && e.target.files[0]) lastOpp(S.panel.id, e.target.files[0]).catch(x => toast(x.message));
});

// Slipp en kvittering rett på et manuelt bilag som mangler vedlegg.
const harFiler = e => [...(e.dataTransfer?.types || [])].includes('Files');
document.addEventListener('dragover', e => {
  const s = e.target.closest?.('#slipp');
  if (s) { e.preventDefault(); s.classList.add('over'); }
  else if (db && harFiler(e) && $('#modal').hidden) e.preventDefault(); // slipp hvor som helst for å laste opp flere
});
document.addEventListener('dragleave', e => e.target.closest?.('#slipp')?.classList.remove('over'));
document.addEventListener('drop', e => {
  const s = e.target.closest?.('#slipp');
  if (!s) {
    if (!db || !harFiler(e) || !$('#modal').hidden) return;
    e.preventDefault();
    return apneImport([...e.dataTransfer.files]);
  }
  e.preventDefault();
  if (e.dataTransfer.files[0]) lastOpp(S.panel.id, e.dataTransfer.files[0]).catch(x => toast(x.message));
});

document.addEventListener('keydown', e => {
  if (!db) return;
  const modal = !$('#modal').hidden;
  if (e.key === 'Tab' && modal) {
    const felt = [...$('#modal').querySelectorAll('button, input, select, a[href]')].filter(x => !x.disabled && !x.hidden && x.offsetParent);
    const forst = felt[0], sist = felt[felt.length - 1];
    if (!$('#modal').contains(document.activeElement)) { e.preventDefault(); forst?.focus(); }
    else if (e.shiftKey && document.activeElement === forst) { e.preventDefault(); sist.focus(); }
    else if (!e.shiftKey && document.activeElement === sist) { e.preventDefault(); forst.focus(); }
    return;
  }
  if (e.key === 'Escape') {
    if (importApen) return; // lukkes bare med Avbryt, så forslagene ikke forsvinner ved et uhell
    if (modal) return lukkSkjema();
    if (document.activeElement.id === 'sok') return document.activeElement.blur();
    if (S.panel) { S.panel = null; render(); }
    return;
  }
  if (modal || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
  if (e.key === 'c') { e.preventDefault(); apneSkjema(); }
  else if (e.key === 'u') { e.preventDefault(); velgFiler(); }
  else if (e.key === '/' && $('#sok')) { e.preventDefault(); $('#sok').focus(); }
  else if (['1', '2', '3', '4'].includes(e.key)) { S.view = ['bilag', 'oversikt', 'mva', 'arkiv'][e.key - 1]; S.panel = null; render(); }
  else if ((e.key === 'j' || e.key === 'k' || e.key === 'ArrowDown' || e.key === 'ArrowUp') && S.view === 'bilag' && synlige.length) {
    e.preventDefault();
    const ned = e.key === 'j' || e.key === 'ArrowDown';
    const i = S.panel?.type === 'bilag' ? synlige.indexOf(S.panel.id) : -1;
    const neste = synlige[Math.max(0, Math.min(synlige.length - 1, i < 0 ? 0 : i + (ned ? 1 : -1)))];
    S.panel = { type: 'bilag', id: neste }; S.fane = 'bilag';
    render();
    document.querySelector('.rad.pa')?.scrollIntoView({ block: 'nearest' });
  }
});

// ---------- Innlogging ----------

let bruker = '';

function visLogin(melding, innlogget) {
  db = null;
  $('#laster').hidden = true;
  $('#app').hidden = true;
  const l = $('#login');
  l.hidden = false;
  l.innerHTML = innlogget
    ? `<form><h1>Regnskap</h1><p>${esc(melding)}</p><button type="button" class="knapp hoved" data-igjen>Prøv igjen</button><button type="button" class="knapp" data-ut>Logg ut</button></form>`
    : `<form><h1>Regnskap</h1>
        <label class="felt">E-post<input type="email" name="epost" required autocomplete="username"></label>
        <label class="felt">Passord<input type="password" name="passord" required minlength="8" autocomplete="current-password"></label>
        <p id="loginmelding">${esc(melding || '')}</p>
        <button class="knapp hoved">Logg inn</button>
        <button type="button" class="knapp" data-ny>Opprett bruker</button></form>`;
  const f = $('form', l);
  const si = t => ($('#loginmelding').textContent = t);
  l.onclick = async e => {
    if (e.target.hasAttribute('data-ut')) sb.auth.signOut();
    if (e.target.hasAttribute('data-igjen')) start();
    if (!e.target.hasAttribute('data-ny') || !f.reportValidity()) return;
    const { data, error } = await sb.auth.signUp({ email: f.epost.value, password: f.passord.value, options: { emailRedirectTo: NETTSTED } });
    if (error) return si(error.message);
    data.session ? start() : si('Sjekk e-posten din og trykk på lenken for å bekrefte adressen. Logg så inn her.');
  };
  f.onsubmit = async e => {
    e.preventDefault();
    if (innlogget) return;
    const knapp = $('.knapp.hoved', f);
    knapp.disabled = true; knapp.textContent = 'Logger inn …';
    const { error } = await sb.auth.signInWithPassword({ email: f.epost.value, password: f.passord.value });
    knapp.disabled = false; knapp.textContent = 'Logg inn';
    error ? si(error.message === 'Invalid login credentials' ? 'Feil e-post eller passord.' : error.message === 'Email not confirmed' ? 'E-posten er ikke bekreftet ennå. Sjekk innboksen.' : error.message) : start();
  };
}

async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return visLogin();
  bruker = session.user.email;
  $('#login').hidden = true; $('#laster').hidden = false;
  try { await last(); } catch (e) { return visLogin('Kunne ikke hente regnskapet: ' + e.message, true); }
  if (!db.firma) return visLogin(`${bruker} har ikke tilgang til dette regnskapet.`, true);
  $('#login').hidden = true;
  $('#laster').hidden = true;
  $('#app').hidden = false;
  render();
}

sb.auth.onAuthStateChange(hendelse => { if (hendelse === 'SIGNED_OUT') location.reload(); });
start();
