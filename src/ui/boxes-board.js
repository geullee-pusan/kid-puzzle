// 선 그어 칸 차지의 판을 그린다: 바둑판처럼 놓인 점, 그은 선(아이는 빨간 실선, 선생님은 파란 점선, 처음부터 그어 둔 선은 가는 검은 실선),
// 아직 긋지 않은 자리(아주 옅은 점선), 차지한 칸(내 칸은 옅은 빨강에 동그라미, 선생님 칸은 옅은 파랑에 점선 네모, 처음부터 닫힌 칸은 회색에 가위표),
// 방금 그은 선(넓은 금빛 띠), "세 변 칸 보기"(세 변 칸에 숫자 3과 점선 테두리, 그으면 세 변 칸이 생기는 선에 넓은 주황 점선 띠).
// 누를 수 있는 판과 보기만 하는 그림(작은 그림, 풀이, "왜 그럴까?", 직접 만들기의 선생님 그림)을 같은 모양으로 그린다.
// 색만으로 알리지 않는다: 선은 실선과 점선으로, 칸은 동그라미와 네모와 가위표로 가른다.
// 선이 가늘어서 판을 누르면 누른 자리에서 가장 가까운 선(반 칸 안)을 고른다. 글자판으로는 선마다 Enter와 빈칸 글쇠로 누른다.
// 글자(읽어 주는 이름)는 형식이 대본에서 채워 건넨다.
import { shapeOf } from '../core/boxes.js';

const NS = 'http://www.w3.org/2000/svg';
/** 칸 한 변의 길이(그림 안의 길이) */
const UNIT = 100;
/** 판 둘레의 여백(칸 단위) */
const PAD = 0.42;
/** 선을 누른 것으로 보는 거리(칸 단위). 이웃한 두 선의 가운데 사이가 0.7칸쯤이다 */
const REACH = 0.5;
/** 판의 칸 하나가 화면에서 이보다 커지지 않게 한다(픽셀) */
const MAX_CELL = 150;

/** 테스트가 보는 값 */
export const SHAPE = { UNIT, PAD, REACH, MAX_CELL };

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

/** 점에서 선분까지의 거리(칸 단위) */
function segmentDistance([px, py], [[ax, ay], [bx, by]]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** 누른 자리(칸 단위)에서 가장 가까운 선(REACH 안). 없으면 null */
export function lineAt(rows, cols, spot) {
  const shape = shapeOf(rows, cols);
  let best = null;
  let distance = REACH;
  shape.ends.forEach((ends, line) => {
    const far = segmentDistance(spot, ends);
    if (far < distance) {
      best = line;
      distance = far;
    }
  });
  return best;
}

function locate(svg, event) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return [spot.x / UNIT, spot.y / UNIT];
}

/** 그릴 자리에 판을 한 번 만들어 둔다. 누르는 것은 판에 한 번만 잇고, 안의 것만 바꿔 그린다. */
function holderOf(root) {
  let holder = boards.get(root);
  if (holder && holder.svg.parentNode === root) return holder;
  const svg = make('svg', { preserveAspectRatio: 'xMidYMid meet' }, 'bx-svg');
  holder = { svg, view: null };
  boards.set(root, holder);
  const ready = holder;
  svg.addEventListener('click', (event) => {
    const view = ready.view;
    if (!view?.onLine) return;
    const spot = locate(svg, event);
    if (!spot) return;
    const line = lineAt(view.rows, view.cols, spot);
    if (line !== null) view.onLine(line);
  });
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const view = ready.view;
    const target = event.target.closest?.('[data-line]');
    if (!view?.onLine || !target) return;
    event.preventDefault();
    view.onLine(Number(target.dataset.line));
  });
  root.replaceChildren(svg);
  return holder;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   rows, cols  칸의 세로 줄 수와 가로 칸 수
 *   lines   그은 선들 [{ line, by }](by: 'kid' | 'teacher' | 'given')
 *   owners  칸마다 'kid' | 'teacher' | 'given' | null
 *   fresh   방금 그은 선(넓은 금빛 띠. 없으면 null)
 *   rings   굵은 금빛 점선 띠를 두를 선들("왜 그럴까?", 풀이의 가장 좋은 선)
 *   facts   세 변 칸 보기 { ready: 칸들, gives: 선들 }(끄면 null)
 *   label   (선 번호) → 읽어 줄 이름(누를 수 있는 판에서만)
 *   onLine  (선 번호) → 선을 눌렀을 때. 없으면 보기만 하는 판이다
 *   small   작은 그림으로 그린다(선과 점을 굵게)
 */
