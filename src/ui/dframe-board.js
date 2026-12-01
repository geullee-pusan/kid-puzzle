// 도미노 창문의 판을 그린다: 가운데가 빈 네모 창틀(도미노 자리), 놓인 도미노(점), 변마다의 합, 쟁반의 도미노.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다.
//   도미노는 진짜 도미노처럼 상아색 바탕에 점(0~6)을 찍고 가운데에 금을 긋는다. 빈 도미노 자리는 점선 테두리다.
//   변마다의 합은 변 바깥 가운데의 동그라미에 적는다. 다 차지 않은 변은 점선 동그라미, 네 변이 모두 같으면 두 겹 동그라미다.
//   "네 변 모두 더하기"를 켜면 모서리 칸에 굵은 점선 네모를 그린다(모서리 칸은 두 변에 들어간다).
//   골라 둔 쟁반의 도미노는 굵은 테두리, 끌고 있는 도미노가 놓일 자리는 굵은 테두리다.
import { cornersOf, endsOf, ringOf, sidesSum, slotsOf } from '../core/dframe.js';

const NS = 'http://www.w3.org/2000/svg';
const UNIT = 100; // 칸 하나(도미노의 반쪽)
const PAD = 70; // 창틀 둘레의 여백(변의 합을 적는 동그라미가 들어갈 자리)
const SUM_R = 30; // 변의 합 동그라미의 반지름
const PIP_R = 9; // 점의 반지름
/** 쟁반의 도미노 그림의 반쪽 크기(픽셀) */
const TRAY_HALF = 44;

/** 그림의 크기(테스트가 누르는 자리의 크기를 잰다) */
export const SIZES = { UNIT, PAD, SUM_R, PIP_R, TRAY_HALF };

/** 창틀 하나를 그린 그림의 너비(높이도 같다) */
export const sizeOf = (n) => n * UNIT + 2 * PAD;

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

/** 점의 자리(반쪽 칸 안, 0~1): 진짜 도미노의 점 놓임 */
const SPOTS = {
  0: [],
  1: [[0.5, 0.5]],
  2: [
    [0.27, 0.27],
    [0.73, 0.73],
  ],
  3: [
    [0.27, 0.27],
    [0.5, 0.5],
    [0.73, 0.73],
  ],
  4: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  5: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.5, 0.5],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  6: [
    [0.27, 0.25],
    [0.73, 0.25],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.75],
    [0.73, 0.75],
  ],
};

/** 반쪽 칸 하나의 점들(x, y는 반쪽 칸의 왼쪽 위, size는 한 변) */
function pips(group, pip, x, y, size, r) {
  for (const [px, py] of SPOTS[pip]) group.append(make('circle', { cx: x + px * size, cy: y + py * size, r }, 'df-pip'));
}

/**
 * 도미노 하나: 칸 두 개(a, b는 왼쪽 위 [x, y], 같은 크기의 이웃한 칸)에 점 두 개.
 * @param {number[]} a 앞 끝 칸의 왼쪽 위
 * @param {number[]} b 뒤 끝 칸의 왼쪽 위
 */
function dominoShape(a, b, ends, size, className = 'df-domino') {
  const group = make('g', {}, className);
  const x = Math.min(a[0], b[0]);
  const y = Math.min(a[1], b[1]);
  const w = Math.abs(a[0] - b[0]) + size;
  const h = Math.abs(a[1] - b[1]) + size;
  const inset = size * 0.05;
  group.append(make('rect', { x: x + inset, y: y + inset, width: w - 2 * inset, height: h - 2 * inset, rx: size * 0.14 }, 'df-body'));
  if (a[0] === b[0]) group.append(make('line', { x1: x + size * 0.18, y1: y + size, x2: x + w - size * 0.18, y2: y + size }, 'df-split'));
  else group.append(make('line', { x1: x + size, y1: y + size * 0.18, x2: x + size, y2: y + h - size * 0.18 }, 'df-split'));
  pips(group, ends[0], a[0], a[1], size, size * (PIP_R / UNIT));
  pips(group, ends[1], b[0], b[1], size, size * (PIP_R / UNIT));
  return group;
}

