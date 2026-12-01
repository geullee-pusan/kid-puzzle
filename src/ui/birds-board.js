// 새 모으기의 판을 그린다: 한 줄로 선 나무들(나무마다 아래에 번호), 나무에 앉은 새들과 새의 수.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 나무 한 그루의 세로 띠 전체가 누르는 자리다(같은 나무의 새는 모두 같아서 나무를 누르면 새 한 마리를 고른다).
// 색만으로 알리지 않는다.
//   고른 새는 나무 위로 떠 있고 점선 테두리, 그 나무는 굵은 금빛 테두리, 갈 수 있는 나무와 둘째 새를 고를 나무는 금빛 점선 테두리다.
//   한 번의 첫째 걸음으로 막 날아간 새는 점선 테두리를 두르고, 날아간 길은 화살표와 칸 수로 그린다. 그림의 옮기기도 화살표다.
//   정해 둔 나무에는 깃발을 꽂는다. 모인 나무(그림)는 두 겹 굵은 점선 테두리다.
//   "번호 더하기"를 켜면 나무 번호 아래에 점선 네모를 그리고, 새가 모두 그 나무에 앉을 때의 번호의 합을 적는다.

const NS = 'http://www.w3.org/2000/svg';
const COL = 120; // 나무 한 그루의 띠 너비
const HEIGHT = 640; // 그림 높이
const CROWN_Y = 270; // 나무 갓의 가운데
const CROWN_RX = 56;
const CROWN_RY = 140;
const GROUND = 470; // 땅
const NUMBER_Y = 516; // 나무 번호의 가운데
const IF_Y = 568; // 점선 네모의 윗변
const BIRD_ROWS = 5; // 갓 하나에 앉는 줄 수(줄마다 두 마리)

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

/** 나무의 가운데 x */
export const centerOf = (tree) => tree * COL + COL / 2;

/** 그림 한 장의 너비 */
export const widthOf = (n) => n * COL;

/** 그림의 높이와 나무 띠 너비(누르는 자리의 크기를 테스트가 잰다) */
export const SIZES = { COL, HEIGHT };

/** 새 한 마리(옆에서 본 작은 새. 오른쪽을 본다) */
function bird(x, y, className) {
  const group = make('g', {}, className);
  group.append(make('path', { d: `M${x - 12},${y - 2}L${x - 26},${y - 10}L${x - 24},${y + 5}Z` }, 'bd-tail'));
  group.append(make('ellipse', { cx: x, cy: y, rx: 16, ry: 11 }, 'bd-body'));
  group.append(make('circle', { cx: x + 12, cy: y - 9, r: 8 }, 'bd-body'));
  group.append(make('path', { d: `M${x + 19},${y - 12}L${x + 27},${y - 8}L${x + 19},${y - 5}Z` }, 'bd-beak'));
  group.append(make('path', { d: `M${x - 8},${y - 1}Q${x},${y + 8} ${x + 7},${y - 1}` }, 'bd-wing'));
  group.append(make('circle', { cx: x + 14, cy: y - 11, r: 2.2 }, 'bd-eye'));
  return group;
}

/** 갓 안에서 새가 앉는 자리(아래에서 위로, 줄마다 두 마리) */
function seatOf(tree, index) {
  const row = Math.floor(index / 2);
  const side = index % 2 === 0 ? -1 : 1;
  return { x: centerOf(tree) + side * 25, y: CROWN_Y + CROWN_RY - 40 - row * 50 };
}

/** 화살표가 올라가는 높이(멀리 날수록 높다) */
const liftOf = (from, to) => 30 + 11 * Math.abs(to - from);

