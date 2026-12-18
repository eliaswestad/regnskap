const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { lagLinjer, avled, r2 } = require('../public/bokforing.js');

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
