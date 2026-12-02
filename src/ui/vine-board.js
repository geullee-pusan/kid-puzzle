// 숫자 덩굴의 판을 그린다: 모눈 칸, 돌, 두 덩굴(줄기와 수가 적힌 잎), 방금 적은 칸의 테두리, 반 바퀴 돌린 칸.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다.
//   내 잎은 초록 동그라미, 선생님 잎은 주황 마름모다. 덩굴이 시작한 칸(1)의 잎은 테두리가 두 겹이다.
//   잎과 잎 사이의 줄기는 덩굴이 뻗어 나온 쪽(옆의 가장 큰 내 수가 있는 칸)으로 잇는다.
//   돌은 굵은 테두리의 둥근 돌, 방금 적은 칸은 굵은 점선 네모, 반 바퀴 돌린 칸은 점선 동그라미와 판의 한가운데를 지나는 점선이다.
// 누르는 것은 pointer 이벤트로 받는다. 칸을 누르면 onCell(칸). 글자판으로는 칸마다 Enter와 빈칸 글쇠로 누른다.

const NS = 'http://www.w3.org/2000/svg';
const UNIT = 100; // 칸 하나
const PAD = 12; // 판 둘레의 여백
const LEAF = 37; // 잎의 반지름

/** 그림의 크기(누르는 자리의 크기를 테스트가 잰다) */
export const SIZES = { UNIT, PAD, LEAF };

/** 판 하나를 그린 그림의 너비와 높이 */
export const sizeOf = (w, h) => [w * UNIT + 2 * PAD, h * UNIT + 2 * PAD];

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

const originOf = (w, cell) => [PAD + (cell % w) * UNIT, PAD + Math.floor(cell / w) * UNIT];
const middleOf = (w, cell) => {
  const [x, y] = originOf(w, cell);
  return [x + UNIT / 2, y + UNIT / 2];
};

/** 화면의 자리를 판의 자리로 바꾼다 */
function spotOf(svg, event) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
}

function cellOfSpot(view, spot) {
  const x = Math.floor((spot.x - PAD) / UNIT);
  const y = Math.floor((spot.y - PAD) / UNIT);
  if (x < 0 || x >= view.w || y < 0 || y >= view.h) return null;
  return y * view.w + x;
}

/** 그릴 자리에 판을 한 번 만들어 둔다. 안의 것만 바꿔 그린다(누르는 동안 판이 바뀌지 않게). */
function boardOf(root) {
  let board = boards.get(root);
  if (board && board.svg.parentNode === root) return board;
  const svg = make('svg', { preserveAspectRatio: 'xMidYMid meet' }, 'vn-svg');
  const layer = make('g');
  svg.append(layer);
  root.replaceChildren(svg);
  board = { svg, layer, view: null };
  boards.set(root, board);
  svg.addEventListener('pointerdown', (event) => {
    const view = board.view;
    if (!view || !view.onCell) return;
    const spot = spotOf(svg, event);
    const cell = spot ? cellOfSpot(view, spot) : null;
    if (cell === null) return;
    event.preventDefault();
    view.onCell(cell);
  });
  // 글자판으로도 누를 수 있다.
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const view = board.view;
    const target = event.target.closest?.('[data-cell]');
    if (!view || !view.onCell || !target) return;
    event.preventDefault();
    view.onCell(Number(target.dataset.cell));
  });
  return board;
}

/** 둥근 돌 */
function stoneShape(w, cell) {
  const [ox, oy] = originOf(w, cell);
  const group = make('g', {}, 'vn-stone-group');
  const d = `M${ox + 22},${oy + 62} C${ox + 14},${oy + 34} ${ox + 34},${oy + 16} ${ox + 56},${oy + 20} C${ox + 80},${oy + 24} ${ox + 90},${oy + 46} ${ox + 82},${oy + 68} C${ox + 74},${oy + 86} ${ox + 34},${oy + 88} ${ox + 22},${oy + 62} Z`;
  group.append(make('path', { d }, 'vn-stone'));
  group.append(make('path', { d: `M${ox + 38},${oy + 36} Q${ox + 50},${oy + 28} ${ox + 62},${oy + 32}` }, 'vn-stone-shine'));
  return group;
}

