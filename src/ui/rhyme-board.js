// 세는 노래의 판을 그린다: 둥글게 선 친구들(맨 위에서 시계 방향)과, 그 아래에 노래 낱말 카드의 줄.
// 누를 수 있는 판과 보기만 하는 그림(작은 그림, 풀이, "왜 그럴까?")을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다: 깃발 친구에는 깃발과 점선 고리, 처음 짚은 친구에는 "시작" 글, 술래에는 굵은 고리와 "술래" 글,
// 지금 짚는 친구에는 고리와 낱말 말풍선, 빠진 친구는 흐리게 하고 점선 테두리와 "빠짐" 글을 붙인다.
// 친구를 누르는 것은 click으로 받는다(누른 자리에서 가장 가까운 친구). 글자판으로는 친구마다 Enter와 빈칸 글쇠로 누른다.

const NS = 'http://www.w3.org/2000/svg';
const SIZE = 460; // 그림의 한 변
const MID = SIZE / 2;

/** 친구 수에 따른 원의 반지름과 얼굴 동그라미의 반지름(그림 안의 길이) */
export const radiusOf = (n) => (n <= 8 ? 150 : 162);
export const faceOf = (n) => (n <= 6 ? 36 : n <= 9 ? 31 : 27);
/** 친구를 누른 것으로 보는 거리: 이웃 친구와 겹치지 않는 데까지, 44를 넘지 않게 */
export const reachOf = (n) => Math.min(44, Math.floor((Math.PI * radiusOf(n)) / n) - 1);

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

function textNode(x, y, text, size, className) {
  const node = make('text', { x, y, 'font-size': size, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, className);
  node.textContent = text;
  return node;
}

/** 친구 i의 자리: 맨 위에서부터 시계 방향으로 고르게 */
export function spotOf(n, friend, radius = radiusOf(n)) {
  const angle = -Math.PI / 2 + (2 * Math.PI * friend) / n;
  return [MID + radius * Math.cos(angle), MID + radius * Math.sin(angle)];
}

function locate(svg, event) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return [spot.x, spot.y];
}

/** 가장 가까운 친구(누르는 거리 안). 없으면 null */
function friendAt(n, spot) {
  let best = null;
  let distance = reachOf(n);
  for (let friend = 0; friend < n; friend++) {
    const [x, y] = spotOf(n, friend);
    const far = Math.hypot(spot[0] - x, spot[1] - y);
    if (far <= distance) {
      best = friend;
      distance = far;
    }
  }
  return best;
}

/** 그릴 자리에 원을 한 번 만들어 둔다. 누르는 것은 한 번만 잇고, 안의 것만 바꿔 그린다 */
function ringOf(root) {
  let board = boards.get(root);
  if (board && board.svg.parentNode === root) return board;
  const svg = make('svg', { viewBox: `0 0 ${SIZE} ${SIZE}`, preserveAspectRatio: 'xMidYMid meet' }, 'ry-svg');
  board = { svg, view: null };
  boards.set(root, board);
  svg.addEventListener('click', (event) => {
    const view = board.view;
    if (!view?.onFriend) return;
    const spot = locate(svg, event);
    const friend = spot ? friendAt(view.n, spot) : null;
    if (friend !== null) view.onFriend(friend);
  });
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const view = board.view;
    const target = event.target.closest?.('[data-friend]');
    if (!view?.onFriend || !target) return;
    event.preventDefault();
    view.onFriend(Number(target.dataset.friend));
  });
  root.replaceChildren(svg);
  return board;
}

/** 가운데의 시계 방향 화살표(위에서 오른쪽으로 도는 둥근 화살) */
function arrowNodes(n, small, clock) {
  const r = radiusOf(n) * (small ? 0.4 : 0.3);
  const from = -Math.PI / 2 - 0.9;
  const to = -Math.PI / 2 + 0.9;
  const [x1, y1] = [MID + r * Math.cos(from), MID + r * Math.sin(from)];
  const [x2, y2] = [MID + r * Math.cos(to), MID + r * Math.sin(to)];
  const width = small ? 9 : 6;
  const nodes = [make('path', { d: `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`, 'stroke-width': width }, 'ry-arrow')];
  // 화살촉: 끝점에서 원을 따라가는 방향(시계 방향)으로
  const tx = -Math.sin(to);
  const ty = Math.cos(to);
  const head = small ? 22 : 16;
  const [px, py] = [-ty, tx];
  const tip = [x2 + tx * head, y2 + ty * head];
  const left = [x2 + px * head * 0.7, y2 + py * head * 0.7];
  const right = [x2 - px * head * 0.7, y2 - py * head * 0.7];
  nodes.push(make('polygon', { points: [tip, left, right].map((p) => p.join(',')).join(' ') }, 'ry-arrow-head'));
  if (!small && clock) nodes.push(textNode(MID, MID + 14, clock, 20, 'ry-clock'));
  return nodes;
}