/** 한 나무에서 다른 나무로 가는 화살표(위로 둥글게. 멀수록 높다) */
function arrow(from, to, className = 'bd-arrow') {
  const a = centerOf(from);
  const b = centerOf(to);
  const base = CROWN_Y - CROWN_RY + 6;
  const lift = liftOf(from, to);
  const mid = (a + b) / 2;
  const dir = Math.sign(b - a);
  const ex = b - dir * 10;
  const ey = base;
  // 끝에서의 방향: 곡선의 조절점(mid, base - 2 × lift)에서 끝으로
  const span = Math.hypot(ex - mid, 2 * lift);
  const ux = (ex - mid) / span;
  const uy = (2 * lift) / span;
  const head = 26;
  const wing = 14;
  const d = `M${a + dir * 10},${base}Q${mid},${base - 2 * lift} ${ex},${ey}M${ex - ux * head - uy * wing},${ey - uy * head + ux * wing}L${ex},${ey}L${ex - ux * head + uy * wing},${ey - uy * head - ux * wing}`;
  return make('path', { d }, className);
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   n, birds   나무 수와 나무마다의 새 수
 *   target     깃발을 꽂을 정해 둔 나무(없으면 null)
 *   lifted     새 한 마리를 고른 나무(없으면 null)
 *   targets    점선 테두리로 짚을 나무들(갈 수 있는 나무, 또는 둘째 새를 고를 나무)
 *   fresh      한 번의 첫째 걸음으로 막 날아간 새가 앉은 나무(없으면 null)
 *   flight     그 첫째 걸음 [나간 나무, 들어간 나무](없으면 null). 화살표와 칸 수로 그린다
 *   arrows     그림에 그릴 옮기기들([나간 나무, 들어간 나무])
 *   ring       굵은 점선 테두리로 짚을 나무(그림에서 모일 나무를 보인다. 없으면 null)
 *   sumOn      나무 번호 아래에 새가 모두 그 나무에 앉을 때의 번호의 합을 적는다
 *   labels     { board, tree(나무 번호, 새 수) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onTree     (나무, 0부터) → 나무를 눌렀을 때. 없으면 누를 수 없다
 *   small      작은 그림으로 그린다
 */
export function drawRow(root, view) {
  const { n, birds, target = null, lifted = null, targets = [], fresh = null, flight = null, arrows = [], ring = null, sumOn = false, small = false } = view;
  const live = Boolean(view.onTree);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  root.className = `bd-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const width = widthOf(n);
  // 누를 수 있는 판은 도구를 켜고 꺼도 크기가 바뀌지 않게 점선 칸 자리를 늘 둔다
  const height = sumOn || live ? HEIGHT : IF_Y;
  const svg = make('svg', { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMid meet' }, 'bd-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  svg.append(make('line', { x1: 0, y1: GROUND, x2: width, y2: GROUND }, 'bd-ground'));
  const total = birds.reduce((sum, value) => sum + value, 0);
  const marks = new Set(targets);
  for (let tree = 0; tree < n; tree++) {
    const x = centerOf(tree);
    const group = make('g', { 'data-tree': tree, 'data-key': `tree-${tree}` }, 'bd-tree');
    // 누르는 자리: 나무 한 그루의 세로 띠 전체
    group.append(make('rect', { x: tree * COL + 2, y: 0, width: COL - 4, height }, 'bd-col'));
    group.append(make('rect', { x: x - 11, y: CROWN_Y + CROWN_RY - 20, width: 22, height: GROUND - CROWN_Y - CROWN_RY + 20 }, 'bd-trunk'));
    group.append(make('ellipse', { cx: x, cy: CROWN_Y, rx: CROWN_RX, ry: CROWN_RY }, 'bd-crown'));
    const count = birds[tree];
    const sitting = lifted === tree ? count - 1 : count;
    for (let index = 0; index < sitting; index++) {
      const seat = seatOf(tree, Math.min(index, 2 * BIRD_ROWS - 1));
      const isFresh = fresh === tree && index === sitting - 1;
      group.append(bird(seat.x, seat.y, isFresh ? 'bd-bird fresh' : 'bd-bird'));
    }
    if (lifted === tree) group.append(bird(x, CROWN_Y - CROWN_RY - 26, 'bd-bird lifted'));
    // 새가 둘 이상이면 갓 오른쪽 위에 수를 적는다(테두리와 겹치지 않게 띠 안쪽에)
    if (count >= 2) {
      const many = make('text', { x: x + 32, y: CROWN_Y - CROWN_RY - 6, 'text-anchor': 'middle' }, 'bd-many');
      many.textContent = String(count);
      group.append(many);
    }
    group.append(make('circle', { cx: x, cy: NUMBER_Y, r: 32 }, 'bd-plate'));
    const number = make('text', { x, y: NUMBER_Y + 15, 'text-anchor': 'middle' }, 'bd-number');
    number.textContent = String(tree + 1);
    group.append(number);
    if (sumOn) {
      group.append(make('rect', { x: x - 46, y: IF_Y, width: 92, height: 60, rx: 10 }, 'bd-if'));
      const value = make('text', { x, y: IF_Y + 44, 'text-anchor': 'middle' }, 'bd-if-value');
      value.textContent = String(total * (tree + 1));
      group.append(value);
    }
    if (live) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      if (view.labels) group.setAttribute('aria-label', view.labels.tree(tree + 1, count));
    }
    svg.append(group);
    if (target === tree) {
      const top = CROWN_Y - CROWN_RY;
      svg.append(make('line', { x1: x, y1: top + 4, x2: x, y2: top - 86 }, 'bd-pole'));
      svg.append(make('path', { d: `M${x},${top - 86}L${x + 46},${top - 70}L${x},${top - 54}Z` }, 'bd-flag'));
    }
    const box = { x: tree * COL + 4, y: 4, width: COL - 8, height: height - 8, rx: 16 };
    if (lifted === tree) svg.append(make('rect', box, 'bd-from'));
    if (marks.has(tree)) svg.append(make('rect', box, 'bd-target'));
    if (ring === tree) svg.append(make('rect', { ...box, x: box.x + 4, y: box.y + 4, width: box.width - 8, height: box.height - 8 }, 'bd-ring'));
  }
  for (const [from, to] of arrows) svg.append(arrow(from, to));
  if (flight) {
    svg.append(arrow(flight[0], flight[1], 'bd-arrow flight'));
    const mid = (centerOf(flight[0]) + centerOf(flight[1])) / 2;
    const top = CROWN_Y - CROWN_RY + 6 - liftOf(flight[0], flight[1]);
    svg.append(make('circle', { cx: mid, cy: top, r: 24 }, 'bd-far-plate'));
    const far = make('text', { x: mid, y: top + 11, 'text-anchor': 'middle' }, 'bd-far');
    far.textContent = String(Math.abs(flight[1] - flight[0]));
    svg.append(far);
  }

  if (live) {
    const press = (node) => view.onTree(Number(node.dataset.tree));
    svg.addEventListener('click', (event) => {
      const node = event.target.closest?.('[data-tree]');
      if (node) press(node);
    });
    // 글자판으로도 누를 수 있다.
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const node = event.target.closest?.('[data-tree]');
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
export function rowCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'bd-card big' : mid ? 'bd-card mid' : 'bd-card');
  const picture = el('div');
  card.append(picture);
  drawRow(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
