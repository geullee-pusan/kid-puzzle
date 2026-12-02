// 두 거울의 판을 위에서 내려다본 모습으로 그린다: 경첩(가운데 점), 가 거울(오른쪽으로 놓여 움직이지 않는다), 나 거울(경첩을 축으로 돈다),
// 두 거울 사이의 진짜 칸(밝은 바닥), 그 둘레의 거울 속(흐린 바탕), 진짜 물고기와 눈에 보이는 거울 속 물고기(흐리게. 거울에 비친 것은 뒤집힌 모습),
// 가운데 줄 위의 눈, 각을 나타내는 작은 호와 각의 수, "비친 거울 보기"를 켜면 눈에 보이는 거울의 비친 모습(점선).
// 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다. 판에 적는 것은 각의 수와 도 기호뿐이다).
// 색만으로 알리지 않는다: 진짜 물고기는 진하고 테두리가 굵다. 거울은 굵은 은빛 줄에 등 쪽의 어두운 줄이 붙어 있다. 비친 거울은 점선이다.
// 나 거울 끝의 동그라미를 끌면 각이 5도씩 바뀐다(끄는 동안은 판만 바꾸고, 손을 떼면 한 번 바꾼 것으로 친다). 글자판의 화살표로도 바꾼다.
// 그림 좌표는 가운데가 경첩이고 위쪽이 + 방향이다(수학의 좌표). 그리는 묶음을 위아래로 뒤집어 화면에 맞춘다.
const NS = 'http://www.w3.org/2000/svg';
const HALF = 100; // 그림의 반폭
const MIRROR = 86; // 거울 길이
const FISH_R = 50; // 경첩에서 물고기까지
const EYE_R = 70; // 경첩에서 눈까지
const HANDLE_R = 6; // 나 거울 끝의 동그라미
const HIT_R = 13; // 동그라미의 누르는 자리
const ARC_R = 13; // 각을 나타내는 호
const MIN = 20;
const MAX = 180;
const STEP = 5;
const RAD = Math.PI / 180;

/** 그림의 크기(테스트가 잰다) */
export const SIZES = { HALF, MIRROR, FISH_R, EYE_R, HIT_R };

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

const round3 = (value) => Math.round(value * 1000) / 1000;
const polar = (radius, degrees) => [round3(radius * Math.cos(degrees * RAD)), round3(radius * Math.sin(degrees * RAD))];

/** 물고기 한 마리(머리가 +x 쪽, 왼쪽 지느러미가 +y 쪽): 몸, 꼬리, 지느러미, 눈 */
function fishShape(group, scale) {
  const s = (value) => round3(value * scale);
  group.append(make('polygon', { points: `${s(-3.5)},0 ${s(-7.5)},${s(3)} ${s(-7.5)},${s(-3)}` }, 'mi-tail'));
  group.append(make('polygon', { points: `${s(0.2)},${s(2.3)} ${s(-2.6)},${s(5.2)} ${s(-3)},${s(2)}` }, 'mi-fin'));
  group.append(make('ellipse', { cx: s(1), cy: 0, rx: s(5), ry: s(2.8) }, 'mi-body'));
  group.append(make('circle', { cx: s(3.3), cy: s(0.9), r: s(0.75) }, 'mi-fisheye'));
}

/**
 * 물고기 하나를 놓는 묶음. 경첩에서 본 자리 at(도). 진짜와 돌린 모습은 머리가 시계 반대쪽, 거울에 비친 모습(flip)은 시계 쪽을 본다.
 * 지느러미는 둘 다 경첩 쪽이다(돌린 것과 뒤집힌 것이 구별된다).
 */
function placedFish(at, flip, scale, className) {
  const [x, y] = polar(FISH_R, at);
  const turn = (flip ? at - 90 : at + 90) * RAD;
  const c = round3(Math.cos(turn));
  const s = round3(Math.sin(turn));
  // 돌리기: (c, s, −s, c). 뒤집기: (c, s, s, −c)
  const matrix = flip ? [c, s, s, -c, x, y] : [c, s, -s, c, x, y];
  const group = make('g', { transform: `matrix(${matrix.join(' ')})` }, className);
  fishShape(group, scale);
  return group;
}