/**
 * 원을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   n        친구 수
 *   faces    친구마다의 얼굴(그림 글자)
 *   target   깃발 친구(없으면 null)
 *   start    처음 짚은 친구(없으면 null)
 *   chosen   술래가 된 친구(없으면 null)
 *   out      빠진 친구들
 *   pointer  지금 짚는 친구(없으면 null), word 그 친구의 말풍선에 적을 낱말
 *   texts    { flag, start, chosen, out, clock } 그림에 적는 글
 *   label    (친구) → 읽어 줄 이름(누를 수 있는 판에서만)
 *   onFriend (친구) → 친구를 눌렀을 때. 없으면 보기만 하는 판이다
 *   small    작은 그림으로 그린다(글을 빼고 굵게)
 */
export function drawRing(root, view) {
  const { n, faces, target = null, start = null, chosen = null, out = [], pointer = null, word = null, texts = {}, small = false } = view;
  const live = typeof view.onFriend === 'function';
  root.className = `ry-ring${small ? ' small' : ''}${live ? ' live' : ''}`;
  const board = ringOf(root);
  const { svg } = board;
  const focused = svg.contains(document.activeElement) ? document.activeElement.dataset.friend : undefined;
  if (live) svg.removeAttribute('aria-hidden');
  else svg.setAttribute('aria-hidden', 'true');
  const R = radiusOf(n);
  const F = faceOf(n) * (small ? (n <= 8 ? 1.45 : 1.2) : 1);
  const nodes = [make('circle', { cx: MID, cy: MID, r: R, 'stroke-width': small ? 6 : 3 }, 'ry-track'), ...arrowNodes(n, small, texts.clock)];
  const gone = new Set(out);
  for (let friend = 0; friend < n; friend++) {
    const [x, y] = spotOf(n, friend);
    const left = gone.has(friend);
    const group = make('g', { 'data-friend': friend }, `ry-friend${left ? ' out' : ''}`);
    group.append(make('circle', { cx: x, cy: y, r: reachOf(n) }, 'ry-hit'));
    if (friend === target) group.append(make('circle', { cx: x, cy: y, r: F + 7, 'stroke-width': small ? 6 : 4 }, 'ry-flag-ring'));
    if (friend === chosen) group.append(make('circle', { cx: x, cy: y, r: F + 8, 'stroke-width': 8 }, 'ry-chosen-ring'));
    if (friend === pointer) group.append(make('circle', { cx: x, cy: y, r: F + 6, 'stroke-width': 6 }, 'ry-pointer'));
    group.append(make('circle', { cx: x, cy: y, r: F, 'stroke-width': left ? 3 : 2 }, 'ry-face'));
    group.append(textNode(x, y + 2, faces[friend], F * 1.2, 'ry-emoji'));
    if (friend === target && texts.flag) group.append(textNode(x + F * 0.8, y - F * 0.85, texts.flag, F * (small ? 0.9 : 0.75), 'ry-flag'));
    if (!small) {
      const [ox, oy] = spotOf(n, friend, R + F + 26);
      const [ix, iy] = spotOf(n, friend, R - F - 30);
      if (friend === start && texts.start) group.append(textNode(ox, oy, texts.start, 18, 'ry-tag start'));
      if (friend === chosen && texts.chosen) group.append(textNode(ix, iy, texts.chosen, 20, 'ry-tag chosen'));
      else if (left && texts.out) group.append(textNode(ix, iy, texts.out, 18, 'ry-tag out'));
    }
    if (live && view.label) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-label', view.label(friend));
    }
    nodes.push(group);
  }
  // 지금 짚는 친구의 낱말: 원 안쪽의 말풍선
  if (pointer !== null && word) {
    const [bx, by] = spotOf(n, pointer, R - F - 34);
    nodes.push(make('rect', { x: bx - 26, y: by - 20, width: 52, height: 40, rx: 12 }, 'ry-bubble'));
    nodes.push(textNode(bx, by + 1, word, 26, 'ry-bubble-word'));
  }
  svg.replaceChildren(...nodes);
  board.view = { ...view, n };
  if (focused !== undefined) svg.querySelector(`[data-friend="${focused}"]`)?.focus?.();
  return root;
}

