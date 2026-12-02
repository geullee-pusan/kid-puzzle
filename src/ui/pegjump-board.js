// 뛰어넘어 없애기의 판을 그린다: 모눈 위의 구멍(구멍이 없는 자리는 비워 둔다), 꽂힌 말, 고른 말, 깃발 구멍, 세 가지 무늬, 뛰는 화살표,
// 점선 동그라미로 짚은 구멍, 직접 만들기의 모눈.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다. 판에 적는 것은 수뿐이다).
// 색만으로 알리지 않는다.
//   말은 진한 갈색 동그라미, 빈 구멍은 속이 빈 고리다. 고른 말은 굵은 주황 테두리를 두르고 조금 크게 그린다.
//   깃발 구멍은 구멍 오른쪽 위의 깃발과 구멍 둘레의 굵은 점선 네모다.
//   세 가지 무늬를 켜면 칸 바탕이 셋으로 물들고(파랑, 노랑, 초록), 말과 빈 구멍 위에 표시(동그라미, 세모, 네모)가 찍힌다.
//   짚은 구멍은 굵은 점선 동그라미, 뛰는 말은 처음 구멍에서 갈 구멍까지의 화살표다.
// 판 하나의 칸은 그림 단위로 10이다. 누르는 자리는 칸 전체다.
import { has, layout, patternAt, startState } from '../core/pegjump.js';

const NS = 'http://www.w3.org/2000/svg';
const CELL = 10;
const PAD = 1; // 판 둘레의 여백(그림 단위)
const HOLE_R = 3.4;
const PEG_R = 3.1;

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
export const SIZES = { CELL, PAD };

const centre = (r, c) => [c * CELL + CELL / 2, r * CELL + CELL / 2];

/** 무늬의 표시: 0 동그라미, 1 세모, 2 네모 */
function patternMark(pattern, x, y, size, className) {
  if (pattern === 0) return make('circle', { cx: x, cy: y, r: size * 0.62 }, className);
  if (pattern === 1) {
    const h = size * 0.75;
    return make('path', { d: `M${x},${y - h}L${x + h * 0.95},${y + h * 0.65}L${x - h * 0.95},${y + h * 0.65}Z` }, className);
  }
  const s = size * 0.6;
  return make('rect', { x: x - s, y: y - s, width: 2 * s, height: 2 * s }, className);
}

/** 깃발: 구멍 오른쪽 위의 깃대와 세모 천 */
function flag(r, c) {
  const group = make('g', {}, 'pj-flag');
  const x = c * CELL + CELL - 1.2;
  const y = r * CELL + 0.6;
  group.append(make('line', { x1: x, y1: y, x2: x, y2: y + 5 }, 'pj-flag-pole'));
  group.append(make('path', { d: `M${x},${y}L${x - 3.4},${y + 1.3}L${x},${y + 2.6}Z` }, 'pj-flag-cloth'));
  return group;
}

