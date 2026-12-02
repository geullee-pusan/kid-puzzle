// 두 조각으로 가르기의 판을 그린다: 모눈 칸(노란 칸과 점무늬 파란 칸), 칸에 든 그림, 노란 칸과 파란 칸 사이의 가르는 선(굵은 선),
// "가장자리 따라 읽기"의 고리(가장자리 칸을 잇는 긴 점선)와 읽기 시작하는 칸의 화살표, 한 줄로 펼친 가장자리 칸.
// "왜 그럴까?"에서는 가르는 선이 가장자리에 닿는 곳(동그라미)과 펼친 가장자리에서 짚은 곳(굵은 세로 막대)도 그린다.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 받지 않는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다. 파란 칸에는 점무늬를 찍고, 그림은 모양이 저마다 다르다(사과, 물고기, 조개, 버섯, 나뭇잎, 불가사리).
// 누르는 것은 pointer 이벤트로 받는다. 칸을 누르거나 문지르면 그 칸들을 알려 준다(onPaint). 직접 만들기에서는 누른 칸 하나를 알려 준다(onTap).
const NS = 'http://www.w3.org/2000/svg';
const UNIT = 10; // 칸 하나의 크기
const PAD = 2; // 판 둘레의 여백(가장자리에 닿는 곳의 동그라미가 들어가게)
const GAP = 1.6; // 펼친 가장자리의 칸 사이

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

/** 그림의 크기(테스트가 잰다) */
export const SIZES = { UNIT, PAD };

/** 그림 하나: 칸의 가운데 (cx, cy)에 크기 s(1이면 칸 하나에 맞는 크기) */
export function iconNode(kind, cx, cy, s = 1) {
  const group = make('g', { transform: `translate(${cx} ${cy}) scale(${s})` }, `tp-pic k${kind}`);
  if (kind === 0) {
    // 사과: 둥근 열매, 꼭지, 잎
    group.append(make('circle', { cx: 0, cy: 0.5, r: 2.9 }, 'tp-apple'));
    group.append(make('path', { d: 'M0,-2.2 Q0.2,-3.2 0.8,-3.7' }, 'tp-stem'));
    group.append(make('ellipse', { cx: 1.5, cy: -3, rx: 1.1, ry: 0.55, transform: 'rotate(-25 1.5 -3)' }, 'tp-sprout'));
  } else if (kind === 1) {
    // 물고기: 몸통, 꼬리, 눈
    group.append(make('path', { d: 'M1.6,0 L3.6,-1.7 L3.6,1.7 Z' }, 'tp-fish'));
    group.append(make('ellipse', { cx: -0.6, cy: 0, rx: 2.7, ry: 1.8 }, 'tp-fish'));
    group.append(make('circle', { cx: -1.9, cy: -0.4, r: 0.38 }, 'tp-eye'));
  } else if (kind === 2) {
    // 조개: 부채꼴 껍데기와 골
    group.append(make('path', { d: 'M-3,0.9 A3.1,3.1 0 0 1 3,0.9 L0.9,2.6 L-0.9,2.6 Z' }, 'tp-shell'));
    for (const [x, y] of [[-2.2, -0.6], [-0.9, -1.8], [0.9, -1.8], [2.2, -0.6]]) group.append(make('line', { x1: 0, y1: 2.4, x2: x, y2: y }, 'tp-ridge'));
  } else if (kind === 3) {
    // 버섯: 갓, 흰 점, 줄기
    group.append(make('rect', { x: -1, y: 0, width: 2, height: 3, rx: 0.5 }, 'tp-stalk'));
    group.append(make('path', { d: 'M-3.3,0.4 Q0,-4.8 3.3,0.4 Z' }, 'tp-cap'));
    group.append(make('circle', { cx: -1.1, cy: -1, r: 0.55 }, 'tp-spot'));
    group.append(make('circle', { cx: 1, cy: -1.5, r: 0.45 }, 'tp-spot'));
  } else if (kind === 4) {
    // 나뭇잎: 잎과 잎맥
    group.append(make('path', { d: 'M-2.9,2.6 Q-2.9,-2.7 2.9,-2.9 Q2.7,2.5 -2.9,2.6 Z' }, 'tp-leaf'));
    group.append(make('path', { d: 'M-2.9,2.6 L1.4,-1.5' }, 'tp-vein'));
  } else {
    // 불가사리: 다섯 갈래 별
    const points = [];
    for (let at = 0; at < 10; at++) {
      const angle = -Math.PI / 2 + (at * Math.PI) / 5;
      const radius = at % 2 === 0 ? 3.4 : 1.45;
      points.push(`${(radius * Math.cos(angle)).toFixed(2)},${(radius * Math.sin(angle) + 0.3).toFixed(2)}`);
    }
    group.append(make('polygon', { points: points.join(' ') }, 'tp-seastar'));
  }
  return group;
}