/**
 * 노래 낱말 카드의 줄을 그린다.
 * @param {HTMLElement} root
 * @param {object} view
 *   words   낱말들
 *   lit     지금 부르는(또는 마지막에 부른) 낱말의 차례(0부터. 없으면 -1). 그 앞의 낱말은 부른 낱말로 흐리게 한다
 *   label   줄의 읽어 줄 이름("노래 낱말 23개")
 *   rounds  바퀴 덜어 보기: { n, names: 바퀴마다의 이름들, rest: 남은 낱말 줄의 이름, fact: 사실 한 줄 }(끄면 null)
 */
export function drawSong(root, view) {
  const { words, lit = -1, rounds = null } = view;
  const box = el('div', rounds ? 'ry-song rounds' : 'ry-song');
  box.setAttribute('aria-label', view.label);
  box.setAttribute('role', 'group');
  const card = (index) => {
    const node = el('span', `ry-word${index === lit ? ' lit' : index < lit ? ' past' : ''}`, words[index]);
    return node;
  };
  if (!rounds) {
    words.forEach((_, index) => box.append(card(index)));
  } else {
    const { n } = rounds;
    // 사실 한 줄을 맨 위에 둔다(바퀴가 많아 줄이 굴러가도 늘 보인다)
    if (rounds.fact) box.append(el('p', 'ry-fact', rounds.fact));
    for (let begin = 0, lap = 0; begin < words.length; begin += n, lap += 1) {
      const full = begin + n <= words.length;
      const row = el('div', full ? 'ry-lap' : 'ry-lap rest');
      row.append(el('span', 'ry-lap-name', full ? rounds.names[lap] : rounds.rest));
      for (let index = begin; index < Math.min(begin + n, words.length); index++) row.append(card(index));
      box.append(row);
    }
  }
  root.replaceChildren(box);
  return root;
}

/** 판 자리 하나에 원과 노래의 줄을 함께 그린다(판과 직접 만들기). 원은 한 번 만든 것을 다시 쓴다 */
export function drawPlay(root, { ring, song }) {
  let ringBox = root.querySelector(':scope > .ry-ring-box');
  let songBox = root.querySelector(':scope > .ry-song-box');
  if (!ringBox || !songBox) {
    ringBox = el('div', 'ry-ring-box');
    songBox = el('div', 'ry-song-box');
    root.replaceChildren(ringBox, songBox);
  }
  let inner = ringBox.firstElementChild;
  if (!inner) {
    inner = el('div');
    ringBox.append(inner);
  }
  drawRing(inner, ring);
  drawSong(songBox, song);
}

/** 원 하나를 담은 새 조각(풀이, "왜 그럴까?"의 그림). big이면 한 장을 크게 그린다 */
export function ringCard(view, note, { big = false } = {}) {
  const card = el('div', big ? 'ry-card big' : 'ry-card');
  const picture = el('div');
  card.append(picture);
  drawRing(picture, view);
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/** 바퀴로 끊은 노래를 담은 새 조각("왜 그럴까?"의 그림) */
export function songCard(view, note) {
  const card = el('div', 'ry-card song');
  const picture = el('div');
  card.append(picture);
  drawSong(picture, view);
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/** 표 하나를 담은 새 조각("왜 그럴까?"의 그림): 머리말과 줄마다의 칸 */
export function tableCard(view, note) {
  const card = el('div', 'ry-card table');
  const table = el('table', 'ry-table');
  const top = el('tr');
  for (const text of view.head) top.append(el('th', '', text));
  table.append(top);
  for (const row of view.rows) {
    const tr = el('tr', row.mark ? 'mark' : '');
    for (const text of row.cells) tr.append(el('td', '', text));
    table.append(tr);
  }
  card.append(table);
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
