const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { lagLinjer, avled, r2, mvaTerminer, mvaAvslutning } = require('../public/bokforing.js');

const sum = (l, felt) => r2(l.reduce((s, x) => s + x[felt], 0));
const skjema = o => ({ type: 'kostnad', tekst: 'Test', belop: 1250, mvaSats: 25, konto: '6551', betaltFra: '1921', ...o });

test('kostnad med 25 % MVA', () => {
  assert.deepEqual(lagLinjer(skjema()).map(l => [l.konto, l.debet, l.kredit]),
    [['6551', 1000, 0], ['2710', 250, 0], ['1921', 0, 1250]]);
});

test('inntekt med 25 % MVA', () => {
  assert.deepEqual(lagLinjer(skjema({ type: 'inntekt', konto: '3000', belop: 3750 })).map(l => [l.konto, l.debet, l.kredit]),
    [['1921', 3750, 0], ['3000', 0, 3000], ['2700', 0, 750]]);
});

test('uten MVA gir ingen MVA-linje', () => {
  assert.equal(lagLinjer(skjema({ mvaSats: 0 })).length, 2);
});

test('debet er alltid lik kredit, også med ørebeløp', () => {
  for (const type of ['kostnad', 'inntekt']) for (const mvaSats of [0, 12, 15, 25])
    for (const belop of [0.01, 0.99, 1, 9.99, 99.9, 123.45, 1999.99, 33333.33, 1e6 + 0.01]) {
      const l = lagLinjer(skjema({ type, mvaSats, belop, konto: type === 'kostnad' ? '6551' : '3000' }));
      assert.equal(sum(l, 'debet'), sum(l, 'kredit'), `${type} ${mvaSats} % ${belop}`);
      assert.equal(sum(l, 'debet'), belop);
      assert.ok(l.every(x => x.debet >= 0 && x.kredit >= 0));
    }
});

test('ugyldige skjema avvises i stedet for å bokføres feil', () => {
  for (const o of [{ belop: 0 }, { belop: -5 }, { belop: NaN }, { mvaSats: 20 }, { mvaSats: '25' }, { type: 'annet' }, { konto: '' }, { betaltFra: '' }])
    assert.throws(() => lagLinjer(skjema(o)), JSON.stringify(o));
});

test('avled leser type og beløp tilbake fra linjene', () => {
  const k = { linjer: lagLinjer(skjema()) }; avled(k);
  assert.deepEqual([k.type, k.belop], ['kostnad', -1000]);
  const i = { linjer: lagLinjer(skjema({ type: 'inntekt', konto: '3000' })) }; avled(i);
  assert.deepEqual([i.type, i.belop], ['inntekt', 1000]);
});

// Bilagene fra Conta må balansere og gi samme totaler som SAF-T-filene (kontrollert ved importen).
test('Conta-bilagene balanserer og gir kjente årstotaler', { skip: !fs.existsSync(path.join(__dirname, '../data/bilag.json')) }, () => {
  const { bilag } = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/bilag.json'), 'utf8'));
  const tot = {};
  for (const b of bilag) {
    assert.equal(sum(b.linjer, 'debet'), sum(b.linjer, 'kredit'), b.id);
    const t = (tot[b.aar] ||= { i: 0, k: 0 });
    for (const l of b.linjer) {
      const n = +l.konto;
      if (n >= 3000 && n <= 3999) t.i += l.kredit - l.debet;
      else if (n >= 4000 && n <= 8999) t.k += l.debet - l.kredit;
    }
  }
  assert.deepEqual([r2(tot[2023].i), r2(tot[2023].k)], [0, 36638.2]);
  assert.deepEqual([r2(tot[2024].i), r2(tot[2024].k)], [261220, 142051.39]);
  assert.deepEqual([r2(tot[2025].i), r2(tot[2025].k)], [115391, 20691.31]);
});

const bilag = (dato, linjer) => { const b = { dato, linjer }; avled(b); return b; };

