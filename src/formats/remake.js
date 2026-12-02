// 같은 모양 다시 만들기: 판 화면에서 이 형식이 맡는 부분(판, 쟁반, 조각 놓기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/remake.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판은 처음 두 조각을 붙여 만든 10칸 모양이다. 오른쪽 칸에 처음 두 조각의 그림이 있다. 판 아래의 쟁반에는 처음 두 조각이 아닌 조각들이 있다.
// 조각을 끌고 돌리고 뒤집는 방법은 다섯 칸 조각으로 직사각형, 네 칸 다섯 가지를 한 번씩과 같다:
//   쟁반의 조각을 끌어 판에 놓는다(손가락 위로 조금 띄워 보이고, 칸에 달라붙는다). 쟁반의 조각을 누르면 시계 방향으로 90도 돌고 그 조각이 골라진다.
//   "뒤집기"는 골라 둔 조각을 좌우로 뒤집는다. 판의 빈칸을 누르면 골라 둔 조각을 그 칸을 덮게 놓는다. 놓인 조각을 누르면 쟁반으로 돌아오고, 끌면 옮긴다.
// 모양을 다 덮으면(조각 둘) 끝난다. 다 덮었는지만 본다.
//   될까요 판: 안 되는 판은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말한다.
//   모두 찾기 판: 다 덮을 때마다 그 짝을 오른쪽 칸에 적고 조각을 쟁반으로 돌려보낸다. 쟁반의 짝을 모두 찾으면 끝난다. 하나를 찾은 뒤에는 "여기까지 할래요"로 끝낼 수 있다.
// 왼쪽 칸의 "덮을 수 있는 칸 보기"는 골라 둔 조각이 어딘가에 놓여 덮을 수 있는 빈칸에 점을 찍는다. 무엇을 알려 주는지는 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/remake.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, solveOnce } from '../core/remake-ladder.js';
import {
  cellsAt,
  checkBoard,
  copyBoard,
  coveredKinds,
  fits,
  isCovered,
  madeBoardOf,
  pairKey,
  reachOf,
  replay,
  shapePairs,
  usedOf,
} from '../core/remake.js';
import { normalize, shapeOf } from '../core/pento.js';
import { smallerRemake } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { cellPixels, drawBoard, drawPaint, drawTray, gridSpot, pieceCard, setGhost, startFloat } from '../ui/remake-board.js';

const FORMAT = 'remake';
const MODES = ['given', 'partner', 'choose', 'maybe', 'all', 'made'];
/** 직접 만들기의 칠하는 판의 크기와 칠할 칸 수 */
const MAKE_W = 8;
const MAKE_H = 6;
const MAKE_CELLS = 10;
/** 직접 만들기에서 그리는 짝의 수의 위 끝 */
const MAKE_CARDS = 6;
/** 처음 화면과 만들기 목록에 그리는 빈 모양(1단계 첫 판의 모양) */
const BLANK_ROWS = ['#####', '...##', '..###'];
/** 끌기로 치는 움직임(픽셀) */
const DRAG_PX = 8;
/** 손가락으로 끌 때 조각을 손가락 위로 띄우는 만큼(칸 단위) */
const LIFT = 0.9;

const count = (value) => Number.isInteger(value) && value >= 0;

