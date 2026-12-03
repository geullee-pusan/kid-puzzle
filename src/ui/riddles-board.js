// 수수께끼 묶음의 판을 그린다: 수수께끼 자리 표시(푼 것, 지금 것, 남은 것), 물음과 이야기 그림, 선생님이 해 본 그림과 그 아래 사실,
// 작은 그림(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록), 종이의 그림 카드.
// 그림의 꼴(src/core/riddles.js의 playOf, sceneOf가 값을 정한다):
//   ring  둥글게 선 사람들(선, 건넨 쪽의 화살, 사람마다의 수, 홀수 번이면 겹 동그라미, 두 개 받으면 네모 테, 못 받으면 점선, 모자 모양, 같은 모자가 만난 곳)
//   cells 칸의 줄(불은 빛살이 있는 동그라미와 점선 동그라미, 구슬은 동그라미와 네모, 배는 강의 왼쪽과 오른쪽, 돌은 검은 돌과 흰 돌, 홀수는 동그라미 테, 짝수는 네모 테, 될 수 있는 수는 아래 점)
//   chips 수 조각(홀수는 둥근 조각, 짝수는 네모 조각, 주머니는 묶은 주머니). 둘씩 묶으면 아래에 묶음 줄
//   grid  판과 도미노
// 색만으로 알리지 않는다(모양과 테가 다르다). 판에는 누르는 것이 없다. 글자는 형식(src/formats/riddles.js)이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다.

const NS = 'http://www.w3.org/2000/svg';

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

function textOf(x, y, text, className, size) {
  const node = svgOf('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': size }, className);
  node.textContent = text;
  return node;
}

// ---- 둥글게 선 사람들 ----

function ringNode(figure, label) {
  const size = 240;
  const center = size / 2;
  const radius = figure.n <= 3 ? 70 : 88;
  const at = (index) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / figure.n;
    return [center + radius * Math.cos(angle), center + radius * Math.sin(angle)];
  };
  const svg = svgOf('svg', { viewBox: `0 0 ${size} ${size}`, role: 'img', 'aria-label': label }, 'rq-svg rq-ring');
  for (const [a, b] of figure.edges ?? []) {
    const [x1, y1] = at(a);
    const [x2, y2] = at(b);
    svg.append(svgOf('line', { x1, y1, x2, y2 }, 'rq-edge'));
  }
  // 건넨 공: 사람에서 옆 사람 쪽으로 화살(둥글게 휜 줄)
  for (const [from, to] of figure.arrows ?? []) {
    const [x1, y1] = at(from);
    const [x2, y2] = at(to);
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    // 시계 방향으로 건넨 공은 바깥으로 크게, 반대쪽은 안쪽으로 작게 휘어 서로 겹치지 않게 한다
    const out = to === (from + 1) % figure.n ? 1.4 : 1.1;
    const cx = center + (mx - center) * out;
    const cy = center + (my - center) * out;
    // 끝은 받는 사람의 동그라미 바로 앞
    const dx = x2 - cx;
    const dy = y2 - cy;
    const length = Math.hypot(dx, dy);
    const ex = x2 - (dx / length) * 20;
    const ey = y2 - (dy / length) * 20;
    svg.append(svgOf('path', { d: `M${x1},${y1} Q${cx},${cy} ${ex},${ey}` }, 'rq-arrow'));
    const ux = dx / length;
    const uy = dy / length;
    svg.append(svgOf('path', { d: `M${ex + ux * 6},${ey + uy * 6} L${ex - ux * 6 - uy * 6},${ey - uy * 6 + ux * 6} L${ex - ux * 6 + uy * 6},${ey - uy * 6 - ux * 6} Z` }, 'rq-arrow-head'));
  }
  if (figure.clash) {
    const [x1, y1] = at(figure.clash[0]);
    const [x2, y2] = at(figure.clash[1]);
    svg.append(svgOf('line', { x1, y1, x2, y2 }, 'rq-clash'));
  }
  for (let index = 0; index < figure.n; index++) {
    const [x, y] = at(index);
    const mark = figure.marks?.[index] ?? null;
    if (mark === 'odd') svg.append(svgOf('circle', { cx: x, cy: y, r: 22 }, 'rq-odd-ring'));
    if (mark === 'two') svg.append(svgOf('rect', { x: x - 21, y: y - 21, width: 42, height: 42, rx: 4 }, 'rq-two'));
    svg.append(svgOf('circle', { cx: x, cy: y, r: 16 }, `rq-person${mark === 'zero' ? ' zero' : ''}`));
    if (figure.labels) svg.append(textOf(x, y, String(figure.labels[index]), 'rq-person-n', 18));
    const hat = figure.hats?.[index];
    if (hat !== undefined && hat !== null) {
      // 모자는 사람의 바깥쪽에(동그란 모자와 세모 모자)
      const angle = -Math.PI / 2 + (2 * Math.PI * index) / figure.n;
      const hx = x + 27 * Math.cos(angle);
      const hy = y + 27 * Math.sin(angle);
      if (hat === 0) svg.append(svgOf('circle', { cx: hx, cy: hy, r: 9 }, 'rq-hat round'));
      else svg.append(svgOf('path', { d: `M${hx},${hy - 11} L${hx + 10},${hy + 8} L${hx - 10},${hy + 8} Z` }, 'rq-hat tri'));
    }
  }
  return svg;
}

