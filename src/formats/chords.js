// 원 위 점 잇기: 판 화면에서 이 형식이 맡는 부분(판, 먼저 그을지 고르기, 자물쇠, 표 채우기, 선생님이 긋는 차례, 지난 판의 표,
// 끝났을 때 하는 말, 다시 보기와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/chords.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판의 종류(mode)
//   play   번갈아 긋기(1단계). 첫 판은 아이가 먼저 긋고, 그다음은 먼저 그을지 고른다. 선 긋기 규칙
//   guess  몇 번 그으면 끝날까요?(2단계). 긋기 전에 끝날 때 선의 수를 자물쇠에 넣고, 아이가 먼저 그어 확인한다.
//          맞으면 자물쇠가 열리고 판이 끝난다. 아니면 그 사실을 말하고, 다시 넣고 같은 판을 새로 긋는다
//   table  점이 많아지면(3단계). 표의 줄(점 3~6개)을 누르면 그 점의 수로 혼자 끝까지 그어 표에 선의 수가 적힌다.
//          맞힐 점의 수(7~10개)는 자물쇠에 넣는다. 자물쇠가 한 번 안 열리면 맞힐 점의 수도 그어 볼 수 있다
//   side   먼저 할까요, 나중에 할까요?(4단계). 선 긋기와 점마다 선 하나가 번갈아 나온다. 두기 전에 고른다
//   real   점마다 선 하나(5단계). 잘 두는 선생님. 두기 전에 고른다
//   made   직접 만든 판. 두기 전에 고른다
// 선은 두 점을 차례로 누르거나 한 점에서 다른 점으로 끌면 그어진다. 그을 수 없는 선은 긋지 않고, 판에 가는 점선으로 보이며
// 엇갈린 선에 띠를 두르고 그 사실을 판 아래에 적는다. 끝나면 선이 몇 개였고 누가 마지막에 그었는지를 사실로만 말한다.
// 선생님의 수는 (단계, 판 번호, 먼저 긋는 쪽, 지금까지 둔 수들, 다시 그은 횟수)로 정해진다. 선 긋기에서는 아무 선이나 고르고(어떻게 두어도
// 결과가 같다), 점마다 선 하나에서는 이길 수 있으면 이기게 둔다.
import T from '../content/chords.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, orderOf, rowsOf, rungOf } from '../core/chords-ladder.js';
import {
  KINDS,
  LIMITS,
  blockOf,
  checkBoard,
  copyBoard,
  crossedBy,
  drawOk,
  emptyBoard,
  facesOf,
  freeFinished,
  freeTotal,
  lineOk,
  lostStreak,
  movesOf,
  pairOf,
  pastGames,
  replay,
  seatOutcome,
  slipsOf,
  solve,
  teacherMove,
  usedPoints,
  WHY_AFTER,
  whyOpen,
} from '../core/chords.js';
import { smallerChords } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { chordsCard, drawChords, drawRows, tableNode } from '../ui/chords-board.js';

const FORMAT = 'chords';
const MODES = ['play', 'guess', 'table', 'side', 'real', 'made'];
const ORDERS = ['first', 'second'];
/** 선생님이 긋기 전에 뜸을 들이는 시간(밀리초, 임시) */
const THINK_MS = 900;
/** 연달아 이만큼 지면 자리를 바꿔 보기를 권한다(임시) */
const SWAP_INVITE_AFTER = 2;
/** 자물쇠에 넣는 수의 자리 수 */
const TYPE_LIMIT = 2;
/** 무르기로 돌아갈 수 있는 긋기의 수(표 채우기) */
const MAX_HISTORY = 60;
/** 처음 화면과 직접 만들기의 처음 판 */
const BLANK = emptyBoard('free', 5);
const FIRST_DRAFT = { n: 6, kind: 'free' };

