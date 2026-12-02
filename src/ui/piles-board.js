// 있는 만큼 받기의 판을 그린다: 나란히 놓인 그릇(아래에 이름 가, 나, 다, 라), 그릇마다 쌓인 구슬과 그 수.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 구슬은 한 줄에 다섯 개씩 아래에서 위로 쌓고, 열 개(두 줄)마다 틈을 조금 더 둔다. 그래서 세지 않아도 다섯, 열이 보인다. 수도 위에 적는다.
// 그릇 하나의 세로 띠 전체가 누르는 자리다.
// 색만으로 알리지 않는다.
//   주는 그릇은 굵은 금빛 테두리, 받을 수 있는 그릇은 금빛 점선 테두리다. 방금 받은 구슬은 점선 테두리를 두른다.
//   방금 옮긴 길은 화살표와 옮긴 구슬 수(＋n)로 그린다. 그림의 옮기기도 화살표다. 똑같아진 그릇(그림)은 두 겹 굵은 점선 테두리다.
// 그림 이름은 pl-로 시작한다.

const NS = 'http://www.w3.org/2000/svg';
const COL = 150; // 그릇 하나의 띠 너비
const PER_ROW = 5; // 한 줄의 구슬 수
const GAP = 24; // 구슬 사이
const R = 10; // 구슬 반지름
const TEN_GAP = 8; // 열 개마다 더 두는 틈
const ARROW_BAND = 96; // 맨 위: 화살표와 옮긴 수
const COUNT_BAND = 52; // 그다음: 그릇의 구슬 수
const BOWL_H = 56; // 그릇 높이
const NAME_BAND = 70; // 맨 아래: 그릇 이름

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

/** 그릇의 가운데 x */
export const centerOf = (bowl) => bowl * COL + COL / 2;

/** 구슬이 total개까지 쌓일 때 구슬 더미의 높이 */
export function pileHeight(total) {
  const rows = Math.max(1, Math.ceil(total / PER_ROW));
  return rows * GAP + Math.floor((rows - 1) / 2) * TEN_GAP + 8;
}

/** 그림 한 장의 너비와 높이(구슬이 모두 한 그릇에 모여도 들어가게 잡는다) */
export function sizeOf(bowls, total) {
  return [bowls * COL, ARROW_BAND + COUNT_BAND + pileHeight(total) + BOWL_H + NAME_BAND];
}

/** 띠 너비(누르는 자리의 크기를 테스트가 잰다) */
export const SIZES = { COL };

/** 구슬 하나의 자리(index는 0부터, 아래에서 위로) */
function seatOf(bowl, index, rim) {
  const row = Math.floor(index / PER_ROW);
  const col = index % PER_ROW;
  return { x: centerOf(bowl) - ((PER_ROW - 1) * GAP) / 2 + col * GAP, y: rim - R - 2 - row * GAP - Math.floor(row / 2) * TEN_GAP };
}

