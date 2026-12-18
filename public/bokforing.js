// Bokføringsreglene. Lastes av appen og av testene (node --test), så de kan sjekkes uten nettleser.
const r2 = n => Math.round(n * 100) / 100;
const MVAKONTO = { inntekt: { 25: '2700', 15: '2701', 12: '2702' }, kostnad: { 25: '2710', 15: '2711', 12: '2712' } };

// Lager debet- og kreditlinjene for et bilag ført i skjemaet. Beløpet er inkl. MVA.
function lagLinjer(s) {
  if (!MVAKONTO[s.type]) throw new Error('Ukjent bilagstype');
  if (!(s.belop > 0)) throw new Error('Beløpet må være større enn 0');
  if (![0, 12, 15, 25].includes(s.mvaSats)) throw new Error('Ukjent MVA-sats');
  if (!s.konto || !s.betaltFra) throw new Error('Kategori og betalingskonto må velges');
  const netto = r2(s.belop / (1 + s.mvaSats / 100)), mva = r2(s.belop - netto);
  const L = (konto, debet, kredit) => ({ konto, tekst: s.tekst, debet, kredit });
  const mvaKonto = MVAKONTO[s.type][s.mvaSats];
  return s.type === 'kostnad'
    ? [L(s.konto, netto, 0), ...(mva ? [L(mvaKonto, mva, 0)] : []), L(s.betaltFra, 0, s.belop)]
    : [L(s.betaltFra, s.belop, 0), L(s.konto, 0, netto), ...(mva ? [L(mvaKonto, 0, mva)] : [])];
}

// Utleder type og beløp fra linjene, slik at Conta-bilag og egne bilag vises likt.
function avled(b) {
  let inn = 0, kost = 0, harInn = false, harKost = false, mva = false, bank = false, debet = 0;
  for (const l of b.linjer) {
    const k = +l.konto;
    if (k >= 3000 && k <= 3999) { harInn = true; inn += l.kredit - l.debet; }
    else if (k >= 4000 && k <= 8999) { harKost = true; kost += l.debet - l.kredit; }
    else if (k === 2740) mva = true;
    else if (k >= 1900 && k <= 1999) bank = true;
    debet += l.debet;
  }
  b.type = mva ? 'mva' : harInn ? 'inntekt' : harKost ? 'kostnad' : bank ? 'betaling' : 'annet';
  b.belop = b.type === 'inntekt' ? inn : b.type === 'kostnad' ? -kost : debet;
}

// MVA-oppgjør per termin (to måneder) for ett år, regnet fra bilagene.
// Avslutningsbilagene (de som tømmer MVA-kontoene mot 2740) holdes utenfor grunnlaget og brukes bare
// til å vise om terminen er avsluttet. Krever at avled() er kjørt på bilagene.
const MVASATS = { '2700': 25, '2701': 15, '2702': 12, '2710': 25, '2711': 15, '2712': 12 };
const MVAFRIST = ['04-10', '06-10', '08-31', '10-10', '12-10', '02-10'];
function mvaTerminer(bilag, aar) {
  const t = MVAFRIST.map((f, i) => ({ nr: i + 1, frist: `${i === 5 ? aar + 1 : aar}-${f}`, slutt: `${aar}-${String(i * 2 + 2).padStart(2, '0')}`,
    utg: { 25: 0, 15: 0, 12: 0 }, inn: { 25: 0, 15: 0, 12: 0 }, oppgjort: 0 }));
  for (const b of bilag) {
    if (+b.dato.slice(0, 4) !== aar) continue;
    const term = t[(+b.dato.slice(5, 7) - 1) >> 1];
    const avslutning = b.type === 'mva' && b.linjer.some(l => MVASATS[l.konto]);
    for (const l of b.linjer) {
      const sats = MVASATS[l.konto];
      if (sats && b.type !== 'mva') l.konto < '2710' ? (term.utg[sats] += l.kredit - l.debet) : (term.inn[sats] += l.debet - l.kredit);
      else if (avslutning && l.konto === '2740') term.oppgjort += l.kredit - l.debet;
    }
  }
  for (const x of t) {
    for (const s of [25, 15, 12]) { x.utg[s] = r2(x.utg[s]); x.inn[s] = r2(x.inn[s]); }
    x.utgSum = r2(x.utg[25] + x.utg[15] + x.utg[12]);
    x.innSum = r2(x.inn[25] + x.inn[15] + x.inn[12]);
    x.aBetale = r2(x.utgSum - x.innSum); // negativt betyr til gode
    x.oppgjort = r2(x.oppgjort);
    x.avsluttet = x.oppgjort !== 0;
  }
  return t;
}

// Linjene som avslutter en termin: MVA-kontoene tømmes, og differansen føres på oppgjørskontoen 2740
// i hele kroner, slik MVA-meldingen oppgir den. Ørene går på 7798.
function mvaAvslutning(t) {
  const linjer = [];
  const L = (konto, v) => { v = r2(v); if (v) linjer.push({ konto, debet: v > 0 ? v : 0, kredit: v < 0 ? -v : 0 }); }; // positiv = debet
  for (const s of [25, 15, 12]) L(MVAKONTO.inntekt[s], t.utg[s]);
  for (const s of [25, 15, 12]) L(MVAKONTO.kostnad[s], -t.inn[s]);
  const kroner = Math.round(t.aBetale);
  L('2740', -kroner);
  L('7798', kroner - t.aBetale);
  return linjer;
}

if (typeof module !== 'undefined') module.exports = { r2, MVAKONTO, lagLinjer, avled, mvaTerminer, mvaAvslutning };