const count = (value) => Number.isInteger(value) && value >= 0;
const isGame = (mode) => mode !== 'table';

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createChords(frame) {
  const { $, log } = frame;
  let pick = null; // 하나씩 눌러 골라 둔 점
  let flash = null; // 판 아래에 잠깐 적는 사실. 다음에 무엇을 누르면 지운다
  let ghost = null; // 그을 수 없던 선과 그 선이 엇갈린 선들. 다음에 무엇을 누르면 지운다
  let timer = null; // 선생님이 뜸을 들이는 중이면 그 타이머
  let preset = null; // 자리를 바꿔서 다시 둘 때, 새 판에 미리 정해 줄 것 { order, rematchOf }
  let draft = null; // 직접 만들기에서 만드는 판 { n, kind }
  let made = null; // 직접 만들기에서 선생님이 따져 본 것(판을 바꾸면 지운다)

  const firstOf = (round) => (round.order === 'second' ? 'teacher' : 'kid');
  /** 게임을 둘 수 있는가: 차례를 정했고, 자물쇠 판이면 수를 넣었다 */
  const ready = (round) => isGame(round.mode) && round.order !== null && (round.mode !== 'guess' || round.guess !== null);
  const pointLabel = (used) => (point) => fill(used.includes(point) ? T.pointUsed : T.pointLabel, { no: ordinal(point + 1) });
  const ruleKey = (round) => (round.mode === 'guess' || round.mode === 'table' ? round.mode : round.board.kind);
  const hintKey = (round) => (round.mode === 'side' || round.mode === 'made' ? `side-${round.board.kind}` : round.mode);

  /** 처음부터 그어 둔 선과 둔 수들로 그릴 선 목록 */
  function linesOf(board, placed) {
    return [...board.given.map((line) => ({ line, by: 'given' })), ...placed.map((item) => ({ line: item.line, by: item.by }))];
  }

  /** 게임 판의 그림 */
  function gameView(board, trail, first) {
    const now = replay(board, trail, first);
    return { n: board.n, lines: linesOf(board, now.placed), fresh: now.placed.at(-1)?.line ?? null, used: board.kind === 'once' ? usedPoints(now.lines) : [] };
  }

  /** 대본의 그림 하나(판 고르기, "왜 그럴까?"): 선은 아이와 선생님이 번갈아 그은 것으로 그린다 */
  function figureView(item) {
    const lines = item.lines.map(([a, b], index) => ({ line: pairOf(a, b), by: item.plain ? 'plain' : index % 2 === 0 ? 'kid' : 'teacher' }));
    const faces = item.faces ? facesOf(item.n, lines.map((entry) => entry.line)).map((face) => ({ points: face.points, label: face.points.length - 2, shade: Boolean(item.shade) })) : [];
    return { n: item.n, lines, used: item.kind === 'once' ? usedPoints(lines.map((entry) => entry.line)) : [], faces };
  }

  function clearTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function forget() {
    pick = null;
    flash = null;
    ghost = null;
    clearTimer();
  }

  // ---- 판 ----
  function gameStatus(round, now) {
    if (round.order === null) return T.status.choose;
    if (round.mode === 'guess' && round.guess === null) return T.status.guess;
    if (now.over) return T.status[`over-${now.last}`];
    if (now.next !== 'kid') return T.status['teacher-turn'];
    if (pick !== null) return T.status.picked;
    if (now.placed.at(-1)?.by === 'teacher') return T.status['teacher-drew'];
    return T.status['kid-turn'];
  }

  function drawGame(round) {
    const { board } = round;
    const first = firstOf(round);
    const trail = ready(round) ? round.trail : [];
    const now = replay(board, trail, first);
    const live = ready(round) && !now.over && !round.done;
    const mine = live && now.next === 'kid';
    if (!mine) pick = null;
    // 자물쇠가 안 열린 뒤 다시 넣기 전에는 방금 끝까지 그은 그림을 그대로 보여 준다(새로 그을 때 지운다)
    const shown = round.mode === 'guess' && round.guess === null && round.games.length > 0 ? round.games.at(-1).trail : trail;
    const view = gameView(board, shown, first);
    drawChords($('chords-board'), { ...view, ghost, pick, label: pointLabel(view.used), onPair: mine ? tryPair : undefined, onTap: mine ? tapPoint : undefined });
    $('chords-status').textContent = flash ?? gameStatus(round, now);
    $('chords-drawn').textContent = String(shown === trail ? now.count : replay(board, shown, first).count);

    $('chords-who').hidden = false;
    $('chords-note').hidden = board.kind !== 'once';
    $('chords-note').textContent = T.notes[board.kind];
    $('chords-order').hidden = !(!round.done && round.order === null);
    $('chords-order-line').hidden = round.order === null || round.mode === 'guess';
    if (round.order !== null) $('chords-order-line').textContent = T.orders[round.order];
    $('chords-turn-box').hidden = !live;
    if (live) $('chords-turn').textContent = T.turn[mine ? 'kid' : 'teacher'];
    $('chords-rows-box').hidden = true;
    drawLock(round);
    drawPast(round);

    // 끝난 뒤 고르기에 게임만의 것 둘을 더한다. 진 판 뒤에는 "자리를 바꿔서 다시 두기"를 맨 위에 둔다.
    // 작은 판을 끝낸 뒤에는 틀의 두 단추(원래 판으로 돌아가기, 작은 판 하나 더)만 나온다. 자물쇠 판에는 없다.
    const done = round.done && !round.side && round.mode !== 'guess';
    const lost = done && round.winner === 'teacher';
    $('chords-swap').hidden = !(done && round.order !== null && round.winner !== null);
    $('chords-replay').hidden = !(done && round.trail.length > 0);
    $('chords-swap').classList.toggle('primary', lost);
    if (done) {
      $(lost ? 'after-same' : 'after-make').before($('chords-swap'), $('chords-replay'));
      // 어느 쪽이 이기는지는 자리를 바꿔 두어 보며 알아낸다. 게임이 끝난 뒤에는 풀이 단추를 두지 않는다.
      if (round.winner !== null) $('after-solution').hidden = true;
    }
  }

  /** 표 채우기 판 */
  function drawTable(round) {
    const { board } = round;
    const open = round.open;
    if (open === null) {
      drawChords($('chords-board'), { n: board.n });
    } else {
      const small = emptyBoard('free', open);
      const over = movesOf(small, round.drawn).length === 0;
      const live = !round.done && !over;
      if (!live) pick = null;
      drawChords($('chords-board'), {
        n: open,
        lines: round.drawn.map((line) => ({ line, by: 'kid' })),
        fresh: round.drawn.at(-1) ?? null,
        ghost,
        pick,
        label: pointLabel([]),
        onPair: live ? tryPair : undefined,
        onTap: live ? tapPoint : undefined,
      });
    }
    $('chords-status').textContent = flash ?? tableStatus(round);
    $('chords-drawn').textContent = String(open === null ? 0 : round.drawn.length);
    $('chords-who').hidden = true;
    $('chords-note').hidden = false;
    $('chords-note').textContent = T.notes.free;
    $('chords-order').hidden = true;
    $('chords-order-line').hidden = true;
    $('chords-turn-box').hidden = true;
    $('chords-rows-box').hidden = false;
    const rows = [...rowsOf(board.n), board.n];
    drawRows($('chords-rows'), {
      items: rows.map((n) => {
        const target = n === board.n;
        const known = round.filled[n];
        const shut = target && !round.freed;
        return {
          name: fill(T.rows.name, { n }),
          value: count(known) ? fill(T.rows.value, { k: known }) : '',
          label: count(known) ? fill(T.rows.label, { n, k: known }) : fill(T.rows[shut ? 'label-shut' : 'label-empty'], { n }),
          pressed: round.open === n,
          target,
          disabled: round.done || shut,
          onTap: () => openRow(n),
        };
      }),
    });
    drawLock(round);
    $('chords-past-box').hidden = true;
    $('chords-swap').hidden = true;
    $('chords-replay').hidden = true;
    $('undo').disabled = round.done || round.history.length === 0;
    $('reset').disabled = round.done || round.drawn.length === 0;
  }

  function tableStatus(round) {
    if (round.done) return T.status['lock-open'];
    if (round.open === null) return T.status['table-pick'];
    if (pick !== null) return T.status.picked;
    const over = movesOf(emptyBoard('free', round.open), round.drawn).length === 0;
    return over ? fill(T.status['table-over'], { n: round.open, k: round.drawn.length }) : fill(T.status['table-draw'], { n: round.open });
  }

  /** 자물쇠(자물쇠 판과 표 판) */
  function drawLock(round) {
    const lockMode = round.mode === 'guess' || round.mode === 'table';
    $('chords-lock-box').hidden = !lockMode;
    if (!lockMode) return;
    const table = round.mode === 'table';
    const opened = round.done && round.outcome === 'solved';
    const typing = !round.done && (table || round.guess === null);
    $('chords-lock').classList.toggle('open', opened);
    $('chords-ask').textContent = opened ? T.lock.opened : table ? fill(T.lock.table, { n: round.board.n }) : T.lock.guess;
    $('chords-typed').textContent = !table && round.guess !== null ? String(round.guess) : round.typed;
    $('chords-keys').hidden = !typing;
    $('chords-put').hidden = !typing;
    $('chords-put').textContent = T.lock[table ? 'put-table' : 'put-guess'];
    $('chords-put').disabled = round.typed === '';
    // 표 판은 오른쪽 칸에 표의 줄까지 들어가게 덧붙이는 말을 적지 않는다
    $('chords-lock-note').hidden = !typing || table;
    $('chords-lock-note').textContent = T.lock[round.board.given.length > 0 ? 'note-given' : 'note-guess'];
    for (const key of $('chords-keys').querySelectorAll('button')) {
      if (key.dataset.n === 'erase') key.disabled = round.typed === '';
      else key.disabled = round.typed.length >= TYPE_LIMIT || (key.dataset.n === '0' && round.typed === '');
    }
  }

  /** 지난 판의 표: 같은 규칙의 게임만, 최근 것부터 */
  function drawPast(round) {
    const rows = pastGames(frame.records(), round.board.kind);
    $('chords-past-box').hidden = rows.length === 0;
    if (rows.length === 0) return;
    $('chords-past-title').textContent = T.past[round.board.kind];
    tableNode($('chords-past'), {
      heads: T.past.heads,
      rows: rows.map((row) => ({ cells: [fill(T.past.count, { n: row.n }), fill(T.past.count, { n: row.lines }), T.past.sides[row.first], T.past.sides[row.last]] })),
    });
  }

  function draw() {
    const { round } = frame;
    const table = round.mode === 'table';
    $('undo').hidden = !table;
    $('reset').hidden = !table;
    if (table) drawTable(round);
    else drawGame(round);
    frame.showWhy();
    wait();
  }

  /** 선생님 차례면 잠깐 뜸을 들인 뒤에 긋게 한다. 그사이 판이 바뀌었으면 긋지 않는다. */
  function wait() {
    clearTimer();
    const { round } = frame;
    if (!round || round.done || !ready(round)) return;
    const first = firstOf(round);
    const now = replay(round.board, round.trail, first);
    if (now.over || now.next !== 'teacher') return;
    const turns = round.trail.length;
    const again = round.games.length;
    timer = setTimeout(() => {
      timer = null;
      if (frame.round !== round || round.trail.length !== turns || round.games.length !== again || round.done) return;
      // 직접 만든 판과 작은 판에는 판 번호가 없다.
      const numbered = !round.custom && !round.side;
      const line = teacherMove(round.board, round.trail, { level: numbered ? round.level : null, seed: numbered ? round.seed : null, first, again });
      if (line !== null) play('teacher', line);
    }, THINK_MS);
  }

  /** 선 하나를 긋는다. 차례가 아닌 쪽의 수와 그을 수 없는 수는 두지 않는다. */
  function play(who, line) {
    const { round } = frame;
    if (!ready(round) || round.done) return;
    const first = firstOf(round);
    const before = replay(round.board, round.trail, first);
    if (before.over || before.next !== who) return;
    const after = replay(round.board, [...round.trail, line], first);
    if (!after.ok) return;
    round.trail = [...round.trail, line.slice()];
    pick = null;
    flash = null;
    ghost = null;
    frame.note('move', { by: who, turn: round.trail.length, line });
    if (after.over) {
      endGame(round, after);
      return;
    }
    draw();
    frame.persist();
    if (who === 'teacher') frame.say(T.play['teacher-drew']);
  }

  /** 더 그을 선이 없다: 마지막에 그은 쪽이 이겼다. 자물쇠 판은 넣은 수와 견준다 */
  function endGame(round, after) {
    const game = { lines: after.count, first: firstOf(round), last: after.last, trail: round.trail.map((line) => line.slice()) };
    if (round.mode === 'guess') game.guess = round.guess;
    round.games = [...round.games, game];
    frame.note('over', { lines: after.count, last: after.last });
    if (round.mode !== 'guess') {
      // 이긴 판도 진 판도 "끝까지 둔 판"으로 끝낸다.
      round.winner = after.last;
      frame.finish('solved');
      return;
    }
    if (round.guess === after.count) {
      frame.finish('solved');
      return;
    }
    // 넣은 수와 다르다: 자물쇠는 그대로다. 그 사실을 말하고 다시 넣게 한다(같은 판을 새로 긋는다).
    const guess = round.guess;
    round.wrongCount += 1;
    round.trail = [];
    round.guess = null;
    round.typed = '';
    draw();
    frame.persist();
    frame.say(fill(T.play['guess-shut'], { n: after.count, k: guess }));
  }

  /** 아이가 고른 두 점을 잇는다. 그을 수 없으면 긋지 않고 그 사실을 판 아래에 적고, 판에 보인다. */
  function tryPair([a, b]) {
    const { round } = frame;
    if (round.done) return;
    const line = pairOf(a, b);
    if (round.mode === 'table') {
      drawSolo(line);
      return;
    }
    if (!ready(round)) return;
    const now = replay(round.board, round.trail, firstOf(round));
    const why = blockOf(round.board, now.lines, line);
    if (why !== null) {
      refuse(round, why, line, now.lines);
      return;
    }
    play('kid', line);
  }

  function refuse(round, why, line, lines) {
    round.refuseCount += 1;
    if (why === 'cross') round.crossCount += 1;
    frame.note('refuse', { line, why });
    pick = null;
    flash = T.status[why];
    ghost = why === 'cross' ? { line, crossed: crossedBy(lines, line) } : null;
    draw();
    frame.persist();
  }

  /** 점 하나를 눌렀다: 고른 점이 없으면 고르고, 있으면 두 점을 잇는다. 같은 점을 다시 누르면 고른 것을 푼다. */
  function tapPoint(point) {
    const { round } = frame;
    if (round.done) return;
    if (pick === null || pick === point) {
      pick = pick === point ? null : point;
      flash = null;
      ghost = null;
      draw();
      return;
    }
    const from = pick;
    pick = null;
    tryPair([from, point]);
  }

  /** "먼저 그을래요" / "나중에 그을래요". 이 고르기가 이 판의 답이다(화면에서는 맞았는지 알리지 않는다). */
  function chooseOrder(order) {
    const { round, solution } = frame;
    if (!round || round.done || !isGame(round.mode) || round.order !== null) return;
    round.order = order;
    // correct: 잘 두면 이기는 자리를 골랐는가. 화면에서는 알리지 않는다(두어 보면 알게 된다).
    const correct = seatOutcome(solution, order) === 'win';
    round.answers.push({ t: frame.stamp(), answer: order, correct, guess: null });
    frame.note('pick-order', { order, correct });
    draw();
    frame.persist();
    frame.say(T.play[`order-${order}`]);
  }

  // ---- 자물쇠 ----
  function typeKey(key) {
    const { round } = frame;
    if (!round || round.done || !(round.mode === 'table' || (round.mode === 'guess' && round.guess === null))) return;
    if (key === 'erase') round.typed = round.typed.slice(0, -1);
    else if (/^\d$/.test(key) && round.typed.length < TYPE_LIMIT && !(key === '0' && round.typed === '')) round.typed += key;
    else return;
    flash = null;
    ghost = null;
    draw();
    frame.persist();
  }

  /** 자물쇠에 넣는다. 자물쇠 판은 넣은 수를 간직하고 긋기 시작한다. 표 판은 바로 열어 본다 */
  function putLock() {
    const { round, solution } = frame;
    if (!round || round.done || round.typed === '') return;
    const value = Number(round.typed);
    round.tryCount += 1;
    flash = null;
    ghost = null;
    // 끝날 때 선의 수는 어떻게 그어도 같다(풀이 프로그램). 그래서 넣는 때에 맞는지 정해진다(화면에서는 끝날 때 알린다).
    const correct = solution.fixed && value === solution.min;
    if (round.mode === 'guess') {
      if (round.guess !== null) return;
      round.guess = value;
      round.typed = '';
      round.answers.push({ t: frame.stamp(), answer: `guess:${value}`, correct, guess: null });
      frame.note('guess', { value, correct });
      draw();
      frame.persist();
      frame.say(fill(T.play['guess-put'], { k: value }));
      return;
    }
    if (round.mode !== 'table') return;
    round.answers.push({ t: frame.stamp(), answer: `lock:${value}`, correct, guess: correct ? null : 'count' });
    frame.note('answer', { answer: `lock:${value}`, correct });
    if (correct) {
      frame.finish('solved');
      return;
    }
    // 열리지 않는다: 깎이는 것 없이 그 사실을 "~것 같아요"로 말하고, 맞힐 점의 수도 그어 볼 수 있게 한다
    round.wrongCount += 1;
    round.typed = '';
    round.freed = true;
    draw();
    frame.persist();
    frame.say(fill(T.play['table-shut'], { n: round.board.n, k: value }));
  }

  // ---- 표 채우기: 혼자 긋기 ----
  function openRow(n) {
    const { round } = frame;
    if (!round || round.done || round.mode !== 'table' || round.open === n) return;
    if (n === round.board.n && !round.freed) return;
    round.open = n;
    round.drawn = [];
    round.history = [];
    round.openCount += 1;
    pick = null;
    flash = null;
    ghost = null;
    frame.note('row', { n });
    draw();
    frame.persist();
    frame.say(fill(T.play['row-open'], { n }));
  }

  function drawSolo(line) {
    const { round } = frame;
    if (round.open === null) return;
    const small = emptyBoard('free', round.open);
    if (!lineOk(small.n, line)) return;
    const why = blockOf(small, round.drawn, line);
    if (why !== null) {
      refuse(round, why, line, round.drawn);
      return;
    }
    round.history = [...round.history, round.drawn.map((item) => item.slice())].slice(-MAX_HISTORY);
    round.drawn = [...round.drawn, line];
    round.drawCount += 1;
    pick = null;
    flash = null;
    ghost = null;
    frame.note('draw', { n: round.open, line });
    const over = movesOf(small, round.drawn).length === 0;
    if (over) {
      round.filled = { ...round.filled, [round.open]: round.drawn.length };
      frame.note('row-over', { n: round.open, lines: round.drawn.length });
    }
    draw();
    frame.persist();
    if (over) frame.say(fill(T.play['row-over'], { n: round.open, k: round.drawn.length }));
  }

  /** 한 번 무르기(표 채우기). 다 그어서 표에 적힌 수는 그대로 둔다 */
  function undo() {
    const { round } = frame;
    if (!round || round.done || round.mode !== 'table' || round.history.length === 0) return;
    round.drawn = round.history.at(-1).map((line) => line.slice());
    round.history = round.history.slice(0, -1);
    round.undoCount += 1;
    pick = null;
    flash = null;
    ghost = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 긋기에 한 말(더 그을 선이 없어요)은 이제 맞지 않을 수 있으니 덮는다.
    frame.say(T.play.undo);
  }

  /** 처음으로: 그은 선을 모두 지운다. 무르기로 돌아올 수 있다 */
  function reset() {
    const { round } = frame;
    if (!round || round.done || round.mode !== 'table' || round.drawn.length === 0) return;
    round.history = [...round.history, round.drawn.map((line) => line.slice())].slice(-MAX_HISTORY);
    round.drawn = [];
    round.resetCount += 1;
    pick = null;
    flash = null;
    ghost = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  // ---- 끝난 뒤: 자리를 바꿔서 다시 두기, 방금 판 다시 보기 ----
  function rematch() {
    const { round } = frame;
    if (!round || !round.done || round.order === null || round.mode === 'guess' || round.mode === 'table') return;
    const next = { order: round.order === 'first' ? 'second' : 'first', rematchOf: round.id };
    const start = { level: round.level, seed: round.seed, small: round.small, custom: round.custom, board: copyBoard(round.board) };
    frame.chooseAfter('swap', () => {
      preset = next;
      frame.startRound(FORMAT, start);
      frame.say(T.play[`rematch-${next.order}`]);
    });
  }

  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 방금 둔 수들을 한 수씩 넘겨 본다. 누가 무엇을 그었는지를 그림과 말로 보인다. */
  function replayPages(round) {
    const first = firstOf(round);
    const total = round.trail.length;
    return Array.from({ length: total + 1 }, (_, turns) => {
      const trail = round.trail.slice(0, turns);
      const who = turns === 0 ? null : replay(round.board, trail, first).placed.at(-1).by;
      const parts = [turns === 0 ? T.replay.start : fill(T.replay[who], { no: ordinal(turns) })];
      if (turns === total && round.winner !== null) parts.push(T.replay.last);
      const note = turns === 0 ? T.replay['note-start'] : T.replay[`note-${who}`];
      return {
        say: parts.join(' '),
        get nodes() {
          return [rowOf([chordsCard(gameView(round.board, trail, first), note, { big: true })])];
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

  // ---- 끝났을 때 하는 말: 선이 몇 개였고 누가 마지막에 그었는지를 사실로 말한다. 덧붙이는 말은 하나만 한다. ----
  /** 이 판으로 "왜 그럴까?"가 열렸는가(이 판의 기록은 틀이 먼저 적어 둔다) */
  function justOpened(round, records) {
    return !round.side && round.board.kind === 'free' && freeFinished(records) === WHY_AFTER;
  }

  function rightLine(round, solution) {
    const records = frame.records();
    const game = round.games.at(-1);
    if (round.mode === 'table') {
      const parts = [fill(T.right.table, { n: round.board.n, k: solution.min })];
      if (!round.side && justOpened(round, records)) parts.push(T.right['why-invite']);
      else if (!count(round.filled[round.board.n])) parts.push(T.right['table-untried']);
      return parts;
    }
    if (round.mode === 'guess') {
      const parts = [fill(T.right.guess, { n: game.lines })];
      if (round.side) return parts;
      const tries = round.games.map((item) => item.trail.map((line) => line.join('-')).join(','));
      if (justOpened(round, records)) parts.push(T.right['why-invite']);
      else if (new Set(tries).size > 1) parts.push(T.right['guess-again']);
      else if (round.wrongCount === 0 && round.board.n < LIMITS.max) parts.push(T.right['guess-more']);
      return parts;
    }
    const parts = [fill(T.right[round.winner], { n: game.lines })];
    // 작은 판을 끝냈을 때는 덧붙이지 않는다(끝난 뒤에 고를 것이 다르다).
    if (round.side) return parts;
    if (round.mode === 'play' && round.assigned && !round.rematch) parts.push(T.right['first-board']);
    else if (justOpened(round, records)) parts.push(T.right['why-invite']);
    // 연달아 졌으면 자리를 바꿔 볼 수 있다고 알려 준다. 몇 번 졌는지는 말하지 않는다.
    else if (round.winner === 'teacher' && lostStreak(records) >= SWAP_INVITE_AFTER) parts.push(T.right['swap-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  /** "왜 그럴까?"의 표: 점의 수마다 세모, 안쪽 선, 둘레 선, 모두(풀이 프로그램이 센 끝날 때의 선의 수) */
  function countTable(ns) {
    const W = T.whyNotes;
    const cell = (n) => fill(W.cell, { n });
    return tableNode(null, {
      heads: [W['head-n'], W['head-tri'], W['head-inner'], W['head-side'], W['head-all']],
      rows: ns.map((n) => {
        const all = freeTotal(n);
        return { marked: n === 6, cells: [cell(n), cell(all - n + 1), cell(all - n), cell(n), cell(all)] };
      }),
    });
  }

  /** "왜 그럴까?" 마지막 장의 표: 점의 수, 점 수 × 2 − 3, 끝날 때의 선의 수(풀이 프로그램) */
  function ruleTable(ns) {
    const W = T.whyNotes;
    return tableNode(null, {
      heads: [W['head-n'], W['head-rule'], W['head-all']],
      rows: ns.map((n) => ({ cells: [fill(W.cell, { n }), `${n} + ${n} − 3 = ${2 * n - 3}`, fill(W.cell, { n: freeTotal(n) })] })),
    });
  }

  /**
   * "왜 그럴까?": 점 6개를 두 가지로 그어도 선 9개 → 조각마다 점의 수에서 2를 뺀 수의 합이 그대로라 세모가 꼭 4개
   * → 안쪽 선 하나에 조각 하나, 점의 수마다의 표 → 점마다 선 하나면 2개일 때도 3개일 때도 → 이건 게임일까, 초콜릿 쪼개기, 식과 이름.
   * 선 긋기 판을 세 판 끝까지 한 뒤에 열린다.
   */
  function whyPages() {
    if (!whyOpen(frame.records())) return null;
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다(단추를 보일지 따질 때마다 그리지 않는다).
      get nodes() {
        const nodes = [];
        if (slide.figures.length > 0) nodes.push(rowOf(slide.figures.map((item) => chordsCard(figureView(item), T.whyNotes[item.note], { big: slide.figures.length === 1, three: slide.figures.length === 3 }))));
        if (slide.table) nodes.push(countTable(slide.table));
        if (slide.rule) nodes.push(ruleTable(slide.rule));
        return nodes;
      },
    }));
  }

  /** 끝까지 그은 한 가지(처음 선에 이어, 그을 수 있는 선 가운데 맨 앞의 것을 차례로) */
  function doneLines(board) {
    const lines = board.given.map((line) => line.slice());
    for (let moves = movesOf(board, lines); moves.length > 0; moves = movesOf(board, lines)) lines.push(moves[0]);
    return lines;
  }

  /** 풀이: 선 긋기는 끝날 때의 선의 수와 이기는 쪽, 점마다 선 하나는 잘 두면 이기는 쪽과 선의 수의 폭 */
  function solutionPages(round, solution) {
    const { board } = round;
    const say = [];
    if (solution.fixed) say.push(fill(T.solution.fixed, { n: solution.min }), T.solution[solution.winner]);
    else say.push(T.solution[`best-${solution.winner}`], fill(T.solution.range, { k: solution.min, n: solution.max }));
    const lines = doneLines(board);
    const view = { n: board.n, lines: lines.map((line, index) => ({ line, by: index < board.given.length ? 'given' : 'kid' })), used: board.kind === 'once' ? usedPoints(lines) : [] };
    return [{ say: say.join(' '), nodes: [rowOf([chordsCard(view, T.solution['note-done'], { big: true })])] }];
  }

  // ---- 직접 만들기: 점의 수와 규칙을 정한다 ----
  const draftOk = (value) => Boolean(value) && Number.isInteger(value.n) && value.n >= LIMITS.min && value.n <= LIMITS.max && KINDS.includes(value.kind);

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? { n: saved.n, kind: saved.kind } : { ...FIRST_DRAFT };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    $('chords-make-n').textContent = fill(T.make.points, { n: draft.n });
    $('chords-make-fewer').disabled = draft.n <= LIMITS.min;
    $('chords-make-more').disabled = draft.n >= LIMITS.max;
    for (const button of $('chords-make-kinds').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.kind === draft.kind));
    drawChords($('chords-make-board'), { n: draft.n, lines: made ? made.lines : [], used: made && draft.kind === 'once' ? usedPoints(made.lines.map((item) => item.line)) : [] });
    $('chords-make-result').textContent = made ? made.line : '';
  }

  function changeDraft(next) {
    if (!draftOk(next)) return;
    const said = made !== null;
    draft = next;
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    // 선생님이 따져 본 뒤에 판을 바꾸면 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 선생님이 끝까지 따져 본다: 누가 이기는지, 끝날 때 선이 몇 개인지. 그림에는 끝까지 그은 한 가지를 보인다 */
  function solveDraft() {
    const board = madeBoard();
    if (!board) return;
    const result = solve(board);
    const parts = result.fixed ? [fill(T.solution.fixed, { n: result.min }), T.solution[result.winner]] : [T.solution[`best-${result.winner}`], fill(T.solution.range, { k: result.min, n: result.max })];
    const line = parts.join(' ');
    made = { line, lines: doneLines(board).map((item) => ({ line: item, by: 'kid' })) };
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
      solution: { possible: true, min: result.min, max: result.max, fixed: result.fixed, firstWins: result.firstWins },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 만든 판(공책에 남기거나 두어 볼 판) */
  function madeBoard() {
    if (!draft) return null;
    const board = emptyBoard(draft.kind, draft.n);
    return checkBoard(board) === null ? board : null;
  }

  function playDraft() {
    const board = madeBoard();
    if (board) frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('chords-first').addEventListener('click', () => chooseOrder('first'));
  $('chords-second').addEventListener('click', () => chooseOrder('second'));
  $('chords-keys').addEventListener('click', (event) => {
    const key = event.target.closest('button')?.dataset.n;
    if (key) typeKey(key);
  });
  $('chords-put').addEventListener('click', putLock);
  $('chords-swap').addEventListener('click', rematch);
  $('chords-replay').addEventListener('click', openReplay);
  $('chords-make-fewer').addEventListener('click', () => changeDraft({ ...draft, n: draft.n - 1 }));
  $('chords-make-more').addEventListener('click', () => changeDraft({ ...draft, n: draft.n + 1 }));
  $('chords-make-kinds').addEventListener('click', (event) => {
    const kind = event.target.closest('button')?.dataset.kind;
    if (kind && kind !== draft.kind) changeDraft({ ...draft, kind });
  });
  $('chords-make-solve').addEventListener('click', solveDraft);
  $('chords-make-play').addEventListener('click', playDraft);

  /** 새 판에서 이 형식이 맡는 값 */
  function begin({ level, seed, custom, board }) {
    const start = preset;
    preset = null;
    const mode = custom ? 'made' : rungOf(level).mode;
    const given = custom ? null : orderOf(mode, seed);
    return {
      mode,
      board: copyBoard(board), // 판: 규칙, 점의 수, 처음부터 그어 둔 선(src/core/chords.js)
      order: !isGame(mode) ? null : start !== null ? start.order : given, // 아이가 먼저 긋는가('first' | 'second'). 아직 고르지 않았으면 null
      chose: isGame(mode) && start === null && given === null, // 아이가 먼저 그을지 고르는 판인가
      assigned: isGame(mode) && start === null && given !== null, // 단계가 아이의 차례를 정해 준 판인가
      rematch: start !== null, // 자리를 바꿔서 다시 두는 판인가
      rematchOf: start?.rematchOf ?? null, // 그렇다면 바로 앞 판의 번호
      trail: [], // 지금 게임에서 둔 선들(먼저 긋는 쪽부터 번갈아)
      games: [], // 끝까지 그은 게임들 { lines(끝날 때 선의 수), first, last(마지막에 그은 쪽), trail, guess(자물쇠 판) }
      winner: null, // 'kid' | 'teacher'. 끝나지 않았거나 자물쇠 판이면 null
      typed: '', // 자물쇠에 넣는 중인 수
      guess: null, // 자물쇠 판: 이번 게임 앞에 넣은 수
      open: null, // 표 판: 지금 그어 보는 점의 수
      drawn: [], // 표 판: 혼자 그은 선들
      history: [], // 표 판: 무르기로 돌아갈 모습들
      filled: {}, // 표 판: 점의 수마다 끝까지 그어 본 선의 수
      freed: false, // 표 판: 맞힐 점의 수도 그어 볼 수 있는가(자물쇠가 한 번 안 열린 뒤)
      tryCount: 0, // 자물쇠에 수를 넣은 수
      wrongCount: 0, // 수준 맞추기가 보는 값: 자물쇠가 열리지 않은 수
      openCount: 0, // 표의 줄을 누른 수
      drawCount: 0, // 표 판에서 혼자 그은 수
      undoCount: 0,
      resetCount: 0,
      replayCount: 0, // "방금 판 다시 보기"를 연 수
      refuseCount: 0, // 그을 수 없는 선을 고른 수
      crossCount: 0, // 그 가운데 엇갈리는 선의 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  function levelOk(saved) {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  }

  const linesOk = (n, list) => Array.isArray(list) && list.every((line) => lineOk(n, line));

  function validSaved(saved) {
    const { board } = saved;
    if (!MODES.includes(saved.mode) || checkBoard(board) !== null || !levelOk(saved)) return false;
    if (!(saved.order === null || ORDERS.includes(saved.order))) return false;
    if (!linesOk(board.n, saved.trail) || !Array.isArray(saved.games)) return false;
    if (!saved.games.every((game) => game && Number.isInteger(game.lines) && ['kid', 'teacher'].includes(game.first) && ['kid', 'teacher'].includes(game.last) && linesOk(board.n, game.trail))) return false;
    if (typeof saved.typed !== 'string' || !/^([1-9]\d?)?$/.test(saved.typed)) return false;
    if (!(saved.guess === null || count(saved.guess))) return false;
    if (saved.mode === 'table') {
      if (saved.order !== null || saved.trail.length > 0) return false;
      const rows = [...rowsOf(board.n), board.n];
      if (!(saved.open === null || rows.includes(saved.open))) return false;
      if (saved.open === board.n && saved.freed !== true) return false;
      if (saved.open === null ? saved.drawn.length > 0 : !drawOk(emptyBoard('free', saved.open), saved.drawn)) return false;
      if (!Array.isArray(saved.history) || !saved.history.every((lines) => saved.open !== null && drawOk(emptyBoard('free', saved.open), lines))) return false;
      if (!saved.filled || typeof saved.filled !== 'object' || !Object.entries(saved.filled).every(([n, k]) => rows.includes(Number(n)) && count(k))) return false;
      if (typeof saved.freed !== 'boolean') return false;
    } else {
      // 차례를 정하기 전에는(자물쇠 판은 수를 넣기 전에는) 둔 수가 없다. 끝난 게임은 하던 판이 아니다.
      if (saved.order === null || (saved.mode === 'guess' && saved.guess === null)) {
        if (saved.trail.length > 0) return false;
      } else {
        const now = replay(board, saved.trail, saved.order === 'second' ? 'teacher' : 'kid');
        if (!now.ok || now.over) return false;
      }
      if (saved.mode === 'guess' && saved.order !== 'first') return false;
    }
    if (![saved.chose, saved.assigned, saved.rematch].every((value) => typeof value === 'boolean')) return false;
    if (![saved.tryCount, saved.wrongCount, saved.openCount, saved.drawCount, saved.undoCount, saved.resetCount, saved.replayCount, saved.refuseCount, saved.crossCount].every(count)) return false;
    return saved.winner === null;
  }

  /** 하던 판과 공책의 작은 그림: 지금까지 그은 선 */
  function resumeView(saved) {
    if (saved.mode === 'table') {
      if (saved.open === null) return { n: saved.board.n };
      return { n: saved.open, lines: saved.drawn.map((line) => ({ line, by: 'kid' })) };
    }
    // 자물쇠 판에서 다시 넣기 전이면 방금 끝까지 그은 그림이다(판 화면과 같게)
    const again = saved.mode === 'guess' && saved.guess === null && saved.games.length > 0;
    const trail = again ? saved.games.at(-1).trail : saved.order === null ? [] : saved.trail;
    return { ...gameView(saved.board, trail, saved.order === 'second' ? 'teacher' : 'kid'), fresh: null };
  }

  /** 처음 화면의 그림: 그 판에 빨간 선 하나와 파란 선 하나를 그은 모습 */
  function sampleView(board) {
    const lines = board.given.map((line) => ({ line, by: 'given' }));
    const now = board.given.map((line) => line.slice());
    for (const by of ['kid', 'teacher']) {
      const moves = movesOf(board, now);
      if (moves.length === 0) break;
      const line = moves[Math.floor(moves.length / 2)];
      now.push(line);
      lines.push({ line, by });
    }
    return { n: board.n, lines, used: board.kind === 'once' ? usedPoints(now) : [] };
  }

  return {
    id: FORMAT,
    T,
    padId: 'chords-pad',
    makeId: 'make-chords',
    // 판이 정사각형이라 규칙 글은 왼쪽 칸 맨 위에 두어 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-chords-sample', blank: 'home-chords-blank', ask: 'home-chords-ask', play: 'home-chords-play', pick: 'home-chords-pick', make: 'home-chords-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solve(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      try {
        return validSaved(saved);
      } catch {
        return false;
      }
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 끝난 뒤의 단추 둘)을 보이거나 감춘다. 무르기와 처음으로는 표 판에만 있다. */
    showParts(on) {
      $('chords-board').hidden = !on;
      $('chords-count').hidden = !on;
      if (on) {
        const table = frame.round?.mode === 'table';
        $('undo').hidden = !table;
        $('reset').hidden = !table;
      } else {
        $('chords-swap').hidden = true;
        $('chords-replay').hidden = true;
      }
    },
    enter: forget,
    draw,
    ended: forget,
    ruleLine: (round) => fill(T.rules[ruleKey(round)], { n: round.board.n }),
    hints: (round) => T.hints[hintKey(round)],
    touched: (round) => round.trail.length > 0 || round.games.length > 0 || round.drawCount > 0 || round.tryCount > 0 || (round.chose && round.order !== null),
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      if (round.mode === 'table') return { mode: round.mode, open: round.open, drawn: round.drawn.length, filled: { ...round.filled }, typed: round.typed, freed: round.freed };
      const now = replay(round.board, ready(round) ? round.trail : [], firstOf(round));
      return { mode: round.mode, order: round.order, guess: round.guess, turns: round.trail.length, lines: now.count, left: now.left, games: round.games.length };
    },
    /** 이 판보다 작은 판: 점이 적은 같은 규칙의 판(표 판은 맞힐 점의 수가 적은 판) */
    smaller: (round, turn) => smallerChords({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const gameMode = isGame(round.mode);
      const chosen = gameMode && round.order !== null;
      const first = firstOf(round);
      const now = replay(round.board, chosen ? round.trail : [], first);
      const moves = now.placed.map((item) => ({ by: item.by, line: item.line }));
      const out = {
        mode: round.mode,
        board: copyBoard(round.board),
        // 끝날 때 선의 가장 적은 수와 가장 많은 수, 늘 같은가, 먼저 긋는 쪽이 잘 두면 이기는가
        solution: { possible: true, min: solution.min, max: solution.max, fixed: solution.fixed, firstWins: solution.firstWins },
        order: round.order,
        first: chosen ? first : null,
        chose: round.chose,
        assigned: round.assigned,
        // 끝까지 그은 게임들(지난 판의 표가 본다)
        games: round.games.map((game) => ({ lines: game.lines, first: game.first, last: game.last, guess: game.guess ?? null })),
        moves,
        moveCount: moves.filter((move) => move.by === 'kid').length,
        placeCount: round.drawCount,
        turnCount: moves.length,
        lineCount: now.count,
        guess: round.guess,
        typed: round.typed,
        open: round.open,
        filled: { ...round.filled },
        freed: round.freed,
        tryCount: round.tryCount,
        // 수준 맞추기가 보는 "틀린 답"의 수(자물쇠가 열리지 않은 수)
        wrongCount: round.wrongCount,
        openCount: round.openCount,
        drawCount: round.drawCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        rematch: round.rematch,
        rematchOf: round.rematchOf,
        replayCount: round.replayCount,
        refuseCount: round.refuseCount,
        crossCount: round.crossCount,
      };
      // 게임 판(자물쇠 판이 아닌 것)에만 이기고 진 것을 적는다. 자물쇠 판은 수준 맞추기가 틀린 답과 걸린 시간으로 본다
      if (gameMode && round.mode !== 'guess') {
        const seat = chosen ? seatOutcome(solution, round.order) : null;
        out.winner = round.winner;
        out.seat = seat;
        out.choseWinner = chosen ? seat === 'win' : null;
        // 아이가 이기는 자리에서 지는 자리로 보낸 수(몇 번째 수인지)
        out.slips = chosen && round.board.kind === 'once' ? slipsOf(round.board, round.trail, first) : [];
      }
      return out;
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).hint],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawChords(root, { ...sampleView(board), small: true });
    },
    drawBlank(root) {
      drawChords(root, { n: BLANK.n, small: true });
    },
    drawResume(root, saved) {
      drawChords(root, { ...resumeView(saved), small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나와 그어진 선 */
    drawLevelPicture(root, entry) {
      const picture = entry.picture;
      if (picture.blank) drawChords(root, { n: BLANK.n, small: true });
      else drawChords(root, { ...figureView(picture), small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
