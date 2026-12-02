// 가장 나쁜 주머니의 판을 그린다: 속이 다 보이는 천 주머니(색마다 한 묶음, 아래에 색 이름과 구슬 수), 그 아래 꺼낸 구슬을 놓는 쟁반.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 주머니의 구슬은 색마다 세 개씩 세 줄까지 쌓는다. 꺼낸 구슬의 자리는 점선 동그라미로 남겨서 처음에 몇 개였는지가 늘 보인다.
// 쟁반에는 꺼낸 차례대로 한 줄에 열 개씩 놓는다. "색마다 한 줄로"를 켜면 색마다 한 줄씩 놓는다.
// 색 묶음 하나의 세로 띠 전체가 누르는 자리다.
// 색만으로 알리지 않는다: 구슬마다 색에 따라 다른 무늬(점, 가로줄, 고리, 엑스, 세모)가 있고, 묶음 아래에 색 이름을 적는다.
//   다음에 꺼낼 구슬 자리는 점선 동그라미와 물음표, 그림에서 마지막에 더 꺼낸 구슬은 점선 테두리다.
// 그림 이름은 pu-로 시작한다.

const NS = 'http://www.w3.org/2000/svg';
const COL = 120; // 색 묶음 하나의 띠 너비
const PER_ROW = 3; // 주머니 속 한 줄의 구슬 수
const GAP = 36; // 구슬 사이
const R = 15; // 구슬 반지름
const PAD = 20; // 바깥 여백
const NECK = 44; // 주머니 위의 묶은 끈
const PILE = 3 * GAP + 12; // 주머니 속 구슬 더미의 높이(색마다 아홉 개까지)
const NAME_BAND = 50; // 주머니 아래쪽: 색 이름과 구슬 수
const TRAY_GAP = 26; // 주머니와 쟁반 사이
const TRAY_PER = 10; // 쟁반 한 줄의 구슬 수
const LABEL = 76; // 색마다 한 줄로 놓을 때 줄 앞의 색 이름 자리
const TRAY_W = LABEL + TRAY_PER * GAP + 24;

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

/** 쟁반의 줄 수: 꺼낸 차례로 놓을 때와 색마다 한 줄로 놓을 때 모두 들어가고, 다음 자리(물음표)도 들어가게 잡는다 */
export function trayRows(colors, total) {
  return Math.max(Math.ceil((total + 1) / TRAY_PER), colors + 1);
}

/** 그림 한 장의 너비와 높이(판 하나에서는 늘 같다). rows와 trayW를 주면 쟁반을 그 줄 수와 너비로 잡는다(그림 카드) */
export function sizeOf(colors, total, rows = trayRows(colors, total), trayW = TRAY_W) {
  const width = Math.max(colors * COL, trayW) + 2 * PAD;
  const height = PAD + NECK + PILE + NAME_BAND + TRAY_GAP + rows * GAP + 24 + PAD;
  return [width, height];
}

/** 띠 너비(누르는 자리의 크기를 테스트가 잰다) */
export const SIZES = { COL };

/** 구슬 하나: 물감과 무늬. 그림에서 더 꺼낸 구슬은 점선 테두리 */
function marble(x, y, hue, extra = '') {
  const group = make('g', {}, `pu-marble h${hue}${extra ? ` ${extra}` : ''}`);
  group.append(make('circle', { cx: x, cy: y, r: R }, 'pu-ball'));
  // 무늬: 0 점, 1 가로줄, 2 고리, 3 엑스, 4 세모
  const s = 6;
  if (hue === 0) group.append(make('circle', { cx: x, cy: y, r: 4 }, 'pu-dot'));
  else if (hue === 1) group.append(make('path', { d: `M${x - s - 1},${y}H${x + s + 1}` }, 'pu-mark'));
  else if (hue === 2) group.append(make('circle', { cx: x, cy: y, r: s }, 'pu-mark'));
  else if (hue === 3) group.append(make('path', { d: `M${x - s},${y - s}L${x + s},${y + s}M${x + s},${y - s}L${x - s},${y + s}` }, 'pu-mark'));
  else group.append(make('path', { d: `M${x},${y - s - 1}L${x + s + 1},${y + s - 1}L${x - s - 1},${y + s - 1}Z` }, 'pu-mark'));
  return group;
}

