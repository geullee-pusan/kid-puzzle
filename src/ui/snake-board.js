// 제 몸에 닿지 않는 가장 긴 뱀의 판을 그린다: 모눈 칸, 돌, 출발 칸, 뱀(꼬리에서 머리까지 굵은 몸, 칸마다 무늬, 눈이 있는 머리), 닿는 칸.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다.
//   머리는 큰 동그라미에 눈 두 개와 갈라진 혀, 꼬리는 가늘어지는 끝이다. 몸의 칸마다 동그란 무늬가 있어 칸 수를 셀 수 있다.
//   돌은 굵은 테두리의 둥근 돌 모양, 출발 칸은 굵은 점선 동그라미다.
//   "닿는 칸 보기"를 켜면 몸에 옆으로 닿는 빈칸에 빗금을 긋는다.
//   받지 않은 칸은 굵은 점선 테두리와 X, 그 칸에 닿는 몸의 칸은 두 겹 고리로 짚는다(다음에 무엇을 누르면 지운다).
//   그림에서 짚는 칸(rings)은 굵은 점선 네모, 묶음(blocks)은 가는 점선 네모로 그린다.
// 누르는 것은 pointer 이벤트로 받는다. 칸을 누르면 onCell(칸, 'tap'), 누른 채 다른 칸으로 끌면 지나는 칸마다 onCell(칸, 'drag').
//   그리는 동안 판(svg)은 그대로 두고 안의 것만 바꿔 그린다(끄는 손가락을 놓치지 않게).

const NS = 'http://www.w3.org/2000/svg';
const UNIT = 100; // 칸 하나
const PAD = 12; // 판 둘레의 여백
const BODY = 50; // 몸의 굵기
const HEAD = 33; // 머리의 반지름

/** 그림의 크기(누르는 자리의 크기를 테스트가 잰다) */
export const SIZES = { UNIT, PAD, BODY, HEAD };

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

/** 두 자리 사이를 잘게 나눠 지나는 칸들을 차례로 낸다(손가락이 빨리 움직여 칸을 건너뛰어도 지난 칸을 빠뜨리지 않게) */
function cellsBetween(view, from, to) {
  const far = Math.hypot(to.x - from.x, to.y - from.y);
  const parts = Math.max(1, Math.ceil(far / (UNIT / 5)));
  const cells = [];
  for (let at = 1; at <= parts; at++) {
    const cell = cellOfSpot(view, { x: from.x + ((to.x - from.x) * at) / parts, y: from.y + ((to.y - from.y) * at) / parts });
    if (cell !== null && cells.at(-1) !== cell) cells.push(cell);
  }
  return cells;
}

/** 그릴 자리에 판을 한 번 만들어 둔다. 손가락을 끄는 동안에도 판이 바뀌지 않게, 안의 것만 바꿔 그린다. */
function boardOf(root) {
  let board = boards.get(root);
  if (board && board.svg.parentNode === root) return board;
  const svg = make('svg', { preserveAspectRatio: 'xMidYMid meet' }, 'sn-svg');
  const layer = make('g');
  svg.append(layer);
  board = { svg, layer, view: null, press: null };
  boards.set(root, board);

  svg.addEventListener('pointerdown', (event) => {
    const view = board.view;
    if (!view || !view.onCell) return;
    const spot = spotOf(svg, event);
    const cell = spot ? cellOfSpot(view, spot) : null;
    if (cell === null) return;
    event.preventDefault();
    board.press = { id: event.pointerId, cell, spot };
    try {
      svg.setPointerCapture(event.pointerId);
    } catch {
      // 붙잡지 못해도 누르는 것은 그대로 된다.
    }
    view.onCell(cell, 'tap');
  });
  svg.addEventListener('pointermove', (event) => {
    const press = board.press;
    const view = board.view;
    if (!press || !view || press.id !== event.pointerId) return;
    const spot = spotOf(svg, event);
    if (!spot) return;
    for (const cell of cellsBetween(view, press.spot, spot)) {
      if (cell === press.cell) continue;
      press.cell = cell;
      // 판을 새로 그렸으면 그 판의 것을 부른다
      board.view?.onCell?.(cell, 'drag');
    }
    press.spot = spot;
  });
  const letGo = (event) => {
    if (board.press && board.press.id === event.pointerId) board.press = null;
  };
  svg.addEventListener('pointerup', letGo);
  svg.addEventListener('pointercancel', letGo);
  // 글자판으로도 누를 수 있다.
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const view = board.view;
    const target = event.target.closest?.('[data-cell]');
    if (!view || !view.onCell || !target) return;
    event.preventDefault();
    view.onCell(Number(target.dataset.cell), 'tap');
  });
  root.replaceChildren(svg);
  return board;
}

