// 다섯 칸 조각으로 직사각형의 판을 그린다: 판의 칸들, 미리 놓아 둔 조각(줄무늬), 아이가 놓은 조각, 쟁반의 조각, 끄는 동안 손가락 위에 뜨는 조각.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 판과 쟁반, 끌기의 짜임은 네 칸 다섯 가지를 한 번씩(src/ui/tetra-board.js)과 같다. 그 형식의 그림 이름(tt-)과 섞이지 않게 pt-로 따로 그린다.
// 색만으로 알리지 않는다. 조각은 종류마다 색이 다르고, 칸마다 종류의 작은 표(점, 고리, 네모, 마름모, 세모, 더하기 등 열두 가지)를 그린다.
// 미리 놓아 둔 조각은 회색 바탕에 빗금 줄무늬를 긋고 표를 그린다(아이가 놓은 조각과 색과 무늬로 함께 갈린다).
// 짚는 칸은 굵은 점선 테두리다. 끄는 동안 놓일 자리는 굵은 테두리(놓을 수 없으면 점선)로 보인다.
// 누르는 것은 pointer 이벤트로 받는다(손가락과 마우스가 같다). 판과 쟁반에서는 끌어도 화면이 굴러가지 않는다(css의 touch-action).

const NS = 'http://www.w3.org/2000/svg';
const UNIT = 100; // 칸 하나의 크기
const EDGE = 6; // 판 둘레에 두는 자리
const INSET = 7; // 조각의 테두리가 칸의 금에서 안으로 들어가는 만큼
const BOX = 5; // 쟁반의 조각 그림은 5칸 × 5칸 자리에 가운데로 그린다

/** 종류마다 칸에 그리는 작은 표 */
export const MARKS = { i: 'dot', l: 'ring', p: 'square', u: 'box', v: 'diamond', t: 'rhomb', y: 'tri', n: 'trid', z: 'plus', w: 'times', f: 'bar', x: 'twin' };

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

