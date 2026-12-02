// 백을 넘으면 끝의 판을 그린다: 손으로 하기(합의 자리를 보이는 줄, 큰 주사위와 합, 굴림 칸들), 실험의 막대와 퍼짐,
// 남은 횟수마다 그대로만 해도 넘지 않는 합의 그림, 작은 그림(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록), 종이의 그림 카드와 표.
// 색만으로 알리지 않는다.
//   열 배로 더한 굴림 칸은 겹 테두리와 줄무늬 바탕이고, 칸 아래에 그 말(열 배)이 적힌다
//   목표를 넘는 곳은 빗금이고 "넘음" 글이 붙는다. 넘은 판의 퍼짐 칸도 빗금이다
//   남은 횟수로 따져 보기의 띠는 그대로 하면(실선 테두리)과 열 배 하면(긴 점선 테두리)이 이름과 함께 그려진다
//   짐작으로 고른 막대는 굵은 점선 테두리와 "내 짐작" 글이 붙는다
// 굴릴 때 방금 나온 주사위만 0.35초 흔들린다. 다음 일을 막지 않고, 움직임을 줄이는 설정이면 흔들리지 않는다(app.css).
// 글자는 형식(src/formats/hundred.js)이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다.

const NS = 'http://www.w3.org/2000/svg';
/** 주사위 눈마다 점의 자리(0~2 칸의 가로, 세로) */
const PIPS = {
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ],
  5: [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ],
  6: [
    [0, 0],
    [2, 0],
    [0, 1],
    [2, 1],
    [0, 2],
    [2, 2],
  ],
};

function svgOf(tag, attrs = {}, className = '') {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (className) node.setAttribute('class', className);
  return node;
}

function el(tag, className = '', text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}

/** 주사위 면의 그림(몸통과 점). 100×100 칸 */
function dieParts(face) {
  const parts = [svgOf('rect', { x: 5, y: 5, width: 90, height: 90, rx: 18 }, 'hu-die-body')];
  for (const [col, row] of PIPS[face] ?? []) parts.push(svgOf('circle', { cx: 27 + col * 23, cy: 27 + row * 23, r: 9 }, 'hu-pip'));
  return parts;
}

/**
 * 주사위 하나. label이 있으면 읽어 주는 그림이다.
 * @param {number|null} face 1~6. null이면 아직 굴리지 않은 빈 자리
 */
export function dieNode(face, { label = '', rolling = false, size = '' } = {}) {
  const svg = svgOf('svg', { viewBox: '0 0 100 100' }, `hu-die${size ? ` ${size}` : ''}${rolling ? ' rolling' : ''}${face === null ? ' blank' : ''}`);
  if (face === null) svg.append(svgOf('rect', { x: 5, y: 5, width: 90, height: 90, rx: 18 }, 'hu-die-slot'));
  else svg.append(...dieParts(face));
  if (label) {
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
  } else svg.setAttribute('aria-hidden', 'true');
  return svg;
}

// ---- 합의 자리를 보이는 줄 ----
// left: 줄의 왼쪽 끝(그 왼쪽은 띠의 이름 자리), over: 넘음 칸의 너비, top: 줄의 높이, box: 그림의 너비
const LINE = { left: 140, width: 380, over: 64, top: 62, box: 592, band: 34 };

/**
 * 0부터 목표까지의 줄. 목표 오른쪽은 빗금 친 "넘음" 칸이다. 지금 합에 세모 표시, 따져 보기를 켜면 갈 수 있는 곳의 띠.
 * @param {object} view target, total, over, label, overLabel, totalLabel, reach [{low, high, ten, label}] | null
 */