export function drawBoxes(root, view) {
  const { rows, cols, lines = [], owners = [], fresh = null, rings = [], facts = null, small = false } = view;
  const live = typeof view.onLine === 'function';
  const size = small ? 1.6 : 1;
  root.className = `bx-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const holder = holderOf(root);
  const { svg } = holder;
  const focused = svg.contains(document.activeElement) ? document.activeElement.dataset.line : undefined;
  if (live) svg.removeAttribute('aria-hidden');
  else svg.setAttribute('aria-hidden', 'true');
  const shape = shapeOf(rows, cols);
  svg.setAttribute('viewBox', `${-PAD * UNIT} ${-PAD * UNIT} ${(cols + 2 * PAD) * UNIT} ${(rows + 2 * PAD) * UNIT}`);
  svg.style.maxWidth = small ? '' : `${Math.round((cols + 2 * PAD) * MAX_CELL)}px`;
  svg.style.maxHeight = small ? '' : `${Math.round((rows + 2 * PAD) * MAX_CELL)}px`;
  const at = ([x, y]) => [x * UNIT, y * UNIT];
  const drawnBy = new Map(lines.map((item) => [item.line, item.by]));
  const nodes = [];

  // 칸: 차지한 칸과 처음부터 닫힌 칸
  shape.boxes.forEach((_, box) => {
    const x = (box % cols) * UNIT;
    const y = Math.floor(box / cols) * UNIT;
    const owner = owners[box] ?? null;
    if (owner === null) return;
    const group = make('g', {}, `bx-box ${owner}`);
    group.append(make('rect', { x: x + 4, y: y + 4, width: UNIT - 8, height: UNIT - 8 }, 'bx-fill'));
    const cx = x + UNIT / 2;
    const cy = y + UNIT / 2;
    if (owner === 'kid') group.append(make('circle', { cx, cy, r: 22 }, 'bx-mark'));
    else if (owner === 'teacher') group.append(make('rect', { x: cx - 20, y: cy - 20, width: 40, height: 40 }, 'bx-mark'));
    else group.append(make('path', { d: `M${cx - 16},${cy - 16} L${cx + 16},${cy + 16} M${cx + 16},${cy - 16} L${cx - 16},${cy + 16}` }, 'bx-mark'));
    nodes.push(group);
  });

  // 세 변 칸 보기: 세 변 칸에 숫자 3과 점선 테두리, 그으면 세 변 칸이 생기는 선에 주황 점선 띠
  if (facts) {
    for (const box of facts.ready) {
      const x = (box % cols) * UNIT;
      const y = Math.floor(box / cols) * UNIT;
      nodes.push(make('rect', { x: x + 12, y: y + 12, width: UNIT - 24, height: UNIT - 24 }, 'bx-ready'));
      const text = make('text', { x: x + UNIT / 2, y: y + UNIT / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 40 }, 'bx-ready-label');
      text.textContent = '3';
      nodes.push(text);
    }
    for (const line of facts.gives) {
      const [p, q] = shape.ends[line].map(at);
      nodes.push(make('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], 'stroke-width': 18 }, 'bx-give'));
    }
  }

  // 아직 긋지 않은 자리, 방금 그은 선과 짚는 선의 띠, 그은 선
  shape.ends.forEach((ends, line) => {
    const [p, q] = ends.map(at);
    const by = drawnBy.get(line);
    if (by === undefined) {
      nodes.push(make('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], 'stroke-width': 4 * size }, 'bx-open'));
      return;
    }
    if (line === fresh) nodes.push(make('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], 'stroke-width': 24 }, 'bx-fresh'));
  });
  for (const line of rings) {
    const [p, q] = shape.ends[line].map(at);
    nodes.push(make('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], 'stroke-width': 26 }, 'bx-ring'));
  }
  for (const [line, by] of drawnBy) {
    const [p, q] = shape.ends[line].map(at);
    const width = (by === 'given' ? 6 : 11) * size;
    nodes.push(make('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], 'stroke-width': width }, `bx-line ${by}`));
  }

  // 점
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) nodes.push(make('circle', { cx: x * UNIT, cy: y * UNIT, r: 10 * Math.min(size, 1.4) }, 'bx-dot'));

  // 글자판으로 누를 자리(선마다 보이지 않는 넓은 선). 손가락으로 누른 것은 판이 가장 가까운 선을 골라 받는다
  if (live) {
    shape.ends.forEach((ends, line) => {
      const [p, q] = ends.map(at);
      const hit = make('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], 'stroke-width': 30, tabindex: 0, role: 'button' }, 'bx-hit');
      hit.dataset.line = String(line);
      if (view.label) hit.setAttribute('aria-label', view.label(line));
      nodes.push(hit);
    });
  }
  svg.replaceChildren(...nodes);
  holder.view = { ...view };
  if (focused !== undefined) svg.querySelector(`[data-line="${focused}"]`)?.focus?.();
}

/**
 * 판 하나를 담은 새 조각을 만든다(풀이, "왜 그럴까?"의 그림, 다시 보기, 직접 만들기의 선생님 그림).
 * @param {object} view drawBoxes에 건네는 것
 * @param {string} note 아래에 붙이는 글
 * @param {{big?: boolean, mid?: boolean}} options big: 한 장을 크게, mid: 두 장을 나란히
 */
export function boxesCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'bx-card big' : mid ? 'bx-card mid' : 'bx-card');
  const picture = el('div');
  card.append(picture);
  drawBoxes(picture, { ...view, small: !big });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
