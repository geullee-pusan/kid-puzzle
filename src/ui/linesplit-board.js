// 직선으로 가르기의 판을 그린다: 네모난 판, 테두리의 표시(변마다 7개), 점, 그은 직선, 조각(옅은 바탕. 점이 둘 이상 든 조각은 빗금과 든 점의 수),
// 받지 않은 직선(가는 점선), 고른 표시(굵은 고리), 한 조각에 든 점을 이은 가는 점선(도구를 켰을 때), 직접 만들기의 칸.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본과 형식 코드에서 받는다(이 파일에는 글을 적지 않는다. 판에 적는 것은 수뿐이다).
// 색만으로 알리지 않는다: 점이 둘 이상 든 조각은 빗금과 든 점의 수, 이웃한 조각은 바탕의 밝기가 다르다, 고른 표시는 굵은 고리, 받지 않은 직선은 점선이다.
// 누르는 것은 pointer 이벤트로 받는다. 표시 하나에서 다른 표시로 끌고 손을 떼면 두 표시를 알려 주고, 표시 하나만 누르면 그 표시를 알려 준다(직선으로 피자 자르기와 같다).
//   그은 직선을 누르면 그 직선을 알려 준다(지우기). 직접 만들기에서는 칸을 누르면 그 칸을 알려 준다.
// 조각 모양은 src/core/linesplit.js의 shapesOf가 낸다(그림에만 쓴다. 조각마다 든 점은 정수 셈으로 정한다).
import { CELLS, DOT_RADIUS, MARKS, SIDE, dotSpot, markSpot, shapesOf } from '../core/linesplit.js';

const NS = 'http://www.w3.org/2000/svg';
const PAD = 1.1; // 판 둘레의 여백(표시를 누르는 자리가 판 밖으로 나간다)
const REACH = 1; // 표시를 누르는 자리의 반지름(이웃한 표시 사이가 2다)
const TAP_PX = 10; // 화면에서 이보다 덜 움직였으면 끈 것이 아니라 누른 것이다

/** 테스트가 보는 값 */
export const SHAPE = { SIDE, PAD, REACH, CELLS };

const boards = new WeakMap();
let patternCount = 0;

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

function locate(svg, event) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return [spot.x, spot.y];
}

/** 가장 가까운 표시(REACH 안). 없으면 null */
function markAt(spot) {
  let best = null;
  let distance = REACH;
  for (let mark = 0; mark < MARKS; mark++) {
    const [x, y] = markSpot(mark);
    const far = Math.hypot(spot[0] - x, spot[1] - y);
    if (far <= distance) {
      best = mark;
      distance = far;
    }
  }
  return best;
}

const isLive = (view) => Boolean(view.onPair || view.onTap || view.onLine || view.onCell);

function drawTrace(board) {
  const { press, traceLayer } = board;
  if (!press || press.kind !== 'mark' || !press.moved || !press.at) {
    traceLayer.replaceChildren();
    return;
  }
  const [x1, y1] = markSpot(press.from);
  const [x2, y2] = press.over !== null ? markSpot(press.over) : press.at;
  traceLayer.replaceChildren(make('line', { x1, y1, x2, y2 }, 'ls-trace'));
}

