// 점 지워 네모 없애기의 점 판을 그린다: 흐린 금, 남은 점, 지운 점(빈 점선 고리), 처음부터 빠진 자리(작은 ×),
// 아직 남은 정사각형 하나(굵은 주황 테두리와 꼭짓점의 고리), "점마다 정사각형 수 보기"의 수, "왜 그럴까?"에서 짚은 정사각형(노란 띠).
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다. 판에 적는 것은 수뿐이다).
// 색만으로 알리지 않는다: 지운 점은 속이 빈 점선 고리, 빠진 자리는 ×, 보이는 정사각형은 굵은 선과 꼭짓점 고리, 짚은 정사각형은 넓은 띠다.
// 점 하나의 자리는 그림 단위로 10이고, 누르는 자리는 점을 가운데에 둔 10×10 네모 전체다. 선과 수는 누르는 것을 막지 않는다.
const NS = 'http://www.w3.org/2000/svg';
const UNIT = 10; // 이웃한 점 사이
const PAD = 5; // 판 둘레의 여백(가장자리 점의 누르는 자리가 다 들어가게)
const DOT_R = 1.5;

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
const spot = (n, point) => [(point % n) * UNIT, Math.floor(point / n) * UNIT];

/** 정사각형(꼭짓점 넷, 도는 차례대로)의 테두리. inset만큼 변을 안쪽으로 들인다(짚은 정사각형끼리 변이 겹쳐도 따로 보이게) */
function outline(n, corners, inset = 0) {
  const xy = corners.map((point) => spot(n, point));
  const cx = xy.reduce((sum, [x]) => sum + x, 0) / 4;
  const cy = xy.reduce((sum, [, y]) => sum + y, 0) / 4;
  return xy
    .map(([x, y]) => {
      const len = Math.hypot(cx - x, cy - y) || 1;
      const move = inset * Math.SQRT2;
      return `${x + ((cx - x) / len) * move},${y + ((cy - y) / len) * move}`;
    })
    .join(' ');
}
/** 짚은 정사각형의 변을 들이는 만큼 */
const MARK_INSET = 1.0;

/**
 * 점 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   n         가로와 세로 점의 수
 *   holes     처음부터 빠진 자리
 *   removed   지운 점
 *   show      보이는 정사각형 하나(꼭짓점 넷, 도는 차례대로) | null
 *   numbers   점 번호 → 수(남은 점마다 그 점을 쓰는 남은 정사각형의 수). 없으면 적지 않는다
 *   marks     짚을 정사각형들(꼭짓점 넷씩). "왜 그럴까?"에서 쓴다
 *   labels    { board, point(점 번호, 지웠는가) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onTap     (점 번호) → 점을 눌렀을 때. 없으면 누를 수 없다. 빠진 자리는 누를 수 없다
 *   small     작은 그림으로 그린다
 */
export function drawBoard(root, view) {
  const { n, holes = [], removed = [], show = null, numbers = null, marks = [], small = false } = view;
  const live = Boolean(view.onTap);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.point : undefined;
  root.className = `nq-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const span = (n - 1) * UNIT + 2 * PAD;
  const svg = make('svg', { viewBox: `${-PAD} ${-PAD} ${span} ${span}`, preserveAspectRatio: 'xMidYMid meet' }, 'nq-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  // 판의 바탕과 흐린 금
  svg.append(make('rect', { x: -PAD + 0.3, y: -PAD + 0.3, width: span - 0.6, height: span - 0.6, rx: 2 }, 'nq-field'));
  for (let i = 0; i < n; i++) {
    svg.append(make('line', { x1: 0, y1: i * UNIT, x2: (n - 1) * UNIT, y2: i * UNIT }, 'nq-grid'));
    svg.append(make('line', { x1: i * UNIT, y1: 0, x2: i * UNIT, y2: (n - 1) * UNIT }, 'nq-grid'));
  }
  // 짚은 정사각형(노란 띠)과 보이는 정사각형(굵은 주황 테두리)
  for (const corners of marks) svg.append(make('polygon', { points: outline(n, corners, MARK_INSET) }, 'nq-mark'));
  if (show) svg.append(make('polygon', { points: outline(n, show) }, 'nq-show'));

  const gone = new Set(holes);
  const off = new Set(removed);
  for (let point = 0; point < n * n; point++) {
    const [x, y] = spot(n, point);
    if (gone.has(point)) {
      // 처음부터 빠진 자리: 작은 ×
      svg.append(make('path', { d: `M${x - 1.3},${y - 1.3}L${x + 1.3},${y + 1.3}M${x + 1.3},${y - 1.3}L${x - 1.3},${y + 1.3}` }, 'nq-hole'));
    } else if (off.has(point)) {
      // 지운 점: 속이 빈 점선 고리
      svg.append(make('circle', { cx: x, cy: y, r: 1.9 }, 'nq-gone'));
    } else svg.append(make('circle', { cx: x, cy: y, r: DOT_R }, 'nq-dot'));
  }
  if (show) {
    for (const point of show) {
      const [x, y] = spot(n, point);
      svg.append(make('circle', { cx: x, cy: y, r: 2.6 }, 'nq-corner'));
    }
  }
  // 점마다 정사각형 수: 점 위에 흰 동그라미와 수
  if (numbers) {
    for (const [point, value] of numbers) {
      const [x, y] = spot(n, point);
      svg.append(make('circle', { cx: x, cy: y, r: 2.9 }, value > 0 ? 'nq-num-bg busy' : 'nq-num-bg'));
      const text = make('text', { x, y: y + 0.15, 'font-size': 3.6 }, 'nq-number');
      text.textContent = String(value);
      svg.append(text);
    }
  }

  // 누르는 자리: 빠진 자리가 아닌 점마다 10×10 네모(맨 위에 둔다)
  if (live) {
    for (let point = 0; point < n * n; point++) {
      if (gone.has(point)) continue;
      const [x, y] = spot(n, point);
      const hit = make('rect', { x: x - UNIT / 2, y: y - UNIT / 2, width: UNIT, height: UNIT, 'data-point': point, tabindex: 0, role: 'button' }, 'nq-hit');
      if (view.labels?.point) hit.setAttribute('aria-label', view.labels.point(point, off.has(point)));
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
 * 판 하나를 담은 그림 조각(풀이, "왜 그럴까?", 직접 만들기의 그림). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이다.
 */
export function boardCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'nq-card big' : mid ? 'nq-card mid' : 'nq-card');
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