// ---- 칸의 줄 ----

const CELL = 46;

/** 칸 하나의 표시 */
function cellMark(group, mark, x, y) {
  const cx = x + CELL / 2;
  const cy = y + CELL / 2 - 5;
  if (mark === 'on') {
    for (let ray = 0; ray < 8; ray++) {
      const angle = (Math.PI * ray) / 4;
      group.append(svgOf('line', { x1: cx + 11 * Math.cos(angle), y1: cy + 11 * Math.sin(angle), x2: cx + 16 * Math.cos(angle), y2: cy + 16 * Math.sin(angle) }, 'rq-ray'));
    }
    group.append(svgOf('circle', { cx, cy, r: 9 }, 'rq-bulb on'));
  }
  if (mark === 'off') group.append(svgOf('circle', { cx, cy, r: 9 }, 'rq-bulb off'));
  if (mark === 'round') group.append(svgOf('circle', { cx, cy, r: 11 }, 'rq-bead'));
  if (mark === 'square') group.append(svgOf('rect', { x: cx - 10, y: cy - 10, width: 20, height: 20 }, 'rq-bead'));
  if (mark === 'near' || mark === 'far') {
    group.append(svgOf('path', { d: `M${cx},${y + 4} q4,6 0,12 q-4,6 0,12 q4,6 0,12` }, 'rq-river'));
    const bx = mark === 'near' ? x + 11 : x + CELL - 11;
    group.append(svgOf('path', { d: `M${bx - 8},${cy - 3} L${bx + 8},${cy - 3} L${bx + 5},${cy + 4} L${bx - 5},${cy + 4} Z` }, 'rq-boat'));
  }
  if (mark === 'first') group.append(svgOf('circle', { cx, cy, r: 11 }, 'rq-stone first'));
  if (mark === 'second') group.append(svgOf('circle', { cx, cy, r: 11 }, 'rq-stone second'));
  if (mark === 'left' || mark === 'right' || mark === 'gone') {
    // 장갑: 엄지가 왼쪽이나 오른쪽에 붙은 모양. 잃은 짝은 점선 테두리
    const thumb = mark === 'right' ? 1 : -1;
    group.append(svgOf('rect', { x: cx - 7, y: cy - 10, width: 14, height: 20, rx: 6 }, `rq-glove${mark === 'gone' ? ' gone' : ''}`));
    group.append(svgOf('rect', { x: cx + thumb * 7 - 3, y: cy - 2, width: 6, height: 9, rx: 3 }, `rq-glove${mark === 'gone' ? ' gone' : ''}`));
  }
  if (mark === 'ask') group.append(textOf(cx, cy, '?', 'rq-ask', 22));
}