/** 그릴 자리에 판을 한 번 만들어 둔다. 손가락으로 끄는 동안에도 판이 바뀌지 않게, 안의 것만 바꿔 그린다. */
function boardOf(root) {
  let board = boards.get(root);
  if (board && board.svg.parentNode === root) return board;
  const svg = make('svg', { viewBox: `${-PAD} ${-PAD} ${SIDE + 2 * PAD} ${SIDE + 2 * PAD}`, preserveAspectRatio: 'xMidYMid meet' }, 'ls-svg');
  const mainLayer = make('g');
  const traceLayer = make('g');
  svg.append(mainLayer, traceLayer);
  board = { svg, mainLayer, traceLayer, view: null, press: null };
  boards.set(root, board);

  const letGo = () => {
    board.press = null;
    drawTrace(board);
  };

  svg.addEventListener('pointerdown', (event) => {
    const view = board.view;
    if (!view || !isLive(view)) return;
    const spot = locate(svg, event);
    if (!spot) return;
    const cellNode = view.onCell ? event.target.closest?.('[data-cell]') : null;
    const lineNode = view.onLine ? event.target.closest?.('[data-line]') : null;
    const mark = view.onPair || view.onTap ? markAt(spot) : null;
    let press = null;
    if (mark !== null) press = { kind: 'mark', from: mark };
    else if (lineNode) press = { kind: 'line', from: Number(lineNode.dataset.line) };
    else if (cellNode) press = { kind: 'cell', from: Number(cellNode.dataset.cell) };
    if (!press) return;
    event.preventDefault();
    board.press = { ...press, id: event.pointerId, over: null, at: spot, x: event.clientX, y: event.clientY, moved: false };
    try {
      svg.setPointerCapture(event.pointerId);
    } catch {
      // 붙잡지 못해도 누르는 것은 그대로 된다.
    }
  });
  svg.addEventListener('pointermove', (event) => {
    const { press, view } = board;
    if (!press || !view || press.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > TAP_PX) press.moved = true;
    if (!press.moved || press.kind !== 'mark') return;
    const spot = locate(svg, event);
    if (!spot) return;
    const over = markAt(spot);
    press.at = spot;
    press.over = over !== null && over !== press.from ? over : null;
    drawTrace(board);
  });
  svg.addEventListener('pointerup', (event) => {
    const press = board.press;
    if (!press || press.id !== event.pointerId) return;
    const view = board.view;
    const spot = locate(svg, event);
    letGo();
    if (!view) return;
    if (press.kind === 'line') {
      if (!press.moved) view.onLine?.(press.from);
      return;
    }
    if (press.kind === 'cell') {
      if (!press.moved) view.onCell?.(press.from);
      return;
    }
    const end = spot ? markAt(spot) : null;
    if (press.moved && end !== null && end !== press.from) view.onPair?.([press.from, end]);
    else if (!press.moved || end === press.from) view.onTap?.(press.from);
  });
  svg.addEventListener('pointercancel', letGo);
  // 글자판으로도 표시, 직선, 칸을 누를 수 있다.
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const view = board.view;
    const target = event.target.closest?.('[data-mark], [data-line], [data-cell]');
    if (!view || !isLive(view) || !target) return;
    event.preventDefault();
    if (target.dataset.mark !== undefined) view.onTap?.(Number(target.dataset.mark));
    else if (target.dataset.line !== undefined) view.onLine?.(Number(target.dataset.line));
    else view.onCell?.(Number(target.dataset.cell));
  });
  root.replaceChildren(svg);
  return board;
}