/** 가로로 누운 도미노 한 장의 그림(쟁반, 끄는 도미노, 직접 만들기의 고르는 칸) */
export function dominoPicture(domino, half = TRAY_HALF) {
  const svg = make('svg', { viewBox: `0 0 ${2 * UNIT} ${UNIT}`, width: 2 * half, height: half, 'aria-hidden': 'true', focusable: 'false' }, 'df-mini');
  svg.append(dominoShape([0, 0], [UNIT, 0], domino, UNIT));
  return svg;
}

/**
 * 창틀을 그린다.
 * @param {HTMLElement} root 그릴 자리
 * @param {object} view
 *   n, tray, placed  창틀의 크기, 쟁반의 도미노, 놓은 모습
 *   sums      변의 합을 적는가(기본 true)
 *   corners   모서리 칸을 짚는가("네 변 모두 더하기")
 *   over      끄는 동안 놓일 자리(도미노 자리 번호), lifted 끌고 있어서 잠깐 지운 자리
 *   labels    읽어 주는 이름 { board, slot(slot, ends|null) }
 *   onPress   (event, slot) 도미노 자리를 누르기 시작했다(누를 수 있는 판만)
 *   onKey     (slot) 글자판으로 도미노 자리를 눌렀다
 *   small     처음 화면과 공책의 작은 그림
 */
export function drawFrame(root, view) {
  const { n, tray, placed } = view;
  const size = sizeOf(n);
  const ring = ringOf(n);
  const at = (index) => [PAD + ring[index][0] * UNIT, PAD + ring[index][1] * UNIT];
  root.className = `df-board${view.small ? ' small' : ''}${view.onPress ? ' live' : ''}`;
  const svg = make('svg', { viewBox: `0 0 ${size} ${size}`, role: view.onPress ? 'group' : 'img' }, 'df-svg');
  if (view.labels) svg.setAttribute('aria-label', view.labels.board);
  // 창: 가운데 빈 곳은 유리, 비스듬한 빛 두 줄
  const inner = PAD + UNIT;
  const hole = (n - 2) * UNIT;
  svg.append(make('rect', { x: inner, y: inner, width: hole, height: hole }, 'df-glass'));
  svg.append(make('line', { x1: inner + hole * 0.2, y1: inner + hole * 0.55, x2: inner + hole * 0.55, y2: inner + hole * 0.2 }, 'df-shine'));
  svg.append(make('line', { x1: inner + hole * 0.35, y1: inner + hole * 0.75, x2: inner + hole * 0.75, y2: inner + hole * 0.35 }, 'df-shine'));
  // 창틀 바탕
  svg.append(make('rect', { x: PAD - 6, y: PAD - 6, width: n * UNIT + 12, height: n * UNIT + 12, rx: 10 }, 'df-wood'));
  svg.append(make('rect', { x: inner + 6, y: inner + 6, width: hole - 12, height: hole - 12 }, 'df-glass'));
  // 도미노 자리
  slotsOf(n).forEach(([p, q], slot) => {
    const item = placed[slot];
    const shown = item !== null && view.lifted !== slot;
    const group = make('g', { 'data-slot': slot }, `df-slot${shown ? ' full' : ''}${view.over === slot ? ' over' : ''}`);
    const a = at(p);
    const b = at(q);
    const x = Math.min(a[0], b[0]);
    const y = Math.min(a[1], b[1]);
    const w = Math.abs(a[0] - b[0]) + UNIT;
    const h = Math.abs(a[1] - b[1]) + UNIT;
    // 누르는 자리: 도미노 자리 전체
    group.append(make('rect', { x: x + 3, y: y + 3, width: w - 6, height: h - 6, rx: 16 }, shown ? 'df-hit' : 'df-empty'));
    const ends = shown ? endsOf({ tray }, item) : null;
    if (shown) group.append(dominoShape(a, b, ends, UNIT));
    if (view.labels) group.setAttribute('aria-label', view.labels.slot(slot, ends));
    if (view.onPress) {
      group.setAttribute('tabindex', '0');
      group.setAttribute('role', 'button');
      group.addEventListener('pointerdown', (event) => view.onPress(event, slot));
      group.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        view.onKey?.(slot);
      });
    }
    svg.append(group);
  });
  // 모서리 칸(두 변에 들어간다). 놓인 도미노 위에 그린다
  if (view.corners) {
    for (const index of cornersOf(n)) {
      const [x, y] = at(index);
      svg.append(make('rect', { x: x + 6, y: y + 6, width: UNIT - 12, height: UNIT - 12, rx: 10 }, 'df-corner'));
    }
  }
  // 변마다의 합: 위, 오른쪽, 아래, 왼쪽 변 바깥 가운데
  if (view.sums !== false) {
    const sides = sidesSum({ n, tray }, placed.map((item, slot) => (view.lifted === slot ? null : item)));
    const same = sides.every((side) => side.full && side.sum === sides[0].sum);
    const mid = PAD + (n * UNIT) / 2;
    const spots = [
      [mid, PAD / 2 - 2],
      [size - PAD / 2 + 2, mid],
      [mid, size - PAD / 2 + 2],
      [PAD / 2 - 2, mid],
    ];
    sides.forEach((side, index) => {
      const [cx, cy] = spots[index];
      const group = make('g', {}, `df-sum${side.full ? ' full' : ''}${same ? ' same' : ''}`);
      if (same) group.append(make('circle', { cx, cy, r: SUM_R + 5 }, 'df-sum-ring'));
      group.append(make('circle', { cx, cy, r: SUM_R }, 'df-sum-dot'));
      const text = make('text', { x: cx, y: cy + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, 'df-sum-text');
      text.textContent = String(side.sum);
      group.append(text);
      svg.append(group);
    });
  }
  root.replaceChildren(svg);
  return svg;
}