/** 주머니: 끈으로 묶은 천 주머니(아래쪽은 둥글다)와 색 묶음들. 색 묶음 하나의 세로 띠 전체가 누르는 자리다 */
function drawBag(svg, { counts, hues, names, taken, marked, plain, live, labels, width }) {
  const left = (width - counts.length * COL) / 2;
  const bagTop = PAD + NECK;
  const bagBottom = bagTop + PILE + NAME_BAND;
  const bx0 = left - 8;
  const bx1 = left + counts.length * COL + 8;
  svg.append(
    make(
      'path',
      { d: `M${bx0 + 18},${bagTop}L${bx1 - 18},${bagTop}Q${bx1 + 4},${bagTop + 30} ${bx1},${bagBottom - 30}Q${bx1},${bagBottom} ${bx1 - 30},${bagBottom}L${bx0 + 30},${bagBottom}Q${bx0},${bagBottom} ${bx0},${bagBottom - 30}Q${bx0 - 4},${bagTop + 30} ${bx0 + 18},${bagTop}Z` },
      'pu-bag',
    ),
  );
  const mid = width / 2;
  svg.append(make('path', { d: `M${mid - 60},${bagTop}Q${mid},${bagTop - 30} ${mid + 60},${bagTop}` }, 'pu-tie'));
  svg.append(make('path', { d: `M${mid - 22},${bagTop - 22}L${mid - 46},${PAD}M${mid + 22},${bagTop - 22}L${mid + 46},${PAD}` }, 'pu-tie'));

  for (let slot = 0; slot < counts.length; slot++) {
    const x0 = left + slot * COL;
    const cx = x0 + COL / 2;
    const group = make('g', { 'data-slot': slot, 'data-key': `color-${slot}` }, 'pu-group');
    // 누르는 자리: 색 묶음 하나의 세로 띠 전체(주머니 위에서 아래까지)
    group.append(make('rect', { x: x0 + 2, y: PAD, width: COL - 4, height: bagBottom - PAD }, 'pu-col'));
    if (marked === slot) group.append(make('rect', { x: x0 + 6, y: bagTop + 4, width: COL - 12, height: PILE + NAME_BAND - 10, rx: 14 }, 'pu-named'));
    const inside = counts[slot] - taken[slot];
    for (let index = 0; index < counts[slot]; index++) {
      const row = Math.floor(index / PER_ROW);
      const col = index % PER_ROW;
      const x = cx - GAP + col * GAP;
      const y = bagTop + PILE - R - 4 - row * GAP;
      if (index < inside) group.append(marble(x, y, hues[slot]));
      else group.append(make('circle', { cx: x, cy: y, r: R - 2 }, 'pu-gone'));
    }
    const name = make('text', { x: cx, y: bagTop + PILE + 34, 'text-anchor': 'middle' }, 'pu-name');
    name.textContent = `${names[hues[slot]] ?? ''} ${counts[slot]}`;
    if (!plain) group.append(name);
    if (live) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      if (labels) group.setAttribute('aria-label', labels.color(names[hues[slot]] ?? '', inside));
    }
    svg.append(group);
  }
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   counts   색마다 구슬 수(주머니에 처음 든 것)
 *   hues     색마다 물감 번호
 *   names    물감 이름들(빨강, 파랑, …)
 *   seq      쟁반에 꺼낸 차례(색의 자리들)
 *   extra    그림에서 마지막에 더 꺼낸 구슬(색의 자리, 없으면 null). 점선 테두리로 그린다
 *   ask      다음 자리에 점선 동그라미와 물음표를 그린다
 *   rows     true면 쟁반에 색마다 한 줄로 놓는다
 *   teacher  true면 쟁반 테두리를 점선으로 그린다(선생님이 꺼낸 것)
 *   marked   굵은 테두리로 짚을 색의 자리(정한 색). 없으면 null
 *   labels   { board, color(이름, 남은 수) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onColor  (색의 자리) → 색 묶음을 눌렀을 때. 없으면 누를 수 없다
 *   plain    true면 색 이름과 구슬 수를 적지 않는다(빈 주머니 그림)
 *   bare     true면 쟁반 없이 주머니만 그린다(처음 화면과 판 고르기의 작은 그림)
 *   trayOnly true면 주머니 없이 쟁반만 그린다(그림 카드에서 쟁반의 줄만 볼 때)
 *   fit      true면 쟁반을 놓인 구슬이 들어갈 만큼만 그린다(그림 카드. 판 하나에서 크기가 바뀌어도 되는 곳)
 *   small    작은 그림으로 그린다
 */
export function drawPouch(root, view) {
  const { counts, hues, names = [], seq = [], extra = null, ask = false, rows = false, teacher = false, marked = null, plain = false, bare = false, trayOnly = false, fit = false, small = false } = view;
  const live = Boolean(view.onColor);
  const total = counts.reduce((sum, value) => sum + value, 0);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  root.className = `pu-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const shown = seq.length + (extra === null ? 0 : 1) + (ask ? 1 : 0);
  const rowsCount = fit ? (rows ? counts.length + (ask ? 1 : 0) : Math.max(1, Math.ceil(shown / TRAY_PER))) : trayRows(counts.length, total);
  // 그림 카드는 쟁반의 너비도 놓인 구슬만큼만 잡는다(색마다 한 줄이면 가장 긴 줄, 아니면 한 줄의 수)
  const longest = Math.max(1, ...counts.map((_, slot) => seq.filter((item) => item === slot).length + (extra === slot ? 1 : 0)));
  const trayW = fit ? (rows ? LABEL + longest * GAP + 24 : Math.min(TRAY_PER, Math.max(1, shown)) * GAP + 24) : TRAY_W;
  const shift = fit && !rows ? 0 : LABEL / 2; // 차례로 놓을 때 줄 앞의 빈자리
  const [pouchWidth, full] = sizeOf(counts.length, total, rowsCount, bare ? 0 : trayW);
  const trayH = rowsCount * GAP + 24;
  const width = trayOnly ? trayW + 2 * PAD : pouchWidth;
  const height = bare ? PAD + NECK + PILE + NAME_BAND + PAD : trayOnly ? trayH + 2 * PAD : full;
  const svg = make('svg', { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMid meet' }, 'pu-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  // 꺼낸 것(쟁반에 있는 것과 더 꺼낸 하나)
  const taken = counts.map(() => 0);
  for (const slot of seq) taken[slot] += 1;
  if (extra !== null) taken[extra] += 1;

  // 주머니(쟁반만 그리는 그림에는 없다)
  const bagBottom = PAD + NECK + PILE + NAME_BAND;
  if (!trayOnly) drawBag(svg, { counts, hues, names, taken, marked, plain, live, labels: view.labels, width });

  // 쟁반(주머니만 그리는 그림에는 없다)
  if (!bare) {
    const trayTop = trayOnly ? PAD : bagBottom + TRAY_GAP;
    const tx = (width - trayW) / 2;
    svg.append(make('rect', { x: tx, y: trayTop, width: trayW, height: trayH, rx: 18 }, teacher ? 'pu-tray teacher' : 'pu-tray'));
    const seat = (row, col, shift) => ({ x: tx + shift + 12 + GAP / 2 + col * GAP, y: trayTop + 12 + GAP / 2 + row * GAP });
    const placed = extra === null ? seq.map((slot) => ({ slot, fresh: false })) : [...seq.map((slot) => ({ slot, fresh: false })), { slot: extra, fresh: true }];
    let askSeat;
    if (rows) {
      // 색마다 한 줄: 줄 앞에 색 이름
      const inRow = counts.map(() => 0);
      for (let slot = 0; slot < counts.length; slot++) {
        const label = make('text', { x: tx + 12 + LABEL / 2, y: seat(slot, 0, 0).y + 9, 'text-anchor': 'middle' }, 'pu-row-name');
        label.textContent = names[hues[slot]] ?? '';
        svg.append(label);
      }
      for (const item of placed) {
        const spot = seat(item.slot, inRow[item.slot], LABEL);
        inRow[item.slot] += 1;
        svg.append(marble(spot.x, spot.y, hues[item.slot], item.fresh ? 'fresh' : ''));
      }
      askSeat = seat(counts.length, 0, LABEL);
    } else {
      placed.forEach((item, index) => {
        const spot = seat(Math.floor(index / TRAY_PER), index % TRAY_PER, shift);
        svg.append(marble(spot.x, spot.y, hues[item.slot], item.fresh ? 'fresh' : ''));
      });
      askSeat = seat(Math.floor(placed.length / TRAY_PER), placed.length % TRAY_PER, shift);
    }
    if (ask) {
      svg.append(make('circle', { cx: askSeat.x, cy: askSeat.y, r: R }, 'pu-next'));
      const mark = make('text', { x: askSeat.x, y: askSeat.y + 8, 'text-anchor': 'middle' }, 'pu-q');
      mark.textContent = '?';
      svg.append(mark);
    }
  }

  if (live) {
    const press = (node) => view.onColor(Number(node.dataset.slot));
    svg.addEventListener('click', (event) => {
      const node = event.target.closest?.('[data-slot]');
      if (node) press(node);
    });
    // 글자판으로도 누를 수 있다.
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const node = event.target.closest?.('[data-slot]');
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
export function pouchCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'pu-card big' : mid ? 'pu-card mid' : 'pu-card');
  const picture = el('div');
  card.append(picture);
  drawPouch(picture, { ...view, fit: true, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