const ends = ([a, b]) => [...markSpot(a), ...markSpot(b)];

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   dots     점들 [[c, r], …]
 *   lines    그은 직선들 [[a, b], …]
 *   shade    조각에 바탕을 입히고, 점이 둘 이상 든 조각에 빗금과 든 점의 수를 적는다
 *   threads  한 조각에 든 점을 이은 선 [[i, j], …](가는 점선)
 *   refused  받지 않은 직선 [a, b](가는 점선. 없으면 null)
 *   pick     골라 둔 표시(없으면 null)
 *   grid     직접 만들기: 칸마다 점을 놓을 수 있는 자리(흐린 점)를 그린다
 *   labels   { board, mark(표시), line(차례), cell(칸) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onPair   ([a, b]) → 한 표시에서 다른 표시로 끌고 손을 뗐을 때
 *   onTap    (표시) → 표시 하나를 눌렀을 때
 *   onLine   (차례) → 그은 직선을 눌렀을 때
 *   onCell   (칸 번호, 왼쪽 위가 0이고 줄마다 왼쪽에서 오른쪽) → 칸을 눌렀을 때
 *   small    작은 그림으로 그린다(선과 점을 굵게)
 */
export function drawBoard(root, view) {
  const { dots = [], lines = [], shade = true, threads = [], refused = null, pick = null, grid = false, small = false, labels = null } = view;
  const live = isLive(view);
  const k = small ? 1.6 : 1;
  root.className = `ls-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const board = boardOf(root);
  const { svg } = board;
  const focused = svg.contains(document.activeElement) ? document.activeElement.getAttribute('data-key') : null;
  if (live && labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', labels.board);
    svg.removeAttribute('aria-hidden');
  } else {
    svg.removeAttribute('role');
    svg.removeAttribute('aria-label');
    svg.setAttribute('aria-hidden', 'true');
  }

  // 점이 둘 이상 든 조각의 빗금 무늬(그림마다 이름이 겹치지 않게 번호를 붙인다)
  patternCount += 1;
  const hatch = `ls-hatch-${patternCount}`;
  const defs = make('defs');
  const pattern = make('pattern', { id: hatch, width: 0.9 * k, height: 0.9 * k, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
  pattern.append(make('rect', { width: 0.9 * k, height: 0.9 * k }, 'ls-hatch-bg'), make('line', { x1: 0, y1: 0, x2: 0, y2: 0.9 * k, 'stroke-width': 0.28 * k }, 'ls-hatch-line'));
  defs.append(pattern);
  const nodes = [defs, make('rect', { x: 0, y: 0, width: SIDE, height: SIDE }, 'ls-field')];

  // 조각: 이웃한 조각은 바탕의 밝기가 다르다. 점이 둘 이상 든 조각은 빗금과 든 점의 수
  const labelNodes = [];
  if (shade && lines.length > 0) {
    for (const shape of shapesOf({ dots }, lines)) {
      const points = shape.points.map((spot) => spot.join(',')).join(' ');
      const crowd = shape.dots.length > 1;
      // 점이 둘 이상 든 조각은 빗금만 입힌다(바탕의 밝기를 정하는 이름을 붙이면 그 색이 빗금을 덮는다)
      nodes.push(make('polygon', crowd ? { points, fill: `url(#${hatch})` } : { points }, crowd ? 'ls-piece crowd' : `ls-piece ${shape.odd ? 'b' : 'a'}`));
      if (crowd) {
        // 든 점의 수: 조각 안에서 점과 겹치지 않는 자리(무게중심, 점과 가까우면 점들에서 먼 쪽 꼭짓점과의 가운데)
        const spot = labelSpot(shape, dots);
        const size = 1.05 * Math.min(k, 1.3);
        const group = make('g', {}, 'ls-count');
        group.append(make('circle', { cx: spot[0], cy: spot[1], r: size }, 'ls-count-ring'));
        const text = make('text', { x: spot[0], y: spot[1] + 0.05, 'font-size': size * 1.35 }, 'ls-count-text');
        text.textContent = String(shape.dots.length);
        group.append(text);
        labelNodes.push(group);
      }
    }
  }
  // 직접 만들기: 점을 놓을 수 있는 자리
  if (grid) {
    for (let c = 0; c < CELLS; c++) {
      for (let r = 0; r < CELLS; r++) {
        const [x, y] = dotSpot([c, r]);
        nodes.push(make('circle', { cx: x, cy: y, r: 0.14 * k }, 'ls-spot'));
      }
    }
  }
  // 한 조각에 든 점을 이은 선(가는 점선)
  for (const [i, j] of threads) {
    const [x1, y1] = dotSpot(dots[i]);
    const [x2, y2] = dotSpot(dots[j]);
    nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 0.2 * k }, 'ls-thread'));
  }
  // 그은 직선. 누를 수 있는 판에서는 넓은 누르는 띠를 깐다
  for (const line of lines) {
    const [x1, y1, x2, y2] = ends(line);
    nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 0.26 * k }, 'ls-line'));
  }
  if (refused) {
    const [x1, y1, x2, y2] = ends(refused);
    nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 0.16 * k }, 'ls-refused'));
  }
  // 점
  for (const dot of dots) {
    const [x, y] = dotSpot(dot);
    nodes.push(make('circle', { cx: x, cy: y, r: DOT_RADIUS * (small ? 1.15 : 1) }, 'ls-dot'));
  }
  nodes.push(...labelNodes);
  // 직선을 누르는 띠(점과 표시보다 아래, 그림 위)
  if (view.onLine) {
    lines.forEach((line, index) => {
      const [x1, y1, x2, y2] = ends(line);
      const hit = make('line', { x1, y1, x2, y2, 'data-line': index, 'data-key': `line-${index}` }, 'ls-line-hit');
      if (labels?.line) {
        hit.setAttribute('tabindex', '0');
        hit.setAttribute('role', 'button');
        hit.setAttribute('aria-label', labels.line(index));
      }
      nodes.push(hit);
    });
  }
  // 직접 만들기의 칸
  if (view.onCell) {
    for (let cell = 0; cell < CELLS * CELLS; cell++) {
      const hit = make('rect', { x: (cell % CELLS) * 2, y: Math.floor(cell / CELLS) * 2, width: 2, height: 2, 'data-cell': cell, 'data-key': `cell-${cell}` }, 'ls-cell-hit');
      if (labels?.cell) {
        hit.setAttribute('tabindex', '0');
        hit.setAttribute('role', 'button');
        hit.setAttribute('aria-label', labels.cell(cell));
      }
      nodes.push(hit);
    }
  }
  // 테두리의 표시
  const marks = Boolean(view.onPair || view.onTap) || !small;
  if (marks) {
    for (let mark = 0; mark < MARKS; mark++) {
      const [x, y] = markSpot(mark);
      const group = make('g', { 'data-mark': mark, 'data-key': `mark-${mark}` }, 'ls-mark');
      if (view.onPair || view.onTap) group.append(make('circle', { cx: x, cy: y, r: REACH }, 'ls-mark-hit'));
      if (pick === mark) group.append(make('circle', { cx: x, cy: y, r: 0.78, 'stroke-width': 0.26 }, 'ls-pick'));
      group.append(make('circle', { cx: x, cy: y, r: 0.3 * Math.min(k, 1.3) }, 'ls-mark-dot'));
      if (live && labels?.mark && (view.onPair || view.onTap)) {
        group.setAttribute('tabindex', '0');
        group.setAttribute('role', 'button');
        group.setAttribute('aria-label', labels.mark(mark));
      }
      nodes.push(group);
    }
  }
  board.mainLayer.replaceChildren(...nodes);
  board.view = { ...view };
  board.press = null;
  drawTrace(board);
  if (focused) svg.querySelector(`[data-key="${focused}"]`)?.focus?.();
}

