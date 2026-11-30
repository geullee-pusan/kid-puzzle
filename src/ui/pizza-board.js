// 직선으로 피자 자르기의 판을 그린다: 치즈 위에 테두리(빵 껍질) 고리, 테두리의 점 16개, 자른 선, 조각(빗금 무늬와 번호), 만나는 점.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다: 이웃한 두 조각은 빗금의 방향이 다르다(/와 \). 조각마다 가운데에 번호를 적는다(조각이 아주 작으면 빼고).
//   아이가 자른 선은 굵은 실선, 선생님이 미리 자른 선은 흰 띠 위의 굵은 점선이다. 두 선이 만나는 점은 흰 동그라미,
//   세 선 이상이 만나는 점은 더 큰 동그라미에 가운데 점이다. "만나는 점 세기"를 켜면 새로 자른 선에 넓은 금빛 띠를 깔고 그 선의 만나는 점에 네모를 두른다.
//   받지 않은 선은 가는 회색 점선, 골라 둔 점은 굵은 고리다.
// 누르는 것은 pointer 이벤트로 받는다. 한 점에서 다른 점으로 끌고 손을 떼면 두 점을 알려 주고, 한 점만 누르면 그 점을 알려 준다(원 위 점 잇기와 같다).
// 조각 모양은 src/core/pizza.js의 shapesOf가 낸다(그림에만 쓴다. 조각의 수는 정확한 셈이 따로 한다).
import { POINTS, countCuts, newestMeets, shapesOf, spotOf } from '../core/pizza.js';

const NS = 'http://www.w3.org/2000/svg';
const SIZE = 400; // 그림의 한 변
const RADIUS = 160; // 피자의 반지름
const CRUST = 18; // 테두리 고리의 굵기
const DOT = 9; // 테두리 점의 반지름
const REACH = 30; // 점을 누른 것으로 보는 거리(그림 안의 길이). 이웃한 점 사이가 62쯤이다
const TAP_PX = 10; // 화면에서 이보다 덜 움직였으면 끈 것이 아니라 누른 것이다

/** 테스트가 보는 값 */
export const SHAPE = { SIZE, RADIUS, DOT, REACH };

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

/** 반지름 1인 원 위의 자리를 그림의 자리로(위가 +y) */
const toSvg = ([x, y]) => [SIZE / 2 + RADIUS * x, SIZE / 2 - RADIUS * y];
/** 테두리 점의 그림 자리 */
export const pointSpot = (point) => toSvg(spotOf(point));

function locate(svg, event) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return [spot.x, spot.y];
}

/** 가장 가까운 테두리 점(REACH 안). 없으면 null */
function pointAt(spot) {
  let best = null;
  let distance = REACH;
  for (let point = 0; point < POINTS; point++) {
    const [x, y] = pointSpot(point);
    const far = Math.hypot(spot[0] - x, spot[1] - y);
    if (far <= distance) {
      best = point;
      distance = far;
    }
  }
  return best;
}

const isLive = (view) => Boolean(view.onPair || view.onTap);

function drawTrace(board) {
  const { press, traceLayer } = board;
  if (!press || !press.moved || !press.at) {
    traceLayer.replaceChildren();
    return;
  }
  const [x1, y1] = pointSpot(press.from);
  const [x2, y2] = press.over !== null ? pointSpot(press.over) : press.at;
  traceLayer.replaceChildren(make('line', { x1, y1, x2, y2 }, 'pz-trace'));
}

/** 빗금 무늬 둘(방향이 다르다). 그림마다 이름이 겹치지 않게 번호를 붙인다 */
function patterns(k) {
  patternCount += 1;
  const ids = [`pz-hatch-a-${patternCount}`, `pz-hatch-b-${patternCount}`];
  const defs = make('defs');
  ids.forEach((id, index) => {
    const pattern = make('pattern', { id, width: 12 * k, height: 12 * k, patternUnits: 'userSpaceOnUse', patternTransform: `rotate(${index === 0 ? 45 : -45})` });
    pattern.append(make('rect', { x: 0, y: 0, width: 12 * k, height: 12 * k }, `pz-hatch-ground ${index === 0 ? 'a' : 'b'}`));
    pattern.append(make('line', { x1: 0, y1: 0, x2: 0, y2: 12 * k, 'stroke-width': 4 * k }, `pz-hatch-line ${index === 0 ? 'a' : 'b'}`));
    defs.append(pattern);
  });
  return { defs, ids };
}

