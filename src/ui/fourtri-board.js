// 삼각형 네 개 놓기의 판을 그린다: 네모 판(칸 금과 판의 점), 판 위와 쟁반의 삼각형 넷, 끌고 있는 삼각형과 놓일 자리,
// 빈 곳(정한 모양이 되면 옅은 바탕), 빈 칸 세어 주기의 표시(다 빈 칸은 채운 동그라미, 반만 빈 칸은 반쪽 동그라미, 조금 빈 칸은 빈 동그라미),
// 끝난 판과 종이에 그리는 판들(빈 곳의 칸 수 한 줄), 작은 그림(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록), 종이의 표.
// 색만으로 알리지 않는다: 삼각형은 굵은 테두리로 채우고 빈 곳은 비워 둔다. 놓일 자리와 겹치는 자리는 점선의 모양이 다르고, 칸 표시는 동그라미의 모양이 다르다.
// 글자는 형식(src/formats/fourtri.js)이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다.

import { boxOf, cornersOf } from '../core/fourtri.js';

const NS = 'http://www.w3.org/2000/svg';
/** 한 칸의 길이(그림의 단위) */
export const UNIT = 40;
/** 판과 쟁반 사이, 쟁반 칸 사이, 둘레의 여백(칸) */
const GAP = 0.6;
/** 쟁반의 삼각형은 판 위보다 작게 그린다(들어 올리면 판의 크기가 된다). 판 칸이 가로세로 비슷해서 쟁반을 판 오른쪽에 둔다 */
export const TRAY_SCALE = 0.6;
const SLOT_GAP = 0.25;
const EDGE = 0.3;
/** 삼각형을 잡는 자리의 테두리 두께(그림의 단위). 테두리 밖으로 반만큼(0.35칸) 더 넓게 잡힌다 */
export const HIT = 28;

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

const points = (corners, [ox, oy] = [0, 0]) => corners.map(([x, y]) => `${(ox + x) * UNIT},${(oy + y) * UNIT}`).join(' ');

/**
 * 판과 쟁반의 자리(칸 단위). 판은 왼쪽, 쟁반(두 줄 두 칸, 작게 그린다)은 오른쪽이다.
 * 쟁반 칸 하나는 삼각형을 어떻게 돌려도 들어가는 크기(긴 변 × 긴 변)다.
 */
export function layoutOf(board) {
  const n = board.a + board.b;
  const m = Math.max(board.a, board.b);
  const s = TRAY_SCALE;
  const tray = s * (2 * m + SLOT_GAP);
  const width = n + GAP + tray;
  const height = Math.max(n, tray);
  const frame = [0, (height - n) / 2];
  const top = (height - tray) / 2;
  const slots = [0, 1, 2, 3].map((slot) => [n + GAP + (slot % 2) * s * (m + SLOT_GAP), top + Math.floor(slot / 2) * s * (m + SLOT_GAP)]);
  return { n, m, width, height, frame, slots, scale: s };
}

/** 쟁반에 있는 삼각형을 작게 그린 네모의 왼쪽 위(칸 단위, 그림 전체에서 잰 것): 쟁반 칸의 가운데에 둔다 */
export function trayAt(board, layout, slot, turn) {
  const { w, h } = boxOf(board, turn);
  const [sx, sy] = layout.slots[slot];
  return [sx + (layout.scale * (layout.m - w)) / 2, sy + (layout.scale * (layout.m - h)) / 2];
}

/** 쟁반에 있는 삼각형의 세 꼭짓점(칸 단위, 그림 전체에서 잰 것. 작게 그린다) */
function trayCorners(board, layout, slot, turn) {
  const [x, y] = trayAt(board, layout, slot, turn);
  return cornersOf(board, turn).map(([cx, cy]) => [x + layout.scale * cx, y + layout.scale * cy]);
}

