// 같은 수 카드 사이에 끼워 넣기의 판을 그린다: 자리 2n개의 줄(자리가 10개를 넘으면 두 줄로 나눠 차례대로 놓는다), 자리 위의 자리 번호,
// 자리에 놓인 카드(큰 수), 미리 놓인 카드(겹 테두리와 위의 작은 못), 짝이 갈 수 있는 자리(굵은 점선 테두리),
// "자리마다 해와 달"의 무늬(해 자리는 빛살이 있는 동그라미와 옅은 바탕, 달 자리는 초승달과 줄무늬 바탕), 짝이 갈 자리가 없는 카드의 고리와 막힌 자리의 빗금.
// 오른쪽 칸의 남은 카드 단추(수와 남은 장수만큼의 네모)도 그린다.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 받지 않는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다: 무늬는 모양(해, 달)과 바탕 무늬로, 미리 놓인 카드는 겹 테두리와 못으로, 짝이 갈 자리는 점선으로 보인다.
const NS = 'http://www.w3.org/2000/svg';
const SEAT_W = 10; // 자리 하나의 너비
const SEAT_H = 13; // 자리 하나의 높이
const LABEL_H = 4.6; // 자리 위의 번호 줄
const GAP_X = 1.4; // 자리 사이
const ROW_GAP = 3; // 줄 사이
const PAD = 1;
/** 한 줄에 놓는 가장 많은 자리 */
const PER_ROW = 10;

const handlers = new WeakMap();

function make(tag, attrs = {}, className = '') {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (className) node.setAttribute('class', className);
  return node;
}