/** 각에 맞춘 물고기 크기(각이 작으면 물고기끼리 붙지 않게 줄인다) */
const fishScale = (angle) => Math.max(1, Math.min(1.6, angle / 20));

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   angle     두 거울 사이의 각(도)
 *   fish      진짜 물고기의 자리(가 거울에서 떨어진 각, 도)
 *   copies    눈에 보이는 물고기들 [{k, at, flip}](진짜 물고기는 k가 0). 없으면 진짜 물고기만 그린다
 *   lines     눈에 보이는 거울의 비친 모습(경첩에서 본 자리, 도). 없으면 그리지 않는다
 *   labels    { a, b(거울 이름), handle(각) → 읽어 줄 이름, board }
 *   onAngle   (각, 'move' | 'end') → 각을 바꿨을 때. 없으면 끌 수 없다
 *   small     작은 그림으로 그린다
 */
export function drawBoard(root, view) {
  const { angle, fish, copies = null, lines = null, labels = {}, small = false } = view;
  const live = typeof view.onAngle === 'function';
  const hadFocus = root.contains(document.activeElement) && document.activeElement.dataset?.handle !== undefined;
  root.className = `mi-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const svg = make('svg', { viewBox: `${-HALF} ${-HALF} ${2 * HALF} ${2 * HALF}`, preserveAspectRatio: 'xMidYMid meet' }, 'mi-svg');
  if (live && labels.board) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  const world = make('g', { transform: 'scale(1,-1)' });
  svg.append(world);
  // 거울 속(흐린 바탕)과 두 거울 사이의 진짜 칸(밝은 바닥)
  world.append(make('circle', { cx: 0, cy: 0, r: HALF - 1 }, 'mi-world'));
  const [bx, by] = polar(MIRROR, angle);
  const large = angle > 180 ? 1 : 0;
  world.append(make('path', { d: `M0,0 L${MIRROR},0 A${MIRROR},${MIRROR} 0 ${large} 1 ${bx},${by} Z` }, 'mi-room'));
  // 비친 거울(점선)
  if (lines) for (const at of lines) {
    const [x, y] = polar(MIRROR, at);
    world.append(make('line', { x1: 0, y1: 0, x2: x, y2: y }, 'mi-image-line'));
  }
  // 각을 나타내는 호
  const [ax, ay] = polar(ARC_R, angle);
  world.append(make('path', { d: `M${ARC_R},0 A${ARC_R},${ARC_R} 0 0 1 ${ax},${ay}` }, 'mi-arc'));
  // 물고기: 거울 속 것 먼저, 진짜는 맨 위
  const scale = fishScale(angle);
  const list = copies ?? [{ k: 0, at: fish, flip: false }];
  for (const copy of list.filter((item) => item.k !== 0)) world.append(placedFish(copy.at, copy.flip, scale, 'mi-fish mi-copy'));
  world.append(placedFish(fish, false, scale, 'mi-fish mi-real'));
  // 눈: 가운데 줄 위에서 경첩 쪽을 본다
  const [ex, ey] = polar(EYE_R, angle / 2);
  const eye = make('g', { transform: `translate(${ex} ${ey}) rotate(${round3(angle / 2 + 180)}) scale(1.5)` }, 'mi-eye');
  eye.append(make('path', { d: 'M-5,0 Q0,4.2 5,0 Q0,-4.2 -5,0 Z' }, 'mi-eye-white'));
  eye.append(make('circle', { cx: 1, cy: 0, r: 1.7 }, 'mi-pupil'));
  world.append(eye);
  // 거울: 등 쪽의 어두운 줄과 앞쪽의 은빛 줄. 가 거울의 등은 아래쪽, 나 거울의 등은 바깥쪽이다
  const mirror = (degrees, back) => {
    const [x, y] = polar(MIRROR, degrees);
    const [dx, dy] = polar(1.3, back);
    world.append(make('line', { x1: dx, y1: dy, x2: round3(x + dx), y2: round3(y + dy) }, 'mi-mirror-back'));
    world.append(make('line', { x1: 0, y1: 0, x2: x, y2: y }, 'mi-mirror'));
  };
  mirror(0, -90);
  mirror(angle, angle + 90);
  world.append(make('circle', { cx: 0, cy: 0, r: 2.2 }, 'mi-hinge'));
  // 나 거울 끝의 동그라미
  world.append(make('circle', { cx: bx, cy: by, r: HANDLE_R }, live ? 'mi-handle' : 'mi-handle still'));

  // 글: 각의 수(호 옆, 가운데 줄 위)와 거울 이름(거울 끝 바깥). 뒤집지 않은 좌표에 둔다
  const text = (x, y, value, className, size) => {
    const node = make('text', { x, y: -y, 'font-size': size }, className);
    node.textContent = value;
    svg.append(node);
  };
  const [tx, ty] = polar(ARC_R + 13, angle / 2);
  text(tx, ty, `${angle}°`, 'mi-angle-text', 9);
  if (labels.a) text(MIRROR + 7, -6, labels.a, 'mi-name', 8);
  if (labels.b) {
    const [nx, ny] = polar(MIRROR + 7, angle);
    const [ox, oy] = polar(6, angle + 90);
    text(round3(nx + ox), round3(ny + oy), labels.b, 'mi-name', 8);
  }

  // 끄는 자리: 나 거울 끝을 둘러싼 넉넉한 동그라미(맨 위에 둔다)
  if (live) {
    const hit = make('circle', { cx: bx, cy: -by, r: HIT_R, tabindex: 0, role: 'slider', 'data-handle': '' }, 'mi-hit');
    hit.setAttribute('aria-valuemin', String(MIN));
    hit.setAttribute('aria-valuemax', String(MAX));
    hit.setAttribute('aria-valuenow', String(angle));
    if (labels.handle) hit.setAttribute('aria-label', labels.handle(angle));
    svg.append(hit);
  }
  root.replaceChildren(svg);
  if (live) follow(root, view);
  if (hadFocus) svg.querySelector('[data-handle]')?.focus?.();
}

// ---- 끌기: 판을 다시 그려도 끄는 것이 끊기지 않게 그릴 자리(root)에 한 번만 단다 ----
const drags = new WeakMap();

/** 화면의 점 → 경첩에서 본 각(5도씩, 20~180도) */
function angleAt(root, event) {
  const svg = root.querySelector('svg');
  const box = svg?.getScreenCTM?.();
  if (!box) return null;
  const point = svg.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  const local = point.matrixTransform(box.inverse());
  let degrees = Math.atan2(-local.y, local.x) / RAD;
  // 가 거울 아래쪽: 오른쪽이면 가장 작은 각, 왼쪽이면 가장 큰 각
  if (degrees < 0) degrees = degrees < -90 ? MAX : MIN;
  const snapped = Math.round(degrees / STEP) * STEP;
  return Math.max(MIN, Math.min(MAX, snapped));
}

function follow(root, view) {
  let state = drags.get(root);
  if (!state) {
    state = { view, pointer: null, angle: null };
    drags.set(root, state);
    root.addEventListener('pointerdown', (event) => {
      const handle = event.target.closest?.('[data-handle]');
      if (!handle || typeof state.view.onAngle !== 'function') return;
      // 끌 때 화면이 굴러가지 않게 막고, 글자판의 화살표로도 이어서 돌릴 수 있게 동그라미에 초점을 둔다
      event.preventDefault();
      handle.focus?.({ preventScroll: true });
      state.pointer = event.pointerId;
      state.angle = state.view.angle;
      root.setPointerCapture?.(event.pointerId);
    });
    root.addEventListener('pointermove', (event) => {
      if (state.pointer !== event.pointerId) return;
      const next = angleAt(root, event);
      if (next === null || next === state.angle) return;
      state.angle = next;
      state.view.onAngle(next, 'move');
    });
    const end = (event) => {
      if (state.pointer !== event.pointerId) return;
      state.pointer = null;
      root.releasePointerCapture?.(event.pointerId);
      if (typeof state.view.onAngle === 'function') state.view.onAngle(state.angle, 'end');
    };
    root.addEventListener('pointerup', end);
    root.addEventListener('pointercancel', end);
    // 글자판: 화살표로 5도씩
    root.addEventListener('keydown', (event) => {
      if (!event.target.closest?.('[data-handle]') || typeof state.view.onAngle !== 'function') return;
      const step = { ArrowUp: STEP, ArrowRight: STEP, ArrowDown: -STEP, ArrowLeft: -STEP }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = Math.max(MIN, Math.min(MAX, state.view.angle + step));
      if (next !== state.view.angle) state.view.onAngle(next, 'end');
    });
  }
  state.view = view;
}

/**
 * 판 하나를 담은 그림 조각(풀이, "왜 그럴까?"). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이다.
 */
export function boardCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'mi-card big' : mid ? 'mi-card mid' : 'mi-card');
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
