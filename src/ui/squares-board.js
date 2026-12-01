// 판 속 정사각형 세기의 그림을 그린다: 금 판(칸과 금, 빠진 칸)과 점 판(점, 빠진 점), 찾은 정사각형, 한 크기씩 밀어 보기의 자리,
// 끄는 동안의 선과 미리 보는 정사각형, 찾은 것의 작은 그림, 종이의 그림과 수의 줄. 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다.
// 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다: 정사각형은 모양마다 색과 선의 무늬(실선, 점선, 긴 점선 …)가 다르고, 가운데에 이름표(칸 수나 글자)를 적는다.
//   방금 찾은 것은 굵은 선, 이미 찾았다고 짚은 것은 굵은 선에 금빛 띠를 두른다. 빠진 칸은 회색에 X, 빠진 점은 작은 X다.
//   밀어 보기는 첫 자리에 점선 정사각형, 놓이는 자리마다 왼쪽 위 칸에 작은 네모를 찍는다. 받지 않은 시도는 두 점 사이의 빨간 점선이다.
// 누르는 것은 pointer 이벤트로 받는다. 한 점에서 다른 점으로 끌고 손을 떼면 두 점을 알려 주고, 한 점만 누르면 그 점을 알려 준다.
//   끄는 동안에는 손가락 아래 점까지 선을 긋고, 그 두 점을 마주 보는 꼭짓점으로 하는 정사각형이 있으면 미리 그려 보인다.
import { cornersOf, isUpright, parseKey, shapeIndex, shapeOf } from '../core/squares.js';

const NS = 'http://www.w3.org/2000/svg';
const UNIT = 100; // 칸 하나의 크기(그림 안의 길이)
const EDGE = 44; // 판 둘레에 두는 자리(가장자리의 점을 누르는 자리가 들어가게)
const REACH = 44; // 점을 누른 것으로 보는 거리(그림 안의 길이). 이웃한 점 사이의 반(50)보다 작다
const DOT = 11; // 점의 반지름
const TAP_PX = 10; // 화면에서 이보다 덜 움직였으면 끈 것이 아니라 누른 것이다

/** 테스트가 보는 값 */
export const SHAPE = { UNIT, EDGE, REACH, DOT };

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

const at = ([x, y]) => [x * UNIT, y * UNIT];
const spotKey = ([x, y]) => `${x},${y}`;

function locate(svg, event) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return [spot.x, spot.y];
}

/** 누른 곳에서 가장 가까운 판의 점(REACH 안). 없으면 null */
function pointNear(view, spot) {
  const x = Math.round(spot[0] / UNIT);
  const y = Math.round(spot[1] / UNIT);
  if (x < 0 || y < 0 || x > view.w || y > view.h) return null;
  if (Math.hypot(spot[0] - x * UNIT, spot[1] - y * UNIT) > REACH) return null;
  if (view.kind === 'dots' && view.holes.includes(y * (view.w + 1) + x)) return null;
  return [x, y];
}

const isLive = (view) => Boolean(view.onPair || view.onTap);
const same = (p, q) => p && q && p[0] === q[0] && p[1] === q[1];