/** 수가 표시의 아래에 작게 놓이는 표시 */
const SHAPED = ['on', 'off', 'round', 'square', 'near', 'far', 'first', 'second', 'left', 'right', 'gone', 'ask'];

function cellsNode(figure, label) {
  const cols = Math.min(figure.cols, figure.items.length);
  const rows = Math.ceil(figure.items.length / cols);
  const svg = svgOf('svg', { viewBox: `0 0 ${cols * CELL + 4} ${rows * CELL + 4}`, role: 'img', 'aria-label': label }, 'rq-svg rq-cells');
  svg.style.setProperty('--cols', String(cols));
  figure.items.forEach((item, index) => {
    const x = 2 + (index % cols) * CELL;
    const y = 2 + Math.floor(index / cols) * CELL;
    const group = svgOf('g');
    if (item.gap) {
      group.append(textOf(x + CELL / 2, y + CELL / 2, '…', 'rq-gap', 22));
      svg.append(group);
      return;
    }
    const frame = ['rq-cell', item.ring ? 'ring' : '', item.pick ? 'pick' : ''].filter(Boolean).join(' ');
    group.append(svgOf('rect', { x: x + 2, y: y + 2, width: CELL - 4, height: CELL - 4, rx: 6 }, frame));
    if (SHAPED.includes(item.mark)) {
      cellMark(group, item.mark, x, y);
      if (item.text) group.append(textOf(x + CELL / 2, y + CELL - 9, item.text, 'rq-cell-n small', 12));
    } else {
      if (item.mark === 'odd') group.append(svgOf('circle', { cx: x + CELL / 2, cy: y + CELL / 2, r: 15 }, 'rq-odd-mark'));
      if (item.mark === 'even') group.append(svgOf('rect', { x: x + 8, y: y + 8, width: CELL - 16, height: CELL - 16 }, 'rq-even-mark'));
      if (item.mark === 'reach') group.append(svgOf('circle', { cx: x + CELL / 2, cy: y + CELL - 9, r: 4 }, 'rq-reach'));
      if (item.text) group.append(textOf(x + CELL / 2, y + CELL / 2 - (item.mark === 'reach' ? 3 : 0), item.text, 'rq-cell-n', 17));
    }
    svg.append(group);
  });
  return svg;
}

// ---- 수 조각 ----

function chipsNode(figure, label) {
  const width = 50;
  const count = figure.items.length + (figure.more ? 1 : 0);
  const perRow = Math.min(10, count);
  const rows = Math.ceil(count / perRow);
  const rowHeight = figure.pair ? 64 : 54;
  const svg = svgOf('svg', { viewBox: `0 0 ${perRow * width + 4} ${rows * rowHeight + 4}`, role: 'img', 'aria-label': label }, 'rq-svg rq-chips');
  svg.style.setProperty('--cols', String(perRow));
  figure.items.forEach((item, index) => {
    const cx = 2 + (index % perRow) * width + width / 2;
    const cy = 2 + Math.floor(index / perRow) * rowHeight + 24;
    if (item.mark === 'even') svg.append(svgOf('rect', { x: cx - 19, y: cy - 19, width: 38, height: 38, rx: 3 }, 'rq-chip even'));
    else if (item.mark === 'pocket') {
      svg.append(svgOf('path', { d: `M${cx - 18},${cy - 8} Q${cx - 22},${cy + 20} ${cx},${cy + 20} Q${cx + 22},${cy + 20} ${cx + 18},${cy - 8} Z` }, 'rq-chip pocket'));
      svg.append(svgOf('path', { d: `M${cx - 10},${cy - 18} L${cx},${cy - 8} L${cx + 10},${cy - 18}` }, 'rq-pocket-tie'));
    } else svg.append(svgOf('circle', { cx, cy, r: 19 }, `rq-chip${item.mark === 'odd' ? ' odd' : ''}`));
    svg.append(textOf(cx, cy + (item.mark === 'pocket' ? 5 : 0), item.text, 'rq-chip-n', 16));
    // 둘씩 묶음: 짝의 둘째 조각 아래에 둘을 잇는 줄
    if (figure.pair && index % 2 === 1 && index % perRow !== 0) svg.append(svgOf('path', { d: `M${cx - width - 14},${cy + 26} L${cx - width - 14},${cy + 32} L${cx + 14},${cy + 32} L${cx + 14},${cy + 26}` }, 'rq-pair'));
  });
  if (figure.more) {
    const index = figure.items.length;
    svg.append(textOf(2 + (index % perRow) * width + width / 2, 2 + Math.floor(index / perRow) * rowHeight + 24, '…', 'rq-gap', 22));
  }
  return svg;
}

