// 공평한 규칙 만들기의 판을 그린다: 나올 수 있는 칸(주사위 하나는 한 줄, 동전 셋은 늘어놓은 칸, 동전 둘·동전과 주사위·주사위 두 번은 표, 돌림판은 부채꼴),
// 칸마다 정한 색, "한 칸씩 돌아가며 놓기"의 그림, 컴퓨터가 뽑은 수의 막대. 누를 수 있는 판과 보기만 하는 그림(처음 화면, 공책, 판 고르기, 풀이, "왜 그럴까?")을 같은 모양으로 그린다.
// 색만으로 알리지 않는다. 색마다 표시가 다르다: 빨강 동그라미, 파랑 세모, 노랑 네모, 초록 마름모, 보라 십자, 주황 반달.
// 다시 하는 칸은 회색 빗금에 고리 화살표다. 돌아가며 놓고 남은 칸과 짚는 칸은 굵은 점선 테두리다.
// 주사위 눈과 동전은 공정한 게임일까의 그림(src/ui/fair-board.js)을 그대로 쓴다. 표에서 첫째는 노란 바탕, 둘째는 하늘색 바탕이다.
// 칸은 누르거나 손가락으로 그어서 고른다(pointer 이벤트). 글자판으로는 칸마다 Enter와 빈칸 글쇠로 누른다.
// 글자(색의 이름, 읽어 주는 이름)는 형식(src/formats/fairrule.js)이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다.
import { AGAIN, NONE, DEVICES, cellCount, isSpin, outcomesOf, spinCount, valueOf } from '../core/fairrule.js';
import { coinFace, dieFace } from './fair-board.js';

const NS = 'http://www.w3.org/2000/svg';

function svgOf(tag, attrs = {}, className = '') {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (className) node.setAttribute('class', className);
  return node;
}

function el(tag, className = '', text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}

/** 칸의 크기(누르는 자리, 테스트가 잰다): 표마다 칸의 가로와 세로, 머리 칸, 돌림판의 지름(픽셀) */
export const SIZES = {
  row: { w: 64, h: 72 },
  list: { w: 92, h: 64 },
  coin2: { w: 76, h: 64, head: 44 },
  coindie: { w: 50, h: 50, head: 44 },
  dice: { w: 44, h: 44, head: 30 },
  gap: 3,
  spin: 280,
  // 돌림판의 부채꼴에서 표시를 놓는 반지름(그림 단위, 지름 200)
  spinMark: 60,
};

/** 표시 하나(그림 단위 20): 색마다 다른 모양, 다시 하는 칸은 고리 화살표 */
function markShapes(owner) {
  if (owner === AGAIN) return [svgOf('path', { d: 'M15.6 7.2A6.6 6.6 0 1 0 16.6 12', fill: 'none' }, 'fa-again-line'), svgOf('polygon', { points: '12.2,6.4 18.6,3.6 17.8,10.4' }, 'fa-again-head')];
  switch (owner) {
    case 0:
      return [svgOf('circle', { cx: 10, cy: 10, r: 7.2 })];
    case 1:
      return [svgOf('polygon', { points: '10,2.2 18.2,17 1.8,17' })];
    case 2:
      return [svgOf('rect', { x: 3, y: 3, width: 14, height: 14 })];
    case 3:
      return [svgOf('polygon', { points: '10,1.4 18.6,10 10,18.6 1.4,10' })];
    case 4:
      return [svgOf('path', { d: 'M7.4 2.2h5.2v5.2h5.2v5.2h-5.2v5.2h-5.2v-5.2h-5.2v-5.2h5.2z' })];
    case 5:
      return [svgOf('path', { d: 'M1.8 14A8.2 8.2 0 0 1 18.2 14Z' })];
    default:
      return [];
  }
}

const ownerClass = (owner) => (owner === AGAIN ? 'fa-again' : owner === NONE ? 'fa-none' : `fa-o${owner}`);

