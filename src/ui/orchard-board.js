// 몇 줄에 몇 개씩의 밭을 그린다: 격자점, 심은 나무, 세는 줄(나무가 꼭 정한 수만큼 선 줄), 세지 않는 줄(나무가 더 많이 선 줄),
// "줄 그어 보기"로 고른 점과 그 두 점을 지나는 곧은 줄, "왜 그럴까?"의 나무마다 적은 수와 짚은 줄.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다. 판에 적는 것은 수뿐이다).
// 색만으로 알리지 않는다.
//   나무는 갈색 줄기와 초록 둥근 잎(빈 점은 작은 회색 점), 세는 줄은 굵은 초록 실선, 세지 않는 줄은 가는 회색 점선이다.
//   "줄 그어 보기"의 줄은 밭 끝에서 끝까지 긋는 주황 긴 점선, 고른 점은 굵은 주황 고리, 그 줄이 지나는 점은 가는 주황 고리다.
//   "왜 그럴까?"에서 짚은 줄은 노란 띠를 두른 굵은 선이다.
// 점 하나의 자리는 그림 단위로 10이고, 누르는 자리는 점을 가운데에 둔 10×10 네모 전체다. 줄은 누르는 것을 막지 않는다.
const NS = 'http://www.w3.org/2000/svg';
const UNIT = 10; // 이웃한 점 사이
const PAD = 5; // 밭 둘레의 여백(가장자리 점의 누르는 자리가 다 들어가게)
const OVERHANG = 3.2; // 줄을 끝 나무 너머로 더 긋는 길이
const TREE_R = 2.7;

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

/** 점의 그림 자리 */
const spot = (w, point) => [(point % w) * UNIT, Math.floor(point / w) * UNIT];

/** 점들을 지나는 선분: 첫 점과 끝 점에서 조금 더 나간다. 밭의 여백 밖으로는 나가지 않는다 */
function segment(w, h, points, overhang) {
  const [x1, y1] = spot(w, points[0]);
  const [x2, y2] = spot(w, points[points.length - 1]);
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  // 여백 안에서 갈 수 있는 길이만큼만 더 나간다
  const room = (x, y, sx, sy) => {
    const lo = -PAD + 0.6;
    const hiX = (w - 1) * UNIT + PAD - 0.6;
    const hiY = (h - 1) * UNIT + PAD - 0.6;
    let t = overhang;
    if (sx > 0) t = Math.min(t, (hiX - x) / sx);
    if (sx < 0) t = Math.min(t, (lo - x) / sx);
    if (sy > 0) t = Math.min(t, (hiY - y) / sy);
    if (sy < 0) t = Math.min(t, (lo - y) / sy);
    return Math.max(0, t);
  };
  const a = room(x1, y1, -ux, -uy);
  const b = room(x2, y2, ux, uy);
  return { x1: x1 - ux * a, y1: y1 - uy * a, x2: x2 + ux * b, y2: y2 + uy * b };
}

/** 나무 한 그루: 줄기와 둥근 잎 */
function tree(x, y, scale = 1) {
  const group = make('g', {}, 'or-tree');
  group.append(make('rect', { x: x - 0.55 * scale, y: y + 0.4 * scale, width: 1.1 * scale, height: 2.6 * scale, rx: 0.3 }, 'or-trunk'));
  group.append(make('circle', { cx: x, cy: y - 0.3 * scale, r: TREE_R * scale }, 'or-crown'));
  return group;
}

/**
 * 밭을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   w, h      가로·세로 점의 수
 *   planted   나무를 심은 점들
 *   rows      { counted, over } 세는 줄과 세지 않는 줄(줄마다 on: 그 줄에 선 나무). 없으면 줄을 긋지 않는다
 *   probe     { picks: 고른 점(하나나 둘), line: 두 점을 지나는 곧은 줄(밭의 점 모두) | null } "줄 그어 보기"
 *   numbers   나무마다 적을 수(planted와 같은 차례). 없으면 적지 않는다
 *   marks     짚을 줄들(줄마다 점 번호). "왜 그럴까?"에서 쓴다
 *   labels    { board, point(점 번호, 나무가 있는가) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onTap     (점 번호) → 점을 눌렀을 때. 없으면 누를 수 없다
 *   small     작은 그림으로 그린다
 */
