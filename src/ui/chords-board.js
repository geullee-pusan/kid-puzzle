// 원 위 점 잇기의 판을 그린다: 원 위의 점들, 점 사이의 선(아이는 빨간 실선, 선생님은 파란 점선, 처음부터 그어 둔 선은 회색 띠 위의 검은 선),
// 그을 수 없던 선(가는 회색 점선)과 그 선이 엇갈린 선(넓은 주황 띠), 선이 이어진 점(점마다 선 하나인 판에서 까맣게 칠한 점),
// "왜 그럴까?"의 조각(옅게 칠하고 가운데에 수). 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다.
// 색만으로 알리지 않는다: 선은 실선과 점선과 띠로, 점은 빈 점과 칠한 점으로 가른다. 방금 그은 선에는 넓은 금빛 띠, 골라 둔 점에는 굵은 고리를 두른다.
// 누르는 것은 pointer 이벤트로 받는다. 한 점에서 다른 점으로 끌고 손을 떼면 두 점을 알려 주고, 한 점만 누르면 그 점을 알려 준다.
// 글자는 대본에서 받는다. 지난 판의 표와 점의 수 줄(표 채우기)도 여기서 그린다.

const NS = 'http://www.w3.org/2000/svg';
const SIZE = 400; // 그림의 한 변
const RADIUS = 160; // 점들이 놓인 원의 반지름
const DOT = 15; // 점의 반지름
const REACH = 46; // 점을 누른 것으로 보는 거리(그림 안의 길이). 점 10개일 때 이웃한 점 사이가 98쯤이다
const TAP_PX = 10; // 화면에서 이보다 덜 움직였으면 끈 것이 아니라 누른 것이다

/** 테스트가 보는 값 */
export const SHAPE = { SIZE, RADIUS, DOT, REACH };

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

/** 점 i의 자리: 맨 위에서부터 시계 방향으로 고르게 */
export function spotOf(n, point) {
  const angle = -Math.PI / 2 + (2 * Math.PI * point) / n;
  return [SIZE / 2 + RADIUS * Math.cos(angle), SIZE / 2 + RADIUS * Math.sin(angle)];
}

function locate(svg, event) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return [spot.x, spot.y];
}

/** 가장 가까운 점(REACH 안). 없으면 null */
function pointAt(n, spot) {
  let best = null;
  let distance = REACH;
  for (let point = 0; point < n; point++) {
    const [x, y] = spotOf(n, point);
    const far = Math.hypot(spot[0] - x, spot[1] - y);
    if (far <= distance) {
      best = point;
      distance = far;
    }
  }
  return best;
}

const isLive = (view) => Boolean(view.onPair || view.onTap);

function drawTrace(board) {
  const { view, press, traceLayer } = board;
  if (!press || !press.moved || !press.at) {
    traceLayer.replaceChildren();
    return;
  }
  const [x1, y1] = spotOf(view.n, press.from);
  const [x2, y2] = press.over !== null ? spotOf(view.n, press.over) : press.at;
  traceLayer.replaceChildren(make('line', { x1, y1, x2, y2 }, 'cd-trace'));
}

/** 그릴 자리에 판을 한 번 만들어 둔다. 손가락으로 끄는 동안에도 판이 바뀌지 않게, 안의 것만 바꿔 그린다. */
function boardOf(root) {
  let board = boards.get(root);
  if (board && board.svg.parentNode === root) return board;
  const svg = make('svg', { viewBox: `0 0 ${SIZE} ${SIZE}`, preserveAspectRatio: 'xMidYMid meet' }, 'cd-svg');
  const mainLayer = make('g');
  const traceLayer = make('g');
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
    const point = spot ? pointAt(view.n, spot) : null;
    if (point === null) return;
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
    const over = pointAt(view.n, spot);
    press.at = spot;
    press.over = over !== null && over !== press.from ? over : null;
    drawTrace(board);
  });
  svg.addEventListener('pointerup', (event) => {
    const press = board.press;
    if (!press || press.id !== event.pointerId) return;
    const view = board.view;
    const spot = locate(svg, event);
    const end = view && spot ? pointAt(view.n, spot) : null;
    letGo();
    if (!view) return;
    if (press.moved && end !== null && end !== press.from) view.onPair?.([press.from, end]);
    else if (!press.moved || end === press.from) view.onTap?.(press.from);
  });
  svg.addEventListener('pointercancel', letGo);
  // 글자판으로도 점을 누를 수 있다.
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const view = board.view;
    const target = event.target.closest?.('[data-point]');
    if (!view || !isLive(view) || !target) return;
    event.preventDefault();
    view.onTap?.(Number(target.dataset.point));
  });
  root.replaceChildren(svg);
  return board;
}

const ends = (n, [a, b]) => [...spotOf(n, a), ...spotOf(n, b)];

/** 선 하나: 아이(kid)는 빨간 굵은 실선, 선생님(teacher)은 파란 굵은 점선, 처음부터 그어 둔 선(given)은 회색 띠 위의 검은 선 */
function lineNodes(n, item, k) {
  const [x1, y1, x2, y2] = ends(n, item.line);
  const nodes = [];
  if (item.by === 'given') nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 20 * k }, 'cd-given'));
  nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 8 * k }, `cd-line ${item.by}`));
  return nodes;
}

