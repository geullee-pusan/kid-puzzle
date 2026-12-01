// 다섯 칸 조각으로 직사각형: 판 화면에서 이 형식이 맡는 부분(판, 쟁반, 조각 놓기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/pento.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 조각을 다루는 법은 네 칸 다섯 가지를 한 번씩(src/formats/tetra.js)과 같다. 그 형식의 코드는 건드리지 않고 이 형식의 것을 따로 둔다.
// 판 아래의 쟁반에 조각이 하나씩 있다. 쟁반의 조각을 끌어 판에 놓는다(손가락 위로 조금 띄워 보이고, 칸에 달라붙는다).
// 쟁반의 조각을 누르면 시계 방향으로 90도 돌고 그 조각이 골라진다. "뒤집기"는 골라 둔 조각을 좌우로 뒤집는다.
// 판의 빈칸을 누르면 골라 둔 조각을 그 칸을 덮게 놓는다(끌지 않고도 놓을 수 있다). 놓인 조각을 누르면 쟁반으로 돌아오고, 끌면 옮긴다.
// 줄무늬 조각은 미리 놓아 둔 조각이라 움직이지 않는다.
// 조각이 모두 놓여 판을 다 덮으면 끝난다. 안 되는 판이 섞이는 판(미리 놓아 둔 판, 직접 만든 판)만 "불가능해요"로 답한다.
// 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말한다.
// 왼쪽 칸의 "끝까지 될까?"(끝까지 될까요?, 큰 직사각형, 직접 만든 판)는 지금 놓인 대로 끝까지 덮을 수 있는지 한 가지 사실만 판 아래에 적는다.
// 어느 조각을 어디에 놓을지는 말하지 않는다. 처음 누르면 힌트 하나로 센다.
import T from '../content/pento.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, solveOnce } from '../core/pento-ladder.js';
import {
  COUNT_BUDGET,
  KINDS,
  MAX_H,
  MAX_W,
  canFinish,
  cellsAt,
  checkBoard,
  copyBoard,
  fits,
  isCovered,
  isShape,
  leftKinds,
  normalize,
  replay,
  shapeOf,
  solve,
} from '../core/pento.js';
import { smallerPento } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { cellPixels, drawBoard, drawTray, gridSpot, kindPicture, pieceCard, setGhost, startFloat } from '../ui/pento-board.js';

const FORMAT = 'pento';
const MODES = ['three', 'four', 'fixed', 'check', 'big', 'made'];
/** 처음 화면과 판 고르기에 그리는 빈 판(가로 5칸 세로 3칸) */
const BLANK = { w: 5, h: 3, fixed: [] };
/** 직접 만들기의 처음 판(가로 5칸 세로 3칸, 조각을 고르지 않았다) */
const FIRST_DRAFT = { w: 5, h: 3, kinds: [], placed: {}, turns: {}, selected: null };
/** 끌기로 치는 움직임(픽셀) */
const DRAG_PX = 8;
/** 손가락으로 끌 때 조각을 손가락 위로 띄우는 만큼(칸 단위) */
const LIFT = 0.9;

const count = (value) => Number.isInteger(value) && value >= 0;
const turnOk = (item) => item && [0, 1, 2, 3].includes(item.turn) && typeof item.flip === 'boolean';

/** 대본의 그림 판(줄마다 한 글. '#'은 빈칸, 대문자는 놓은 조각, 소문자는 미리 놓아 둔 조각)을 판과 조각으로 */
export function figureOf(rows) {
  const w = rows[0].length;
  const groups = new Map();
  rows.forEach((row, y) =>
    [...row].forEach((mark, x) => {
      if (mark === '#') return;
      if (!groups.has(mark)) groups.set(mark, []);
      groups.get(mark).push(y * w + x);
    }),
  );
  const fixed = [];
  const placed = [];
  for (const [mark, cells] of groups) (mark === mark.toLowerCase() ? fixed : placed).push({ kind: mark.toLowerCase(), cells });
  return { w, h: rows.length, fixed, placed };
}

/**
 * 조각을 끌고 놓는 손. 판 화면과 직접 만들기가 함께 쓴다.
 * @param {object} spec
 *   grid()          판을 그린 자리
 *   board()         지금 판(가로, 세로, 미리 놓아 둔 조각)
 *   placed()        쟁반의 조각마다 놓인 칸들(쟁반에 있으면 null)
 *   shape(slot)     쟁반 조각의 지금 모양, kind(slot) 종류
 *   live()          지금 누를 수 있는가
 *   put, move, take, turn (slot, cells?) 한 일, refuse() 놓을 수 없는 자리, redraw()
 */
