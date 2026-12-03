// 모자 게임의 판을 그린다: 물음과 작전 이름, 작전 표(보는 모자 → 말할 것. 바꿀 수 있는 칸은 단추), 모든 경우의 카드(친구마다 모자와 한 말, 팀이 이겼는지),
// 이긴 경우의 수, 지금까지 가장 많이 이긴 것, 말한 것 세기(도구), 아무렇게나 씌워 본 것.
// 작은 그림(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록)과 종이("왜 그럴까?", 풀이)의 그림 카드도 여기서 그린다.
// 색만으로 알리지 않는다: 해 모자는 해 무늬(동그라미와 빛살), 달 모자는 초승달 무늬다. 잘못 말한 것은 점선 말풍선과 가운데 줄,
// 맞게 말한 것은 굵은 실선 말풍선, 이긴 경우는 겹 테두리와 "이겨요", 진 경우는 점선 테두리와 "져요"로 적는다.
// 글자는 형식(src/formats/hatgame.js)이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다.

const NS = 'http://www.w3.org/2000/svg';

function el(tag, className = '', text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}

function svgOf(tag, attrs = {}, className = '') {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (className) node.setAttribute('class', className);
  return node;
}

/** 모자 무늬: 해(동그라미와 빛살 여덟), 달(초승달), 모르는 모자(물음표) */
function emblem(svg, hat, cx, cy, r) {
  if (hat === 0) {
    svg.append(svgOf('circle', { cx, cy, r: r * 0.45 }, 'hg-sun'));
    for (let k = 0; k < 8; k++) {
      const a = (Math.PI / 4) * k;
      svg.append(svgOf('line', { x1: cx + Math.cos(a) * r * 0.62, y1: cy + Math.sin(a) * r * 0.62, x2: cx + Math.cos(a) * r * 0.92, y2: cy + Math.sin(a) * r * 0.92 }, 'hg-ray'));
    }
  } else if (hat === 1) {
    // 큰 동그라미에서 옆으로 비킨 동그라미를 뺀 꼴
    const d = `M ${cx + r * 0.25} ${cy - r * 0.8} A ${r * 0.8} ${r * 0.8} 0 1 0 ${cx + r * 0.25} ${cy + r * 0.8} A ${r * 0.62} ${r * 0.62} 0 1 1 ${cx + r * 0.25} ${cy - r * 0.8} Z`;
    svg.append(svgOf('path', { d }, 'hg-moon'));
  } else {
    const mark = svgOf('text', { x: cx, y: cy, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': r * 1.4 }, 'hg-what');
    mark.textContent = '?';
    svg.append(mark);
  }
}

/**
 * 모자 그림 하나. hat: 0 해, 1 달, null 모르는 모자.
 * @param {number|null} hat
 * @param {number} size 픽셀
 */
export function hatNode(hat, size = 40) {
  const kind = hat === 0 ? 'sun' : hat === 1 ? 'moon' : 'unknown';
  const svg = svgOf('svg', { viewBox: '0 0 40 40', width: size, height: size, 'aria-hidden': 'true' }, `hg-hat ${kind}`);
  // 챙과 둥근 몸통
  svg.append(svgOf('path', { d: 'M 8 30 Q 8 8 20 8 Q 32 8 32 30 Z' }, 'hg-crown'));
  svg.append(svgOf('rect', { x: 3, y: 29, width: 34, height: 6, rx: 3 }, 'hg-brim'));
  emblem(svg, hat, 20, 20, 8);
  return svg;
}

/** 할 것의 표시(해, 달 무늬나 가만히의 빈 동그라미)와 글자 */
function actFace(act, text) {
  const face = el('span', `hg-act-face act-${act}`);
  if (act === 2) face.append(el('span', 'hg-quiet-dot'));
  else face.append(hatNode(act, 26));
  face.append(el('span', 'hg-act-text', text));
  return face;
}

/**
 * 작전 표. 줄은 친구(함께 쓰는 표는 "모두" 한 줄), 칸은 보는 모자들이다. 저마다의 표의 칸 머리는 보는 차례대로의 모자들이고, 줄 머리에 누구를 보는지 적는다.
 * @param {object} view { label, corner, cols: [{ hats: [0 | 1], label }], rows: [{ title, sub, locked, lockedLabel, cells: [{ act, actText, editable, table, row, cellLabel }] }] }
 */
export function tablesNode(view) {
  const box = el('div', 'hg-tables');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', view.label);
  box.style.setProperty('--cols', String(view.cols.length));
  box.append(el('span', 'hg-corner', view.corner));
  for (const col of view.cols) {
    const head = el('span', 'hg-col');
    head.setAttribute('aria-label', col.label);
    for (const hat of col.hats) head.append(hatNode(hat, 26));
    box.append(head);
  }
  for (const row of view.rows) {
    const head = el('span', row.locked ? 'hg-row locked' : 'hg-row');
    head.append(el('span', 'hg-row-title', row.title));
    if (row.sub) head.append(el('span', 'hg-row-sub', row.sub));
    if (row.locked) head.append(el('span', 'hg-locked', row.lockedLabel));
    box.append(head);
    for (const cell of row.cells) {
      if (cell.editable) {
        const button = el('button', 'hg-act');
        button.type = 'button';
        button.dataset.table = String(cell.table);
        button.dataset.row = String(cell.row);
        button.setAttribute('aria-label', cell.cellLabel);
        button.append(actFace(cell.act, cell.actText));
        box.append(button);
      } else {
        const fixed = el('span', 'hg-act fixed');
        fixed.setAttribute('aria-label', cell.cellLabel);
        fixed.append(actFace(cell.act, cell.actText));
        box.append(fixed);
      }
    }
  }
  return box;
}

/**
 * 모든 경우의 카드. 카드마다 친구들의 모자(왼쪽부터 첫 친구)와 그 옆의 말풍선(가만히는 비어 있다), 팀이 이겼는지.
 * @param {object} view { label, order, items: [{ label, people: [{hat, actText, mark}], win, result, must, mustText, said }] }
 */
export function casesNode(view) {
  const wrap = el('div', 'hg-cases-box');
  if (view.order) wrap.append(el('p', 'hg-order', view.order));
  const box = el('div', 'hg-cases');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', view.label);
  for (const item of view.items) {
    const card = el('div', `hg-case ${item.win ? 'win' : 'lose'}${item.must ? ' must' : ''}`);
    card.setAttribute('aria-label', item.label);
    if (item.must) card.append(el('span', 'hg-must-mark', item.mustText));
    const people = el('div', 'hg-people');
    for (const person of item.people) {
      const one = el('span', 'hg-person');
      // 가만히 있은 친구는 말풍선이 비어 있다
      one.append(hatNode(person.hat, 30), el('span', `hg-bubble ${person.mark ?? 'quiet'}`, person.mark ? person.actText : ''));
      people.append(one);
    }
    card.append(people, el('span', 'hg-result', item.result));
    if (item.said) card.append(el('span', 'hg-case-said', item.said));
    box.append(card);
  }
  wrap.append(box);
  return wrap;
}

/**
 * 판 하나.
 * @param {object} view { label, small, ask, strategy, must, note, tables(tablesNode의 값), result: { count, best, said, run, picked, stale, cases(casesNode의 값) | null } | null }
 */
export function drawBoard(root, view) {
  root.className = view.small ? 'hg-board small' : 'hg-board';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', view.label);
  const parts = [];
  const ask = el('section', 'hg-card hg-ask-card');
  if (view.strategy) ask.append(el('p', 'hg-strategy', view.strategy));
  if (view.ask) ask.append(el('p', 'hg-ask', view.ask));
  if (view.must) ask.append(el('p', 'hg-must', view.must));
  if (view.note) ask.append(el('p', 'hg-note', view.note));
  if (ask.childNodes.length) parts.push(ask);
  const work = el('section', 'hg-card');
  work.append(tablesNode(view.tables));
  parts.push(work);
  if (view.result) {
    const result = el('section', 'hg-card hg-result-card');
    for (const [key, className] of [['picked', 'hg-picked'], ['stale', 'hg-stale'], ['count', 'hg-count'], ['best', 'hg-best'], ['said', 'hg-said'], ['run', 'hg-run']]) {
      if (view.result[key]) result.append(el('p', className, view.result[key]));
    }
    if (view.result.cases) result.append(casesNode(view.result.cases));
    parts.push(result);
  }
  root.replaceChildren(...parts);
}

/**
 * 작은 그림: 친구들의 모자를 나란히(가운데 친구의 모자는 물음표. 자기 모자는 못 본다는 것). 빈 판은 모두 물음표.
 * @param {object} view { hats: [0 | 1 | null] | null }
 */
export function drawMini(root, view) {
  root.className = 'hg-mini-box';
  const hats = view.hats ?? [null, null, null];
  // 모자 하나에 가로 56칸. 모자는 40칸 그림을 1.3배로 그린다
  const svg = svgOf('svg', { viewBox: `0 0 ${56 * hats.length} 54`, 'aria-hidden': 'true' }, 'hg-mini');
  hats.forEach((hat, at) => {
    const g = svgOf('g', { transform: `translate(${56 * at + 2} 1) scale(1.3)` });
    const one = hatNode(hat, 40);
    for (const child of [...one.childNodes]) g.append(child);
    g.setAttribute('class', `hg-hat ${hat === 0 ? 'sun' : hat === 1 ? 'moon' : 'unknown'}`);
    svg.append(g);
  });
  root.replaceChildren(svg);
}

/** 그림 카드: 그림들과 그 아래 한 줄("왜 그럴까?", 풀이) */
export function card(nodes, note = '') {
  const box = el('div', 'hg-sheet-card');
  box.append(...nodes);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}
