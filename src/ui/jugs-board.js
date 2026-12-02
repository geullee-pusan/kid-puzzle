// 통 세 개로 물 재기의 판을 그린다: 나란히 선 통(아래에 이름과 크기), 통에 든 물과 그 양, 수도 있는 판은 왼쪽 끝의 수도와 오른쪽 끝의 버리는 곳.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 통에는 눈금이 없다. 통 옆의 흐린 짧은 줄(1리터마다)은 물의 높이를 읽기 쉽게 하는 것일 뿐이고, 든 양은 통 위에 수로 적는다.
// 수도, 통, 버리는 곳마다 세로 띠 전체가 누르는 자리다.
// 판 아래에는 0부터 가장 큰 통까지의 수직선을 둘 수 있다. 점은 나온 양(사실)이고, 만들 양은 굵은 점선 고리다.
// 색만으로 알리지 않는다.
//   붓는 곳은 굵은 금빛 테두리, 부을 수 있는 곳은 금빛 점선 테두리다. 방금 부은 길은 화살표와 옮겨 간 양으로 그린다.
//   만들 양이 든 통은 두 겹 굵은 점선 테두리다. 그림의 붓기도 화살표다.
// 그림 이름은 jg-로 시작한다.

const NS = 'http://www.w3.org/2000/svg';
const COL = 150; // 수도, 통, 버리는 곳 하나의 띠 너비
const U = 22; // 1리터의 높이
const JUG_W = 84; // 통의 너비
const ARROW_BAND = 96; // 맨 위: 화살표와 옮겨 간 양
const COUNT_BAND = 52; // 그다음: 든 양(가장 큰 통 위)
const NAME_BAND = 92; // 바닥 아래: 이름과 크기
const LINE_BAND = 96; // 맨 아래: 수직선
const LINE_PAD = 44; // 수직선 양 끝의 여백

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

/** 띠의 차례: 수도(있으면 맨 왼쪽), 통들, 버리는 곳(있으면 맨 오른쪽) */
export function columnsOf(jugs, tap) {
  return [...(tap ? ['tap'] : []), ...Array.from({ length: jugs }, (_, jug) => jug), ...(tap ? ['drain'] : [])];
}

/** 그림 한 장의 너비와 높이. scale은 가장 큰 통의 크기(판 하나에서는 늘 같아서 판의 크기가 바뀌지 않는다) */
export function sizeOf(jugs, tap, scale, line = true) {
  return [columnsOf(jugs, tap).length * COL, ARROW_BAND + COUNT_BAND + scale * U + NAME_BAND + (line ? LINE_BAND : 0)];
}

/** 띠 너비(누르는 자리의 크기를 테스트가 잰다) */
export const SIZES = { COL, U };

/** 붓는 곳/받는 곳(-1은 수도나 버리는 곳)을 띠 번호로 */
function columnOf(spot, end, jugs, tap) {
  if (spot === -1) return end === 'from' ? 0 : jugs + 1;
  return spot + (tap ? 1 : 0);
}

const centerOf = (column) => column * COL + COL / 2;

/** 한 띠에서 다른 띠로 가는 화살표(맨 위 띠에서 둥글게) */
function arrow(a, b, className = 'jg-arrow') {
  const x1 = centerOf(a);
  const x2 = centerOf(b);
  const base = ARROW_BAND - 6;
  const lift = 24 + 6 * Math.abs(b - a);
  const mid = (x1 + x2) / 2;
  const dir = Math.sign(x2 - x1);
  const ex = x2 - dir * 8;
  const span = Math.hypot(ex - mid, 2 * lift);
  const ux = (ex - mid) / span;
  const uy = (2 * lift) / span;
  const head = 22;
  const wing = 12;
  const d = `M${x1 + dir * 8},${base}Q${mid},${base - 2 * lift} ${ex},${base}M${ex - ux * head - uy * wing},${base - uy * head + ux * wing}L${ex},${base}L${ex - ux * head + uy * wing},${base - uy * head - ux * wing}`;
  return { path: make('path', { d }, className), top: { x: mid, y: base - lift } };
}