function createHand(spec) {
  let drag = null;

  function onMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_PX) return;
      drag.moved = true;
      drag.px = cellPixels(spec.grid());
      drag.float = startFloat({ shape: drag.shape, kind: drag.kind, grab: drag.grab, cellPx: drag.px });
      // 판에서 들어 올린 조각은 판에서 잠깐 지운다
      if (drag.from === 'board') spec.redraw();
    }
    event.preventDefault();
    const lift = drag.lift * drag.px;
    drag.float.move(event.clientX, event.clientY - lift);
    const board = spec.board();
    const spot = gridSpot(spec.grid(), event.clientX, event.clientY - lift);
    const cells = spot ? cellsAt(board, drag.shape, drag.grab, Math.floor(spot.x), Math.floor(spot.y)) : null;
    const placed = spec.placed();
    const others = drag.from === 'board' ? placed.map((item, slot) => (slot === drag.slot ? null : item)) : placed;
    // 붙잡은 칸이 판 위에 있는가(조각이 판 밖으로 삐져나와도 판 위에 내려놓은 것으로 본다)
    drag.over = Boolean(spot) && spot.x >= 0 && spot.y >= 0 && spot.x < board.w && spot.y < board.h;
    drag.cells = cells;
    drag.ok = Boolean(cells) && fits(board, others, cells);
    setGhost(spec.grid(), cells ? { cells, ok: drag.ok } : null);
  }

  function stopListening() {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
  }

  function onUp(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const done = drag;
    drag = null;
    stopListening();
    setGhost(spec.grid(), null);
    done.float?.drop();
    if (!spec.live()) return;
    if (!done.moved) {
      // 끌지 않고 눌렀다: 쟁반의 조각은 돌리고, 판의 조각은 쟁반으로 돌려보낸다
      if (done.from === 'tray') spec.turn(done.slot);
      else spec.take(done.slot);
      return;
    }
    if (done.ok) {
      if (done.from === 'tray') spec.put(done.slot, done.cells);
      else if (done.cells.join() === spec.placed()[done.slot].join()) spec.redraw();
      else spec.move(done.slot, done.cells);
      return;
    }
    // 판 밖에 내려놓으면 판의 조각은 쟁반으로 돌아오고 쟁반의 조각은 그대로다. 판 위의 놓을 수 없는 자리면 사실만 말한다
    if (done.cells || done.over) spec.refuse();
    else if (done.from === 'board') spec.take(done.slot);
    else spec.redraw();
  }

  function onCancel(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const done = drag;
    drag = null;
    stopListening();
    setGhost(spec.grid(), null);
    done.float?.drop();
    spec.redraw();
  }

  function begin(event, item) {
    drag = { ...item, id: event.pointerId, x: event.clientX, y: event.clientY, lift: event.pointerType === 'touch' ? LIFT : 0, moved: false, float: null, cells: null, ok: false, over: false };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  return {
    /** 끌고 있는 조각(판에서 들어 올렸으면 그 차례) */
    lifted: () => (drag && drag.moved && drag.from === 'board' ? drag.slot : null),
    busy: () => drag !== null,
    /** 쟁반의 조각을 누르기 시작했다 */
    pressTray(event, slot, grab) {
      if (!spec.live() || drag) return;
      begin(event, { from: 'tray', slot, shape: spec.shape(slot), kind: spec.kind(slot), grab });
    },
    /** 판에 놓인 조각을 누르기 시작했다. 누른 칸을 붙잡는다 */
    pressPlaced(event, slot) {
      if (!spec.live() || drag) return;
      const cells = spec.placed()[slot];
      const { w } = spec.board();
      const shape = normalize(cells.map((cell) => [cell % w, Math.floor(cell / w)]));
      const spot = gridSpot(spec.grid(), event.clientX, event.clientY);
      const x0 = Math.min(...cells.map((cell) => cell % w));
      const y0 = Math.min(...cells.map((cell) => Math.floor(cell / w)));
      let grab = 0;
      if (spot) {
        const at = shape.findIndex(([sx, sy]) => sx + x0 === Math.floor(spot.x) && sy + y0 === Math.floor(spot.y));
        if (at >= 0) grab = at;
      }
      begin(event, { from: 'board', slot, shape, kind: spec.kind(slot), grab });
    },
    /** 판의 빈칸을 눌렀다: 골라 둔 조각을 그 칸을 덮게 놓는다(붙잡는 칸을 차례로 맞춰 본다). 놓을 수 없으면 false */
    tapCell(slot, cell) {
      const board = spec.board();
      const shape = spec.shape(slot);
      const x = cell % board.w;
      const y = Math.floor(cell / board.w);
      for (let grab = 0; grab < shape.length; grab++) {
        const cells = cellsAt(board, shape, grab, x, y);
        if (fits(board, spec.placed(), cells)) {
          spec.put(slot, cells);
          return true;
        }
      }
      return false;
    },
    /** 하던 끌기를 멈춘다(판을 떠날 때) */
    drop() {
      if (!drag) return;
      drag.float?.drop();
      drag = null;
      stopListening();
    },
  };
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createPento(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 하면 지운다
  let draft = null; // 직접 만들기에서 만들던 판
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)
  let makeFlash = null; // 직접 만들기의 판 아래에 잠깐 적는 한 줄

  const stateOf = (round) => replay(round.board, round.trail);
  const hasImpossible = (round) => ['fixed', 'made'].includes(round.mode);
  const hasCheck = (round) => ['check', 'big', 'made'].includes(round.mode);
  const countWord = (n) => T.counts[String(n)];
  const pieceName = (kind) => T.pieces[kind];
  const turnOf = (round, slot) => round.turns[slot] ?? { turn: 0, flip: false };
  const slotShape = (round, slot) => shapeOf(round.board.pieces[slot], turnOf(round, slot).turn, turnOf(round, slot).flip);

  /** 골라 둔 조각: 쟁반에 있는 조각이면 그것, 아니면 쟁반의 맨 앞 조각(없으면 null) */
  function selectedOf(round, placed) {
    if (Number.isInteger(round.selected) && placed[round.selected] === null) return round.selected;
    const at = placed.findIndex((item) => item === null);
    return at >= 0 ? at : null;
  }

  /** 읽어 주는 이름 */
  const labelsFor = (board) => ({
    board: fill(T.labels.board, { n: board.w, k: board.h }),
    cell: (cell, face) => fill(T.labels.cell, { no: ordinal(Math.floor(cell / board.w) + 1), k: (cell % board.w) + 1, face: T.labels.faces[face] }),
  });

  /** 끝까지 안 되는 까닭을 말하는 한 줄(src/core/pento.js의 stuckReason이 고른 것) */
  function reasonLine(detail) {
    if (detail.reason === 'hole') return fill(T.reasons.hole, { n: detail.regions[0].length });
    if (detail.reason === 'nofit') return fill(T.reasons.nofit, { face: pieceName(detail.kinds[0]) });
    return T.reasons.tried;
  }

  /** 이 판의 규칙 글 */
  function ruleLine(round) {
    const face = countWord(round.board.pieces.length);
    if (round.mode === 'made') return fill(T.rules.made, { face });
    if (hasImpossible(round)) return fill(T.rules.maybe, { face });
    if (hasCheck(round)) return fill(T.rules.check, { face });
    return fill(T.rules[round.board.fixed.length > 0 ? 'fixed' : 'cover'], { face });
  }

  // ---- 판 ----
  const hand = createHand({
    grid: () => $('pento-grid'),
    board: () => frame.round.board,
    placed: () => stateOf(frame.round).placed,
    shape: (slot) => slotShape(frame.round, slot),
    kind: (slot) => frame.round.board.pieces[slot],
    live: () => Boolean(frame.round) && !frame.round.done,
    put,
    move,
    take,
    turn: turnSlot,
    refuse,
    redraw: () => frame.round && draw(),
  });

  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const state = stateOf(round);
    const lifted = hand.lifted();
    const placed = state.placed.map((cells, slot) => (cells && slot !== lifted ? { slot, kind: board.pieces[slot], cells } : null)).filter(Boolean);
    const selected = playing ? selectedOf(round, state.placed) : null;
    drawBoard($('pento-grid'), {
      w: board.w,
      h: board.h,
      fixed: board.fixed,
      placed,
      labels: labelsFor(board),
      onCell: playing ? tapCell : undefined,
      onPieceDown: playing ? (event, index) => hand.pressPlaced(event, placed[index].slot) : undefined,
      onPieceKey: playing ? (index) => take(placed[index].slot) : undefined,
    });
    drawTray($('pento-tray'), {
      slots: board.pieces.map((kind, slot) => ({ kind, shape: slotShape(round, slot), placed: state.placed[slot] !== null, selected: slot === selected })),
      labels: { slot: (slot) => fill(T.labels[state.placed[slot] ? 'slot-placed' : 'slot'], { face: pieceName(board.pieces[slot]) }) },
      onDown: playing ? (event, slot, grab) => hand.pressTray(event, slot, grab) : undefined,
      onKey: playing ? turnSlot : undefined,
    });
    // 판 아래: 할 일이나 방금 있었던 일 한 줄, 놓은 조각의 수
    const left = state.placed.filter((item) => item === null).length;
    $('pento-status').textContent = flash ?? statusOf(round, state, left);
    $('pento-placed').textContent = String(state.placed.length - left);
    $('pento-total').textContent = String(state.placed.length);
    $('undo').disabled = !playing || round.trail.length === 0;
    $('reset').disabled = !playing || round.trail.length === 0;
    // 오른쪽 칸
    $('pento-flip').disabled = !playing || selected === null;
    $('pento-maybe').hidden = !hasImpossible(round);
    $('pento-impossible').disabled = !playing;
    // 도구: 끝난 판에서는 누를 수 없다
    $('pento-check').hidden = !hasCheck(round);
    $('pento-check').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, state, left) {
    if (isCovered(round.board, state.placed)) return T.status.done;
    if (round.done) return '';
    if (left === state.placed.length) return T.status.start;
    return fill(T.status.left, { n: left });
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
    flash = fill(T.status.taken, { face: pieceName(round.board.pieces[slot]) });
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

  /** 판의 칸을 눌렀다: 빈칸이면 골라 둔 조각을 그 칸을 덮게 놓는다. 미리 놓아 둔 조각의 칸이면 그 사실만 적는다 */
  function tapCell(cell) {
    const { round } = frame;
    if (!round || round.done || hand.busy()) return;
    if (round.board.fixed.some((item) => item.cells.includes(cell))) {
      flash = T.status.fixed;
      draw();
      return;
    }
    const slot = selectedOf(round, stateOf(round).placed);
    if (slot === null) return;
    if (!hand.tapCell(slot, cell)) refuse();
  }

  // ---- 무르기, 처음으로 ----
  function undo() {
    const { round } = frame;
    if (round.done || round.trail.length === 0) return;
    hand.drop();
    round.trail = round.trail.slice(0, -1);
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.trail.length === 0) return;
    hand.drop();
    round.trail = [];
    round.resetCount += 1;
    flash = null;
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

  // ---- 도구 "끝까지 될까?": 지금 놓인 대로 끝까지 덮을 수 있는지 한 가지 사실만 판 아래에 적는다 ----
  function askCheck() {
    const { round } = frame;
    if (!round || round.done || !hasCheck(round)) return;
    const { placed } = stateOf(round);
    const yes = canFinish(round.board, placed, leftKinds(round.board, placed));
    round.checkShown = true;
    round.checkCount += 1;
    flash = T.status[yes ? 'check-yes' : 'check-no'];
    frame.note('check-tool', { yes });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    const parts = [];
    if (round.answers.at(-1)?.answer === 'impossible') {
      parts.push(round.moveCount > 0 ? fill(T.right['impossible-tried'], { k: round.moveCount }) : T.right['impossible-untried']);
      parts.push(reasonLine(solution.detail));
      return parts;
    }
    const back = round.undoCount + round.resetCount;
    parts.push(fill(T.right[back === 0 ? 'done-clean' : 'done-back'], { face: countWord(round.board.pieces.length), k: back }));
    if (solution.complete) parts.push(solution.count === 1 ? T.right['ways-one'] : fill(T.right['ways-many'], { n: solution.count.toLocaleString('ko-KR') }));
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

  const plainBoard = (board) => ({ w: board.w, h: board.h, fixed: board.fixed });

  /** 풀이: 되는 판은 한 가지 덮는 법, 안 되는 판은 까닭과 그 그림(막힌 빈칸에 점선 테두리) */
  function solutionPages(round, solution) {
    const { board } = round;
    const face = countWord(board.pieces.length);
    if (solution.possible) return [{ say: fill(T.solution.possible, { face }), nodes: [rowOf([pieceCard({ ...plainBoard(board), placed: solution.cover }, T.solution.note, { big: true })])] }];
    const say = `${fill(T.solution.impossible, { face })} ${reasonLine(solution.detail)}`;
    const rings = solution.detail.reason === 'hole' ? solution.detail.regions[0] : [];
    return [{ say, nodes: [rowOf([pieceCard({ ...plainBoard(board), rings }, T.solution[rings.length > 0 ? 'hole' : 'board'], { big: true })])] }];
  }

  /** "왜 그럴까?": 막힌 판 → 막힌 빈칸의 칸 수 → 구석부터 → 십자 조각 → 큰 판의 수와 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map((item) => pieceCard({ ...figureOf(item.rows), rings: item.rings ?? [] }, item.note, { big: slide.figures.length === 1, mid: slide.figures.length === 2 })))];
      },
    }));
  }

  // ---- 직접 만들기: 판의 가로와 세로, 쓸 조각을 고르고, 고른 조각을 판에 미리 놓아 둘 수 있다 ----
  /** 적어 둔 만들던 판이 쓸 수 있는 값인가 */
  function draftOk(saved) {
    if (!saved || !Number.isInteger(saved.w) || !Number.isInteger(saved.h) || saved.w < 1 || saved.h < 1 || saved.w > MAX_W || saved.h > MAX_H) return false;
    if (!Array.isArray(saved.kinds) || !saved.kinds.every((kind) => KINDS.includes(kind)) || new Set(saved.kinds).size !== saved.kinds.length) return false;
    if (!saved.placed || typeof saved.placed !== 'object' || !saved.turns || typeof saved.turns !== 'object') return false;
    const busy = new Set();
    for (const [kind, cells] of Object.entries(saved.placed)) {
      if (!saved.kinds.includes(kind) || !fits({ w: saved.w, h: saved.h, fixed: [] }, [], cells) || !isShape(kind, saved.w, cells)) return false;
      if (cells.some((cell) => busy.has(cell))) return false;
      cells.forEach((cell) => busy.add(cell));
    }
    if (!Object.entries(saved.turns).every(([kind, item]) => KINDS.includes(kind) && turnOk(item))) return false;
    return saved.selected === null || saved.kinds.includes(saved.selected);
  }

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? saved : structuredClone(FIRST_DRAFT);
  }

  /** 만들던 판의 쟁반: 고른 조각 가운데 판에 놓지 않은 것과 놓은 것 모두(고른 차례) */
  const draftKinds = () => KINDS.filter((kind) => draft.kinds.includes(kind));
  const draftPlaced = () => draftKinds().map((kind) => draft.placed[kind] ?? null);
  const draftTurn = (kind) => draft.turns[kind] ?? { turn: 0, flip: false };
  const draftShape = (kind) => shapeOf(kind, draftTurn(kind).turn, draftTurn(kind).flip);
  const draftBoard = () => ({ w: draft.w, h: draft.h, pieces: [], fixed: [] });

  /** 만들던 판에서 골라 둔 조각(쟁반에 있는 것) */
  function draftSelected() {
    const kinds = draftKinds();
    if (draft.selected && kinds.includes(draft.selected) && !draft.placed[draft.selected]) return draft.selected;
    return kinds.find((kind) => !draft.placed[kind]) ?? null;
  }

  const makeHand = createHand({
    grid: () => $('pento-make-grid'),
    board: draftBoard,
    placed: draftPlaced,
    shape: (slot) => draftShape(draftKinds()[slot]),
    kind: (slot) => draftKinds()[slot],
    live: () => draft !== null && !$(`make-${FORMAT}`).hidden,
    put: (slot, cells) => changeDraft({ placed: { ...draft.placed, [draftKinds()[slot]]: cells.slice().sort((a, b) => a - b) }, selected: null }),
    move: (slot, cells) => changeDraft({ placed: { ...draft.placed, [draftKinds()[slot]]: cells.slice().sort((a, b) => a - b) } }),
    take: (slot) => takeDraft(slot),
    turn: (slot) => turnDraft(slot),
    refuse: () => {
      makeFlash = T.status.cannot;
      drawMake();
    },
    redraw: () => draft && drawMake(),
  });

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    makeFlash = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  /** 판 아래의 한 줄: 칸 수와 들어가는 조각 수, 고른 조각 수 */
  function makeCountLine() {
    const n = draft.w * draft.h;
    if (n % 5 !== 0) return fill(T.make['count-odd'], { n });
    return fill(T.make.count, { n, k: n / 5, f: draft.kinds.length });
  }

  function drawMake() {
    const kinds = draftKinds();
    const placed = draftPlaced();
    const lifted = makeHand.lifted();
    const selected = draftSelected();
    $('pento-make-w').textContent = String(draft.w);
    $('pento-make-h').textContent = String(draft.h);
    $('pento-make-w-fewer').disabled = draft.w <= 1;
    $('pento-make-w-more').disabled = draft.w >= MAX_W;
    $('pento-make-h-fewer').disabled = draft.h <= 1;
    $('pento-make-h-more').disabled = draft.h >= MAX_H;
    $('pento-make-clear').disabled = kinds.length === 0;
    $('pento-make-flip').disabled = selected === null;
    $('pento-make-kinds').replaceChildren(
      ...KINDS.map((kind) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn pt-kind-item';
        button.setAttribute('aria-label', fill(T.labels.kind, { face: pieceName(kind) }));
        button.setAttribute('aria-pressed', String(draft.kinds.includes(kind)));
        button.append(kindPicture(kind, shapeOf(kind)));
        button.addEventListener('click', () => toggleKind(kind));
        return button;
      }),
    );
    const items = placed.map((cells, slot) => (cells && slot !== lifted ? { slot, kind: kinds[slot], cells } : null)).filter(Boolean);
    drawBoard($('pento-make-grid'), {
      w: draft.w,
      h: draft.h,
      fixed: [],
      placed: items.map((item) => ({ ...item, look: 'fixed' })),
      labels: labelsFor(draft),
      onCell: tapDraft,
      onPieceDown: (event, index) => makeHand.pressPlaced(event, items[index].slot),
      onPieceKey: (index) => takeDraft(items[index].slot),
    });
    drawTray($('pento-make-tray'), {
      slots: kinds.map((kind, slot) => ({ kind, shape: draftShape(kind), placed: placed[slot] !== null, selected: kind === selected })),
      labels: { slot: (slot) => fill(T.labels[placed[slot] ? 'make-slot-placed' : 'slot'], { face: pieceName(kinds[slot]) }) },
      onDown: (event, slot, grab) => makeHand.pressTray(event, slot, grab),
      onKey: (slot) => turnDraft(slot),
    });
    $('pento-make-count').textContent = makeFlash ?? makeCountLine();
    $('pento-make-result').textContent = made ? made.line : '';
    $('pento-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('pento-make-play').disabled = madeBoard() === null;
  }

  /** 만들던 판을 바꾼다. 선생님이 따진 것과 잠깐 적은 한 줄은 지운다(따진 뒤에 고쳤으면 앞의 판에 한 말을 덮는다) */
  function changeDraft(change) {
    const said = made !== null;
    draft = { ...draft, ...change };
    made = null;
    makeFlash = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 판에 놓은 조각을 쟁반으로 돌려보낸다 */
  const takeDraft = (slot) => {
    const kind = draftKinds()[slot];
    const placed = { ...draft.placed };
    delete placed[kind];
    changeDraft({ placed, selected: kind });
  };

  /** 쟁반의 조각을 돌린다(시계 방향 90도). 그 조각이 골라진다 */
  const turnDraft = (slot) => {
    const kind = draftKinds()[slot];
    if (draft.placed[kind]) return;
    const now = draftTurn(kind);
    changeDraft({ turns: { ...draft.turns, [kind]: { turn: (now.turn + 1) % 4, flip: now.flip } }, selected: kind });
  };

  function flipDraft() {
    const kind = draftSelected();
    if (!kind) return;
    const now = draftTurn(kind);
    changeDraft({ turns: { ...draft.turns, [kind]: { turn: (4 - now.turn) % 4, flip: !now.flip } }, selected: kind });
  }

  function tapDraft(cell) {
    if (makeHand.busy()) return;
    const kind = draftSelected();
    if (!kind) return;
    if (!makeHand.tapCell(draftKinds().indexOf(kind), cell)) {
      makeFlash = T.status.cannot;
      drawMake();
    }
  }

  /** 조각을 고르거나 뺀다. 뺀 조각이 판에 놓여 있었으면 판에서도 뺀다 */
  function toggleKind(kind) {
    if (draft.kinds.includes(kind)) {
      const placed = { ...draft.placed };
      delete placed[kind];
      changeDraft({ kinds: draft.kinds.filter((item) => item !== kind), placed, selected: draft.selected === kind ? null : draft.selected });
    } else changeDraft({ kinds: [...draft.kinds, kind], selected: kind });
  }

  /** 판의 크기를 바꾼다. 판 밖으로 나가는 놓은 조각은 쟁반으로 돌아온다 */
  function resize(w, h) {
    if (w < 1 || h < 1 || w > MAX_W || h > MAX_H) return;
    const placed = {};
    for (const [kind, cells] of Object.entries(draft.placed)) {
      const points = cells.map((cell) => [cell % draft.w, Math.floor(cell / draft.w)]);
      if (points.every(([x, y]) => x < w && y < h)) placed[kind] = points.map(([x, y]) => y * w + x).sort((a, b) => a - b);
    }
    changeDraft({ w, h, placed });
  }

  /** 만든 판(풀어 볼 판): 미리 놓아 둔 조각과 쟁반의 조각. 규격에 맞지 않으면 null */
  function boardOfDraft() {
    const kinds = draftKinds();
    const board = {
      w: draft.w,
      h: draft.h,
      pieces: kinds.filter((kind) => !draft.placed[kind]),
      fixed: kinds.filter((kind) => draft.placed[kind]).map((kind) => ({ kind, cells: draft.placed[kind].slice() })).sort((a, b) => a.cells[0] - b.cells[0]),
    };
    return checkBoard(board) === null ? board : null;
  }

  /** 아이가 만든 판을 풀이 프로그램으로 풀어서 알려 준다. 되면 덮는 방법의 수와 한 가지를, 안 되면 까닭을 말한다 */
  function solveDraft() {
    const n = draft.w * draft.h;
    const say = (line) => {
      made = { line, node: null };
      drawMake();
      frame.talkers.make.say(line);
    };
    if (n % 5 !== 0) return say(fill(T.make.size, { n }));
    if (draft.kinds.length !== n / 5) return say(fill(T.make.pieces, { n, k: n / 5, f: draft.kinds.length }));
    const board = boardOfDraft();
    if (!board) return say(T.make['all-placed']);
    const result = solve(board, { budget: COUNT_BUDGET });
    if (result.possible) {
      const line = !result.complete ? fill(T.make['possible-more'], { n: result.count.toLocaleString('ko-KR') }) : result.count === 1 ? T.make['possible-one'] : fill(T.make.possible, { n: result.count.toLocaleString('ko-KR') });
      made = { line, node: pieceCard({ ...plainBoard(board), placed: result.cover }, T.make.picture) };
    } else {
      const parts = [T.make.impossible, reasonLine(result.detail)];
      if (result.reason === 'tried') parts.push(T.make['no-visible']);
      const rings = result.reason === 'hole' ? result.detail.regions[0] : [];
      made = { line: parts.join(' '), node: pieceCard({ ...plainBoard(board), rings }, T.make['picture-no']) };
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
      solution: { possible: result.possible, reason: result.reason, count: result.count, complete: result.complete, cover: result.cover },
    });
    log.flush();
    frame.talkers.make.say(made.line);
    return undefined;
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 칸 수와 조각 수가 맞지 않으면 null */
  function madeBoard() {
    if (!draft) return null;
    return boardOfDraft();
  }

  function playDraft() {
    const board = madeBoard();
    if (!board) {
      frame.talkers.make.say(T.make['keep-not-yet']);
      return;
    }
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('pento-impossible').addEventListener('click', sayImpossible);
  $('pento-flip').addEventListener('click', flipSelected);
  $('pento-check').addEventListener('click', askCheck);
  $('pento-make-w-fewer').addEventListener('click', () => resize(draft.w - 1, draft.h));
  $('pento-make-w-more').addEventListener('click', () => resize(draft.w + 1, draft.h));
  $('pento-make-h-fewer').addEventListener('click', () => resize(draft.w, draft.h - 1));
  $('pento-make-h-more').addEventListener('click', () => resize(draft.w, draft.h + 1));
  $('pento-make-flip').addEventListener('click', flipDraft);
  $('pento-make-clear').addEventListener('click', () => changeDraft({ kinds: [], placed: {}, selected: null }));
  $('pento-make-solve').addEventListener('click', solveDraft);
  $('pento-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin0({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 가로와 세로의 칸 수, 쟁반의 조각, 미리 놓아 둔 조각
      trail: [], // 처음 모습(쟁반의 조각을 하나도 놓지 않았다)에서 지금까지 한 일(놓기, 옮기기, 빼기)
      turns: board.pieces.map(() => ({ turn: 0, flip: false })), // 쟁반의 조각마다 돌리고 뒤집은 모양(무르기로 되돌리지 않는다)
      selected: null, // 골라 둔 쟁반의 조각(차례)
      moveCount: 0, // 조각을 판에 놓거나 옮긴 수
      takeCount: 0, // 놓인 조각을 쟁반으로 돌려보낸 수
      turnCount: 0, // 조각을 돌린 수
      flipCount: 0, // 조각을 뒤집은 수
      refuseCount: 0, // 놓을 수 없는 자리에 내려놓은 수(틀린 답이 아니다)
      undoCount: 0,
      resetCount: 0,
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요")
      checkShown: false, // "끝까지 될까?"를 한 번이라도 눌렀는가
      checkCount: 0, // 누른 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  };

  return {
    id: FORMAT,
    T,
    padId: 'pento-pad',
    makeId: 'make-pento',
    // 판 아래에 쟁반이 있어 위아래로 길다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-pento-sample', blank: 'home-pento-blank', ask: 'home-pento-ask', play: 'home-pento-play', pick: 'home-pento-pick', make: 'home-pento-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin: begin0,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!replay(saved.board, saved.trail).ok) return false;
      if (!Array.isArray(saved.turns) || saved.turns.length !== saved.board.pieces.length || !saved.turns.every(turnOk)) return false;
      if (!(saved.selected === null || (Number.isInteger(saved.selected) && saved.selected >= 0 && saved.selected < saved.board.pieces.length))) return false;
      if (![saved.moveCount, saved.takeCount, saved.turnCount, saved.flipCount, saved.refuseCount, saved.undoCount, saved.resetCount, saved.impossibleCount, saved.wrongCount, saved.checkCount].every(count)) return false;
      return typeof saved.checkShown === 'boolean';
    },
    /** 판 화면에서 이 형식의 것(판과 쟁반, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('pento-board').hidden = !on;
      $('pento-count').hidden = !on;
      if (!on) {
        $('pento-check').hidden = true;
        hand.drop();
      }
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      flash = null;
      hand.drop();
    },
    draw,
    ended() {
      flash = null;
      hand.drop();
    },
    ruleLine,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.moveCount > 0 || round.turnCount > 0 || round.flipCount > 0 || round.checkCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const state = stateOf(round);
      return { placed: state.placed.map((cells) => (cells ? cells.slice() : null)) };
    },
    /** 이 판보다 작은 판: 쟁반의 조각이 하나둘 적은 판(남은 조각을 미리 놓아 둔다), 안 되는 판에서는 같은 까닭으로 안 되는 작은 판도 */
    smaller: (round, turn) => smallerPento({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const state = stateOf(round);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, reason: solution.reason, count: solution.count, complete: solution.complete, cover: solution.cover },
        // 질문 힌트와 "끝까지 될까?"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.checkShown ? 1 : 0),
        checkShown: round.checkShown,
        checkCount: round.checkCount,
        // 판을 떠날 때의 한 일과 모습
        trail: round.trail,
        placed: state.placed,
        covered: isCovered(round.board, state.placed),
        moveCount: round.moveCount,
        takeCount: round.takeCount,
        turnCount: round.turnCount,
        flipCount: round.flipCount,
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
      drawBoard(root, { w: board.w, h: board.h, fixed: board.fixed, small: true });
    },
    drawBlank(root) {
      drawBoard(root, { ...BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 미리 놓아 둔 조각과 지금 놓인 조각들 */
    drawResume(root, saved) {
      const state = replay(saved.board, saved.trail);
      const placed = state.ok ? state.placed.map((cells, slot) => (cells ? { kind: saved.board.pieces[slot], cells } : null)).filter(Boolean) : [];
      drawBoard(root, { w: saved.board.w, h: saved.board.h, fixed: saved.board.fixed, placed, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBoard(root, { ...BLANK, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawBoard(root, { w: board.w, h: board.h, fixed: board.fixed, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