/** 그릴 자리에 판을 한 번 만들어 둔다. 손가락으로 끄는 동안에도 판이 바뀌지 않게, 안의 것만 바꿔 그린다. */
function boardOf(root) {
  let board = boards.get(root);
  if (board && board.svg.parentNode === root) return board;
  const svg = make('svg', { viewBox: `0 0 ${SIZE} ${SIZE}`, preserveAspectRatio: 'xMidYMid meet' }, 'pz-svg');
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
    const point = spot ? pointAt(spot) : null;
    if (point === null) return;
    event.preventDefault();
    board.press = { id: event.pointerId, from: point, over: null, at: spot, x: event.clientX, y: event.clientY, moved: false };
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
    if (!press.moved) return;
    const spot = locate(svg, event);
    if (!spot) return;
    const over = pointAt(spot);
    press.at = spot;
    press.over = over !== null && over !== press.from ? over : null;
    drawTrace(board);
  });
  svg.addEventListener('pointerup', (event) => {
    const press = board.press;
    if (!press || press.id !== event.pointerId) return;
    const view = board.view;
    const spot = locate(svg, event);
    const end = view && spot ? pointAt(spot) : null;
    letGo();
    if (!view) return;
    if (press.moved && end !== null && end !== press.from) view.onPair?.([press.from, end]);
    else if (!press.moved || end === press.from) view.onTap?.(press.from);
  });
  svg.addEventListener('pointercancel', letGo);
  // 글자판으로도 점을 누를 수 있다.
  svg.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const view = board.view;
    const target = event.target.closest?.('[data-point]');
    if (!view || !isLive(view) || !target) return;
    event.preventDefault();
    view.onTap?.(Number(target.dataset.point));
  });
  root.replaceChildren(svg);
  return board;
}

const ends = ([a, b]) => [...pointSpot(a), ...pointSpot(b)];

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   cuts     자른 선 { cut: [a, b], by: 'kid' | 'given' }(차례대로)
 *   shade    조각마다 빗금 무늬를 입히고 번호를 적는다
 *   points   만나는 점을 찍는다
 *   newest   새로 자른 선(마지막 선)에 금빛 띠를 깔고 그 선의 만나는 점에 네모를 두른다
 *   refused  받지 않은 선 [a, b](가는 회색 점선. 없으면 null)
 *   pick     골라 둔 점(없으면 null)
 *   label    (점 번호) → 읽어 줄 이름(누를 수 있는 판에서만)
 *   onPair   ([a, b]) → 한 점에서 다른 점으로 끌고 손을 뗐을 때
 *   onTap    (점 번호) → 점 하나를 눌렀을 때
 *   small    작은 그림으로 그린다(선과 점을 굵게)
 */