/** 돌 하나 */
function rockShape(w, cell) {
  const [ox, oy] = originOf(w, cell);
  const group = make('g', {}, 'sn-rock-group');
  group.append(make('path', { d: `M${ox + 18},${oy + 64}Q${ox + 12},${oy + 30} ${ox + 40},${oy + 22}Q${ox + 66},${oy + 12} ${ox + 82},${oy + 38}Q${ox + 94},${oy + 70} ${ox + 66},${oy + 82}Q${ox + 34},${oy + 92} ${ox + 18},${oy + 64}Z` }, 'sn-rock'));
  group.append(make('path', { d: `M${ox + 34},${oy + 40}Q${ox + 44},${oy + 32} ${ox + 56},${oy + 34}` }, 'sn-rock-shine'));
  return group;
}

/** 칸 안에 빗금(닿는 칸) */
function hatch(w, cell) {
  const [ox, oy] = originOf(w, cell);
  const lines = [];
  for (const step of [20, 45, 70, 95, 120, 145, 170]) {
    const [x1, y1] = step <= 100 ? [ox + 4, oy + step - 4] : [ox + step - 96, oy + 96];
    const [x2, y2] = step <= 100 ? [ox + step - 4, oy + 4] : [ox + 96, oy + step - 96];
    lines.push(`M${x1},${y1}L${x2},${y2}`);
  }
  return make('path', { d: lines.join('') }, 'sn-hatch');
}

