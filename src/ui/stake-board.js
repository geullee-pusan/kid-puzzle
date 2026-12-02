// 끊긴 내기 나누기의 판을 그린다: 두 사람(이름, 먼저 이길 판 수만큼의 자리와 이긴 판), 두 접시의 사탕, 나눈 것의 띠들,
// 남은 판을 끝까지 늘어놓은 것(동전의 줄, 주사위 눈의 칸, 이긴 판 수마다 센 표), 작은 그림(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록), 종이의 그림 카드와 표.
// 색만으로 알리지 않는다.
//   가온은 동그라미(점무늬 바탕), 나래는 각진 네모와 마름모 자리(빗금 바탕)이고 이름의 첫 글자가 함께 적힌다. 띠의 두 쪽도 같은 무늬와 글이다
//   누가 이긴 뒤에 마저 던진 판은 점선 테두리에 흐리게 그린다
// 글자는 형식(src/formats/stake.js)이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다.

const NS = 'http://www.w3.org/2000/svg';
const SIDE_CLASS = ['first', 'second'];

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

/** 이긴 판의 자리 하나(가온은 동그라미, 나래는 마름모). 이긴 판이면 채운다 */
function slotShape(side, x, y, r, won) {
  const className = `sk-slot ${SIDE_CLASS[side]}${won ? ' won' : ''}`;
  if (side === 0) return svgOf('circle', { cx: x, cy: y, r }, className);
  return svgOf('path', { d: `M${x},${y - r - 2} L${x + r + 2},${y} L${x},${y + r + 2} L${x - r - 2},${y} Z` }, className);
}

/** 한 사람의 자리들: 먼저 이길 판 수만큼, 이긴 판은 채운다 */
function slotsNode(friend) {
  const step = 40;
  const svg = svgOf('svg', { viewBox: `0 0 ${friend.goal * step} 44`, role: 'img', 'aria-label': friend.label }, 'sk-slots');
  for (let at = 0; at < friend.goal; at++) svg.append(slotShape(friend.side, at * step + step / 2, 22, 14, at < friend.won));
  return svg;
}

/** 사탕 하나(둥근 몸통과 양쪽 매듭) */
function sweetParts(x, y, side) {
  return [
    svgOf('path', { d: `M${x - 9},${y} L${x - 16},${y - 6} L${x - 16},${y + 6} Z` }, `sk-wrap ${SIDE_CLASS[side]}`),
    svgOf('path', { d: `M${x + 9},${y} L${x + 16},${y - 6} L${x + 16},${y + 6} Z` }, `sk-wrap ${SIDE_CLASS[side]}`),
    svgOf('circle', { cx: x, cy: y, r: 10 }, `sk-sweet ${SIDE_CLASS[side]}`),
  ];
}

/** 접시 하나와 사탕들(한 줄에 여섯 개) */
function plateNode(plate, side) {
  const perRow = 6;
  const rows = Math.max(1, Math.ceil(plate.count / perRow));
  const height = 30 + rows * 26;
  const svg = svgOf('svg', { viewBox: `0 0 240 ${height}`, role: 'img', 'aria-label': plate.label }, 'sk-plate');
  svg.append(svgOf('ellipse', { cx: 120, cy: height - 16, rx: 116, ry: 14 }, 'sk-dish'));
  for (let index = 0; index < plate.count; index++) {
    const row = Math.floor(index / perRow);
    const col = index % perRow;
    svg.append(...sweetParts(30 + col * 36, height - 30 - row * 26, side));
  }
  return svg;
}

/** 한 사람의 칸: 이름, 자리들, 이긴 판의 글, 접시 */
function friendNode(friend, plate) {
  const box = el('div', `sk-friend ${SIDE_CLASS[friend.side]}`);
  const head = el('div', 'sk-friend-head');
  head.append(el('span', `sk-mark ${SIDE_CLASS[friend.side]}`, friend.mark), el('strong', 'sk-name', friend.name));
  box.append(head, slotsNode(friend), el('span', 'sk-won', friend.wonText));
  if (plate) box.append(plateNode(plate, friend.side), el('strong', 'sk-plate-n', plate.text));
  return box;
}

/**
 * 나눈 것의 띠 하나: 제목, 두 쪽(가온은 점무늬, 나래는 빗금)으로 나눈 막대, 그 아래 두 쪽의 글.
 * @param {object} strip title, label, kind, parts [{share, text}, {share, text}]
 */