export function lineNode(view) {
  const { target } = view;
  const reachRows = view.reach ? view.reach.length : 0;
  const height = 104 + reachRows * LINE.band;
  const svg = svgOf('svg', { viewBox: `0 0 ${LINE.box} ${height}`, role: 'img', 'aria-label': view.label }, 'hu-line');
  const x = (value) => LINE.left + (LINE.width * Math.min(value, target)) / target;
  const end = LINE.left + LINE.width;
  const y = LINE.top;
  // 넘음 칸
  svg.append(svgOf('rect', { x: end, y: y - 14, width: LINE.over, height: 28, rx: 6 }, 'hu-over-zone'));
  const overText = svgOf('text', { x: end + LINE.over / 2, y: y + 6, 'text-anchor': 'middle' }, 'hu-over-text');
  overText.textContent = view.overLabel;
  svg.append(overText);
  // 줄과 눈금
  svg.append(svgOf('rect', { x: LINE.left, y: y - 6, width: LINE.width, height: 12, rx: 6 }, 'hu-track'));
  for (let step = 0; step <= 10; step++) {
    const value = (target * step) / 10;
    const at = x(value);
    svg.append(svgOf('line', { x1: at, y1: y - 12, x2: at, y2: y + 12 }, step % 5 === 0 ? 'hu-tick big' : 'hu-tick'));
    if (step % 5 === 0) {
      const text = svgOf('text', { x: at, y: y + 34, 'text-anchor': 'middle' }, 'hu-tick-text');
      text.textContent = String(value);
      svg.append(text);
    }
  }
  // 따져 보기의 띠: 줄 아래에 하나씩
  (view.reach ?? []).forEach((band, index) => {
    const top = 104 + index * LINE.band;
    const from = x(band.low);
    const inside = Math.min(band.high, target);
    if (band.low <= target) svg.append(svgOf('rect', { x: from, y: top, width: Math.max(4, x(inside) - from), height: 22, rx: 6 }, `hu-band${band.ten ? ' ten' : ''}`));
    if (band.high > target) {
      const start = band.low > target ? end : x(target);
      svg.append(svgOf('rect', { x: start, y: top, width: end + LINE.over - start, height: 22, rx: 6 }, `hu-band over${band.ten ? ' ten' : ''}`));
    }
    const name = svgOf('text', { x: 4, y: top + 19 }, 'hu-band-text');
    name.textContent = band.label;
    if (band.label) svg.append(name);
  });
  // 지금 합의 표시(넘었으면 넘음 칸 가운데)
  const at = view.over ? end + LINE.over / 2 : x(view.total);
  svg.append(svgOf('path', { d: `M${at - 12},${y - 34} L${at + 12},${y - 34} L${at},${y - 12} Z` }, `hu-marker${view.over ? ' over' : ''}`));
  const label = svgOf('text', { x: Math.max(20, Math.min(LINE.box - 20, at)), y: y - 38, 'text-anchor': 'middle' }, 'hu-marker-text');
  label.textContent = view.totalLabel;
  svg.append(label);
  return svg;
}

/** 굴림 칸 하나: 눈, 더한 수, 열 배면 그 말 */
function slotNode(slot) {
  const box = el('div', `hu-slot${slot.ten ? ' ten' : ''}${slot.face === null ? ' wait' : ''}${slot.now ? ' now' : ''}`);
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', slot.label);
  box.append(el('span', 'hu-slot-no', slot.no));
  box.append(dieNode(slot.face, { size: 'small' }));
  box.append(el('strong', 'hu-slot-add', slot.add ?? ''));
  if (slot.ten) box.append(el('span', 'hu-slot-ten', slot.tenWord));
  return box;
}

/**
 * 손으로 하기의 판.
 * @param {object} view label, line(lineNode의 값), die {face, label} | null, rolling, sumLabel, toGoLabel, over, rollsLabel, slots [{no, face, add, ten, tenWord, label, now}], small
 */
