// 어림 수수께끼의 판을 그린다: 몇째 수수께끼인지(동그라미), 물음, 고른 것, 컴퓨터가 해 본 실험(그림과 사실 줄).
// 실험 그림은 다섯 가지다: 울타리(옛 울타리와 옮긴 울타리, 모서리의 조각), 종이 더미(높이와 거리의 줄 사이에 종이 더미의 자리),
// 단위의 띠(초, 분, 시간, 날, 해), 쌀알의 판(8 × 8 칸), 연못(8 × 8 칸). 누를 것은 없다(고르기와 실험 단추는 오른쪽 칸에 있다).
// 글자는 모두 대본에서 받는다(이 파일에는 글을 적지 않는다). 이름은 gb-로 시작한다.
// 색만으로 알리지 않는다: 모서리의 조각은 굵은 점선, 지난 높이는 네모 표시와 글, 놓인 칸과 덮인 칸은 안의 점, 지금 칸은 굵은 테두리.

const SVG = 'http://www.w3.org/2000/svg';

function el(tag, className = '', text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}

function svgOf(tag, attrs = {}, className = '') {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (className) node.setAttribute('class', className);
  return node;
}

/** 울타리: 안쪽 네모(옮기기 전)와 바깥 네모(옮긴 뒤). 바깥 네모의 모서리마다 조각 둘을 굵은 점선으로 */
function fenceNode(figure) {
  const svg = svgOf('svg', { viewBox: '0 0 200 200', role: 'img', 'aria-label': figure.aria }, 'gb-fence');
  const inner = 50;
  const outer = 22;
  const size = 200 - 2 * inner;
  svg.append(svgOf('rect', { x: inner, y: inner, width: size, height: size }, 'gb-field'));
  svg.append(svgOf('rect', { x: inner, y: inner, width: size, height: size }, 'gb-old'));
  // 옮긴 울타리의 곧은 부분(옛 변과 마주 보는 곳)
  const lo = outer;
  const hi = 200 - outer;
  for (const [x1, y1, x2, y2] of [
    [inner, lo, 200 - inner, lo],
    [inner, hi, 200 - inner, hi],
    [lo, inner, lo, 200 - inner],
    [hi, inner, hi, 200 - inner],
  ]) {
    svg.append(svgOf('line', { x1, y1, x2, y2 }, 'gb-new'));
  }
  // 모서리의 조각 여덟
  for (const [x1, y1, x2, y2] of [
    [lo, lo, inner, lo],
    [lo, lo, lo, inner],
    [hi, lo, 200 - inner, lo],
    [hi, lo, hi, inner],
    [lo, hi, inner, hi],
    [lo, hi, lo, 200 - inner],
    [hi, hi, 200 - inner, hi],
    [hi, hi, hi, 200 - inner],
  ]) {
    svg.append(svgOf('line', { x1, y1, x2, y2 }, 'gb-piece'));
  }
  // 옮긴 거리: 옛 변에서 새 변까지의 작은 화살 자리(가는 점선)
  svg.append(svgOf('line', { x1: 100, y1: inner, x2: 100, y2: lo }, 'gb-gap'));
  const box = el('div', 'gb-fence-box');
  box.append(svg);
  const keys = el('div', 'gb-keys');
  keys.append(keyOf('gb-key-old', figure.old), keyOf('gb-key-new', figure.new), keyOf('gb-key-piece', figure.piece));
  box.append(keys);
  return box;
}

function keyOf(className, text) {
  const row = el('span', 'gb-key');
  row.append(el('span', `gb-swatch ${className}`), el('span', '', text));
  return row;
}

/** 종이 더미: 높이와 거리의 줄(높은 것이 위), 종이 더미가 지금 있는 자리 */
function foldNode(figure) {
  const list = el('ol', 'gb-marks');
  list.setAttribute('aria-label', figure.aria);
  const rows = figure.marks.slice().reverse();
  const stackAt = figure.marks.length - figure.passedCount; // 위에서부터 셀 때 종이 더미 줄이 들어갈 자리
  rows.forEach((mark, index) => {
    if (index === stackAt) list.append(stackRow(figure));
    const row = el('li', `gb-mark${mark.passed ? ' passed' : ''}`);
    row.append(el('span', 'gb-mark-name', mark.name));
    row.append(el('span', 'gb-mark-tag', mark.passed ? `■ ${figure.passedLabel}` : ''));
    list.append(row);
  });
  if (stackAt === rows.length) list.append(stackRow(figure));
  return list;
}

function stackRow(figure) {
  const row = el('li', 'gb-mark gb-stack');
  row.append(el('span', 'gb-mark-name', figure.stack), el('span', 'gb-mark-tag', `▲ ${figure.here}`));
  return row;
}

/** 단위의 띠: 초 → 분 → 시간 → 날 → 해. 지금까지 바꾼 단위는 굵게, 지금 단위는 테두리 */
function timeNode(figure) {
  const row = el('ol', 'gb-units');
  row.setAttribute('aria-label', figure.aria);
  figure.units.forEach((name, index) => {
    const state = index < figure.at ? ' done' : index === figure.at ? ' here' : '';
    row.append(el('li', `gb-unit${state}`, name));
  });
  return row;
}

