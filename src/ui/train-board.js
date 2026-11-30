// 기차 비켜 가기의 판을 그린다: 가로로 놓인 큰길, 갈림목에서 오른쪽 위로 갈라지는 막다른 곁길, 기관차와 칸, 끝 자리(흐린 점선 그림), 고리.
// 누를 수 있는 판에서는 기관차를 누르면 고르고, 이웃한 둘 사이의 고리 단추를 누르면 떼거나 잇는다.
// 보기만 하는 그림(처음 화면, 공책, 풀이, "왜 그럴까?")은 같은 모양을 작게 그린다(고리 단추 없이).
// 색만으로 알리지 않는다: 동그라미 기차는 기관차와 칸에 동그라미 표, 네모 기차는 네모 표가 붙는다. 칸은 표 안에 번호(대본의 글자)가 있다.
//   이어진 고리는 두 칸 사이의 굵은 막대와 꽉 찬 고리 단추, 떨어진 고리는 속이 빈 두 반원이다. 고른 기관차는 굵은 금빛 테와 위의 세모 표시다.
//   갈림목이 가리키는 길은 진한 실선, 다른 길은 흐린 점선이다. 끝 자리는 점선 테두리의 흐린 그림이다.
// 글자는 형식(src/formats/train.js)이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다. 시간을 재는 것이 없다.

const NS = 'http://www.w3.org/2000/svg';
const UNIT = 100; // 칸 하나의 너비
const ROW = 100; // 줄 하나의 높이
const GAP = 64; // 곁길 줄과 큰길 줄 사이
const LINK = 80; // 고리 단추 줄의 높이(누를 수 있는 판)
const EDGE = 10;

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

/** 판의 자리: 칸 번호 → 칸의 왼쪽 위 (x, y). 곁길 칸은 큰길 at + 1부터의 칸 위에 놓인다 */
function layout(board, live) {
  // 보기만 하는 그림은 곁길 위에 방금 움직인 기관차의 화살표가 들어갈 자리를 둔다
  const top = live ? LINK : 36;
  const spurY = top;
  const mainY = top + ROW + GAP;
  const cellXY = (cell) => (cell < board.main ? { x: cell * UNIT, y: mainY } : { x: (board.at + 1 + cell - board.main) * UNIT, y: spurY });
  const width = Math.max(board.main, board.at + 1 + board.spur) * UNIT;
  const height = mainY + ROW + (live ? LINK : 12);
  return { cellXY, width, height, spurY, mainY };
}

/** 선로 그림: 큰길, 곁길, 갈림목(가리키는 길은 실선, 다른 길은 점선) */
function drawTrack(svg, board, place, sw) {
  const { cellXY, mainY, spurY } = place;
  const mid = ROW * 0.78; // 바퀴가 닿는 높이
  const at = cellXY(board.at);
  const right = board.at + 1 < board.main ? cellXY(board.at + 1) : null;
  const first = cellXY(board.main);
  const lastSpur = cellXY(board.main + board.spur - 1);
  // 침목: 칸마다 짧은 세로 막대 둘
  for (let cell = 0; cell < board.main + board.spur; cell++) {
    const { x, y } = cellXY(cell);
    for (const dx of [26, 74]) svg.append(make('line', { x1: x + dx, y1: y + mid - 10, x2: x + dx, y2: y + mid + 10 }, 'tn-tie'));
  }
  // 갈림목 왼쪽의 큰길
  svg.append(make('line', { x1: 0, y1: mainY + mid, x2: at.x + UNIT / 2, y2: mainY + mid }, 'tn-rail'));
  // 갈림목 오른쪽의 큰길
  if (right) {
    svg.append(make('line', { x1: at.x + UNIT / 2, y1: mainY + mid, x2: right.x + UNIT / 2, y2: mainY + mid }, sw === 0 ? 'tn-rail' : 'tn-rail off'));
    svg.append(make('line', { x1: right.x + UNIT / 2, y1: mainY + mid, x2: board.main * UNIT, y2: mainY + mid }, 'tn-rail'));
  }
  // 곁길: 갈림목에서 비스듬히 올라가 곁길 끝까지, 끝에는 막는 판
  svg.append(make('line', { x1: at.x + UNIT / 2, y1: mainY + mid, x2: first.x + UNIT / 2, y2: spurY + mid }, sw === 1 ? 'tn-rail' : 'tn-rail off'));
  svg.append(make('line', { x1: first.x + UNIT / 2, y1: spurY + mid, x2: lastSpur.x + UNIT - 6, y2: spurY + mid }, 'tn-rail'));
  svg.append(make('rect', { x: lastSpur.x + UNIT - 8, y: spurY + mid - 24, width: 10, height: 34, rx: 3 }, 'tn-stop'));
  // 갈림목 표시: 갈림목 칸 아래의 세모가 가리키는 길 쪽을 본다
  const cx = at.x + UNIT / 2;
  const cy = mainY + ROW + 6;
  const tip = sw === 1 ? `${cx + 16},${cy - 4}` : `${cx + 20},${cy + 10}`;
  svg.append(make('polygon', { points: `${cx - 12},${cy + 2} ${cx - 12},${cy + 18} ${tip}` }, 'tn-switch-mark'));
}