/** 잎 하나: 내 잎은 동그라미, 선생님 잎은 마름모. 수를 가운데에 적는다 */
function leafShape(w, item) {
  const [cx, cy] = middleOf(w, item.cell);
  const group = make('g', {}, `vn-leaf ${item.by}`);
  if (item.by === 'kid') {
    group.append(make('circle', { cx, cy, r: LEAF }, 'vn-leaf-body'));
    if (item.value === 1) group.append(make('circle', { cx, cy, r: LEAF - 8 }, 'vn-leaf-root'));
  } else {
    const r = LEAF + 5;
    const points = `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
    group.append(make('polygon', { points }, 'vn-leaf-body'));
    if (item.value === 1) {
      const s = r - 10;
      group.append(make('polygon', { points: `${cx},${cy - s} ${cx + s},${cy} ${cx},${cy + s} ${cx - s},${cy}` }, 'vn-leaf-root'));
    }
  }
  const text = make('text', { x: cx, y: cy + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, 'vn-number');
  text.textContent = String(item.value);
  group.append(text);
  return group;
}

/** 줄기: 뻗어 나온 칸에서 잎까지 */
function stemShape(w, item) {
  const [x1, y1] = middleOf(w, item.from);
  const [x2, y2] = middleOf(w, item.cell);
  return make('line', { x1, y1, x2, y2 }, `vn-stem ${item.by}`);
}

/** 반 바퀴 돌린 칸: 점선 동그라미와, 처음 칸에서 판의 한가운데를 지나 돌린 칸까지의 점선 */
function mirrorShape(w, h, from, to) {
  const group = make('g', {}, 'vn-mirror-group');
  const [x1, y1] = middleOf(w, from);
  const [x2, y2] = middleOf(w, to);
  const cx = PAD + (w * UNIT) / 2;
  const cy = PAD + (h * UNIT) / 2;
  group.append(make('line', { x1, y1, x2, y2 }, 'vn-mirror-line'));
  group.append(make('circle', { cx, cy, r: 9 }, 'vn-center'));
  group.append(make('circle', { cx: x2, cy: y2, r: 45 }, 'vn-mirror'));
  return group;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리
 * @param {object} view
 *   w, h, stones  판의 크기와 돌 칸
 *   leaves        잎들 [{ cell, value, by('kid' | 'teacher'), from(뻗어 나온 칸 또는 null) }]
 *   last          굵은 점선 네모로 짚을 칸들(선생님이 방금 적은 칸, 다시 보기의 칸)
 *   rings         그림에서 짚는 칸(가는 점선 네모)
 *   mirror        반 바퀴 돌린 칸 { from, to } 또는 null
 *   labels        { board, cell(칸) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onCell        칸을 눌렀을 때. 없으면 보기만 하는 그림이다
 *   small         작은 그림으로 그린다
 */
export function drawVine(root, view) {
  const { w, h, stones = [], leaves = [], last = [], rings = [], mirror = null, small = false } = view;
  const live = typeof view.onCell === 'function';
  root.className = `vn-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const board = boardOf(root);
  const { svg } = board;
  const focused = svg.contains(document.activeElement) ? document.activeElement.dataset?.cell : undefined;
  const [width, height] = sizeOf(w, h);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  // 작은 판이 너무 크게 늘어나지 않게 한다(칸 하나가 화면에서 130픽셀쯤까지)
  if (!small) svg.style.maxWidth = `${Math.round(width * 1.3)}px`;
  else svg.style.removeProperty('max-width');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
    svg.removeAttribute('aria-hidden');
  } else {
    svg.removeAttribute('role');
    svg.removeAttribute('aria-label');
    svg.setAttribute('aria-hidden', 'true');
  }

  const nodes = [];
  for (let cell = 0; cell < w * h; cell++) {
    const [ox, oy] = originOf(w, cell);
    const group = make('g', { 'data-cell': cell }, 'vn-cell-group');
    group.append(make('rect', { x: ox, y: oy, width: UNIT, height: UNIT }, 'vn-cell'));
    if (live && view.labels?.cell) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-label', view.labels.cell(cell));
    }
    nodes.push(group);
  }
  nodes.push(make('rect', { x: PAD, y: PAD, width: w * UNIT, height: h * UNIT }, 'vn-frame'));
  for (const cell of stones) nodes.push(stoneShape(w, cell));
  for (const item of leaves) if (item.from !== null && item.from !== undefined) nodes.push(stemShape(w, item));
  for (const item of leaves) nodes.push(leafShape(w, item));
  for (const cell of rings) {
    const [ox, oy] = originOf(w, cell);
    nodes.push(make('rect', { x: ox + 6, y: oy + 6, width: UNIT - 12, height: UNIT - 12, rx: 12 }, 'vn-ring'));
  }
  for (const cell of last) {
    const [ox, oy] = originOf(w, cell);
    nodes.push(make('rect', { x: ox + 4, y: oy + 4, width: UNIT - 8, height: UNIT - 8, rx: 10 }, 'vn-last'));
  }
  if (mirror) nodes.push(mirrorShape(w, h, mirror.from, mirror.to));
  board.layer.replaceChildren(...nodes);
  board.view = { ...view, w, h };
  if (focused !== undefined) svg.querySelector(`[data-cell="${focused}"]`)?.focus?.();
}

/**
 * 판 하나를 담은 그림 조각을 만든다(풀이, "왜 그럴까?", 다시 보기, 직접 만들기의 그림). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이 들어간다.
 */
export function vineCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'vn-card big' : mid ? 'vn-card mid' : 'vn-card');
  const picture = el('div');
  card.append(picture);
  drawVine(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