/** 색이나 다시 하는 칸의 표시(작은 그림) */
export function markSvg(owner, className = '') {
  const svg = svgOf('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, `fa-mark ${ownerClass(owner)}${className ? ` ${className}` : ''}`);
  svg.append(...markShapes(owner));
  return svg;
}

/** 표의 생김새: row(주사위 하나), list(동전 셋), grid(동전 둘, 동전과 주사위, 주사위 두 번), spin(돌림판) */
export function layoutOf(device) {
  if (isSpin(device)) return 'spin';
  if (device === 'die') return 'row';
  if (device === 'coin3') return 'list';
  return 'grid';
}

/** 칸 안의 그림: 주사위 하나는 눈, 동전 셋은 세 면, 값으로 나눠 주는 판은 값 */
function cellInside(view, cell, faces) {
  const { board } = view;
  const parts = [];
  if (board.device === 'die') parts.push(dieFace(faces[0]));
  else if (board.device === 'coin3') {
    const box = el('span', 'fa-coins');
    faces.forEach((face) => box.append(coinFace(face, view.faceText[face])));
    parts.push(box);
  }
  if (board.sums) parts.push(el('span', 'fa-value', String(valueOf(board.device, faces))));
  return parts;
}

function cellButton(view, cell, faces) {
  const owner = view.owners[cell];
  const pinned = view.pins?.includes(cell);
  const node = el(view.live ? 'button' : 'span', `fa-cell ${ownerClass(owner)}${pinned ? ' fa-pin' : ''}`);
  if (view.live) node.type = 'button';
  else node.setAttribute('role', 'img');
  node.dataset.cell = String(cell);
  if (view.labels?.cell) node.setAttribute('aria-label', view.labels.cell(cell, owner));
  node.append(...cellInside(view, cell, faces));
  if (owner !== NONE) node.append(markSvg(owner));
  return node;
}

/** 표의 머리 칸: 주사위 눈이나 동전 면. 첫째는 노란 바탕(left), 둘째는 하늘색 바탕(right) */
function headOf(part, face, side, faceText) {
  const head = el('span', `fa-head ${side}`);
  head.append(part.kind === 'die' ? dieFace(face, side) : coinFace(face, faceText[face], side));
  return head;
}

/** 칸들의 표 */
function tableNode(view) {
  const { board } = view;
  const layout = layoutOf(board.device);
  const outcomes = outcomesOf(board.device);
  if (layout === 'spin') return spinNode(view);
  const box = el('div', `fa-table ${layout} ${board.device}`);
  if (layout === 'grid') {
    const [rowPart, colPart] = DEVICES[board.device];
    box.style.setProperty('--cols', String(colPart.sides.length));
    box.append(el('span', 'fa-corner'));
    for (const face of colPart.sides) box.append(headOf(colPart, face, 'right', view.faceText));
    rowPart.sides.forEach((rowFace, row) => {
      box.append(headOf(rowPart, rowFace, 'left', view.faceText));
      colPart.sides.forEach((_, col) => {
        const cell = row * colPart.sides.length + col;
        box.append(cellButton(view, cell, outcomes[cell]));
      });
    });
  } else outcomes.forEach((faces, cell) => box.append(cellButton(view, cell, faces)));
  return box;
}

/** 돌림판: 같은 크기의 부채꼴 n개(1부터 시계 방향). 부채꼴마다 수와 정한 색의 표시 */
function spinNode(view) {
  const n = spinCount(view.board.device);
  const svg = svgOf('svg', { viewBox: '0 0 200 200' }, 'fa-spin');
  svg.setAttribute('role', 'group');
  const at = (angle, r) => [100 + r * Math.cos(angle), 100 + r * Math.sin(angle)];
  for (let cell = 0; cell < n; cell++) {
    const from = -Math.PI / 2 + (2 * Math.PI * cell) / n;
    const to = from + (2 * Math.PI) / n;
    const [x0, y0] = at(from, 96);
    const [x1, y1] = at(to, 96);
    const owner = view.owners[cell];
    const group = svgOf('g', { 'data-cell': cell }, `fa-wedge ${ownerClass(owner)}${view.pins?.includes(cell) ? ' fa-pin' : ''}`);
    if (view.live) {
      group.setAttribute('role', 'button');
      group.setAttribute('tabindex', '0');
    }
    if (view.labels?.cell) group.setAttribute('aria-label', view.labels.cell(cell, owner));
    group.append(svgOf('path', { d: `M100,100L${x0.toFixed(2)},${y0.toFixed(2)}A96,96 0 0,1 ${x1.toFixed(2)},${y1.toFixed(2)}Z` }, 'fa-wedge-body'));
    const mid = (from + to) / 2;
    const [tx, ty] = at(mid, 82);
    const label = svgOf('text', { x: tx.toFixed(2), y: ty.toFixed(2) }, 'fa-wedge-no');
    label.textContent = String(cell + 1);
    group.append(label);
    if (owner !== NONE) {
      const [mx, my] = at(mid, SIZES.spinMark);
      const mark = svgOf('g', { transform: `translate(${(mx - 9).toFixed(2)},${(my - 9).toFixed(2)}) scale(0.9)` }, `fa-mark ${ownerClass(owner)}`);
      mark.append(...markShapes(owner));
      group.append(mark);
    }
    svg.append(group);
  }
  svg.append(svgOf('circle', { cx: 100, cy: 100, r: 5 }, 'fa-spin-hub'));
  return svg;
}

/**
 * 한 칸씩 돌아가며 놓기: total칸을 parts줄에 하나씩 차례로 놓은 그림. 한 바퀴를 채우지 못한 칸은 점선 테두리다.
 * @param {{total: number, parts: number, rounds: number, left: number}} deal
 */
export function dealNode(deal, label = '') {
  const box = el('div', 'fa-deal');
  box.style.setProperty('--cols', String(deal.parts));
  box.setAttribute('role', 'img');
  if (label) box.setAttribute('aria-label', label);
  for (let at = 0; at < deal.total; at++) box.append(el('span', `fa-token${at >= deal.rounds * deal.parts ? ' left' : ''}`));
  return box;
}

/** 컴퓨터가 뽑은 수의 막대: 색마다 한 줄(표시, 막대, 수), 다시 한 수가 있으면 그 줄도 */
export function barsNode(bars, label = '') {
  const box = el('div', 'fa-bars');
  box.setAttribute('role', 'img');
  if (label) box.setAttribute('aria-label', `${label}: ${bars.counts.join(', ')}${bars.again > 0 ? `, ${bars.again}` : ''}`);
  const most = Math.max(...bars.counts, 1);
  const big = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  bars.counts.forEach((value, owner) => {
    const line = el('div', 'fa-bar-line');
    const track = el('span', 'fa-bar');
    const fill = el('span', `fa-bar-fill ${ownerClass(owner)}`);
    fill.style.width = `${(100 * value) / most}%`;
    track.append(fill);
    line.append(markSvg(owner), track, el('strong', 'fa-bar-n', big(value)));
    box.append(line);
  });
  if (bars.again > 0) {
    const line = el('div', 'fa-bar-line again');
    line.append(markSvg(AGAIN), el('span', 'fa-bar-gap'), el('strong', 'fa-bar-n', big(bars.again)));
    box.append(line);
  }
  return box;
}

/** 누르거나 그은 칸을 형식에 알린다. 판 자리마다 한 번만 잇고, 알릴 곳은 그릴 때마다 바꾼다 */
const wired = new WeakMap();
function wire(root) {
  if (wired.has(root)) return wired.get(root);
  const state = { onStroke: null, pointer: null };
  wired.set(root, state);
  const cellAt = (x, y) => {
    const hit = document.elementFromPoint(x, y)?.closest?.('[data-cell]');
    return hit && root.contains(hit) ? Number(hit.dataset.cell) : null;
  };
  root.addEventListener('pointerdown', (event) => {
    if (!state.onStroke || event.button > 0) return;
    const hit = event.target.closest?.('[data-cell]');
    if (!hit || !root.contains(hit)) return;
    event.preventDefault();
    state.pointer = event.pointerId;
    try {
      root.setPointerCapture(event.pointerId);
    } catch {
      // 붙잡지 못해도 그은 칸은 pointermove로 받는다
    }
    state.onStroke('start', Number(hit.dataset.cell));
  });
  root.addEventListener('pointermove', (event) => {
    if (state.pointer !== event.pointerId || !state.onStroke) return;
    const cell = cellAt(event.clientX, event.clientY);
    if (cell !== null) state.onStroke('add', cell);
  });
  const end = (event) => {
    if (state.pointer !== event.pointerId) return;
    state.pointer = null;
    state.onStroke?.('end');
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  // 글자판: 단추(칸)는 Enter와 빈칸 글쇠가 click(detail 0)을 낸다. 돌림판의 부채꼴은 keydown으로 받는다
  root.addEventListener('click', (event) => {
    if (event.detail !== 0 || !state.onStroke) return;
    const hit = event.target.closest?.('[data-cell]');
    if (!hit || !root.contains(hit)) return;
    state.onStroke('start', Number(hit.dataset.cell));
    state.onStroke('end');
  });
  root.addEventListener('keydown', (event) => {
    if (!state.onStroke || (event.key !== 'Enter' && event.key !== ' ')) return;
    const hit = event.target.closest?.('[data-cell]');
    if (!hit || hit.tagName === 'BUTTON' || !root.contains(hit)) return;
    event.preventDefault();
    state.onStroke('start', Number(hit.dataset.cell));
    state.onStroke('end');
  });
  return state;
}

/**
 * 판(누를 수 있는 판, 직접 만들기의 판, 보기만 하는 그림).
 * @param {object} view
 *   board, owners(칸마다의 주인), faceText(동전 면의 글자), labels { board, cell(칸, 주인) }
 *   live: { onStroke(kind, cell) }(누를 수 있는 판) | null, pins(짚는 칸들), deal(돌아가며 놓기) | null, dealLabel, bars(뽑은 수) | null, barsLabel, small(작은 그림)
 */
export function drawBoard(root, view) {
  const state = wire(root);
  state.onStroke = view.live?.onStroke ?? null;
  const layout = layoutOf(view.board.device);
  root.className = `fa-board ${layout}${view.small ? ' small' : ''}${view.live ? ' live' : ''}${view.deal || view.bars ? ' extra' : ''}`;
  if (view.labels?.board) root.setAttribute('aria-label', view.labels.board);
  const parts = [tableNode(view)];
  if (view.deal || view.bars) {
    const side = el('div', 'fa-extra');
    if (view.deal) side.append(dealNode(view.deal, view.dealLabel ?? ''));
    if (view.bars) side.append(barsNode(view.bars, view.barsLabel ?? ''));
    parts.push(side);
  }
  // 글자판으로 누른 칸은 다시 그린 뒤에도 그 칸에 머문다
  const focused = root.contains(document.activeElement) ? document.activeElement.closest?.('[data-cell]')?.dataset.cell : undefined;
  root.replaceChildren(...parts);
  if (focused !== undefined && view.live) root.querySelector(`[data-cell="${focused}"]`)?.focus();
}

/**
 * 작은 그림(처음 화면, 공책, 하던 판, 판 고르기, 만들기 목록): 칸들을 작은 네모(돌림판은 부채꼴)로, 그 아래에 색의 표시.
 * 빨강이 2배나 3배를 받으면 빨강의 표시가 그만큼 여러 번 나온다. 다시 하는 칸을 쓰는 판은 회색 표시가 끝에 붙는다.
 * @param {object} view board, owners(없으면 모두 정하지 않음)
 */
export function drawMini(root, view) {
  const { board } = view;
  const owners = view.owners ?? new Array(cellCount(board.device)).fill(NONE);
  root.className = 'fa-board small mini';
  const svg = svgOf('svg', { viewBox: '0 0 200 130', 'aria-hidden': 'true' }, 'fa-mini');
  const layout = layoutOf(board.device);
  if (layout === 'spin') {
    const n = spinCount(board.device);
    for (let cell = 0; cell < n; cell++) {
      const from = -Math.PI / 2 + (2 * Math.PI * cell) / n;
      const to = from + (2 * Math.PI) / n;
      const p = (angle) => `${(100 + 46 * Math.cos(angle)).toFixed(2)},${(50 + 46 * Math.sin(angle)).toFixed(2)}`;
      svg.append(svgOf('path', { d: `M100,50L${p(from)}A46,46 0 0,1 ${p(to)}Z` }, `fa-mini-cell ${ownerClass(owners[cell])}`));
    }
  } else {
    const [rows, cols] = layout === 'row' ? [1, 6] : layout === 'list' ? [2, 4] : DEVICES[board.device].map((part) => part.sides.length);
    const size = Math.min(26, 96 / rows, 180 / cols);
    const left = 100 - (cols * size) / 2;
    const top = 50 - (rows * size) / 2;
    for (let cell = 0; cell < rows * cols; cell++) {
      const x = left + (cell % cols) * size;
      const y = top + Math.floor(cell / cols) * size;
      svg.append(svgOf('rect', { x: (x + 1).toFixed(2), y: (y + 1).toFixed(2), width: (size - 2).toFixed(2), height: (size - 2).toFixed(2), rx: 2 }, `fa-mini-cell ${ownerClass(owners[cell])}`));
    }
  }
  const marks = [...new Array(board.shares[0]).fill(0), ...board.shares.slice(1).map((_, index) => index + 1), ...(board.reroll ? [AGAIN] : [])];
  const step = Math.min(24, 190 / marks.length);
  const start = 100 - (marks.length * step) / 2;
  marks.forEach((owner, index) => {
    const g = svgOf('g', { transform: `translate(${(start + index * step + (step - 18) / 2).toFixed(2)},104) scale(0.9)` }, `fa-mark ${ownerClass(owner)}`);
    g.append(...markShapes(owner));
    svg.append(g);
  });
  root.replaceChildren(svg);
}

/** 그림 카드: 그림 하나와 그 아래 한 줄(풀이, "왜 그럴까?") */
export function card(node, note = '', { big = false } = {}) {
  const box = el('div', big ? 'fa-card big' : 'fa-card');
  box.append(node);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}

/** 보기만 하는 판 하나를 카드 안에 그린다 */
export function boardCard(view, note = '', size = {}) {
  const root = el('div');
  drawBoard(root, { ...view, live: null, small: true });
  return card(root, note, size);
}