/** 종류의 작은 표 하나(가운데가 cx, cy, 크기 r) */
function markOf(kind, cx, cy, r) {
  const shape = MARKS[kind];
  const cls = `pt-mark pt-mark-${shape}`;
  const poly = (points) => make('polygon', { points: points.map(([x, y]) => `${cx + x * r},${cy + y * r}`).join(' ') }, cls);
  const line = (x1, y1, x2, y2) => `M${cx + x1 * r},${cy + y1 * r} L${cx + x2 * r},${cy + y2 * r}`;
  if (shape === 'dot') return make('circle', { cx, cy, r: r * 0.7 }, cls);
  if (shape === 'ring') return make('circle', { cx, cy, r: r * 0.75 }, `${cls} hollow`);
  if (shape === 'square') return poly([[-0.65, -0.65], [0.65, -0.65], [0.65, 0.65], [-0.65, 0.65]]);
  if (shape === 'box') return make('rect', { x: cx - r * 0.7, y: cy - r * 0.7, width: r * 1.4, height: r * 1.4 }, `${cls} hollow`);
  if (shape === 'diamond') return poly([[0, -0.95], [0.95, 0], [0, 0.95], [-0.95, 0]]);
  if (shape === 'rhomb') return make('polygon', { points: [[0, -0.95], [0.95, 0], [0, 0.95], [-0.95, 0]].map(([x, y]) => `${cx + x * r},${cy + y * r}`).join(' ') }, `${cls} hollow`);
  if (shape === 'tri') return poly([[0, -0.9], [0.95, 0.75], [-0.95, 0.75]]);
  if (shape === 'trid') return make('polygon', { points: [[0, 0.9], [0.95, -0.75], [-0.95, -0.75]].map(([x, y]) => `${cx + x * r},${cy + y * r}`).join(' ') }, `${cls} hollow`);
  if (shape === 'plus') return make('path', { d: `${line(-0.85, 0, 0.85, 0)} ${line(0, -0.85, 0, 0.85)}` }, `${cls} stroke`);
  if (shape === 'times') return make('path', { d: `${line(-0.7, -0.7, 0.7, 0.7)} ${line(-0.7, 0.7, 0.7, -0.7)}` }, `${cls} stroke`);
  if (shape === 'bar') return make('path', { d: `${line(-0.85, -0.35, 0.85, -0.35)} ${line(-0.85, 0.35, 0.85, 0.35)}` }, `${cls} stroke`);
  // twin: 작은 점 둘
  const group = make('g', {}, cls);
  group.append(make('circle', { cx: cx - r * 0.5, cy, r: r * 0.38 }), make('circle', { cx: cx + r * 0.5, cy, r: r * 0.38 }));
  return group;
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

/**
 * 조각 하나(칸 자리 [x, y]들)의 그림: 종류의 색으로 칠한 다각형과 칸마다 종류의 표.
 * 미리 놓아 둔 조각(fixed)은 회색 바탕에 빗금 줄무늬를 긋는다.
 */
function pieceNodes(points, kind, { fixed = false, markSize = 17 } = {}) {
  const nodes = [make('polygon', { points: outlineOf(points) }, `pt-piece ${fixed ? 'pt-fixed' : `pt-kind-${kind}`}`)];
  if (fixed) {
    // 칸마다 빗금 세 줄. 이웃한 칸의 빗금과 이어져 줄무늬가 된다
    const d = points
      .map(([x, y]) => {
        const left = x * UNIT;
        const top = y * UNIT;
        return `M${left},${top + 50} L${left + 50},${top} M${left},${top + 100} L${left + 100},${top} M${left + 50},${top + 100} L${left + 100},${top + 50}`;
      })
      .join(' ');
    nodes.push(make('path', { d }, 'pt-stripe'));
  }
  for (const [x, y] of points) nodes.push(markOf(kind, x * UNIT + UNIT / 2, y * UNIT + UNIT / 2, markSize));
  return nodes;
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
  const svg = make('svg', { preserveAspectRatio: 'xMidYMid meet' }, 'pt-svg');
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
    return y * view.w + x;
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
  // 글자판으로도 누를 수 있다: 빈칸이면 고른 조각을 놓고, 놓인 조각의 칸이면 그 조각을 쟁반으로 돌려보낸다.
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
 *   w, h        가로와 세로의 칸 수(판은 늘 직사각형이다)
 *   fixed       미리 놓아 둔 조각들 [{ kind, cells }]
 *   placed      아이가 놓은 조각들 [{ kind, cells, look }]. look이 'fixed'면 미리 놓아 둔 조각처럼 줄무늬로 그린다(직접 만들기에서 미리 놓는 조각)
 *   rings       굵은 점선 테두리로 짚을 칸들
 *   labels      { board, cell(칸 번호, 'empty' | 'piece' | 'fixed') } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onCell      (칸 번호) → 빈칸이나 미리 놓아 둔 조각의 칸을 눌렀을 때. 없으면 누를 수 없다
 *   onPieceDown (pointer 이벤트, 조각 번호, 칸 번호) → 놓인 조각을 누르기 시작했을 때(끌기와 누르기는 부른 쪽이 가른다)
 *   onPieceKey  (조각 번호) → 놓인 조각을 글자판으로 눌렀을 때
 *   small       작은 그림으로 그린다
 */
export function drawBoard(root, view) {
  const { w, h, fixed = [], placed = [], rings = [], small = false } = view;
  const live = Boolean(view.onCell);
  root.classList.add('pt-grid');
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
  const fixedCells = new Set(fixed.flatMap((item) => item.cells));
  const covered = new Set(placed.flatMap((item) => item.cells));
  const nodes = [];
  for (let cell = 0; cell < w * h; cell++) {
    const x = cell % w;
    const y = Math.floor(cell / w);
    const group = make('g', { 'data-cell': cell }, 'pt-cell-group');
    group.append(make('rect', { x: x * UNIT, y: y * UNIT, width: UNIT, height: UNIT }, 'pt-cell'));
    if (live && view.labels) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-label', view.labels.cell(cell, fixedCells.has(cell) ? 'fixed' : covered.has(cell) ? 'piece' : 'empty'));
    }
    nodes.push(group);
  }
  for (const item of fixed) nodes.push(...pieceNodes(pointsOf(w, item.cells), item.kind, { fixed: true }));
  placed.forEach((item, index) => {
    const parts = pieceNodes(pointsOf(w, item.cells), item.kind, { fixed: item.look === 'fixed' });
    parts[0].setAttribute('data-piece', String(index));
    nodes.push(...parts);
  });
  for (const cell of rings) nodes.push(make('rect', { x: (cell % w) * UNIT + 10, y: Math.floor(cell / w) * UNIT + 10, width: UNIT - 20, height: UNIT - 20, rx: 10 }, 'pt-ring'));
  board.mainLayer.replaceChildren(...nodes);
  board.view = { ...view, w, h, fixed, placed };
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
  board.ghostLayer.replaceChildren(make('polygon', { points: outlineOf(pointsOf(board.view.w, ghost.cells)) }, ghost.ok ? 'pt-ghost' : 'pt-ghost bad'));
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
  return matrix ? Math.abs(matrix.a) * UNIT : 50;
}

/** 조각 그림 하나(칸 자리 [x, y]들)를 5칸 × 5칸 자리의 가운데에 그린 svg */
function pieceSvg(shape, kind) {
  const sw = Math.max(...shape.map(([x]) => x)) + 1;
  const sh = Math.max(...shape.map(([, y]) => y)) + 1;
  const ox = (BOX - sw) / 2;
  const oy = (BOX - sh) / 2;
  const svg = make('svg', { viewBox: `${-EDGE} ${-EDGE} ${BOX * UNIT + 2 * EDGE} ${BOX * UNIT + 2 * EDGE}`, 'aria-hidden': 'true' }, 'pt-slot-svg');
  const group = make('g', { transform: `translate(${ox * UNIT},${oy * UNIT})` });
  group.append(...pieceNodes(shape, kind, { markSize: 20 }));
  svg.append(group);
  return { svg, ox, oy };
}

/**
 * 쟁반: 조각마다 단추 하나. 놓인 조각의 자리는 흐린 점선 테두리만 남는다. 조각이 많으면 여러 줄로 놓인다.
 * @param {HTMLElement} root
 * @param {object} view
 *   slots   [{ kind, shape(지금 모양의 칸 자리들), placed, selected }]
 *   labels  { slot(차례) } 읽어 줄 이름
 *   onDown  (pointer 이벤트, 차례, 붙잡은 칸의 차례) → 조각을 누르기 시작했을 때
 *   onKey   (차례) → 글자판으로 눌렀을 때
 */
export function drawTray(root, view) {
  root.className = `pt-tray${view.slots.length > 6 ? ' two-rows' : ''}`;
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset.slot : undefined;
  const buttons = view.slots.map((slot, index) => {
    const button = el('button', `pt-slot${slot.placed ? ' placed' : ''}${slot.selected ? ' selected' : ''}`);
    button.type = 'button';
    button.dataset.slot = String(index);
    button.setAttribute('aria-label', view.labels.slot(index));
    button.setAttribute('aria-pressed', String(slot.selected));
    const { svg, ox, oy } = pieceSvg(slot.shape, slot.kind);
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
  const box = el('div', 'pt-float');
  box.style.width = `${sw * cellPx}px`;
  box.style.height = `${sh * cellPx}px`;
  const svg = make('svg', { viewBox: `0 0 ${sw * UNIT} ${sh * UNIT}`, 'aria-hidden': 'true' });
  svg.append(...pieceNodes(shape, kind));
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

/** 조각 종류 하나의 작은 그림(직접 만들기의 고르는 단추에 넣는다) */
export function kindPicture(kind, shape) {
  return pieceSvg(shape, kind).svg;
}

/**
 * 판 하나를 담은 새 조각을 만든다(풀이, "왜 그럴까?", 직접 만들기의 그림). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장, mini는 오른쪽 칸에 들어간다.
 */
export function pieceCard(view, note, { big = false, mid = false, mini = false } = {}) {
  const card = el('div', `pt-card${big ? ' big' : mid ? ' mid' : mini ? ' mini' : ''}`);
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