/**
 * 쟁반을 그린다: 도미노마다 단추 하나. 창틀에 놓인 도미노는 점선 빈자리로 남긴다(쟁반이 움직이지 않게).
 * @param {HTMLElement} root
 * @param {object} view { tray, used: Set(쟁반 번호), selected, labels: { tray(domino) }, onPress(event, index), onKey(index), lifted }
 */
export function drawTray(root, view) {
  const buttons = view.tray.map((domino, index) => {
    const used = view.used.has(index) || view.lifted === index;
    const button = el('button', `df-piece${used ? ' used' : ''}${view.selected === index ? ' selected' : ''}`);
    button.type = 'button';
    button.dataset.tray = String(index);
    button.setAttribute('aria-pressed', String(view.selected === index));
    if (view.labels) button.setAttribute('aria-label', view.labels.tray(domino));
    if (used) {
      button.disabled = true;
      button.append(el('span', 'df-gap'));
    } else button.append(dominoPicture(domino));
    if (view.onPress && !used) {
      button.addEventListener('pointerdown', (event) => view.onPress(event, index));
      button.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        view.onKey?.(index);
      });
      // 누르기는 pointer 이벤트로 받는다. 글자판의 Enter와 빈칸은 위에서 받는다
      button.addEventListener('click', (event) => event.preventDefault());
    }
    return button;
  });
  root.replaceChildren(...buttons);
}

/** 끄는 동안 손가락을 따라다니는 도미노(누를 수 없다) */
export function floatDomino(domino) {
  const node = el('div', 'df-float');
  node.setAttribute('aria-hidden', 'true');
  node.append(dominoPicture(domino, TRAY_HALF));
  document.body.append(node);
  return {
    move(x, y) {
      node.style.left = `${x}px`;
      node.style.top = `${y}px`;
    },
    drop() {
      node.remove();
    },
  };
}

/**
 * 보기만 하는 창틀 그림과 밑글(풀이, "왜 그럴까?", 직접 만들기의 그림)
 * @param {object} view drawFrame의 view(누르는 것 없이)
 * @param {string} note 밑글
 * @param {{big?: boolean, mid?: boolean}} options
 */
export function frameCard(view, note, { big = false, mid = false } = {}) {
  const card = el('div', big ? 'df-card big' : mid ? 'df-card mid' : 'df-card');
  const picture = el('div');
  card.append(picture);
  drawFrame(picture, { ...view, small: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
