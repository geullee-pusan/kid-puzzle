// 의자 돌리기의 판을 그린다: 위에서 내려다본 방(모눈 바닥, 상자), 의자(앉는 판과 굵은 등받이, 네 다리), 점선 의자 자리.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다.
//   의자는 등받이(굵은 막대)가 붙은 변으로 방향이 보인다. 점선 자리는 같은 모양의 굵은 점선 의자다.
//   상자는 칸을 채운 네모에 X자 끈이다.
//   의자의 네 귀퉁이에는 누르는 동그라미가 있다. 고른 귀퉁이는 굵은 테두리와 가운데 점, 그 귀퉁이로 돌릴 수 있는 곳에는
//   흐린 점선 의자와 굽은 화살표(시계 방향은 실선, 반대 방향은 점선 화살표)를 그린다.
//   "바닥 칠하기"를 켜면 바닥을 바둑판처럼 두 색으로 칠하고 칸마다 동그라미나 세모를 그린다(의자 위에도 그 칸의 모양을 그린다).
//   의자가 갈 수 있는 칸(풀이 그림)은 작은 점을 찍는다.
// 돌린 의자는 축이 된 귀퉁이를 중심으로 짧게 돌아가는 움직임을 CSS로만 보인다(다음에 무엇을 누르면 그림을 새로 그려 바로 끝난다).
import { CORNER_AT, CW, colourOf, turnOf, xyOf } from '../core/chair.js';

const NS = 'http://www.w3.org/2000/svg';
const UNIT = 100; // 칸 하나
const PAD = 42; // 방 둘레의 여백(귀퉁이 동그라미가 들어갈 자리)
const HANDLE = 40; // 귀퉁이 동그라미의 반지름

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

/** 그림의 크기와 귀퉁이 동그라미(누르는 자리의 크기를 테스트가 잰다) */
export const SIZES = { UNIT, PAD, HANDLE };

/** 방 하나를 그린 그림의 너비와 높이 */
export const sizeOf = (w, h) => [w * UNIT + 2 * PAD, h * UNIT + 2 * PAD];

/** 칸의 왼쪽 위 */
const originOf = (w, cell) => {
  const [x, y] = xyOf(w, cell);
  return [PAD + x * UNIT, PAD + y * UNIT];
};

/** 칸의 귀퉁이 자리 */
export function cornerPoint(w, cell, corner) {
  const [ox, oy] = originOf(w, cell);
  return [ox + CORNER_AT[corner][0] * UNIT, oy + CORNER_AT[corner][1] * UNIT];
}

/** 칸 가운데의 동그라미나 세모(바닥 칠하기의 모양) */
function markShape(colour, cx, cy, r, className) {
  if (colour === 0) return make('circle', { cx, cy, r }, className);
  return make('path', { d: `M${cx},${cy - r}L${cx + r * 0.95},${cy + r * 0.7}L${cx - r * 0.95},${cy + r * 0.7}Z` }, className);
}

/**
 * 의자 하나(등받이가 위쪽인 모양을 그리고 돌린다).
 * kind: 'chair'(의자) | 'target'(점선 자리) | 'ghost'(돌릴 수 있는 곳)
 */
function chairShape(w, pose, kind) {
  const [ox, oy] = originOf(w, pose.cell);
  const cx = ox + UNIT / 2;
  const cy = oy + UNIT / 2;
  const group = make('g', { transform: `rotate(${pose.face * 90} ${cx} ${cy})` }, `cr-${kind}`);
  if (kind === 'chair') {
    for (const [lx, ly] of [
      [22, 24],
      [78, 24],
      [78, 80],
      [22, 80],
    ]) {
      group.append(make('circle', { cx: ox + lx, cy: oy + ly, r: 7 }, 'cr-leg'));
    }
  }
  group.append(make('rect', { x: ox + 16, y: oy + 18, width: 68, height: 68, rx: 12 }, 'cr-seat'));
  group.append(make('rect', { x: ox + 10, y: oy + 8, width: 80, height: 22, rx: 8 }, 'cr-back'));
  return group;
}

