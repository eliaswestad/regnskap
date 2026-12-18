// Lokal forhåndsvisning av appen i public/. Data og filer ligger i Supabase.
// Start: node server.js
const http = require('http'), fs = require('fs'), path = require('path');

const PUB = path.join(__dirname, 'public');
const PORT = +process.env.PORT || 4321;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

// Samme sikkerhetshoder som på Vercel, så det som virker her også virker der.
const HODER = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(PUB, 'vercel.json'), 'utf8')).headers[0].headers
  .filter(h => h.key !== 'Strict-Transport-Security').map(h => [h.key, h.value]));

http.createServer((req, res) => {
  const sti = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const abs = path.resolve(PUB, '.' + (sti === '/' ? '/index.html' : sti));
  const type = MIME[path.extname(abs)];
  if (!abs.startsWith(PUB + path.sep) || !type || !fs.existsSync(abs)) { res.writeHead(404); return res.end('Finnes ikke'); }
  res.writeHead(200, { ...HODER, 'content-type': type, 'cache-control': 'no-cache' });
  fs.createReadStream(abs).pipe(res);
}).on('error', e => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.log(`Regnskap kjører allerede. Åpne http://localhost:${PORT}`);
  process.exit(0);
}).listen(PORT, '127.0.0.1', () => console.log(`Regnskap kjører på http://localhost:${PORT}`));