/** 조각 안에 수를 적을 자리: 무게중심이 점과 겹치면 점에서 가장 먼 꼭짓점 쪽으로 옮긴다 */
function labelSpot(shape, dots) {
  const near = (spot) => shape.dots.some((index) => {
    const [x, y] = dotSpot(dots[index]);
    return Math.hypot(spot[0] - x, spot[1] - y) < 1.7;
  });
  if (!near(shape.center)) return shape.center;
  let best = shape.center;
  let room = -1;
  for (const corner of shape.points) {
    for (const t of [0.35, 0.55]) {
      const spot = [shape.center[0] + (corner[0] - shape.center[0]) * t, shape.center[1] + (corner[1] - shape.center[1]) * t];
      const gap = Math.min(...shape.dots.map((index) => {
        const [x, y] = dotSpot(dots[index]);
        return Math.hypot(spot[0] - x, spot[1] - y);
      }));
      if (gap > room) {
        room = gap;
        best = spot;
      }
    }
  }
  return best;
}

/**
 * 판 하나를 담은 그림 조각(풀이, "왜 그럴까?", 직접 만들기의 그림). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이다.
 */
export function boardCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'ls-card big' : mid ? 'ls-card mid' : 'ls-card');
  const picture = el('div');
  card.append(picture);
  drawBoard(picture, { ...view, small: !big });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