/** 조각: 옅게 칠하고 가운데에 수 */
function faceNodes(n, face, k) {
  const spots = face.points.map((point) => spotOf(n, point));
  const group = make('g', {}, `cd-face${face.shade ? ' shade' : ''}`);
  group.append(make('polygon', { points: spots.map((spot) => spot.join(',')).join(' ') }, 'cd-face-fill'));
  if (face.label !== undefined && face.label !== null) {
    const x = spots.reduce((sum, spot) => sum + spot[0], 0) / spots.length;
    const y = spots.reduce((sum, spot) => sum + spot[1], 0) / spots.length;
    const text = make('text', { x, y, 'font-size': 34 * Math.min(k, 1.3), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, 'cd-face-label');
    text.textContent = String(face.label);
    group.append(text);
  }
  return group;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   n       점의 수
 *   lines   그어진 선 { line: [a, b], by: 'kid' | 'teacher' | 'given' | 'plain'("왜 그럴까?"의 게임이 아닌 그림) }
 *   fresh   방금 그은 선(없으면 null)
 *   used    선이 이어진 점들(점마다 선 하나인 판에서만 칠한다)
 *   ghost   그을 수 없던 선 { line, crossed: 엇갈린 선들 }(없으면 null)
 *   faces   "왜 그럴까?"의 조각 { points, label, shade }
 *   pick    골라 둔 점(없으면 null)
 *   label   (점 번호) → 읽어 줄 이름(누를 수 있는 판에서만)
 *   onPair  ([a, b]) → 한 점에서 다른 점으로 끌고 손을 뗐을 때
 *   onTap   (점 번호) → 점 하나를 눌렀을 때
 *   small   작은 그림으로 그린다(선과 점을 굵게)
 */
export function drawChords(root, view) {
  const { n, lines = [], fresh = null, used = [], ghost = null, faces = [], pick = null, small = false } = view;
  const live = isLive(view);
  const k = small ? 1.5 : 1;
  root.className = `cd-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const board = boardOf(root);
  const { svg } = board;
  const focused = svg.contains(document.activeElement) ? document.activeElement.dataset.point : undefined;
  if (live) svg.removeAttribute('aria-hidden');
  else svg.setAttribute('aria-hidden', 'true');

  const nodes = [make('circle', { cx: SIZE / 2, cy: SIZE / 2, r: RADIUS, 'stroke-width': 2 * k }, 'cd-ring')];
  for (const face of faces) nodes.push(faceNodes(n, face, k));
  if (ghost) {
    for (const line of ghost.crossed) {
      const [x1, y1, x2, y2] = ends(n, line);
      nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 24 * k }, 'cd-crossed'));
    }
  }
  if (fresh) {
    const [x1, y1, x2, y2] = ends(n, fresh);
    nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 22 * k }, 'cd-fresh'));
  }
  for (const item of lines) nodes.push(...lineNodes(n, item, k));
  if (ghost) {
    const [x1, y1, x2, y2] = ends(n, ghost.line);
    nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 4 * k }, 'cd-ghost'));
  }
  for (let point = 0; point < n; point++) {
    const [x, y] = spotOf(n, point);
    const group = make('g', { 'data-point': point }, 'cd-point');
    group.append(make('circle', { cx: x, cy: y, r: REACH }, 'cd-hit'));
    if (pick === point) group.append(make('circle', { cx: x, cy: y, r: 28, 'stroke-width': 8 }, 'cd-pick'));
    group.append(make('circle', { cx: x, cy: y, r: DOT * (small ? 1.3 : 1), 'stroke-width': 5 }, `cd-dot${used.includes(point) ? ' used' : ''}`));
    if (live && view.label) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-label', view.label(point));
    }
    nodes.push(group);
  }
  board.mainLayer.replaceChildren(...nodes);
  board.view = { ...view, n };
  board.press = null;
  drawTrace(board);
  if (focused !== undefined) svg.querySelector(`[data-point="${focused}"]`)?.focus?.();
}

/** 판 하나를 담은 새 조각(다시 보기, 풀이, "왜 그럴까?"의 그림) */
export function chordsCard(view, note, { big = false, three = false } = {}) {
  const card = el('div', big ? 'cd-card big' : three ? 'cd-card three' : 'cd-card');
  const picture = el('div');
  card.append(picture);
  drawChords(picture, { ...view, small: !big });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/**
 * 표 하나(지난 판, "왜 그럴까?"의 표).
 * @param {HTMLElement|null} root 그릴 자리(없으면 새로 만든다)
 * @param {{heads: string[], rows: {cells: string[], marked?: boolean}[], note?: string}} table
 */
export function tableNode(root, { heads, rows, note }) {
  const holder = root ?? el('div', 'cd-table-card');
  const table = el('table', 'cd-table');
  const head = el('tr');
  for (const text of heads) head.append(el('th', '', text));
  table.append(head);
  for (const row of rows) {
    const line = el('tr', row.marked ? 'marked' : '');
    for (const text of row.cells) line.append(el('td', '', text));
    table.append(line);
  }
  holder.replaceChildren(table);
  if (note) holder.append(el('p', 'strip-note', note));
  return holder;
}

/**
 * 표 채우기의 줄들: 점의 수마다 단추 하나(끝날 때 선의 수가 적혀 있거나 비어 있다).
 * @param {HTMLElement} root
 * @param {{items: {name: string, value: string, label: string, pressed: boolean, target: boolean, disabled: boolean, onTap?: Function}[]}} view
 */
export function drawRows(root, { items }) {
  root.replaceChildren(
    ...items.map((item) => {
      const button = el('button', `btn cd-row${item.target ? ' target' : ''}`);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(item.pressed));
      button.setAttribute('aria-label', item.label);
      button.disabled = item.disabled;
      button.append(el('span', 'cd-row-name', item.name), el('span', `cd-row-value${item.value === '' ? ' empty' : ''}`, item.value));
      if (item.onTap) button.addEventListener('click', item.onTap);
      return button;
    }),
  );
}
