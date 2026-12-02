// 두 색 칠하기의 판을 그린다: 선으로 나뉜 종이(조각), 선과 동그라미, 두 색(파랑 점무늬, 노랑 줄무늬), 색이 겹친 이웃 사이의 굵은 점선,
// 선끼리 만나는 점의 조각 수, 새 선 한쪽의 빗금, 직접 만들기의 점.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다. 판에 적는 것은 수뿐이다).
// 색만으로 알리지 않는다.
//   첫째 색은 파랑 바탕에 점무늬, 둘째 색은 노랑 바탕에 빗줄무늬다. 칠하지 않은 조각은 흰 종이다.
//   색이 겹친 이웃 사이는 줄지어 찍은 굵은 점(선 위에 겹쳐 그린다), 새 선은 굵은 긴 점선이다.
//   만나는 점의 조각 수는 흰 동그라미 안의 수, 짚는 점은 그 둘레의 굵은 점선 동그라미다. 새 선 한쪽은 엇갈린 빗금이다.
// 동그라미는 둘레의 격자점을 이은 여러모꼴로 따지고(src/core/twocolor.js), 둘레 선은 참 동그라미로 그린다(한 픽셀쯤만 다르다).
import { SHEET_H, SHEET_W, arrange, clashes as clashesOf, crossCounts, edgeDots, lineDots, measure } from '../core/twocolor.js';

const NS = 'http://www.w3.org/2000/svg';
const PAD = 8; // 종이 둘레의 여백
const MAKE_PAD = 14; // 직접 만들기의 종이 둘레의 여백(가장자리 점을 누르는 동그라미가 들어갈 자리)
const DOT_HIT = 13; // 직접 만들기의 점을 누르는 동그라미의 반지름(종이 단위)
const MEET_R = 8; // 만나는 점의 수를 적는 동그라미의 반지름

let patternNo = 0; // 그림마다 무늬 이름이 겹치지 않게 붙이는 번호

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

/** 그림의 크기와 누르는 자리(테스트가 잰다) */
export const SIZES = { PAD, MAKE_PAD, DOT_HIT, WIDTH: SHEET_W + 2 * PAD, HEIGHT: SHEET_H + 2 * PAD, MAKE_WIDTH: SHEET_W + 2 * MAKE_PAD, MAKE_HEIGHT: SHEET_H + 2 * MAKE_PAD };

const pathOf = (poly) => `M${poly.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join('L')}Z`;

