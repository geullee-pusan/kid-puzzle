// 어느 쪽이 클까의 판을 그린다: 두 쪽(또는 한 쪽)의 카드. 카드마다 쪽 이름, "2를 10번 / 곱한 수", 곱하는 수의 칩,
// (묶어 보기를 켜면) 묶는 개수를 바꾸는 단추와 묶음의 사실, (고른 뒤에는) 끝까지 펼친 수와 숫자의 개수, 더 큰 쪽의 표시.
// 누를 수 있는 판과 보기만 하는 그림(풀이, "왜 그럴까?")을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다: 더 큰 쪽에는 굵은 테두리와 함께 "더 커요" 글이 붙는다. 묶음은 테두리 상자이고, 남는 칩은 점선 상자다.
// 펼친 수는 두 쪽이 같은 글자 크기다(긴 수가 더 길게 보이게). 세 자리씩 끊은 덩어리 사이에서만 줄을 바꾸고, 가로로 넘치지 않는다.
import { chunksOf } from '../core/bigger.js';

/** 칩에 곱하는 수를 적는 횟수의 위 끝. 이보다 많으면 글 없는 점으로 그린다 */
export const CHIP_TEXT_MAX = 20;
/** 펼친 수의 글자 크기 단계: 두 쪽 가운데 긴 수의 숫자 개수로 고른다(app.css의 .bq-size-1 ~ .bq-size-7) */
const SIZE_STEPS = [4, 8, 12, 24, 40, 80];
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

/** 곱하는 수의 칩. group이 있으면 size개씩 테두리 상자로 묶고, 남는 칩은 점선 상자에 넣는다 */
function chipsOf(card) {
  const dots = card.times > CHIP_TEXT_MAX;
  const box = el('div', dots ? 'bq-chips dots' : 'bq-chips');
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', card.chipsLabel);
  const chip = () => el('span', 'bq-chip', dots ? undefined : String(card.base));
  const size = card.group ? card.group : 0;
  if (!size) {
    for (let i = 0; i < card.times; i++) box.append(chip());
    return box;
  }
  for (let start = 0; start < card.times; start += size) {
    const count = Math.min(size, card.times - start);
    const group = el('span', count < size ? 'bq-group rest' : 'bq-group');
    for (let i = 0; i < count; i++) group.append(chip());
    box.append(group);
  }
  return box;
}

/** 끝까지 펼친 수: 세 자리씩 끊은 덩어리 */
function digitsOf(text, size) {
  const box = el('div', `bq-digits bq-size-${size}`);
  for (const part of chunksOf(text)) box.append(el('span', 'bq-chunk', part));
  return box;
}

/** 묶어 보기: 묶는 개수를 바꾸는 단추 줄(판에서만)과 묶음의 사실 */
function toolOf(tool) {
  const wrap = el('div', 'bq-tool');
  const step = tool.step;
  if (step) {
    const row = el('div', 'bq-step');
    const less = el('button', 'btn bq-step-btn', step.lessText);
    less.type = 'button';
    less.setAttribute('aria-label', step.lessLabel);
    less.disabled = !step.lessOk;
    less.addEventListener('click', step.onLess);
    const more = el('button', 'btn bq-step-btn', step.moreText);
    more.type = 'button';
    more.setAttribute('aria-label', step.moreLabel);
    more.disabled = !step.moreOk;
    more.addEventListener('click', step.onMore);
    row.append(less, el('strong', 'bq-step-size', step.sizeText), more);
    wrap.append(row);
  }
  for (const line of tool.lines) wrap.append(el('p', 'bq-note', line));
  return wrap;
}