/** 정사각형 하나의 그림: 옅게 칠한 다각형과 테두리, 가운데 이름표 */
function squareNode(square, { state = '', mark = '', scale = 1, markR = null } = {}) {
  const shape = shapeOf(square);
  const corners = cornersOf(square).map(at);
  const group = make('g', {}, `sq-sq sq-c${shapeIndex(shape)}${state ? ` ${state}` : ''}`);
  const points = corners.map((point) => point.join(',')).join(' ');
  if (state.includes('same')) group.append(make('polygon', { points, 'stroke-width': 22 * scale }, 'sq-halo'));
  group.append(make('polygon', { points, 'stroke-width': (state.includes('fresh') || state.includes('same') ? 9 : 6) * scale }, 'sq-poly'));
  if (mark) {
    const cx = corners.reduce((sum, point) => sum + point[0], 0) / 4;
    const cy = corners.reduce((sum, point) => sum + point[1], 0) / 4;
    const side = Math.hypot(square.a, square.b);
    const r = markR ?? Math.min(30, 13 + side * 4) * Math.min(scale, 1.6);
    group.append(make('circle', { cx, cy, r }, 'sq-mark-disc'));
    const text = make('text', { x: cx, y: cy, 'font-size': r * 1.25, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, 'sq-mark');
    text.textContent = mark;
    group.append(text);
  }
  return group;
}

/** 판의 바탕: 금 판은 칸과 금(빠진 칸은 회색에 X), 점 판은 점(빠진 점은 작은 X) */
function baseNodes(view, scale) {
  const { kind, w, h, holes = [] } = view;
  const nodes = [];
  if (kind === 'grid') {
    const gone = new Set(holes);
    for (let cell = 0; cell < w * h; cell++) {
      const x = (cell % w) * UNIT;
      const y = Math.floor(cell / w) * UNIT;
      if (gone.has(cell)) {
        nodes.push(make('rect', { x, y, width: UNIT, height: UNIT }, 'sq-hole'));
        nodes.push(make('path', { d: `M${x + 22},${y + 22} L${x + UNIT - 22},${y + UNIT - 22} M${x + UNIT - 22},${y + 22} L${x + 22},${y + UNIT - 22}`, 'stroke-width': 5 * scale }, 'sq-hole-x'));
      } else nodes.push(make('rect', { x, y, width: UNIT, height: UNIT }, 'sq-cell'));
    }
    // 금: 있는 칸의 테두리만 긋는다
    const here = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !gone.has(y * w + x);
    const parts = [];
    for (let y = 0; y <= h; y++) for (let x = 0; x < w; x++) if (here(x, y - 1) || here(x, y)) parts.push(`M${x * UNIT},${y * UNIT} H${(x + 1) * UNIT}`);
    for (let x = 0; x <= w; x++) for (let y = 0; y < h; y++) if (here(x - 1, y) || here(x, y)) parts.push(`M${x * UNIT},${y * UNIT} V${(y + 1) * UNIT}`);
    if (parts.length > 0) nodes.push(make('path', { d: parts.join(' '), 'stroke-width': 4 * scale }, 'sq-line'));
  }
  const gone = new Set(kind === 'dots' ? holes : []);
  for (let y = 0; y <= h; y++) {
    for (let x = 0; x <= w; x++) {
      const [cx, cy] = at([x, y]);
      if (gone.has(y * (w + 1) + x)) {
        const r = 9 * scale;
        nodes.push(make('path', { d: `M${cx - r},${cy - r} L${cx + r},${cy + r} M${cx + r},${cy - r} L${cx - r},${cy + r}`, 'stroke-width': 4 * scale }, 'sq-gone-dot'));
      } else nodes.push(make('circle', { cx, cy, r: (kind === 'dots' ? DOT : DOT * 0.75) * scale }, `sq-dot${kind === 'dots' ? ' big' : ''}`));
    }
  }
  return nodes;
}

/** 한 크기씩 밀어 보기: 첫 자리의 점선 정사각형과, 놓이는 자리마다 왼쪽 위 칸의 작은 네모 */
function slideNodes(slide, scale) {
  if (!slide || slide.positions.length === 0) return [];
  const index = shapeIndex(`${slide.k}-0`);
  const nodes = [];
  const [fx, fy] = slide.positions[0];
  nodes.push(make('rect', { x: fx * UNIT, y: fy * UNIT, width: slide.k * UNIT, height: slide.k * UNIT, 'stroke-width': 7 * scale }, `sq-slide-ghost sq-c${index}`));
  const size = 22 * Math.min(scale, 1.4);
  for (const [x, y] of slide.positions) nodes.push(make('rect', { x: x * UNIT + 14, y: y * UNIT + 14, width: size, height: size, rx: 3 }, `sq-slide-spot sq-c${index}`));
  return nodes;
}

/** 끄는 동안의 선과 미리 보는 정사각형 */
function drawTrace(board) {
  const { view, press, traceLayer } = board;
  if (!view || !press || !press.moved || !press.at) {
    traceLayer.replaceChildren();
    return;
  }
  const [x1, y1] = at(press.from);
  const [x2, y2] = press.over ? at(press.over) : press.at;
  const nodes = [];
  const square = press.over && view.preview ? view.preview(press.from, press.over) : null;
  if (square) nodes.push(squareNode(square, { state: 'preview' }));
  nodes.push(make('line', { x1, y1, x2, y2 }, 'sq-trace'));
  traceLayer.replaceChildren(...nodes);
}

/** 그릴 자리에 판을 한 번 만들어 둔다. 손가락으로 끄는 동안에도 판이 바뀌지 않게, 안의 것만 바꿔 그린다. */
function boardOf(root) {
  let board = boards.get(root);
  if (board && board.svg.parentNode === root) return board;
  const svg = make('svg', { preserveAspectRatio: 'xMidYMid meet' }, 'sq-svg');
  const mainLayer = make('g');
  const traceLayer = make('g', {}, 'sq-trace-layer');
  svg.append(mainLayer, traceLayer);
  board = { svg, mainLayer, traceLayer, view: null, press: null };
  boards.set(root, board);

  const letGo = () => {
    board.press = null;
    drawTrace(board);
  };

  svg.addEventListener('pointerdown', (event) => {
    const view = board.view;
    if (!view || !isLive(view)) return;
    const spot = locate(svg, event);
    const point = spot ? pointNear(view, spot) : null;
    if (!point) return;
    event.preventDefault();
    board.press = { id: event.pointerId, from: point, over: null, at: spot, x: event.clientX, y: event.clientY, moved: false };
    try {
      svg.setPointerCapture(event.pointerId);
    } catch {
      // 붙잡지 못해도 누르는 것은 그대로 된다.
    }
  });
  svg.addEventListener('pointermove', (event) => {
    const { press, view } = board;
    if (!press || !view || press.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > TAP_PX) press.moved = true;
    if (!press.moved) return;
    const spot = locate(svg, event);
    if (!spot) return;
    const over = pointNear(view, spot);
    press.at = spot;
    press.over = over && !same(over, press.from) ? over : null;
    drawTrace(board);
  });
  svg.addEventListener('pointerup', (event) => {
    const press = board.press;
    if (!press || press.id !== event.pointerId) return;
    const view = board.view;
    const spot = locate(svg, event);
    const end = view && spot ? pointNear(view, spot) : null;
    letGo();
    if (!view) return;
    if (press.moved && end && !same(end, press.from)) view.onPair?.(press.from, end);
    else if (!press.moved || same(end, press.from)) view.onTap?.(press.from);
  });
  svg.addEventListener('pointercancel', letGo);
  // 직접 만들기: 칸이나 점을 눌러 빼거나 되살린다
  svg.addEventListener('click', (event) => {
    const view = board.view;
    if (!view) return;
    const target = event.target.closest?.('[data-cell], [data-dot]');
    if (!target) return;
    if (target.dataset.cell !== undefined) view.onCell?.(Number(target.dataset.cell));
    else view.onDot?.(Number(target.dataset.dot));
  });
  // 글자판으로도 점(칸)을 누를 수 있다.
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const view = board.view;
    const target = event.target.closest?.('[data-point], [data-cell], [data-dot]');
    if (!view || !target) return;
    event.preventDefault();
    if (target.dataset.point !== undefined) view.onTap?.(target.dataset.point.split(',').map(Number));
    else if (target.dataset.cell !== undefined) view.onCell?.(Number(target.dataset.cell));
    else view.onDot?.(Number(target.dataset.dot));
  });
  root.replaceChildren(svg);
  return board;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   kind, w, h, holes   판(src/core/squares.js)
 *   shown    그릴 정사각형 { key, state('fresh' | 'same' | 'plain'), mark(이름표) }
 *   slide    한 크기씩 밀어 보기 { k, positions } 또는 null
 *   frame    점선으로 두를 반듯한 틀 [x, y, 한 변] 또는 null
 *   pending  골라 둔 꼭짓점 [x, y] 또는 null
 *   refused  받지 않은 시도 [[x, y], [x, y]] 또는 null
 *   preview  (p, q) → 미리 보일 정사각형 또는 null(끄는 동안)
 *   labels   { board, point(x, y), cell(칸 번호), dot(점 번호) } 읽어 줄 이름
 *   onPair   (p, q) → 한 점에서 다른 점으로 끌고 손을 뗐을 때
 *   onTap    (p) → 점 하나를 눌렀을 때
 *   onCell   (칸 번호) → 직접 만들기에서 금 판의 칸을 눌렀을 때
 *   onDot    (점 번호) → 직접 만들기에서 점 판의 점을 눌렀을 때
 *   small    작은 그림으로 그린다(선을 굵게)
 *   scale    선과 점의 굵기(작은 그림의 굵기를 바꿀 때)
 */
