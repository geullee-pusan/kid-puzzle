// 네 칸 다섯 가지를 한 번씩의 판을 그린다: 판의 칸들, 놓인 조각, 바둑판 색칠, 쟁반의 조각, 끄는 동안 손가락 위에 뜨는 조각, 칠하는 판.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다. 조각은 종류마다 색이 다르고 굵은 테두리로 하나씩 가른다(모양으로도 갈린다).
// 바둑판 색칠을 켜면 칸마다 색과 함께 작은 모양을 그린다(동그라미 칸은 진한 칸에 동그라미, 세모 칸은 옅은 칸에 세모). 조각 위에도 그린다.
// 마름모(펼쳐 보는 칸)는 금빛 마름모, 짚는 칸은 굵은 점선 테두리다. 끄는 동안 놓일 자리는 굵은 테두리(놓을 수 없으면 점선)로 보인다.
// 누르는 것은 pointer 이벤트로 받는다(손가락과 마우스가 같다). 판과 쟁반에서는 끌어도 화면이 굴러가지 않는다(css의 touch-action).

const NS = 'http://www.w3.org/2000/svg';
const UNIT = 100; // 칸 하나의 크기
const EDGE = 6; // 판 둘레에 두는 자리
const INSET = 7; // 조각의 테두리가 칸의 금에서 안으로 들어가는 만큼
const BOX = 4; // 쟁반의 조각 그림은 4칸 × 4칸 자리에 가운데로 그린다

const boards = new WeakMap();

function make(tag, attrs = {}, className = '') {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (className) node.setAttribute('class', className);
  return node;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** 칸의 바둑판 색(0은 동그라미 칸, 1은 세모 칸) */
const colourAt = (x, y) => (x + y) % 2;

/** 색칠의 작은 모양: 0은 동그라미, 1은 세모(가운데가 cx, cy) */
function markShape(colour, cx, cy, r, className = 'tt-mark') {
  if (colour === 0) return make('circle', { cx, cy, r }, className);
  return make('polygon', { points: `${cx},${cy - r * 1.2} ${cx + r * 1.15},${cy + r * 0.85} ${cx - r * 1.15},${cy + r * 0.85}` }, className);
}

/**
 * 조각 하나의 테두리(꼭짓점들). 칸들의 둘레를 칸의 금을 따라 한 바퀴 돌고, 꼭짓점마다 안으로 INSET만큼 들인다.
 * 둘레는 조각의 안쪽이 늘 오른쪽에 오게 돈다(조각 덮기의 그림과 같은 방법이다).
 */
function outlineOf(points) {
  const has = new Set(points.map(([x, y]) => `${x},${y}`));
  const inside = (x, y) => has.has(`${x},${y}`);
  const next = new Map();
  for (const [x, y] of points) {
    if (!inside(x, y - 1)) next.set(`${x},${y}`, [1, 0]);
    if (!inside(x + 1, y)) next.set(`${x + 1},${y}`, [0, 1]);
    if (!inside(x, y + 1)) next.set(`${x + 1},${y + 1}`, [-1, 0]);
    if (!inside(x - 1, y)) next.set(`${x},${y + 1}`, [0, -1]);
  }
  const start = next.keys().next().value;
  const path = [];
  let key = start;
  do {
    const [px, py] = key.split(',').map(Number);
    const way = next.get(key);
    path.push({ px, py, way });
    key = `${px + way[0]},${py + way[1]}`;
  } while (key !== start && path.length <= next.size);
  const corners = [];
  path.forEach(({ px, py, way }, index) => {
    const before = path[(index + path.length - 1) % path.length].way;
    if (before[0] === way[0] && before[1] === way[1]) return;
    corners.push([px * UNIT + (-before[1] - way[1]) * INSET, py * UNIT + (before[0] + way[0]) * INSET]);
  });
  return corners.map((point) => point.join(',')).join(' ');
}

const pointsOf = (w, cells) => cells.map((cell) => [cell % w, Math.floor(cell / w)]);

/** 조각 하나(칸들의 자리 [x, y]): 종류의 색으로 칠한 다각형 */
function piecePolygon(points, kind, extra = '') {
  return make('polygon', { points: outlineOf(points) }, `tt-piece tt-kind-${kind}${extra}`);
}

/** 마름모(펼쳐 보는 칸) */
function diamond(x, y) {
  const cx = x * UNIT + UNIT / 2;
  const cy = y * UNIT + UNIT / 2;
  return make('polygon', { points: `${cx},${cy - 34} ${cx + 34},${cy} ${cx},${cy + 34} ${cx - 34},${cy}` }, 'tt-pivot');
}

/** 화면의 자리를 판의 가로, 세로 자리(칸 단위, 소수)로 바꾼다 */
function spotOf(svg, clientX, clientY) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const spot = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  return { x: spot.x / UNIT, y: spot.y / UNIT };
}