/** 대본의 그림 판(줄마다 한 글. '.'은 판 밖, '#'은 빈칸, 영어 글자는 놓인 조각)을 판과 놓인 조각으로 */
export function figureOf(rows, origin = false) {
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
  const placed = [...groups.entries()].map(([kind, list]) => ({ kind, cells: list, origin }));
  return { w, h: rows.length, cells, placed };
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createRemake(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 하면 지운다
  let drag = null; // 끌고 있는 조각
  let draft = null; // 직접 만들기에서 칠하던 칸들(가로 8칸 세로 6칸 판의 칸 번호)
  let made = null; // 직접 만들기에서 선생님이 따진 것(칸을 고치면 지운다)

  const stateOf = (round) => replay(round.board, round.trail);
  const turnOf = (round, slot) => round.turns[slot] ?? { turn: 0, flip: false };
  const slotShape = (round, slot) => shapeOf(round.board.pieces[slot], turnOf(round, slot).turn, turnOf(round, slot).flip);
  /** 짝의 이름("막대와 컵으로") */
  const pairBy = (kinds) => `${T.and[kinds[0]]} ${T.by[kinds[1]]}`;
  /** 처음 두 조각의 이름("막대와 깃발로") */
  const originBy = (board) => pairBy(board.origin.map((item) => item.kind));
  const foundOf = (round) => round.found;

  /** 골라 둔 조각: 쟁반에 있는 조각이면 그것, 아니면 쟁반의 맨 앞 조각(없으면 null) */
  function selectedOf(round, placed) {
    if (Number.isInteger(round.selected) && placed[round.selected] === null) return round.selected;
    const at = placed.findIndex((item) => item === null);
    return at >= 0 ? at : null;
  }

  /** 이 판의 규칙 글의 종류 */
  function ruleKey(board) {
    if (board.goal !== 'cover') return board.goal;
    if (board.must !== null) return 'must';
    return board.pieces.length === 2 ? 'given' : 'choose';
  }
  const ruleLine = (round) => fill(T.rules[ruleKey(round.board)], { face: originBy(round.board) });

  /** 읽어 주는 이름 */
  const labelsFor = (board, reach) => ({
    board: fill(T.labels.board, { n: board.w, k: board.h }),
    cell: (cell, covered) => fill(T.labels.cell, { no: ordinal(Math.floor(cell / board.w) + 1), k: (cell % board.w) + 1, face: T.labels.faces[covered ? 'piece' : reach.has(cell) ? 'reach' : 'empty'] }),
  });

  /** 안 되는 까닭을 말하는 한 줄(src/core/remake.js의 reasonFor가 고른 것) */
  function reasonLine(why) {
    if (why.reason === 'nofit') return fill(T.reasons.nofit, { face: T.topic[why.kinds[0]] });
    return T.reasons.dead;
  }

  /** 처음 두 조각의 그림 */
  const originCard = (board, options = {}) =>
    pieceCard({ w: board.w, h: board.h, cells: board.cells, placed: board.origin.map((item) => ({ ...item, origin: true })) }, fill(T.pad.origin, { face: originBy(board) }), options);

  /** 덮는 법 하나의 그림 */
  const coverCard = (board, cover, options = {}) =>
    pieceCard({ w: board.w, h: board.h, cells: board.cells, placed: cover }, fill(T.solution.note, { face: pairBy(cover.map((item) => item.kind)) }), options);

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const state = stateOf(round);
    const lifted = drag && drag.moved && drag.from === 'board' ? drag.slot : null;
    const placed = state.placed.map((cells, slot) => (cells && slot !== lifted ? { slot, kind: board.pieces[slot], cells } : null)).filter(Boolean);
    const selected = playing ? selectedOf(round, state.placed) : null;
    const others = drag && drag.from === 'board' ? state.placed.map((item, slot) => (slot === drag.slot ? null : item)) : state.placed;
    const reach = new Set(playing && round.toolOn && selected !== null ? reachOf(board, usedOf(others), board.pieces[selected]) : []);
    drawBoard($('remake-grid'), {
      w: board.w,
      h: board.h,
      cells: board.cells,
      placed,
      reach: [...reach],
      labels: labelsFor(board, reach),
      onCell: playing ? tapCell : undefined,
      onPieceDown: playing ? (event, index) => pressPlaced(event, placed[index].slot) : undefined,
      onPieceKey: playing ? (index) => take(placed[index].slot) : undefined,
    });
    drawTray($('remake-tray'), {
      slots: board.pieces.map((kind, slot) => ({ kind, shape: slotShape(round, slot), placed: state.placed[slot] !== null, selected: slot === selected, must: kind === board.must })),
      labels: {
        slot: (slot) => {
          const kind = board.pieces[slot];
          const key = state.placed[slot] ? 'slot-placed' : kind === board.must ? 'slot-must' : 'slot';
          return fill(T.labels[key], { face: T.pieces[kind] });
        },
      },
      onDown: playing ? pressTray : undefined,
      onKey: playing ? turnSlot : undefined,
    });
    // 판 아래: 할 일이나 방금 있었던 일 한 줄, 놓은 조각의 수와 빈칸의 수
    const used = usedOf(state.placed);
    const nowhere = playing && round.toolOn && selected !== null && reach.size === 0 && used.size < board.cells.length;
    $('remake-status').textContent = flash ?? (nowhere ? T.status.nowhere : statusOf(round, state));
    $('remake-placed').textContent = String(placed.length);
    $('remake-empty').textContent = String(board.cells.length - used.size);
    $('undo').disabled = !playing || round.trail.length === 0;
    $('reset').disabled = !playing || round.trail.length === 0;
    // 오른쪽 칸
    $('remake-origin').replaceChildren(originCard(board));
    $('remake-must-note').hidden = board.must === null;
    $('remake-flip').disabled = !playing || selected === null;
    $('remake-maybe').hidden = board.goal !== 'maybe';
    $('remake-impossible').disabled = !playing;
    drawFound(round, playing);
    $('remake-tool-note').hidden = !(playing && round.toolOn);
    // 도구: 끝난 판에서는 누를 수 없다
    $('remake-tool').textContent = T.tool[round.toolOn ? 'on' : 'off'];
    $('remake-tool').setAttribute('aria-pressed', String(round.toolOn));
    $('remake-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, state) {
    const used = usedOf(state.placed);
    if (isCovered(round.board, state.placed)) return T.status.done;
    if (round.done) return '';
    if (used.size === 0) return T.status.start;
    return fill(T.status.left, { n: round.board.cells.length - used.size });
  }

  /** 모두 찾기: 찾은 짝의 수와 그림, "여기까지 할래요" */
  function drawFound(round, playing) {
    const on = round.board.goal === 'all';
    $('remake-found-box').hidden = !on;
    if (!on) return;
    const list = foundOf(round);
    $('remake-found').textContent = String(list.length);
    $('remake-found-list').replaceChildren(...list.map((item) => coverCard(round.board, item.cover, { mini: true })));
    $('remake-stop').hidden = !(playing && list.length > 0);
  }

  // ---- 조각 놓기 ----
  /** 한 일을 적고 다시 그린다. 다 덮었으면 끝내거나(모두 찾기는) 짝을 적는다 */
  function act(step, type, data) {
    const { round } = frame;
    round.trail = [...round.trail, step];
    flash = null;
    frame.note(type, data);
    const state = stateOf(round);
    const kinds = coveredKinds(round.board, state.placed);
    if (kinds) {
      covered(round, state, kinds);
      return;
    }
    draw();
    frame.persist();
  }

  /** 모양을 다 덮었다 */
  function covered(round, state, kinds) {
    const answer = `pair:${pairKey(kinds[0], kinds[1])}`;
    if (round.board.goal !== 'all') {
      round.answers.push({ t: frame.stamp(), answer, correct: true, guess: null });
      frame.note('answer', { answer, correct: true });
      frame.finish('solved');
      return;
    }
    // 모두 찾기: 짝을 적고 조각을 쟁반으로 돌려보낸다
    const again = foundOf(round).some((item) => pairKey(...item.kinds) === pairKey(kinds[0], kinds[1]));
    round.answers.push({ t: frame.stamp(), answer, correct: true, guess: again ? 'again' : null });
    frame.note('answer', { answer, correct: true, again });
    if (!again) {
      const cover = state.placed.map((cells, slot) => (cells ? { kind: round.board.pieces[slot], cells } : null)).filter(Boolean);
      round.found = [...round.found, { kinds, cover }];
    }
    round.trail = [];
    round.selected = null;
    if (foundOf(round).length === frame.solution.pairs.length) {
      flash = null;
      frame.finish('solved');
      return;
    }
    flash = T.status[again ? 'again' : 'found'];
    draw();
    frame.persist();
    frame.say(again ? fill(T.play.again, { face: pairBy(kinds) }) : fill(T.play.found, { face: pairBy(kinds), n: foundOf(round).length }));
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
    flash = T.status.taken;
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
    const shape = slotShape(round, slot);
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
    begin(event, { from: 'tray', slot, shape: slotShape(round, slot), kind: round.board.pieces[slot], grab });
  }

  function pressPlaced(event, slot) {
    const { round } = frame;
    if (!round || round.done || drag) return;
    const cells = stateOf(round).placed[slot];
    const { w } = round.board;
    const shape = normalize(cells.map((cell) => [cell % w, Math.floor(cell / w)]));
    // 누른 칸을 붙잡는다
    const spot = gridSpot($('remake-grid'), event.clientX, event.clientY);
    const x0 = Math.min(...cells.map((cell) => cell % w));
    const y0 = Math.min(...cells.map((cell) => Math.floor(cell / w)));
    let grab = 0;
    if (spot) {
      const at = shape.findIndex(([sx, sy]) => sx + x0 === Math.floor(spot.x) && sy + y0 === Math.floor(spot.y));
      if (at >= 0) grab = at;
    }
    begin(event, { from: 'board', slot, shape, kind: round.board.pieces[slot], grab });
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
      drag.px = cellPixels($('remake-grid'));
      drag.float = startFloat({ shape: drag.shape, kind: drag.kind, grab: drag.grab, cellPx: drag.px });
      flash = null;
      // 판에서 들어 올린 조각은 판에서 잠깐 지운다
      if (drag.from === 'board') draw();
    }
    event.preventDefault();
    const lift = drag.lift * drag.px;
    drag.float.move(event.clientX, event.clientY - lift);
    const { round } = frame;
    const spot = gridSpot($('remake-grid'), event.clientX, event.clientY - lift);
    const cells = spot ? cellsAt(round.board, drag.shape, drag.grab, Math.floor(spot.x), Math.floor(spot.y)) : null;
    const state = stateOf(round);
    const others = drag.from === 'board' ? state.placed.map((item, slot) => (slot === drag.slot ? null : item)) : state.placed;
    // 붙잡은 칸이 판 위에 있는가(조각이 모양 밖으로 삐져나와도 판 위에 내려놓은 것으로 본다)
    drag.over = Boolean(spot) && spot.x >= 0 && spot.y >= 0 && spot.x < round.board.w && spot.y < round.board.h;
    drag.cells = cells && cells.some((cell) => round.board.cells.includes(cell)) ? cells : null;
    drag.ok = Boolean(drag.cells) && fits(round.board, others, drag.cells);
    setGhost($('remake-grid'), drag.cells ? { cells: drag.cells, ok: drag.ok } : null);
  }

  function onUp(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const done = drag;
    drag = null;
    stopListening();
    setGhost($('remake-grid'), null);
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
    setGhost($('remake-grid'), null);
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

  // ---- 무르기, 처음으로 ----
  function undo() {
    const { round } = frame;
    if (round.done || round.trail.length === 0) return;
    dropDrag();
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
    dropDrag();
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
    if (!round || round.done || round.board.goal !== 'maybe') return;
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
    frame.say(round.moveCount === 0 ? T.play['possible-press-untried'] : T.play['possible-press']);
  }

  /** 모두 찾기의 "여기까지 할래요" */
  function stop() {
    const { round } = frame;
    if (!round || round.done || round.board.goal !== 'all' || foundOf(round).length === 0) return;
    dropDrag();
    round.stopped = true;
    frame.note('stop-here', { found: foundOf(round).length });
    flash = null;
    frame.finish('solved');
  }

  // ---- 도구 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('reach-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function othersLine(solution) {
    return solution.others === 1 ? T.right['others-one'] : fill(T.right['others-many'], { n: solution.others });
  }

  function rightLine(round, solution) {
    const { board } = round;
    if (round.answers.at(-1)?.answer === 'impossible') {
      return [round.moveCount > 0 ? fill(T.right['impossible-tried'], { k: round.moveCount }) : T.right['impossible-untried'], reasonLine(solution.why)];
    }
    if (board.goal === 'all') {
      if (round.stopped) return [fill(T.right.stopped, { n: foundOf(round).length, total: solution.pairs.length })];
      return [fill(T.right.all, { n: solution.pairs.length })];
    }
    const kinds = coveredKinds(board, stateOf(round).placed) ?? solution.pairs[0].kinds;
    const back = round.undoCount + round.resetCount;
    const parts = [fill(T.right[back === 0 ? 'done-clean' : 'done-back'], { face: pairBy(kinds), k: back }), othersLine(solution)];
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

  /** 풀이: 덮이는 판은 처음 두 조각과 한 가지 덮는 법, 모두 찾기는 짝마다 한 가지, 안 되는 판은 까닭과 그 그림 */
  function solutionPages(round, solution) {
    const { board } = round;
    if (board.goal === 'all') {
      const size = solution.pairs.length <= 2 ? { mid: true } : {};
      return [{ say: fill(T.solution.all, { n: solution.pairs.length }), nodes: [rowOf(solution.pairs.map((pair) => coverCard(board, pair.cover, size)))] }];
    }
    if (solution.possible) {
      const { kinds, cover } = solution.pairs[0];
      return [{ say: `${fill(T.solution.cover, { face: pairBy(kinds) })} ${othersLine(solution)}`, nodes: [rowOf([originCard(board, { mid: true }), coverCard(board, cover, { mid: true })])] }];
    }
    const say = `${T.solution.impossible} ${reasonLine(solution.why)}`;
    const rings = solution.why.reason === 'dead' ? solution.why.cells : [];
    return [{ say, nodes: [rowOf([originCard(board, { mid: true }), pieceCard({ w: board.w, h: board.h, cells: board.cells, rings }, T.solution.board, { mid: true })])] }];
  }

  /** "왜 그럴까?": 금이 다른 자리에 있다 → 막힌 판 둘 → 모든 칸에 닿아도 안 되는 판 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map((item) => pieceCard({ ...figureOf(item.rows, item.origin === true), rings: item.rings ?? [] }, item.note, { mid: slide.figures.length <= 2 })))];
      },
    }));
  }

  // ---- 직접 만들기: 가로 8칸 세로 6칸 판에서 10칸을 칠한다 ----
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
    $('remake-make-count').textContent = fill(T.make.count, { n: draft.cells.length });
    $('remake-make-clear').disabled = draft.cells.length === 0;
    drawPaint($('remake-make-board'), { w: MAKE_W, h: MAKE_H, cells: draft.cells, labels: makeLabels(), onPaint: paintCell });
    $('remake-make-result').textContent = made ? made.line : '';
    $('remake-make-picture').replaceChildren(...(made?.nodes ?? []));
    $('remake-make-play').disabled = madeBoard() === null;
  }

  function changeDraft(cells) {
    // 선생님이 따져 준 뒤에 모양을 고치면, 앞의 모양에 한 말이 남지 않게 모양이 바뀌었다는 사실만 말한다
    const said = made !== null;
    draft = { cells: cells.slice().sort((a, b) => a - b) };
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 칸을 칠하거나 지운다. 10칸을 넘게 칠하지는 않는다 */
  function paintCell(cell, on) {
    if (on === draft.cells.includes(cell)) return;
    if (on && draft.cells.length >= MAKE_CELLS) {
      frame.talkers.make.say(T.make.full);
      return;
    }
    changeDraft(on ? [...draft.cells, cell] : draft.cells.filter((item) => item !== cell));
  }

  /** 칠한 모양을 풀이 프로그램으로 따져 서로 다른 두 조각으로 만드는 짝을 모두 알려 준다 */
  function solveDraft() {
    const shape = draft.cells.length === MAKE_CELLS ? shapePairs(MAKE_W, MAKE_H, draft.cells) : null;
    if (!shape) {
      const line = draft.cells.length === MAKE_CELLS ? T.make.apart : fill(T.make.short, { n: draft.cells.length });
      made = { line, nodes: [] };
      drawMake();
      frame.talkers.make.say(line);
      return;
    }
    const { pairs } = shape;
    let line;
    if (pairs.length === 0) line = T.make.none;
    else if (pairs.length === 1) line = fill(T.make.one, { face: pairBy(pairs[0].kinds) });
    else line = fill(T.make.many, { n: pairs.length });
    if (pairs.length > MAKE_CARDS) line = `${line} ${fill(T.make.more, { n: MAKE_CARDS })}`;
    const cards = pairs.slice(0, MAKE_CARDS).map((pair) => coverCard(shape, pair.cover, { mini: true }));
    made = { line, nodes: cards.length > 0 ? [rowOf(cards)] : [] };
    drawMake();
    const board = madeBoard();
    const now = new Date().toISOString();
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: now,
      endedAt: now,
      shape: { w: shape.w, h: shape.h, cells: shape.cells },
      pairs: pairs.map((pair) => pair.kinds),
      board,
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판): 짝 하나를 처음 두 조각으로 삼고 겹치지 않는 다른 짝을 모두 찾는 판. 없으면 null */
  function madeBoard() {
    if (!draft || draft.cells.length !== MAKE_CELLS) return null;
    return madeBoardOf(shapePairs(MAKE_W, MAKE_H, draft.cells));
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
  $('remake-impossible').addEventListener('click', sayImpossible);
  $('remake-flip').addEventListener('click', flipSelected);
  $('remake-stop').addEventListener('click', stop);
  $('remake-tool').addEventListener('click', toggleTool);
  $('remake-make-clear').addEventListener('click', () => changeDraft([]));
  $('remake-make-solve').addEventListener('click', solveDraft);
  $('remake-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin0({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 모양, 처음 두 조각, 쟁반의 조각, 꼭 쓸 조각, 물음
      trail: [], // 처음 모습(아무것도 놓지 않았다)에서 지금까지 한 일(놓기, 옮기기, 빼기). 모두 찾기에서 짝을 찾으면 비운다
      turns: board.pieces.map(() => ({ turn: 0, flip: false })), // 쟁반의 조각마다 돌리고 뒤집은 모양(무르기로 되돌리지 않는다)
      selected: null, // 골라 둔 쟁반의 조각(차례)
      found: [], // 모두 찾기: 찾은 짝들 { kinds, cover }(찾은 차례)
      moveCount: 0, // 조각을 판에 놓거나 옮긴 수
      takeCount: 0, // 놓인 조각을 쟁반으로 돌려보낸 수
      turnCount: 0, // 조각을 돌린 수
      flipCount: 0, // 조각을 뒤집은 수
      refuseCount: 0, // 놓을 수 없는 자리에 내려놓은 수(틀린 답이 아니다)
      undoCount: 0,
      resetCount: 0,
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요")
      toolOn: false, // 지금 "덮을 수 있는 칸 보기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
      stopped: false, // "여기까지 할래요"로 끝냈는가(모두 찾기)
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && saved.board.goal === 'all';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  };

  const turnsOk = (saved) =>
    Array.isArray(saved.turns) && saved.turns.length === saved.board.pieces.length && saved.turns.every((item) => item && [0, 1, 2, 3].includes(item.turn) && typeof item.flip === 'boolean');

  /** 찾은 짝들이 쟁반의 서로 다른 짝이고, 그림이 그 짝으로 모양을 덮는가 */
  const foundOk = (saved) => {
    if (!Array.isArray(saved.found)) return false;
    if (saved.board.goal !== 'all' && saved.found.length > 0) return false;
    const keys = new Set();
    for (const item of saved.found) {
      if (!item || !Array.isArray(item.kinds) || item.kinds.length !== 2 || !item.kinds.every((kind) => saved.board.pieces.includes(kind))) return false;
      if (!Array.isArray(item.cover) || item.cover.length !== 2) return false;
      const slots = item.cover.map((part) => saved.board.pieces.indexOf(part?.kind));
      if (slots.some((slot) => slot < 0) || slots[0] === slots[1]) return false;
      const steps = item.cover.map((part, at) => ({ t: 'put', slot: slots[at], cells: part.cells }));
      const state = replay(saved.board, steps);
      if (!state.ok || !isCovered(saved.board, state.placed)) return false;
      keys.add(pairKey(item.kinds[0], item.kinds[1]));
    }
    return keys.size === saved.found.length;
  };

  /** 판의 그림만(처음 화면, 판 고르기, 공책): 처음 두 조각으로 만든 모양 */
  function drawSample(root, board) {
    drawBoard(root, { w: board.w, h: board.h, cells: board.cells, placed: board.origin.map((item) => ({ ...item, origin: true })), small: true });
  }

  function drawBlank(root) {
    const blank = figureOf(BLANK_ROWS);
    drawBoard(root, { w: blank.w, h: blank.h, cells: blank.cells, small: true });
  }

  return {
    id: FORMAT,
    T,
    padId: 'remake-pad',
    makeId: 'make-remake',
    // 판 아래에 쟁반이 있어 위아래로 길다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-remake-sample', blank: 'home-remake-blank', ask: 'home-remake-ask', play: 'home-remake-play', pick: 'home-remake-pick', make: 'home-remake-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin: begin0,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!replay(saved.board, saved.trail).ok || !turnsOk(saved) || !foundOk(saved)) return false;
      if (!(saved.selected === null || (Number.isInteger(saved.selected) && saved.selected >= 0 && saved.selected < saved.board.pieces.length))) return false;
      if (![saved.moveCount, saved.takeCount, saved.turnCount, saved.flipCount, saved.refuseCount, saved.undoCount, saved.resetCount, saved.impossibleCount, saved.wrongCount, saved.toolCount].every(count)) return false;
      return [saved.toolOn, saved.toolShown, saved.stopped].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판과 쟁반, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('remake-board').hidden = !on;
      $('remake-count').hidden = !on;
      $('remake-tool').hidden = !on;
      if (!on) dropDrag();
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      flash = null;
      dropDrag();
    },
    draw,
    ended() {
      flash = null;
      dropDrag();
    },
    ruleLine,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.moveCount > 0 || round.turnCount > 0 || round.flipCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const state = stateOf(round);
      return { placed: state.placed.map((cells) => (cells ? cells.slice() : null)), found: round.found.map((item) => item.kinds.slice()), toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 같은 모양에서 고를 조각이 더 적은 판 */
    smaller: (round, turn) => smallerRemake({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const state = stateOf(round);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, pairs: solution.pairs.map((pair) => pair.kinds), others: solution.others, why: solution.why },
        // 질문 힌트와 "덮을 수 있는 칸 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 한 일과 모습, 모두 찾기에서 찾은 짝
        trail: round.trail,
        placed: state.placed,
        covered: isCovered(round.board, state.placed),
        found: round.found.map((item) => item.kinds),
        stopped: round.stopped === true,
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
    drawSample,
    drawBlank,
    /** 하던 판과 공책의 그림: 모양과 지금 놓인 조각들 */
    drawResume(root, saved) {
      const state = replay(saved.board, saved.trail);
      const placed = state.ok ? state.placed.map((cells, slot) => (cells ? { kind: saved.board.pieces[slot], cells } : null)).filter(Boolean) : [];
      drawBoard(root, { w: saved.board.w, h: saved.board.h, cells: saved.board.cells, placed, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBlank(root);
        return;
      }
      drawSample(root, generateBoard(entry.level, entry.picture.seed).board);
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}

