// 서로 다른 직사각형으로 나누기의 판을 그린다: 흐린 금으로 나뉜 칸, 놓은 조각(모양마다 다른 옅은 바탕과 '1×2' 같은 크기 글자),
// 처음부터 놓인 조각(빗금), 같은 모양이 둘 이상인 조각(굵은 점선 테두리), 고른 귀퉁이 칸(점선 네모와 가운데 점).
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본과 형식 코드에서 받는다(이 파일에는 글을 적지 않는다. 판에 적는 것은 크기뿐이다).
// 색만으로 알리지 않는다: 조각마다 크기 글자가 있고, 같은 모양의 조각은 굵은 점선 테두리, 놓인 조각은 빗금, 고른 칸은 점선 네모와 점이다.
// 칸 하나는 그림 단위로 10이고, 누르는 자리는 칸 전체다. 조각과 글자는 누르는 것을 막지 않는다.
const NS = 'http://www.w3.org/2000/svg';
const UNIT = 10; // 칸 한 변
const PAD = 1; // 판 둘레의 여백
const INSET = 0.45; // 조각의 테두리를 칸 금에서 들이는 만큼(이웃한 조각이 따로 보이게)
let patterns = 0; // 빗금 무늬의 이름이 판마다 다르게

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
/** 조각 바탕의 가짓수(모양의 차례로 고른다) */
export const TONES = 8;

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   w, h      가로 칸 수와 세로 칸 수
 *   pieces    그릴 조각들 { rect: [x, y, 가로, 세로], label: '1×2', tone: 0~7, fixed: 놓인 조각인가, same: 같은 모양이 또 있는가 }
 *   pick      고른 귀퉁이 칸의 번호(왼쪽 위 칸이 0, 줄마다 왼쪽에서 오른쪽) | null
 *   labels    { board, cell(칸 번호) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onTap     (칸 번호) → 칸을 눌렀을 때. 없으면 누를 수 없다
 *   small     작은 그림으로 그린다
 */
export function drawBoard(root, view) {
  const { w, h, pieces = [], pick = null, small = false } = view;
  const live = Boolean(view.onTap);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.cell : undefined;
  root.className = `ar-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const svg = make('svg', { viewBox: `${-PAD} ${-PAD} ${w * UNIT + 2 * PAD} ${h * UNIT + 2 * PAD}`, preserveAspectRatio: 'xMidYMid meet' }, 'ar-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  // 놓인 조각의 빗금 무늬
  patterns += 1;
  const hatch = `ar-hatch-${patterns}`;
  const defs = make('defs');
  const pattern = make('pattern', { id: hatch, width: 2.4, height: 2.4, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
  pattern.append(make('rect', { width: 2.4, height: 2.4 }, 'ar-hatch-bg'), make('line', { x1: 0, y1: 0, x2: 0, y2: 2.4 }, 'ar-hatch-line'));
  defs.append(pattern);
  svg.append(defs);

  // 판의 바탕과 흐린 금
  svg.append(make('rect', { x: 0, y: 0, width: w * UNIT, height: h * UNIT }, 'ar-field'));
  for (let x = 1; x < w; x++) svg.append(make('line', { x1: x * UNIT, y1: 0, x2: x * UNIT, y2: h * UNIT }, 'ar-grid'));
  for (let y = 1; y < h; y++) svg.append(make('line', { x1: 0, y1: y * UNIT, x2: w * UNIT, y2: y * UNIT }, 'ar-grid'));

  // 조각: 바탕, 같은 모양이면 굵은 점선 테두리, 가운데에 크기 글자
  for (const item of pieces) {
    const [x, y, pw, ph] = item.rect;
    const box = { x: x * UNIT + INSET, y: y * UNIT + INSET, width: pw * UNIT - 2 * INSET, height: ph * UNIT - 2 * INSET, rx: 1.2 };
    if (item.fixed) svg.append(make('rect', { ...box, fill: `url(#${hatch})` }, 'ar-piece ar-fixed'));
    else svg.append(make('rect', box, `ar-piece ar-tone-${item.tone % TONES}`));
    if (item.same) svg.append(make('rect', { x: box.x + 0.9, y: box.y + 0.9, width: box.width - 1.8, height: box.height - 1.8, rx: 0.8 }, 'ar-same'));
    const size = Math.min(3.6, (pw * UNIT) / 3.2);
    const label = make('text', { x: (x + pw / 2) * UNIT, y: (y + ph / 2) * UNIT + 0.2, 'font-size': size }, item.fixed ? 'ar-label fixed' : 'ar-label');
    label.textContent = item.label;
    svg.append(label);
  }

  // 고른 귀퉁이 칸: 점선 네모와 가운데 점
  if (pick !== null) {
    const x = (pick % w) * UNIT;
    const y = Math.floor(pick / w) * UNIT;
    svg.append(make('rect', { x: x + 1.2, y: y + 1.2, width: UNIT - 2.4, height: UNIT - 2.4, rx: 1 }, 'ar-pick'));
    svg.append(make('circle', { cx: x + UNIT / 2, cy: y + UNIT / 2, r: 1.3 }, 'ar-pick-dot'));
  }

  // 누르는 자리: 칸마다 네모(맨 위에 둔다)
  if (live) {
    for (let cell = 0; cell < w * h; cell++) {
      const hit = make('rect', { x: (cell % w) * UNIT, y: Math.floor(cell / w) * UNIT, width: UNIT, height: UNIT, 'data-cell': cell, tabindex: 0, role: 'button' }, 'ar-hit');
      if (view.labels?.cell) hit.setAttribute('aria-label', view.labels.cell(cell));
      svg.append(hit);
    }
    svg.addEventListener('click', (event) => {
      const node = event.target.closest?.('[data-cell]');
      if (node) view.onTap(Number(node.dataset.cell));
    });
    // 글자판으로도 누를 수 있다.
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const node = event.target.closest?.('[data-cell]');
      if (!node) return;
      event.preventDefault();
      view.onTap(Number(node.dataset.cell));
    });
  }
  root.replaceChildren(svg);
  if (focused !== undefined) svg.querySelector(`[data-cell="${focused}"]`)?.focus?.();
}

/**
 * 판 하나를 담은 그림 조각(풀이, "왜 그럴까?", 직접 만들기의 그림). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이다.
 */
export function boardCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'ar-card big' : mid ? 'ar-card mid' : 'ar-card');
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
