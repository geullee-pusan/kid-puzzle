// 격자 따라 똑같이 자르기의 판을 그린다: 도형의 칸(넣지 않은 칸은 흰 칸, 조각에 넣은 칸은 조각마다 다른 옅은 바탕과 무늬),
// 칸에 든 그림(꽃, 하트, 물방울), 조각 사이의 자르는 선(굵은 선)과 도형의 테두리, "한 칸 건너 돌 놓기"의 작은 돌.
// 직접 만들기에서는 도형 밖의 자리도 옅은 점선 네모로 그려서 누를 수 있게 한다.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 받지 않는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다. 조각마다 무늬가 다르고(가로줄, 빗금, 격자, 고리. 돌과 헷갈리지 않게 점무늬는 쓰지 않는다), 그림은 모양이 저마다 다르다.
// 누르는 것은 pointer 이벤트로 받는다. 칸을 누르거나 문지르면 그 칸들을 알려 준다(onPaint). 직접 만들기에서는 누른 자리 하나를 알려 준다(onTap).
const NS = 'http://www.w3.org/2000/svg';
const UNIT = 10; // 칸 하나의 크기
const PAD = 1.5; // 판 둘레의 여백

const boards = new WeakMap();
let patternSerial = 0;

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

/** 그림의 크기(테스트가 잰다) */
export const SIZES = { UNIT, PAD };

/** 조각마다의 바탕(옅은 색)과 무늬 */
const FILLS = ['#ffe3c2', '#cdeecf', '#d6e0ff', '#f2d4f5'];
const INKS = ['#c4661f', '#2f8a3b', '#3b5bdb', '#9c36b5'];

/** 조각 무늬들을 담은 defs. 이름은 그림마다 다르다 */
function patternDefs() {
  patternSerial += 1;
  const prefix = `sc-p${patternSerial}`;
  const defs = make('defs');
  for (let piece = 0; piece < FILLS.length; piece++) {
    const pattern = make('pattern', { id: `${prefix}-${piece}`, patternUnits: 'userSpaceOnUse', width: 3.4, height: 3.4 });
    pattern.append(make('rect', { x: 0, y: 0, width: 3.4, height: 3.4, fill: FILLS[piece] }));
    const ink = { stroke: INKS[piece], 'stroke-width': 0.38, fill: 'none' };
    if (piece === 0) pattern.append(make('path', { d: 'M0,1.7 L3.4,1.7', ...ink }));
    else if (piece === 1) pattern.append(make('path', { d: 'M-0.85,0.85 L0.85,-0.85 M0,3.4 L3.4,0 M2.55,4.25 L4.25,2.55', ...ink }));
    else if (piece === 2) pattern.append(make('path', { d: 'M1.7,0 L1.7,3.4 M0,1.7 L3.4,1.7', ...ink }));
    else pattern.append(make('circle', { cx: 1.7, cy: 1.7, r: 0.85, ...ink }));
    defs.append(pattern);
  }
  return { defs, fillOf: (piece) => `url(#${prefix}-${piece})` };
}

/** 그림 하나: 칸의 가운데 (cx, cy)에 크기 s(1이면 칸 하나에 맞는 크기) */
export function markNode(kind, cx, cy, s = 1) {
  const group = make('g', { transform: `translate(${cx} ${cy}) scale(${s})` }, `sc-mark m${kind}`);
  if (kind === 0) {
    // 꽃: 꽃잎 다섯과 가운데
    for (let at = 0; at < 5; at++) {
      const angle = -Math.PI / 2 + (at * 2 * Math.PI) / 5;
      group.append(make('circle', { cx: (1.7 * Math.cos(angle)).toFixed(2), cy: (1.7 * Math.sin(angle)).toFixed(2), r: 1.15 }, 'sc-petal'));
    }
    group.append(make('circle', { cx: 0, cy: 0, r: 0.95 }, 'sc-bud'));
  } else if (kind === 1) {
    // 하트
    group.append(make('path', { d: 'M0,2.7 C-3.6,0.2 -3,-2.9 -1.4,-2.9 C-0.6,-2.9 -0.1,-2.3 0,-1.7 C0.1,-2.3 0.6,-2.9 1.4,-2.9 C3,-2.9 3.6,0.2 0,2.7 Z' }, 'sc-heart'));
  } else {
    // 물방울: 위가 뾰족하고 아래가 둥글다. 반짝이는 점
    group.append(make('path', { d: 'M0,-3.1 C1.2,-1.4 2.4,-0.2 2.4,1.1 A2.4,2.4 0 0 1 -2.4,1.1 C-2.4,-0.2 -1.2,-1.4 0,-3.1 Z' }, 'sc-drop'));
    group.append(make('circle', { cx: -0.9, cy: 1.1, r: 0.45 }, 'sc-shine'));
  }
  return group;
}