/** 한 그릇에서 다른 그릇으로 가는 화살표(맨 위 띠에서 둥글게) */
function arrow(from, to, className = 'pl-arrow') {
  const a = centerOf(from);
  const b = centerOf(to);
  const base = ARROW_BAND - 6;
  const lift = 26 + 8 * Math.abs(to - from);
  const mid = (a + b) / 2;
  const dir = Math.sign(b - a);
  const ex = b - dir * 8;
  const span = Math.hypot(ex - mid, 2 * lift);
  const ux = (ex - mid) / span;
  const uy = (2 * lift) / span;
  const head = 22;
  const wing = 12;
  const d = `M${a + dir * 8},${base}Q${mid},${base - 2 * lift} ${ex},${base}M${ex - ux * head - uy * wing},${base - uy * head + ux * wing}L${ex},${base}L${ex - ux * head + uy * wing},${base - uy * head - ux * wing}`;
  return { path: make('path', { d }, className), top: { x: mid, y: base - lift } };
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   heaps      그릇마다 구슬 수
 *   total      판의 높이를 정하는 구슬 수(없으면 지금 구슬 수의 합). 판 하나에서는 늘 같아서 판의 크기가 바뀌지 않는다
 *   names      그릇 이름들(가, 나, 다, 라)
 *   lifted     주는 그릇으로 고른 그릇(없으면 null)
 *   targets    점선 테두리로 짚을 받을 수 있는 그릇들
 *   last       방금 한 옮기기 { move: [주는 그릇, 받는 그릇], n: 옮긴 구슬 수 }(없으면 null). 화살표와 ＋n, 받은 구슬의 점선으로 그린다
 *   arrows     그림에 그릴 옮기기들([주는 그릇, 받는 그릇])
 *   ring       똑같아진 그릇들을 두 겹 점선 테두리로 짚는다
 *   labels     { board, bowl(이름, 구슬 수) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onBowl     (그릇, 0부터) → 그릇을 눌렀을 때. 없으면 누를 수 없다
 *   counts     false면 구슬 수를 적지 않는다(빈 판 그림)
 *   small      작은 그림으로 그린다
 */
export function drawPiles(root, view) {
  const { heaps, names = [], lifted = null, targets = [], last = null, arrows = [], ring = false, counts = true, small = false } = view;
  const total = view.total ?? heaps.reduce((sum, value) => sum + value, 0);
  const live = Boolean(view.onBowl);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  root.className = `pl-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const [width, height] = sizeOf(heaps.length, total);
  const svg = make('svg', { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMid meet' }, 'pl-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  const rim = ARROW_BAND + COUNT_BAND + pileHeight(total); // 그릇 윗가장자리
  const marks = new Set(targets);
  const fresh = last ? last.move[1] : null;
  for (let bowl = 0; bowl < heaps.length; bowl++) {
    const x = centerOf(bowl);
    const group = make('g', { 'data-bowl': bowl, 'data-key': `bowl-${bowl}` }, 'pl-bowl');
    // 누르는 자리: 그릇 하나의 세로 띠 전체
    group.append(make('rect', { x: bowl * COL + 2, y: 0, width: COL - 4, height }, 'pl-col'));
    const count = heaps[bowl];
    for (let index = 0; index < count; index++) {
      const seat = seatOf(bowl, index, rim);
      const isFresh = fresh === bowl && index >= count - last.n;
      group.append(make('circle', { cx: seat.x, cy: seat.y, r: R }, isFresh ? 'pl-marble fresh' : 'pl-marble'));
      group.append(make('circle', { cx: seat.x - 3, cy: seat.y - 3, r: 3 }, 'pl-shine'));
    }
    // 그릇: 윗가장자리가 곧고 아래가 둥근 사발
    group.append(make('path', { d: `M${x - 66},${rim}L${x + 66},${rim}Q${x + 60},${rim + BOWL_H} ${x},${rim + BOWL_H}Q${x - 60},${rim + BOWL_H} ${x - 66},${rim}Z` }, 'pl-dish'));
    const number = make('text', { x, y: ARROW_BAND + COUNT_BAND - 12, 'text-anchor': 'middle' }, 'pl-count');
    number.textContent = String(count);
    if (counts) group.append(number);
    const nameY = rim + BOWL_H + NAME_BAND / 2;
    group.append(make('circle', { cx: x, cy: nameY, r: 27 }, 'pl-plate'));
    const name = make('text', { x, y: nameY + 12, 'text-anchor': 'middle' }, 'pl-name');
    name.textContent = names[bowl] ?? '';
    group.append(name);
    if (live) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      if (view.labels) group.setAttribute('aria-label', view.labels.bowl(names[bowl] ?? '', count));
    }
    svg.append(group);
    const box = { x: bowl * COL + 4, y: ARROW_BAND - 2, width: COL - 8, height: height - ARROW_BAND - 2, rx: 16 };
    if (lifted === bowl) svg.append(make('rect', box, 'pl-from'));
    if (marks.has(bowl)) svg.append(make('rect', box, 'pl-target'));
    if (ring) svg.append(make('rect', { ...box, x: box.x + 5, y: box.y + 5, width: box.width - 10, height: box.height - 10 }, 'pl-ring'));
  }
  for (const [from, to] of arrows) svg.append(arrow(from, to).path);
  if (last) {
    const drawn = arrow(last.move[0], last.move[1], 'pl-arrow last');
    svg.append(drawn.path);
    svg.append(make('rect', { x: drawn.top.x - 36, y: drawn.top.y - 22, width: 72, height: 44, rx: 22 }, 'pl-moved-plate'));
    const moved = make('text', { x: drawn.top.x, y: drawn.top.y + 11, 'text-anchor': 'middle' }, 'pl-moved');
    moved.textContent = `+${last.n}`;
    svg.append(moved);
  }

  if (live) {
    const press = (node) => view.onBowl(Number(node.dataset.bowl));
    svg.addEventListener('click', (event) => {
      const node = event.target.closest?.('[data-bowl]');
      if (node) press(node);
    });
    // 글자판으로도 누를 수 있다.
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const node = event.target.closest?.('[data-bowl]');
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
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이 들어간다.
 */
export function pileCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'pl-card big' : mid ? 'pl-card mid' : 'pl-card');
  const picture = el('div');
  card.append(picture);
  drawPiles(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
