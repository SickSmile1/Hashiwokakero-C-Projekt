const test = require('node:test');
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const path = require('node:path');

const wasmEntry = path.join(__dirname, '..', 'wasm', 'hashi.js');

async function loadWasm() {
  assert.ok(existsSync(wasmEntry), 'WASM build must produce wasm/hashi.js');
  return require(wasmEntry)();
}

test('WASM build exposes a menu of three named levels', async () => {
  const mod = await loadWasm();
  const levelCount = mod.cwrap('levelCount', 'number', []);
  const levelName = mod.cwrap('levelName', 'string', ['number']);

  assert.equal(levelCount(), 3);
  assert.equal(levelName(0), 'First Bridge');
  assert.equal(levelName(1), 'Crossroads');
  assert.equal(levelName(2), 'Round Trip');
});

test('loading First Bridge exposes two islands and one empty bridge', async () => {
  const mod = await loadWasm();
  const loadLevel = mod.cwrap('loadLevel', 'void', ['number']);
  const islandCount = mod.cwrap('islandCount', 'number', []);
  const islandX = mod.cwrap('islandX', 'number', ['number']);
  const islandY = mod.cwrap('islandY', 'number', ['number']);
  const islandTarget = mod.cwrap('islandTarget', 'number', ['number']);
  const bridgeCount = mod.cwrap('bridgeCount', 'number', []);
  const bridgeA = mod.cwrap('bridgeA', 'number', ['number']);
  const bridgeB = mod.cwrap('bridgeB', 'number', ['number']);
  const bridgeValue = mod.cwrap('bridgeValue', 'number', ['number']);

  loadLevel(0);

  assert.equal(islandCount(), 2);
  assert.equal(islandX(0), 0);
  assert.equal(islandY(0), 0);
  assert.equal(islandTarget(0), 1);
  assert.equal(islandX(1), 0);
  assert.equal(islandY(1), 2);
  assert.equal(islandTarget(1), 1);
  assert.equal(bridgeCount(), 1);
  assert.equal(bridgeA(0), 0);
  assert.equal(bridgeB(0), 1);
  assert.equal(bridgeValue(0), 0);
});

test('toggling bridges cycles 0 to 2 and detects a solved level', async () => {
  const mod = await loadWasm();
  const loadLevel = mod.cwrap('loadLevel', 'void', ['number']);
  const toggleBridge = mod.cwrap('toggleBridge', 'number', ['number']);
  const isSolved = mod.cwrap('isSolved', 'number', []);

  loadLevel(0);
  assert.equal(isSolved(), 0);
  assert.equal(toggleBridge(0), 1);
  assert.equal(isSolved(), 1);
  assert.equal(toggleBridge(0), 2);
  assert.equal(isSolved(), 0);
  assert.equal(toggleBridge(0), 0);

  loadLevel(1);
  assert.equal(toggleBridge(0), 1);
  assert.equal(toggleBridge(1), 1);
  assert.equal(toggleBridge(2), 1);
  assert.equal(isSolved(), 1);
});
