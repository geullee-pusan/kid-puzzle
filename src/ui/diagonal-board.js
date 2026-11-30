// 대각선이 지나는 칸을 그린다: 격자 직사각형, 왼쪽 위에서 오른쪽 아래로 긋는 대각선, 칠한 칸, 꼭짓점 표시, 같은 수 찾기의 판 카드, 표.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다: 칠한 칸은 안쪽에 둥근 네모가 들어가고, 선이 지나는 꼭짓점은 금빛 동그라미에 검은 테와 가운데 점,
//   세로 금을 넘는 곳은 속이 빈 동그라미, 가로 금을 넘는 곳은 속이 빈 네모, 이어진 작은 판은 굵은 점선 네모, 받지 않은 칸은 점선 테두리다.
//   같은 수 찾기에서 고른 판은 굵은 테두리와 체크 표시, 기준 판은 점선 테두리다.
// 금과 선의 굵기는 판의 크기와 상관없이 화면에서 같다(vector-effect). 대각선은 그을 때 한 번 0.5초 동안 그려진다(css. 움직임을 줄이는 설정이면 없다).

const NS = 'http://www.w3.org/2000/svg';
const UNIT = 100; // 칸 하나의 크기
const EDGE = 12; // 판 둘레에 두는 자리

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

/** 표시의 크기: 큰 판과 작은 그림에서도 눈에 띄게, 판이 클수록 칸에 견주어 크게 */
const markSize = (w, h, small) => Math.max(1, Math.max(w, h) / 7) * (small ? 1.6 : 1);

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   w, h      가로와 세로의 칸 수
 *   line      대각선을 그린다
 *   fresh     방금 그은 선이다(한 번 그려지는 움직임)
 *   marks     칠한 칸 번호들
 *   refused   받지 않은 칸(점선 테두리. 없으면 null)
 *   hits      꼭짓점 표시 [x, y] 목록
 *   cross     선이 금을 넘는 곳 { vertical, horizontal }(분수 [x 분자, y 분자, 분모])
 *   joins     이어진 작은 판의 수(2 이상이면 작은 판마다 점선 네모를 두른다. 셈은 src/core/diagonal.js가 한다)
 *   labels    { board, cell(칸 번호, 칠했는가) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onCell    (칸 번호) → 칸을 눌렀을 때. 없으면 누를 수 없다
 *   small     작은 그림으로 그린다
 */
export function drawGrid(root, view) {
  const { w, h, line = false, fresh = false, marks = [], refused = null, hits = [], cross = null, joins = 0, small = false } = view;
  const live = Boolean(view.onCell);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  root.className = `dx-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  root.style.setProperty('--w', String(w + (2 * EDGE) / UNIT));
  root.style.setProperty('--h', String(h + (2 * EDGE) / UNIT));

  const svg = make('svg', { viewBox: `${-EDGE} ${-EDGE} ${w * UNIT + 2 * EDGE} ${h * UNIT + 2 * EDGE}`, preserveAspectRatio: 'xMidYMid meet' }, 'dx-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  const painted = new Set(marks);
  const size = markSize(w, h, small);
  for (let cell = 0; cell < w * h; cell++) {
    const x = (cell % w) * UNIT;
    const y = Math.floor(cell / w) * UNIT;
    const on = painted.has(cell);
    const group = make('g', { 'data-cell': cell, 'data-key': `cell-${cell}` }, 'dx-cell-group');
    group.append(make('rect', { x, y, width: UNIT, height: UNIT }, on ? 'dx-cell on' : 'dx-cell'));
    if (on) group.append(make('rect', { x: x + 14, y: y + 14, width: UNIT - 28, height: UNIT - 28, rx: 12 }, 'dx-paint'));
    if (live) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-pressed', String(on));
      if (view.labels) group.setAttribute('aria-label', view.labels.cell(cell, on));
    }
    svg.append(group);
  }
  // 금: 칸의 테두리를 한 번 더 굵기가 같은 선으로(판이 커도 보이게)
  const grid = make('path', { d: gridPath(w, h), 'vector-effect': 'non-scaling-stroke' }, 'dx-grid');
  svg.append(grid);
  svg.append(make('rect', { x: 0, y: 0, width: w * UNIT, height: h * UNIT, 'vector-effect': 'non-scaling-stroke' }, 'dx-frame'));
  if (refused !== null) svg.append(make('rect', { x: (refused % w) * UNIT + 8, y: Math.floor(refused / w) * UNIT + 8, width: UNIT - 16, height: UNIT - 16, rx: 8, 'vector-effect': 'non-scaling-stroke' }, 'dx-refused'));
  if (joins > 1) {
    const g = joins;
    for (let k = 0; k < g; k++) svg.append(make('rect', { x: (k * w * UNIT) / g, y: (k * h * UNIT) / g, width: (w * UNIT) / g, height: (h * UNIT) / g, 'vector-effect': 'non-scaling-stroke' }, 'dx-join'));
  }
  if (line) svg.append(make('line', { x1: 0, y1: 0, x2: w * UNIT, y2: h * UNIT, 'vector-effect': 'non-scaling-stroke', pathLength: 100 }, `dx-line${fresh ? ' fresh' : ''}`));
  // 대각선의 두 끝(왼쪽 위와 오른쪽 아래 꼭짓점)
  for (const [x, y] of [[0, 0], [w * UNIT, h * UNIT]]) svg.append(make('circle', { cx: x, cy: y, r: 9 * size }, 'dx-end'));
  if (cross) {
    for (const [nx, ny, d] of cross.vertical) svg.append(make('circle', { cx: (nx * UNIT) / d, cy: (ny * UNIT) / d, r: 11 * size, 'vector-effect': 'non-scaling-stroke' }, 'dx-cross'));
    for (const [nx, ny, d] of cross.horizontal) {
      const r = 10 * size;
      svg.append(make('rect', { x: (nx * UNIT) / d - r, y: (ny * UNIT) / d - r, width: 2 * r, height: 2 * r, 'vector-effect': 'non-scaling-stroke' }, 'dx-cross'));
    }
  }
  for (const [x, y] of hits) {
    const group = make('g', {}, 'dx-hit');
    group.append(make('circle', { cx: x * UNIT, cy: y * UNIT, r: 17 * size }, 'dx-hit-ring'));
    group.append(make('circle', { cx: x * UNIT, cy: y * UNIT, r: 5 * size }, 'dx-hit-dot'));
    svg.append(group);
  }

  if (live) {
    const press = (target) => {
      if (target.dataset.cell !== undefined) view.onCell(Number(target.dataset.cell));
    };
    svg.addEventListener('click', (event) => {
      const target = event.target.closest?.('[data-cell]');
      if (target) press(target);
    });
    // 글자판으로도 누를 수 있다.
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target.closest?.('[data-cell]');
      if (!target) return;
      event.preventDefault();
      press(target);
    });
  }
  root.replaceChildren(svg);
  if (focused !== undefined) svg.querySelector(`[data-key="${focused}"]`)?.focus?.();
}

/** 판 안쪽의 금(세로 금과 가로 금) */
function gridPath(w, h) {
  const parts = [];
  for (let x = 1; x < w; x++) parts.push(`M${x * UNIT},0 V${h * UNIT}`);
  for (let y = 1; y < h; y++) parts.push(`M0,${y * UNIT} H${w * UNIT}`);
  return parts.join(' ') || 'M0,0';
}

/**
 * 판 하나를 담은 새 조각을 만든다(풀이, "왜 그럴까?", 직접 만들기의 그림). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이 들어간다.
 */
export function gridCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'dx-card big' : mid ? 'dx-card mid' : 'dx-card');
  const picture = el('div');
  card.append(picture);
  drawGrid(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/**
 * 같은 수 찾기: 기준 판과 고를 판들. 고를 판은 단추다(누르면 고르고 다시 누르면 그만둔다).
 * @param {HTMLElement} root
 * @param {object} view
 *   target  [w, h] 기준 판
 *   options [[w, h], …] 고를 판들
 *   picks   고른 판의 번호들
 *   answer  풀이에서 굵은 테두리를 두를 판의 번호들(없으면 null)
 *   hitsOf  (w, h) → 그 판에서 선이 지나는 꼭짓점들. 있으면 판마다 찍는다(도구. 셈은 src/core/diagonal.js가 한다)
 *   texts   { target(기준 판 위의 글), size(w, h) → [윗줄, 아랫줄], option(번호, 골랐는가) → 읽어 줄 이름 }
 *   reveal  끝난 뒤와 풀이: { hitsOf(w, h), count(w, h) → 지나는 칸 수의 글 }. 판마다 대각선과 꼭짓점을 그리고 지나는 칸 수를 한 줄 더 적는다
 *   onPick  (번호) → 판을 눌렀을 때. 없으면 누를 수 없다
 */
export function drawOptions(root, view) {
  const { target, options, picks = [], answer = null, hitsOf = null, reveal = null, texts } = view;
  const live = Boolean(view.onPick);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.at : undefined;
  root.className = 'dx-options';
  const picture = (w, h) => {
    const box = el('div', 'dx-option-picture');
    const marks = reveal ? reveal.hitsOf : hitsOf;
    drawGrid(box, { w, h, small: true, line: Boolean(reveal), hits: marks ? marks(w, h) : [] });
    return box;
  };
  const lines = (w, h) => {
    const box = el('span', 'dx-option-size');
    for (const text of texts.size(w, h)) box.append(el('span', '', text));
    if (reveal) box.append(el('strong', '', reveal.count(w, h)));
    return box;
  };
  const head = el('div', 'dx-option target');
  head.append(el('span', 'dx-option-title', texts.target), picture(...target), lines(...target));
  const cards = options.map(([w, h], at) => {
    const on = picks.includes(at);
    const mark = answer?.includes(at) ? ' answer' : '';
    const card = el(live ? 'button' : 'div', `dx-option${on ? ' on' : ''}${mark}`);
    if (live) {
      card.type = 'button';
      card.dataset.at = String(at);
      card.setAttribute('aria-pressed', String(on));
      card.setAttribute('aria-label', texts.option(at, on));
      card.addEventListener('click', () => view.onPick(at));
    }
    const tick = make('svg', { viewBox: '0 0 40 40', 'aria-hidden': 'true' }, 'dx-tick');
    tick.append(make('path', { d: 'M8,21 L17,30 L33,10' }));
    card.append(tick, picture(w, h), lines(w, h));
    return card;
  });
  root.replaceChildren(head, ...cards);
  if (focused !== undefined) root.querySelector(`[data-at="${focused}"]`)?.focus?.();
}

/**
 * 표를 그린다.
 * @param {HTMLElement} root
 * @param {object} view { head: 머리말들, rows: [{ cells: 칸마다의 글, now: 지금 세는 줄인가 }], className }
 */
export function drawTable(root, view) {
  const table = el('table', view.className ?? 'dx-table');
  const top = el('tr');
  for (const text of view.head) top.append(el('th', '', text));
  table.append(top);
  for (const row of view.rows) {
    const tr = el('tr', row.now ? 'now' : '');
    for (const text of row.cells) tr.append(el('td', '', text));
    table.append(tr);
  }
  root.replaceChildren(table);
}
