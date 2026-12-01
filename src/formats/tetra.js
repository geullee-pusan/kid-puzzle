// 네 칸 다섯 가지를 한 번씩: 판 화면에서 이 형식이 맡는 부분(판, 쟁반, 조각 놓기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/tetra.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판 아래의 쟁반에 조각이 하나씩 있다. 쟁반의 조각을 끌어 판에 놓는다(손가락 위로 조금 띄워 보이고, 칸에 달라붙는다).
// 쟁반의 조각을 누르면 시계 방향으로 90도 돌고 그 조각이 골라진다. "뒤집기"는 골라 둔 조각을 좌우로 뒤집는다.
// 판의 빈칸을 누르면 골라 둔 조각을 그 칸을 덮게 놓는다(끌지 않고도 놓을 수 있다). 놓인 조각을 누르면 쟁반으로 돌아오고, 끌면 옮긴다.
// 조각이 모두 놓여 판을 다 덮으면 끝난다. 안 되는 판은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말한다.
// 조각 하나 바꾸기 판: 오른쪽 칸에서 뺄 조각과 넣을 조각을 고른다. 바꾼 조각들로 다 덮으면 끝난다("불가능해요"는 없다).
// 왼쪽 칸의 "바둑판 색칠"은 판과 조각의 칸에 두 색(동그라미 칸과 세모 칸)을 입히고, 빈칸의 색마다 칸 수를 판 아래에 적는다.
// "모든 경우 펼쳐 보기"(모든 경우 따져 보기 판과 직접 만든 판)는 덮는 방법이 가장 적은 빈칸에 마름모를 그리고 그 칸을 덮는 방법을 모두 오른쪽 칸에 그린다.
// 두 도구 모두 무엇을 알려 주는지는 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/tetra.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, solveOnce } from '../core/tetra-ladder.js';
import {
  KINDS,
  casesAt,
  cellsAt,
  checkBoard,
  circleOptions,
  colourCounts,
  copyBoard,
  fits,
  isConnected,
  isCovered,
  normalize,
  replay,
  shapeOf,
  usedOf,
} from '../core/tetra.js';
import { smallerTetra } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { cellPixels, drawBoard, drawPaint, drawTray, gridSpot, kindPicture, pieceCard, setGhost, startFloat } from '../ui/tetra-board.js';

const FORMAT = 'tetra';
const MODES = ['cover', 'rect', 'mixed', 'swap', 'tough', 'made'];
/** 처음 화면과 판 고르기에 그리는 빈 판(가로 5칸 세로 4칸) */
const BLANK = { w: 5, h: 4, cells: Array.from({ length: 20 }, (_, cell) => cell) };
/** 직접 만들기의 칠하는 판의 크기와 칠할 칸 수 */
const MAKE_W = 10;
const MAKE_H = 5;
const MAKE_CELLS = 20;
/** 모든 경우 펼쳐 보기에 그리는 방법의 수의 위 끝 */
const SHOW_WAYS = 6;
/** 끌기로 치는 움직임(픽셀) */
const DRAG_PX = 8;
/** 손가락으로 끌 때 조각을 손가락 위로 띄우는 만큼(칸 단위) */
const LIFT = 0.9;

const count = (value) => Number.isInteger(value) && value >= 0;
/** 대본의 그림 판에서 영어 글자 → 조각의 종류 */
const LETTERS = { i: 'long', o: 'square', t: 'tee', l: 'bend', s: 'zig' };