/** 그릴 자리에 판을 한 번 만들어 둔다. 끄는 동안에도 판이 바뀌지 않게 안의 것만 바꿔 그린다 */
function boardOf(root) {
  let board = boards.get(root);
  if (board && board.svg.parentNode === root) return board;
  const svg = make('svg', { preserveAspectRatio: 'xMidYMid meet' }, 'tt-svg');
  const mainLayer = make('g');
  const ghostLayer = make('g');
  svg.append(mainLayer, ghostLayer);
  board = { svg, mainLayer, ghostLayer, view: null, press: null };
  boards.set(root, board);

  const cellOf = (event) => {
    const view = board.view;
    const spot = spotOf(svg, event.clientX, event.clientY);
    if (!view || !spot) return null;
    const x = Math.floor(spot.x);
    const y = Math.floor(spot.y);
    if (x < 0 || y < 0 || x >= view.w || y >= view.h) return null;
    const cell = y * view.w + x;
    return view.cells.includes(cell) ? cell : null;
  };
  svg.addEventListener('pointerdown', (event) => {
    const view = board.view;
    if (!view || !view.onCell) return;
    const cell = cellOf(event);
    if (cell === null) return;
    event.preventDefault();
    const piece = view.placed.findIndex((item) => item.cells.includes(cell));
    if (piece >= 0 && view.onPieceDown) {
      board.press = null;
      view.onPieceDown(event, piece, cell);
      return;
    }
    board.press = { id: event.pointerId, cell };
  });
  svg.addEventListener('pointerup', (event) => {
    const press = board.press;
    board.press = null;
    const view = board.view;
    if (!press || press.id !== event.pointerId || !view?.onCell) return;
    if (cellOf(event) === press.cell) view.onCell(press.cell);
  });
  svg.addEventListener('pointercancel', () => {
    board.press = null;
  });
  // 글자판으로도 누를 수 있다: 빈칸이면 고른 조각을 놓고, 조각이 놓인 칸이면 그 조각을 쟁반으로 돌려보낸다.
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const view = board.view;
    const target = event.target.closest?.('[data-cell]');
    if (!view?.onCell || !target) return;
    event.preventDefault();
    const cell = Number(target.dataset.cell);
    const piece = view.placed.findIndex((item) => item.cells.includes(cell));
    if (piece >= 0) view.onPieceKey?.(piece);
    else view.onCell(cell);
  });
  root.replaceChildren(svg);
  return board;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리
 * @param {object} view
 *   w, h        가로와 세로의 칸 수
 *   cells       판의 칸 번호들(나머지는 판 밖이라 그리지 않는다)
 *   placed      놓인 조각들 [{ kind, cells }]
 *   colour      바둑판 색칠을 입히는가
 *   pivot       마름모를 그릴 칸(없으면 null)
 *   rings       굵은 점선 테두리로 짚을 칸들
 *   labels      { board, cell(칸 번호, 조각이 놓였는가) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onCell      (칸 번호) → 빈칸을 눌렀을 때. 없으면 누를 수 없다
 *   onPieceDown (pointer 이벤트, 조각 번호, 칸 번호) → 놓인 조각을 누르기 시작했을 때(끌기와 누르기는 부른 쪽이 가른다)
 *   onPieceKey  (조각 번호) → 놓인 조각을 글자판으로 눌렀을 때
 *   small       작은 그림으로 그린다
 */
export function drawBoard(root, view) {
  const { w, h, cells, placed = [], colour = false, pivot = null, rings = [], small = false } = view;
  const live = Boolean(view.onCell);
  root.classList.add('tt-grid');
  root.classList.toggle('small', small);
  root.classList.toggle('live', live);
  root.style.setProperty('--w', String(w));
  root.style.setProperty('--h', String(h));
  const board = boardOf(root);
  const { svg } = board;
  const focused = svg.contains(document.activeElement) ? document.activeElement.dataset.cell : undefined;
  svg.setAttribute('viewBox', `${-EDGE} ${-EDGE} ${w * UNIT + 2 * EDGE} ${h * UNIT + 2 * EDGE}`);
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
    svg.removeAttribute('aria-hidden');
  } else {
    svg.removeAttribute('role');
    svg.removeAttribute('aria-label');
    svg.setAttribute('aria-hidden', 'true');
  }

  const covered = new Set(placed.flatMap((item) => item.cells));
  const nodes = [];
  for (const cell of cells) {
    const x = cell % w;
    const y = Math.floor(cell / w);
    const group = make('g', { 'data-cell': cell }, 'tt-cell-group');
    group.append(make('rect', { x: x * UNIT, y: y * UNIT, width: UNIT, height: UNIT }, colour ? `tt-cell tt-c${colourAt(x, y)}` : 'tt-cell'));
    if (live && view.labels) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-label', view.labels.cell(cell, covered.has(cell)));
    }
    nodes.push(group);
  }
  placed.forEach((item, index) => {
    const polygon = piecePolygon(pointsOf(w, item.cells), item.kind);
    polygon.setAttribute('data-piece', String(index));
    nodes.push(polygon);
  });
  // 색칠의 모양은 조각 위에도 보이게 나중에 그린다.
  if (colour) {
    for (const cell of cells) {
      const x = cell % w;
      const y = Math.floor(cell / w);
      nodes.push(markShape(colourAt(x, y), x * UNIT + UNIT / 2, y * UNIT + UNIT / 2, 14, covered.has(cell) ? 'tt-mark on-piece' : 'tt-mark'));
    }
  }
  for (const cell of rings) nodes.push(make('rect', { x: (cell % w) * UNIT + 10, y: Math.floor(cell / w) * UNIT + 10, width: UNIT - 20, height: UNIT - 20, rx: 10 }, 'tt-ring'));
  if (pivot !== null) nodes.push(diamond(pivot % w, Math.floor(pivot / w)));
  board.mainLayer.replaceChildren(...nodes);
  board.view = { ...view, w, h, cells, placed };
  if (focused !== undefined) svg.querySelector(`[data-cell="${focused}"]`)?.focus?.();
}