export function drawPizza(root, view) {
  const { cuts = [], shade = false, points = false, newest = false, refused = null, pick = null, small = false } = view;
  const live = isLive(view);
  const k = small ? 1.6 : 1;
  root.className = `pz-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const board = boardOf(root);
  const { svg } = board;
  const focused = svg.contains(document.activeElement) ? document.activeElement.dataset.point : undefined;
  if (live) svg.removeAttribute('aria-hidden');
  else svg.setAttribute('aria-hidden', 'true');

  const lines = cuts.map((item) => item.cut);
  const { defs, ids } = patterns(k);
  const nodes = [defs, make('circle', { cx: SIZE / 2, cy: SIZE / 2, r: RADIUS }, 'pz-cheese')];
  // 조각: 이웃한 조각은 빗금의 방향이 다르다
  if (shade) {
    const shapes = shapesOf(lines);
    shapes.forEach((shape, index) => {
      const spots = shape.points.map(toSvg);
      nodes.push(make('polygon', { points: spots.map((spot) => spot.join(',')).join(' '), fill: `url(#${ids[shape.odd ? 1 : 0]})` }, `pz-piece ${shape.odd ? 'b' : 'a'}`));
      // 번호: 조각의 넓이에 맞춰 글자 크기를 정한다. 너무 작은 조각에는 적지 않는다
      const side = Math.sqrt(shape.area) * RADIUS;
      const font = Math.min(30 * Math.min(k, 1.2), side * 0.42);
      if (font >= 10) {
        const [x, y] = toSvg(shape.center);
        const text = make('text', { x, y, 'font-size': font, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'stroke-width': Math.max(2, font / 6) }, 'pz-piece-label');
        text.textContent = String(index + 1);
        nodes.push(text);
      }
    });
  }
  // 테두리(빵 껍질)
  nodes.push(make('circle', { cx: SIZE / 2, cy: SIZE / 2, r: RADIUS, 'stroke-width': CRUST * Math.min(k, 1.3) }, 'pz-crust'));
  if (newest && lines.length > 0) {
    const [x1, y1, x2, y2] = ends(lines.at(-1));
    nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 22 * k }, 'pz-newest'));
  }
  for (const item of cuts) {
    const [x1, y1, x2, y2] = ends(item.cut);
    if (item.by === 'given') nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 13 * k }, 'pz-given-band'));
    nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 5 * k }, `pz-cut ${item.by === 'given' ? 'given' : 'kid'}`));
  }
  if (refused) {
    const [x1, y1, x2, y2] = ends(refused);
    nodes.push(make('line', { x1, y1, x2, y2, 'stroke-width': 3 * k }, 'pz-refused'));
  }
  if (points && lines.length > 1) {
    for (const spot of countCuts(lines).points) {
      const [x, y] = toSvg([spot.x, spot.y]);
      const group = make('g', {}, spot.cuts.length > 2 ? 'pz-meet crowd' : 'pz-meet');
      group.append(make('circle', { cx: x, cy: y, r: (spot.cuts.length > 2 ? 10 : 5.5) * k, 'stroke-width': 2.5 * k }, 'pz-meet-ring'));
      if (spot.cuts.length > 2) group.append(make('circle', { cx: x, cy: y, r: 3.5 * k }, 'pz-meet-dot'));
      nodes.push(group);
    }
  }
  if (newest && lines.length > 1) {
    for (const spot of newestMeets(lines)) {
      const [x, y] = toSvg([spot.x, spot.y]);
      const r = 15 * k;
      nodes.push(make('rect', { x: x - r, y: y - r, width: 2 * r, height: 2 * r, 'stroke-width': 4 * k }, 'pz-newest-meet'));
    }
  }
  for (let point = 0; point < POINTS; point++) {
    const [x, y] = pointSpot(point);
    const group = make('g', { 'data-point': point }, 'pz-point');
    group.append(make('circle', { cx: x, cy: y, r: REACH }, 'pz-hit'));
    if (pick === point) group.append(make('circle', { cx: x, cy: y, r: 18, 'stroke-width': 6 }, 'pz-pick'));
    group.append(make('circle', { cx: x, cy: y, r: DOT * (small ? 0.9 : 1), 'stroke-width': small ? 2.5 : 3 }, 'pz-dot'));
    if (live && view.label) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.setAttribute('aria-label', view.label(point));
    }
    nodes.push(group);
  }
  board.mainLayer.replaceChildren(...nodes);
  board.view = { ...view };
  board.press = null;
  drawTrace(board);
  if (focused !== undefined) svg.querySelector(`[data-point="${focused}"]`)?.focus?.();
}

/** 판 하나를 담은 새 조각(풀이, "왜 그럴까?", 끝난 표의 그림) */
export function pizzaCard(view, note, { big = false, three = false } = {}) {
  const card = el('div', big ? 'pz-card big' : three ? 'pz-card three' : 'pz-card');
  const picture = el('div');
  card.append(picture);
  drawPizza(picture, { ...view, small: !big });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/**
 * 표를 그린다.
 * @param {HTMLElement} root
 * @param {object} view { head: 머리말들, rows: [{ cells: 칸마다의 글, now: 지금 자르는 줄인가 }], className }
 */
export function drawTable(root, view) {
  const table = el('table', view.className ?? 'pz-table');
  const top = el('tr');
  for (const text of view.head) top.append(el('th', '', text));
  table.append(top);
  for (const row of view.rows) {
    const tr = el('tr', row.now ? 'now' : '');
    for (const text of row.cells) tr.append(el('td', '', text));
    table.append(tr);
  }
  root.replaceChildren(table);
  return root;
}
