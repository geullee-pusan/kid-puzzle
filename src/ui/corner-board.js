// 구석으로 가는 말의 판을 그린다: 네모 칸들, 구석(금빛 바탕과 깃발), 빗금 칸(회색에 빗금), 말(검은 동그라미와 흰 테),
// 옮긴 길(내가 옮긴 길은 빨간 실선, 선생님이 옮긴 길은 파란 점선), 처음 칸(말이 떠난 뒤에는 옅은 점선 동그라미),
// 칠한 칸(이기는 칸은 노란 바탕에 동그라미, 지는 칸은 파란 바탕에 네모), 테두리 칸(금빛 점선 테두리),
// 한 번에 가는 칸 보기(칸 가운데의 작은 점), 구석까지 갈 수 없는 칸(직접 만들기. 빨간 점선 테두리).
// 누를 수 있는 판과 보기만 하는 그림(작은 그림, 풀이, "왜 그럴까?", 다시 보기, 직접 만들기의 선생님 그림)을 같은 모양으로 그린다.
// 색만으로 알리지 않는다: 이기는 칸과 지는 칸은 동그라미와 네모로, 두 사람의 길은 실선과 점선으로 가른다.
// 칸마다 누르는 자리가 있다. 글자판으로는 칸마다 Enter와 빈칸 글쇠로 누른다. 글자(읽어 주는 이름)는 형식이 대본에서 채워 건넨다.
import { placeOf } from '../core/corner.js';

const NS = 'http://www.w3.org/2000/svg';
/** 칸 한 변의 길이(그림 안의 길이) */
const UNIT = 100;
/** 판 둘레의 여백(칸 단위) */
const PAD = 0.06;
/** 판의 칸 하나가 화면에서 이보다 커지지 않게 한다(픽셀) */
const MAX_CELL = 110;

/** 테스트가 보는 값 */
export const SHAPE = { UNIT, PAD, MAX_CELL };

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

/** 그릴 자리에 판을 한 번 만들어 둔다. 누르는 것은 판에 한 번만 잇고, 안의 것만 바꿔 그린다. */
function holderOf(root) {
  let holder = boards.get(root);
  if (holder && holder.svg.parentNode === root) return holder;
  const svg = make('svg', { preserveAspectRatio: 'xMidYMid meet' }, 'cn-svg');
  holder = { svg, view: null };
  boards.set(root, holder);
  const ready = holder;
  svg.addEventListener('click', (event) => {
    const target = event.target.closest?.('[data-cell]');
    if (!ready.view?.onCell || !target) return;
    ready.view.onCell(Number(target.dataset.cell));
  });
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target.closest?.('[data-cell]');
    if (!ready.view?.onCell || !target) return;
    event.preventDefault();
    ready.view.onCell(Number(target.dataset.cell));
  });
  root.replaceChildren(svg);
  return holder;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   rows, cols  칸의 세로 줄 수와 가로 칸 수
 *   blocked  빗금 칸들. start 처음 칸. at 말이 있는 칸(없으면 null)
 *   marks    칠한 칸 { 칸: 'win' | 'lose' }(구석을 칠해 보일 때도 여기에 넣는다)
 *   trail    옮긴 길 [{ from, to, by }](by: 'kid' | 'teacher')
 *   dots     작은 점을 찍을 칸들(한 번에 가는 칸 보기). rings 금빛 점선 테두리를 칠 칸들. cut 구석까지 갈 수 없는 칸들
 *   label    (칸 번호) → 읽어 줄 이름(누를 수 있는 판에서만)
 *   onCell   (칸 번호) → 칸을 눌렀을 때. 없으면 보기만 하는 판이다
 *   small    작은 그림으로 그린다(선을 굵게)
 */