/** 끄는 동안 놓일 자리: { cells, ok } 또는 null(지운다) */
export function setGhost(root, ghost) {
  const board = boards.get(root);
  if (!board) return;
  if (!ghost || !board.view) {
    board.ghostLayer.replaceChildren();
    return;
  }
  board.ghostLayer.replaceChildren(make('polygon', { points: outlineOf(pointsOf(board.view.w, ghost.cells)) }, ghost.ok ? 'tt-ghost' : 'tt-ghost bad'));
}

/** 화면의 자리가 판의 몇째 칸 위인가(칸 단위, 소수). 판을 아직 그리지 않았으면 null */
export function gridSpot(root, clientX, clientY) {
  const board = boards.get(root);
  return board ? spotOf(board.svg, clientX, clientY) : null;
}

/** 판의 칸 하나가 화면에서 몇 픽셀인가 */
export function cellPixels(root) {
  const board = boards.get(root);
  const matrix = board?.svg.getScreenCTM();
  return matrix ? Math.abs(matrix.a) * UNIT : 60;
}

/** 조각 그림 하나(칸 자리 [x, y]들)를 4칸 × 4칸 자리의 가운데에 그린 svg */
function pieceSvg(shape, kind, colour) {
  const sw = Math.max(...shape.map(([x]) => x)) + 1;
  const sh = Math.max(...shape.map(([, y]) => y)) + 1;
  const ox = (BOX - sw) / 2;
  const oy = (BOX - sh) / 2;
  const svg = make('svg', { viewBox: `${-EDGE} ${-EDGE} ${BOX * UNIT + 2 * EDGE} ${BOX * UNIT + 2 * EDGE}`, 'aria-hidden': 'true' }, 'tt-slot-svg');
  const group = make('g', { transform: `translate(${ox * UNIT},${oy * UNIT})` });
  group.append(piecePolygon(shape, kind));
  if (colour) for (const [x, y] of shape) group.append(markShape(colourAt(x, y), x * UNIT + UNIT / 2, y * UNIT + UNIT / 2, 16, 'tt-mark on-piece'));
  svg.append(group);
  return { svg, ox, oy };
}