// ---- 판과 도미노 ----

function gridNode(figure, label) {
  const cell = 40;
  const svg = svgOf('svg', { viewBox: `0 0 ${figure.w * cell + 4} ${figure.h * cell + 4}`, role: 'img', 'aria-label': label }, 'rq-svg rq-grid');
  for (let r = 0; r < figure.h; r++) for (let c = 0; c < figure.w; c++) svg.append(svgOf('rect', { x: 2 + c * cell, y: 2 + r * cell, width: cell, height: cell }, 'rq-grid-cell'));
  for (const [r1, c1, r2, c2] of figure.dominoes) {
    const top = Math.min(r1, r2);
    const left = Math.min(c1, c2);
    const across = r1 === r2;
    svg.append(svgOf('rect', { x: 2 + left * cell + 4, y: 2 + top * cell + 4, width: (across ? 2 : 1) * cell - 8, height: (across ? 1 : 2) * cell - 8, rx: 6 }, 'rq-domino'));
    if (across) svg.append(svgOf('line', { x1: 2 + (left + 1) * cell, y1: 2 + top * cell + 8, x2: 2 + (left + 1) * cell, y2: 2 + (top + 1) * cell - 8 }, 'rq-domino-mid'));
    else svg.append(svgOf('line', { x1: 2 + left * cell + 8, y1: 2 + (top + 1) * cell, x2: 2 + (left + 1) * cell - 8, y2: 2 + (top + 1) * cell }, 'rq-domino-mid'));
  }
  return svg;
}

/**
 * 그림 하나. label은 그림을 말로 한 것(화면 읽기), note는 그림 아래 한 줄
 * @param {object} figure
 * @param {{label?: string, note?: string, small?: boolean}} options
 */
export function figureNode(figure, { label = '', note = '', small = false } = {}) {
  const box = el('figure', `rq-figure rq-${figure.type}-box${small ? ' small' : ''}`);
  if (figure.type === 'ring') box.append(ringNode(figure, label));
  if (figure.type === 'cells') box.append(cellsNode(figure, label));
  if (figure.type === 'chips') box.append(chipsNode(figure, label));
  if (figure.type === 'grid') box.append(gridNode(figure, label));
  if (note) box.append(el('figcaption', 'rq-note', note));
  return box;
}

/**
 * 판: 수수께끼 자리 표시, 물음과 이야기 그림, 해 본 그림과 사실들
 * @param {HTMLElement} root
 * @param {object} view label, dots [{state, label}], title, question, scene {figure, label}, played {figures [{figure, label, note}], picked, facts [글]} 또는 null, small
 */