/** 뱀: 꼬리는 가늘어지고, 몸은 굵은 줄, 칸마다 무늬, 머리에는 눈과 혀 */
function snakeShape(w, path, { faint = false } = {}) {
  const group = make('g', {}, faint ? 'sn-snake faint' : 'sn-snake');
  if (path.length === 0) return group;
  const points = path.map((cell) => middleOf(w, cell));
  const [hx, hy] = points.at(-1);
  if (points.length >= 2) {
    // 꼬리 끝: 꼬리 칸 가운데에서 다음 칸 쪽으로 반쯤까지는 가늘어지는 세모
    const [tx, ty] = points[0];
    const [nx, ny] = points[1];
    const [ux, uy] = [(nx - tx) / UNIT, (ny - ty) / UNIT];
    const [mx, my] = [(tx + nx) / 2, (ty + ny) / 2];
    const half = BODY / 2;
    const tip = [tx - ux * 22, ty - uy * 22];
    group.append(make('path', { d: `M${mx - uy * half},${my + ux * half}L${tip[0]},${tip[1]}L${mx + uy * half},${my - ux * half}Z` }, 'sn-tail'));
    const body = [[mx, my], ...points.slice(1)];
    group.append(make('polyline', { points: body.map((point) => point.join(',')).join(' ') }, 'sn-body'));
    group.append(make('polyline', { points: body.map((point) => point.join(',')).join(' ') }, 'sn-belly'));
  }
  // 칸마다의 무늬(머리 칸은 빼고)
  for (const [x, y] of points.slice(0, -1)) group.append(make('circle', { cx: x, cy: y, r: 9 }, 'sn-spot'));
  // 머리: 앞쪽(지나온 칸의 반대쪽)을 본다. 한 칸뿐이면 위를 본다
  const [px, py] = points.length >= 2 ? points.at(-2) : [hx, hy + UNIT];
  const [fx, fy] = [(hx - px) / UNIT, (hy - py) / UNIT];
  const head = make('g', {}, 'sn-head-group');
  const tongue = [hx + fx * (HEAD + 4), hy + fy * (HEAD + 4)];
  const tongueEnd = [hx + fx * (HEAD + 20), hy + fy * (HEAD + 20)];
  head.append(
    make(
      'path',
      {
        d: `M${tongue[0]},${tongue[1]}L${tongueEnd[0]},${tongueEnd[1]}l${(fx - fy) * 7},${(fy + fx) * 7}M${tongueEnd[0]},${tongueEnd[1]}l${(fx + fy) * 7},${(fy - fx) * 7}`,
      },
      'sn-tongue',
    ),
  );
  head.append(make('circle', { cx: hx, cy: hy, r: HEAD }, 'sn-head'));
  for (const side of [-1, 1]) {
    const ex = hx + fx * 12 - fy * side * 14;
    const ey = hy + fy * 12 + fx * side * 14;
    head.append(make('circle', { cx: ex, cy: ey, r: 9 }, 'sn-eye'));
    head.append(make('circle', { cx: ex + fx * 3, cy: ey + fy * 3, r: 4.5 }, 'sn-pupil'));
  }
  group.append(head);
  return group;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   w, h, rocks   판의 크기와 돌 칸
 *   start         출발 칸(굵은 점선 동그라미). 없으면 null
 *   path          뱀(꼬리부터 머리까지)
 *   ghost         흐리게 그릴 다른 뱀(그림에서 견줄 때). 없으면 빈 줄
 *   touched       빗금을 그을 칸(닿는 칸)
 *   refused       받지 않은 칸(굵은 점선 테두리와 X). 없으면 null
 *   touching      받지 않은 칸에 닿는 몸의 칸(두 겹 고리)
 *   rings         그림에서 짚는 칸(굵은 점선 네모)
 *   blocks        그림에서 묶어 보이는 네모들 [[왼쪽 위 칸, 가로 칸 수, 세로 칸 수]](가는 점선)
 *   labels        { board, cell(칸) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onCell        (칸, 'tap' | 'drag') → 칸을 누르거나 끌어 지났을 때. 없으면 보기만 하는 그림이다
 *   small         작은 그림으로 그린다
 */
export function drawSnakeBoard(root, view) {
  const { w, h, rocks = [], start = null, path = [], ghost = [], touched = [], refused = null, touching = [], rings = [], blocks = [], small = false } = view;
  const live = typeof view.onCell === 'function';
  root.className = `sn-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const board = boardOf(root);
  const { svg } = board;
  const focused = svg.contains(document.activeElement) ? document.activeElement.dataset?.cell : undefined;
  const [width, height] = sizeOf(w, h);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  // 작은 판이 너무 크게 늘어나지 않게 한다(칸 하나가 화면에서 140픽셀쯤까지)
  if (!small) svg.style.maxWidth = `${Math.round(width * 1.4)}px`;
  else svg.style.removeProperty('max-width');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else {
    svg.removeAttribute('role');
    svg.removeAttribute('aria-label');
    svg.setAttribute('aria-hidden', 'true');
  }
  if (live) svg.removeAttribute('aria-hidden');

  const nodes = [];
  const rockSet = new Set(rocks);
  for (let cell = 0; cell < w * h; cell++) {
    const [ox, oy] = originOf(w, cell);
    const group = make('g', { 'data-cell': cell }, 'sn-cell-group');
    group.append(make('rect', { x: ox, y: oy, width: UNIT, height: UNIT }, 'sn-cell'));
    if (live && view.labels?.cell) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-label', view.labels.cell(cell));
    }
    nodes.push(group);
  }
  nodes.push(make('rect', { x: PAD, y: PAD, width: w * UNIT, height: h * UNIT }, 'sn-frame'));
  for (const cell of touched) if (!rockSet.has(cell)) nodes.push(hatch(w, cell));
  for (const cell of rocks) nodes.push(rockShape(w, cell));
  for (const [corner, bw, bh] of blocks) {
    const [ox, oy] = originOf(w, corner);
    nodes.push(make('rect', { x: ox + 6, y: oy + 6, width: bw * UNIT - 12, height: bh * UNIT - 12, rx: 12 }, 'sn-block'));
  }
  if (start !== null) {
    const [cx, cy] = middleOf(w, start);
    nodes.push(make('circle', { cx, cy, r: 42 }, 'sn-start'));
  }
  if (ghost.length > 0) nodes.push(snakeShape(w, ghost, { faint: true }));
  nodes.push(snakeShape(w, path));
  for (const cell of rings) {
    const [ox, oy] = originOf(w, cell);
    nodes.push(make('rect', { x: ox + 5, y: oy + 5, width: UNIT - 10, height: UNIT - 10, rx: 10 }, 'sn-ring'));
  }
  // 받지 않은 칸과 그 칸에 닿는 몸의 칸
  for (const cell of touching) {
    const [cx, cy] = middleOf(w, cell);
    nodes.push(make('circle', { cx, cy, r: 44 }, 'sn-touch'), make('circle', { cx, cy, r: 36 }, 'sn-touch inner'));
  }
  if (refused !== null) {
    const [ox, oy] = originOf(w, refused);
    const group = make('g', {}, 'sn-refused');
    group.append(make('rect', { x: ox + 6, y: oy + 6, width: UNIT - 12, height: UNIT - 12, rx: 10 }, 'sn-refused-box'));
    group.append(make('path', { d: `M${ox + 32},${oy + 32}L${ox + 68},${oy + 68}M${ox + 68},${oy + 32}L${ox + 32},${oy + 68}` }, 'sn-refused-x'));
    nodes.push(group);
  }
  board.layer.replaceChildren(...nodes);
  board.view = { ...view, w, h };
  if (!live) board.press = null;
  if (focused !== undefined) svg.querySelector(`[data-cell="${focused}"]`)?.focus?.();
}

/**
 * 판 하나를 담은 그림 조각을 만든다(풀이, "왜 그럴까?", 직접 만들기의 그림). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이 들어간다.
 */
export function snakeCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'sn-card big' : mid ? 'sn-card mid' : 'sn-card');
  const picture = el('div');
  card.append(picture);
  drawSnakeBoard(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/**
 * 줄 판의 표: 가로 칸 수마다 가장 긴 뱀의 길이. 값이 null인 줄은 물음표로 적는다.
 * @param {HTMLElement} root 표를 넣을 자리(table의 tbody)
 * @param {{rows: {name: string, value: (string|null)}[], current?: number}} view current: 굵게 짚을 줄의 차례
 */
export function drawTable(root, view) {
  root.replaceChildren(
    ...view.rows.map((row, index) => {
      const line = el('tr', index === view.current ? 'sn-now' : '');
      line.append(el('td', '', row.name), el('td', '', row.value ?? '?'));
      return line;
    }),
  );
}