/**
 * 쟁반: 조각마다 단추 하나. 놓인 조각의 자리는 흐린 점선 테두리만 남는다.
 * @param {HTMLElement} root
 * @param {object} view
 *   slots   [{ kind, shape(지금 모양의 칸 자리들), placed, selected }]
 *   colour  바둑판 색칠(조각 안에서의 색)
 *   labels  { slot(차례) } 읽어 줄 이름
 *   onDown  (pointer 이벤트, 차례, 붙잡은 칸의 차례) → 조각을 누르기 시작했을 때
 *   onKey   (차례) → 글자판으로 눌렀을 때
 */
export function drawTray(root, view) {
  root.className = 'tt-tray';
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset.slot : undefined;
  const buttons = view.slots.map((slot, index) => {
    const button = el('button', `tt-slot${slot.placed ? ' placed' : ''}${slot.selected ? ' selected' : ''}`);
    button.type = 'button';
    button.dataset.slot = String(index);
    button.setAttribute('aria-label', view.labels.slot(index));
    button.setAttribute('aria-pressed', String(slot.selected));
    const { svg, ox, oy } = pieceSvg(slot.shape, slot.kind, view.colour && !slot.placed);
    button.append(svg);
    if (!slot.placed && view.onDown) {
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        // 붙잡은 칸: 누른 자리에서 가장 가까운 조각의 칸
        const matrix = svg.getScreenCTM();
        let grab = 0;
        if (matrix) {
          const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
          let best = Infinity;
          slot.shape.forEach(([x, y], at) => {
            const d = (spot.x - (x + ox + 0.5) * UNIT) ** 2 + (spot.y - (y + oy + 0.5) * UNIT) ** 2;
            if (d < best) {
              best = d;
              grab = at;
            }
          });
        }
        view.onDown(event, index, grab);
      });
    }
    // 글자판의 Enter와 빈칸 글쇠(눌러서 생긴 click은 detail이 0이다). 손가락과 마우스의 누름은 onDown이 맡는다.
    button.addEventListener('click', (event) => {
      if (event.detail === 0) view.onKey?.(index);
    });
    return button;
  });
  root.replaceChildren(...buttons);
  if (focused !== undefined) root.querySelector(`[data-slot="${focused}"]`)?.focus?.();
}

/**
 * 끄는 동안 손가락 위에 뜨는 조각. 붙잡은 칸의 가운데가 (x, y)에 온다.
 * @returns {{move: (x: number, y: number) => void, drop: () => void}}
 */
export function startFloat({ shape, kind, grab, cellPx }) {
  const sw = Math.max(...shape.map(([x]) => x)) + 1;
  const sh = Math.max(...shape.map(([, y]) => y)) + 1;
  const box = el('div', 'tt-float');
  box.style.width = `${sw * cellPx}px`;
  box.style.height = `${sh * cellPx}px`;
  const svg = make('svg', { viewBox: `0 0 ${sw * UNIT} ${sh * UNIT}`, 'aria-hidden': 'true' });
  svg.append(piecePolygon(shape, kind));
  box.append(svg);
  document.body.append(box);
  const [gx, gy] = shape[grab];
  return {
    move(x, y) {
      box.style.left = `${x - (gx + 0.5) * cellPx}px`;
      box.style.top = `${y - (gy + 0.5) * cellPx}px`;
    },
    drop() {
      box.remove();
    },
  };
}

/** 조각 종류 하나의 작은 그림(바꾸기 단추에 넣는다) */
export function kindPicture(kind, shape) {
  return pieceSvg(shape, kind, false).svg;
}

/**
 * 판 하나를 담은 새 조각을 만든다(풀이, "왜 그럴까?", 모든 경우 펼쳐 보기, 직접 만들기의 그림). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장, mini는 오른쪽 칸에 두 장이 들어간다.
 */