/** 수도: 벽에서 나온 관과 꼭지, 떨어지는 물방울 */
function drawTap(group, x, floor) {
  const y = ARROW_BAND + COUNT_BAND;
  group.append(make('path', { d: `M${x - 62},${y}L${x + 14},${y}Q${x + 34},${y} ${x + 34},${y + 20}L${x + 34},${y + 34}L${x + 14},${y + 34}L${x + 14},${y + 22}L${x - 62},${y + 22}Z` }, 'jg-pipe'));
  group.append(make('rect', { x: x - 20, y: y - 22, width: 28, height: 16, rx: 6 }, 'jg-handle'));
  group.append(make('line', { x1: x - 6, y1: y - 6, x2: x - 6, y2: y }, 'jg-handle-stem'));
  group.append(make('path', { d: `M${x + 24},${y + 48}Q${x + 14},${y + 64} ${x + 24},${y + 70}Q${x + 34},${y + 64} ${x + 24},${y + 48}Z` }, 'jg-drop'));
  // 바닥의 받침
  group.append(make('rect', { x: x - 50, y: floor - 10, width: 100, height: 10, rx: 4 }, 'jg-base'));
}

/** 버리는 곳: 바닥의 개수대와 구멍 */
function drawDrain(group, x, floor) {
  group.append(make('path', { d: `M${x - 60},${floor - 60}L${x + 60},${floor - 60}L${x + 46},${floor}L${x - 46},${floor}Z` }, 'jg-sink'));
  group.append(make('ellipse', { cx: x, cy: floor - 14, rx: 18, ry: 7 }, 'jg-hole'));
  for (const dx of [-8, 0, 8]) group.append(make('line', { x1: x + dx, y1: floor - 20, x2: x + dx, y2: floor - 8 }, 'jg-grate'));
}