/** 그림 하나만 담은 작은 그림(표의 머리, 직접 만들기의 단추) */
export function markSvg(kind) {
  const svg = make('svg', { viewBox: '-3.6 -3.6 7.2 7.2', 'aria-hidden': 'true' }, 'sc-icon');
  svg.append(markNode(kind, 0, 0, 1));
  return svg;
}

/** 조각의 바탕과 무늬를 보이는 작은 네모(조각 단추와 표) */
export function pieceSwatch(piece) {
  const svg = make('svg', { viewBox: '0 0 10 10', 'aria-hidden': 'true' }, 'sc-swatch');
  const { defs, fillOf } = patternDefs();
  svg.append(defs, make('rect', { x: 0.6, y: 0.6, width: 8.8, height: 8.8, rx: 1.4, fill: fillOf(piece) }, 'sc-swatch-box'));
  return svg;
}

/** 화면의 자리를 판의 자리(칸 하나가 10)로 바꾼다 */
function spotOf(svg, event) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
}

function cellOfSpot(view, spot) {
  const x = Math.floor(spot.x / UNIT);
  const y = Math.floor(spot.y / UNIT);
  if (x < 0 || x >= view.w || y < 0 || y >= view.h) return null;
  const cell = y * view.w + x;
  // 판(직접 만들기가 아닌 것)에서는 도형의 칸만 누를 수 있다
  if (!view.onTap && view.shape[cell] !== 1) return null;
  return cell;
}

/** 두 자리 사이를 잘게 나눠 지나는 칸들(문질러 넣을 때 칸을 건너뛰지 않게) */
function cellsBetween(view, from, to) {
  const far = Math.hypot(to.x - from.x, to.y - from.y);
  const parts = Math.max(1, Math.ceil(far / (UNIT / 5)));
  const cells = [];
  for (let at = 0; at <= parts; at++) {
    const cell = cellOfSpot(view, { x: from.x + ((to.x - from.x) * at) / parts, y: from.y + ((to.y - from.y) * at) / parts });
    if (cell !== null && !cells.includes(cell)) cells.push(cell);
  }
  return cells;
}

/** 문지르는 동안 보이는 것: 바뀔 칸들(점선 네모) */
function drawLive(board) {
  const { view, press, liveLayer } = board;
  const nodes = [];
  if (press && view) {
    for (const cell of press.cells) {
      const x = (cell % view.w) * UNIT;
      const y = Math.floor(cell / view.w) * UNIT;
      nodes.push(make('rect', { x: x + 1.2, y: y + 1.2, width: UNIT - 2.4, height: UNIT - 2.4, rx: 1.2 }, `sc-paint${press.value < 0 ? ' out' : ''}`));
    }
  }
  liveLayer.replaceChildren(...nodes);
}

/** 그릴 자리에 판을 한 번 만들어 둔다. 손가락을 문지르는 동안에도 판이 바뀌지 않게, 안의 것만 바꿔 그린다. */
function boardOf(root) {
  let board = boards.get(root);
  if (board && board.svg.parentNode === root) return board;
  const svg = make('svg', { preserveAspectRatio: 'xMidYMid meet' }, 'sc-svg');
  const mainLayer = make('g');
  const liveLayer = make('g');
  svg.append(mainLayer, liveLayer);
  board = { svg, mainLayer, liveLayer, view: null, press: null };
  boards.set(root, board);

  const live = () => board.view && (board.view.onPaint || board.view.onTap);
  /** 누른 칸이 지금 고른 조각에 있으면 빼고, 아니면 넣는다 */
  const valueOf = (cell) => (board.view.owner && board.view.owner[cell] === board.view.brush ? -1 : board.view.brush);

  svg.addEventListener('pointerdown', (event) => {
    const view = board.view;
    if (!live()) return;
    const spot = spotOf(svg, event);
    if (!spot) return;
    const cell = cellOfSpot(view, spot);
    if (cell === null) return;
    board.press = { id: event.pointerId, last: spot, cells: [cell], value: view.onPaint ? valueOf(cell) : 0 };
    event.preventDefault();
    if (view.onPaint) drawLive(board);
    try {
      svg.setPointerCapture(event.pointerId);
    } catch {
      // 붙잡지 못해도 누르는 것은 그대로 된다.
    }
  });
  svg.addEventListener('pointermove', (event) => {
    const press = board.press;
    const view = board.view;
    if (!press || !view || press.id !== event.pointerId || !view.onPaint) return;
    const spot = spotOf(svg, event);
    if (!spot) return;
    for (const cell of cellsBetween(view, press.last, spot)) if (!press.cells.includes(cell)) press.cells.push(cell);
    press.last = spot;
    drawLive(board);
  });
  svg.addEventListener('pointerup', (event) => {
    const press = board.press;
    if (!press || press.id !== event.pointerId) return;
    const view = board.view;
    board.press = null;
    drawLive(board);
    if (!view) return;
    if (view.onTap) {
      view.onTap(press.cells[0]);
      return;
    }
    const spot = spotOf(svg, event) ?? press.last;
    for (const cell of cellsBetween(view, press.last, spot)) if (!press.cells.includes(cell)) press.cells.push(cell);
    view.onPaint(press.cells.slice(), press.value);
  });
  svg.addEventListener('pointercancel', () => {
    board.press = null;
    drawLive(board);
  });
  // 글자판으로도 누를 수 있다: 칸에 눈길을 두고 들이기나 빈칸.
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target.closest?.('[data-cell]');
    if (!live() || !target) return;
    event.preventDefault();
    const cell = Number(target.dataset.cell);
    if (board.view.onTap) board.view.onTap(cell);
    else board.view.onPaint([cell], valueOf(cell));
  });
  root.replaceChildren(svg);
  return board;
}