/** 판 하나의 바탕: 칸, 빈 곳 바탕, 칸 금, 판의 점, 테두리 */
function frameNodes(n, [ox, oy], { shade = false, dots = true } = {}) {
  const nodes = [];
  nodes.push(svgOf('rect', { x: ox * UNIT, y: oy * UNIT, width: n * UNIT, height: n * UNIT }, shade ? 'ft-field shade' : 'ft-field'));
  for (let k = 1; k < n; k++) {
    nodes.push(svgOf('line', { x1: (ox + k) * UNIT, y1: oy * UNIT, x2: (ox + k) * UNIT, y2: (oy + n) * UNIT }, 'ft-grid'));
    nodes.push(svgOf('line', { x1: ox * UNIT, y1: (oy + k) * UNIT, x2: (ox + n) * UNIT, y2: (oy + k) * UNIT }, 'ft-grid'));
  }
  if (dots) for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) nodes.push(svgOf('circle', { cx: (ox + x) * UNIT, cy: (oy + y) * UNIT, r: 3.5 }, 'ft-dot'));
  nodes.push(svgOf('rect', { x: ox * UNIT, y: oy * UNIT, width: n * UNIT, height: n * UNIT }, 'ft-frame'));
  return nodes;
}

/** 삼각형 하나 */
function triangleNode(corners, origin, { slot = null, state = 'placed', label = '', live = false } = {}) {
  const attrs = { points: points(corners, origin) };
  const node = svgOf('polygon', attrs, `ft-tri ${state}`);
  if (slot !== null) node.dataset.slot = String(slot);
  if (live) {
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', label);
  }
  return node;
}

/** 빈 칸 세어 주기의 표시 하나: 다 빈 칸은 채운 동그라미, 반만 빈 칸은 반쪽 동그라미, 조금 빈 칸은 빈 동그라미 */
function markNode(cell, [ox, oy]) {
  const cx = (ox + cell.x + 0.5) * UNIT;
  const cy = (oy + cell.y + 0.5) * UNIT;
  const r = 7;
  if (cell.kind === 'whole') return svgOf('circle', { cx, cy, r }, 'ft-mark whole');
  if (cell.kind === 'part') return svgOf('circle', { cx, cy, r }, 'ft-mark part');
  const group = svgOf('g', {}, 'ft-mark-half');
  group.append(svgOf('circle', { cx, cy, r }, 'ft-mark ring'), svgOf('path', { d: `M${cx},${cy - r} A${r},${r} 0 0 0 ${cx},${cy + r} Z` }, 'ft-mark half'));
  return group;
}

/**
 * 판 화면의 판: 왼쪽에 네모 판, 오른쪽에 쟁반. 끌고 있는 삼각형은 손가락을 따라 그리고, 놓일 자리를 점선으로 보인다.
 * @param {HTMLElement} root
 * @param {object} view board, pieces [{turn, at}], labels(삼각형마다), shade(빈 곳에 바탕), marks(빈 칸 표시, 없으면 null),
 *   drag({slot, at: [x, y] 그림 전체에서 잰 네모 왼쪽 위}|null), ghost({corners, ok}|null), live(끌 수 있는가), label
 */
