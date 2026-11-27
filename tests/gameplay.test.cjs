const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.join(__dirname, '..');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
  '.css': 'text/css',
};

async function startServer() {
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
  return server;
}

async function connect() {
  const server = await startServer();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'hashi-chrome-'));
  const chrome = spawn('google-chrome', [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    `--user-data-dir=${profile}`,
    '--remote-debugging-port=0',
    `http://127.0.0.1:${server.address().port}/`,
  ], { stdio: 'ignore' });

  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !fs.existsSync(portFile); i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(fs.existsSync(portFile), 'Chrome must open a DevTools port');
  const port = Number(fs.readFileSync(portFile, 'utf8').split('\n')[0]);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find((entry) => entry.type === 'page');
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));

  return {
    socket,
    async close() {
      socket.close();
      chrome.kill('SIGTERM');
      await new Promise((resolve) => {
        if (chrome.exitCode !== null) return resolve();
        chrome.once('exit', resolve);
        setTimeout(resolve, 2000);
      });
      server.close();
      for (let i = 0; i < 10; i += 1) {
        try {
          fs.rmSync(profile, { recursive: true, force: true });
          return;
        } catch (error) {
          if (error.code !== 'ENOTEMPTY') throw error;
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }
    },
  };
}

async function evaluate(socket, expression) {
  const id = Math.floor(Math.random() * 100000);
  const pending = new Promise((resolve) => {
    const handler = (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== id) return;
      socket.removeEventListener('message', handler);
      resolve(message.result.result.value);
    };
    socket.addEventListener('message', handler);
  });
  socket.send(JSON.stringify({
    id,
    method: 'Runtime.evaluate',
    params: { expression, returnByValue: true, awaitPromise: true },
  }));
  return pending;
}

test('clicking a bridge solves the first level in the browser', async () => {
  const session = await connect();
  try {
    let ready = false;
    for (let i = 0; i < 50 && !ready; i += 1) {
      ready = (await evaluate(session.socket, 'document.querySelectorAll("#level-menu option").length')) === 3;
      if (!ready) await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.equal(ready, true, 'the WASM module must populate the level menu');

    const before = await evaluate(session.socket,
      'document.getElementById("status").textContent');
    assert.equal(before, '2 islands to connect');

    const after = await evaluate(session.socket, `(() => {
      document.querySelector('.bridge-hit').dispatchEvent(
        new MouseEvent('click', { bubbles: true }));
      return document.getElementById('status').textContent;
    })()`);
    assert.equal(after, 'Solved — well done!');
  } finally {
    await session.close();
  }
});
