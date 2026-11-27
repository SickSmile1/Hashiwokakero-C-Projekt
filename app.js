const SVG_NS = 'http://www.w3.org/2000/svg';

const menu = document.getElementById('level-menu');
const board = document.getElementById('board');
const status = document.getElementById('status');
const resetButton = document.getElementById('reset');

let api;
let wrappers;

function element(name, attributes) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, value);
  }
  return node;
}

function render(index) {
  const count = wrappers.islandCount();
  const islands = [];
  let size = 1;
  for (let i = 0; i < count; i += 1) {
    const x = wrappers.islandX(i);
    const y = wrappers.islandY(i);
    islands.push({ x, y, target: wrappers.islandTarget(i) });
    size = Math.max(size, x + 1, y + 1);
  }

  board.setAttribute('viewBox', `-0.6 -0.6 ${size + 1.2} ${size + 1.2}`);
  board.replaceChildren();

  const bridges = wrappers.bridgeCount();
  for (let i = 0; i < bridges; i += 1) {
    const a = islands[wrappers.bridgeA(i)];
    const b = islands[wrappers.bridgeB(i)];
    const value = wrappers.bridgeValue(i);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const offset = 0.09;
    const perpX = dy === 0 ? 0 : offset;
    const perpY = dx === 0 ? 0 : offset;
    const lines = value === 2 ? [-offset, offset] : [0];
    for (const shift of lines) {
      const shiftX = value === 2 ? (perpX ? 0 : shift) : 0;
      const shiftY = value === 2 ? (perpY ? 0 : shift) : 0;
      const line = element('line', {
        x1: a.x + shiftX,
        y1: a.y + shiftY,
        x2: b.x + shiftX,
        y2: b.y + shiftY,
        class: value ? 'bridge active' : 'bridge empty',
        'stroke-width': value ? 0.09 : 0.04,
      });
      board.appendChild(line);
    }
    const hit = element('line', {
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      class: 'bridge-hit',
    });
    hit.addEventListener('click', () => {
      wrappers.toggleBridge(i);
      render(index);
    });
    board.appendChild(hit);
  }

  for (const island of islands) {
    board.appendChild(
      element('circle', {
        cx: island.x,
        cy: island.y,
        r: 0.32,
        class: 'island',
      })
    );
    const label = element('text', {
      x: island.x,
      y: island.y + 0.12,
      class: 'island-label',
      'text-anchor': 'middle',
    });
    label.textContent = island.target;
    board.appendChild(label);
  }

  status.textContent = wrappers.isSolved() ? 'Solved — well done!' : `${count} islands to connect`;
}

async function start() {
  api = await createHashiModule({ locateFile: (file) => `wasm/${file}` });
  wrappers = {
    levelCount: api.cwrap('levelCount', 'number', []),
    levelName: api.cwrap('levelName', 'string', ['number']),
    loadLevel: api.cwrap('loadLevel', 'void', ['number']),
    islandCount: api.cwrap('islandCount', 'number', []),
    islandX: api.cwrap('islandX', 'number', ['number']),
    islandY: api.cwrap('islandY', 'number', ['number']),
    islandTarget: api.cwrap('islandTarget', 'number', ['number']),
    bridgeCount: api.cwrap('bridgeCount', 'number', []),
    bridgeA: api.cwrap('bridgeA', 'number', ['number']),
    bridgeB: api.cwrap('bridgeB', 'number', ['number']),
    bridgeValue: api.cwrap('bridgeValue', 'number', ['number']),
    toggleBridge: api.cwrap('toggleBridge', 'number', ['number']),
    isSolved: api.cwrap('isSolved', 'number', []),
  };

  for (let i = 0; i < wrappers.levelCount(); i += 1) {
    const option = document.createElement('option');
    option.value = i;
    option.textContent = wrappers.levelName(i);
    menu.appendChild(option);
  }
  const selectLevel = (index) => {
    wrappers.loadLevel(index);
    render(index);
  };
  menu.addEventListener('change', () => selectLevel(Number(menu.value)));
  resetButton.addEventListener('click', () => selectLevel(Number(menu.value)));
  selectLevel(0);
}

start();