export function drawPlay(root, view) {
  const { board, pieces } = view;
  const layout = layoutOf(board);
  root.className = `ft-board${view.live ? ' live' : ''}`;
  root.style.setProperty('--w', String(layout.width + 2 * EDGE));
  root.style.setProperty('--h', String(layout.height + 2 * EDGE));
  let svg = root.querySelector('svg.ft-svg');
  if (!svg) {
    svg = svgOf('svg', {}, 'ft-svg');
    root.replaceChildren(svg);
  }
  svg.setAttribute('viewBox', `${-EDGE * UNIT} ${-EDGE * UNIT} ${(layout.width + 2 * EDGE) * UNIT} ${(layout.height + 2 * EDGE) * UNIT}`);
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', view.label);
  const nodes = [];
  // 쟁반
  const slotSize = layout.scale * layout.m * UNIT;
  for (const [sx, sy] of layout.slots) nodes.push(svgOf('rect', { x: sx * UNIT, y: sy * UNIT, width: slotSize, height: slotSize, rx: 8 }, 'ft-slot'));
  nodes.push(...frameNodes(layout.n, layout.frame, { shade: view.shade }));
  // 놓인 삼각형과 쟁반의 삼각형(끌고 있는 것은 맨 위에 따로 그린다).
  // 먼저 테두리 밖으로 조금 더 넓게 잡히는 보이지 않는 자리를 깔아, 짧은 변이 1칸인 가는 삼각형도 손가락으로 잡기 쉽게 한다
  const lifted = view.drag ? view.drag.slot : null;
  pieces.forEach((piece, slot) => {
    if (slot === lifted) return;
    const corners = piece.at ? cornersOf(board, piece.turn, piece.at) : trayCorners(board, layout, slot, piece.turn);
    const node = svgOf('polygon', { points: points(corners, piece.at ? layout.frame : [0, 0]), 'stroke-width': HIT }, 'ft-hit');
    node.dataset.slot = String(slot);
    nodes.push(node);
  });
  pieces.forEach((piece, slot) => {
    if (slot === lifted) return;
    if (piece.at) nodes.push(triangleNode(cornersOf(board, piece.turn, piece.at), layout.frame, { slot, state: 'placed', label: view.labels[slot], live: true }));
    else nodes.push(triangleNode(trayCorners(board, layout, slot, piece.turn), [0, 0], { slot, state: 'tray', label: view.labels[slot], live: true }));
  });
  if (view.marks) for (const cell of view.marks) if (cell.kind !== 'none') nodes.push(markNode(cell, layout.frame));
  if (view.ghost) nodes.push(svgOf('polygon', { points: points(view.ghost.corners, layout.frame) }, `ft-ghost${view.ghost.ok ? '' : ' bad'}`));
  if (view.drag) nodes.push(triangleNode(cornersOf(board, pieces[lifted].turn), view.drag.at, { slot: lifted, state: 'lifted', label: view.labels[lifted], live: true }));
  svg.replaceChildren(...nodes);
  return layout;
}

/** 화면의 점을 그림의 칸 단위로(그림 전체에서 잰 것) */
export function unitsAt(root, clientX, clientY) {
  const svg = root.querySelector('svg.ft-svg');
  const matrix = svg?.getScreenCTM();
  if (!matrix) return null;
  const point = svg.createSVGPoint();
  point.x = clientX;
  point.y = clientY;
  const at = point.matrixTransform(matrix.inverse());
  return [at.x / UNIT, at.y / UNIT];
}

/**
 * 판 하나의 그림(끝난 판, 풀이, "왜 그럴까?", 직접 만들기): 판, 놓은 삼각형, 빈 곳 바탕, 짝을 이룬 직사각형의 점선.
 * @param {object} view board, pieces, shade, pairs([[x, y, w, h]] 점선으로 두를 직사각형), label
 */
export function frameSvg(view) {
  const n = view.board.a + view.board.b;
  const svg = svgOf('svg', { viewBox: `${-EDGE * UNIT} ${-EDGE * UNIT} ${(n + 2 * EDGE) * UNIT} ${(n + 2 * EDGE) * UNIT}`, role: 'img', 'aria-label': view.label ?? '' }, 'ft-frame-svg');
  svg.append(...frameNodes(n, [0, 0], { shade: view.shade !== false, dots: false }));
  for (const piece of view.pieces) if (piece.at) svg.append(triangleNode(cornersOf(view.board, piece.turn, piece.at), [0, 0]));
  for (const [x, y, w, h] of view.pairs ?? []) svg.append(svgOf('rect', { x: x * UNIT, y: y * UNIT, width: w * UNIT, height: h * UNIT }, 'ft-pair'));
  return svg;
}

/** 반듯한 정사각형 하나(칸 금과 빈 곳 바탕) */
export function squareSvg(side, label) {
  const svg = svgOf('svg', { viewBox: `${-EDGE * UNIT} ${-EDGE * UNIT} ${(side + 2 * EDGE) * UNIT} ${(side + 2 * EDGE) * UNIT}`, role: 'img', 'aria-label': label }, 'ft-frame-svg');
  svg.append(...frameNodes(side, [0, 0], { shade: true, dots: false }));
  return svg;
}