/** 돌이 놓이는 칸인가(왼쪽 위 칸과 같은 쪽). src/core/samecut.js의 stoneAt과 같다 */
const stoneCell = (w, cell) => ((cell % w) + Math.floor(cell / w)) % 2 === 0;

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   w, h      가로·세로 칸 수
 *   shape     칸마다 1(도형의 칸) 또는 0
 *   marks     칸마다 그림의 종류(-1은 없음)
 *   owner     칸마다 조각 번호(-1은 넣지 않음). 없으면 모두 넣지 않은 칸
 *   stones    참이면 한 칸 건너 작은 돌을 놓는다
 *   canvas    참이면 도형 밖의 자리도 옅은 점선 네모로 그린다(직접 만들기)
 *   brush     지금 고른 조각(onPaint가 있을 때)
 *   labels    { board, cell(칸 번호) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onPaint   (칸 번호들, 넣을 조각 또는 -1) → 칸을 누르거나 문질렀을 때
 *   onTap     (칸 번호) → 자리를 눌렀을 때(직접 만들기)
 *   small     작은 그림으로 그린다
 */
export function drawBoard(root, view) {
  const { w, h, shape, marks, stones = false, canvas = false, small = false } = view;
  const owner = view.owner ?? new Array(w * h).fill(-1);
  const live = Boolean(view.onPaint || view.onTap);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.cell : undefined;
  root.className = `sc-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const board = boardOf(root);
  board.view = { ...view, owner };
  const { svg, mainLayer } = board;
  svg.setAttribute('viewBox', `${-PAD} ${-PAD} ${w * UNIT + 2 * PAD} ${h * UNIT + 2 * PAD}`);
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
    svg.removeAttribute('aria-hidden');
  } else {
    svg.removeAttribute('role');
    svg.removeAttribute('aria-label');
    svg.setAttribute('aria-hidden', 'true');
  }
  const { defs, fillOf } = patternDefs();
  const nodes = [defs];
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && shape[y * w + x] === 1;
  // 칸: 넣지 않은 칸은 흰 칸, 조각에 넣은 칸은 조각의 바탕과 무늬. 직접 만들기에서는 도형 밖의 자리도
  for (let cell = 0; cell < w * h; cell++) {
    const x = (cell % w) * UNIT;
    const y = Math.floor(cell / w) * UNIT;
    if (shape[cell] !== 1) {
      if (canvas) nodes.push(make('rect', { x: x + 0.8, y: y + 0.8, width: UNIT - 1.6, height: UNIT - 1.6, rx: 1 }, 'sc-hole'));
      continue;
    }
    const piece = owner[cell];
    if (piece >= 0) nodes.push(make('rect', { x, y, width: UNIT, height: UNIT, fill: fillOf(piece) }, `sc-cell p${piece}`));
    else nodes.push(make('rect', { x, y, width: UNIT, height: UNIT }, 'sc-cell free'));
  }
  // 칸 사이의 가는 금과 자르는 선(조각이 다른 두 칸 사이)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const cell = y * w + x;
      if (!inside(x, y)) continue;
      if (inside(x + 1, y)) nodes.push(make('line', { x1: (x + 1) * UNIT, y1: y * UNIT, x2: (x + 1) * UNIT, y2: (y + 1) * UNIT }, owner[cell] !== owner[cell + 1] ? 'sc-cut' : 'sc-grid'));
      if (inside(x, y + 1)) nodes.push(make('line', { x1: x * UNIT, y1: (y + 1) * UNIT, x2: (x + 1) * UNIT, y2: (y + 1) * UNIT }, owner[cell] !== owner[cell + w] ? 'sc-cut' : 'sc-grid'));
    }
  }
  // 도형의 테두리: 도형의 칸과 바깥 사이
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x, y - 1)) nodes.push(make('line', { x1: x * UNIT, y1: y * UNIT, x2: (x + 1) * UNIT, y2: y * UNIT }, 'sc-edge'));
      if (!inside(x, y + 1)) nodes.push(make('line', { x1: x * UNIT, y1: (y + 1) * UNIT, x2: (x + 1) * UNIT, y2: (y + 1) * UNIT }, 'sc-edge'));
      if (!inside(x - 1, y)) nodes.push(make('line', { x1: x * UNIT, y1: y * UNIT, x2: x * UNIT, y2: (y + 1) * UNIT }, 'sc-edge'));
      if (!inside(x + 1, y)) nodes.push(make('line', { x1: (x + 1) * UNIT, y1: y * UNIT, x2: (x + 1) * UNIT, y2: (y + 1) * UNIT }, 'sc-edge'));
    }
  }
  // 한 칸 건너 돌: 칸의 왼쪽 위 구석에 작은 검은 돌
  if (stones) {
    for (let cell = 0; cell < w * h; cell++) {
      if (shape[cell] !== 1 || !stoneCell(w, cell)) continue;
      nodes.push(make('circle', { cx: (cell % w) * UNIT + 2, cy: Math.floor(cell / w) * UNIT + 2, r: 1.25 }, 'sc-stone'));
    }
  }
  // 그림
  marks.forEach((kind, cell) => {
    if (kind < 0 || shape[cell] !== 1) return;
    nodes.push(markNode(kind, (cell % w) * UNIT + UNIT / 2, Math.floor(cell / w) * UNIT + UNIT / 2 + 0.3, small ? 1.08 : 1));
  });
  // 누르는 자리: 칸마다(글자판으로 고를 수 있게). 판에서는 도형의 칸만, 직접 만들기에서는 모든 자리
  if (live) {
    for (let cell = 0; cell < w * h; cell++) {
      if (!view.onTap && shape[cell] !== 1) continue;
      const hit = make('rect', { x: (cell % w) * UNIT, y: Math.floor(cell / w) * UNIT, width: UNIT, height: UNIT, 'data-cell': cell, tabindex: 0, role: 'button' }, 'sc-hit');
      if (view.labels?.cell) hit.setAttribute('aria-label', view.labels.cell(cell));
      nodes.push(hit);
    }
  }
  mainLayer.replaceChildren(...nodes);
  if (focused !== undefined) svg.querySelector(`[data-cell="${focused}"]`)?.focus?.();
}

/**
 * 판 하나를 담은 그림 조각(풀이, "왜 그럴까?", 직접 만들기의 그림). 그 아래에 한 줄 글을 붙인다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이다.
 */
export function boardCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'sc-card big' : mid ? 'sc-card mid' : 'sc-card');
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/**
 * 오른쪽 칸의 표: 조각마다 이름(무늬 네모와 이름), 든 칸의 수, 그림의 종류별 수, 도구를 켰으면 돌 칸의 수.
 * @param {HTMLElement} root 그릴 자리(표의 몸)
 * @param {{heads: {cells: string, stones: string}, kinds: number[], stones: boolean, rows: {name: string, cells: number, counts: number[], stones: number}[]}} table
 */
export function drawTally(root, table) {
  const head = document.createElement('tr');
  head.append(el('th', ''), el('th', '', table.heads.cells));
  for (const kind of table.kinds) {
    const cell = el('th', '');
    cell.append(markSvg(kind));
    head.append(cell);
  }
  if (table.stones) {
    const cell = el('th', 'sc-stone-head');
    cell.append(el('span', 'sc-stone-dot'), el('span', '', table.heads.stones));
    head.append(cell);
  }
  root.replaceChildren(
    head,
    ...table.rows.map((row, piece) => {
      const line = el('tr', `p${piece}`);
      const name = el('th', 'sc-tally-name');
      name.append(pieceSwatch(piece), el('span', '', row.name));
      line.append(name, el('td', '', String(row.cells)));
      for (const kind of table.kinds) line.append(el('td', row.counts[kind] > 1 ? 'sc-many' : '', String(row.counts[kind])));
      if (table.stones) line.append(el('td', '', String(row.stones)));
      return line;
    }),
  );
}