export function pieceCard(view, note, { big = false, mid = false, mini = false } = {}) {
  const card = el('div', `tt-card${big ? ' big' : mid ? ' mid' : mini ? ' mini' : ''}`);
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/**
 * 칠하는 판(직접 만들기): 가로 w칸, 세로 h칸의 모든 칸. 칠한 칸은 진하게 메운다.
 * 칸을 누르면 칠하거나 지우고, 누른 채로 끌면 지나는 칸을 같은 쪽으로 바꾼다.
 * @param {HTMLElement} root
 * @param {object} view { w, h, cells(칠한 칸), labels: { board, cell(칸 번호, 칠했는가) }, onPaint(칸 번호, 칠하는가) }
 */
export function drawPaint(root, view) {
  const { w, h, cells } = view;
  root.className = 'tt-grid tt-paint live';
  root.style.setProperty('--w', String(w));
  root.style.setProperty('--h', String(h));
  let paint = boards.get(root);
  if (!paint || paint.svg.parentNode !== root) {
    const svg = make('svg', { preserveAspectRatio: 'xMidYMid meet' }, 'tt-svg');
    paint = { svg, view: null, press: null };
    boards.set(root, paint);
    const cellOf = (event) => {
      const spot = spotOf(svg, event.clientX, event.clientY);
      const now = paint.view;
      if (!spot || !now) return null;
      const x = Math.floor(spot.x);
      const y = Math.floor(spot.y);
      return x < 0 || y < 0 || x >= now.w || y >= now.h ? null : y * now.w + x;
    };
    svg.addEventListener('pointerdown', (event) => {
      const cell = cellOf(event);
      if (cell === null) return;
      event.preventDefault();
      const on = !paint.view.cells.includes(cell);
      paint.press = { id: event.pointerId, on, last: cell, spot: spotOf(svg, event.clientX, event.clientY) };
      try {
        svg.setPointerCapture(event.pointerId);
      } catch {
        // 붙잡지 못해도 누르는 것은 그대로 된다.
      }
      paint.view.onPaint(cell, on);
    });
    svg.addEventListener('pointermove', (event) => {
      const press = paint.press;
      if (!press || press.id !== event.pointerId) return;
      const spot = spotOf(svg, event.clientX, event.clientY);
      if (!spot) return;
      // 손가락이 빨리 움직여 칸을 건너뛰어도, 앞의 자리에서 지금 자리까지 지나는 칸을 모두 바꾼다
      const from = press.spot ?? spot;
      const steps = Math.max(1, Math.ceil(Math.hypot(spot.x - from.x, spot.y - from.y) * 4));
      for (let i = 1; i <= steps; i++) {
        const x = Math.floor(from.x + ((spot.x - from.x) * i) / steps);
        const y = Math.floor(from.y + ((spot.y - from.y) * i) / steps);
        const now = paint.view;
        if (x < 0 || y < 0 || x >= now.w || y >= now.h) continue;
        const cell = y * now.w + x;
        if (cell === press.last) continue;
        press.last = cell;
        if (now.cells.includes(cell) !== press.on) now.onPaint(cell, press.on);
      }
      press.spot = spot;
    });
    const letGo = () => {
      paint.press = null;
    };
    svg.addEventListener('pointerup', letGo);
    svg.addEventListener('pointercancel', letGo);
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target.closest?.('[data-cell]');
      if (!target) return;
      event.preventDefault();
      const cell = Number(target.dataset.cell);
      paint.view.onPaint(cell, !paint.view.cells.includes(cell));
    });
    root.replaceChildren(svg);
  }
  const { svg } = paint;
  const focused = svg.contains(document.activeElement) ? document.activeElement.dataset.cell : undefined;
  svg.setAttribute('viewBox', `${-EDGE} ${-EDGE} ${w * UNIT + 2 * EDGE} ${h * UNIT + 2 * EDGE}`);
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', view.labels.board);
  const on = new Set(cells);
  const nodes = [];
  for (let cell = 0; cell < w * h; cell++) {
    const x = cell % w;
    const y = Math.floor(cell / w);
    const group = make('g', { 'data-cell': cell, tabindex: 0, role: 'button', 'aria-pressed': String(on.has(cell)), 'aria-label': view.labels.cell(cell, on.has(cell)) }, 'tt-cell-group');
    group.append(make('rect', { x: x * UNIT, y: y * UNIT, width: UNIT, height: UNIT }, on.has(cell) ? 'tt-cell painted' : 'tt-cell blank'));
    nodes.push(group);
  }
  svg.replaceChildren(...nodes);
  paint.view = view;
  if (focused !== undefined) svg.querySelector(`[data-cell="${focused}"]`)?.focus?.();
}
