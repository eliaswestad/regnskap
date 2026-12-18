// Leser SAF-T-filene i arkiv/<år>/ og skriver data/bilag.json.
// Kan kjøres på nytt: bilag fra Conta erstattes, manuelt førte bilag beholdes.
const fs = require('fs'), path = require('path');

const ROOT = __dirname;
const ARKIV = path.join(ROOT, 'arkiv');
const DBF = path.join(ROOT, 'data', 'bilag.json');

const dekod = s => s.replace(/&(amp|lt|gt|quot|apos|#\d+);/g, (m, e) =>
  ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e] ?? String.fromCodePoint(+e.slice(1))));

function parseXml(xml) {
  const rot = { tag: 'rot', barn: [], tekst: '' }, stabel = [rot];
  const re = /<(\/?)([\w:.-]+)[^>]*?(\/?)>|([^<]+)/g;
  xml = xml.replace(/<\?[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  for (let m; (m = re.exec(xml));) {
    if (m[4] !== undefined) { stabel.at(-1).tekst += m[4]; continue; }
    if (m[1]) { stabel.pop(); continue; }
    const n = { tag: m[2].replace(/^.*:/, ''), barn: [], tekst: '' };
    stabel.at(-1).barn.push(n);
    if (!m[3]) stabel.push(n);
  }
  return rot;
}
const alle = (n, tag) => n ? n.barn.filter(b => b.tag === tag) : [];
const en = (n, ...sti) => sti.reduce((x, tag) => x && x.barn.find(b => b.tag === tag), n);
const tekst = (n, ...sti) => { const x = en(n, ...sti); return x ? dekod(x.tekst.trim()) : ''; };
const tall = (n, ...sti) => Math.round((parseFloat(tekst(n, ...sti)) || 0) * 100) / 100;
const finnes = rel => fs.existsSync(path.join(ROOT, rel));

const gammel = fs.existsSync(DBF) ? JSON.parse(fs.readFileSync(DBF, 'utf8')) : { bilag: [] };
const db = { firma: {}, kontoer: {}, bilag: gammel.bilag.filter(b => b.kilde !== 'conta') };

const aar = fs.readdirSync(ARKIV).filter(d => /^\d{4}$/.test(d)).sort();
for (const a of aar) {
  const saft = fs.readdirSync(path.join(ARKIV, a)).find(f => /^SAF-T.*\.xml$/i.test(f));
  if (!saft) continue;
  const fil = en(parseXml(fs.readFileSync(path.join(ARKIV, a, saft), 'utf8')), 'AuditFile');
  const master = en(fil, 'MasterFiles');

  db.firma = { navn: tekst(fil, 'Header', 'Company', 'Name'), orgnr: tekst(fil, 'Header', 'Company', 'RegistrationNumber') };
  for (const k of alle(en(master, 'GeneralLedgerAccounts'), 'Account'))
    db.kontoer[tekst(k, 'AccountID')] = tekst(k, 'AccountDescription');

  const parter = {};
  for (const k of alle(en(master, 'Customers'), 'Customer')) parter[tekst(k, 'CustomerID')] = tekst(k, 'Name');
  for (const l of alle(en(master, 'Suppliers'), 'Supplier')) parter[tekst(l, 'SupplierID')] = tekst(l, 'Name');

  for (const journal of alle(en(fil, 'GeneralLedgerEntries'), 'Journal')) {
    for (const t of alle(journal, 'Transaction')) {
      const id = tekst(t, 'TransactionID');
      const beskrivelse = tekst(t, 'Description');
      const linjer = alle(t, 'Line').map(l => ({
        konto: tekst(l, 'AccountID'),
        tekst: tekst(l, 'Description'),
        debet: tall(l, 'DebitAmount', 'Amount'),
        kredit: tall(l, 'CreditAmount', 'Amount'),
        part: tekst(l, 'CustomerID') || tekst(l, 'SupplierID'),
      }));
      const part = linjer.find(l => l.part);
      const pdf = `arkiv/${a}/Bilag/Bilag${id}.pdf`;
      const fm = beskrivelse.match(/^(Faktura|Kreditnota) nr\. (\d+)/);
      const faktura = fm && `arkiv/${a}/Fakturaer/${fm[1] === 'Faktura' ? 'Faktura' : 'kreditnota'}${fm[2]}.pdf`;
      db.bilag.push({
        id, nr: +id.split('-')[0], aar: +a,
        dato: tekst(t, 'TransactionDate'),
        tekst: beskrivelse.replace(/\.$/, ''),
        motpart: part ? parter[part.part] || '' : '',
        kilde: 'conta',
        fil: finnes(pdf) ? pdf : null,
        faktura: faktura && finnes(faktura) ? faktura : null,
        linjer: linjer.map(({ part, ...l }) => l),
      });
    }
  }
}

fs.mkdirSync(path.dirname(DBF), { recursive: true });
fs.writeFileSync(DBF, JSON.stringify(db, null, 1));
const conta = db.bilag.filter(b => b.kilde === 'conta');
console.log(`${conta.length} bilag importert fra Conta (${aar.join(', ')}), ${db.bilag.length - conta.length} manuelle beholdt.`);
console.log(`Uten PDF: ${conta.filter(b => !b.fil).length}`);
