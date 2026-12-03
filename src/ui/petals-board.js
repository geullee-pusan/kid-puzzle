// 꽃잎 뜯기의 판을 그린다.
//   꽃: 노란 꽃술 둘레에 꽃잎이 동그랗게 붙어 있다. 0번 자리가 맨 위이고 시계 방향으로 센다.
//   줄기: 가로로 누운 초록 줄기 위에 꽃잎이 한 줄로 나란히 붙어 있다. 왼쪽부터 센다.
// 꽃잎의 모습: 남은 꽃잎(분홍), 고른 꽃잎(바깥으로 조금 나오고 금빛 굵은 테), 뜯긴 자리(옅은 테두리만. 내가 뜯은 것은 실선,
// 선생님이 뜯은 것은 점선, 방금 뜯은 것은 굵게), 처음부터 빈 자리(아주 옅은 점 테두리), 표시한 꽃잎(직접 만들기의 선생님 그림. 굵은 초록 테와 가운데 점).
// 색만으로 알리지 않는다: 누가 뜯었는지는 실선과 점선으로, 고른 꽃잎은 자리를 옮기고 테를 굵게 해서 가른다.
// 누를 수 있는 판에서는 자리마다 누르는 자리(꽃은 부채꼴, 줄기는 세로 칸)가 있다. 글자판으로는 Enter와 빈칸 글쇠로 누른다.
// 글자(읽어 주는 이름)는 형식이 대본에서 채워 건넨다.

const NS = 'http://www.w3.org/2000/svg';
/** 꽃 그림의 한 변(그림 안의 길이) */
const RING_BOX = 420;
/** 꽃잎 가운데까지의 거리, 꽃잎의 반지름 방향 반 길이, 꽃술의 반지름 */
const RING = { MID: 130, HALF: 72, CORE: 50, HIT_IN: 50, HIT_OUT: 208 };
/** 줄기 그림: 꽃잎 한 자리의 너비, 양옆 여백, 그림의 높이 */
const LINE = { SLOT: 60, PAD: 20, HEIGHT: 230 };
/** 판이 화면에서 이보다 커지지 않게 한다(픽셀) */
const MAX_RING = 520;
const MAX_SLOT = 90;

/** 테스트가 보는 값 */
export const SHAPE = { RING_BOX, RING, LINE, MAX_RING, MAX_SLOT };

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

/** 그릴 자리에 판을 한 번 만들어 둔다. 누르는 것은 판에 한 번만 잇고, 안의 것만 바꿔 그린다. */
function holderOf(root) {
  let holder = boards.get(root);
  if (holder && holder.svg.parentNode === root) return holder;
  const svg = make('svg', { preserveAspectRatio: 'xMidYMid meet' }, 'pe-svg');
  holder = { svg, view: null };
  boards.set(root, holder);
  const ready = holder;
  svg.addEventListener('click', (event) => {
    const target = event.target.closest?.('[data-at]');
    if (!ready.view?.onPetal || !target) return;
    ready.view.onPetal(Number(target.dataset.at));
  });
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target.closest?.('[data-at]');
    if (!ready.view?.onPetal || !target) return;
    event.preventDefault();
    ready.view.onPetal(Number(target.dataset.at));
  });
  root.replaceChildren(svg);
  return holder;
}

const rad = (deg) => (deg * Math.PI) / 180;

/** 꽃의 자리 at의 각도(도. 맨 위가 −90도, 시계 방향) */
export const angleOf = (n, at) => -90 + (360 * at) / n;

/** 꽃잎 하나의 반 너비(꽃). 꽃잎이 많을수록 좁다 */
export const ringHalfWidth = (n) => Math.min(40, 0.42 * ((2 * Math.PI * RING.MID) / n));

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   shape, n    'ring' | 'line', 꽃잎 자리의 수
 *   gone        처음부터 빈 자리들
 *   pulled      뜯은 수들 [{ take, by }](by: 'kid' | 'teacher'). 맨 뒤의 것을 굵게 그린다
 *   picked      고른 자리들. marked 표시할 자리들(직접 만들기의 선생님 그림)
 *   label       (자리) → 읽어 줄 이름(누를 수 있는 판에서만)
 *   onPetal     (자리) → 자리를 눌렀을 때. 없으면 보기만 하는 판이다
 *   small       작은 그림으로 그린다(선을 굵게)
 */