/** 그림 하나만 담은 작은 그림(오른쪽 칸의 수, 직접 만들기의 단추) */
export function iconSvg(kind) {
  const svg = make('svg', { viewBox: '-3.9 -4 7.8 8', 'aria-hidden': 'true' }, 'tp-icon');
  svg.append(iconNode(kind, 0, 0, 1));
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
  return y * view.w + x;
}

/** 두 자리 사이를 잘게 나눠 지나는 칸들(문질러 바꿀 때 칸을 건너뛰지 않게) */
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

/** 문지르는 동안 보이는 것: 바뀔 칸들 */
function drawLive(board) {
  const { view, press, liveLayer } = board;
  const nodes = [];
  if (press && view) {
    for (const cell of press.cells) {
      const x = (cell % view.w) * UNIT;
      const y = Math.floor(cell / view.w) * UNIT;
      nodes.push(make('rect', { x: x + 1.2, y: y + 1.2, width: UNIT - 2.4, height: UNIT - 2.4, rx: 1.2 }, `tp-paint c${press.value}`));
    }
  }
  liveLayer.replaceChildren(...nodes);
}

/** 그릴 자리에 판을 한 번 만들어 둔다. 손가락을 문지르는 동안에도 판이 바뀌지 않게, 안의 것만 바꿔 그린다. */
function boardOf(root) {
  let board = boards.get(root);
  if (board && board.svg.parentNode === root) return board;
  const svg = make('svg', { preserveAspectRatio: 'xMidYMid meet' }, 'tp-svg');
  const mainLayer = make('g');
  const liveLayer = make('g');
  svg.append(mainLayer, liveLayer);
  board = { svg, mainLayer, liveLayer, view: null, press: null };
  boards.set(root, board);

  const live = () => board.view && (board.view.onPaint || board.view.onTap);
  const colorOf = (cell) => (board.view.colors ? board.view.colors[cell] : 0);

  svg.addEventListener('pointerdown', (event) => {
    const view = board.view;
    if (!live()) return;
    const spot = spotOf(svg, event);
    if (!spot) return;
    const cell = cellOfSpot(view, spot);
    if (cell === null) return;
    board.press = { id: event.pointerId, last: spot, cells: [cell], value: 1 - colorOf(cell) };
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
    else board.view.onPaint([cell], 1 - colorOf(cell));
  });
  root.replaceChildren(svg);
  return board;
}

