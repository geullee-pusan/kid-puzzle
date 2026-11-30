// 짝수 화단을 그린다: 흙 칸들, 꽃, 돌, 가로줄 오른쪽과 세로줄 아래의 꽃 수 표.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다. 꽃은 꽃잎 다섯 장과 가운데 동그라미, 돌은 모난 회색 덩이에 금 두 줄이다.
// 줄 끝의 수 표: 짝수 송이인 줄은 속이 빈 동그라미 안에 수, 홀수 송이인 줄은 속이 찬 네모 안에 흰 수다(모양과 채움이 함께 다르다).
// "줄마다 더해 보기"를 켜면 가로줄 끝의 수 표에 굵은 점선 테두리를 두른다. 방금 심거나 뽑은 칸은 0.3초 동안 작아졌다 돌아온다(css. 움직임을 줄이는 설정이면 없다).

const NS = 'http://www.w3.org/2000/svg';
const UNIT = 100; // 칸 하나의 크기
const LANE = 84; // 수 표 자리의 폭
const EDGE = 6; // 판 둘레에 두는 자리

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

/** 꽃 한 송이: 꽃잎 다섯 장과 가운데 동그라미 */
function flower(cx, cy) {
  const group = make('g', {}, 'fb-flower');
  for (let i = 0; i < 5; i++) {
    const angle = (i * 72 - 90) * (Math.PI / 180);
    group.append(make('circle', { cx: cx + Math.cos(angle) * 19, cy: cy + Math.sin(angle) * 19, r: 15 }, 'fb-petal'));
  }
  group.append(make('circle', { cx, cy, r: 11 }, 'fb-heart'));
  return group;
}

/** 돌 하나: 모난 덩이와 금 두 줄 */
function stone(x, y) {
  const group = make('g', {}, 'fb-stone');
  const d = `M${x + 22},${y + 30} L${x + 46},${y + 16} L${x + 76},${y + 24} L${x + 86},${y + 54} L${x + 70},${y + 82} L${x + 36},${y + 86} L${x + 16},${y + 62} Z`;
  group.append(make('path', { d }, 'fb-rock'));
  group.append(make('path', { d: `M${x + 46},${y + 16} L${x + 50},${y + 44} L${x + 70},${y + 56} M${x + 50},${y + 44} L${x + 34},${y + 66}` }, 'fb-crack'));
  return group;
}

/** 줄 끝의 수 표: 짝수면 빈 동그라미, 홀수면 찬 네모 */
function tally(cx, cy, n, ring) {
  const odd = n % 2 === 1;
  const group = make('g', {}, `fb-tally${odd ? ' odd' : ' even'}`);
  if (ring) group.append(make('rect', { x: cx - 38, y: cy - 38, width: 76, height: 76, rx: 14 }, 'fb-ring'));
  if (odd) group.append(make('rect', { x: cx - 28, y: cy - 28, width: 56, height: 56, rx: 6 }, 'fb-tally-box'));
  else group.append(make('circle', { cx, cy, r: 28 }, 'fb-tally-box'));
  const text = make('text', { x: cx, y: cy + 1 }, 'fb-tally-n');
  text.textContent = String(n);
  group.append(text);
  return group;
}

/**
 * 화단을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   w, h       가로와 세로의 칸 수
 *   stones     돌이 놓인 칸 번호들
 *   flowers    꽃이 심긴 칸 번호들
 *   changed    방금 심거나 뽑은 칸(잠깐 움직인다. 없으면 null)
 *   marks      굵은 점선 네모로 짚을 칸들(그림에서 빈칸을 짚는다)
 *   counts     줄 끝의 수 표를 그린다(기본은 그린다)
 *   ring       'rows'면 가로줄 끝의 수 표에, 'cols'면 세로줄 끝의 수 표에 점선 테두리를 두른다(줄마다 더해 보기, 그림)
 *   labels     { board, cell(칸 번호, 꽃인가, 돌인가) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onCell     (칸 번호) → 칸을 눌렀을 때. 없으면 누를 수 없다
 *   small      작은 그림으로 그린다
 */
