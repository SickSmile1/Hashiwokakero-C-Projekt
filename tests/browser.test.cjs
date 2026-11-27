const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);

const root = path.join(__dirname, '..');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
  '.css': 'text/css',
};

test('browser page renders a level menu from the WASM module', async () => {
  const server = http.createServer((request, response) => {
    const requested = decodeURIComponent(request.url.split('?')[0]);
    const file = path.join(root, requested === '/' ? 'index.html' : requested);
    if (!file.startsWith(root) || !fs.existsSync(file)) {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
    });
    fs.createReadStream(file).pipe(response);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    const { stdout: dom } = await execFileAsync(
      'google-chrome',
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--user-data-dir=/tmp/opencode/chrome-hashi-test',
        '--virtual-time-budget=5000',
        '--dump-dom',
        `http://127.0.0.1:${port}/`,
      ],
      { encoding: 'utf8', timeout: 40000 }
    );
    assert.match(dom, /<option value="0">First Bridge<\/option>/);
    assert.match(dom, /<option value="1">Crossroads<\/option>/);
    assert.match(dom, /<option value="2">Round Trip<\/option>/);
  } finally {
    server.close();
  }
});