export function drawBoard(root, view) {
  const { kind, w, h, holes = [], shown = [], slide = null, frame = null, pending = null, refused = null, small = false } = view;
  const live = isLive(view);
  const making = Boolean(view.onCell || view.onDot);
  const scale = view.scale ?? (small ? 1.8 : 1);
  root.className = `sq-board${small ? ' small' : ''}${live || making ? ' live' : ''}`;
  root.style.setProperty('--w', String(w + (2 * EDGE) / UNIT));
  root.style.setProperty('--h', String(h + (2 * EDGE) / UNIT));
  const board = boardOf(root);
  const { svg } = board;
  board.view = { ...view, holes };
  drawTrace(board);
  const focused = svg.contains(document.activeElement) ? document.activeElement.dataset : undefined;
  svg.setAttribute('viewBox', `${-EDGE} ${-EDGE} ${w * UNIT + 2 * EDGE} ${h * UNIT + 2 * EDGE}`);
  if ((live || making) && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
    svg.removeAttribute('aria-hidden');
  } else {
    svg.removeAttribute('role');
    svg.removeAttribute('aria-label');
    svg.setAttribute('aria-hidden', 'true');
  }

  const nodes = [...baseNodes({ kind, w, h, holes }, scale)];
  if (frame) {
    const [fx, fy, side] = frame;
    nodes.push(make('rect', { x: fx * UNIT, y: fy * UNIT, width: side * UNIT, height: side * UNIT, 'stroke-width': 6 * scale }, 'sq-frame'));
  }
  nodes.push(...slideNodes(slide, scale));
  for (const item of shown) {
    const square = parseKey(item.key);
    if (square) nodes.push(squareNode(square, { state: item.state ?? 'plain', mark: item.mark ?? '', scale }));
  }
  if (refused) {
    const [[x1, y1], [x2, y2]] = refused.map(at);
    nodes.push(make('line', { x1, y1, x2, y2 }, 'sq-refused'));
  }
  if (pending) {
    const [cx, cy] = at(pending);
    nodes.push(make('circle', { cx, cy, r: 26 }, 'sq-pending'));
  }
  // 누르는 자리: 점마다 보이지 않는 큰 동그라미(놀이), 칸이나 점(직접 만들기)
  if (live) {
    const gone = new Set(kind === 'dots' ? holes : []);
    for (let y = 0; y <= h; y++) {
      for (let x = 0; x <= w; x++) {
        if (gone.has(y * (w + 1) + x)) continue;
        const [cx, cy] = at([x, y]);
        const hit = make('circle', { cx, cy, r: REACH, 'data-point': spotKey([x, y]), tabindex: 0, role: 'button' }, 'sq-hit');
        if (view.labels) hit.setAttribute('aria-label', view.labels.point(x, y));
        nodes.push(hit);
      }
    }
  }
  if (view.onCell) {
    for (let cell = 0; cell < w * h; cell++) {
      const hit = make('rect', { x: (cell % w) * UNIT, y: Math.floor(cell / w) * UNIT, width: UNIT, height: UNIT, 'data-cell': cell, tabindex: 0, role: 'button' }, 'sq-hit');
      hit.setAttribute('aria-pressed', String(holes.includes(cell)));
      if (view.labels) hit.setAttribute('aria-label', view.labels.cell(cell));
      nodes.push(hit);
    }
  }
  if (view.onDot) {
    for (let dot = 0; dot < (w + 1) * (h + 1); dot++) {
      const [cx, cy] = at([dot % (w + 1), Math.floor(dot / (w + 1))]);
      const hit = make('circle', { cx, cy, r: REACH, 'data-dot': dot, tabindex: 0, role: 'button' }, 'sq-hit');
      hit.setAttribute('aria-pressed', String(holes.includes(dot)));
      if (view.labels) hit.setAttribute('aria-label', view.labels.dot(dot));
      nodes.push(hit);
    }
  }
  board.mainLayer.replaceChildren(...nodes);
  if (focused) {
    const selector = focused.point !== undefined ? `[data-point="${focused.point}"]` : focused.cell !== undefined ? `[data-cell="${focused.cell}"]` : focused.dot !== undefined ? `[data-dot="${focused.dot}"]` : null;
    if (selector) svg.querySelector(selector)?.focus?.();
  }
}