/** 축 귀퉁이를 중심으로 의자 가운데에서 옆 칸 가운데로 도는 굽은 화살표 */
function turnArrow(w, pose, corner, spin, className) {
  const [px, py] = cornerPoint(w, pose.cell, corner);
  const [ox, oy] = originOf(w, pose.cell);
  const [ax, ay] = [ox + UNIT / 2, oy + UNIT / 2];
  const { dir } = turnOf(corner, spin);
  const step = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ][dir];
  const [bx, by] = [ax + step[0] * UNIT, ay + step[1] * UNIT];
  const r = Math.hypot(ax - px, ay - py);
  // 화살촉: 끝에서 도는 쪽(시계 방향이면 (−v_y, v_x))
  const vx = bx - px;
  const vy = by - py;
  const [tx, ty] = spin === CW ? [-vy / r, vx / r] : [vy / r, -vx / r];
  const head = 22;
  const wing = 13;
  const [hx, hy] = [bx - tx * head, by - ty * head];
  const d = `M${ax},${ay}A${r},${r} 0 0 ${spin === CW ? 1 : 0} ${bx},${by}M${hx - ty * wing},${hy + tx * wing}L${bx},${by}L${hx + ty * wing},${hy - tx * wing}`;
  return make('path', { d }, className);
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   w, h, boxes   방의 크기와 상자 칸
 *   chair         의자 { cell, face } (없으면 null)
 *   target        점선 자리 { cell, face } (없으면 null)
 *   colour        바닥 칠하기를 켰는가
 *   pivot         고른 귀퉁이(없으면 null)
 *   ghosts        고른 귀퉁이로 돌릴 수 있는 곳 [{ spin, pose }]
 *   turned        방금 돌린 것 { corner, spin }. 의자가 그 귀퉁이를 중심으로 돌아 들어오는 움직임을 보인다
 *   arrows        그림에 그릴 다음 돌리기 [[귀퉁이, 돌리는 쪽]](의자 자리에서)
 *   dots          점을 찍을 칸(의자가 갈 수 있는 칸)
 *   rings         굵은 점선 테두리로 짚을 칸
 *   labels        { board, corner(귀퉁이), ghost(돌리는 쪽) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onCorner      (귀퉁이) → 귀퉁이를 눌렀을 때. 없으면 귀퉁이 동그라미를 그리지 않는다
 *   onGhost       (돌리는 쪽) → 흐린 의자를 눌렀을 때
 *   onCell        (칸) → 칸을 눌렀을 때(직접 만들기)
 *   small         작은 그림으로 그린다
 */
export function drawRoom(root, view) {
  const { w, h, boxes = [], chair = null, target = null, colour = false, pivot = null, ghosts = [], turned = null, arrows = [], dots = [], rings = [], small = false } = view;
  const live = Boolean(view.onCorner || view.onCell);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  root.className = `cr-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const [width, height] = sizeOf(w, h);
  const svg = make('svg', { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMid meet' }, 'cr-svg');
  // 작은 방이 너무 크게 늘어나지 않게 한다(칸 하나가 화면에서 140픽셀쯤까지)
  if (!small) svg.style.maxWidth = `${Math.round(width * 1.4)}px`;
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  // 바닥과 상자
  const boxSet = new Set(boxes);
  for (let cell = 0; cell < w * h; cell++) {
    const [ox, oy] = originOf(w, cell);
    const group = make('g', { 'data-cell': cell, 'data-key': `cell-${cell}` }, 'cr-cell-group');
    const tone = colour ? ` cr-c${colourOf(w, cell)}` : '';
    group.append(make('rect', { x: ox, y: oy, width: UNIT, height: UNIT }, `cr-cell${tone}`));
    if (colour && !boxSet.has(cell)) group.append(markShape(colourOf(w, cell), ox + UNIT / 2, oy + UNIT / 2, 15, 'cr-mark'));
    if (boxSet.has(cell)) {
      group.append(make('rect', { x: ox + 8, y: oy + 8, width: UNIT - 16, height: UNIT - 16, rx: 6 }, 'cr-box'));
      group.append(make('path', { d: `M${ox + 14},${oy + 14}L${ox + UNIT - 14},${oy + UNIT - 14}M${ox + UNIT - 14},${oy + 14}L${ox + 14},${oy + UNIT - 14}` }, 'cr-box-tie'));
    }
    if (view.onCell) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      if (view.labels?.cell) group.setAttribute('aria-label', view.labels.cell(cell));
    }
    svg.append(group);
  }
  svg.append(make('rect', { x: PAD, y: PAD, width: w * UNIT, height: h * UNIT }, 'cr-wall'));

  if (target) svg.append(chairShape(w, target, 'target'));

  // 돌릴 수 있는 곳(흐린 점선 의자)과 화살표
  for (const ghost of ghosts) {
    const [ox, oy] = originOf(w, ghost.pose.cell);
    const group = make('g', { 'data-spin': ghost.spin, 'data-key': `ghost-${ghost.spin}` }, 'cr-ghost-group');
    group.append(make('rect', { x: ox + 2, y: oy + 2, width: UNIT - 4, height: UNIT - 4 }, 'cr-ghost-hit'));
    group.append(chairShape(w, ghost.pose, 'ghost'));
    if (live) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      if (view.labels?.ghost) group.setAttribute('aria-label', view.labels.ghost(ghost.spin));
    }
    svg.append(group);
  }

  if (chair) {
    const outer = make('g', {}, 'cr-chair-group');
    if (turned) {
      // 새 자리에 그린 의자를, 축 귀퉁이를 중심으로 돌리기 전 자리에서부터 돌려 들인다
      const { dir } = turnOf(turned.corner, turned.spin);
      const [px, py] = turnedPivot(w, chair.cell, dir, turned.corner);
      outer.setAttribute('class', 'cr-chair-group cr-turned');
      outer.setAttribute('style', `transform-origin: ${px}px ${py}px; --cr-from: ${turned.spin === CW ? -90 : 90}deg`);
    }
    outer.append(chairShape(w, chair, 'chair'));
    if (colour) {
      const [ox, oy] = originOf(w, chair.cell);
      outer.append(markShape(colourOf(w, chair.cell), ox + UNIT / 2, oy + UNIT / 2 + 8, 15, 'cr-mark on-chair'));
    }
    svg.append(outer);
    for (const [corner, spin] of arrows) svg.append(turnArrow(w, chair, corner, spin, spin === CW ? 'cr-arrow' : 'cr-arrow ccw'));
    for (const ghost of ghosts) svg.append(turnArrow(w, chair, pivot, ghost.spin, ghost.spin === CW ? 'cr-arrow' : 'cr-arrow ccw'));
    for (const [corner] of arrows) {
      const [px, py] = cornerPoint(w, chair.cell, corner);
      svg.append(make('circle', { cx: px, cy: py, r: 14 }, 'cr-pivot'));
    }
    if (view.onCorner) {
      for (let corner = 0; corner < 4; corner++) {
        const [px, py] = cornerPoint(w, chair.cell, corner);
        const group = make('g', { 'data-corner': corner, 'data-key': `corner-${corner}` }, `cr-corner${pivot === corner ? ' on' : ''}`);
        group.append(make('circle', { cx: px, cy: py, r: HANDLE }, 'cr-handle'));
        group.append(make('circle', { cx: px, cy: py, r: pivot === corner ? 11 : 8 }, 'cr-handle-dot'));
        group.setAttribute('tabindex', '0');
        group.setAttribute('role', 'button');
        group.setAttribute('aria-pressed', String(pivot === corner));
        if (view.labels?.corner) group.setAttribute('aria-label', view.labels.corner(corner));
        svg.append(group);
      }
    }
  }
  for (const cell of rings) {
    const [ox, oy] = originOf(w, cell);
    svg.append(make('rect', { x: ox + 5, y: oy + 5, width: UNIT - 10, height: UNIT - 10, rx: 10 }, 'cr-ring'));
  }
  // 의자가 갈 수 있는 칸의 점(의자 칸에도 보이게 의자 위에 그린다)
  for (const cell of dots) {
    const [ox, oy] = originOf(w, cell);
    svg.append(make('circle', { cx: ox + 20, cy: oy + UNIT - 20, r: 13 }, 'cr-dot'));
  }

  if (live) {
    const press = (node) => {
      if (node.dataset.corner !== undefined) view.onCorner?.(Number(node.dataset.corner));
      else if (node.dataset.spin !== undefined) view.onGhost?.(Number(node.dataset.spin));
      else if (node.dataset.cell !== undefined) view.onCell?.(Number(node.dataset.cell));
    };
    const pick = (event) => event.target.closest?.('[data-corner], [data-spin], [data-cell]');
    svg.addEventListener('click', (event) => {
      const node = pick(event);
      if (node) press(node);
    });
    // 글자판으로도 누를 수 있다.
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const node = pick(event);
      if (!node) return;
      event.preventDefault();
      press(node);
    });
  }
  root.replaceChildren(svg);
  if (focused !== undefined) svg.querySelector(`[data-key="${focused}"]`)?.focus?.();
}

/** 돌린 뒤의 의자 칸에서 축이 된 귀퉁이의 자리: 돌리기 전 칸의 그 귀퉁이와 같은 점이다 */
function turnedPivot(w, cell, dir, corner) {
  const step = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ][dir];
  const [x, y] = xyOf(w, cell);
  const [ox, oy] = [PAD + (x - step[0]) * UNIT, PAD + (y - step[1]) * UNIT];
  return [ox + CORNER_AT[corner][0] * UNIT, oy + CORNER_AT[corner][1] * UNIT];
}

/**
 * 방 하나를 담은 그림 조각을 만든다(풀이, "왜 그럴까?", 직접 만들기의 그림). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이 들어간다.
 */
export function roomCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'cr-card big' : mid ? 'cr-card mid' : 'cr-card');
  const picture = el('div');
  card.append(picture);
  drawRoom(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
