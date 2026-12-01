// 한 줄 세우기의 판을 그린다: 동그라미 위에 놓인 팀(동물)과 이긴 팀에서 진 팀으로 가는 화살표의 그림, 팀이 한 줄로 선 띠, 찾은 줄.
// 누를 수 있는 판과 보기만 하는 그림(처음 화면, 공책, 풀이, "왜 그럴까?", 직접 만들기)을 같은 모양으로 그린다.
// 글자(동물, 읽어 주는 이름, 표시 글)는 형식이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다.
// 색만으로 알리지 않는다.
//   고른 팀: 그림에서는 굵은 금빛 점선 고리, 줄에서는 굵은 금빛 점선 테두리. 고른 팀의 화살표는 굵게, 나머지는 흐리게.
//   줄에 선 팀: 그림의 점에 줄의 차례(번호)를 적는다. 그대로 두는 팀(끼워 넣기 판): 줄의 카드 아래에 굵은 받침.
//   이웃한 두 팀: 앞 팀이 이겼으면 체크 표시, 아니면 "거꾸로" 글과 점선 밑줄.
//   "끼워 넣기 자리 보기": 줄에 선 팀마다 고른 팀을 이겼는지 진 팀인지 글로 적고, 이긴 팀은 두 겹 테두리, 진 팀은 점선 테두리.
// 누르는 것은 click으로 받는다(그림의 점, 줄의 카드, 줄 아래의 자리). 글자판으로는 저마다 Enter와 빈칸 글쇠로 누른다.

const NS = 'http://www.w3.org/2000/svg';
/** 그림: 동그라미의 반지름, 점의 반지름, 바깥 여백 */
const RING = 200;
const DOT = 50;
const MARGIN = 14;
/** 점을 누르는 자리의 반지름(점보다 넓다) */
const DOT_HIT = DOT + 12;
/** 줄: 칸 하나의 너비와 줄의 높이들 */
const UNIT = 100;
const CARD_W = 88;
const CARD_H = 84;
const TAG_TOP = -52;
const MARK_Y = 122;
const GAP_TOP = 150;
const GAP_H = 78;
/** 화살촉이 놓이는 곳(이긴 팀에서 진 팀 쪽으로 이만큼) */
const HEAD_AT = 0.58;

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

function text(x, y, value, className, size = null) {
  const node = make('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central', ...(size ? { 'font-size': size } : {}) }, className);
  node.textContent = value;
  return node;
}

/** 팀 n개가 놓이는 자리: 맨 위에서 시계 방향으로 */
export function spotsOf(n) {
  return Array.from({ length: n }, (_, at) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * at) / n;
    return [RING * Math.cos(angle), RING * Math.sin(angle)];
  });
}

/** 누를 수 있는 것(그림의 점, 줄의 카드, 줄 아래 자리)을 글자판으로도 누를 수 있게 한다 */
function pressable(node, label, act, pressed = null) {
  node.setAttribute('tabindex', '0');
  node.setAttribute('role', 'button');
  node.setAttribute('aria-label', label);
  if (pressed !== null) node.setAttribute('aria-pressed', String(pressed));
  node.addEventListener('click', act);
  node.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    act();
  });
  return node;
}

/** 다시 그린 뒤 누르던 것에 글자판 초점을 돌려준다 */
function place(root, svg) {
  const key = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  root.replaceChildren(svg);
  if (key !== undefined) svg.querySelector(`[data-key="${key}"]`)?.focus?.();
}

/**
 * 그림: 동그라미 위의 팀과 화살표(이긴 팀 → 진 팀).
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   n        팀의 수
 *   beats    (a, b) → a가 b를 이겼는가
 *   faces    팀마다의 동물 글자
 *   picked   고른 팀(없으면 null). 그 팀의 화살표를 굵게, 나머지 화살표를 흐리게 그린다
 *   order    팀마다 줄의 차례(1부터, 줄에 없으면 0). 없으면 적지 않는다
 *   wins     팀마다 점 아래에 적을 글(이긴 수. "왜 그럴까?"). 없으면 적지 않는다
 *   label    (팀) → 읽어 주는 이름(누를 수 있는 판에서만)
 *   onTap    (팀) → 점을 눌렀을 때. 없으면 누를 수 없다
 *   small    작은 그림(처음 화면, 공책, 판 고르기)
 */