export function drawPlay(root, view) {
  root.className = `hu-board play${view.small ? ' small-view' : ''}`;
  root.setAttribute('aria-label', view.label);
  const stage = el('div', 'hu-stage');
  stage.append(dieNode(view.die ? view.die.face : null, { label: view.die?.label ?? view.dieWait ?? '', rolling: view.rolling, size: 'big' }));
  const sum = el('div', `hu-sum${view.over ? ' over' : ''}`);
  sum.append(el('strong', 'hu-sum-n', view.sumLabel), el('span', 'hu-sum-to', view.toGoLabel), el('span', 'hu-sum-left', view.rollsLabel));
  stage.append(sum);
  const slots = el('div', 'hu-slots');
  for (const slot of view.slots) slots.append(slotNode(slot));
  root.replaceChildren(lineNode(view.line), stage, slots);
}

/** 퍼짐: 열 칸(0부터 목표까지)과 넘은 판의 칸. 칸마다 그 칸에 든 판의 수만큼 높다 */
export function spreadNode(bins, label) {
  const svg = svgOf('svg', { viewBox: '0 0 220 40', role: 'img', 'aria-label': label }, 'hu-spread');
  const most = Math.max(1, ...bins);
  bins.forEach((count, index) => {
    const height = count === 0 ? 0 : Math.max(2, (34 * count) / most);
    const over = index === bins.length - 1;
    svg.append(svgOf('rect', { x: 2 + index * 20 + (over ? 4 : 0), y: 38 - height, width: 14, height }, over ? 'hu-spread-bar over' : 'hu-spread-bar'));
  });
  svg.append(svgOf('line', { x1: 0, y1: 38.5, x2: 220, y2: 38.5 }, 'hu-spread-base'));
  return svg;
}

/**
 * 막대들(실험의 결과): 줄마다 이름, 막대, 수, 그 아래 넘은 판과 퍼짐. 가장 긴 막대에 맞춘다.
 * @param {object} view rows [{label, value, valueLabel, sub, mine, mineLabel, kind, bins, binsLabel}], caption, wait, note
 */
export function barsNode(view) {
  const box = el('div', 'hu-bars');
  if (view.caption) box.append(el('p', 'hu-caption', view.caption));
  const most = Math.max(1, ...view.rows.map((row) => row.value ?? 0));
  for (const row of view.rows) {
    const line = el('div', `hu-bar-line${row.mine ? ' mine' : ''}`);
    // 이름 뒤에 짐작으로 고른 표시
    const name = el('span', 'hu-bar-name', row.label);
    if (row.mine) name.append(el('span', 'hu-mine', row.mineLabel));
    line.append(name);
    const bar = el('span', 'hu-bar');
    const fill = el('span', `hu-bar-fill kind-${row.kind ?? 'plain'}`);
    fill.style.width = row.value === null ? '0%' : `${(100 * row.value) / most}%`;
    bar.append(fill);
    // 막대 줄의 오른쪽: 수와 그 아래 넘은 판, 퍼짐
    const number = el('span', 'hu-bar-n');
    number.append(el('strong', '', row.valueLabel));
    if (row.sub) number.append(el('span', 'hu-bar-sub', row.sub));
    line.append(bar, number);
    if (row.bins) line.append(spreadNode(row.bins, row.binsLabel));
    box.append(line);
  }
  if (view.wait) box.append(el('p', 'hu-caption', view.wait));
  if (view.note) box.append(el('p', 'hu-caption', view.note));
  return box;
}

/**
 * 남은 횟수마다 그대로만 해도 넘지 않는 합: 줄마다 이름, 0부터 그 합까지 채운 막대(나머지는 빗금), 그 합.
 * @param {object} view title, rows [{label, safe, safeLabel, aria}], target
 */
export function safeNode(view) {
  const box = el('div', 'hu-safe');
  if (view.title) box.append(el('p', 'hu-caption strong', view.title));
  for (const row of view.rows) {
    const line = el('div', 'hu-safe-line');
    line.setAttribute('role', 'img');
    line.setAttribute('aria-label', row.aria);
    line.append(el('span', 'hu-safe-name', row.label));
    const bar = el('span', 'hu-safe-bar');
    const fill = el('span', 'hu-safe-fill');
    fill.style.width = `${(100 * Math.max(0, row.safe)) / view.target}%`;
    bar.append(fill);
    line.append(bar, el('strong', 'hu-safe-n', row.safeLabel));
    box.append(line);
  }
  return box;
}