/**
 * 찾은 것(또는 풀이의 정사각형) 하나의 작은 그림. 판 위에 그 정사각형 하나만 칠한다.
 * mark: 'found'(실선 테두리) | 'missed'(점선 테두리) | 'same'(금빛 테두리) | null
 */
export function thumbNode(board, key, { mark = null, label = '' } = {}) {
  const box = el('div', `sq-thumb${mark ? ` ${mark}` : ''}`);
  if (label) {
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', label);
  }
  const picture = el('div', 'sq-thumb-picture');
  box.append(picture);
  drawBoard(picture, { kind: board.kind, w: board.w, h: board.h, holes: board.holes, shown: [{ key, state: 'thumb' }], small: true });
  return box;
}

/** 모양의 견본(찾은 것 칸의 줄 머리): 그 모양의 정사각형 하나를 꼭 맞는 틀에 그린다 */
export function swatchNode(shape, mark) {
  const [a, b] = shape.split('-').map(Number);
  const side = a + b;
  const square = isUpright(shape) ? { x: 0, y: 0, a, b: 0 } : { x: b, y: 0, a, b };
  const box = el('span', 'sq-swatch');
  box.setAttribute('aria-hidden', 'true');
  const svg = make('svg', { viewBox: `-20 -20 ${side * UNIT + 40} ${side * UNIT + 40}` }, 'sq-swatch-svg');
  svg.append(squareNode(square, { state: 'swatch', mark, scale: Math.max(1.2, side * 0.9), markR: (side * UNIT + 40) * 0.3 }));
  box.append(svg);
  return box;
}

/** 판 하나를 담은 종이의 그림 카드. 크기: 보통은 한 줄에 석 장, mid는 두 장, big은 한 장. 카드가 클수록 선을 가늘게 그린다 */
export function figureCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'sq-card big' : mid ? 'sq-card mid' : 'sq-card');
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: true, scale: big ? 1.1 : mid ? 1.3 : 1.6 });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/** 수의 줄: 판마다 정사각형의 수 { name, value } */
export function numbersNode(items, note) {
  const box = el('div', 'sq-numbers-card');
  const row = el('div', 'sq-numbers');
  for (const item of items) {
    const cell = el('div', 'sq-number');
    cell.append(el('span', 'sq-number-name', item.name), el('strong', 'sq-number-value', item.value));
    row.append(cell);
  }
  box.append(row);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}

/** 작은 그림들을 한 판에 모은다 */
export function thumbGrid(nodes) {
  const grid = el('div', 'sq-thumbs');
  grid.append(...nodes);
  return grid;
}