export function drawPetals(root, view) {
  const { shape, n, gone = [], pulled = [], picked = [], marked = [], small = false } = view;
  const live = typeof view.onPetal === 'function';
  root.className = `pe-board ${shape}${small ? ' small' : ''}${live ? ' live' : ''}`;
  const holder = holderOf(root);
  const { svg } = holder;
  const focused = svg.contains(document.activeElement) ? document.activeElement.dataset.at : undefined;
  if (live) svg.removeAttribute('aria-hidden');
  else svg.setAttribute('aria-hidden', 'true');
  const ring = shape === 'ring';
  const width = ring ? RING_BOX : n * LINE.SLOT + 2 * LINE.PAD;
  const height = ring ? RING_BOX : LINE.HEIGHT;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.style.maxWidth = small ? '' : `${ring ? MAX_RING : Math.round((width / LINE.SLOT) * MAX_SLOT)}px`;
  svg.style.maxHeight = small ? '' : `${ring ? MAX_RING : Math.round((height / LINE.SLOT) * MAX_SLOT)}px`;
  const thick = small ? 2 : 1;

  const startGone = new Set(gone);
  const byWho = new Map();
  pulled.forEach((move, index) => {
    for (const at of move.take) byWho.set(at, { by: move.by, last: index === pulled.length - 1 });
  });
  const pick = new Set(picked);
  const mark = new Set(marked);
  const nodes = [];

  /** 자리 at의 꽃잎 모양(타원). lift: 바깥(위)으로 옮기는 길이 */
  const petalShape = (at, lift = 0, attrs = {}, className = '') => {
    if (ring) {
      const angle = angleOf(n, at);
      const cx = RING_BOX / 2 + Math.cos(rad(angle)) * (RING.MID + lift);
      const cy = RING_BOX / 2 + Math.sin(rad(angle)) * (RING.MID + lift);
      return make('ellipse', { cx: cx.toFixed(1), cy: cy.toFixed(1), rx: ringHalfWidth(n).toFixed(1), ry: RING.HALF, transform: `rotate(${(angle - 90).toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`, ...attrs }, className);
    }
    const cx = LINE.PAD + LINE.SLOT * at + LINE.SLOT / 2;
    return make('ellipse', { cx, cy: 108 - lift, rx: 26, ry: 72, ...attrs }, className);
  };

  // 줄기(줄기 판)
  if (!ring) {
    nodes.push(make('line', { x1: 6, y1: 192, x2: width - 6, y2: 192, 'stroke-width': 10 * thick }, 'pe-stem'));
    nodes.push(make('path', { d: `M8,192 C-4,170 10,160 26,176 Z` }, 'pe-leaf'));
    nodes.push(make('path', { d: `M${width - 8},192 C${width + 4},170 ${width - 10},160 ${width - 26},176 Z` }, 'pe-leaf'));
  }

  for (let at = 0; at < n; at++) {
    if (startGone.has(at)) {
      nodes.push(petalShape(at, 0, { 'stroke-width': 3 * thick }, 'pe-empty'));
      continue;
    }
    const who = byWho.get(at);
    if (who) {
      nodes.push(petalShape(at, 0, { 'stroke-width': (who.last ? 7 : 3) * thick }, `pe-scar ${who.by}${who.last ? ' last' : ''}`));
      continue;
    }
    const chosen = pick.has(at);
    nodes.push(petalShape(at, chosen ? 14 : 0, { 'stroke-width': (chosen ? 8 : 3) * thick }, `pe-petal${chosen ? ' picked' : ''}${mark.has(at) ? ' marked' : ''}`));
    if (mark.has(at)) {
      const angle = angleOf(n, at);
      const [cx, cy] = ring ? [RING_BOX / 2 + Math.cos(rad(angle)) * RING.MID, RING_BOX / 2 + Math.sin(rad(angle)) * RING.MID] : [LINE.PAD + LINE.SLOT * at + LINE.SLOT / 2, 108];
      nodes.push(make('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r: 9 * thick }, 'pe-dot'));
    }
  }

  // 꽃술(꽃)
  if (ring) {
    nodes.push(make('circle', { cx: RING_BOX / 2, cy: RING_BOX / 2, r: RING.CORE, 'stroke-width': 4 * thick }, 'pe-core'));
    for (let k = 0; k < 7; k++) {
      const angle = (360 * k) / 7;
      nodes.push(make('circle', { cx: (RING_BOX / 2 + Math.cos(rad(angle)) * 24).toFixed(1), cy: (RING_BOX / 2 + Math.sin(rad(angle)) * 24).toFixed(1), r: 5 }, 'pe-seed'));
    }
  }

  // 누르는 자리(자리마다 보이지 않는 부채꼴이나 세로 칸)
  if (live) {
    for (let at = 0; at < n; at++) {
      let hit;
      if (ring) {
        const half = 180 / n - 0.6;
        const angle = angleOf(n, at);
        const point = (r, deg) => `${(RING_BOX / 2 + Math.cos(rad(deg)) * r).toFixed(1)},${(RING_BOX / 2 + Math.sin(rad(deg)) * r).toFixed(1)}`;
        const big = 2 * half > 180 ? 1 : 0;
        const d = `M${point(RING.HIT_IN, angle - half)} L${point(RING.HIT_OUT, angle - half)} A${RING.HIT_OUT},${RING.HIT_OUT} 0 ${big} 1 ${point(RING.HIT_OUT, angle + half)} L${point(RING.HIT_IN, angle + half)} A${RING.HIT_IN},${RING.HIT_IN} 0 ${big} 0 ${point(RING.HIT_IN, angle - half)} Z`;
        hit = make('path', { d, tabindex: 0, role: 'button' }, 'pe-hit');
      } else {
        hit = make('rect', { x: LINE.PAD + LINE.SLOT * at, y: 0, width: LINE.SLOT, height: LINE.HEIGHT, tabindex: 0, role: 'button' }, 'pe-hit');
      }
      hit.dataset.at = String(at);
      if (view.label) hit.setAttribute('aria-label', view.label(at));
      nodes.push(hit);
    }
  }
  svg.replaceChildren(...nodes);
  holder.view = { ...view };
  if (focused !== undefined) svg.querySelector(`[data-at="${focused}"]`)?.focus?.();
}

/**
 * 남은 줄을 곧게 펴서 위아래로 늘어놓는다(줄 나누어 보기). 줄마다 왼쪽을 맞춰서 길이를 견주기 쉽게 한다.
 * @param {HTMLElement} root 그릴 자리
 * @param {number[]} lengths 줄마다 꽃잎의 수(줄의 차례대로)
 * @param {(length: number) => string} note 줄 옆에 적을 글
 */
export function drawRows(root, lengths, note) {
  const list = el('div', 'pe-rows');
  for (const length of lengths) {
    const line = el('div', 'pe-row');
    const svg = make('svg', { viewBox: `0 0 ${length * 24 + 4} 30`, 'aria-hidden': 'true' }, 'pe-row-svg');
    svg.style.width = `${length * 24 + 4}px`;
    for (let k = 0; k < length; k++) svg.append(make('ellipse', { cx: 14 + k * 24, cy: 15, rx: 10, ry: 13 }, 'pe-chip'));
    line.append(svg, el('span', 'pe-row-note', note(length)));
    list.append(line);
  }
  root.replaceChildren(list);
}

/**
 * 판 하나를 담은 새 조각을 만든다(풀이, "왜 그럴까?"의 그림, 다시 보기, 직접 만들기의 선생님 그림).
 * @param {object} view drawPetals에 건네는 것
 * @param {string} note 아래에 붙이는 글
 * @param {{big?: boolean, mid?: boolean}} options big: 한 장을 크게, mid: 두 장을 나란히
 */
export function petalsCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'pe-card big' : mid ? 'pe-card mid' : 'pe-card');
  const picture = el('div');
  card.append(picture);
  drawPetals(picture, { ...view, small: !big && !mid });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
