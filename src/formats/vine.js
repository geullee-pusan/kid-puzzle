// 숫자 덩굴: 판 화면에서 이 형식이 맡는 부분(판, 먼저 둘지 고르기, 선생님이 두는 차례, 반 바퀴 돌린 칸 보기,
// 끝났을 때 하는 말, 다시 보기와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/vine.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판의 종류(mode)
//   play    덩굴 키우기(1단계). 아이가 먼저 둔다
//   grow    어디로 뻗을까(2단계). 덩굴이 이미 자란 자리에서 아이 차례로 시작한다. 이기는 칸은 꼭 하나다
//   mirror  돌려도 같은 판(3단계). 선생님이 먼저 둔다
//   twice   두 번씩 두기(4단계). 두기 전에 먼저 둘지 고른다
//   big     큰 판(5단계). 아이가 먼저 둔다. 선생님은 끝까지 따지지 못하는 동안 몇 수 앞만 보고 둔다
//   made    직접 만든 판. 두기 전에 먼저 둘지 고른다
// 아이의 덩굴은 늘 왼쪽 위 구석에서, 선생님의 덩굴은 늘 오른쪽 아래 구석에서 자란다.
// 아이 차례에 판의 빈칸을 누르면 그 칸 옆의 가장 큰 내 수보다 1 큰 수가 적힌다. 내 수 옆이 아닌 칸이면 사실 한 줄만 적는다(틀린 답이 아니다).
// 적은 수는 지울 수 없다(게임이라 무르기가 없다). 선생님은 자기 차례에 잠깐 뜸을 들이고 적는다.
// 선생님의 수는 (단계, 판 번호, 먼저 두는 사람, 지금까지 둔 수들)로 정해진다. 그래서 나갔다가 돌아와도 같은 칸에 적는다.
// 판이 끝나면 가장 큰 수를 견주어 누가 이겼는지(비겼는지)를 사실로만 말한다. 몇 번 이기고 졌는지는 세어 보여 주지 않는다.
// 왼쪽 칸의 "반 바퀴 돌린 칸 보기"는 선생님이 방금 적은 칸을 판의 한가운데를 중심으로 반 바퀴 돌린 칸을 짚는다(어디에 적으라고 하지 않는다.
// 처음 켜면 힌트 하나로 센다).
import T from '../content/vine.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, boardOf, generateBoard, nextSeed, rungOf, solutionOf } from '../core/vine-ladder.js';
import {
  LIMITS,
  PLAY_BUDGET,
  SOLVE_BUDGET,
  WHY_AFTER,
  canGrow,
  checkBoard,
  copyBoard,
  finishedCount,
  lostStreak,
  mirrorOf,
  otherSide,
  plainBoard,
  replay,
  seatOutcome,
  seatValues,
  slipsOf,
  stemsOf,
  teacherMove,
  whyOpen,
  winnerOf,
} from '../core/vine.js';
import { smallerVine } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { drawVine, vineCard } from '../ui/vine-board.js';

const FORMAT = 'vine';
const MODES = ['play', 'grow', 'mirror', 'twice', 'big', 'made'];
const WINNERS = [null, 'kid', 'teacher', 'tie'];
/** 선생님이 두기 전에 뜸을 들이는 시간(밀리초, 임시) */
const THINK_MS = 900;
/** 연달아 이만큼 지면 자리를 바꿔 보기를 권한다(임시) */
const SWAP_INVITE_AFTER = 2;
/** 처음 화면과 "만들기" 목록에 그리는 빈 판 */
const BLANK = plainBoard(4, 3);
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { w: 4, h: 3, rule: 'one', stones: [] };

const count = (value) => Number.isInteger(value) && value >= 0;

/** 직접 만들기에서 만들던 판으로 쓸 수 있는 값인가 */
function draftOk(saved) {
  if (!saved || typeof saved !== 'object') return false;
  return checkBoard(plainBoard(saved.w, saved.h, { rule: saved.rule, stones: Array.isArray(saved.stones) ? saved.stones : [] })) === null && Array.isArray(saved.stones);
}

