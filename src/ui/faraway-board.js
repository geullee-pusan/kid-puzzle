// 별까지 몇 년의 판을 그린다: 갈 곳의 카드(거리), 탈것의 카드(정한 때 동안 가는 거리), 걸리는 시간의 카드.
// 큰 수는 뒤에서부터 네 자리씩 끊은 덩어리로 적고, 덩어리 밑에 만, 억, 조를 적는다. 덩어리 사이에서만 줄을 바꾼다(가로로 넘치지 않는다).
// 누를 수 있는 판과 보기만 하는 그림(풀이, "왜 그럴까?")을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다: 지운 0은 가로줄로 긋고, 물음은 "?" 글자로 둔다.
import { groupsOf } from '../core/faraway.js';

/** 큰 수의 글자 크기 단계: 숫자 개수로 고른다(app.css의 .fw-size-1 ~ .fw-size-3) */
const SIZE_STEPS = [8, 12];
export const sizeFor = (digits) => {
  const at = SIZE_STEPS.findIndex((top) => digits <= top);
  return at < 0 ? SIZE_STEPS.length + 1 : at + 1;
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * 큰 수: 네 자리 덩어리와 그 밑의 만, 억, 조.
 * @param {object} view { value: bigint, units: 묶음 이름들(['', '만', '억', '조', …]), gone: 뒤에서 지운 0의 개수, size }
 */
export function numberOf(view) {
  const box = el('div', `fw-number fw-size-${view.size ?? sizeFor(view.value.toString().length)}`);
  let gone = view.gone ?? 0;
  const groups = groupsOf(view.value);
  // 뒤의 덩어리부터 지운 0을 센다
  const marks = [];
  for (let at = groups.length - 1; at >= 0; at--) {
    marks[at] = Math.min(gone, groups[at].text.length);
    gone -= marks[at];
  }
  for (const [index, group] of groups.entries()) {
    const chunk = el('span', 'fw-chunk');
    const digits = el('span', 'fw-digits');
    const cut = marks[index];
    const keep = group.text.length - cut;
    if (keep > 0) digits.append(document.createTextNode(group.text.slice(0, keep)));
    if (cut > 0) digits.append(el('span', 'fw-gone', group.text.slice(keep)));
    chunk.append(digits, el('span', 'fw-unit', view.units[group.at] || ' '));
    box.append(chunk);
  }
  return box;
}

/** 카드 맨 위 줄: 작은 이름과 굵은 제목(그리고 붙는 표) */
function headOf(card) {
  const row = el('p', 'fw-head');
  row.append(el('span', 'fw-label', card.label), el('span', 'fw-title', card.head));
  if (card.tag) row.append(el('span', 'fw-tag', card.tag));
  return row;
}

/** 수 하나와 그 밑의 읽는 글(그리고 숫자 개수) */
function numberBlock(number, units) {
  const wrap = el('div', 'fw-block');
  if (number.head) wrap.append(el('p', 'fw-line', number.head));
  wrap.append(numberOf({ value: number.value, units, size: number.size }));
  const foot = el('p', 'fw-reading');
  foot.append(el('span', '', number.reading));
  if (number.count) foot.append(el('span', 'fw-count', number.count));
  wrap.append(foot);
  return wrap;
}

/** 카드 하나 */
function cardOf(card, units) {
  const node = el('div', `fw-card fw-${card.kind}`);
  node.setAttribute('role', 'group');
  node.setAttribute('aria-label', card.aria);
  node.append(headOf(card));
  for (const line of card.lines ?? []) node.append(el('p', 'fw-line', line));
  if (card.number) node.append(numberBlock(card.number, units));
  if (card.ask) {
    const ask = el('p', 'fw-ask');
    if (card.ask.head) ask.append(el('span', 'fw-line', card.ask.head));
    ask.append(el('strong', 'fw-mark', card.ask.mark));
    node.append(ask);
  }
  if (card.rung) node.append(el('p', 'fw-rung-line', card.rung));
  return node;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root
 * @param {object} view { units: 묶음 이름들, cards: [갈 곳, 탈것, 걸리는 시간] }
 *   카드: { kind: 'place'|'ride'|'time', label, head, tag, aria, lines: 글 줄들, number: { head, value, reading, count, size }, ask: { head, mark }, rung }
 */
export function drawTrip(root, view) {
  const trip = el('div', 'fw-trip');
  for (const card of view.cards) trip.append(cardOf(card, view.units));
  root.replaceChildren(trip);
  return root;
}

/** 풀이와 "왜 그럴까?"의 그림 하나: 물음마다 한 줄(곳과 탈것, 걸린 시간의 수와 읽는 글) */
export function tripsCard(view, note) {
  const card = el('div', 'fw-figure');
  for (const row of view.rows) {
    const line = el('div', 'fw-row');
    line.setAttribute('role', 'group');
    line.setAttribute('aria-label', row.aria);
    line.append(el('p', 'fw-row-head', row.head));
    line.append(numberOf({ value: row.value, units: view.units, size: 3 }));
    line.append(el('p', 'fw-reading', row.reading));
    card.append(line);
  }
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/**
 * 0을 함께 지워 보는 그림: 윗줄은 두 수의 뒤의 0을 같은 개수만큼 그은 나눗셈, 아랫줄은 지우고 남은 두 수(나누어떨어지면 몫까지).
 * @param {object} view { units, a, b, gone, after: [a', b'], result: bigint|null, divide, equals }
 */
export function cancelCard(view, note) {
  const card = el('div', 'fw-figure fw-cancel');
  const row = (left, right, gone, result) => {
    const line = el('div', 'fw-sum');
    line.append(numberOf({ value: left, units: view.units, gone, size: 3 }), el('span', 'fw-op', view.divide), numberOf({ value: right, units: view.units, gone, size: 3 }));
    if (result !== null && result !== undefined) line.append(el('span', 'fw-op', view.equals), numberOf({ value: result, units: view.units, size: 3 }));
    return line;
  };
  card.append(row(view.a, view.b, view.gone, null), row(view.after[0], view.after[1], 0, view.result));
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/** 표("왜 그럴까?"의 표). rows: 줄마다 칸의 글들 */
export function tableCard(view, note) {
  const box = el('div', 'fw-why-table');
  const table = el('table', 'fw-table');
  if (view.head) {
    const top = el('tr');
    for (const text of view.head) top.append(el('th', '', text));
    table.append(top);
  }
  for (const row of view.rows) {
    const tr = el('tr');
    for (const text of row) tr.append(el('td', '', text));
    table.append(tr);
  }
  box.append(table);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}

const NS = 'http://www.w3.org/2000/svg';
function svgNode(tag, attrs = {}, className = '') {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (className) node.setAttribute('class', className);
  return node;
}

/**
 * 작은 그림(처음 화면의 카드, 판 고르기, 하던 판 띠, 공책): 상자 하나에 세 줄(갈 곳, 탈것, 묻는 말). 작게 줄여도 읽히게 글을 크게 쓴다.
 * @param {HTMLElement} root
 * @param {object} view { lines: 세 줄의 글 }
 */
export function drawMini(root, view) {
  const box = el('div', 'fw-mini');
  const svg = svgNode('svg', { viewBox: '0 0 200 100', role: 'img', 'aria-label': view.lines.join(', ') }, 'fw-mini-svg');
  svg.append(svgNode('rect', { x: 2, y: 2, width: 196, height: 96, rx: 14 }, 'fw-mini-box'));
  view.lines.forEach((line, index) => {
    const text = svgNode('text', { x: 100, y: 30 + index * 28, 'text-anchor': 'middle', 'font-size': index === 2 ? 24 : 22 }, index === 2 ? 'fw-mini-ask' : 'fw-mini-head');
    text.textContent = line;
    svg.append(text);
  });
  box.append(svg);
  root.replaceChildren(box);
  return root;
}
