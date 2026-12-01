// 번갈아 놓기 게임: 판 화면에서 이 형식이 맡는 부분(판과 쟁반, 먼저 둘지 고르기, 선생님이 두는 차례, 한 수로 끝내기, 남은 자리 수 보기,
// 끝났을 때 하는 말, 다시 보기와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/pentogame.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판의 종류(mode)
//   play    번갈아 놓기(1단계). 아이가 먼저 둔다
//   last    한 수로 끝내기(2단계). 혼자 하는 판. 조각 하나를 놓아 쟁반의 어느 조각도 들어갈 곳이 없게 하면 끝난다.
//           끝나지 않으면 아직 놓을 곳이 있는 조각 하나를 사실로 말하고(틀렸다고 하지 않는다. wrongCount에만), 놓은 조각을 누르면 쟁반으로 돌아온다.
//           조각은 한 번에 하나만 놓는다. 무르기와 처음으로가 있다
//   side    먼저 할까 나중에 할까(3단계). 두기 전에 먼저 둘지 고른다
//   center  가운데 먼저 놓기(4단계). big 큰 판(5단계). 아이가 먼저 둔다
//   made    직접 만든 판. 두기 전에 먼저 둘지 고른다
// 조각을 다루는 법은 다섯 칸 조각으로 직사각형(src/formats/pento.js)과 같다: 쟁반의 조각을 끌어 판에 놓고(손가락 위로 띄우고 칸에 달라붙는다),
// 쟁반의 조각을 누르면 90도 돌고, 큰 "뒤집기" 단추로 뒤집는다. 다만 판의 빈칸을 누르면 바로 놓지 않고 두 번에 놓는다:
// 처음 누르면 골라 둔 조각이 그 칸을 덮는 자리에 흐린 그림(끌 때와 같은 테두리, 놓을 수 없으면 빨간 점선)으로 보이고,
// 같은 칸을 한 번 더 누르거나 "여기에 놓기"를 누르면 놓인다. 다른 칸을 누르면 그림이 옮겨 가고, 돌리거나 뒤집으면 그림도 바뀐다.
// 끌어 놓기는 끄는 동안 조각이 보이므로 한 번에 놓인다.
// 그 형식의 끄는 손(createHand)은 내보내지 않아서 같은 짜임을 여기에 따로 둔다(그 형식의 코드는 건드리지 않는다).
// 게임에서는 놓은 조각이 움직이지 않는다. 선생님은 자기 차례에 잠깐 뜸을 들이고 둔다. 이길 수 있는 자리에서는 이기는 수를 둔다(풀이 프로그램).
// 선생님의 수는 (단계, 판 번호, 먼저 두는 사람, 지금까지 둔 수들)로 정해진다. 그래서 나갔다가 돌아와도 같은 수를 둔다.
// 판이 끝나면 누가 놓을 곳이 없었는지, 누가 이겼는지를 사실로만 말한다. 몇 번 이기고 졌는지는 세어 보여 주지 않는다.
// 왼쪽 칸의 "남은 자리 수 보기"는 쟁반에 남은 조각마다 지금 놓을 수 있는 자리의 수를 적는다(어디에 놓으라고 하지 않는다. 처음 켜면 힌트 하나로 센다).
import T from '../content/pentogame.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, boardOf, fixedOf, generateBoard, nextSeed, rungOf, solutionOf } from '../core/pentogame-ladder.js';
import {
  KINDS,
  LIMITS,
  PLAY_BUDGET,
  SOLVE_BUDGET,
  WHY_AFTER,
  checkBoard,
  copyBoard,
  finishedCount,
  kindOrder,
  lostStreak,
  moverOf,
  movesOf,
  otherSide,
  replay,
  roomCounts,
  seatWins,
  slipsOf,
  solve,
  teacherMove,
  whyOpen,
} from '../core/pentogame.js';
import { cellsAt, fits, isShape, normalize, shapeOf } from '../core/pento.js';
import { smallerPentogame } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { cellPixels, gridSpot, kindPicture, setGhost, startFloat } from '../ui/pento-board.js';
import { drawGame, drawGameTray, gameCard } from '../ui/pentogame-board.js';

const FORMAT = 'pentogame';
const MODES = ['play', 'last', 'side', 'center', 'big', 'made'];
const GAME_MODES = ['play', 'side', 'center', 'big', 'made'];
/** 선생님이 두기 전에 뜸을 들이는 시간(밀리초, 임시) */
const THINK_MS = 900;
/** 연달아 이만큼 지면 자리를 바꿔 보기를 권한다(임시) */
const SWAP_INVITE_AFTER = 2;
/** 처음 화면과 "만들기" 목록에 그리는 빈 판 */
const BLANK = { w: 5, h: 3, fixed: [] };
/** 직접 만들기의 처음 판(가로 4칸 세로 4칸, 열두 조각) */
const FIRST_DRAFT = { w: 4, h: 4, kinds: [...KINDS], placed: {}, turns: {}, selected: null };
/** 끌기로 치는 움직임(픽셀) */
const DRAG_PX = 8;
/** 손가락으로 끌 때 조각을 손가락 위로 띄우는 만큼(칸 단위) */
const LIFT = 0.9;

const count = (value) => Number.isInteger(value) && value >= 0;
const turnOk = (item) => item && [0, 1, 2, 3].includes(item.turn) && typeof item.flip === 'boolean';
const isGame = (round) => GAME_MODES.includes(round.mode);
/** 큰 수는 세 자리마다 쉼표(1,024) */
const big = (n) => n.toLocaleString('ko-KR');