/** 삼각형 둘씩 맞붙인 직사각형 둘(판 밖에 늘어놓은 것) */
export function pairsSvg(board, label) {
  const { a, b } = board;
  const width = 2 * a + 1;
  const svg = svgOf('svg', { viewBox: `${-EDGE * UNIT} ${-EDGE * UNIT} ${(width + 2 * EDGE) * UNIT} ${(b + 2 * EDGE) * UNIT}`, role: 'img', 'aria-label': label }, 'ft-frame-svg');
  for (const ox of [0, a + 1]) {
    svg.append(svgOf('rect', { x: ox * UNIT, y: 0, width: a * UNIT, height: b * UNIT }, 'ft-field'));
    for (let k = 1; k < a; k++) svg.append(svgOf('line', { x1: (ox + k) * UNIT, y1: 0, x2: (ox + k) * UNIT, y2: b * UNIT }, 'ft-grid'));
    for (let k = 1; k < b; k++) svg.append(svgOf('line', { x1: ox * UNIT, y1: k * UNIT, x2: (ox + a) * UNIT, y2: k * UNIT }, 'ft-grid'));
    svg.append(triangleNode(cornersOf(board, 0), [ox, 0]), triangleNode(cornersOf(board, 2), [ox, 0]));
    svg.append(svgOf('rect', { x: ox * UNIT, y: 0, width: a * UNIT, height: b * UNIT }, 'ft-pair'));
  }
  return svg;
}

/** 그림 카드: 그림 하나와 그 아래 한 줄 */
export function card(node, note = '', { big = false } = {}) {
  const box = el('div', big ? 'ft-card big' : 'ft-card');
  box.append(node);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}

/** 표("왜 그럴까?"의 끝 장) */
export function tableCard(heads, rows, note) {
  const table = el('table', 'ft-table');
  const head = el('tr');
  for (const text of heads) head.append(el('th', '', text));
  table.append(head);
  for (const row of rows) {
    const line = el('tr');
    for (const text of row) line.append(el('td', '', text));
    table.append(line);
  }
  return card(table, note, { big: true });
}

/** 판 그림 여럿을 한 줄로(끝난 판, 직접 만들기) */
export function drawFrames(root, items) {
  root.className = 'ft-board frames';
  root.style.removeProperty('--w');
  root.style.removeProperty('--h');
  root.replaceChildren(...items.map((item) => card(frameSvg(item), item.note)));
}

/**
 * 작은 그림(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록). 글은 없다.
 * 판 위에 놓인 삼각형은 판에, 나머지는 판 아래 한 줄에 그린다.
 * @param {object} view board(a, b), pieces(없으면 모두 쟁반), blank(빈 판)
 */
export function drawMini(root, view) {
  root.className = 'ft-board small';
  root.style.removeProperty('--w');
  root.style.removeProperty('--h');
  const { board } = view;
  const n = board.a + board.b;
  const m = Math.max(board.a, board.b);
  const pieces = view.pieces ?? [0, 1, 2, 3].map(() => ({ turn: 0, at: null }));
  const loose = view.blank ? [] : pieces.filter((piece) => !piece.at);
  const rowW = loose.length > 0 ? loose.length * m + (loose.length - 1) * SLOT_GAP : 0;
  const width = Math.max(n, rowW);
  const height = loose.length > 0 ? n + GAP + m : n;
  const svg = svgOf('svg', { viewBox: `${-EDGE * UNIT} ${-EDGE * UNIT} ${(width + 2 * EDGE) * UNIT} ${(height + 2 * EDGE) * UNIT}`, 'aria-hidden': 'true' }, 'ft-mini');
  const origin = [(width - n) / 2, 0];
  svg.append(...frameNodes(n, origin, { shade: false, dots: false }));
  if (!view.blank) for (const piece of pieces) if (piece.at) svg.append(triangleNode(cornersOf(board, piece.turn, piece.at), origin));
  loose.forEach((piece, index) => {
    const { w, h } = boxOf(board, piece.turn);
    svg.append(triangleNode(cornersOf(board, piece.turn), [(width - rowW) / 2 + index * (m + SLOT_GAP) + (m - w) / 2, n + GAP + (m - h) / 2], { state: 'tray' }));
  });
  root.replaceChildren(svg);
}