export function drawBoard(root, view) {
  root.className = `rq-board${view.small ? ' small-view' : ''}`;
  root.setAttribute('aria-label', view.label);
  const parts = [];
  if (view.dots && view.dots.length > 1) {
    const dots = el('div', 'rq-dots');
    for (const dot of view.dots) {
      const item = el('span', `rq-dot ${dot.state}`);
      item.setAttribute('role', 'img');
      item.setAttribute('aria-label', dot.label);
      dots.append(item);
    }
    parts.push(dots);
  }
  const card = el('section', 'rq-card');
  if (view.title) card.append(el('h3', 'rq-title', view.title));
  const ask = el('div', 'rq-ask-row');
  ask.append(el('p', 'rq-question', view.question));
  if (view.scene) ask.append(figureNode(view.scene.figure, { label: view.scene.label, small: true }));
  card.append(ask);
  parts.push(card);
  if (view.played) {
    const played = el('section', 'rq-played');
    if (view.played.picked) played.append(el('p', 'rq-picked', view.played.picked));
    const row = el('div', 'rq-figures');
    for (const item of view.played.figures) row.append(figureNode(item.figure, { label: item.label, note: item.note }));
    played.append(row);
    const facts = el('ul', 'rq-facts');
    for (const fact of view.played.facts) facts.append(el('li', '', fact));
    played.append(facts);
    parts.push(played);
  }
  root.replaceChildren(...parts);
}

/**
 * 작은 그림(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록). 글은 없다.
 * 수수께끼마다 카드 한 장. 카드에는 그 갈래의 작은 모양(둥근 사람들, 수 줄, 번갈아 바뀌는 것, 수 조각, 물음표)을 그리고, 푼 카드는 아래에 채운 점이 있다.
 * @param {object} view families [갈래], done [푼 것인가], blank
 */
export function drawMini(root, view) {
  root.className = 'rq-board small';
  const svg = svgOf('svg', { viewBox: '0 0 200 130', 'aria-hidden': 'true' }, 'rq-mini');
  const families = view.blank ? ['blank', 'blank', 'blank'] : view.families;
  const count = families.length;
  const width = count === 1 ? 90 : 58;
  const gap = 8;
  const left = (200 - count * width - (count - 1) * gap) / 2;
  families.forEach((family, index) => {
    const x = left + index * (width + gap);
    const cx = x + width / 2;
    svg.append(svgOf('rect', { x, y: 10, width, height: 96, rx: 10 }, `rq-mini-card${view.blank ? ' blank' : ''}`));
    if (family === 'situ' || family === 'mix') {
      for (let at = 0; at < 5; at++) {
        const angle = -Math.PI / 2 + (2 * Math.PI * at) / 5;
        svg.append(svgOf('circle', { cx: cx + 17 * Math.cos(angle), cy: 52 + 17 * Math.sin(angle), r: 5 }, 'rq-mini-person'));
      }
      if (family === 'mix') svg.append(textOf(cx, 52, '?', 'rq-mini-ask', 16));
    }
    if (family === 'total' || family === 'sum') {
      for (let at = 0; at < 3; at++) svg.append(svgOf(family === 'sum' && at % 2 === 0 ? 'circle' : 'rect', family === 'sum' && at % 2 === 0 ? { cx: cx, cy: 30 + at * 22, r: 8 } : { x: cx - 8, y: 22 + at * 22, width: 16, height: 16 }, 'rq-mini-chip'));
    }
    if (family === 'flip' || family === 'made') {
      for (let at = 0; at < 4; at++) {
        const y = 28 + at * 16;
        if (at % 2 === 0) svg.append(svgOf('circle', { cx, cy: y, r: 6 }, 'rq-mini-on'));
        else svg.append(svgOf('circle', { cx, cy: y, r: 6 }, 'rq-mini-off'));
      }
    }
    if (family === 'blank') svg.append(textOf(cx, 58, '?', 'rq-mini-ask', 22));
    if (view.done?.[index]) svg.append(svgOf('circle', { cx, cy: 118, r: 6 }, 'rq-mini-done'));
    else svg.append(svgOf('circle', { cx, cy: 118, r: 6 }, 'rq-mini-todo'));
  });
  root.replaceChildren(svg);
}

/** 그림 카드: 그림들과 그 아래 한 줄(풀이, "왜 그럴까?") */
export function card(nodes, note = '') {
  const box = el('div', 'rq-sheet-card');
  const row = el('div', 'rq-figures');
  row.append(...nodes);
  box.append(row);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}

/** 판 하나를 떼어 낸 칸에 그린다(풀이 종이) */
export function detached(draw, view) {
  const root = el('div');
  draw(root, view);
  return root;
}