/** 8 × 8 칸: 쌀알의 판(놓인 칸)과 연못(덮인 칸) */
function gridNode(figure) {
  const grid = el('div', `gb-grid ${figure.kind === 'grain' ? 'gb-grain' : 'gb-pond'}`);
  grid.setAttribute('role', 'img');
  grid.setAttribute('aria-label', figure.aria);
  for (let at = 1; at <= 64; at++) {
    const on = at <= figure.filled;
    const cell = el('span', `gb-cell${on ? ' on' : ''}${at === figure.here ? ' here' : ''}`);
    if (on) cell.append(el('span', 'gb-dot'));
    if (figure.tiny && at === 1) cell.append(el('span', 'gb-speck'));
    grid.append(cell);
  }
  return grid;
}

/** 실험 그림 하나 */
export function figureNode(figure) {
  if (figure.kind === 'fence') return fenceNode(figure);
  if (figure.kind === 'fold') return foldNode(figure);
  if (figure.kind === 'time') return timeNode(figure);
  return gridNode(figure);
}

/** 실험: 이름, 그림, 사실 줄 */
function panelNode(panel) {
  const box = el('section', 'gb-panel');
  box.setAttribute('aria-label', panel.label);
  box.append(el('h3', 'gb-panel-title', panel.label));
  const body = el('div', 'gb-panel-body');
  body.append(figureNode(panel.figure));
  const facts = el('ul', 'gb-facts');
  for (const line of panel.lines) facts.append(el('li', '', line));
  body.append(facts);
  box.append(body);
  return box;
}

/** 고를 것의 줄(직접 만들기와 풀이): 선생님이 고른 것은 굵은 테두리와 글 */
function optionsNode(options) {
  const box = el('div', 'gb-options');
  box.append(el('p', 'gb-options-title', options.label));
  const list = el('ul', 'gb-chips');
  for (const chip of options.chips) {
    const item = el('li', `gb-chip${chip.mark ? ' marked' : ''}`, chip.text);
    if (chip.mark) item.append(el('span', 'gb-chip-mark', chip.mark));
    list.append(item);
  }
  box.append(list);
  return box;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root
 * @param {object} view { dots: [{state, label}], title, question, picked, options: {label, chips}|null, panel: {label, figure, lines}|null, small }
 */
export function drawBoard(root, view) {
  root.className = `gb-board${view.small ? ' small' : ''}`;
  const parts = [];
  if (view.dots && view.dots.length > 1) {
    const dots = el('div', 'gb-dots');
    for (const dot of view.dots) {
      const node = el('span', `gb-dot-mark ${dot.state}`);
      node.setAttribute('role', 'img');
      node.setAttribute('aria-label', dot.label);
      dots.append(node);
    }
    parts.push(dots);
  }
  const card = el('div', 'gb-card');
  if (view.title) card.append(el('p', 'gb-title', view.title));
  card.append(el('p', 'gb-question', view.question));
  if (view.picked) card.append(el('p', 'gb-picked', view.picked));
  parts.push(card);
  if (view.options) parts.push(optionsNode(view.options));
  if (view.panel) parts.push(panelNode(view.panel));
  root.replaceChildren(...parts);
  return root;
}

/** 작은 그림: 수수께끼마다 한 칸(종류와 수), 푼 것은 아래에 채운 동그라미 */
export function drawMini(root, view) {
  const box = el('div', 'gb-mini');
  const svg = svgOf('svg', { viewBox: '0 0 200 110', role: 'img', 'aria-label': view.cards.map((card) => card.join(' ')).join(', ') }, 'gb-mini-svg');
  const count = view.cards.length;
  const width = count === 1 ? 150 : 92;
  const gap = 8;
  const left = (200 - count * width - (count - 1) * gap) / 2;
  view.cards.forEach((lines, index) => {
    const x = left + index * (width + gap);
    svg.append(svgOf('rect', { x, y: 4, width, height: 84, rx: 12 }, 'gb-mini-box'));
    lines.forEach((line, row) => {
      const text = svgOf('text', { x: x + width / 2, y: 36 + row * 30, 'text-anchor': 'middle', 'font-size': count === 1 ? 22 : 17 }, row === 0 ? 'gb-mini-head' : 'gb-mini-line');
      text.textContent = line;
      svg.append(text);
    });
    svg.append(svgOf('circle', { cx: x + width / 2, cy: 100, r: 6 }, view.done?.[index] ? 'gb-mini-done' : 'gb-mini-todo'));
  });
  box.append(svg);
  root.replaceChildren(box);
  return root;
}

/** 종이("왜 그럴까?", 풀이)의 카드 하나 */
export function card(nodes, note = '') {
  const box = el('div', 'gb-sheet');
  const row = el('div', 'gb-sheet-row');
  row.append(...nodes);
  box.append(row);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}

/** 종이의 표: 머리 줄과 줄들 */
export function tableNode(head, rows) {
  const table = el('table', 'gb-table');
  const top = el('tr');
  for (const name of head) top.append(el('th', '', name));
  table.append(top);
  for (const row of rows) {
    const line = el('tr');
    for (const cell of row) line.append(el('td', '', cell));
    table.append(line);
  }
  return table;
}

/** 그림 하나를 따로 그린 것 */
export function detached(draw, view) {
  const root = el('div');
  draw(root, view);
  return root;
}