/** 기차 표(동그라미 기차는 동그라미, 네모 기차는 네모) */
function emblem(train, cx, cy, r, className) {
  if (train === 0) return make('circle', { cx, cy, r }, className);
  return make('rect', { x: cx - r, y: cy - r, width: 2 * r, height: 2 * r, rx: r * 0.18 }, className);
}

/** 기관차나 칸 하나 */
function unitArt(unit, x, y, { ghost = false, label = '' } = {}) {
  const group = make('g', {}, `tn-unit train-${unit.train}${unit.kind === 'engine' ? ' engine' : ' car'}${ghost ? ' ghost' : ''}`);
  if (unit.kind === 'engine') {
    group.append(make('rect', { x: x + 8, y: y + 34, width: 84, height: 40, rx: 8 }, 'tn-body'));
    group.append(make('rect', { x: x + 22, y: y + 8, width: 56, height: 32, rx: 6 }, 'tn-cab'));
    group.append(emblem(unit.train, x + 50, y + 24, 11, 'tn-emblem'));
  } else {
    group.append(make('rect', { x: x + 10, y: y + 22, width: 80, height: 52, rx: 6 }, 'tn-body'));
    group.append(emblem(unit.train, x + 50, y + 48, 19, 'tn-emblem'));
    const text = make('text', { x: x + 50, y: y + 49, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, 'tn-label');
    text.textContent = label;
    group.append(text);
  }
  if (!ghost) for (const dx of [28, 72]) group.append(make('circle', { cx: x + dx, cy: y + 80, r: 9 }, 'tn-wheel'));
  return group;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   board     판(src/core/train.js)
 *   pos, sw   지금 자리와 갈림목
 *   links     이어진 고리(linkKey의 목록). 누를 수 있는 판에서 쓴다
 *   pairs     이웃한 둘의 목록(고리 단추를 놓을 자리)
 *   ghost     끝 자리를 흐리게 그린다
 *   selected  고른 기관차(없으면 −1)
 *   moved     방금 움직인 기관차와 쪽 { engine, dir }(작은 그림에서 화살표를 그린다)
 *   carLabel  (unit) → 칸에 적을 글자
 *   labels    { board, unit(index), link(a, b, on) } 읽어 줄 이름(누를 수 있는 판)
 *   onUnit    (번호) → 기관차를 눌렀을 때
 *   onLink    (a, b) → 고리 단추를 눌렀을 때
 *   onCell    (큰길 칸 번호) → 빈 큰길 칸을 눌렀을 때(직접 만들기에서 갈림목 자리 고르기)
 *   small     작은 그림으로 그린다
 */
export function drawTrain(root, view) {
  const { board, pos, sw = 0, links = [], pairs = [], ghost = true, selected = -1, moved = null, carLabel = () => '', small = false } = view;
  const live = Boolean(view.onUnit);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  root.className = `tn-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const place = layout(board, live);
  root.style.setProperty('--w', String((place.width + 2 * EDGE) / UNIT));
  root.style.setProperty('--h', String((place.height + 2 * EDGE) / UNIT));
  const svg = make('svg', { viewBox: `${-EDGE} ${-EDGE} ${place.width + 2 * EDGE} ${place.height + 2 * EDGE}`, preserveAspectRatio: 'xMidYMid meet' }, 'tn-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');

  // 큰길 칸(직접 만들기에서 누르면 갈림목이 그 자리로 온다)
  if (view.onCell) {
    for (let cell = 1; cell < board.main - 1; cell++) {
      const { x, y } = place.cellXY(cell);
      const spot = make('rect', { x: x + 2, y: y + 2, width: UNIT - 4, height: ROW - 4, rx: 10, 'data-cell': cell, 'data-key': `cell-${cell}`, tabindex: 0, role: 'button' }, cell === board.at ? 'tn-spot at' : 'tn-spot');
      if (view.labels?.cell) spot.setAttribute('aria-label', view.labels.cell(cell));
      svg.append(spot);
    }
  }
  drawTrack(svg, board, place, sw);

  // 끝 자리: 흐린 점선 그림
  if (ghost) {
    board.units.forEach((unit, index) => {
      const { x, y } = place.cellXY(board.goal[index]);
      const shade = make('g', {}, 'tn-ghost');
      shade.append(make('rect', { x: x + 4, y: y + 4, width: UNIT - 8, height: ROW - 8, rx: 12 }, 'tn-ghost-frame'));
      shade.append(unitArt(unit, x, y, { ghost: true, label: carLabel(unit) }));
      svg.append(shade);
    });
  }

  // 이어진 고리: 두 칸 사이의 굵은 막대
  const linked = new Set(links);
  const keyOf = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const centre = (index) => {
    const { x, y } = place.cellXY(pos[index]);
    return { x: x + UNIT / 2, y: y + 54 };
  };
  for (const [a, b] of pairs) {
    if (!linked.has(keyOf(a, b))) continue;
    const p = centre(a);
    const q = centre(b);
    svg.append(make('line', { x1: p.x, y1: p.y, x2: q.x, y2: q.y }, 'tn-bar'));
  }

  // 기관차와 칸
  board.units.forEach((unit, index) => {
    const { x, y } = place.cellXY(pos[index]);
    const group = unitArt(unit, x, y, { label: carLabel(unit) });
    group.setAttribute('data-key', `unit-${index}`);
    if (index === selected) {
      group.classList.add('selected');
      group.insertBefore(make('rect', { x: x + 2, y: y - 2, width: UNIT - 4, height: ROW + 2, rx: 14 }, 'tn-ring'), group.firstChild);
      group.append(make('polygon', { points: `${x + 38},${y - 30} ${x + 62},${y - 30} ${x + 50},${y - 12}` }, 'tn-pick-mark'));
    }
    if (live && unit.kind === 'engine') {
      group.setAttribute('data-unit', String(index));
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-pressed', String(index === selected));
      if (view.labels) group.setAttribute('aria-label', view.labels.unit(index));
      // 누르는 자리: 칸 전체
      group.insertBefore(make('rect', { x, y: y - 4, width: UNIT, height: ROW + 4 }, 'tn-hit'), group.firstChild);
    }
    svg.append(group);
  });

  // 방금 움직인 기관차(작은 그림): 기관차 위에 가는 쪽 화살표
  if (moved) {
    const { x, y } = place.cellXY(pos[moved.engine]);
    const cx = x + UNIT / 2;
    const cy = y - 14;
    const d = moved.dir;
    svg.append(make('polygon', { points: `${cx - 26 * d},${cy - 9} ${cx + 8 * d},${cy - 9} ${cx + 8 * d},${cy - 18} ${cx + 28 * d},${cy} ${cx + 8 * d},${cy + 18} ${cx + 8 * d},${cy + 9} ${cx - 26 * d},${cy + 9}` }, 'tn-arrow'));
  }

  // 고리 단추: 이웃한 둘 사이. 큰길은 아래, 곁길은 위, 갈림목과 곁길 첫 칸 사이는 두 줄 사이에 놓는다
  if (live && view.onLink) {
    for (const [a, b] of pairs) {
      const on = linked.has(keyOf(a, b));
      const p = place.cellXY(pos[a]);
      const q = place.cellXY(pos[b]);
      let cx;
      let cy;
      if (pos[a] < board.main && pos[b] < board.main) {
        cx = Math.max(p.x, q.x);
        cy = place.mainY + ROW + LINK / 2;
      } else if (pos[a] >= board.main && pos[b] >= board.main) {
        cx = Math.max(p.x, q.x);
        cy = place.spurY - LINK / 2 + 4;
      } else {
        cx = (board.at + 1) * UNIT;
        cy = place.spurY + ROW + GAP / 2;
      }
      const button = make('g', { 'data-link': keyOf(a, b), 'data-key': `link-${keyOf(a, b)}`, tabindex: 0, role: 'button', 'aria-pressed': String(on) }, `tn-link${on ? ' on' : ''}`);
      if (view.labels) button.setAttribute('aria-label', view.labels.link(a, b, on));
      button.append(make('circle', { cx, cy, r: 42 }, 'tn-link-hit'));
      if (on) {
        button.append(make('rect', { x: cx - 24, y: cy - 9, width: 48, height: 18, rx: 9 }, 'tn-link-shut'));
      } else {
        button.append(make('path', { d: `M ${cx - 6} ${cy - 13} A 13 13 0 0 0 ${cx - 6} ${cy + 13}` }, 'tn-link-open'));
        button.append(make('path', { d: `M ${cx + 6} ${cy - 13} A 13 13 0 0 1 ${cx + 6} ${cy + 13}` }, 'tn-link-open'));
      }
      svg.append(button);
    }
  }

  const press = (target) => {
    if (target.dataset.unit !== undefined) view.onUnit?.(Number(target.dataset.unit));
    else if (target.dataset.link !== undefined) {
      const [a, b] = target.dataset.link.split('-').map(Number);
      view.onLink?.(a, b);
    } else if (target.dataset.cell !== undefined) view.onCell?.(Number(target.dataset.cell));
  };
  if (live || view.onCell) {
    svg.addEventListener('click', (event) => {
      const target = event.target.closest?.('[data-unit], [data-link], [data-cell]');
      if (target) press(target);
    });
    // 글자판으로도 누를 수 있다.
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target.closest?.('[data-unit], [data-link], [data-cell]');
      if (!target) return;
      event.preventDefault();
      press(target);
    });
  }
  root.replaceChildren(svg);
  if (focused !== undefined) svg.querySelector(`[data-key="${focused}"]`)?.focus?.();
}

/**
 * 움직인 차례를 작은 그림으로 이어 그린다. 처음 모습, 그리고 한 번 움직일 때마다의 모습과 그 아래의 한 줄.
 * @param {object} board
 * @param {{pos: number[], sw: number}[]} frames 처음 모습 다음부터의 모습들
 * @param {object[]} runs 움직임(src/core/train.js의 run)
 * @param {(run: object, index: number) => string} caption
 * @param {object} options { carLabel, from(처음 몇 번째 움직임부터 그리는가), note, start(처음 모습을 그리는가) }
 */
export function runStrip(board, frames, runs, caption, { carLabel, from = 0, note = '', start = true, first = null } = {}) {
  const box = el('div', 'strip tn-strip');
  const row = el('div', 'strip-row');
  const cell = (state, text, moved) => {
    const item = el('div', 'strip-cell tn-strip-cell');
    const picture = el('div');
    drawTrain(picture, { board, pos: state.pos, sw: state.sw, ghost: true, moved, carLabel, small: true });
    item.append(picture);
    if (text) item.append(el('span', 'strip-caption', text));
    return item;
  };
  if (start) row.append(cell(first ?? { pos: board.start, sw: 0 }, '', null));
  frames.forEach((state, index) => {
    if (start || index > 0) row.append(el('span', 'strip-arrow', '→'));
    const run = runs[index];
    row.append(cell(state, caption(run, from + index), { engine: run.engine, dir: run.dir }));
  });
  box.append(row);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}

/**
 * 수의 표(머리 줄과 줄마다 이름과 수들). "왜 그럴까?"의 곁길 길이마다 가장 적은 횟수
 */
export function numberTable(head, rows) {
  const table = el('table', 'tn-table');
  const top = el('tr');
  for (const text of head) top.append(el('th', '', String(text)));
  table.append(top);
  for (const cells of rows) {
    const line = el('tr');
    cells.forEach((text, index) => line.append(el(index === 0 ? 'th' : 'td', '', String(text))));
    table.append(line);
  }
  return table;
}