/** 그림 속의 수(자리 번호, 카드의 수) */
function svgText(attrs, className, value) {
  const node = make('text', attrs, className);
  node.textContent = value;
  return node;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** 그림의 크기(테스트가 잰다) */
export const SIZES = { SEAT_W, SEAT_H, LABEL_H, GAP_X, ROW_GAP, PAD, PER_ROW };

/** 자리 수에 따른 한 줄의 자리 수(10개까지는 한 줄, 넘으면 고르게 나눈다) */
export function perRowOf(size) {
  if (size <= PER_ROW) return size;
  return Math.ceil(size / Math.ceil(size / PER_ROW));
}

/** 판 전체의 크기(그림 단위) */
export function extentOf(size) {
  const per = perRowOf(size);
  const rows = Math.ceil(size / per);
  return { width: per * (SEAT_W + GAP_X) - GAP_X + 2 * PAD, height: rows * (LABEL_H + SEAT_H + ROW_GAP) - ROW_GAP + 2 * PAD, per, rows };
}

function spotOf(size, seat) {
  const per = perRowOf(size);
  const col = seat % per;
  const row = Math.floor(seat / per);
  return { x: PAD + col * (SEAT_W + GAP_X), y: PAD + row * (LABEL_H + SEAT_H + ROW_GAP) + LABEL_H };
}

/** 해: 빛살이 있는 동그라미 */
function sunNode(cx, cy) {
  const group = make('g', { transform: `translate(${cx} ${cy})` }, 'cgap-sun-mark');
  for (let at = 0; at < 8; at++) {
    const angle = (at * Math.PI) / 4;
    group.append(make('line', { x1: (1.25 * Math.cos(angle)).toFixed(2), y1: (1.25 * Math.sin(angle)).toFixed(2), x2: (1.85 * Math.cos(angle)).toFixed(2), y2: (1.85 * Math.sin(angle)).toFixed(2) }, 'cgap-ray'));
  }
  group.append(make('circle', { cx: 0, cy: 0, r: 0.85 }, 'cgap-sun-disc'));
  return group;
}

/** 달: 초승달 */
function moonNode(cx, cy) {
  return make('path', { d: 'M0.4,-1.7 A1.75,1.75 0 1 0 0.4,1.7 A1.3,1.3 0 1 1 0.4,-1.7 Z', transform: `translate(${cx} ${cy})` }, 'cgap-moon-mark');
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   seats     자리마다 카드(0은 빈자리)
 *   given     자리마다 미리 놓인 카드인지(참거짓) 또는 미리 놓인 자리 번호들
 *   patterns  참이면 해와 달을 그린다
 *   spots     짝이 갈 수 있는 자리 번호들(굵은 점선)
 *   stuck     짝이 갈 자리가 없는 카드의 자리(고리). blocked: 막힌 자리 번호들(빗금)
 *   labels    { board, seat(자리 번호) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onTap     (자리 번호) → 자리를 눌렀을 때
 *   small     작은 그림으로 그린다
 */
export function drawBoard(root, view) {
  const { seats, patterns = false, spots = [], stuck = null, blocked = [], small = false } = view;
  const size = seats.length;
  const fixed = Array.isArray(view.given) ? seats.map((_, seat) => (typeof view.given[0] === 'boolean' ? view.given[seat] === true : view.given.includes(seat))) : seats.map(() => false);
  const live = typeof view.onTap === 'function';
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.seat : undefined;
  root.className = `cgap-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const { width, height } = extentOf(size);
  const svg = make('svg', { viewBox: `0 0 ${width.toFixed(2)} ${height.toFixed(2)}`, preserveAspectRatio: 'xMidYMid meet' }, 'cgap-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');
  for (let seat = 0; seat < size; seat++) {
    const { x, y } = spotOf(size, seat);
    const pattern = seat % 2 === 0 ? 'sun' : 'moon';
    // 자리 번호
    svg.append(svgText({ x: x + SEAT_W / 2, y: y - 1.1, 'font-size': 3.2, 'text-anchor': 'middle' }, 'cgap-no', String(seat + 1)));
    // 자리(무늬를 켜면 바탕이 바뀐다)
    svg.append(make('rect', { x, y, width: SEAT_W, height: SEAT_H, rx: 1.4 }, `cgap-seat${patterns ? ` ${pattern}` : ''}`));
    if (patterns && pattern === 'moon') {
      for (let line = 1; line < 6; line++) svg.append(make('line', { x1: x + 0.6, y1: y + line * 2.2, x2: x + SEAT_W - 0.6, y2: y + line * 2.2 }, 'cgap-stripe'));
    }
    if (blocked.includes(seat)) {
      for (let line = -1; line < 3; line++) svg.append(make('line', { x1: x + line * 4, y1: y + SEAT_H, x2: x + line * 4 + SEAT_W, y2: y }, 'cgap-hatch'));
    }
    const card = seats[seat];
    if (card > 0) {
      svg.append(make('rect', { x: x + 0.8, y: y + 0.8, width: SEAT_W - 1.6, height: SEAT_H - 1.6, rx: 1 }, `cgap-face${fixed[seat] ? ' fixed' : ''}`));
      if (fixed[seat]) {
        svg.append(make('rect', { x: x + 1.7, y: y + 1.7, width: SEAT_W - 3.4, height: SEAT_H - 3.4, rx: 0.6 }, 'cgap-inner'));
        svg.append(make('circle', { cx: x + SEAT_W / 2, cy: y + 0.8, r: 0.75 }, 'cgap-pin'));
      }
      svg.append(svgText({ x: x + SEAT_W / 2, y: y + SEAT_H / 2 + (card >= 10 ? 2.1 : 2.5), 'font-size': card >= 10 ? 5.6 : 7, 'text-anchor': 'middle' }, 'cgap-num', String(card)));
    }
    if (patterns) svg.append(pattern === 'sun' ? sunNode(x + SEAT_W - 2.3, y + SEAT_H - 2.3) : moonNode(x + SEAT_W - 2.4, y + SEAT_H - 2.3));
    if (spots.includes(seat)) svg.append(make('rect', { x: x + 0.5, y: y + 0.5, width: SEAT_W - 1, height: SEAT_H - 1, rx: 1.2 }, 'cgap-spot'));
    if (stuck === seat) svg.append(make('rect', { x: x - 0.6, y: y - 0.6, width: SEAT_W + 1.2, height: SEAT_H + 1.2, rx: 2 }, 'cgap-stuck'));
    // 누르는 자리: 자리 전체(글자판으로도 고를 수 있게)
    if (live) {
      const hit = make('rect', { x: x - GAP_X / 2, y: y - LABEL_H, width: SEAT_W + GAP_X, height: SEAT_H + LABEL_H, 'data-seat': seat, tabindex: 0, role: 'button' }, 'cgap-hit');
      if (view.labels?.seat) hit.setAttribute('aria-label', view.labels.seat(seat));
      svg.append(hit);
    }
  }
  root.replaceChildren(svg);
  if (live) {
    // 누르기와 글자판(들이기, 빈칸)
    const tap = (event) => {
      const target = event.target.closest?.('[data-seat]');
      if (!target) return;
      if (event.type === 'keydown') {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
      }
      view.onTap(Number(target.dataset.seat));
    };
    svg.addEventListener('click', tap);
    svg.addEventListener('keydown', tap);
    if (focused !== undefined) svg.querySelector(`[data-seat="${focused}"]`)?.focus?.();
  }
}

/**
 * 오른쪽 칸의 남은 카드: 수마다 단추 하나(수와 남은 장수만큼의 네모). 남은 장이 없으면 누를 수 없다.
 * @param {HTMLElement} root 그릴 자리
 * @param {{left: number[], selected: number, label: (k: number, n: number) => string, onPick: (k: number) => void}} view left[k]는 수 k의 남은 장수(0번은 쓰지 않는다)
 */
export function drawHand(root, view) {
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.k : undefined;
  const buttons = [];
  for (let k = 1; k < view.left.length; k++) {
    const button = el('button', 'btn cgap-card');
    button.type = 'button';
    button.dataset.k = String(k);
    button.setAttribute('aria-pressed', String(view.selected === k));
    button.setAttribute('aria-label', view.label(k, view.left[k]));
    button.disabled = view.left[k] === 0 || !view.onPick;
    const pips = el('span', 'cgap-pips');
    for (let at = 0; at < 2; at++) pips.append(el('span', `cgap-pip${at < view.left[k] ? ' on' : ''}`));
    button.append(el('strong', '', String(k)), pips);
    buttons.push(button);
  }
  root.replaceChildren(...buttons);
  if (!handlers.has(root)) {
    root.addEventListener('click', (event) => {
      const k = Number(event.target.closest('button')?.dataset.k);
      const current = handlers.get(root);
      if (Number.isInteger(k) && k > 0 && current) current(k);
    });
  }
  handlers.set(root, view.onPick ?? null);
  if (focused !== undefined) root.querySelector(`[data-k="${focused}"]`)?.focus?.();
}

/**
 * 판 하나를 담은 그림 조각(풀이, "왜 그럴까?", 직접 만들기의 그림). 그 아래에 한 줄 글을 붙인다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이다.
 */
export function boardCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'cgap-pic big' : mid ? 'cgap-pic mid' : 'cgap-pic');
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