export function drawBoard(root, view) {
  const { w, h, stones = [], flowers = [], changed = null, marks = [], counts = true, ring = null, small = false } = view;
  const live = Boolean(view.onCell);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  root.className = `fb-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const lane = counts ? LANE : 0;
  root.style.setProperty('--w', String(w + lane / UNIT));
  root.style.setProperty('--h', String(h + lane / UNIT));

  const svg = make('svg', { viewBox: `${-EDGE} ${-EDGE} ${w * UNIT + lane + 2 * EDGE} ${h * UNIT + lane + 2 * EDGE}`, preserveAspectRatio: 'xMidYMid meet' }, 'fb-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  const rocks = new Set(stones);
  const blooms = new Set(flowers);
  for (let cell = 0; cell < w * h; cell++) {
    const x = (cell % w) * UNIT;
    const y = Math.floor(cell / w) * UNIT;
    const isStone = rocks.has(cell);
    const isFlower = blooms.has(cell);
    const group = make('g', { 'data-cell': cell, 'data-key': `cell-${cell}` }, `fb-cell-group${changed === cell ? ' fb-pop' : ''}`);
    group.append(make('rect', { x, y, width: UNIT, height: UNIT }, isStone ? 'fb-cell rocky' : 'fb-cell'));
    if (isStone) group.append(stone(x, y));
    if (isFlower) group.append(flower(x + UNIT / 2, y + UNIT / 2));
    if (live && !isStone) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-pressed', String(isFlower));
      if (view.labels) group.setAttribute('aria-label', view.labels.cell(cell, isFlower));
    }
    svg.append(group);
  }
  svg.append(make('rect', { x: 0, y: 0, width: w * UNIT, height: h * UNIT }, 'fb-frame'));
  for (const cell of marks) svg.append(make('rect', { x: (cell % w) * UNIT + 9, y: Math.floor(cell / w) * UNIT + 9, width: UNIT - 18, height: UNIT - 18, rx: 6 }, 'fb-mark'));

  if (counts) {
    const rows = Array(h).fill(0);
    const cols = Array(w).fill(0);
    for (const cell of blooms) {
      rows[Math.floor(cell / w)] += 1;
      cols[cell % w] += 1;
    }
    rows.forEach((n, r) => svg.append(tally(w * UNIT + lane / 2, r * UNIT + UNIT / 2, n, ring === 'rows')));
    cols.forEach((n, c) => svg.append(tally(c * UNIT + UNIT / 2, h * UNIT + lane / 2, n, ring === 'cols')));
  }

  if (live) {
    const press = (target) => {
      if (target.dataset.cell !== undefined && target.getAttribute('role') === 'button') view.onCell(Number(target.dataset.cell));
    };
    svg.addEventListener('click', (event) => {
      const target = event.target.closest?.('[data-cell]');
      if (target) press(target);
    });
    // 글자판으로도 누를 수 있다.
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target.closest?.('[data-cell]');
      if (!target) return;
      event.preventDefault();
      press(target);
    });
  }
  root.replaceChildren(svg);
  if (focused !== undefined) svg.querySelector(`[data-key="${focused}"]`)?.focus?.();
}

/**
 * 화단 하나를 담은 새 조각을 만든다(풀이, "왜 그럴까?", 직접 만들기의 그림). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이 들어간다.
 */
export function boardCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'fb-card big' : mid ? 'fb-card mid' : 'fb-card');
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/**
 * "몇 송이까지 될까요?"의 띠: 0송이부터 칸 수까지 수마다 단추 하나.
 * 해 본 수(found)는 꽃 그림이 붙고, 안 된다고 고른 수(no)는 굵은 테두리와 빗금에 가위표가 붙는다. 아무것도 아닌 수는 수만 있다.
 * @param {HTMLElement} root
 * @param {object} view { total, found, no, labels: { num(n, state) }, onNum(n), small }
 */
export function drawStrip(root, view) {
  const { total, found = [], no = [], small = false } = view;
  const live = Boolean(view.onNum);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.n : undefined;
  root.className = `fb-strip${small ? ' small' : ''}`;
  const yes = new Set(found);
  const marked = new Set(no);
  const items = [];
  for (let n = 0; n <= total; n++) {
    const state = yes.has(n) ? 'found' : marked.has(n) ? 'no' : 'open';
    const item = el(live ? 'button' : 'span', `fb-num ${state}`);
    if (live) {
      item.type = 'button';
      item.dataset.n = String(n);
      item.disabled = state === 'found';
      item.setAttribute('aria-pressed', String(state === 'no'));
      if (view.labels) item.setAttribute('aria-label', view.labels.num(n, state));
      item.addEventListener('click', () => view.onNum(n));
    }
    item.append(el('span', 'fb-num-n', String(n)));
    if (state !== 'open') {
      const svg = make('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, 'fb-num-mark');
      if (state === 'found') svg.append(flower(50, 50));
      else svg.append(make('path', { d: 'M20,20 L80,80 M80,20 L20,80' }, 'fb-cross'));
      item.append(svg);
    }
    items.push(item);
  }
  root.replaceChildren(...items);
  if (focused !== undefined) root.querySelector(`[data-n="${focused}"]`)?.focus?.();
}