/** 실험 판(규칙 견주기, 가장 좋은 규칙과 견주기): 따져 보기를 켜면 위에 남은 횟수의 그림, 그 아래 막대들 */
export function drawTrial(root, view) {
  root.className = `hu-board bars ${view.kind}`;
  root.setAttribute('aria-label', view.label);
  const parts = [];
  if (view.safe) parts.push(safeNode(view.safe));
  parts.push(barsNode(view.bars));
  root.replaceChildren(...parts);
}

/**
 * 작은 그림(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록). 글은 없다.
 * @param {object} view kind('play' | 'trial' | 'best' | 'blank'), part(지금 합의 자리 0~1), face, bars(0~1의 줄), over
 */
export function drawMini(root, view) {
  root.className = 'hu-board small';
  const svg = svgOf('svg', { viewBox: '0 0 200 130', 'aria-hidden': 'true' }, 'hu-mini');
  const dieAt = (face, x, y, size) => {
    const g = svgOf('g', { transform: `translate(${x}, ${y}) scale(${size / 100})` }, face === null ? 'hu-die blank' : 'hu-die');
    if (face === null) g.append(svgOf('rect', { x: 5, y: 5, width: 90, height: 90, rx: 18 }, 'hu-die-slot'));
    else g.append(...dieParts(face));
    svg.append(g);
  };
  // 줄과 넘음 칸은 늘 위에 있다
  const line = (part, over) => {
    svg.append(svgOf('rect', { x: 10, y: 16, width: 150, height: 12, rx: 6 }, 'hu-track'));
    svg.append(svgOf('rect', { x: 160, y: 10, width: 32, height: 24, rx: 5 }, 'hu-over-zone'));
    const at = over ? 176 : 10 + 150 * Math.max(0, Math.min(1, part));
    svg.append(svgOf('path', { d: `M${at - 9},${2} L${at + 9},${2} L${at},${16} Z` }, `hu-marker${over ? ' over' : ''}`));
  };
  if (view.kind === 'blank') {
    line(0, false);
    dieAt(null, 66, 44, 72);
  } else if (view.kind === 'play') {
    line(view.part ?? 0, view.over);
    dieAt(view.face ?? 6, 64, 44, 72);
  } else {
    line(view.kind === 'best' ? 0.88 : 0.8, false);
    const bars = view.bars ?? [];
    const height = 80 / Math.max(bars.length, 1);
    bars.forEach((part, index) => {
      svg.append(svgOf('rect', { x: 10, y: 44 + index * height + 3, width: 20 + part * 160, height: height - 6, rx: 4 }, view.kind === 'best' && index === 1 ? 'hu-mini-bar best' : 'hu-mini-bar'));
    });
  }
  root.replaceChildren(svg);
}

/** 그림 카드: 그림 하나와 그 아래 한 줄(풀이, "왜 그럴까?") */
export function card(node, note = '', { big = false } = {}) {
  const box = el('div', big ? 'hu-card big' : 'hu-card');
  box.append(node);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}

/** 표("왜 그럴까?"의 끝 장) */
export function tableCard(heads, rows, note) {
  const table = el('table', 'hu-table');
  const head = el('tr');
  for (const text of heads) head.append(el('th', '', text));
  table.append(head);
  for (const row of rows) {
    const line = el('tr');
    for (const text of row) line.append(el('td', '', text));
    table.append(line);
  }
  return card(table, note, { big: true });
}

/** 판 하나를 떼어 낸 칸에 그린다(풀이 종이, 만들기의 그림) */
export function detached(draw, view) {
  const root = el('div');
  draw(root, view);
  return root;
}