/** 두 색과 빗금의 무늬 */
function patterns(svg) {
  patternNo += 1;
  const ids = { a: `tc-a-${patternNo}`, b: `tc-b-${patternNo}`, hatch: `tc-h-${patternNo}` };
  const defs = make('defs');
  const dots = make('pattern', { id: ids.a, width: 10, height: 10, patternUnits: 'userSpaceOnUse' });
  dots.append(make('rect', { width: 10, height: 10 }, 'tc-fill-a'));
  dots.append(make('circle', { cx: 5, cy: 5, r: 1.8 }, 'tc-mark-a'));
  const stripes = make('pattern', { id: ids.b, width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
  stripes.append(make('rect', { width: 8, height: 8 }, 'tc-fill-b'));
  stripes.append(make('rect', { width: 2.6, height: 8 }, 'tc-mark-b'));
  const hatch = make('pattern', { id: ids.hatch, width: 9, height: 9, patternUnits: 'userSpaceOnUse' });
  hatch.append(make('path', { d: 'M0,0L9,9M9,0L0,9' }, 'tc-hatch-line'));
  defs.append(dots, stripes, hatch);
  svg.append(defs);
  return ids;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   board      판 { lines, rings, fresh }
 *   colours    조각마다의 색(-1 칠하지 않음, 0 첫째 색, 1 둘째 색). 없으면 모두 흰 종이
 *   clash      색이 겹친 이웃 사이에 굵은 점을 줄지어 찍는가
 *   counts     만나는 점마다 조각 수를 적는가
 *   rings      굵은 점선 동그라미로 짚을 만나는 점의 차례
 *   half       빗금을 칠 새 선의 쪽(0 또는 1)과 조각마다의 쪽 { side, sides }. 없으면 null
 *   numbers    조각마다 적을 수(null이면 적지 않는다. 'cross'면 구석 조각에서 건넌 선의 수)
 *   labels     { board, piece(조각, 색) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onPiece    (조각) → 조각을 눌렀을 때. 없으면 누를 수 없다
 *   make       직접 만들기의 점 { picked: [x, y] | null, onDot([x, y]), labels: { edge(x, y), line(x, y) } }
 *   small      작은 그림으로 그린다
 */
export function drawSheet(root, view) {
  const { board, colours = null, clash = false, counts = false, rings = [], half = null, numbers = null, small = false } = view;
  const live = Boolean(view.onPiece || view.make);
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  root.className = `tc-board${small ? ' small' : ''}${live ? ' live' : ''}`;
  const pad = view.make ? MAKE_PAD : PAD;
  const svg = make('svg', { viewBox: `${-pad} ${-pad} ${SHEET_W + 2 * pad} ${SHEET_H + 2 * pad}`, preserveAspectRatio: 'xMidYMid meet' }, 'tc-svg');
  if (live && view.labels) {
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', view.labels.board);
  } else svg.setAttribute('aria-hidden', 'true');
  const ids = patterns(svg);
  const map = arrange(board);
  const spots = measure(board);

  // 종이와 조각
  svg.append(make('rect', { x: 0, y: 0, width: SHEET_W, height: SHEET_H }, 'tc-paper'));
  map.pieces.forEach((piece, at) => {
    const colour = colours ? colours[at] : -1;
    const path = make('path', { d: pathOf(piece.poly), 'data-piece': at, 'data-key': `piece-${at}` }, `tc-piece${colour === 0 ? ' tc-c0' : colour === 1 ? ' tc-c1' : ''}`);
    if (colour === 0 || colour === 1) path.style.fill = `url(#${colour === 0 ? ids.a : ids.b})`;
    if (view.onPiece) {
      path.setAttribute('tabindex', '0');
      path.setAttribute('role', 'button');
      if (view.labels?.piece) path.setAttribute('aria-label', view.labels.piece(at, colour));
    }
    svg.append(path);
  });
  // 새 선 한쪽의 빗금(누르는 것을 막지 않는다)
  if (half) {
    map.pieces.forEach((piece, at) => {
      if (half.sides[at] !== half.side) return;
      const shade = make('path', { d: pathOf(piece.poly) }, 'tc-half');
      shade.style.fill = `url(#${ids.hatch})`;
      svg.append(shade);
    });
  }

  // 선과 동그라미
  board.lines.forEach(([x1, y1, x2, y2], at) => {
    svg.append(make('line', { x1, y1, x2, y2 }, at === board.fresh ? 'tc-line tc-fresh' : 'tc-line'));
  });
  for (const [cx, cy, r] of board.rings ?? []) svg.append(make('circle', { cx, cy, r }, 'tc-line tc-ring'));
  svg.append(make('rect', { x: 0, y: 0, width: SHEET_W, height: SHEET_H }, 'tc-edge'));

  // 색이 겹친 이웃 사이
  if (clash && colours) {
    for (const border of clashesOf(board, colours)) {
      svg.append(make('line', { x1: border.from[0], y1: border.from[1], x2: border.to[0], y2: border.to[1] }, 'tc-clash'));
    }
  }

  // 조각에 적는 수
  const written = numbers === 'cross' ? crossCounts(board) : numbers;
  if (written) {
    written.forEach((value, at) => {
      if (value === null || value === undefined) return;
      const [x, y] = spots[at].label;
      svg.append(make('circle', { cx: x, cy: y, r: small ? 14 : 9 }, 'tc-number-back'));
      const text = make('text', { x, y: y + 0.5, 'font-size': small ? 18 : 11 }, 'tc-number');
      text.textContent = String(value);
      svg.append(text);
    });
  }

  // 직접 만들기의 점: 가장자리의 점과 선 위의 점(조각 수는 그 위에 적는다. 수는 누르는 것을 막지 않는다)
  if (view.make) {
    const { picked, labels } = view.make;
    const dots = [...edgeDots().map((p) => ({ p, kind: 'edge' })), ...lineDots(board).map((p) => ({ p, kind: 'line' }))];
    for (const { p, kind } of dots) {
      const [x, y] = p;
      const on = picked && picked[0] === x && picked[1] === y;
      const group = make('g', { 'data-x': x, 'data-y': y, 'data-key': `dot-${x}-${y}`, tabindex: 0, role: 'button', 'aria-pressed': String(Boolean(on)) }, `tc-dot ${kind}${on ? ' on' : ''}`);
      if (labels) group.setAttribute('aria-label', labels[kind](x, y));
      group.append(make('circle', { cx: x, cy: y, r: DOT_HIT }, 'tc-dot-hit'));
      group.append(make('circle', { cx: x, cy: y, r: on ? 6.5 : 4.5 }, 'tc-dot-mark'));
      svg.append(group);
    }
  }

  // 만나는 점의 조각 수와 짚는 점
  if (counts) {
    for (const meet of map.meets) {
      svg.append(make('circle', { cx: meet.x, cy: meet.y, r: small ? MEET_R + 5 : MEET_R }, meet.count % 2 === 1 ? 'tc-meet odd' : 'tc-meet'));
      const text = make('text', { x: meet.x, y: meet.y + 0.5, 'font-size': small ? 17 : 10 }, 'tc-meet-count');
      text.textContent = String(meet.count);
      svg.append(text);
    }
  }
  for (const at of rings) {
    const meet = map.meets[at];
    if (meet) svg.append(make('circle', { cx: meet.x, cy: meet.y, r: MEET_R + (small ? 12 : 6) }, 'tc-pin'));
  }

  if (live) {
    const press = (node) => {
      if (node.dataset.piece !== undefined) view.onPiece?.(Number(node.dataset.piece));
      else if (node.dataset.x !== undefined) view.make?.onDot([Number(node.dataset.x), Number(node.dataset.y)]);
    };
    const pickNode = (event) => event.target.closest?.('[data-x], [data-piece]');
    svg.addEventListener('click', (event) => {
      const node = pickNode(event);
      if (node) press(node);
    });
    // 글자판으로도 누를 수 있다.
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const node = pickNode(event);
      if (!node) return;
      event.preventDefault();
      press(node);
    });
  }
  root.replaceChildren(svg);
  if (focused !== undefined) svg.querySelector(`[data-key="${focused}"]`)?.focus?.();
}

/**
 * 판 하나를 담은 그림 조각을 만든다(풀이, "왜 그럴까?", 직접 만들기의 그림, 규칙의 보기). 아래에 한 줄 글을 붙일 수 있다.
 * 크기: 보통은 판 위의 종이에 한 줄에 석 장, mid는 두 장, big은 한 장이 들어간다.
 */
export function sheetCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'tc-card big' : mid ? 'tc-card mid' : 'tc-card');
  const picture = el('div');
  card.append(picture);
  drawSheet(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