export function drawBoard(root, view) {
  const { w, h, planted = [], rows = null, probe = null, numbers = null, marks = [], small = false } = view;
  const live = Boolean(view.onTap);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.point : undefined;
  root.className = `or-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const svg = make('svg', { viewBox: `${-PAD} ${-PAD} ${(w - 1) * UNIT + 2 * PAD} ${(h - 1) * UNIT + 2 * PAD}`, preserveAspectRatio: 'xMidYMid meet' }, 'or-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  // 밭의 바탕
  svg.append(make('rect', { x: -PAD + 0.3, y: -PAD + 0.3, width: (w - 1) * UNIT + 2 * PAD - 0.6, height: (h - 1) * UNIT + 2 * PAD - 0.6, rx: 2 }, 'or-field'));
  // 빈 점
  const here = new Set(planted);
  for (let point = 0; point < w * h; point++) {
    if (here.has(point)) continue;
    const [x, y] = spot(w, point);
    svg.append(make('circle', { cx: x, cy: y, r: 0.9 }, 'or-dot'));
  }
  // 짚은 줄(노란 띠), 세지 않는 줄(회색 점선), 세는 줄(초록 실선)
  for (const points of marks) svg.append(make('line', segment(w, h, points, OVERHANG + 0.6), 'or-mark'));
  for (const line of rows?.over ?? []) svg.append(make('line', segment(w, h, line.on, OVERHANG), 'or-over'));
  for (const line of rows?.counted ?? []) svg.append(make('line', segment(w, h, line.on, OVERHANG), 'or-row'));
  // 줄 그어 보기: 밭 끝에서 끝까지
  if (probe?.line) {
    svg.append(make('line', segment(w, h, probe.line.points, PAD), 'or-probe'));
    for (const point of probe.line.points) {
      const [x, y] = spot(w, point);
      svg.append(make('circle', { cx: x, cy: y, r: 3.9 }, 'or-on-probe'));
    }
  }
  // 나무
  planted.forEach((point, index) => {
    const [x, y] = spot(w, point);
    // 작은 그림에서는 나무를 조금 작게 그려 줄이 잘 보이게 한다
    svg.append(tree(x, y, small ? 0.8 : 1));
    if (numbers) {
      const text = make('text', { x, y: y - 0.2, 'font-size': 3.6 }, 'or-number');
      text.textContent = String(numbers[index]);
      svg.append(text);
    }
  });
  for (const point of probe?.picks ?? []) {
    const [x, y] = spot(w, point);
    svg.append(make('circle', { cx: x, cy: y, r: 4.3 }, 'or-pick'));
  }

  // 누르는 자리: 점마다 10×10 네모(맨 위에 둔다)
  if (live) {
    for (let point = 0; point < w * h; point++) {
      const [x, y] = spot(w, point);
      const hit = make('rect', { x: x - UNIT / 2, y: y - UNIT / 2, width: UNIT, height: UNIT, 'data-point': point, tabindex: 0, role: 'button' }, 'or-hit');
      if (view.labels?.point) hit.setAttribute('aria-label', view.labels.point(point, here.has(point)));
      svg.append(hit);
    }
    svg.addEventListener('click', (event) => {
      const node = event.target.closest?.('[data-point]');
      if (node) view.onTap(Number(node.dataset.point));
    });
    // 글자판으로도 누를 수 있다.
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const node = event.target.closest?.('[data-point]');
      if (!node) return;
      event.preventDefault();
      view.onTap(Number(node.dataset.point));
    });
  }
  root.replaceChildren(svg);
  if (focused !== undefined) svg.querySelector(`[data-point="${focused}"]`)?.focus?.();
}

/**
 * 밭 하나를 담은 그림 조각(풀이, "왜 그럴까?", 직접 만들기의 그림). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이다.
 */
export function boardCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'or-card big' : mid ? 'or-card mid' : 'or-card');
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/** 표 하나(나무 수마다 가장 많은 줄)를 그린다. rows는 [{ name, value }] */
export function drawTable(body, rows) {
  body.replaceChildren(
    ...rows.map((row) => {
      const tr = document.createElement('tr');
      tr.append(el('th', '', row.name), el('td', '', row.value));
      return tr;
    }),
  );
}