/** 화살표(처음 구멍 → 갈 구멍) */
function arrow([r1, c1], [r2, c2]) {
  const [x1, y1] = centre(r1, c1);
  const [x2, y2] = centre(r2, c2);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const ex = x2 - ux * 2.2;
  const ey = y2 - uy * 2.2;
  const group = make('g', {}, 'pj-arrow');
  group.append(make('line', { x1: x1 + ux * 1.5, y1: y1 + uy * 1.5, x2: ex - ux * 1.6, y2: ey - uy * 1.6 }, 'pj-arrow-line'));
  group.append(make('path', { d: `M${ex},${ey}L${ex - ux * 2.6 - uy * 1.8},${ey - uy * 2.6 + ux * 1.8}L${ex - ux * 2.6 + uy * 1.8},${ey - uy * 2.6 - ux * 1.8}Z` }, 'pj-arrow-head'));
  return group;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   board     판 { rows, target, pick }
 *   state     말이 꽂힌 구멍의 묶음(없으면 판의 처음 모습)
 *   picked    고른 말의 구멍 번호(없으면 null)
 *   patterns  세 가지 무늬를 입히는가
 *   numbers   구멍마다 줄 번호와 칸 번호를 더한 수를 적는가
 *   marks     점선 동그라미로 짚을 구멍 번호들
 *   arrow     [[줄, 칸], [줄, 칸]] 뛰는 말의 처음 구멍과 갈 구멍
 *   labels    { board, hole(구멍 번호, 말이 있는가, 고른 말인가, 깃발 구멍인가) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onTap     (구멍 번호) → 구멍을 눌렀을 때. 없으면 누를 수 없다
 *   onDrag    (처음 구멍, 놓은 구멍) → 말을 끌어 다른 구멍에 놓았을 때
 *   small     작은 그림으로 그린다
 */
export function drawBoard(root, view) {
  const { board, picked = null, patterns = false, numbers = false, marks = [], small = false } = view;
  const state = view.state ?? startState(board);
  const live = Boolean(view.onTap);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.hole : undefined;
  root.className = `pj-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const { rows, cols, cells } = layout(board);
  const svg = make('svg', { viewBox: `${-PAD} ${-PAD} ${cols * CELL + 2 * PAD} ${rows * CELL + 2 * PAD}`, preserveAspectRatio: 'xMidYMid meet' }, 'pj-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  const target = board.target ? board.target.join(',') : null;
  cells.forEach(([r, c], at) => {
    const [x, y] = centre(r, c);
    const pattern = patternAt(r, c);
    const peg = has(state, at);
    const isFlag = target === `${r},${c}`;
    const group = make('g', { 'data-hole': at }, `pj-cell${patterns ? ` pj-p${pattern}` : ''}`);
    group.append(make('rect', { x: c * CELL + 0.4, y: r * CELL + 0.4, width: CELL - 0.8, height: CELL - 0.8, rx: 1.6 }, 'pj-tile'));
    group.append(make('circle', { cx: x, cy: y, r: HOLE_R }, 'pj-hole'));
    if (peg) group.append(make('circle', { cx: x, cy: y, r: picked === at ? PEG_R + 0.5 : PEG_R }, picked === at ? 'pj-peg picked' : 'pj-peg'));
    if (patterns) group.append(patternMark(pattern, x, y, 1.9, peg ? 'pj-mark on-peg' : 'pj-mark'));
    if (numbers) {
      const text = make('text', { x: c * CELL + 2.2, y: r * CELL + 2.4, 'font-size': 3.2 }, 'pj-number');
      text.textContent = String(r + c);
      group.append(text);
    }
    if (isFlag) {
      group.append(make('rect', { x: c * CELL + 1, y: r * CELL + 1, width: CELL - 2, height: CELL - 2, rx: 1.2 }, 'pj-flag-ring'));
      group.append(flag(r, c));
    }
    if (live) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      if (view.labels?.hole) group.setAttribute('aria-label', view.labels.hole(at, peg, picked === at, isFlag));
    }
    svg.append(group);
  });
  for (const at of marks) {
    const [r, c] = cells[at];
    const [x, y] = centre(r, c);
    svg.append(make('circle', { cx: x, cy: y, r: HOLE_R + 1.1 }, 'pj-ring'));
  }
  if (view.arrow) svg.append(arrow(view.arrow[0], view.arrow[1]));

  if (live) {
    // 누르기와 끌기: 누른 구멍과 뗀 구멍이 같으면 누른 것, 다르면 처음 구멍의 말을 끌어 뗀 구멍에 놓은 것이다
    let down = null;
    const holeAt = (event) => {
      const node = document.elementFromPoint?.(event.clientX, event.clientY)?.closest?.('[data-hole]') ?? event.target.closest?.('[data-hole]');
      return node && svg.contains(node) ? Number(node.dataset.hole) : null;
    };
    svg.addEventListener('pointerdown', (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      down = holeAt(event);
      if (down !== null) svg.setPointerCapture?.(event.pointerId);
    });
    svg.addEventListener('pointerup', (event) => {
      if (down === null) return;
      const from = down;
      down = null;
      const to = holeAt(event);
      if (to === null) return;
      if (to === from) view.onTap(to);
      else view.onDrag?.(from, to);
    });
    svg.addEventListener('pointercancel', () => {
      down = null;
    });
    // 글자판으로도 누를 수 있다.
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const node = event.target.closest?.('[data-hole]');
      if (!node) return;
      event.preventDefault();
      view.onTap(Number(node.dataset.hole));
    });
  }
  root.replaceChildren(svg);
  if (focused !== undefined) svg.querySelector(`[data-hole="${focused}"]`)?.focus?.();
}

/**
 * 직접 만들기의 모눈을 그린다. 모든 칸을 누를 수 있다(구멍이 없는 칸은 옅은 점선 네모).
 * @param {HTMLElement} root
 * @param {object} view { rows(모눈의 줄마다 글자), target([줄, 칸] | null), labels { board, cell(줄, 칸, 글자, 깃발인가) }, onCell(줄, 칸) }
 */
export function drawMakeGrid(root, view) {
  const { rows, target } = view;
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.spot : undefined;
  root.className = 'pj-board live make';
  const R = rows.length;
  const C = rows[0].length;
  const svg = make('svg', { viewBox: `${-PAD} ${-PAD} ${C * CELL + 2 * PAD} ${R * CELL + 2 * PAD}`, preserveAspectRatio: 'xMidYMid meet', role: 'group', 'aria-label': view.labels.board }, 'pj-svg');
  rows.forEach((row, r) => {
    for (let c = 0; c < C; c++) {
      const ch = row[c];
      const [x, y] = centre(r, c);
      const isFlag = target !== null && target[0] === r && target[1] === c;
      const group = make('g', { 'data-spot': `${r}-${c}`, tabindex: 0, role: 'button', 'aria-label': view.labels.cell(r, c, ch, isFlag) }, ch === '.' ? 'pj-cell pj-none' : 'pj-cell');
      group.append(make('rect', { x: c * CELL + 0.4, y: r * CELL + 0.4, width: CELL - 0.8, height: CELL - 0.8, rx: 1.6 }, 'pj-tile'));
      if (ch !== '.') group.append(make('circle', { cx: x, cy: y, r: HOLE_R }, 'pj-hole'));
      if (ch === 'o') group.append(make('circle', { cx: x, cy: y, r: PEG_R }, 'pj-peg'));
      if (isFlag) {
        group.append(make('rect', { x: c * CELL + 1, y: r * CELL + 1, width: CELL - 2, height: CELL - 2, rx: 1.2 }, 'pj-flag-ring'));
        group.append(flag(r, c));
      }
      svg.append(group);
    }
  });
  const press = (node) => {
    const [r, c] = node.dataset.spot.split('-').map(Number);
    view.onCell(r, c);
  };
  svg.addEventListener('click', (event) => {
    const node = event.target.closest?.('[data-spot]');
    if (node) press(node);
  });
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const node = event.target.closest?.('[data-spot]');
    if (!node) return;
    event.preventDefault();
    press(node);
  });
  root.replaceChildren(svg);
  if (focused !== undefined) svg.querySelector(`[data-spot="${focused}"]`)?.focus?.();
}

/**
 * 판 하나를 담은 그림 조각(풀이, "왜 그럴까?", 직접 만들기의 그림, 오른쪽 칸의 보기). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장, tiny는 직접 만들기의 차례 그림(한 줄에 넉 장)이다.
 */
export function boardCard(view, note, { big = false, mid = false, tiny = false } = {}) {
  const card = el('div', big ? 'pj-card big' : mid ? 'pj-card mid' : tiny ? 'pj-card tiny' : 'pj-card');
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