export function stripNode(strip) {
  const box = el('div', `sk-strip${strip.kind ? ` ${strip.kind}` : ''}`);
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', strip.label);
  box.append(el('span', 'sk-strip-title', strip.title));
  const bar = el('span', 'sk-strip-bar');
  const whole = strip.parts[0].share + strip.parts[1].share;
  strip.parts.forEach((part, side) => {
    const piece = el('span', `sk-part ${SIDE_CLASS[side]}`);
    piece.style.width = whole === 0 ? '50%' : `${(100 * part.share) / whole}%`;
    bar.append(piece);
  });
  const texts = el('span', 'sk-strip-texts');
  texts.append(el('span', 'sk-strip-text first', strip.parts[0].text), el('span', 'sk-strip-text second', strip.parts[1].text));
  box.append(bar, texts);
  return box;
}

/** 띠들 */
export function stripsNode(strips) {
  const box = el('div', 'sk-strips');
  for (const strip of strips) box.append(stripNode(strip));
  return box;
}

/** 판 하나의 결과를 동그라미나 마름모의 글자로 */
function chipNode(side, mark, after = false) {
  return el('span', `sk-chip ${SIDE_CLASS[side]}${after ? ' after' : ''}`, mark);
}

/** 작은 사탕들(줄마다의 몫) */
function sweetsNode(count, side) {
  const box = el('span', 'sk-dots');
  for (let index = 0; index < count; index++) box.append(el('span', `sk-dot ${SIDE_CLASS[side]}`));
  return box;
}

/**
 * 남은 판을 끝까지 늘어놓은 것.
 *   rows  동전: 줄마다 판마다의 결과(누가 이긴 뒤에 마저 던진 판은 흐리게), 먼저 닿은 사람, 그 줄의 몫(사탕)
 *   grid  주사위: 남은 판이 1판이면 눈 여섯 칸, 2판이면 첫째 판(줄)과 둘째 판(칸)의 36칸. 칸마다 먼저 닿은 사람
 *   table 가온이 이긴 판 수마다 센 표
 * @param {object} view kind, title, marks, names, notes, ...
 */
export function layNode(view) {
  const box = el('div', `sk-lay ${view.kind}`);
  box.append(el('p', 'sk-lay-title', view.title));
  if (view.kind === 'rows') {
    const list = el('div', `sk-rows${view.rows.length > 8 ? ' two' : ''}`);
    for (const row of view.rows) {
      const line = el('div', `sk-row ${SIDE_CLASS[row.winner]}`);
      line.setAttribute('role', 'img');
      line.setAttribute('aria-label', row.label);
      const chips = el('span', 'sk-row-chips');
      row.wins.forEach((side, at) => chips.append(chipNode(side, view.marks[side], at > row.endAt)));
      line.append(chips, el('strong', `sk-row-who ${SIDE_CLASS[row.winner]}`, view.names[row.winner]));
      if (row.sweets > 0) line.append(sweetsNode(row.sweets, row.winner));
      list.append(line);
    }
    box.append(list);
  } else if (view.kind === 'grid') {
    const table = el('table', 'sk-grid');
    table.setAttribute('aria-label', view.title);
    const head = el('tr');
    head.append(el('th', 'sk-corner', view.corner));
    for (let face = 1; face <= 6; face++) head.append(el('th', '', String(face)));
    table.append(head);
    const lines = view.rest === 1 ? [null] : [1, 2, 3, 4, 5, 6];
    for (const first of lines) {
      const line = el('tr');
      line.append(el('th', '', first === null ? view.single : String(first)));
      for (let face = 1; face <= 6; face++) {
        const cell = view.cells.find((item) => (first === null ? item.faces[0] === face : item.faces[0] === first && item.faces[1] === face));
        const td = el('td', `sk-cell ${SIDE_CLASS[cell.winner]}`);
        td.setAttribute('aria-label', cell.label);
        td.append(chipNode(cell.winner, view.marks[cell.winner]));
        line.append(td);
      }
      table.append(line);
    }
    box.append(table);
  } else {
    const table = el('table', 'sk-table');
    const head = el('tr');
    for (const text of view.heads) head.append(el('th', '', text));
    table.append(head);
    for (const row of view.rows) {
      const line = el('tr', `sk-table-row ${SIDE_CLASS[row.winner]}`);
      row.cells.forEach((text, index) => {
        const td = el('td', '', index === row.cells.length - 1 ? '' : text);
        if (index === row.cells.length - 1) td.append(chipNode(row.winner, view.marks[row.winner]), el('span', 'sk-table-who', text));
        line.append(td);
      });
      table.append(line);
    }
    box.append(table);
  }
  for (const note of view.notes ?? []) box.append(el('p', 'sk-lay-note', note));
  return box;
}

