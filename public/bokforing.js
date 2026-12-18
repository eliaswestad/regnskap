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

if (typeof module !== 'undefined') module.exports = { r2, MVAKONTO, lagLinjer, avled };