test('MVA per termin: utgående minus inngående, fordelt på riktig termin og sats', () => {
  const t = mvaTerminer([
    bilag('2026-01-15', lagLinjer(skjema({ type: 'inntekt', belop: 12500, konto: '3000' }))),
    bilag('2026-02-28', lagLinjer(skjema({ belop: 1250 }))),
    bilag('2026-02-10', lagLinjer(skjema({ belop: 1120, mvaSats: 12, konto: '7140' }))),
    bilag('2026-03-01', lagLinjer(skjema({ belop: 2500 }))),
    bilag('2025-12-31', lagLinjer(skjema({ belop: 5000 }))),
  ], 2026);
  assert.equal(t.length, 6);
  assert.deepEqual([t[0].utg[25], t[0].inn[25], t[0].inn[12], t[0].aBetale], [2500, 250, 120, 2130]);
  assert.deepEqual([t[1].innSum, t[1].aBetale, t[1].avsluttet], [500, -500, false]);
  assert.deepEqual([t[0].frist, t[2].frist, t[5].frist], ['2026-04-10', '2026-08-31', '2027-02-10']);
});

test('MVA per termin: avslutningsbilag teller ikke i grunnlaget, men markerer terminen som avsluttet', () => {
  const L = (konto, debet, kredit) => ({ konto, debet, kredit });
  const t = mvaTerminer([
    bilag('2026-05-03', lagLinjer(skjema({ type: 'inntekt', belop: 12500, konto: '3000' }))),
    bilag('2026-06-30', [L('2700', 2500, 0), L('2740', 0, 2500)]),
    bilag('2026-08-20', [L('2740', 2500, 0), L('1921', 0, 2500)]), // betalingen er ikke en avslutning
  ], 2026);
  assert.deepEqual([t[2].utgSum, t[2].aBetale, t[2].oppgjort, t[2].avsluttet], [2500, 2500, 2500, true]);
  assert.equal(t[3].avsluttet, false);
});

test('MVA per termin stemmer med Conta sine avslutninger for 2024', { skip: !fs.existsSync(path.join(__dirname, '../data/bilag.json')) }, () => {
  const { bilag } = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/bilag.json'), 'utf8'));
  bilag.forEach(avled);
  for (const t of mvaTerminer(bilag, 2024)) {
    assert.ok(t.avsluttet, `termin ${t.nr} er avsluttet`);
    assert.ok(Math.abs(t.aBetale - t.oppgjort) < 1, `termin ${t.nr}: regnet ${t.aBetale}, Conta ${t.oppgjort}`);
  }
});

const termin = (utg, inn) => ({ utg: { 25: utg, 15: 0, 12: 0 }, inn: { 25: inn, 15: 0, 12: 0 }, aBetale: r2(utg - inn) });
const kort = l => l.map(x => [x.konto, x.debet, x.kredit]);

test('MVA-avslutning: å betale, lik Contas bilag 78-2024', () => {
  assert.deepEqual(kort(mvaAvslutning(termin(9200, 6123.75))),
    [['2700', 9200, 0], ['2710', 0, 6123.75], ['2740', 0, 3076], ['7798', 0, 0.25]]);
});

test('MVA-avslutning: til gode, lik Contas bilag 47-2024', () => {
  assert.deepEqual(kort(mvaAvslutning(termin(4000, 10305.43))),
    [['2700', 4000, 0], ['2710', 0, 10305.43], ['2740', 6305, 0], ['7798', 0.43, 0]]);
});

test('MVA-avslutning balanserer og nullstiller terminen', () => {
  const b = [
    bilag('2026-01-15', lagLinjer(skjema({ type: 'inntekt', belop: 9999.99, konto: '3000' }))),
    bilag('2026-02-10', lagLinjer(skjema({ belop: 333.33, mvaSats: 12, konto: '7140' }))),
    bilag('2026-02-11', lagLinjer(skjema({ belop: 77.77, mvaSats: 15, konto: '6800' }))),
  ];
  const linjer = mvaAvslutning(mvaTerminer(b, 2026)[0]);
  assert.equal(sum(linjer, 'debet'), sum(linjer, 'kredit'));
  const etter = mvaTerminer([...b, bilag('2026-02-28', linjer)], 2026)[0];
  assert.equal(etter.avsluttet, true);
  assert.ok(Math.abs(etter.aBetale - etter.oppgjort) < 1);
});