/**
 * 판.
 * @param {object} view label, small, head, chance, friends [{side, name, mark, goal, won, label, wonText}], plates [{count, text, label}] | null,
 *   proposal(띠) | null, strips(띠들) | null, lay(layNode의 값) | null
 */
export function drawBoard(root, view) {
  root.className = `sk-board${view.small ? ' small-view' : ''}`;
  root.setAttribute('aria-label', view.label);
  const parts = [];
  const top = el('div', 'sk-head');
  top.append(el('strong', 'sk-goal', view.head), el('span', 'sk-chance', view.chance));
  parts.push(top);
  const pair = el('div', 'sk-pair');
  view.friends.forEach((friend, side) => pair.append(friendNode(friend, view.plates ? view.plates[side] : null)));
  parts.push(pair);
  if (view.proposal) parts.push(stripsNode([view.proposal]));
  if (view.strips) parts.push(stripsNode(view.strips));
  if (view.lay) parts.push(layNode(view.lay));
  root.replaceChildren(...parts);
}

/**
 * 작은 그림(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록). 글은 없다.
 * @param {object} view goal, won [가온, 나래], share [가온, 나래](사탕 수), die(주사위로 정하는 판인가), blank
 */
export function drawMini(root, view) {
  root.className = 'sk-board small';
  const svg = svgOf('svg', { viewBox: '0 0 200 130', 'aria-hidden': 'true' }, 'sk-mini');
  [0, 1].forEach((side) => {
    const left = side === 0 ? 8 : 108;
    // 자리들
    const goal = view.goal ?? 3;
    const step = Math.min(22, 84 / goal);
    for (let at = 0; at < goal; at++) svg.append(slotShape(side, left + 10 + at * step, 16, 7, !view.blank && at < (view.won?.[side] ?? 0)));
    // 접시와 사탕(많아야 열두 개만 그린다)
    svg.append(svgOf('ellipse', { cx: left + 42, cy: 112, rx: 42, ry: 8 }, 'sk-dish'));
    const count = view.blank ? 0 : Math.min(12, view.share?.[side] ?? 0);
    for (let index = 0; index < count; index++) {
      const row = Math.floor(index / 4);
      const col = index % 4;
      svg.append(svgOf('circle', { cx: left + 15 + col * 18, cy: 98 - row * 18, r: 7 }, `sk-sweet ${SIDE_CLASS[side]}`));
    }
  });
  if (view.die) {
    svg.append(svgOf('rect', { x: 86, y: 44, width: 28, height: 28, rx: 6 }, 'sk-mini-die'));
    svg.append(svgOf('circle', { cx: 100, cy: 58, r: 4 }, 'sk-mini-pip'));
  } else svg.append(svgOf('circle', { cx: 100, cy: 58, r: 14 }, 'sk-mini-coin'));
  root.replaceChildren(svg);
}

/** 그림 카드: 그림 하나와 그 아래 한 줄(풀이, "왜 그럴까?") */
export function card(node, note = '', { big = false } = {}) {
  const box = el('div', big ? 'sk-card big' : 'sk-card');
  box.append(node);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}

/** 표("왜 그럴까?"의 끝 장) */
export function tableCard(heads, rows, note) {
  const table = el('table', 'sk-table');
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

/** "왜 그럴까?"의 끝난 길 그림: 줄마다 판마다의 결과와 그 길로 끝난 수의 막대 */
export function pathsNode(view) {
  const box = el('div', 'sk-paths');
  const most = Math.max(1, ...view.rows.map((row) => row.count));
  for (const row of view.rows) {
    const line = el('div', 'sk-path');
    line.setAttribute('role', 'img');
    line.setAttribute('aria-label', row.label);
    const chips = el('span', 'sk-row-chips');
    row.path.forEach((side) => chips.append(chipNode(side, view.marks[side])));
    const bar = el('span', 'sk-path-bar');
    const fill = el('span', `sk-path-fill ${SIDE_CLASS[row.winner]}`);
    fill.style.width = `${(100 * row.count) / most}%`;
    bar.append(fill);
    line.append(chips, bar, el('strong', 'sk-path-n', row.countText));
    box.append(line);
  }
  return box;
}

/** 판 하나를 떼어 낸 칸에 그린다(풀이 종이, 만들기의 그림) */
export function detached(draw, view) {
  const root = el('div');
  draw(root, view);
  return root;
}