/** 대본의 그림 판(줄마다 한 글)을 판과 놓인 조각으로 */
export function figureOf(rows) {
  const w = rows[0].length;
  const cells = [];
  const groups = new Map();
  rows.forEach((row, y) =>
    [...row].forEach((mark, x) => {
      if (mark === '.') return;
      const cell = y * w + x;
      cells.push(cell);
      if (mark === '#') return;
      if (!groups.has(mark)) groups.set(mark, []);
      groups.get(mark).push(cell);
    }),
  );
  const placed = [...groups.entries()].map(([mark, list]) => ({ kind: LETTERS[mark.toLowerCase()], cells: list }));
  return { w, h: rows.length, cells, placed };
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createTetra(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 하면 지운다
  let drag = null; // 끌고 있는 조각
  let swapOut = null; // 조각 하나 바꾸기: 뺄 조각으로 골라 둔 차례(넣을 조각을 고르기 전)
  let draft = null; // 직접 만들기에서 칠하던 칸들(가로 10칸 세로 5칸 판의 칸 번호)
  let made = null; // 직접 만들기에서 선생님이 따진 것(칸을 고치면 지운다)

  const stateOf = (round) => replay(round.board, round.trail);
  const hasImpossible = (round) => ['rect', 'mixed', 'tough', 'made'].includes(round.mode) && !round.board.swap;
  const hasCases = (round) => (round.mode === 'tough' || round.mode === 'made') && !round.board.swap;
  const countWord = (n) => T.counts[String(n)];
  const pieceName = (kind) => T.pieces[kind];
  const turnOf = (round, slot) => round.turns[slot] ?? { turn: 0, flip: false };
  const slotShape = (round, kinds, slot) => shapeOf(kinds[slot], turnOf(round, slot).turn, turnOf(round, slot).flip);

  /** 골라 둔 조각: 쟁반에 있는 조각이면 그것, 아니면 쟁반의 맨 앞 조각(없으면 null) */
  function selectedOf(round, placed) {
    if (Number.isInteger(round.selected) && placed[round.selected] === null) return round.selected;
    const at = placed.findIndex((item) => item === null);
    return at >= 0 ? at : null;
  }

  /** 읽어 주는 이름 */
  const labelsFor = (board) => ({
    board: fill(T.labels.board, { n: board.w, k: board.h }),
    cell: (cell, covered) => fill(T.labels.cell, { no: ordinal(Math.floor(cell / board.w) + 1), k: (cell % board.w) + 1, face: T.labels.faces[covered ? 'piece' : 'empty'] }),
  });

  /** 동그라미 칸을 덮을 수 있는 수를 말로("9칸이나 11칸") */
  function optionWords(kinds) {
    const options = circleOptions(kinds);
    if (options.length === 1) return fill(T.words.one, { n: options[0] });
    if (options.length === 2) return fill(T.words.two, { n: options[0], k: options[1] });
    return fill(T.words.many, { face: options.join(', ') });
  }

  /** 안 되는 까닭을 말하는 한 줄(src/core/tetra.js의 reasonFor가 고른 것) */
  function reasonLine(board, reason) {
    if (reason === 'colour') {
      const [circles, triangles] = colourCounts(board.w, board.cells);
      return fill(T.reasons.colour, { n: circles, k: triangles, face: optionWords(board.pieces) });
    }
    if (reason === 'cases') return fill(T.reasons.cases, { n: casesAt(board, new Set(), board.pieces).ways.length });
    return T.reasons[reason];
  }

  /** 이 판의 규칙 글 */
  function ruleLine(round) {
    const face = countWord(round.board.pieces.length);
    if (round.board.swap) return fill(T.rules.swap, { face });
    return fill(T.rules[hasImpossible(round) ? 'maybe' : 'cover'], { face });
  }

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const state = stateOf(round);
    const lifted = drag && drag.moved && drag.from === 'board' ? drag.slot : null;
    const placed = state.placed.map((cells, slot) => (cells && slot !== lifted ? { slot, kind: state.kinds[slot], cells } : null)).filter(Boolean);
    const selected = playing ? selectedOf(round, state.placed) : null;
    const looking = playing && round.casesOn && hasCases(round);
    const cases = looking ? casesAt(board, usedOf(state.placed), state.kinds.filter((_, slot) => state.placed[slot] === null)) : null;
    drawBoard($('tetra-grid'), {
      w: board.w,
      h: board.h,
      cells: board.cells,
      placed,
      colour: round.colourOn,
      pivot: cases ? cases.cell : null,
      labels: labelsFor(board),
      onCell: playing ? tapCell : undefined,
      onPieceDown: playing ? (event, index) => pressPlaced(event, placed[index].slot) : undefined,
      onPieceKey: playing ? (index) => take(placed[index].slot) : undefined,
    });
    drawTray($('tetra-tray'), {
      slots: state.kinds.map((kind, slot) => ({ kind, shape: slotShape(round, state.kinds, slot), placed: state.placed[slot] !== null, selected: slot === selected })),
      colour: round.colourOn,
      labels: { slot: (slot) => fill(T.labels[state.placed[slot] ? 'slot-placed' : 'slot'], { face: pieceName(state.kinds[slot]) }) },
      onDown: playing ? pressTray : undefined,
      onKey: playing ? turnSlot : undefined,
    });
    // 판 아래: 할 일이나 방금 있었던 일 한 줄, 놓은 조각의 수, (색칠을 켜면) 빈칸의 색마다 칸 수
    const left = state.placed.filter((item) => item === null).length;
    $('tetra-status').textContent = flash ?? statusOf(round, state, left);
    $('tetra-placed').textContent = String(state.placed.length - left);
    $('tetra-total').textContent = String(state.placed.length);
    const used = usedOf(state.placed);
    const [circles, triangles] = colourCounts(board.w, board.cells.filter((cell) => !used.has(cell)));
    $('tetra-colour-line').hidden = !round.colourOn;
    $('tetra-colour-line').textContent = round.colourOn ? fill(T.status.colours, { n: circles, k: triangles }) : '';
    $('undo').disabled = !playing || round.trail.length === 0;
    $('reset').disabled = !playing || round.trail.length === 0;
    // 오른쪽 칸
    $('tetra-flip').disabled = !playing || selected === null;
    $('tetra-maybe').hidden = !hasImpossible(round);
    $('tetra-impossible').disabled = !playing;
    drawSwap(round, state, playing);
    $('tetra-cases-box').hidden = !looking;
    if (looking) drawCases(board, state, cases);
    // 도구: 끝난 판에서는 누를 수 없다
    $('tetra-colour').textContent = T.tool[round.colourOn ? 'colour-on' : 'colour-off'];
    $('tetra-colour').setAttribute('aria-pressed', String(round.colourOn));
    $('tetra-colour').disabled = round.done;
    $('tetra-cases-tool').hidden = !hasCases(round);
    $('tetra-cases-tool').textContent = T.tool[looking ? 'cases-on' : 'cases-off'];
    $('tetra-cases-tool').setAttribute('aria-pressed', String(looking));
    $('tetra-cases-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, state, left) {
    if (isCovered(round.board, state.placed)) return T.status.done;
    if (round.done) return '';
    if (left === state.placed.length) return T.status.start;
    return fill(T.status.left, { n: left });
  }

  /** 조각 하나 바꾸기의 상자: 뺄 조각(쟁반의 차례마다)과 넣을 조각(종류마다), 바꾸지 않기 */
  function drawSwap(round, state, playing) {
    const on = round.board.swap;
    $('tetra-swap-box').hidden = !on;
    if (!on) return;
    const out = swapOut ?? state.swap?.slot ?? null;
    $('tetra-swap-out').replaceChildren(
      ...round.board.pieces.map((kind, slot) => {
        const button = swapButton(kind, fill(T.labels['swap-out'], { face: pieceName(kind) }), slot === out);
        button.disabled = !playing;
        button.addEventListener('click', () => pickOut(slot));
        return button;
      }),
    );
    $('tetra-swap-in').replaceChildren(
      ...KINDS.map((kind) => {
        const button = swapButton(kind, fill(T.labels['swap-in'], { face: pieceName(kind) }), state.swap !== null && state.swap.slot === out && state.swap.kind === kind);
        button.disabled = !playing || out === null || round.board.pieces[out] === kind;
        button.addEventListener('click', () => pickIn(kind));
        return button;
      }),
    );
    $('tetra-swap-none').disabled = !playing || (state.swap === null && swapOut === null);
  }

  function swapButton(kind, label, pressed) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn tt-swap-item';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(pressed));
    button.append(kindPicture(kind, shapeOf(kind)));
    return button;
  }

  /** 모든 경우 펼쳐 보기: 마름모 칸과, 그 칸을 덮는 방법마다 작은 판 하나 */
  function drawCases(board, state, cases) {
    const nodes = [];
    const paragraph = (text) => {
      const p = document.createElement('p');
      p.className = 'pad-note';
      p.textContent = text;
      return p;
    };
    if (!cases) nodes.push(paragraph(T.cases.full));
    else if (cases.ways.length === 0) nodes.push(paragraph(T.cases.none));
    else {
      nodes.push(paragraph(fill(T.cases.ways, { n: cases.ways.length })));
      const row = document.createElement('div');
      row.className = 'figure-row tt-cases-row';
      const before = state.placed.map((cells, slot) => (cells ? { kind: state.kinds[slot], cells } : null)).filter(Boolean);
      for (const way of cases.ways.slice(0, SHOW_WAYS)) {
        row.append(
          pieceCard({ w: board.w, h: board.h, cells: board.cells, placed: [...before, { kind: way.kind, cells: way.cells }], pivot: cases.cell, rings: way.dead }, way.dead.length > 0 ? T.cases.dead : T.cases.open, { mini: true }),
        );
      }
      nodes.push(row);
      if (cases.ways.length > SHOW_WAYS) nodes.push(paragraph(fill(T.cases.more, { n: SHOW_WAYS })));
    }
    $('tetra-cases-list').replaceChildren(...nodes);
  }

  // ---- 조각 놓기 ----
  /** 한 일을 적고 다시 그린다. 다 덮었으면 끝낸다 */
  function act(step, type, data) {
    const { round } = frame;
    round.trail = [...round.trail, step];
    flash = null;
    frame.note(type, data);
    const state = stateOf(round);
    if (isCovered(round.board, state.placed)) {
      round.answers.push({ t: frame.stamp(), answer: 'done', correct: true, guess: null });
      frame.note('answer', { answer: 'done', correct: true });
      frame.finish('solved');
      return;
    }
    draw();
    frame.persist();
  }

  function put(slot, cells) {
    const { round } = frame;
    round.moveCount += 1;
    round.selected = null;
    act({ t: 'put', slot, cells }, 'put', { slot, cells });
  }

  function move(slot, cells) {
    const { round } = frame;
    round.moveCount += 1;
    act({ t: 'move', slot, cells }, 'move', { slot, cells });
  }

  function take(slot) {
    const { round } = frame;
    if (!round || round.done || stateOf(round).placed[slot] === null) return;
    round.takeCount += 1;
    round.selected = slot;
    act({ t: 'take', slot }, 'take', { slot });
    flash = fill(T.status.taken, { face: pieceName(stateOf(round).kinds[slot]) });
    draw();
  }

  /** 놓을 수 없는 자리였다: 사실만 적는다(틀린 답으로 세지 않는다) */
  function refuse() {
    const { round } = frame;
    round.refuseCount += 1;
    flash = T.status.cannot;
    frame.note('refuse');
    draw();
    frame.persist();
  }

  /** 쟁반의 조각을 돌린다(시계 방향 90도). 그 조각이 골라진다 */
  function turnSlot(slot) {
    const { round } = frame;
    if (!round || round.done || stateOf(round).placed[slot] !== null) return;
    const now = turnOf(round, slot);
    round.turns = round.turns.map((item, at) => (at === slot ? { turn: (now.turn + 1) % 4, flip: now.flip } : item));
    round.selected = slot;
    round.turnCount += 1;
    flash = null;
    frame.note('turn', { slot });
    draw();
    frame.persist();
  }

  /** "뒤집기": 골라 둔 조각을 좌우로 뒤집는다 */
  function flipSelected() {
    const { round } = frame;
    if (!round || round.done) return;
    const slot = selectedOf(round, stateOf(round).placed);
    if (slot === null) return;
    const now = turnOf(round, slot);
    // 지금 모양을 좌우로 뒤집은 것은 처음 모양을 뒤집고 반대쪽으로 돌린 것과 같다
    round.turns = round.turns.map((item, at) => (at === slot ? { turn: (4 - now.turn) % 4, flip: !now.flip } : item));
    round.selected = slot;
    round.flipCount += 1;
    flash = null;
    frame.note('flip', { slot });
    draw();
    frame.persist();
  }

  /** 판의 빈칸을 눌렀다: 골라 둔 조각을 그 칸을 덮게 놓는다(붙잡는 칸을 차례로 맞춰 본다) */
  function tapCell(cell) {
    const { round } = frame;
    if (!round || round.done || drag) return;
    const state = stateOf(round);
    const slot = selectedOf(round, state.placed);
    if (slot === null) return;
    const shape = slotShape(round, state.kinds, slot);
    const x = cell % round.board.w;
    const y = Math.floor(cell / round.board.w);
    for (let grab = 0; grab < shape.length; grab++) {
      const cells = cellsAt(round.board, shape, grab, x, y);
      if (fits(round.board, state.placed, cells)) {
        put(slot, cells);
        return;
      }
    }
    refuse();
  }

  // ---- 끌기: 쟁반이나 판의 조각을 누른 채로 움직이면 손가락 위에 조각이 뜨고 판의 칸에 달라붙는다 ----
  function pressTray(event, slot, grab) {
    const { round } = frame;
    if (!round || round.done || drag) return;
    const state = stateOf(round);
    begin(event, { from: 'tray', slot, shape: slotShape(round, state.kinds, slot), kind: state.kinds[slot], grab });
  }

  function pressPlaced(event, slot) {
    const { round } = frame;
    if (!round || round.done || drag) return;
    const state = stateOf(round);
    const cells = state.placed[slot];
    const { w } = round.board;
    const shape = normalize(cells.map((cell) => [cell % w, Math.floor(cell / w)]));
    // 누른 칸을 붙잡는다
    const spot = gridSpot($('tetra-grid'), event.clientX, event.clientY);
    const x0 = Math.min(...cells.map((cell) => cell % w));
    const y0 = Math.min(...cells.map((cell) => Math.floor(cell / w)));
    let grab = 0;
    if (spot) {
      const at = shape.findIndex(([sx, sy]) => sx + x0 === Math.floor(spot.x) && sy + y0 === Math.floor(spot.y));
      if (at >= 0) grab = at;
    }
    begin(event, { from: 'board', slot, shape, kind: state.kinds[slot], grab });
  }

  function begin(event, item) {
    drag = { ...item, id: event.pointerId, x: event.clientX, y: event.clientY, lift: event.pointerType === 'touch' ? LIFT : 0, moved: false, float: null, cells: null, ok: false, over: false };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  function stopListening() {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
  }

  function onMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_PX) return;
      drag.moved = true;
      drag.px = cellPixels($('tetra-grid'));
      drag.float = startFloat({ shape: drag.shape, kind: drag.kind, grab: drag.grab, cellPx: drag.px });
      flash = null;
      // 판에서 들어 올린 조각은 판에서 잠깐 지운다
      if (drag.from === 'board') draw();
    }
    event.preventDefault();
    const lift = drag.lift * drag.px;
    drag.float.move(event.clientX, event.clientY - lift);
    const { round } = frame;
    const spot = gridSpot($('tetra-grid'), event.clientX, event.clientY - lift);
    const cells = spot ? cellsAt(round.board, drag.shape, drag.grab, Math.floor(spot.x), Math.floor(spot.y)) : null;
    const state = stateOf(round);
    const others = drag.from === 'board' ? state.placed.map((item, slot) => (slot === drag.slot ? null : item)) : state.placed;
    // 붙잡은 칸이 판 위에 있는가(조각이 판 밖으로 삐져나와도 판 위에 내려놓은 것으로 본다)
    drag.over = Boolean(spot) && spot.x >= 0 && spot.y >= 0 && spot.x < round.board.w && spot.y < round.board.h;
    drag.cells = cells && cells.some((cell) => round.board.cells.includes(cell)) ? cells : null;
    drag.ok = Boolean(drag.cells) && fits(round.board, others, drag.cells);
    setGhost($('tetra-grid'), drag.cells ? { cells: drag.cells, ok: drag.ok } : null);
  }

  function onUp(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const done = drag;
    drag = null;
    stopListening();
    setGhost($('tetra-grid'), null);
    done.float?.drop();
    const { round } = frame;
    if (!round || round.done) return;
    if (!done.moved) {
      // 끌지 않고 눌렀다: 쟁반의 조각은 돌리고, 판의 조각은 쟁반으로 돌려보낸다
      if (done.from === 'tray') turnSlot(done.slot);
      else take(done.slot);
      return;
    }
    if (done.ok) {
      if (done.from === 'tray') put(done.slot, done.cells);
      else if (done.cells.join() === stateOf(round).placed[done.slot].join()) draw();
      else move(done.slot, done.cells);
      return;
    }
    // 판 밖에 내려놓으면 판의 조각은 쟁반으로 돌아오고 쟁반의 조각은 그대로다. 판 위의 놓을 수 없는 자리면 사실만 말한다
    if (done.cells || done.over) refuse();
    else if (done.from === 'board') take(done.slot);
    else draw();
  }

  function onCancel(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const done = drag;
    drag = null;
    stopListening();
    setGhost($('tetra-grid'), null);
    done.float?.drop();
    if (frame.round) draw();
  }

  /** 하던 끌기를 멈춘다(판을 떠날 때) */
  function dropDrag() {
    if (!drag) return;
    drag.float?.drop();
    drag = null;
    stopListening();
  }

  // ---- 조각 하나 바꾸기 ----
  function pickOut(slot) {
    const { round } = frame;
    if (!round || round.done || !round.board.swap) return;
    swapOut = slot;
    flash = T.status['swap-pick'];
    draw();
  }

  function pickIn(kind) {
    const { round } = frame;
    if (!round || round.done || !round.board.swap) return;
    const state = stateOf(round);
    const out = swapOut ?? state.swap?.slot ?? null;
    if (out === null || round.board.pieces[out] === kind) return;
    if (state.swap && state.swap.slot === out && state.swap.kind === kind) return;
    swapOut = null;
    round.swapCount += 1;
    round.selected = out;
    act({ t: 'swap', slot: out, kind }, 'swap', { slot: out, kind });
    flash = fill(T.status.swapped, { no: pieceName(round.board.pieces[out]), face: pieceName(kind) });
    draw();
  }

  function swapNone() {
    const { round } = frame;
    if (!round || round.done) return;
    swapOut = null;
    if (stateOf(round).swap === null) {
      flash = null;
      draw();
      return;
    }
    round.swapCount += 1;
    act({ t: 'swap', slot: null }, 'swap', { slot: null });
    flash = T.status['swap-none'];
    draw();
  }

  // ---- 무르기, 처음으로 ----
  function undo() {
    const { round } = frame;
    if (round.done || round.trail.length === 0) return;
    dropDrag();
    round.trail = round.trail.slice(0, -1);
    round.undoCount += 1;
    flash = null;
    swapOut = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.trail.length === 0) return;
    dropDrag();
    round.trail = [];
    round.resetCount += 1;
    flash = null;
    swapOut = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  /** "불가능해요". 되는 판이면 틀렸다고 하지 않고 되는 판이라는 사실만 말한다. 판은 그대로 이어진다. */
  function sayImpossible() {
    const { round, solution } = frame;
    if (!round || round.done || !hasImpossible(round)) return;
    const correct = solution.possible === false;
    const guess = correct ? null : 'impossible-on-possible';
    round.answers.push({ t: frame.stamp(), answer: 'impossible', correct, guess });
    frame.note('answer', { answer: 'impossible', correct, guess });
    if (correct) {
      frame.finish('solved');
      return;
    }
    round.impossibleCount += 1;
    round.wrongCount += 1;
    flash = null;
    frame.persist();
    draw();
    frame.say(fill(round.moveCount === 0 ? T.play['possible-press-untried'] : T.play['possible-press'], { face: countWord(round.board.pieces.length) }));
  }

  // ---- 도구 ----
  function toggleColour() {
    const { round } = frame;
    if (!round || round.done) return;
    round.colourOn = !round.colourOn;
    if (round.colourOn) {
      round.colourShown = true;
      round.colourCount += 1;
    }
    flash = null;
    frame.note('colour-tool', { on: round.colourOn });
    draw();
    frame.keep();
  }

  function toggleCases() {
    const { round } = frame;
    if (!round || round.done || !hasCases(round)) return;
    round.casesOn = !round.casesOn;
    if (round.casesOn) {
      round.casesShown = true;
      round.casesCount += 1;
    }
    flash = null;
    frame.note('cases-tool', { on: round.casesOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    const parts = [];
    const { board } = round;
    if (round.answers.at(-1)?.answer === 'impossible') {
      parts.push(round.moveCount > 0 ? fill(T.right['impossible-tried'], { k: round.moveCount }) : T.right['impossible-untried']);
      parts.push(reasonLine(board, solution.reason));
      return parts;
    }
    const state = stateOf(round);
    if (board.swap && state.swap) {
      parts.push(fill(T.right['done-swap'], { no: pieceName(board.pieces[state.swap.slot]), face: pieceName(state.swap.kind) }));
      parts.push(fill(T.right['swap-count'], { n: solution.swaps.length }));
      return parts;
    }
    const back = round.undoCount + round.resetCount;
    parts.push(fill(T.right[back === 0 ? 'done-clean' : 'done-back'], { face: countWord(state.kinds.length), k: back }));
    if (round.impossibleCount > 0) parts.push(T.right['after-press']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  const plainBoard = (board) => ({ w: board.w, h: board.h, cells: board.cells });

  /** 풀이: 되는 판은 한 가지 덮는 법, 바꾸기 판은 덮이는 바꾸기마다 한 가지, 안 되는 판은 까닭과 그 그림 */
  function solutionPages(round, solution) {
    const { board } = round;
    const face = countWord(board.pieces.length);
    if (board.swap) {
      const cards = solution.swaps.map((swap) =>
        pieceCard({ ...plainBoard(board), placed: swap.cover }, fill(T.solution['note-swap'], { no: pieceName(board.pieces[swap.slot]), face: pieceName(swap.kind) }), { mid: solution.swaps.length <= 2 }),
      );
      return [{ say: fill(T.solution.swap, { n: solution.swaps.length }), nodes: [rowOf(cards)] }];
    }
    if (solution.possible) return [{ say: fill(T.solution.possible, { face }), nodes: [rowOf([pieceCard({ ...plainBoard(board), placed: solution.cover }, T.solution.note, { big: true })])] }];
    const say = `${fill(T.solution.impossible, { face })} ${reasonLine(board, solution.reason)}`;
    if (solution.reason === 'cases') {
      const cases = casesAt(board, new Set(), board.pieces);
      const cards = cases.ways.map((way) => pieceCard({ ...plainBoard(board), placed: [{ kind: way.kind, cells: way.cells }], pivot: cases.cell, rings: way.dead }, T.solution.case));
      return [{ say, nodes: [rowOf(cards)] }];
    }
    return [{ say, nodes: [rowOf([pieceCard({ ...plainBoard(board), colour: solution.reason === 'colour' }, T.solution.board, { big: true })])] }];
  }

  /** "왜 그럴까?": 막힌 판 → 두 색으로 칠하기 → 조각마다 덮는 색 → 판 전체와 견주기 → 색이 맞아도 안 되는 판과 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map((item) => pieceCard({ ...figureOf(item.rows), colour: item.colour === true, pivot: item.pivot ?? null, rings: item.rings ?? [] }, item.note, { mid: slide.figures.length <= 2 })))];
      },
    }));
  }

  // ---- 직접 만들기: 가로 10칸 세로 5칸 판에서 20칸을 칠한다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    const ok = saved && Array.isArray(saved.cells) && saved.cells.length <= MAKE_CELLS && saved.cells.every((cell) => Number.isInteger(cell) && cell >= 0 && cell < MAKE_W * MAKE_H);
    return { cells: ok ? [...new Set(saved.cells)].sort((a, b) => a - b) : [] };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  const makeLabels = () => ({
    board: fill(T.labels['make-board'], { n: MAKE_W, k: MAKE_H }),
    cell: (cell, on) => fill(T.labels['make-cell'], { no: ordinal(Math.floor(cell / MAKE_W) + 1), k: (cell % MAKE_W) + 1, face: T.labels['make-faces'][on ? 'on' : 'off'] }),
  });

  function drawMake() {
    $('tetra-make-count').textContent = fill(T.make.count, { n: draft.cells.length });
    $('tetra-make-clear').disabled = draft.cells.length === 0;
    drawPaint($('tetra-make-board'), { w: MAKE_W, h: MAKE_H, cells: draft.cells, labels: makeLabels(), onPaint: paintCell });
    $('tetra-make-result').textContent = made ? made.line : '';
    $('tetra-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
  }

  function changeDraft(cells) {
    draft = { cells: cells.slice().sort((a, b) => a - b) };
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
  }

  /** 칸을 칠하거나 지운다. 20칸을 넘게 칠하지는 않는다 */
  function paintCell(cell, on) {
    if (on === draft.cells.includes(cell)) return;
    if (on && draft.cells.length >= MAKE_CELLS) {
      frame.talkers.make.say(T.make.full);
      return;
    }
    changeDraft(on ? [...draft.cells, cell] : draft.cells.filter((item) => item !== cell));
  }

  /** 칠한 칸을 감싸는 가장 작은 판(다섯 조각). 칠한 칸이 없으면 null */
  function boardOfDraft() {
    if (draft.cells.length === 0) return null;
    const xs = draft.cells.map((cell) => cell % MAKE_W);
    const ys = draft.cells.map((cell) => Math.floor(cell / MAKE_W));
    const x0 = Math.min(...xs);
    const y0 = Math.min(...ys);
    const w = Math.max(...xs) - x0 + 1;
    const h = Math.max(...ys) - y0 + 1;
    const cells = draft.cells.map((cell) => (Math.floor(cell / MAKE_W) - y0) * w + (cell % MAKE_W) - x0).sort((a, b) => a - b);
    return { w, h, cells, pieces: KINDS.slice(), swap: false };
  }

  /** 아이가 칠한 판을 풀이 프로그램으로 풀어서 알려 준다. 되면 한 가지 덮는 법을, 안 되면 까닭을 말한다 */
  function solveDraft() {
    const board = boardOfDraft();
    if (!board || board.cells.length !== MAKE_CELLS) {
      made = { line: fill(T.make.short, { n: draft.cells.length }), node: null };
      drawMake();
      frame.talkers.make.say(made.line);
      return;
    }
    if (!isConnected(board.w, board.cells)) {
      made = { line: T.make.apart, node: null };
      drawMake();
      frame.talkers.make.say(made.line);
      return;
    }
    const result = solveOnce(board);
    if (result.possible) {
      made = { line: T.make.possible, node: pieceCard({ ...plainBoard(board), placed: result.cover }, T.make.picture) };
    } else {
      const parts = [T.make.impossible];
      if (result.reason === 'colour') parts.push(reasonLine(board, 'colour'));
      else parts.push(T.make['no-colour'], reasonLine(board, result.reason));
      const cases = result.reason === 'cases' ? casesAt(board, new Set(), board.pieces) : null;
      made = { line: parts.join(' '), node: pieceCard({ ...plainBoard(board), colour: result.reason === 'colour', pivot: cases ? cases.cell : null }, T.make['picture-no']) };
    }
    drawMake();
    const now = new Date().toISOString();
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: now,
      endedAt: now,
      board,
      solution: { possible: result.possible, reason: result.reason, cover: result.cover },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 한 덩어리로 이어진 20칸이 아니면 null */
  function madeBoard() {
    if (!draft) return null;
    const board = boardOfDraft();
    return board && checkBoard(board) === null ? board : null;
  }

  function playDraft() {
    const board = madeBoard();
    if (!board) {
      frame.talkers.make.say(T.make['keep-not-yet']);
      return;
    }
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 처음 화면의 이름은 index.html에 있다 ----

  // ---- 단추 잇기 ----
  $('tetra-impossible').addEventListener('click', sayImpossible);
  $('tetra-flip').addEventListener('click', flipSelected);
  $('tetra-swap-none').addEventListener('click', swapNone);
  $('tetra-colour').addEventListener('click', toggleColour);
  $('tetra-cases-tool').addEventListener('click', toggleCases);
  $('tetra-make-clear').addEventListener('click', () => changeDraft([]));
  $('tetra-make-solve').addEventListener('click', solveDraft);
  $('tetra-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin0({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 가로와 세로의 칸 수, 판의 칸, 쓰는 조각, 조각 하나를 바꿀 수 있는가
      trail: [], // 처음 모습(아무것도 놓지 않았다)에서 지금까지 한 일(놓기, 옮기기, 빼기, 바꾸기)
      turns: board.pieces.map(() => ({ turn: 0, flip: false })), // 쟁반의 조각마다 돌리고 뒤집은 모양(무르기로 되돌리지 않는다)
      selected: null, // 골라 둔 쟁반의 조각(차례)
      moveCount: 0, // 조각을 판에 놓거나 옮긴 수
      takeCount: 0, // 놓인 조각을 쟁반으로 돌려보낸 수
      turnCount: 0, // 조각을 돌린 수
      flipCount: 0, // 조각을 뒤집은 수
      swapCount: 0, // 조각을 바꾼 수
      refuseCount: 0, // 놓을 수 없는 자리에 내려놓은 수(틀린 답이 아니다)
      undoCount: 0,
      resetCount: 0,
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요")
      colourOn: false, // 지금 "바둑판 색칠"을 켜 두었는가
      colourShown: false, // 한 번이라도 켰는가
      colourCount: 0, // 켠 수
      casesOn: false, // 지금 "모든 경우 펼쳐 보기"를 켜 두었는가
      casesShown: false,
      casesCount: 0,
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && !saved.board.swap;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  };

  const turnsOk = (saved) =>
    Array.isArray(saved.turns) && saved.turns.length === saved.board.pieces.length && saved.turns.every((item) => item && [0, 1, 2, 3].includes(item.turn) && typeof item.flip === 'boolean');

  return {
    id: FORMAT,
    T,
    padId: 'tetra-pad',
    makeId: 'make-tetra',
    // 판 아래에 쟁반이 있어 위아래로 길다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-tetra-sample', blank: 'home-tetra-blank', ask: 'home-tetra-ask', play: 'home-tetra-play', pick: 'home-tetra-pick', make: 'home-tetra-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin: begin0,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!replay(saved.board, saved.trail).ok || !turnsOk(saved)) return false;
      if (!(saved.selected === null || (Number.isInteger(saved.selected) && saved.selected >= 0 && saved.selected < saved.board.pieces.length))) return false;
      if (![saved.moveCount, saved.takeCount, saved.turnCount, saved.flipCount, saved.swapCount, saved.refuseCount, saved.undoCount, saved.resetCount, saved.impossibleCount, saved.wrongCount, saved.colourCount, saved.casesCount].every(count)) return false;
      return [saved.colourOn, saved.colourShown, saved.casesOn, saved.casesShown].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판과 쟁반, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('tetra-board').hidden = !on;
      $('tetra-count').hidden = !on;
      $('tetra-colour').hidden = !on;
      if (!on) {
        $('tetra-cases-tool').hidden = true;
        dropDrag();
      }
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      flash = null;
      swapOut = null;
      dropDrag();
    },
    draw,
    ended() {
      flash = null;
      swapOut = null;
      dropDrag();
    },
    ruleLine,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.moveCount > 0 || round.turnCount > 0 || round.flipCount > 0 || round.swapCount > 0 || round.colourCount > 0 || round.casesCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const state = stateOf(round);
      return { placed: state.placed.map((cells) => (cells ? cells.slice() : null)), kinds: state.kinds.slice(), swap: state.swap, colourOn: round.colourOn, casesOn: round.casesOn };
    },
    /** 이 판보다 작은 판: 조각 두세 개로 덮는 더 작은 모양에서 같은 물음 */
    smaller: (round, turn) => smallerTetra({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const state = stateOf(round);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, reason: solution.reason, counts: solution.counts, cover: solution.cover, swaps: solution.swaps.map(({ slot, kind }) => ({ slot, kind })) },
        // 질문 힌트와 두 도구를 함께 센다.
        hintsOpened: round.hintsOpened + (round.colourShown ? 1 : 0) + (round.casesShown ? 1 : 0),
        colourShown: round.colourShown,
        colourCount: round.colourCount,
        casesShown: round.casesShown,
        casesCount: round.casesCount,
        // 판을 떠날 때의 한 일과 모습
        trail: round.trail,
        placed: state.placed,
        swap: state.swap,
        covered: isCovered(round.board, state.placed),
        moveCount: round.moveCount,
        takeCount: round.takeCount,
        turnCount: round.turnCount,
        flipCount: round.flipCount,
        swapCount: round.swapCount,
        refuseCount: round.refuseCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        impossibleCount: round.impossibleCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawBoard(root, { w: board.w, h: board.h, cells: board.cells, small: true });
    },
    drawBlank(root) {
      drawBoard(root, { ...BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 놓인 조각들 */
    drawResume(root, saved) {
      const state = replay(saved.board, saved.trail);
      const placed = state.ok ? state.placed.map((cells, slot) => (cells ? { kind: state.kinds[slot], cells } : null)).filter(Boolean) : [];
      drawBoard(root, { w: saved.board.w, h: saved.board.h, cells: saved.board.cells, placed, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBoard(root, { ...BLANK, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawBoard(root, { w: board.w, h: board.h, cells: board.cells, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