/** 수직선: 0부터 top까지. dots는 점을 찍을 양, goal은 굵은 점선 고리 */
function drawLine(svg, width, y, { top, dots = [], goal = null }) {
  const x0 = LINE_PAD;
  const x1 = width - LINE_PAD;
  const step = (x1 - x0) / Math.max(1, top);
  const at = (value) => x0 + value * step;
  const group = make('g', {}, 'jg-line');
  group.append(make('line', { x1: x0, y1: y, x2: x1, y2: y }, 'jg-axis'));
  const marked = new Set(dots);
  for (let value = 0; value <= top; value++) {
    group.append(make('line', { x1: at(value), y1: y - 9, x2: at(value), y2: y + 9 }, 'jg-axis-tick'));
    const label = make('text', { x: at(value), y: y + 40, 'text-anchor': 'middle' }, 'jg-axis-num');
    label.textContent = String(value);
    group.append(label);
    if (marked.has(value)) group.append(make('circle', { cx: at(value), cy: y, r: 11 }, 'jg-dot'));
  }
  if (goal !== null && goal <= top) group.append(make('circle', { cx: at(goal), cy: y, r: 19 }, 'jg-goal'));
  svg.append(group);
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   sizes      통마다 크기, water 통마다 든 물, tap 수도와 버리는 곳이 있는가
 *   scale      그림의 높이를 정하는 크기(없으면 가장 큰 통). 판 하나에서는 늘 같다
 *   names      통 이름들(가, 나, 다)과 { tap, drain } 이름
 *   sizeTexts  통마다 크기 글("7리터")
 *   lifted     붓는 곳으로 고른 곳(통 번호, 수도는 -1. 없으면 null)
 *   targets    점선 테두리로 짚을 받을 수 있는 곳들(통 번호, 버리는 곳은 -1)
 *   last       방금 한 붓기 { move: [붓는 곳, 받는 곳], n: 옮겨 간 양 }(없으면 null)
 *   arrows     그림에 그릴 붓기들([붓는 곳, 받는 곳])
 *   ring       두 겹 점선 테두리로 짚을 통들
 *   line       수직선 { top, dots, goal }(없으면 그리지 않는다). lineSpace가 참이면 그리지 않아도 자리는 둔다
 *   labels     { board, jug(이름, 든 양, 크기), tap, drain } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onSpot     (통 번호, 또는 'tap', 'drain') → 눌렀을 때. 없으면 누를 수 없다
 *   counts     false면 든 양을 적지 않는다(빈 판 그림)
 *   small      작은 그림으로 그린다
 */
export function drawJugs(root, view) {
  const { sizes, water, tap = false, names = {}, sizeTexts = [], lifted = null, targets = [], last = null, arrows = [], ring = [], line = null, counts = true, small = false } = view;
  const scale = view.scale ?? Math.max(...sizes);
  const live = Boolean(view.onSpot);
  const withLine = Boolean(line) || view.lineSpace === true;
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  root.className = `jg-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const jugs = sizes.length;
  const [width, height] = sizeOf(jugs, tap, scale, withLine);
  const svg = make('svg', { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMid meet' }, 'jg-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  const floor = ARROW_BAND + COUNT_BAND + scale * U; // 통이 서는 바닥
  const marks = new Set(targets);
  const rings = new Set(ring);
  const columns = columnsOf(jugs, tap);
  columns.forEach((spot, column) => {
    const x = centerOf(column);
    const key = typeof spot === 'number' ? String(spot) : spot;
    const value = typeof spot === 'number' ? spot : -1;
    const group = make('g', { 'data-spot': key, 'data-key': `spot-${key}` }, `jg-spot ${typeof spot === 'number' ? 'jug' : spot}`);
    // 누르는 자리: 띠 하나 전체
    group.append(make('rect', { x: column * COL + 2, y: 0, width: COL - 4, height: floor + NAME_BAND }, 'jg-col'));
    let label = '';
    if (spot === 'tap') {
      drawTap(group, x, floor);
      label = names.tap ?? '';
    } else if (spot === 'drain') {
      drawDrain(group, x, floor);
      label = names.drain ?? '';
    } else {
      const size = sizes[spot];
      const amount = water[spot];
      const top = floor - size * U;
      // 1리터마다 흐린 짧은 줄(통 왼쪽 바깥). 읽기를 돕는 것일 뿐 통의 눈금이 아니다
      for (let litre = 1; litre <= size; litre++) group.append(make('line', { x1: x - JUG_W / 2 - 16, y1: floor - litre * U, x2: x - JUG_W / 2 - 6, y2: floor - litre * U }, 'jg-tick'));
      if (amount > 0) group.append(make('rect', { x: x - JUG_W / 2 + 4, y: floor - amount * U, width: JUG_W - 8, height: amount * U - 4, rx: 6 }, 'jg-water'));
      group.append(make('path', { d: `M${x - JUG_W / 2},${top}L${x - JUG_W / 2},${floor - 12}Q${x - JUG_W / 2},${floor} ${x - JUG_W / 2 + 12},${floor}L${x + JUG_W / 2 - 12},${floor}Q${x + JUG_W / 2},${floor} ${x + JUG_W / 2},${floor - 12}L${x + JUG_W / 2},${top}` }, 'jg-jug'));
      group.append(make('line', { x1: x - JUG_W / 2 - 6, y1: top, x2: x + JUG_W / 2 + 6, y2: top }, 'jg-rim'));
      if (counts) {
        const number = make('text', { x, y: top - 14, 'text-anchor': 'middle' }, 'jg-count');
        number.textContent = String(amount);
        group.append(number);
      }
      label = names.jugs?.[spot] ?? '';
      const sizeText = make('text', { x, y: floor + NAME_BAND - 8, 'text-anchor': 'middle' }, 'jg-size');
      sizeText.textContent = sizeTexts[spot] ?? '';
      group.append(sizeText);
    }
    // 이름(통은 동그라미 안에 가, 나, 다. 수도와 버리는 곳은 이름 글)
    if (typeof spot === 'number') {
      group.append(make('circle', { cx: x, cy: floor + 30, r: 23 }, 'jg-plate'));
      const name = make('text', { x, y: floor + 40, 'text-anchor': 'middle' }, 'jg-name');
      name.textContent = label;
      group.append(name);
    } else {
      const name = make('text', { x, y: floor + 42, 'text-anchor': 'middle' }, 'jg-place');
      name.textContent = label;
      group.append(name);
    }
    if (live) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      if (view.labels) {
        const said = spot === 'tap' ? view.labels.tap : spot === 'drain' ? view.labels.drain : view.labels.jug(names.jugs?.[spot] ?? '', water[spot], sizes[spot]);
        group.setAttribute('aria-label', said);
      }
    }
    svg.append(group);
    const box = { x: column * COL + 4, y: ARROW_BAND - 2, width: COL - 8, height: floor + NAME_BAND - ARROW_BAND, rx: 16 };
    if (lifted === value && (spot === 'tap' || typeof spot === 'number')) svg.append(make('rect', box, 'jg-from'));
    if (marks.has(value) && (spot === 'drain' || typeof spot === 'number')) svg.append(make('rect', box, 'jg-target'));
    if (typeof spot === 'number' && rings.has(spot)) svg.append(make('rect', { ...box, x: box.x + 6, y: box.y + 6, width: box.width - 12, height: box.height - 12 }, 'jg-ring'));
  });
  for (const [from, to] of arrows) svg.append(arrow(columnOf(from, 'from', jugs, tap), columnOf(to, 'to', jugs, tap)).path);
  if (last) {
    const drawn = arrow(columnOf(last.move[0], 'from', jugs, tap), columnOf(last.move[1], 'to', jugs, tap), 'jg-arrow last');
    svg.append(drawn.path);
    svg.append(make('rect', { x: drawn.top.x - 34, y: drawn.top.y - 22, width: 68, height: 44, rx: 22 }, 'jg-moved-plate'));
    const moved = make('text', { x: drawn.top.x, y: drawn.top.y + 11, 'text-anchor': 'middle' }, 'jg-moved');
    moved.textContent = String(last.n);
    svg.append(moved);
  }
  if (line) drawLine(svg, width, floor + NAME_BAND + 30, line);

  if (live) {
    // 통은 번호, 수도와 버리는 곳은 'tap', 'drain'으로 알린다
    const press = (node) => view.onSpot(/^\d+$/.test(node.dataset.spot) ? Number(node.dataset.spot) : node.dataset.spot);
    svg.addEventListener('click', (event) => {
      const node = event.target.closest?.('[data-spot]');
      if (node) press(node);
    });
    // 글자판으로도 누를 수 있다.
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const node = event.target.closest?.('[data-spot]');
      if (!node) return;
      event.preventDefault();
      press(node);
    });
  }
  root.replaceChildren(svg);
  if (focused !== undefined) svg.querySelector(`[data-key="${focused}"]`)?.focus?.();
}

/**
 * 판 하나를 담은 새 조각을 만든다(풀이, "왜 그럴까?", 직접 만들기의 그림). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 한 줄에 석 장, mid는 두 장, big은 한 장이 들어간다.
 */
export function jugCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'jg-card big' : mid ? 'jg-card mid' : 'jg-card');
  const picture = el('div');
  card.append(picture);
  drawJugs(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/** 수직선 하나만 담은 조각(나올 수 있는 양을 보일 때) */
export function lineCard(line, note, { wide = true } = {}) {
  const card = el('div', wide ? 'jg-card line wide' : 'jg-card line');
  const picture = el('div', 'jg-board small');
  const top = Math.max(1, line.top);
  const width = Math.max(420, top * 46 + 2 * LINE_PAD);
  const svg = make('svg', { viewBox: `0 0 ${width} 110`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }, 'jg-svg');
  drawLine(svg, width, 34, line);
  picture.append(svg);
  card.append(picture);
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