/** 가장자리에서 이웃한 두 칸 사이의 선이 판의 테두리에 닿는 점 */
function rimPoint(w, h, one, two) {
  const [x1, y1] = [one % w, Math.floor(one / w)];
  const [x2, y2] = [two % w, Math.floor(two / w)];
  if (y1 === y2) {
    // 가로로 이웃: 사이의 세로 선. 위쪽 줄이면 위 끝, 아래쪽 줄이면 아래 끝
    const x = Math.max(x1, x2);
    return [x * UNIT, y1 === 0 ? 0 : h * UNIT];
  }
  const y = Math.max(y1, y2);
  return [x1 === 0 ? 0 : w * UNIT, y * UNIT];
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   w, h      가로·세로 칸 수
 *   pics      칸마다 그림의 종류(-1은 빈칸)
 *   colors    칸마다 0(노랑) 또는 1(파랑). 없으면 모두 노랑
 *   rim       { cells } 가장자리를 따라 읽는 칸들(첫 칸에서 시작). 있으면 고리와 화살표를 그린다
 *   touch     참이면 가르는 선이 가장자리에 닿는 곳을 동그라미로 짚는다
 *   labels    { board, cell(칸 번호) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onPaint   (칸 번호들, 바뀔 색) → 칸을 누르거나 문질렀을 때
 *   onTap     (칸 번호) → 칸을 눌렀을 때(직접 만들기)
 *   small     작은 그림으로 그린다
 */
export function drawBoard(root, view) {
  const { w, h, pics, rim = null, touch = false, small = false } = view;
  const colors = view.colors ?? new Array(w * h).fill(0);
  const live = Boolean(view.onPaint || view.onTap);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.cell : undefined;
  root.className = `tp-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const board = boardOf(root);
  board.view = { ...view, colors };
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
  const nodes = [];
  // 칸: 노란 칸, 점무늬 파란 칸
  for (let cell = 0; cell < w * h; cell++) {
    const x = (cell % w) * UNIT;
    const y = Math.floor(cell / w) * UNIT;
    nodes.push(make('rect', { x, y, width: UNIT, height: UNIT }, `tp-cell c${colors[cell]}`));
    if (colors[cell] === 1) {
      for (const [dx, dy] of [[2, 2], [5, 2], [8, 2], [3.5, 5], [6.5, 5], [2, 8], [5, 8], [8, 8]]) nodes.push(make('circle', { cx: x + dx, cy: y + dy, r: 0.42 }, 'tp-dot'));
    }
  }
  // 가장자리 따라 읽기: 가장자리 칸의 가운데를 잇는 고리와 첫 칸의 화살표
  if (rim) {
    const centre = (cell) => [(cell % w) * UNIT + UNIT / 2, Math.floor(cell / w) * UNIT + UNIT / 2];
    nodes.push(make('polygon', { points: rim.cells.map((cell) => centre(cell).join(',')).join(' ') }, 'tp-ring'));
    if (rim.cells.length >= 2) {
      const [sx, sy] = centre(rim.cells[0]);
      const [nx, ny] = centre(rim.cells[1]);
      const angle = (Math.atan2(ny - sy, nx - sx) * 180) / Math.PI;
      nodes.push(make('path', { d: 'M-1.2,-1.6 L1.6,0 L-1.2,1.6 Z', transform: `translate(${sx + (nx - sx) * 0.42} ${sy + (ny - sy) * 0.42}) rotate(${angle})` }, 'tp-arrow'));
    }
  }
  // 그림
  pics.forEach((kind, cell) => {
    if (kind < 0) return;
    nodes.push(iconNode(kind, (cell % w) * UNIT + UNIT / 2, Math.floor(cell / w) * UNIT + UNIT / 2, small ? 1.05 : 1));
  });
  // 칸 사이의 가는 금과 가르는 선(노란 칸과 파란 칸 사이)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const cell = y * w + x;
      if (x < w - 1) nodes.push(make('line', { x1: (x + 1) * UNIT, y1: y * UNIT, x2: (x + 1) * UNIT, y2: (y + 1) * UNIT }, colors[cell] !== colors[cell + 1] ? 'tp-cut' : 'tp-grid'));
      if (y < h - 1) nodes.push(make('line', { x1: x * UNIT, y1: (y + 1) * UNIT, x2: (x + 1) * UNIT, y2: (y + 1) * UNIT }, colors[cell] !== colors[cell + w] ? 'tp-cut' : 'tp-grid'));
    }
  }
  nodes.push(make('rect', { x: 0, y: 0, width: w * UNIT, height: h * UNIT }, 'tp-edge'));
  // 가르는 선이 가장자리에 닿는 곳
  if (touch) {
    const ring = rimCellsOf(w, h);
    ring.forEach((cell, index) => {
      const next = ring[(index + 1) % ring.length];
      if (ring.length < 2 || colors[cell] === colors[next]) return;
      const [px, py] = rimPoint(w, h, cell, next);
      nodes.push(make('circle', { cx: px, cy: py, r: 1.8 }, 'tp-touch'));
    });
  }
  // 누르는 자리: 칸마다(글자판으로 고를 수 있게)
  if (live) {
    for (let cell = 0; cell < w * h; cell++) {
      const hit = make('rect', { x: (cell % w) * UNIT, y: Math.floor(cell / w) * UNIT, width: UNIT, height: UNIT, 'data-cell': cell, tabindex: 0, role: 'button' }, 'tp-hit');
      if (view.labels?.cell) hit.setAttribute('aria-label', view.labels.cell(cell));
      nodes.push(hit);
    }
  }
  mainLayer.replaceChildren(...nodes);
  if (focused !== undefined) svg.querySelector(`[data-cell="${focused}"]`)?.focus?.();
}

/** 가장자리 칸들(왼쪽 위에서 시계 방향). src/core/twopiece.js의 rimCells와 같은 차례다 */
function rimCellsOf(w, h) {
  if (h === 1 || w === 1) return Array.from({ length: w * h }, (_, cell) => cell);
  const list = [];
  for (let x = 0; x < w; x++) list.push(x);
  for (let y = 1; y < h; y++) list.push(y * w + w - 1);
  for (let x = w - 2; x >= 0; x--) list.push((h - 1) * w + x);
  for (let y = h - 2; y >= 1; y--) list.push(y * w);
  return list;
}

/**
 * 한 줄로 펼친 가장자리 칸을 그린다. 첫 칸 앞에 화살표, 끝 칸에서 첫 칸으로 돌아오는 굽은 화살표를 둔다.
 * @param {HTMLElement} root 그릴 자리
 * @param {object} view { pics(판의 그림), cells(읽는 차례의 가장자리 칸), gaps(짚을 곳: i면 i번째 칸과 다음 칸 사이), label }
 */
export function drawStrip(root, view) {
  const { pics, cells, gaps = [] } = view;
  const n = cells.length;
  const width = n * UNIT + (n - 1) * GAP;
  const svg = make('svg', { viewBox: `-4 -1.5 ${width + 6} ${UNIT + 7.5}`, preserveAspectRatio: 'xMidYMid meet' }, 'tp-strip-svg');
  if (view.label) {
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', view.label);
  } else svg.setAttribute('aria-hidden', 'true');
  const left = (index) => index * (UNIT + GAP);
  svg.append(make('path', { d: 'M-3.6,3.4 L-0.8,5 L-3.6,6.6 Z' }, 'tp-arrow'));
  cells.forEach((cell, index) => {
    svg.append(make('rect', { x: left(index), y: 0, width: UNIT, height: UNIT, rx: 1 }, 'tp-box'));
    if (pics[cell] >= 0) svg.append(iconNode(pics[cell], left(index) + UNIT / 2, UNIT / 2, 1));
  });
  // 끝 칸에서 첫 칸으로 돌아온다
  const back = `M${left(n - 1) + UNIT / 2},${UNIT + 0.4} Q${left(n - 1) + UNIT / 2},${UNIT + 5} ${width / 2},${UNIT + 5} Q${UNIT / 2},${UNIT + 5} ${UNIT / 2},${UNIT + 1.6}`;
  svg.append(make('path', { d: back }, 'tp-back'));
  svg.append(make('path', { d: `M${UNIT / 2 - 1.3},${UNIT + 2.6} L${UNIT / 2},${UNIT + 0.5} L${UNIT / 2 + 1.3},${UNIT + 2.6} Z` }, 'tp-arrow'));
  for (const at of gaps) {
    const x = at === n - 1 ? -2 : left(at) + UNIT + GAP / 2;
    svg.append(make('line', { x1: x, y1: -1, x2: x, y2: UNIT + 1 }, 'tp-gap'));
  }
  root.replaceChildren(svg);
}

/**
 * 판 하나를 담은 그림 조각(풀이, "왜 그럴까?", 직접 만들기의 그림). 펼친 가장자리를 아래에 붙일 수 있고, 그 아래에 한 줄 글을 붙인다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이다.
 */
export function boardCard(view, note, { big = false, mid = false, strip = null } = {}) {
  const card = el('div', big ? 'tp-card big' : mid ? 'tp-card mid' : 'tp-card');
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: true });
  if (strip) {
    const line = el('div', 'tp-strip');
    drawStrip(line, strip);
    card.append(line);
  }
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/**
 * 오른쪽 칸의 수: 노란 칸과 파란 칸마다 그림의 종류별 수를 표로 그린다(맨 윗줄은 그림, 줄마다 칸의 이름과 수).
 * @param {HTMLElement} root 그릴 자리(표)
 * @param {{name: string, counts: {kind: number, n: number}[]}[]} rows
 */
export function drawTally(root, rows) {
  const head = document.createElement('tr');
  head.append(el('th', ''));
  for (const item of rows[0]?.counts ?? []) {
    const cell = el('th', '');
    cell.append(iconSvg(item.kind));
    head.append(cell);
  }
  root.replaceChildren(
    head,
    ...rows.map((row, color) => {
      const line = el('tr', `c${color}`);
      const name = el('th', 'tp-tally-name');
      name.append(el('span', `tp-swatch c${color}`), el('span', '', row.name));
      line.append(name);
      for (const item of row.counts) line.append(el('td', '', String(item.n)));
      return line;
    }),
  );
}
