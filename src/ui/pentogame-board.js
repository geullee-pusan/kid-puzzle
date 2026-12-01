// 번갈아 놓기 게임의 판을 그린다. 판의 칸, 조각, 쟁반, 끄는 조각은 다섯 칸 조각으로 직사각형의 그림(src/ui/pento-board.js, pt-)을 그대로 쓰고,
// 이 형식에만 있는 것(누가 놓은 조각인지의 무늬, 남은 자리 수 보기의 수)을 그 위에 pgm-로 더 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다. 조각은 종류마다 색과 작은 표가 있고(다섯 칸 조각으로 직사각형과 같다),
// 내가 놓은 조각은 칸마다 네 귀퉁이에 작은 점, 선생님이 놓은 조각은 흰 빗금 줄무늬, 처음부터 놓여 있던 조각은 회색 바탕에 회색 빗금이다.
import { drawBoard, drawTray, pieceCard } from './pento-board.js';

const NS = 'http://www.w3.org/2000/svg';
const UNIT = 100; // 칸 하나의 크기(pento-board.js와 같다)

function make(tag, attrs = {}, className = '') {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (className) node.setAttribute('class', className);
  return node;
}

/** 칸 하나에 그리는 누가 놓았는지의 무늬. by: 'kid'(네 귀퉁이 점) | 'teacher'(흰 빗금) */
function sideNodes(cell, w, by) {
  const left = (cell % w) * UNIT;
  const top = Math.floor(cell / w) * UNIT;
  if (by === 'teacher') {
    const d = `M${left + 12},${top + 42} L${left + 42},${top + 12} M${left + 12},${top + 88} L${left + 88},${top + 12} M${left + 58},${top + 88} L${left + 88},${top + 58}`;
    return [make('path', { d }, 'pgm-stripe')];
  }
  return [
    [22, 22],
    [78, 22],
    [22, 78],
    [78, 78],
  ].map(([x, y]) => make('circle', { cx: left + x, cy: top + y, r: 7 }, 'pgm-dot'));
}

/** 그린 판(pento-board.js의 svg)에 무늬를 더한다. 판을 다시 그리면 지워지므로 그릴 때마다 더한다 */
function addSides(root, w, placed) {
  const layer = root.querySelector('.pt-svg')?.firstElementChild;
  if (!layer) return;
  for (const item of placed) {
    if (item.by !== 'kid' && item.by !== 'teacher') continue;
    for (const cell of item.cells) layer.append(...sideNodes(cell, w, item.by));
  }
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root 그릴 자리
 * @param {object} view
 *   w, h, fixed  판의 크기와 처음부터 놓여 있던 조각들
 *   placed       둔 조각들 [{ kind, cells, by, look }]. by는 'kid' | 'teacher'. look이 'fixed'면 처음부터 놓인 조각처럼 그린다(직접 만들기에서 미리 놓는 조각)
 *   rings        굵은 점선 테두리로 짚을 칸들(선생님이 방금 놓은 조각, "왜 그럴까?"의 빈칸)
 *   labels       { board, cell(칸 번호) } 읽어 줄 이름(누를 수 있는 판에서만)
 *   onCell, onPieceDown, onPieceKey  pento-board.js의 drawBoard와 같다. placed의 차례로 부른다
 *   small        작은 그림으로 그린다
 */
export function drawGame(root, view) {
  const { w, h, fixed = [], placed = [], rings = [], small = false } = view;
  root.classList.add('pgm-grid');
  drawBoard(root, {
    w,
    h,
    fixed,
    placed: placed.map((item) => ({ kind: item.kind, cells: item.cells, look: item.look })),
    rings,
    labels: view.labels ? { board: view.labels.board, cell: (cell) => view.labels.cell(cell) } : undefined,
    onCell: view.onCell,
    onPieceDown: view.onPieceDown,
    onPieceKey: view.onPieceKey,
    small,
  });
  addSides(root, w, placed);
}

/**
 * 쟁반: pento-board.js의 drawTray에 남은 자리 수 보기의 수를 더한다.
 * @param {HTMLElement} root
 * @param {object} view drawTray의 값에 더해 rooms(쟁반의 차례마다 놓을 수 있는 자리의 수 또는 null)와 roomLine(수) → 글
 */
export function drawGameTray(root, view) {
  drawTray(root, view);
  if (!view.rooms) return;
  for (const button of root.querySelectorAll('.pt-slot')) {
    const n = view.rooms[Number(button.dataset.slot)];
    if (n === null || n === undefined) continue;
    const tag = document.createElement('span');
    tag.className = n === 0 ? 'pgm-room none' : 'pgm-room';
    tag.textContent = view.roomLine(n);
    button.append(tag);
  }
}

/**
 * 판 하나를 담은 그림(풀이, "왜 그럴까?", 다시 보기, 직접 만들기). pento-board.js의 pieceCard에 무늬를 더한다.
 * 크기: 보통은 한 줄에 석 장, mid는 두 장, big은 한 장
 */
export function gameCard(view, note, size = {}) {
  const card = pieceCard({ w: view.w, h: view.h, fixed: view.fixed ?? [], placed: (view.placed ?? []).map((item) => ({ kind: item.kind, cells: item.cells })), rings: view.rings ?? [] }, note, size);
  const grid = card.firstElementChild;
  grid.classList.add('pgm-grid');
  addSides(grid, view.w, view.placed ?? []);
  return card;
}