/**
 * 조각을 끌고 놓는 손. 판 화면과 직접 만들기가 함께 쓴다(다섯 칸 조각으로 직사각형의 createHand와 같은 짜임).
 * @param {object} spec
 *   grid()          판을 그린 자리
 *   board()         지금 판(가로, 세로, 움직이지 않는 조각들을 fixed로)
 *   placed()        쟁반의 조각마다 아이가 옮길 수 있게 놓인 칸들(쟁반에 있거나 움직이지 않으면 null)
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

/** 대본의 그림 하나(why): 판과 둔 조각들(누가 두었는지와 함께) */
function figureOf(item) {
  const moves = (item.moves ?? []).map((move) => ({ by: move.by, ...fixedOf(move.piece)[0] }));
  const board = boardOf([item.w, item.h, item.tray, item.fixed]);
  return { board, moves };
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createPentogame(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 하면 지운다
  let timer = null; // 선생님이 뜸을 들이는 중이면 그 타이머
  let preset = null; // 자리를 바꿔서 다시 둘 때, 새 판에 미리 정해 줄 것 { first, rematchOf }
  let draft = null; // 직접 만들기에서 만들던 판
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)
  let makeFlash = null; // 직접 만들기의 판 아래에 잠깐 적는 한 줄
  let preview = null; // 빈칸을 한 번 눌러 보인 흐린 그림 { slot, cell, cells(놓일 칸들 또는 null), ok(놓을 수 있는가) }. 같은 칸을 한 번 더 누르면 놓인다

  const ready = (round) => round.first !== null;
  const firstOf = (round) => round.first ?? 'kid';
  const ruleKey = (round) => (round.custom ? 'made' : round.mode);
  const pieceName = (kind) => T.pieces[kind];
  const turnOf = (round, slot) => round.turns[slot] ?? { turn: 0, flip: false };
  const slotShape = (round, slot) => shapeOf(round.board.pieces[slot], turnOf(round, slot).turn, turnOf(round, slot).flip);
  const trailOf = (round) => (ready(round) ? round.trail : []);

  /** 둔 조각들에 누가 두었는지를 붙인다(한 수로 끝내기에서 놓은 조각은 아이의 것) */
  const sided = (placed, first) => placed.map((item, index) => ({ ...item, by: moverOf(index, first) }));

  function clearTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function forget() {
    flash = null;
    preview = null;
    clearTimer();
    hand.drop();
  }

  // ---- 판 ----
  /** 아이가 놓은 조각만 옮길 수 있다(한 수로 끝내기). 게임에서는 놓은 조각이 모두 움직이지 않는다 */
  function movableOf(round) {
    const now = replay(round.board, trailOf(round));
    return round.board.pieces.map((kind) => {
      if (round.mode !== 'last' || round.done) return null;
      const item = now.placed.find((piece) => piece.kind === kind);
      return item ? item.cells : null;
    });
  }

  /** 끄는 손이 보는 판: 움직이지 않는 조각(처음부터 놓인 것과 게임에서 둔 것)은 모두 fixed로 */
  function handBoard(round) {
    const now = replay(round.board, trailOf(round));
    const still = round.mode === 'last' ? [] : now.placed;
    return { w: round.board.w, h: round.board.h, fixed: [...round.board.fixed, ...still] };
  }

  /** 골라 둔 조각: 쟁반에 있는 조각이면 그것, 아니면 쟁반의 맨 앞 조각(없으면 null) */
  function selectedOf(round) {
    const now = replay(round.board, trailOf(round));
    const left = (slot) => now.kinds.includes(round.board.pieces[slot]);
    if (Number.isInteger(round.selected) && left(round.selected)) return round.selected;
    const at = round.board.pieces.findIndex((_, slot) => left(slot));
    return at >= 0 ? at : null;
  }

  const hand = createHand({
    grid: () => $('pentogame-grid'),
    board: () => handBoard(frame.round),
    placed: () => movableOf(frame.round),
    shape: (slot) => slotShape(frame.round, slot),
    kind: (slot) => frame.round.board.pieces[slot],
    live: () => Boolean(frame.round) && !frame.round.done && myTurn(frame.round),
    put,
    move,
    take,
    turn: turnSlot,
    refuse,
    redraw: () => frame.round && draw(),
  });

  /** 지금 아이가 조각을 놓을 차례인가 */
  function myTurn(round) {
    if (!round || round.done) return false;
    if (round.mode === 'last') return true;
    if (!ready(round)) return false;
    const now = replay(round.board, round.trail);
    return !now.over && moverOf(round.trail.length, round.first) === 'kid';
  }

  /** 칸을 읽어 주는 이름 */
  function labelsFor(board, placed) {
    const owner = new Map();
    for (const item of board.fixed) for (const cell of item.cells) owner.set(cell, 'fixed');
    for (const item of placed) for (const cell of item.cells) owner.set(cell, item.by === 'mine' ? 'mine' : item.by);
    return {
      board: fill(T.labels.board, { n: board.w, k: board.h }),
      cell: (cell) => fill(T.labels.cell, { no: ordinal(Math.floor(cell / board.w) + 1), k: (cell % board.w) + 1, face: T.labels.faces[owner.get(cell) ?? 'empty'] }),
    };
  }

  function statusOf(round, now) {
    if (round.mode === 'last') {
      if (now.over && now.placed.length > 0) return T.status['last-done'];
      if (now.placed.length > 0) return fill(T.status['last-open'], { face: pieceName(openKind(round.board, round.trail)) });
      return T.status['last-start'];
    }
    if (!ready(round)) return T.status.choose;
    if (now.over) return T.status[moverOf(round.trail.length, round.first) === 'kid' ? 'teacher-won' : 'kid-won'];
    if (moverOf(round.trail.length, round.first) !== 'kid') return T.status['teacher-turn'];
    const last = now.placed.at(-1);
    if (last && moverOf(now.placed.length - 1, round.first) === 'teacher') return fill(T.status['teacher-placed'], { face: pieceName(last.kind) });
    return T.status.kid;
  }

  /** 한 수로 끝내기에서 아직 놓을 곳이 있는 조각 하나(쟁반의 차례로 맨 앞) */
  function openKind(board, trail) {
    const rooms = roomCounts(board, trail);
    const at = rooms.findIndex((n) => n !== null && n > 0);
    return at >= 0 ? board.pieces[at] : null;
  }

  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const first = firstOf(round);
    const trail = trailOf(round);
    const now = replay(board, trail);
    const mine = myTurn(round);
    const lifted = hand.lifted();
    const placed = round.mode === 'last' ? now.placed.map((item) => ({ ...item, by: 'kid' })) : sided(now.placed, first);
    const shown = placed.filter((item) => !(lifted !== null && board.pieces[lifted] === item.kind));
    const lastTeacher = isGame(round) && placed.length > 0 && placed.at(-1).by === 'teacher' ? placed.at(-1).cells : [];
    const selected = mine ? selectedOf(round) : null;
    const labelPlaced = round.mode === 'last' && playing ? placed.map((item) => ({ ...item, by: 'mine' })) : placed;
    drawGame($('pentogame-grid'), {
      w: board.w,
      h: board.h,
      fixed: board.fixed,
      placed: shown,
      rings: lastTeacher,
      labels: labelsFor(board, labelPlaced),
      onCell: playing ? tapCell : undefined,
      onPieceDown: playing && round.mode === 'last' ? (event, index) => hand.pressPlaced(event, board.pieces.indexOf(shown[index].kind)) : undefined,
      onPieceKey: playing && round.mode === 'last' ? (index) => take(board.pieces.indexOf(shown[index].kind)) : undefined,
    });
    const rooms = round.roomOn && playing ? roomCounts(board, trail) : null;
    drawGameTray($('pentogame-tray'), {
      slots: board.pieces.map((kind, slot) => ({ kind, shape: slotShape(round, slot), placed: !now.kinds.includes(kind), selected: slot === selected })),
      labels: { slot: (slot) => fill(T.labels[now.kinds.includes(board.pieces[slot]) ? 'slot' : 'slot-used'], { face: pieceName(board.pieces[slot]) }) },
      onDown: mine ? (event, slot, grab) => hand.pressTray(event, slot, grab) : undefined,
      onKey: mine ? turnSlot : undefined,
      rooms,
      roomLine: (n) => fill(T.room.count, { n }),
    });
    // 판 아래: 할 일이나 방금 있었던 일 한 줄, 누가 놓은 조각인지의 무늬
    $('pentogame-status').textContent = flash ?? statusOf(round, now);
    $('pentogame-keys').hidden = round.mode === 'last';
    $('pentogame-room-note').hidden = !rooms;

    // 오른쪽 칸: 먼저 둘지 → 차례, 뒤집기
    $('pentogame-order').hidden = !(playing && isGame(round) && !ready(round));
    $('pentogame-order-line').hidden = !(isGame(round) && ready(round));
    if (isGame(round) && ready(round)) $('pentogame-order-line').textContent = T.orders[round.first === 'kid' ? 'first' : 'second'];
    const live = playing && isGame(round) && ready(round) && !now.over;
    $('pentogame-turn-box').hidden = !live;
    if (live) $('pentogame-turn').textContent = T.turn[mine ? 'kid' : 'teacher'];
    $('pentogame-flip').disabled = !mine || selected === null;
    if (!mine) preview = null;
    $('pentogame-place').disabled = !(preview && preview.ok);
    // 흐린 그림(끄는 동안에는 끄는 손이 그린다)
    if (!hand.busy()) setGhost($('pentogame-grid'), preview && preview.cells ? { cells: preview.cells, ok: preview.ok } : null);

    // 도구: 처음 켜면 힌트 하나로 센다. 끝난 판에서는 누를 수 없다
    $('pentogame-room').textContent = T.room[round.roomOn && playing ? 'on' : 'off'];
    $('pentogame-room').setAttribute('aria-pressed', String(Boolean(round.roomOn && playing)));
    $('pentogame-room').disabled = !playing;

    // 무르기와 처음으로는 한 수로 끝내기에만 있다
    if (round.mode === 'last') {
      $('undo').disabled = !playing || round.trail.length === 0;
      $('reset').disabled = !playing || round.trail.length === 0;
    }

    // 끝난 뒤 고르기에 게임만의 것 둘을 더한다. 진 판 뒤에는 "자리를 바꿔서 다시 두기"를 맨 위에 둔다.
    // 작은 판을 끝낸 뒤에는 틀의 두 단추(원래 판으로 돌아가기, 작은 판 하나 더)만 나온다. 한 수로 끝내기에는 없다.
    const done = round.done && !round.side && isGame(round);
    const lost = done && round.winner === 'teacher';
    $('pentogame-swap').hidden = !(done && ready(round) && round.winner !== null);
    $('pentogame-replay').hidden = !(done && round.trail.length > 0);
    $('pentogame-swap').classList.toggle('primary', lost);
    if (done) {
      $(lost ? 'after-same' : 'after-make').before($('pentogame-swap'), $('pentogame-replay'));
      // 어느 자리가 이기는 자리인지는 자리를 바꿔 두어 보며 알아낸다. 게임이 끝난 뒤에는 풀이 단추를 두지 않는다.
      $('after-solution').hidden = true;
    }
    frame.showWhy();
    wait();
  }

  /** 선생님 차례면 잠깐 뜸을 들인 뒤에 두게 한다. 그사이 판이 바뀌었으면 두지 않는다. */
  function wait() {
    clearTimer();
    const { round } = frame;
    if (!round || round.done || !isGame(round) || !ready(round)) return;
    const now = replay(round.board, round.trail);
    if (now.over || moverOf(round.trail.length, round.first) !== 'teacher') return;
    const turns = round.trail.length;
    timer = setTimeout(() => {
      timer = null;
      if (frame.round !== round || round.trail.length !== turns || round.done) return;
      // 직접 만든 판과 작은 판에는 판 번호가 없다.
      const numbered = !round.custom && !round.side;
      const move = teacherMove(round.board, round.trail, { level: numbered ? round.level : null, seed: numbered ? round.seed : null, first: round.first });
      if (move) play('teacher', move);
    }, THINK_MS);
  }

  /** 게임에서 조각 하나를 놓는다. 차례가 아닌 사람의 수와 둘 수 없는 수는 두지 않는다. */
  function play(who, move) {
    const { round } = frame;
    if (!isGame(round) || !ready(round) || round.done) return;
    const before = replay(round.board, round.trail);
    if (before.over || moverOf(round.trail.length, round.first) !== who) return;
    const next = { kind: move.kind, cells: move.cells.slice().sort((a, b) => a - b) };
    const after = replay(round.board, [...round.trail, next]);
    if (!after.ok) return;
    round.trail = [...round.trail, next];
    if (who === 'kid') round.moveCount += 1;
    flash = null;
    preview = null;
    round.selected = null;
    frame.note('move', { by: who, turn: round.trail.length, kind: next.kind, cells: next.cells });
    if (after.over) {
      // 다음 사람이 놓을 곳이 없다. 이긴 판도 진 판도 "끝까지 둔 판"으로 끝낸다.
      round.winner = who;
      round.left = after.empty;
      frame.note('over', { winner: round.winner, empty: after.empty });
      frame.finish('solved');
      return;
    }
    draw();
    frame.persist();
  }

  /** 쟁반의 조각을 판에 놓았다: 게임은 한 수, 한 수로 끝내기는 놓아 보기 */
  function put(slot, cells) {
    const { round } = frame;
    const move = { kind: round.board.pieces[slot], cells: cells.slice().sort((a, b) => a - b) };
    if (isGame(round)) {
      play('kid', move);
      return;
    }
    if (round.trail.length > 0) {
      oneOnly();
      return;
    }
    tryLast(move, 'put');
  }

  /** 한 수로 끝내기: 놓은 조각을 다른 자리로 옮겼다 */
  function move(slot, cells) {
    const { round } = frame;
    if (round.mode !== 'last' || round.done) return;
    tryLast({ kind: round.board.pieces[slot], cells: cells.slice().sort((a, b) => a - b) }, 'move');
  }

  /** 한 수로 끝내기: 조각 하나를 놓아 본다. 어느 조각도 놓을 곳이 없으면 끝, 아니면 아직 놓을 곳이 있는 조각 하나를 사실로 말한다 */
  function tryLast(next, type) {
    const { round } = frame;
    const after = replay(round.board, [next]);
    if (!after.ok) return;
    round.trail = [next];
    round.moveCount += 1;
    round.selected = null;
    flash = null;
    preview = null;
    frame.note(type, { kind: next.kind, cells: next.cells });
    if (after.over) {
      round.answers.push({ t: frame.stamp(), answer: 'done', correct: true, guess: null });
      frame.note('answer', { answer: 'done', correct: true, kind: next.kind });
      frame.finish('solved');
      return;
    }
    // 끝나지 않았다: 틀렸다고 하지 않고 사실만(수준 맞추기는 wrongCount로 본다)
    round.wrongCount += 1;
    round.tried = [...round.tried, `${next.kind}${next.cells.join('.')}`];
    draw();
    frame.persist();
    frame.say(fill(T.play['last-open'], { face: pieceName(openKind(round.board, round.trail)) }));
  }

  /** 한 수로 끝내기: 놓은 조각을 쟁반으로 돌려보낸다 */
  function take(slot) {
    const { round } = frame;
    if (!round || round.done || round.mode !== 'last' || round.trail.length === 0) return;
    if (round.trail[0].kind !== round.board.pieces[slot]) return;
    round.trail = [];
    round.takeCount += 1;
    preview = null;
    round.selected = slot;
    frame.note('take', { slot });
    flash = fill(T.status.taken, { face: pieceName(round.board.pieces[slot]) });
    draw();
    frame.persist();
  }

  function oneOnly() {
    const { round } = frame;
    round.refuseCount += 1;
    flash = T.status['one-only'];
    frame.note('refuse', { why: 'one' });
    draw();
    frame.persist();
  }

  /** 놓을 수 없는 자리였다: 사실만 적는다(틀린 답으로 세지 않는다) */
  function refuse() {
    const { round } = frame;
    round.refuseCount += 1;
    flash = T.status.cannot;
    preview = null;
    frame.note('refuse');
    draw();
    frame.persist();
  }

  /** 쟁반의 조각을 돌린다(시계 방향 90도). 그 조각이 골라진다 */
  function turnSlot(slot) {
    const { round } = frame;
    if (!myTurn(round)) return;
    const now = replay(round.board, trailOf(round));
    if (!now.kinds.includes(round.board.pieces[slot])) return;
    const was = turnOf(round, slot);
    round.turns = round.turns.map((item, at) => (at === slot ? { turn: (was.turn + 1) % 4, flip: was.flip } : item));
    round.selected = slot;
    round.turnCount += 1;
    flash = null;
    if (preview) showPreview(slot, preview.cell);
    frame.note('turn', { slot });
    draw();
    frame.persist();
  }

  /** "뒤집기": 골라 둔 조각을 좌우로 뒤집는다 */
  function flipSelected() {
    const { round } = frame;
    if (!myTurn(round)) return;
    const slot = selectedOf(round);
    if (slot === null) return;
    const was = turnOf(round, slot);
    // 지금 모양을 좌우로 뒤집은 것은 처음 모양을 뒤집고 반대쪽으로 돌린 것과 같다
    round.turns = round.turns.map((item, at) => (at === slot ? { turn: (4 - was.turn) % 4, flip: !was.flip } : item));
    round.selected = slot;
    round.flipCount += 1;
    flash = null;
    if (preview) showPreview(slot, preview.cell);
    frame.note('flip', { slot });
    draw();
    frame.persist();
  }

  /**
   * 흐린 그림을 그 칸에 둔다: 골라 둔 조각(지금 모양)이 그 칸을 덮는 자리를 붙잡는 칸의 차례로 맞춰 보고, 놓을 수 있는 첫 자리.
   * 놓을 수 있는 자리가 없으면 판 안에 들어가는 첫 자리를 놓을 수 없는 그림(빨간 점선)으로, 그것도 없으면 그림 없이 그 사실만 적는다.
   */
  function showPreview(slot, cell) {
    const round = frame.round;
    const board = handBoard(round);
    const shape = slotShape(round, slot);
    const x = cell % board.w;
    const y = Math.floor(cell / board.w);
    let inside = null;
    for (let grab = 0; grab < shape.length; grab++) {
      const cells = cellsAt(board, shape, grab, x, y);
      if (!cells) continue;
      if (fits(board, movableOf(round), cells)) {
        preview = { slot, cell, cells, ok: true };
        flash = T.status.preview;
        return;
      }
      inside ??= cells;
    }
    preview = { slot, cell, cells: inside, ok: false };
    flash = T.status.cannot;
  }

  /** 판의 칸을 눌렀다: 빈칸이면 골라 둔 조각의 흐린 그림을 보이고, 그 칸을 한 번 더 누르면 놓는다. 놓인 조각의 칸이면 그 사실만 적는다 */
  function tapCell(cell) {
    const { round } = frame;
    if (!round || round.done || hand.busy()) return;
    if (round.board.fixed.some((item) => item.cells.includes(cell))) {
      flash = T.status.fixed;
      preview = null;
      draw();
      return;
    }
    const now = replay(round.board, trailOf(round));
    if (now.placed.some((item) => item.cells.includes(cell))) {
      flash = T.status.stays;
      preview = null;
      draw();
      return;
    }
    if (!myTurn(round)) return;
    if (round.mode === 'last' && round.trail.length > 0) {
      oneOnly();
      return;
    }
    const slot = selectedOf(round);
    if (slot === null) return;
    // 같은 칸을 한 번 더 눌렀다: 보이던 그림대로 놓는다
    if (preview && preview.ok && preview.slot === slot && preview.cell === cell) {
      placePreview();
      return;
    }
    showPreview(slot, cell);
    draw();
  }

  /** 보이던 흐린 그림대로 놓는다(같은 칸을 한 번 더 누르거나 "여기에 놓기") */
  function placePreview() {
    const { round } = frame;
    if (!myTurn(round) || !preview || !preview.ok) return;
    const { slot, cells } = preview;
    preview = null;
    put(slot, cells);
  }

  /** "먼저 둘래요" / "나중에 둘래요". 이 고르기가 이 판의 답이다(화면에서는 맞았는지 알리지 않는다). */
  function chooseOrder(order) {
    const { round, solution } = frame;
    if (!round || round.done || !isGame(round) || ready(round)) return;
    round.first = order === 'first' ? 'kid' : 'teacher';
    // correct: 잘 두면 이기는 자리를 골랐는가. 화면에서는 알리지 않는다(두어 보면 알게 된다).
    const correct = solution.winner === null ? null : seatWins(solution, order);
    round.answers.push({ t: frame.stamp(), answer: order, correct, guess: null });
    frame.note('pick-order', { order, correct });
    draw();
    frame.persist();
    frame.say(T.play[`order-${order}`]);
  }

  /** 남은 자리 수 보기: 켜고 끈다. 처음 켜면 힌트 하나로 센다 */
  function toggleRoom() {
    const { round } = frame;
    if (!round || round.done) return;
    round.roomOn = !round.roomOn;
    if (round.roomOn) {
      round.roomShown = true;
      round.roomCount += 1;
    }
    frame.note('room-tool', { on: round.roomOn });
    draw();
    frame.persist();
  }

  // ---- 한 수로 끝내기: 무르기, 처음으로 ----
  function undo() {
    const { round } = frame;
    if (!round || round.done || round.mode !== 'last' || round.trail.length === 0) return;
    hand.drop();
    round.trail = round.trail.slice(0, -1);
    round.undoCount += 1;
    flash = null;
    preview = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(아직 놓을 곳이 있는 조각)은 이제 맞지 않을 수 있으니 덮는다.
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (!round || round.done || round.mode !== 'last' || round.trail.length === 0) return;
    hand.drop();
    round.trail = [];
    round.resetCount += 1;
    flash = null;
    preview = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  // ---- 끝난 뒤: 자리를 바꿔서 다시 두기, 방금 판 다시 보기 ----
  function rematch() {
    const { round } = frame;
    if (!round || !round.done || !isGame(round) || !ready(round)) return;
    const next = { first: otherSide(round.first), rematchOf: round.id };
    const start = { level: round.level, seed: round.seed, small: round.small, custom: round.custom, board: copyBoard(round.board) };
    frame.chooseAfter('swap', () => {
      preset = next;
      frame.startRound(FORMAT, start);
      frame.say(T.play[next.first === 'kid' ? 'rematch-first' : 'rematch-second']);
    });
  }

  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 방금 둔 수들을 한 수씩 넘겨 본다. 누가 어느 조각을 두었는지를 그림과 말로 보인다. */
  function replayPages(round) {
    const first = firstOf(round);
    const total = round.trail.length;
    return Array.from({ length: total + 1 }, (_, turns) => {
      const trail = round.trail.slice(0, turns);
      const who = turns === 0 ? null : moverOf(turns - 1, first);
      const parts = [turns === 0 ? T.replay.start : fill(T.replay[who], { no: ordinal(turns), face: pieceName(trail.at(-1).kind) })];
      if (turns === total && round.winner !== null) parts.push(T.replay.last);
      const note = turns === 0 ? T.replay['note-start'] : T.replay[`note-${who}`];
      return {
        say: parts.join(' '),
        // 그림은 종이를 넘길 때 그린다.
        get nodes() {
          const placed = sided(replay(round.board, trail).placed, first);
          return [rowOf([gameCard({ w: round.board.w, h: round.board.h, fixed: round.board.fixed, placed, rings: turns === 0 ? [] : trail.at(-1).cells }, note, { big: true })])];
        },
      };
    });
  }

  function openReplay() {
    const { round } = frame;
    if (!round || !round.done || round.trail.length === 0) return;
    round.replayCount += 1;
    frame.note('replay');
    frame.keep();
    frame.openSheet({ title: T.replay.title, pages: replayPages(round) });
  }

  /** 끝났을 때 하는 말: 누가 놓을 곳이 없었고 누가 이겼는지(한 수로 끝내기는 놓은 조각과 끝내는 수의 수)를 사실로 말한다. 덧붙이는 말은 하나만 한다. */
  function rightLine(round, solution) {
    const records = frame.records();
    const opened = !round.side && finishedCount(records) === WHY_AFTER;
    if (round.mode === 'last') {
      const parts = [fill(T.right['last-done'], { face: pieceName(round.trail[0].kind) })];
      parts.push(solution.finish === 1 ? T.right['last-one'] : fill(T.right['last-ways'], { n: solution.finish }));
      if (opened) parts.push(T.right['why-invite']);
      return parts;
    }
    const parts = [T.right[round.winner === 'kid' ? 'kid-won' : 'teacher-won']];
    // 작은 판을 끝냈을 때는 덧붙이지 않는다(끝난 뒤에 고를 것이 다르다).
    if (round.side) return parts;
    const seat = seatWins(solution, round.first === 'kid' ? 'first' : 'second');
    // 이 판으로 "왜 그럴까?"가 열렸으면 알려 준다.
    if (opened) parts.push(T.right['why-invite']);
    // 아이의 자리가 끝까지 잘 두면 이기는 자리였는데 졌으면 그 사실을 말한다.
    else if (seat && round.winner !== 'kid') parts.push(T.right['could-win']);
    // 연달아 졌으면 자리를 바꿔 볼 수 있다고 알려 준다. 몇 번 졌는지는 말하지 않는다.
    else if (round.winner === 'teacher' && lostStreak(records) >= SWAP_INVITE_AFTER) parts.push(T.right['swap-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----

  /** 풀이: 게임은 누가 이기는지와 이기는 첫 수 하나, 한 수로 끝내기는 끝내는 수 하나 */
  function solutionPages(round, solution) {
    const { board } = round;
    const plain = { w: board.w, h: board.h, fixed: board.fixed };
    if (solution.kind === 'last') {
      const placed = solution.move ? [{ ...solution.move, by: 'kid' }] : [];
      return [{ say: fill(T.solution.last, { n: solution.finish }), get nodes() { return [rowOf([gameCard({ ...plain, placed }, T.solution['note-last'], { big: true })])]; } }];
    }
    if (solution.winner === null) return [{ say: T.solution.unknown, get nodes() { return [rowOf([gameCard(plain, T.solution['note-board'], { big: true })])]; } }];
    if (solution.winner === 'first' && solution.move) {
      const say = fill(T.solution.first, { n: big(solution.moves), k: big(solution.wins) });
      return [{ say, get nodes() { return [rowOf([gameCard({ ...plain, placed: [{ ...solution.move, by: 'kid' }] }, T.solution['note-win'], { big: true })])]; } }];
    }
    return [{ say: fill(T.solution.second, { n: big(solution.moves) }), get nodes() { return [rowOf([gameCard(plain, T.solution['note-board'], { big: true })])]; } }];
  }

  /** "왜 그럴까?": 한 줄짜리 빈칸 → 한 수로 끝내기 → 4×4 → 5×5의 가운데 막대 → 방마다 하나 → 따라 두기 대신 → 이름. 판을 두 판 끝까지 한 뒤에 열린다(임시). */
  function whyPages() {
    if (!whyOpen(frame.records())) return null;
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다(단추를 보일지 따질 때마다 그리지 않는다).
      get nodes() {
        return [
          rowOf(
            slide.figures.map((item) => {
              const { board, moves } = figureOf(item);
              return gameCard({ w: board.w, h: board.h, fixed: board.fixed, placed: moves, rings: item.rings ?? [] }, item.note, { big: slide.figures.length === 1, mid: slide.figures.length === 2 });
            }),
          ),
        ];
      },
    }));
  }

  // ---- 직접 만들기: 판의 가로와 세로, 쓸 조각을 고르고, 고른 조각을 판에 미리 놓아 둘 수 있다 ----
  /** 적어 둔 만들던 판이 쓸 수 있는 값인가 */
  function draftOk(saved) {
    if (!saved || !Number.isInteger(saved.w) || !Number.isInteger(saved.h) || saved.w < LIMITS.min || saved.h < LIMITS.min || saved.w > LIMITS.max || saved.h > LIMITS.max) return false;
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

  /** 만들던 판의 쟁반: 고른 조각 가운데 판에 놓지 않은 것과 놓은 것 모두(KINDS의 차례) */
  const draftKinds = () => kindOrder(draft.kinds);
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
    grid: () => $('pentogame-make-grid'),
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

  /** 만든 판(두어 볼 판): 판에 놓은 조각은 처음부터 놓인 조각, 나머지는 쟁반. 규격에 맞지 않으면 null */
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

  function drawMake() {
    const kinds = draftKinds();
    const placed = draftPlaced();
    const lifted = makeHand.lifted();
    const selected = draftSelected();
    $('pentogame-make-w').textContent = String(draft.w);
    $('pentogame-make-h').textContent = String(draft.h);
    $('pentogame-make-w-fewer').disabled = draft.w <= LIMITS.min || (draft.w - 1) * draft.h < 5;
    $('pentogame-make-w-more').disabled = draft.w >= LIMITS.max;
    $('pentogame-make-h-fewer').disabled = draft.h <= LIMITS.min || draft.w * (draft.h - 1) < 5;
    $('pentogame-make-h-more').disabled = draft.h >= LIMITS.max;
    $('pentogame-make-clear').disabled = kinds.length === 0;
    $('pentogame-make-flip').disabled = selected === null;
    $('pentogame-make-kinds').replaceChildren(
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
    drawGame($('pentogame-make-grid'), {
      w: draft.w,
      h: draft.h,
      fixed: [],
      placed: items.map((item) => ({ kind: item.kind, cells: item.cells, look: 'fixed' })),
      labels: labelsFor({ w: draft.w, h: draft.h, fixed: items }, []),
      onCell: tapDraft,
      onPieceDown: (event, index) => makeHand.pressPlaced(event, items[index].slot),
      onPieceKey: (index) => takeDraft(items[index].slot),
    });
    drawGameTray($('pentogame-make-tray'), {
      slots: kinds.map((kind, slot) => ({ kind, shape: draftShape(kind), placed: placed[slot] !== null, selected: kind === selected })),
      labels: { slot: (slot) => fill(T.labels[placed[slot] ? 'make-slot-placed' : 'slot'], { face: pieceName(kinds[slot]) }) },
      onDown: (event, slot, grab) => makeHand.pressTray(event, slot, grab),
      onKey: (slot) => turnDraft(slot),
    });
    const tray = kinds.filter((kind) => !draft.placed[kind]).length;
    $('pentogame-make-count').textContent = makeFlash ?? fill(T.make.count, { n: draft.w * draft.h, k: tray });
    $('pentogame-make-result').textContent = made ? made.line : '';
    $('pentogame-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('pentogame-make-play').disabled = madeBoard() === null;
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
    const was = draftTurn(kind);
    changeDraft({ turns: { ...draft.turns, [kind]: { turn: (was.turn + 1) % 4, flip: was.flip } }, selected: kind });
  };

  function flipDraft() {
    const kind = draftSelected();
    if (!kind) return;
    const was = draftTurn(kind);
    changeDraft({ turns: { ...draft.turns, [kind]: { turn: (4 - was.turn) % 4, flip: !was.flip } }, selected: kind });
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
    if (w < LIMITS.min || h < LIMITS.min || w > LIMITS.max || h > LIMITS.max || w * h < 5) return;
    const placed = {};
    for (const [kind, cells] of Object.entries(draft.placed)) {
      const points = cells.map((cell) => [cell % draft.w, Math.floor(cell / draft.w)]);
      if (points.every(([x, y]) => x < w && y < h)) placed[kind] = points.map(([x, y]) => y * w + x).sort((a, b) => a - b);
    }
    changeDraft({ w, h, placed });
  }

  /** 다 만든 판(공책에 남기거나 두어 볼 판). 쟁반의 조각이 처음에 놓일 곳이 없으면 null */
  function madeBoard() {
    if (!draft) return null;
    const board = boardOfDraft();
    return board && movesOf(board, []).length > 0 ? board : null;
  }

  /** 아이가 만든 판을 풀이 프로그램으로 따져서, 둘 다 잘 두면 누가 이기는지와 이기는 첫 수의 수를 알려 준다. */
  function solveDraft() {
    const say = (line) => {
      made = { line, node: null };
      drawMake();
      frame.talkers.make.say(line);
    };
    if (draftKinds().filter((kind) => !draft.placed[kind]).length === 0) return say(T.make.nopieces);
    const board = boardOfDraft();
    if (!board || movesOf(board, []).length === 0) return say(T.make.nomove);
    const result = solve(board, { budget: SOLVE_BUDGET });
    if (!result.complete) return say(T.make['too-big']);
    const parts = [T.make[result.winner]];
    if (result.wins !== null) parts.push(result.winner === 'first' ? fill(T.make.wins, { n: big(result.moves), k: big(result.wins) }) : fill(T.make.loses, { n: big(result.moves) }));
    const node = result.move ? gameCard({ w: board.w, h: board.h, fixed: board.fixed, placed: [{ ...result.move, by: 'kid' }] }, T.make.picture) : null;
    made = { line: parts.join(' '), node };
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
      solution: { possible: true, winner: result.winner, wins: result.wins, moves: result.moves, move: result.move },
    });
    log.flush();
    frame.talkers.make.say(made.line);
    return undefined;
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
  $('pentogame-first').addEventListener('click', () => chooseOrder('first'));
  $('pentogame-second').addEventListener('click', () => chooseOrder('second'));
  $('pentogame-flip').addEventListener('click', flipSelected);
  $('pentogame-place').addEventListener('click', placePreview);
  $('pentogame-room').addEventListener('click', toggleRoom);
  $('pentogame-swap').addEventListener('click', rematch);
  $('pentogame-replay').addEventListener('click', openReplay);
  $('pentogame-make-w-fewer').addEventListener('click', () => resize(draft.w - 1, draft.h));
  $('pentogame-make-w-more').addEventListener('click', () => resize(draft.w + 1, draft.h));
  $('pentogame-make-h-fewer').addEventListener('click', () => resize(draft.w, draft.h - 1));
  $('pentogame-make-h-more').addEventListener('click', () => resize(draft.w, draft.h + 1));
  $('pentogame-make-flip').addEventListener('click', flipDraft);
  $('pentogame-make-clear').addEventListener('click', () => changeDraft({ kinds: [], placed: {}, selected: null }));
  $('pentogame-make-solve').addEventListener('click', solveDraft);
  $('pentogame-make-play').addEventListener('click', playDraft);

  /**
   * 직접 만든 판의 풀이: 판을 두는 동안의 위 끝(PLAY_BUDGET) 안에서 누가 이기는지만 따진다.
   * 다 따지지 못하면 winner가 null이고, 그러면 선생님은 이 판에서 누가 이기는지에 기대는 말(처음 자리는 이기는 자리였다 등)을 하지 않는다.
   */
  function madeSolution(board) {
    const result = solve(board, { budget: PLAY_BUDGET, count: false });
    return { possible: true, kind: 'game', winner: result.winner, wins: result.wins, moves: result.moves, move: result.move };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  function levelOk(saved) {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  }

  function validSaved(saved) {
    if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
    if (!(saved.first === null || saved.first === 'kid' || saved.first === 'teacher')) return false;
    if (!Array.isArray(saved.trail)) return false;
    if (saved.mode === 'last') {
      if (saved.trail.length > 1 || !replay(saved.board, saved.trail).ok) return false;
      // 끝난 판은 하던 판이 아니다
      if (saved.trail.length === 1 && replay(saved.board, saved.trail).over) return false;
    } else if (saved.first === null) {
      if (saved.trail.length > 0) return false;
    } else {
      const now = replay(saved.board, saved.trail);
      if (!now.ok || now.over) return false;
    }
    if (!Array.isArray(saved.turns) || saved.turns.length !== saved.board.pieces.length || !saved.turns.every(turnOk)) return false;
    if (!(saved.selected === null || (Number.isInteger(saved.selected) && saved.selected >= 0 && saved.selected < saved.board.pieces.length))) return false;
    if (!Array.isArray(saved.tried) || !saved.tried.every((item) => typeof item === 'string')) return false;
    if (![saved.chose, saved.assigned, saved.rematch, saved.roomOn, saved.roomShown].every((value) => typeof value === 'boolean')) return false;
    if (![saved.moveCount, saved.takeCount, saved.turnCount, saved.flipCount, saved.refuseCount, saved.undoCount, saved.resetCount, saved.wrongCount, saved.roomCount, saved.replayCount].every(count)) return false;
    return saved.winner === null;
  }

  /** 하던 판과 공책의 작은 그림: 지금까지 둔 모습 */
  function resumeView(saved) {
    const first = saved.first ?? 'kid';
    const now = replay(saved.board, saved.mode === 'last' || saved.first !== null ? saved.trail : []);
    const placed = saved.mode === 'last' ? now.placed.map((item) => ({ ...item, by: 'kid' })) : sided(now.placed, first);
    return { w: saved.board.w, h: saved.board.h, fixed: saved.board.fixed, placed, small: true };
  }

  return {
    id: FORMAT,
    T,
    padId: 'pentogame-pad',
    makeId: 'make-pentogame',
    // 판 아래에 쟁반이 있어 위아래로 길다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-pentogame-sample', blank: 'home-pentogame-blank', ask: 'home-pentogame-ask', play: 'home-pentogame-play', pick: 'home-pentogame-pick', make: 'home-pentogame-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    /** 새 판에서 이 형식이 맡는 값 */
    begin({ level, custom, board }) {
      const start = preset;
      preset = null;
      const mode = custom ? 'made' : rungOf(level).mode;
      const order = custom ? 'choose' : rungOf(level).order;
      // 아이가 먼저 둘지: 단계가 정했으면 그대로, 고르는 판이면 아직 모른다. 자리를 바꿔 다시 두는 판은 앞 판과 반대다
      const first = mode === 'last' ? 'kid' : start !== null ? start.first : order === 'first' ? 'kid' : null;
      return {
        mode,
        board: copyBoard(board), // 판: 가로와 세로의 칸 수, 쟁반의 조각, 처음부터 놓인 조각
        first, // 먼저 두는 사람('kid' | 'teacher'). 아직 고르지 않았으면 null
        chose: mode !== 'last' && start === null && first === null, // 아이가 먼저 둘지 고르는 판인가
        assigned: mode !== 'last' && start === null && first !== null, // 단계가 아이의 차례를 정해 준 판인가
        trail: [], // 둔 수들({ kind, cells }. 먼저 두는 사람부터 번갈아. 한 수로 끝내기는 지금 놓아 본 조각 하나)
        turns: board.pieces.map(() => ({ turn: 0, flip: false })), // 쟁반의 조각마다 돌리고 뒤집은 모양
        selected: null, // 골라 둔 쟁반의 조각(차례)
        winner: null, // 'kid' | 'teacher'. 끝나지 않았거나 한 수로 끝내기면 null
        left: null, // 게임이 끝났을 때의 빈칸 수
        tried: [], // 한 수로 끝내기: 놓아 보았는데 끝나지 않은 수들
        rematch: start !== null, // 자리를 바꿔서 다시 두는 판인가
        rematchOf: start?.rematchOf ?? null, // 그렇다면 바로 앞 판의 번호
        roomOn: false, // 지금 "남은 자리 수 보기"를 켜 두었는가
        roomShown: false, // 한 번이라도 켰는가
        roomCount: 0, // 켠 수
        moveCount: 0, // 아이가 조각을 놓거나 옮긴 수
        takeCount: 0, // 한 수로 끝내기: 놓은 조각을 쟁반으로 돌려보낸 수
        turnCount: 0, // 조각을 돌린 수
        flipCount: 0, // 조각을 뒤집은 수
        refuseCount: 0, // 놓을 수 없는 자리에 내려놓은 수(틀린 답이 아니다)
        undoCount: 0,
        resetCount: 0,
        wrongCount: 0, // 한 수로 끝내기: 놓아 보았는데 아직 놓을 곳이 남은 수
        replayCount: 0, // "방금 판 다시 보기"를 연 수
      };
    },
    solve: (round) => (round.custom ? madeSolution(round.board) : solutionOf(round.board, round.mode === 'last' ? 'last' : 'game', { budget: PLAY_BUDGET })),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      try {
        return validSaved(saved);
      } catch {
        return false;
      }
    },
    /** 판 화면에서 이 형식의 것(판과 쟁반, 판 아래의 글, 도구, 끝난 뒤의 단추 둘)을 보이거나 감춘다. 무르기와 처음으로는 한 수로 끝내기에만 있다. */
    showParts(on) {
      $('pentogame-board').hidden = !on;
      $('pentogame-count').hidden = !on;
      $('pentogame-room').hidden = !on;
      if (on) {
        const solo = frame.round?.mode === 'last';
        $('undo').hidden = !solo;
        $('reset').hidden = !solo;
      } else {
        $('pentogame-swap').hidden = true;
        $('pentogame-replay').hidden = true;
        hand.drop();
        clearTimer();
      }
    },
    enter: forget,
    draw,
    ended: forget,
    ruleLine: (round) => T.rules[ruleKey(round)],
    hints: (round) => T.hints[ruleKey(round)],
    touched: (round) => round.trail.length > 0 || round.answers.length > 0 || round.turnCount > 0 || round.flipCount > 0 || round.roomCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const now = replay(round.board, trailOf(round));
      return { mode: round.mode, first: round.first, turns: round.trail.length, placed: now.placed, empty: now.empty, roomOn: round.roomOn };
    },
    /** 이 판보다 작은 판: 잘 두면 이기는 쪽이 같은 더 작은 판(한 수로 끝내기는 한 수로 끝내는 수가 있는 더 작은 판) */
    smaller: (round, turn) => smallerPentogame({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const chosen = ready(round);
      const first = firstOf(round);
      const now = replay(round.board, trailOf(round));
      const common = {
        mode: round.mode,
        board: copyBoard(round.board),
        hintsOpened: round.hintsOpened + (round.roomShown ? 1 : 0),
        roomShown: round.roomShown,
        roomCount: round.roomCount,
        turnCount: round.turnCount,
        flipCount: round.flipCount,
        refuseCount: round.refuseCount,
        empty: now.empty,
      };
      if (round.mode === 'last') {
        // 한 수로 끝내기에는 winner를 적지 않는다(수준 맞추기가 틀린 답과 걸린 시간으로 본다)
        return {
          ...common,
          solution: { possible: true, kind: 'last', finish: solution.finish, moves: solution.moves, move: solution.move },
          placed: now.placed,
          finished: now.placed.length > 0 && now.over,
          tried: [...round.tried],
          moveCount: round.moveCount,
          takeCount: round.takeCount,
          undoCount: round.undoCount,
          resetCount: round.resetCount,
          wrongCount: round.wrongCount,
        };
      }
      const seat = chosen && solution.winner !== null ? seatWins(solution, first === 'kid' ? 'first' : 'second') : null;
      return {
        ...common,
        // 먼저 두는 사람이 잘 두면 이기는가, 이기는 첫 수의 수와 첫 수의 수
        solution: { possible: true, kind: 'game', winner: solution.winner, wins: solution.wins, moves: solution.moves, move: solution.move },
        first: round.first,
        chose: round.chose,
        assigned: round.assigned,
        // 아이의 자리가 잘 두면 이기는 자리였는가(아직 정하지 않았거나 다 따지지 못했으면 null)
        choseWinner: seat,
        winner: round.winner,
        left: round.left,
        // 둔 수의 차례(누가, 어느 조각을, 어느 칸에)
        moves: round.trail.map((move, index) => ({ by: moverOf(index, first), kind: move.kind, cells: move.cells })),
        moveCount: round.moveCount,
        // 아이가 이기는 자리에서 지는 자리로 보낸 수(몇 번째 수인지). 위 끝 안에서 다 따지지 못했으면 null
        slips: chosen && solution.winner !== null ? slipsOf(round.board, round.trail, first, { budget: PLAY_BUDGET }) : null,
        rematch: round.rematch,
        rematchOf: round.rematchOf,
        replayCount: round.replayCount,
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
      drawGame(root, { w: board.w, h: board.h, fixed: board.fixed, small: true });
    },
    drawBlank(root) {
      drawGame(root, { ...BLANK, small: true });
    },
    drawResume(root, saved) {
      drawGame(root, resumeView(saved));
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나(풀이는 따지지 않는다) */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawGame(root, { ...BLANK, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawGame(root, { w: board.w, h: board.h, fixed: board.fixed, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}