export function drawCorner(root, view) {
  const { rows, cols, blocked = [], start = null, at = null, marks = {}, trail = [], dots = [], rings = [], cut = [], small = false } = view;
  const live = typeof view.onCell === 'function';
  const size = small ? 1.6 : 1;
  root.className = `cn-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const holder = holderOf(root);
  const { svg } = holder;
  const focused = svg.contains(document.activeElement) ? document.activeElement.dataset.cell : undefined;
  if (live) svg.removeAttribute('aria-hidden');
  else svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', `${-PAD * UNIT} ${-PAD * UNIT} ${(cols + 2 * PAD) * UNIT} ${(rows + 2 * PAD) * UNIT}`);
  svg.style.maxWidth = small ? '' : `${Math.round((cols + 2 * PAD) * MAX_CELL)}px`;
  svg.style.maxHeight = small ? '' : `${Math.round((rows + 2 * PAD) * MAX_CELL)}px`;
  const board = { rows, cols };
  const corner = cols - 1;
  const shut = new Set(blocked);
  const centre = (cell) => {
    const [r, c] = placeOf(board, cell);
    return [c * UNIT + UNIT / 2, r * UNIT + UNIT / 2];
  };
  const nodes = [];

  // 칸: 바탕, 구석, 빗금 칸, 칠한 칸
  for (let cell = 0; cell < rows * cols; cell++) {
    const [r, c] = placeOf(board, cell);
    const x = c * UNIT;
    const y = r * UNIT;
    const [cx, cy] = centre(cell);
    const mark = marks[cell];
    const kind = shut.has(cell) ? 'blocked' : mark ?? (cell === corner ? 'corner' : 'open');
    const group = make('g', {}, `cn-cell ${kind}${cell === corner ? ' goal' : ''}`);
    group.append(make('rect', { x: x + 2, y: y + 2, width: UNIT - 4, height: UNIT - 4, rx: 6 }, 'cn-fill'));
    if (kind === 'blocked') {
      group.append(make('path', { d: `M${x + 8},${y + 36} L${x + 36},${y + 8} M${x + 8},${y + 66} L${x + 66},${y + 8} M${x + 8},${y + 92} L${x + 92},${y + 8} M${x + 34},${y + 92} L${x + 92},${y + 34} M${x + 64},${y + 92} L${x + 92},${y + 64}` }, 'cn-hatch'));
    }
    if (mark === 'win') group.append(make('circle', { cx, cy, r: 30 }, 'cn-mark'));
    else if (mark === 'lose') group.append(make('rect', { x: cx - 22, y: cy - 22, width: 44, height: 44 }, 'cn-mark'));
    nodes.push(group);
  }

  // 구석의 깃발
  {
    const x = corner * UNIT;
    nodes.push(make('path', { d: `M${x + 82},${10} L${x + 82},${60} M${x + 82},${10} L${x + 96},${18} L${x + 82},${26} Z` }, 'cn-flag'));
  }

  // 구석까지 갈 수 없는 칸, 테두리 칸
  for (const cell of cut) {
    const [r, c] = placeOf(board, cell);
    nodes.push(make('rect', { x: c * UNIT + 10, y: r * UNIT + 10, width: UNIT - 20, height: UNIT - 20, rx: 4 }, 'cn-cut'));
  }
  for (const cell of rings) {
    const [r, c] = placeOf(board, cell);
    nodes.push(make('rect', { x: c * UNIT + 5, y: r * UNIT + 5, width: UNIT - 10, height: UNIT - 10, rx: 6, 'stroke-width': 8 * Math.min(size, 1.3) }, 'cn-ring'));
  }

  // 옮긴 길과 처음 칸
  if (start !== null && at !== null && start !== at) {
    const [sx, sy] = centre(start);
    nodes.push(make('circle', { cx: sx, cy: sy, r: 20 }, 'cn-origin'));
  }
  for (const move of trail) {
    const [x1, y1] = centre(move.from);
    const [x2, y2] = centre(move.to);
    nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 9 * size }, `cn-path ${move.by}`));
    nodes.push(make('circle', { cx: x2, cy: y2, r: 7 * size }, `cn-step ${move.by}`));
  }

  // 한 번에 가는 칸 보기의 점
  for (const cell of dots) {
    const [cx, cy] = centre(cell);
    nodes.push(make('circle', { cx, cy, r: 13 * Math.min(size, 1.4) }, 'cn-dot'));
  }

  // 말
  if (at !== null) {
    const [cx, cy] = centre(at);
    nodes.push(make('circle', { cx, cy, r: 22 }, 'cn-piece'));
    nodes.push(make('circle', { cx, cy, r: 10 }, 'cn-piece-eye'));
  }

  // 누르는 자리(칸마다 보이지 않는 네모)
  if (live) {
    for (let cell = 0; cell < rows * cols; cell++) {
      const [r, c] = placeOf(board, cell);
      const hit = make('rect', { x: c * UNIT, y: r * UNIT, width: UNIT, height: UNIT, tabindex: 0, role: 'button' }, 'cn-hit');
      hit.dataset.cell = String(cell);
      if (view.label) hit.setAttribute('aria-label', view.label(cell));
      nodes.push(hit);
    }
  }
  svg.replaceChildren(...nodes);
  holder.view = { ...view };
  if (focused !== undefined) svg.querySelector(`[data-cell="${focused}"]`)?.focus?.();
}

/**
 * 판 하나를 담은 새 조각을 만든다(풀이, "왜 그럴까?"의 그림, 다시 보기, 직접 만들기의 선생님 그림).
 * @param {object} view drawCorner에 건네는 것
 * @param {string} note 아래에 붙이는 글
 * @param {{big?: boolean, mid?: boolean}} options big: 한 장을 크게, mid: 두 장을 나란히
 */
export function cornerCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'cn-card big' : mid ? 'cn-card mid' : 'cn-card');
  const picture = el('div');
  card.append(picture);
  drawCorner(picture, { ...view, small: !big && !mid });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