export function drawPicture(root, view) {
  const { n, beats, faces, picked = null, order = null, wins = null, small = false } = view;
  const live = typeof view.onTap === 'function';
  root.className = `lu-picture${small ? ' small' : ''}${live ? ' live' : ''}`;
  const half = RING + DOT + MARGIN + (wins ? 56 : 0);
  const svg = make('svg', { viewBox: `${-half} ${-half} ${2 * half} ${2 * half}`, preserveAspectRatio: 'xMidYMid meet' }, 'lu-svg');
  if (!live) svg.setAttribute('aria-hidden', 'true');
  const spots = spotsOf(n);
  const nodes = [];
  const width = small ? 9 : 5;
  // 화살표: 점 테두리에서 시작해 점 테두리에서 끝나고, 가운데쯤에 진 팀 쪽을 가리키는 화살촉
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      if (!beats(a, b)) continue;
      const [x1, y1] = spots[a];
      const [x2, y2] = spots[b];
      const length = Math.hypot(x2 - x1, y2 - y1);
      const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length];
      const near = DOT + 4;
      const from = [x1 + ux * near, y1 + uy * near];
      const to = [x2 - ux * near, y2 - uy * near];
      const mine = picked !== null && (a === picked || b === picked);
      const kind = picked === null ? '' : mine ? ' strong' : ' faint';
      const group = make('g', {}, `lu-arrow${kind}`);
      group.append(make('line', { x1: from[0], y1: from[1], x2: to[0], y2: to[1], 'stroke-width': mine ? width + 4 : width }));
      const head = small ? 34 : mine ? 30 : 24;
      const [hx, hy] = [from[0] + (to[0] - from[0]) * HEAD_AT, from[1] + (to[1] - from[1]) * HEAD_AT];
      const [px, py] = [-uy, ux];
      const points = [
        [hx + ux * head * 0.6, hy + uy * head * 0.6],
        [hx - ux * head * 0.4 + px * head * 0.45, hy - uy * head * 0.4 + py * head * 0.45],
        [hx - ux * head * 0.4 - px * head * 0.45, hy - uy * head * 0.4 - py * head * 0.45],
      ];
      group.append(make('polygon', { points: points.map((point) => point.join(',')).join(' ') }));
      nodes.push(group);
    }
  }
  // 점: 동물, 고른 팀의 고리, 줄의 차례, 이긴 수
  spots.forEach(([x, y], team) => {
    const placed = order ? order[team] : 0;
    if (picked === team) nodes.push(make('circle', { cx: x, cy: y, r: DOT + 11 }, 'lu-picked-ring'));
    nodes.push(make('circle', { cx: x, cy: y, r: DOT }, `lu-dot${placed > 0 ? ' placed' : ''}`));
    nodes.push(text(x, y + 4, faces[team], 'lu-face', small ? 70 : 64));
    if (placed > 0) {
      const [bx, by] = [x + DOT * 0.78, y - DOT * 0.78];
      nodes.push(make('circle', { cx: bx, cy: by, r: 17 }, 'lu-order'));
      nodes.push(text(bx, by + 1, String(placed), 'lu-order-no', 24));
    }
    if (wins) {
      const out = Math.hypot(x, y) || 1;
      nodes.push(text(x + (x / out) * (DOT + 34), y + (y / out) * (DOT + 34), wins[team], 'lu-wins', 46));
    }
  });
  if (live) {
    spots.forEach(([x, y], team) => {
      const hit = make('circle', { cx: x, cy: y, r: DOT_HIT }, 'lu-hit');
      hit.dataset.key = `dot-${team}`;
      nodes.push(pressable(hit, view.label(team), () => view.onTap(team), picked === team));
    });
  }
  svg.append(...nodes);
  place(root, svg);
}

/** 체크 표시(앞 팀이 바로 뒤 팀을 이겼다) */
function checkShape(x, y) {
  return make('path', { d: `M ${x - 22} ${y} L ${x - 7} ${y + 16} L ${x + 22} ${y - 18}` }, 'lu-check');
}

/**
 * 줄: 맨 앞(왼쪽)부터 선 팀의 카드, 이웃마다 체크 표시나 "거꾸로", 고른 팀이 있으면 그 아래에 설 수 있는 자리.
 * @param {HTMLElement} root
 * @param {object} view
 *   n        팀의 수(줄의 칸 수)
 *   line     선 팀들(맨 앞부터)
 *   faces    팀마다의 동물 글자
 *   marks    이웃마다 앞 팀이 이겼는가(line.length − 1개)
 *   back     "거꾸로" 글
 *   picked   고른 팀(없으면 null)
 *   locked   그대로 두는 팀들
 *   gaps     고른 팀이 설 수 있는 자리들(0이면 맨 앞, line.length면 맨 뒤). 없으면 자리를 그리지 않는다
 *   versus   줄에 선 팀마다 고른 팀을 이겼는가("끼워 넣기 자리 보기"). 없으면 적지 않는다
 *   tags     { win, lose } versus에 적는 글
 *   label    { card: (팀, 차례) → 이름, gap: (자리) → 이름 }(누를 수 있는 판에서만)
 *   onCard   (팀) → 줄의 카드를 눌렀을 때
 *   onGap    (자리) → 자리를 눌렀을 때
 *   small    작은 그림
 */