/** 대본의 그림 하나(why): 판과 둔 수들 */
function figureOf(item) {
  return { board: boardOf([item.w, item.h, item.stones ?? [], item.rule ?? 'one']), first: item.first, trail: item.trail ?? [] };
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createVine(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 하면 지운다
  let timer = null; // 선생님이 뜸을 들이는 중이면 그 타이머
  let preset = null; // 자리를 바꿔서 다시 둘 때, 새 판에 미리 정해 줄 것 { first, rematchOf }
  let draft = null; // 직접 만들기에서 만들던 판 { w, h, rule, stones }
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const ready = (round) => round.first !== null;
  const firstOf = (round) => round.first ?? 'kid';
  const trailOf = (round) => (ready(round) ? round.trail : []);
  const ruleKey = (round) => (round.custom ? `made-${round.board.rule}` : round.mode);

  function clearTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function forget() {
    flash = null;
    clearTimer();
  }

  /** 지금 판의 모습 */
  const nowOf = (round) => replay(round.board, firstOf(round), trailOf(round));

  /** 지금 아이가 적을 차례인가 */
  function myTurn(round) {
    if (!round || round.done || !ready(round)) return false;
    const now = nowOf(round);
    return !now.over && now.mover === 'kid';
  }

  /** 판에 그릴 잎들(처음 모습의 덩굴과 적은 수들) */
  function leavesOf(board, now) {
    return [...stemsOf(board), ...now.grown.map((item) => ({ cell: item.cell, value: item.value, by: item.by, from: item.from }))];
  }

  /** 선생님이 마지막 차례에 적은 칸들(두 번씩 두면 둘까지) */
  function lastTeacherCells(now) {
    const out = [];
    for (let at = now.grown.length - 1; at >= 0 && now.grown[at].by === 'teacher'; at--) out.unshift(now.grown[at].cell);
    return out;
  }

  /** 칸을 읽어 주는 이름 */
  function labelsFor(board, cells) {
    const face = (cell) => {
      const v = cells[cell];
      if (board.stones.includes(cell)) return T.labels.faces.stone;
      if (v > 0) return fill(T.labels.faces.kid, { n: v });
      if (v < 0) return fill(T.labels.faces.teacher, { n: -v });
      return T.labels.faces.empty;
    };
    return {
      board: fill(T.labels.board, { n: board.w, k: board.h }),
      cell: (cell) => fill(T.labels.cell, { no: ordinal(Math.floor(cell / board.w) + 1), k: (cell % board.w) + 1, face: face(cell) }),
    };
  }

  function statusOf(round, now) {
    if (!ready(round)) return T.status.choose;
    if (now.over) return T.status.over;
    if (now.skipped === 'teacher') return T.status['teacher-stuck'];
    if (now.skipped === 'kid') return T.status['kid-stuck'];
    if (now.mover !== 'kid') return T.status['teacher-turn'];
    const last = now.grown.at(-1);
    if (last && last.by === 'teacher') return T.status['teacher-wrote'];
    if (round.board.rule === 'two' && now.left === 1 && last && last.by === 'kid') return T.status['kid-again'];
    return T.status.kid;
  }

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const now = nowOf(round);
    const mine = myTurn(round);
    const last = lastTeacherCells(now);
    const teacherLast = now.grown.filter((item) => item.by === 'teacher').at(-1);
    const mirror = round.toolOn && teacherLast ? { from: teacherLast.cell, to: mirrorOf(board, teacherLast.cell) } : null;
    drawVine($('vine-board'), {
      w: board.w,
      h: board.h,
      stones: board.stones,
      leaves: leavesOf(board, now),
      last: playing ? last : [],
      mirror,
      labels: labelsFor(board, now.cells),
      onCell: playing ? tapCell : undefined,
    });
    $('vine-status').textContent = flash ?? statusOf(round, now);
    $('vine-mirror-note').hidden = !round.toolOn;
    $('vine-mirror-note').textContent = teacherLast ? T.tool.note : T.tool.none;
    $('vine-kid-max').textContent = String(now.kidMax);
    $('vine-teacher-max').textContent = String(now.teacherMax);

    // 오른쪽 칸: 먼저 둘지 → 차례
    $('vine-order').hidden = !(playing && !ready(round));
    $('vine-order-line').hidden = !ready(round);
    if (ready(round)) $('vine-order-line').textContent = T.orders[round.first === 'kid' ? 'first' : 'second'];
    $('vine-rule-line').textContent = T.turns[board.rule];
    const live = playing && ready(round) && !now.over;
    $('vine-turn-box').hidden = !live;
    if (live) $('vine-turn').textContent = mine && board.rule === 'two' && now.left === 2 ? T.turn['kid-two'] : T.turn[mine ? 'kid' : 'teacher'];

    // 도구: 처음 켜면 힌트 하나로 센다. 끝난 판에서는 누를 수 없다
    $('vine-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('vine-tool').setAttribute('aria-pressed', String(Boolean(round.toolOn && playing)));
    $('vine-tool').disabled = !playing;

    // 끝난 뒤 고르기에 게임만의 것 둘을 더한다. 진 판 뒤에는 "자리를 바꿔서 다시 두기"를 맨 위에 둔다.
    // 작은 판을 끝낸 뒤에는 틀의 두 단추(원래 판으로 돌아가기, 작은 판 하나 더)만 나온다.
    const done = round.done && !round.side;
    const lost = done && round.winner === 'teacher';
    $('vine-swap').hidden = !(done && ready(round) && round.winner !== null && round.mode !== 'grow');
    $('vine-replay').hidden = !(done && round.trail.length > 0);
    $('vine-swap').classList.toggle('primary', lost);
    if (done) {
      $(lost ? 'after-same' : 'after-make').before($('vine-swap'), $('vine-replay'));
      // 어느 자리가 이기는 자리인지는 자리를 바꿔 두어 보며 알아낸다. 풀이 단추는 "어디로 뻗을까"에만 둔다(이기는 칸 하나를 보인다).
      if (round.mode !== 'grow') $('after-solution').hidden = true;
    }
    frame.showWhy();
    wait();
  }

  /** 선생님 차례면 잠깐 뜸을 들인 뒤에 적게 한다. 그사이 판이 바뀌었으면 적지 않는다. */
  function wait() {
    clearTimer();
    const { round } = frame;
    if (!round || round.done || !ready(round)) return;
    const now = nowOf(round);
    if (now.over || now.mover !== 'teacher') return;
    const turns = round.trail.length;
    timer = setTimeout(() => {
      timer = null;
      if (frame.round !== round || round.trail.length !== turns || round.done) return;
      // 직접 만든 판과 작은 판에는 판 번호가 없다.
      const numbered = !round.custom && !round.side;
      const cell = teacherMove(round.board, round.first, round.trail, { level: numbered ? round.level : null, seed: numbered ? round.seed : null });
      if (cell !== null) play('teacher', cell);
    }, THINK_MS);
  }

  /** 칸 하나에 수를 적는다. 차례가 아닌 사람의 수와 적을 수 없는 칸은 적지 않는다. */
  function play(who, cell) {
    const { round } = frame;
    if (!round || round.done || !ready(round)) return;
    const before = nowOf(round);
    if (before.over || before.mover !== who || !canGrow(round.board, round.first, round.trail, cell)) return;
    // 반 바퀴 돌린 칸에 따라 적었는가(기록만 한다): 아이가 적기 바로 전에 선생님이 적은 칸을 돌린 칸
    const lastTeacher = before.grown.at(-1);
    if (who === 'kid' && lastTeacher && lastTeacher.by === 'teacher' && mirrorOf(round.board, lastTeacher.cell) === cell) round.copyCount += 1;
    round.trail = [...round.trail, cell];
    if (who === 'kid') {
      round.moveCount += 1;
      if (round.firstMove === null) round.firstMove = cell;
    }
    flash = null;
    const after = nowOf(round);
    frame.note('move', { by: who, turn: round.trail.length, cell, value: after.grown.at(-1).value });
    if (after.over) {
      round.winner = winnerOf(after);
      round.kidMax = after.kidMax;
      round.teacherMax = after.teacherMax;
      frame.note('over', { winner: round.winner, kidMax: after.kidMax, teacherMax: after.teacherMax });
      frame.finish('solved');
      return;
    }
    draw();
    frame.persist();
  }

  /** 판의 칸을 눌렀다: 내 수 옆의 빈칸이면 적고, 아니면 그 사실만 적는다(틀린 답으로 세지 않는다) */
  function tapCell(cell) {
    const { round } = frame;
    if (!round || round.done) return;
    if (!ready(round)) {
      flash = T.status.choose;
      draw();
      return;
    }
    if (!myTurn(round)) return;
    const now = nowOf(round);
    const refuse = (key) => {
      round.refuseCount += 1;
      flash = T.status[key];
      frame.note('refuse', { cell, why: key });
      draw();
      frame.persist();
    };
    if (round.board.stones.includes(cell)) return refuse('stone');
    if (now.cells[cell] !== 0) return refuse('taken');
    if (!canGrow(round.board, round.first, round.trail, cell)) return refuse('far');
    play('kid', cell);
    return undefined;
  }

  /** "먼저 둘래요" / "나중에 둘래요". 이 고르기가 이 판의 답이다(화면에서는 맞았는지 알리지 않는다). */
  function chooseOrder(order) {
    const { round, solution } = frame;
    if (!round || round.done || ready(round)) return;
    round.first = order === 'first' ? 'kid' : 'teacher';
    // correct: 잘 두면 이기는 자리를 골랐는가. 화면에서는 알리지 않는다(두어 보면 알게 된다). 모르면 null
    const outcome = seatOutcome(solution.seats, order);
    const correct = outcome === null ? null : outcome === 'win';
    round.answers.push({ t: frame.stamp(), answer: order, correct, guess: null });
    frame.note('pick-order', { order, correct });
    flash = null;
    draw();
    frame.persist();
    frame.say(T.play[`order-${order}`]);
  }

  /** 반 바퀴 돌린 칸 보기: 켜고 끈다. 처음 켜면 힌트 하나로 센다 */
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    frame.note('mirror-tool', { on: round.toolOn });
    draw();
    frame.persist();
  }

  // ---- 끝난 뒤: 자리를 바꿔서 다시 두기, 방금 판 다시 보기 ----
  function rematch() {
    const { round } = frame;
    if (!round || !round.done || !ready(round)) return;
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

  /** 판과 둔 수들을 그린 그림 */
  function cardOf(board, first, trail, note, size, more = {}) {
    const now = replay(board, first, trail);
    return vineCard({ w: board.w, h: board.h, stones: board.stones, leaves: leavesOf(board, now), ...more }, note, size);
  }

  /** 방금 둔 수들을 한 수씩 넘겨 본다. 누가 어느 칸에 적었는지를 그림과 말로 보인다. */
  function replayPages(round) {
    const first = firstOf(round);
    const total = round.trail.length;
    const full = replay(round.board, first, round.trail);
    return Array.from({ length: total + 1 }, (_, turns) => {
      const who = turns === 0 ? null : full.grown[turns - 1].by;
      const parts = [turns === 0 ? T.replay.start : fill(T.replay[who], { no: ordinal(turns) })];
      if (turns === total) parts.push(T.replay.last);
      const note = turns === 0 ? T.replay['note-start'] : T.replay[`note-${who}`];
      return {
        say: parts.join(' '),
        // 그림은 종이를 넘길 때 그린다.
        get nodes() {
          return [rowOf([cardOf(round.board, first, round.trail.slice(0, turns), note, { big: true }, { last: turns === 0 ? [] : [round.trail[turns - 1]] })])];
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

  /** 끝났을 때 하는 말: 누가 이겼는지(비겼는지)를 사실로 말한다. 덧붙이는 말은 하나만 한다. */
  function rightLine(round, solution) {
    const records = frame.records();
    const opened = !round.side && finishedCount(records) === WHY_AFTER;
    const parts = [T.right[round.winner === 'tie' ? 'tie' : round.winner === 'kid' ? 'kid-won' : 'teacher-won']];
    // 작은 판을 끝냈을 때는 덧붙이지 않는다(끝난 뒤에 고를 것이 다르다).
    if (round.side) return parts;
    if (round.mode === 'grow') {
      if (solution.move !== null) parts.push(T.right[round.firstMove === solution.move ? 'grow-right' : 'grow-other']);
      return parts;
    }
    const seat = seatOutcome(solution.seats, round.first === 'kid' ? 'first' : 'second');
    // 이 판으로 "왜 그럴까?"가 열렸으면 알려 준다.
    if (opened) parts.push(T.right['why-invite']);
    // 아이의 자리가 끝까지 잘 두면 이기는(지지 않는) 자리였는데 이기지(지지 않지) 못했으면 그 사실을 말한다.
    else if (seat === 'win' && round.winner !== 'kid') parts.push(T.right['could-win']);
    else if (seat === 'tie' && round.winner === 'teacher') parts.push(T.right['could-tie']);
    // 연달아 졌으면 자리를 바꿔 볼 수 있다고 알려 준다. 몇 번 졌는지는 말하지 않는다.
    else if (round.winner === 'teacher' && lostStreak(records) >= SWAP_INVITE_AFTER) parts.push(T.right['swap-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----

  /** 둘 다 잘 두면 어떻게 되는지의 말: 내가 먼저 둘 때와 나중에 둘 때 */
  function seatLine(seats, texts) {
    const parts = [];
    for (const order of ['first', 'second']) {
      const outcome = seatOutcome(seats, order);
      if (outcome !== null) parts.push(texts[order][outcome]);
    }
    return parts.join(' ');
  }

  /** 풀이: 어디로 뻗을까는 이기는 칸 하나, 나머지는 먼저 둘 때와 나중에 둘 때 어떻게 되는지 */
  function solutionPages(round, solution) {
    const { board } = round;
    if (round.mode === 'grow' && solution.move !== null) {
      return [{ say: T.solution.grow, get nodes() { return [rowOf([cardOf(board, 'kid', [], T.solution['note-grow'], { big: true }, { rings: [solution.move] })])]; } }];
    }
    if (solution.seats.first === null && solution.seats.second === null) {
      return [{ say: T.solution.unknown, get nodes() { return [rowOf([cardOf(board, 'kid', [], T.solution['note-board'], { big: true })])]; } }];
    }
    return [{ say: seatLine(solution.seats, T.solution), get nodes() { return [rowOf([cardOf(board, 'kid', [], T.solution['note-board'], { big: true })])]; } }];
  }

  /** "왜 그럴까?": 따라 적으니 이길 수 없었다 → 돌리면 겹친다 → 끝까지 같다 → 한가운데 칸 → 돌로 막은 한가운데와 이름. 판을 두 판 끝까지 둔 뒤에 열린다(임시). */
  function whyPages() {
    if (!whyOpen(frame.records())) return null;
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다(단추를 보일지 따질 때마다 그리지 않는다).
      get nodes() {
        return [
          rowOf(
            slide.figures.map((item) => {
              const { board, first, trail } = figureOf(item);
              const mirror = item.mirror ? { from: item.mirror[0], to: item.mirror[1] } : null;
              return cardOf(board, first, trail, item.note, { big: slide.figures.length === 1, mid: slide.figures.length === 2 }, { rings: item.rings ?? [], mirror });
            }),
          ),
        ];
      },
    }));
  }

  // ---- 직접 만들기: 판의 가로와 세로, 차례의 규칙을 고르고, 칸을 누르면 돌을 놓거나 뺀다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? { w: saved.w, h: saved.h, rule: saved.rule, stones: saved.stones.slice() } : { ...FIRST_DRAFT, stones: [] };
  }

  const draftBoard = () => plainBoard(draft.w, draft.h, { rule: draft.rule, stones: draft.stones });

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const board = draftBoard();
    $('vine-make-w').textContent = String(draft.w);
    $('vine-make-h').textContent = String(draft.h);
    $('vine-make-w-fewer').disabled = draft.w <= LIMITS.min;
    $('vine-make-w-more').disabled = draft.w >= LIMITS.max;
    $('vine-make-h-fewer').disabled = draft.h <= LIMITS.min;
    $('vine-make-h-more').disabled = draft.h >= LIMITS.max;
    for (const button of $('vine-make-rule').querySelectorAll('[data-rule]')) button.setAttribute('aria-pressed', String(button.dataset.rule === draft.rule));
    $('vine-make-clear').disabled = draft.stones.length === 0;
    drawVine($('vine-make-board'), {
      w: board.w,
      h: board.h,
      stones: board.stones,
      leaves: stemsOf(board),
      labels: labelsFor(board, replay(board, 'kid', []).cells),
      onCell: tapDraft,
    });
    $('vine-make-result').textContent = made ? made.line : '';
    $('vine-make-play').disabled = madeBoard() === null;
  }

  /** 만들던 판을 바꾼다. 선생님이 따진 것은 지운다(따진 뒤에 고쳤으면 앞의 판에 한 말을 덮는다) */
  function changeDraft(change) {
    const said = made !== null;
    draft = { ...draft, ...change };
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 칸을 누르면 돌을 놓거나 뺀다. 두 구석은 덩굴이 시작하는 칸이라 돌을 놓지 않는다 */
  function tapDraft(cell) {
    if (cell === 0 || cell === draft.w * draft.h - 1) {
      frame.talkers.make.say(T.make.corner);
      return;
    }
    const stones = draft.stones.includes(cell) ? draft.stones.filter((item) => item !== cell) : [...draft.stones, cell].sort((a, b) => a - b);
    changeDraft({ stones });
  }

  /** 판의 크기를 바꾼다. 판 밖으로 나가는 돌은 빠지고, 새 구석에 놓인 돌도 빠진다 */
  function resize(w, h) {
    if (w < LIMITS.min || h < LIMITS.min || w > LIMITS.max || h > LIMITS.max) return;
    const stones = draft.stones
      .map((cell) => [cell % draft.w, Math.floor(cell / draft.w)])
      .filter(([x, y]) => x < w && y < h)
      .map(([x, y]) => y * w + x)
      .filter((cell) => cell !== 0 && cell !== w * h - 1)
      .sort((a, b) => a - b);
    changeDraft({ w, h, stones });
  }

  /** 다 만든 판(공책에 남기거나 두어 볼 판). 처음부터 두 사람 모두 적을 칸이 없으면 null */
  function madeBoard() {
    if (!draft) return null;
    const board = draftBoard();
    if (checkBoard(board) !== null || replay(board, 'kid', []).over) return null;
    return board;
  }

  /** 아이가 만든 판을 풀이 프로그램으로 따져서, 내가 먼저 둘 때와 나중에 둘 때 둘 다 잘 두면 어떻게 되는지 알려 준다. */
  function solveDraft() {
    const board = madeBoard();
    if (!board) {
      made = { line: T.make.nomove };
      drawMake();
      frame.talkers.make.say(made.line);
      return;
    }
    const seats = seatValues(board, { budget: SOLVE_BUDGET });
    const line = seats.first === null || seats.second === null ? T.make['too-big'] : seatLine(seats, T.make);
    made = { line };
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
      solution: { possible: true, seats },
    });
    log.flush();
    frame.talkers.make.say(line);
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
  $('vine-first').addEventListener('click', () => chooseOrder('first'));
  $('vine-second').addEventListener('click', () => chooseOrder('second'));
  $('vine-tool').addEventListener('click', toggleTool);
  $('vine-swap').addEventListener('click', rematch);
  $('vine-replay').addEventListener('click', openReplay);
  $('vine-make-w-fewer').addEventListener('click', () => resize(draft.w - 1, draft.h));
  $('vine-make-w-more').addEventListener('click', () => resize(draft.w + 1, draft.h));
  $('vine-make-h-fewer').addEventListener('click', () => resize(draft.w, draft.h - 1));
  $('vine-make-h-more').addEventListener('click', () => resize(draft.w, draft.h + 1));
  for (const button of $('vine-make-rule').querySelectorAll('[data-rule]')) button.addEventListener('click', () => changeDraft({ rule: button.dataset.rule }));
  $('vine-make-clear').addEventListener('click', () => changeDraft({ stones: [] }));
  $('vine-make-solve').addEventListener('click', solveDraft);
  $('vine-make-play').addEventListener('click', playDraft);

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
    if (saved.first === null) {
      if (saved.trail.length > 0) return false;
    } else {
      const now = replay(saved.board, saved.first, saved.trail);
      if (!now.ok || now.over) return false;
    }
    if (![saved.chose, saved.assigned, saved.rematch, saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean')) return false;
    if (![saved.moveCount, saved.refuseCount, saved.toolCount, saved.replayCount, saved.copyCount].every(count)) return false;
    if (!(saved.firstMove === null || count(saved.firstMove))) return false;
    return saved.winner === null && WINNERS.includes(saved.winner);
  }

  /** 하던 판과 공책의 작은 그림: 지금까지 둔 모습 */
  function resumeView(saved) {
    const first = saved.first ?? 'kid';
    const now = replay(saved.board, first, saved.first !== null ? saved.trail : []);
    return { w: saved.board.w, h: saved.board.h, stones: saved.board.stones, leaves: leavesOf(saved.board, now), small: true };
  }

  /** 판의 풀이(판을 두는 동안의 위 끝만큼 따진다. 다 따지지 못한 쪽은 null이고, 그러면 그 자리에 기대는 말을 하지 않는다) */
  const solveRound = (round) => solutionOf(round.board, { budget: PLAY_BUDGET });

  return {
    id: FORMAT,
    T,
    padId: 'vine-pad',
    makeId: 'make-vine',
    // 판이 6×6까지 커서 위아래로 길다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-vine-sample', blank: 'home-vine-blank', ask: 'home-vine-ask', play: 'home-vine-play', pick: 'home-vine-pick', make: 'home-vine-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    /** 새 판에서 이 형식이 맡는 값 */
    begin({ level, custom, board }) {
      const start = preset;
      preset = null;
      const mode = custom ? 'made' : rungOf(level).mode;
      const order = custom ? 'choose' : rungOf(level).order;
      // 아이가 먼저 둘지: 단계가 정했으면 그대로, 고르는 판이면 아직 모른다. 자리를 바꿔 다시 두는 판은 앞 판과 반대다
      const first = start !== null ? start.first : order === 'first' ? 'kid' : order === 'second' ? 'teacher' : null;
      return {
        mode,
        board: copyBoard(board), // 판: 가로와 세로의 칸 수, 차례의 규칙, 돌, 처음 모습의 두 덩굴
        first, // 먼저 두는 사람('kid' | 'teacher'). 아직 고르지 않았으면 null
        chose: start === null && first === null, // 아이가 먼저 둘지 고르는 판인가
        assigned: start === null && first !== null, // 단계가 아이의 차례를 정해 준 판인가
        trail: [], // 적은 칸들(처음부터 차례대로. 누가 적었는지는 차례의 규칙대로 다시 두며 정한다)
        winner: null, // 'kid' | 'teacher' | 'tie'. 끝나지 않았으면 null
        kidMax: null, // 끝났을 때 가장 큰 내 수와 가장 큰 선생님 수
        teacherMax: null,
        firstMove: null, // 아이가 처음 적은 칸(어디로 뻗을까에서 이기는 칸이었는지 본다)
        copyCount: 0, // 선생님이 방금 적은 칸을 반 바퀴 돌린 칸에 아이가 적은 수(기록만 한다)
        rematch: start !== null, // 자리를 바꿔서 다시 두는 판인가
        rematchOf: start?.rematchOf ?? null, // 그렇다면 바로 앞 판의 번호
        toolOn: false, // 지금 "반 바퀴 돌린 칸 보기"를 켜 두었는가
        toolShown: false, // 한 번이라도 켰는가
        toolCount: 0, // 켠 수
        moveCount: 0, // 아이가 적은 수
        refuseCount: 0, // 적을 수 없는 칸을 누른 수(틀린 답이 아니다)
        replayCount: 0, // "방금 판 다시 보기"를 연 수
      };
    },
    solve: solveRound,
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      try {
        return validSaved(saved);
      } catch {
        return false;
      }
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 도구, 끝난 뒤의 단추 둘)을 보이거나 감춘다. 게임이라 무르기와 처음으로가 없다. */
    showParts(on) {
      $('vine-board').hidden = !on;
      $('vine-count').hidden = !on;
      $('vine-tool').hidden = !on;
      if (on) {
        $('undo').hidden = true;
        $('reset').hidden = true;
      } else {
        $('vine-swap').hidden = true;
        $('vine-replay').hidden = true;
        clearTimer();
      }
    },
    enter: forget,
    draw,
    ended: forget,
    ruleLine: (round) => T.rules[ruleKey(round)],
    hints: (round) => T.hints[round.custom ? 'made' : round.mode],
    touched: (round) => round.trail.length > 0 || round.answers.length > 0 || round.toolCount > 0 || round.refuseCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const now = nowOf(round);
      return { mode: round.mode, first: round.first, turns: round.trail.length, cells: now.cells.join(','), kidMax: now.kidMax, teacherMax: now.teacherMax, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 같은 규칙에서 빈칸이 더 적고 같은 꼴(누가 이기는가)인 판 */
    smaller: (round, turn) => smallerVine({ mode: round.custom ? 'made' : round.mode, board: round.board }, turn),
    record(round, solution) {
      const chosen = ready(round);
      const first = firstOf(round);
      const now = nowOf(round);
      const seat = chosen ? seatOutcome(solution.seats, first === 'kid' ? 'first' : 'second') : null;
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        // 질문 힌트와 "반 바퀴 돌린 칸 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 내가 먼저 둘 때와 나중에 둘 때 둘 다 잘 두면 아이 쪽에서 본 값(1 이김, 0 비김, -1 짐. 모르면 null)
        solution: { possible: true, seats: solution.seats, move: solution.move },
        first: round.first,
        chose: round.chose,
        assigned: round.assigned,
        // 아이의 자리가 잘 두면 이기는 자리였는가(아직 정하지 않았거나 다 따지지 못했으면 null)
        choseWinner: seat === null ? null : seat === 'win',
        seat,
        winner: round.winner,
        kidMax: now.kidMax,
        teacherMax: now.teacherMax,
        // 적은 수의 차례(누가, 어느 칸에, 어떤 수를)
        moves: now.grown.map((item) => ({ by: item.by, cell: item.cell, value: item.value })),
        moveCount: round.moveCount,
        refuseCount: round.refuseCount,
        firstMove: round.firstMove,
        // 어디로 뻗을까: 처음 적은 칸이 이기는 칸이 아니었으면 1(수준 맞추기가 보는 틀린 답의 수)
        wrongCount: round.mode === 'grow' && round.firstMove !== null && solution.move !== null && round.firstMove !== solution.move ? 1 : 0,
        copyCount: round.copyCount,
        // 아이가 지킬 수 있던 결과를 놓친 수(몇 번째 수인지). 위 끝 안에서 다 따지지 못했으면 null
        slips: chosen && solution.complete ? slipsOf(round.board, first, round.trail, { budget: PLAY_BUDGET }) : null,
        rematch: round.rematch,
        rematchOf: round.rematchOf,
        replayCount: round.replayCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo() {},
    reset() {},
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawVine(root, { w: board.w, h: board.h, stones: board.stones, leaves: stemsOf(board), small: true });
    },
    drawBlank(root) {
      drawVine(root, { w: BLANK.w, h: BLANK.h, stones: BLANK.stones, leaves: stemsOf(BLANK), small: true });
    },
    drawResume(root, saved) {
      drawVine(root, resumeView(saved));
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나(풀이는 따지지 않는다) */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawVine(root, { w: BLANK.w, h: BLANK.h, stones: BLANK.stones, leaves: stemsOf(BLANK), small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawVine(root, { w: board.w, h: board.h, stones: board.stones, leaves: stemsOf(board), small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
