const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const dataDir = path.join(root, 'data');
const runsFile = path.join(dataDir, 'selection_runs.json');
const resultsFile = path.join(dataDir, 'selection_results.json');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(runsFile)) fs.writeFileSync(runsFile, '[]', 'utf8');
if (!fs.existsSync(resultsFile)) fs.writeFileSync(resultsFile, '[]', 'utf8');

function readJson(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return []; } }
function writeJson(file, value) { fs.writeFileSync(file, JSON.stringify(value, null, 2), 'utf8'); }
function send(res, code, body, type='application/json; charset=utf-8') { res.writeHead(code, {'Content-Type': type, 'Access-Control-Allow-Origin': '*'}); res.end(typeof body === 'string' ? body : JSON.stringify(body)); }
function body(req) { return new Promise((resolve, reject) => { let raw=''; req.on('data', c => raw += c); req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); } }); }); }
function safeFile(urlPath) { const rel = decodeURIComponent(urlPath === '/' ? '/pms.html' : urlPath); const file = path.resolve(root, '.' + rel); return file.startsWith(path.resolve(root)) ? file : null; }

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, '');
  if (req.url === '/api/selection-runs' && req.method === 'GET') return send(res, 200, readJson(runsFile));
  if (req.url === '/api/selection-results' && req.method === 'GET') return send(res, 200, readJson(resultsFile));
  if (req.url === '/api/selection-runs' && req.method === 'POST') {
    try {
      const payload = await body(req);
      const runs = readJson(runsFile);
      const run = { id: payload.id || `s${Date.now()}`, status: '待前置确认', createdAt: new Date().toISOString(), ...payload };
      runs.unshift(run); writeJson(runsFile, runs); return send(res, 201, run);
    } catch { return send(res, 400, { error: 'invalid_json' }); }
  }
  const file = safeFile(req.url.split('?')[0]);
  if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, 'Not found', 'text/plain; charset=utf-8');
  const ext = path.extname(file); const types = {'.html':'text/html; charset=utf-8','.md':'text/plain; charset=utf-8','.csv':'text/csv; charset=utf-8','.json':'application/json; charset=utf-8'};
  res.writeHead(200, {'Content-Type': types[ext] || 'application/octet-stream'}); fs.createReadStream(file).pipe(res);
});
server.listen(8765, '127.0.0.1', () => console.log('PMS + selection API: http://127.0.0.1:8765/pms.html'));