export function drawLine(root, view) {
  const { n, line, faces, marks = [], back = '', picked = null, locked = [], gaps = null, versus = null, tags = null, small = false } = view;
  const live = typeof view.onCard === 'function';
  root.className = `lu-line${small ? ' small' : ''}${live ? ' live' : ''}`;
  // 판의 줄은 도구의 글 자리를 늘 비워 둔다(도구를 켜고 끄거나 판이 끝나도 줄이 움직이지 않는다)
  const top = versus || !small ? TAG_TOP : 0;
  const bottom = small ? MARK_Y + 30 : GAP_TOP + GAP_H;
  const svg = make('svg', { viewBox: `0 ${top - 4} ${(n + 1) * UNIT} ${bottom - top + 8}`, preserveAspectRatio: 'xMidYMid meet' }, 'lu-svg');
  if (!live) svg.setAttribute('aria-hidden', 'true');
  const nodes = [];
  const centerOf = (at) => UNIT * (at + 1);
  // 빈 칸(줄의 길이를 보인다)
  for (let at = line.length; at < n; at++) nodes.push(make('rect', { x: centerOf(at) - CARD_W / 2, y: 0, width: CARD_W, height: CARD_H, rx: 14 }, 'lu-slot'));
  line.forEach((team, at) => {
    const x = centerOf(at);
    const fact = versus ? versus[at] : null;
    const kind = fact === null || fact === undefined ? '' : fact ? ' over' : ' under';
    if (picked === team) nodes.push(make('rect', { x: x - CARD_W / 2 - 7, y: -7, width: CARD_W + 14, height: CARD_H + 14, rx: 18 }, 'lu-card-picked'));
    nodes.push(make('rect', { x: x - CARD_W / 2, y: 0, width: CARD_W, height: CARD_H, rx: 14 }, `lu-card${kind}`));
    if (fact === true) nodes.push(make('rect', { x: x - CARD_W / 2 + 6, y: 6, width: CARD_W - 12, height: CARD_H - 12, rx: 10 }, 'lu-card-inner'));
    nodes.push(text(x, CARD_H / 2 + 4, faces[team], 'lu-face', small ? 66 : 60));
    if (locked.includes(team)) nodes.push(make('rect', { x: x - CARD_W / 2 + 4, y: CARD_H + 4, width: CARD_W - 8, height: 10, rx: 5 }, 'lu-base'));
    if (kind && tags) nodes.push(text(x, TAG_TOP + 22, fact ? tags.win : tags.lose, `lu-tag${kind}`, 30));
  });
  // 이웃마다: 체크 표시나 "거꾸로"
  marks.forEach((ok, at) => {
    const x = UNIT * (at + 1.5);
    if (ok) nodes.push(checkShape(x, MARK_Y));
    else {
      nodes.push(text(x, MARK_Y, back, 'lu-back', small ? 34 : 30));
      nodes.push(make('line', { x1: x - 44, y1: MARK_Y + 22, x2: x + 44, y2: MARK_Y + 22 }, 'lu-back-line'));
    }
  });
  // 고른 팀이 설 수 있는 자리
  if (gaps && !small) {
    for (const spot of gaps) {
      // 줄이 비어 있으면 첫 칸 아래에 둔다
      const x = line.length === 0 ? UNIT : UNIT * (spot + 0.5);
      const group = make('g', {}, 'lu-gap');
      group.append(make('rect', { x: x - UNIT / 2 + 4, y: GAP_TOP, width: UNIT - 8, height: GAP_H, rx: 12 }));
      group.append(make('polygon', { points: `${x},${GAP_TOP + 14} ${x - 20},${GAP_TOP + 46} ${x + 20},${GAP_TOP + 46}` }, 'lu-gap-head'));
      group.append(make('line', { x1: x, y1: GAP_TOP - 4, x2: x, y2: GAP_TOP + 14 }, 'lu-gap-stem'));
      group.dataset.key = `gap-${spot}`;
      if (typeof view.onGap === 'function') pressable(group, view.label.gap(spot), () => view.onGap(spot));
      nodes.push(group);
    }
  }
  // 카드를 누르는 자리
  if (live) {
    line.forEach((team, at) => {
      const hit = make('rect', { x: centerOf(at) - UNIT / 2, y: -8, width: UNIT, height: CARD_H + 24 }, 'lu-hit');
      hit.dataset.key = `card-${team}`;
      nodes.push(pressable(hit, view.label.card(team, at), () => view.onCard(team), picked === team));
    });
  }
  svg.append(...nodes);
  place(root, svg);
}

/**
 * 동물 글자만 늘어놓은 작은 줄(찾은 줄, 직접 만들기의 선생님 줄).
 * @param {string[]} faces 줄의 차례대로
 * @param {string} label 읽어 주는 이름
 */
export function faceRow(faces, label = '') {
  const row = el('span', 'lu-row');
  if (label) row.setAttribute('aria-label', label);
  for (const face of faces) row.append(el('span', 'lu-row-face', face));
  return row;
}

/**
 * 그림 하나를 담은 새 조각("왜 그럴까?", 풀이, 직접 만들기의 선생님 그림).
 * @param {((root: HTMLElement) => void)[]} draws 그릴 것들(위에서 아래로)
 * @param {string} note 아래에 붙이는 글
 */
export function figureCard(draws, note) {
  const card = el('div', 'lu-card-figure');
  for (const draw of draws) {
    const holder = el('div');
    draw(holder);
    card.append(holder);
  }
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