/** 카드 하나 */
function cardOf(card, size) {
  const node = el('div', card.tag ? 'bq-card marked' : 'bq-card');
  node.setAttribute('role', 'group');
  node.setAttribute('aria-label', card.label);
  if (card.side) node.append(el('p', 'bq-side', card.side));
  const name = el('p', 'bq-name');
  name.append(el('span', 'bq-head', card.head), el('span', 'bq-tail', card.tail));
  node.append(name);
  if (card.digits) {
    node.append(digitsOf(card.digits.text, size), el('p', 'bq-count', card.digits.count));
  } else {
    node.append(chipsOf(card));
    if (card.tool) node.append(toolOf(card.tool));
  }
  if (card.tag) node.append(el('p', 'bq-tag', card.tag));
  return node;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root
 * @param {object} view { cards: 카드들(한 개나 두 개), size: 펼친 수의 글자 크기 단계(1~6) }
 *   카드: { side, head, tail, label, base, times, chipsLabel, group(묶는 개수, 없으면 0), tool(묶어 보기 단추와 사실), digits({ text, count }), tag }
 */
export function drawPair(root, view) {
  const pair = el('div', view.cards.length === 1 ? 'bq-pair one' : 'bq-pair');
  for (const card of view.cards) pair.append(cardOf(card, view.size));
  root.replaceChildren(pair);
  return root;
}

/** 풀이와 "왜 그럴까?"의 그림 하나: 카드들과 아래의 글 */
export function pairCard(view, note) {
  const card = el('div', 'bq-figure');
  const picture = el('div', 'bq-figure-pair');
  drawPair(picture, view);
  card.append(picture);
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/**
 * 표를 그린다("왜 그럴까?"의 표).
 * @param {object} view { head: 머리말들(없으면 null), rows: 줄마다 칸의 글들, wide: 세 자리씩 끊어 적을 칸의 차례(펼친 수. 없으면 -1) }
 */
export function tableCard(view, note) {
  const box = el('div', 'bq-why-table');
  const table = el('table', 'bq-table');
  if (view.head) {
    const top = el('tr');
    for (const text of view.head) top.append(el('th', '', text));
    table.append(top);
  }
  for (const row of view.rows) {
    const tr = el('tr');
    row.forEach((text, index) => {
      const td = el('td', index === view.wide ? 'wide' : '');
      if (index === view.wide) td.append(...chunksOf(text).map((part) => el('span', 'bq-chunk', part)));
      else td.textContent = text;
      tr.append(td);
    });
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
 * 작은 그림(처음 화면의 카드, 판 고르기, 하던 판 띠, 공책): 쪽마다 상자 하나에 두 줄("2를" / "10번")과 두 상자 사이의 물음표.
 * 숫자 세기 물음은 넓은 상자 하나에 "2를 30번"과 "숫자 ?개". 작게 줄여도 읽히게 글을 크게 쓴다.
 * @param {HTMLElement} root
 * @param {object} view { lines: 상자마다 두 줄의 글 }
 */
export function drawMini(root, view) {
  const box = el('div', 'bq-mini');
  const svg = svgNode('svg', { viewBox: '0 0 200 100', role: 'img', 'aria-label': view.lines.map((pair) => pair.join(' ')).join(', ') }, 'bq-mini-svg');
  const spots = view.lines.length === 1 ? [[4, 192]] : [[2, 84], [114, 84]];
  view.lines.forEach(([top, bottom], index) => {
    const [x, w] = spots[index];
    svg.append(svgNode('rect', { x, y: 4, width: w, height: 92, rx: 14 }, 'bq-mini-box'));
    const first = svgNode('text', { x: x + w / 2, y: 44, 'text-anchor': 'middle', 'font-size': 32 }, 'bq-mini-head');
    first.textContent = top;
    const second = svgNode('text', { x: x + w / 2, y: 82, 'text-anchor': 'middle', 'font-size': 32 }, 'bq-mini-head');
    second.textContent = bottom;
    svg.append(first, second);
  });
  if (view.lines.length === 2) {
    const mark = svgNode('text', { x: 100, y: 62, 'text-anchor': 'middle', 'font-size': 30 }, 'bq-mini-mark');
    mark.textContent = '?';
    svg.append(mark);
  }
  box.append(svg);
  root.replaceChildren(box);
  return root;
}
