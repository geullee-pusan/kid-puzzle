// 거스름돈: 판 화면에서 이 형식이 맡는 부분(판, 거스름돈 고르기, 먼저 낼지 고르기, 선생님이 내는 차례, 주고받은 것, 혼자 하는 판의 해 본 기록,
// "끝까지 세어 보기", 끝났을 때 하는 말, 다시 보기와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/change.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판의 종류(mode)
//   game  선생님과 내기(1단계). 먼저 낼 쪽은 판이 정한다
//   solo  한 닢으로 몇 번 버틸까?(2단계). 혼자 지갑이 빌 때까지 낸다. 가장 많이 낸 횟수에 닿으면 끝난다.
//         모자라게 끝나면 낸 횟수를 사실로 말하고(틀렸다고 하지 않는다. wrongCount에만), 같은 동전으로 다시 해 볼 수 있다. 무르기와 처음으로가 있다
//   side  먼저 낼까, 나중에 낼까?(3단계). 내기 전에 고른다
//   bare  1원이 없는 가게(4단계). long 큰 지갑(5단계). 먼저 낼 쪽은 판이 정한다
//   made  직접 만든 판. 먼저 낼 쪽은 만들 때 정했다
// 내 차례에는 내 지갑의 동전 무더기를 눌러 낼 동전을 고르고, 오른쪽 칸에서 받을 거스름돈을 동전 단추로 하나씩 담은 뒤(담은 칩을 누르면 하나 빠진다)
// "이렇게 내기"를 누른다. 낸 동전보다 많거나 같게 담으려 하면 담지 않고 그 사실을 판 아래에 적는다.
// 선생님은 자기 차례에 잠깐 뜸을 들이고 낸다. 앞으로 낼 수 있는 횟수가 가장 많이 남는 것을 낸다(이길 수 있으면 이기고, 질 때는 가장 오래 버틴다).
// 선생님의 수는 (단계, 판 번호, 먼저 내는 쪽, 지금까지 낸 것들)로 정해진다. 그래서 나갔다가 돌아와도 같은 것을 낸다.
// 판이 끝나면 누구 지갑이 먼저 비었는지, 누가 이겼는지를 사실로만 말한다. 몇 번 이기고 졌는지는 세어 보여 주지 않는다.
import T from '../content/change.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, kindOf, nextSeed, rungOf, solutionOf } from '../core/change-ladder.js';
import {
  ALL_KINDS,
  COINS,
  LIMITS,
  SIDES,
  WHY_AFTER,
  bareSeen,
  checkBoard,
  copyBoard,
  finishedCount,
  kindsOk,
  lastOf,
  lossesOf,
  lostStreak,
  moveShape,
  otherSide,
  replay,
  seatOutcome,
  slipsOf,
  solve,
  sorted,
  staminaTable,
  sumOf,
  teacherMove,
  whyOpen,
} from '../core/change.js';
import { smallerChange } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { boardCard, drawBoard, drawChooser, drawLines, tableCard } from '../ui/change-board.js';

const FORMAT = 'change';
const MODES = ['game', 'solo', 'side', 'bare', 'long', 'made'];
/** 선생님이 내기 전에 뜸을 들이는 시간(밀리초, 임시) */
const THINK_MS = 900;
/** 연달아 이만큼 지면 자리를 바꿔 보기를 권한다(임시) */
const SWAP_INVITE_AFTER = 2;
/** 처음 화면과 "만들기" 목록에 그리는 빈 판 */
const BLANK = { kinds: [...ALL_KINDS], kid: [10], teacher: [5, 5], first: 'kid', solo: false };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { kinds: [...ALL_KINDS], kid: [5, 2], teacher: [5, 1, 1], first: 'kid', solo: false };

const count = (value) => Number.isInteger(value) && value >= 0;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createChange(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 사실. 다음에 무엇을 누르면 지운다
  let timer = null; // 선생님이 뜸을 들이는 중이면 그 타이머
  let picked = null; // 낼 동전으로 고른 것(금액) 또는 null
  let back = []; // 받으려고 담은 거스름돈(큰 것부터)
  let preset = null; // 자리를 바꿔서 다시 할 때, 새 판에 미리 정해 줄 것 { first, rematchOf }
  let draft = null; // 직접 만들기에서 만드는 판

  const ready = (round) => round.first !== null;
  const firstOf = (round) => round.first ?? 'kid';
  const ruleKey = (round) => (round.custom ? 'made' : round.mode);
  const sumLine = (coins) => fill(T.sum, { k: sumOf(coins) });
  const payLine = (move) => fill(T.pay[move.side], { k: move.pay, n: sumOf(move.back) });

  /** 판과 낸 것들로 그릴 것(보기만 하는 그림) */
  function viewOf(board, trail, first, more = {}) {
    const now = replay(board, trail, first);
    const last = now.moves.at(-1) ?? null;
    return {
      kinds: board.kinds,
      solo: board.solo,
      kid: now.kid,
      teacher: now.teacher,
      names: T.names,
      sumLine,
      emptyLine: T.empty,
      noneLine: T.none,
      shop: board.kinds,
      shopLine: T.shop,
      flow: last ? { side: last.side, pay: last.pay, back: last.back } : null,
      counterNote: last ? T.counter[last.side] : T.counter[board.solo ? 'solo-start' : 'start'],
      ...more,
    };
  }

  /** 도구가 보여 주는 사실: 지갑마다 앞으로 많아야 낼 수 있는 횟수와 동전 한 닢마다의 횟수 */
  function toolOf(board, kid, teacher) {
    return { last: { kid: lastOf(kid, board.kinds), teacher: lastOf(teacher, board.kinds) }, each: staminaTable(board.kinds), lastLine: (k) => fill(T.tool.last, { k }), eachLine: (k) => fill(T.tool.each, { k }) };
  }

  /** 대본의 그림 하나(판 고르기와 "왜 그럴까?"): 낸 것들을 그대로 따라간 모습 */
  function figureView(item) {
    const first = item.board.first ?? 'kid';
    const view = viewOf(item.board, item.trail ?? [], first);
    if (!(item.trail?.length > 0)) view.counter = false;
    if (item.each || item.last) {
      const tool = toolOf(item.board, view.kid, view.teacher);
      if (item.each) Object.assign(view, { each: tool.each, eachLine: tool.eachLine });
      if (item.last) Object.assign(view, { last: tool.last, lastLine: tool.lastLine });
    }
    return view;
  }

  function clearTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function forget() {
    flash = null;
    picked = null;
    back = [];
    clearTimer();
  }

  // ---- 판 ----
  function statusOf(round, now) {
    if (!ready(round)) return T.status.choose;
    if (now.over) return round.board.solo ? T.status['solo-over'] : T.status[now.winner === 'kid' ? 'kid-won' : 'teacher-won'];
    if (now.next !== 'kid') return T.status['teacher-turn'];
    return T.status[picked === null ? 'pick-coin' : 'pick-back'];
  }

  function draw() {
    const { round } = frame;
    const { board } = round;
    const first = firstOf(round);
    const trail = ready(round) ? round.trail : [];
    const now = replay(board, trail, first);
    const playing = !round.done;
    const live = ready(round) && !now.over && playing;
    const mine = live && now.next === 'kid';
    if (!mine || (picked !== null && !now.kid.includes(picked))) {
      picked = null;
      back = [];
    }

    const view = viewOf(board, trail, first, {
      picked: { kid: picked },
      onPile: mine ? { kid: tapCoin } : {},
      label: (side, coin, n) => fill(T.labels[`pile-${side}`], { k: coin, n }),
    });
    if (picked !== null) Object.assign(view, { flow: { side: 'kid', pay: picked, back }, counterNote: T.counter.choosing });
    if (round.lastOn && playing) Object.assign(view, toolOf(board, now.kid, now.teacher));
    drawBoard($('change-board'), view);
    $('change-status').textContent = flash ?? statusOf(round, now);
    $('change-mine').textContent = String(now.moves.filter((move) => move.side === 'kid').length);
    $('change-theirs').textContent = String(now.moves.filter((move) => move.side === 'teacher').length);
    $('change-theirs-box').hidden = board.solo;

    // 오른쪽 칸: 먼저 낼지 → 차례 → 거스름돈 고르기 → 주고받은 것(혼자 하는 판은 해 본 기록)
    $('change-order').hidden = !(playing && !ready(round));
    $('change-first-line').hidden = !ready(round);
    if (ready(round)) $('change-first-line').textContent = T.firsts[board.solo ? 'solo' : round.first];
    $('change-turn-box').hidden = !live || board.solo;
    if (live) $('change-turn').textContent = T.turn[mine ? 'kid' : 'teacher'];
    $('change-back-box').hidden = !(mine && picked !== null);
    if (mine && picked !== null) drawBackBox(board);
    $('change-again').hidden = !(board.solo && playing && now.over);
    const lines = now.moves.map(payLine);
    $('change-log-box').hidden = board.solo || lines.length === 0;
    if (!board.solo) drawLines($('change-log'), lines);
    $('change-tries-box').hidden = !board.solo || round.runs.length === 0;
    if (board.solo) drawLines($('change-tries'), round.runs.map((k) => fill(T.tries, { k })));

    // 도구: 처음 켜면 힌트 하나로 센다. 끝난 판에서는 누를 수 없다
    $('change-last').textContent = T.tool[round.lastOn && playing ? 'on' : 'off'];
    $('change-last').setAttribute('aria-pressed', String(Boolean(round.lastOn && playing)));
    $('change-last').disabled = !playing;

    // 무르기와 처음으로는 혼자 하는 판에만 있다
    if (board.solo) {
      $('undo').disabled = !playing || round.trail.length === 0;
      $('reset').disabled = !playing || round.trail.length === 0;
    }

    // 끝난 뒤 고르기에 게임만의 것 둘을 더한다. 진 판 뒤에는 "자리를 바꿔서 다시 하기"를 맨 위에 둔다.
    // 작은 판을 끝낸 뒤에는 틀의 두 단추(원래 판으로 돌아가기, 작은 판 하나 더)만 나온다. 혼자 하는 판에는 없다.
    const done = round.done && !round.side && !board.solo;
    const lost = done && round.winner === 'teacher';
    $('change-swap').hidden = !(done && ready(round) && round.winner !== null);
    $('change-replay').hidden = !(done && round.trail.length > 0);
    $('change-swap').classList.toggle('primary', lost);
    if (done) {
      $(lost ? 'after-same' : 'after-make').before($('change-swap'), $('change-replay'));
      // 어느 자리가 이기는 자리인지는 자리를 바꿔 해 보며 알아낸다. 게임이 끝난 뒤에는 풀이 단추를 두지 않는다.
      $('after-solution').hidden = true;
    }
    frame.showWhy();
    wait();
  }

  /** 오른쪽 칸의 거스름돈 고르기: 받을 수 있는 동전(낸 동전보다 작은 가게의 동전)과 담은 동전, 받는 금액 */
  function drawBackBox(board) {
    const kinds = board.kinds.filter((coin) => coin < picked).sort((a, b) => b - a);
    drawChooser($('change-chooser'), {
      kinds,
      back,
      onAdd: addBack,
      onTake: takeBack,
      addLabel: (coin) => fill(T.labels.take, { k: coin }),
      takeLabel: (coin, n) => fill(T.labels.drop, { k: coin, n }),
    });
    $('change-back-line').textContent = fill(T.chooser.line, { k: picked, n: sumOf(back) });
  }

  /** 선생님 차례면 잠깐 뜸을 들인 뒤에 내게 한다. 그사이 판이 바뀌었으면 내지 않는다. */
  function wait() {
    clearTimer();
    const { round } = frame;
    if (!round || round.done || !ready(round) || round.board.solo) return;
    const first = firstOf(round);
    const now = replay(round.board, round.trail, first);
    if (now.over || now.next !== 'teacher') return;
    const turns = round.trail.length;
    timer = setTimeout(() => {
      timer = null;
      if (frame.round !== round || round.trail.length !== turns || round.done) return;
      // 직접 만든 판과 작은 판에는 판 번호가 없다.
      const numbered = !round.custom && !round.side;
      const move = teacherMove(round.board, round.trail, { level: numbered ? round.level : null, seed: numbered ? round.seed : null, first });
      if (move !== null) play('teacher', move);
    }, THINK_MS);
  }

  /** 한 번 낸다. 차례가 아닌 쪽의 것과 낼 수 없는 것은 내지 않는다. */
  function play(who, move) {
    const { round, solution } = frame;
    if (!ready(round) || round.done) return;
    const first = firstOf(round);
    const before = replay(round.board, round.trail, first);
    if (before.over || before.next !== who) return;
    const next = { pay: move.pay, back: sorted(move.back) };
    const after = replay(round.board, [...round.trail, next], first);
    if (!after.ok) return;
    round.trail = [...round.trail, next];
    flash = null;
    picked = null;
    back = [];
    frame.note('move', { by: who, pay: next.pay, back: next.back, turn: round.trail.length });
    if (after.over && round.board.solo) {
      // 지갑이 비었다: 가장 많이 낸 횟수에 닿았으면 끝, 아니면 그 사실을 말하고 다시 해 볼 수 있게 한다
      round.runs = [...round.runs, after.count];
      frame.note('run', { count: after.count, most: solution.most });
      if (after.count === solution.most) {
        frame.finish('solved');
        return;
      }
      round.wrongCount += 1;
      draw();
      frame.persist();
      frame.say(fill(T.play['solo-short'], { k: after.count }));
      return;
    }
    if (after.over) {
      // 지갑이 먼저 빈 쪽이 졌다. 이긴 판도 진 판도 "끝까지 둔 판"으로 끝낸다.
      round.winner = after.winner;
      frame.note('over', { winner: round.winner, kid: after.kid, teacher: after.teacher });
      frame.finish('solved');
      return;
    }
    // 선생님이 낸 것은 판의 계산대와 오른쪽 칸의 주고받은 것에만 적는다(말로 하면 판마다 여러 번 되풀이된다).
    draw();
    frame.persist();
  }

  /** 지금 내 차례에 동전을 고를 수 있는가 */
  function myTurn() {
    const { round } = frame;
    if (!round || round.done || !ready(round)) return null;
    const now = replay(round.board, round.trail, firstOf(round));
    return now.over || now.next !== 'kid' ? null : now;
  }

  /** 내 지갑의 무더기를 눌렀다: 낼 동전으로 고른다. 고른 것을 다시 누르면 놓는다. 다른 것을 누르면 바꿔 고른다 */
  function tapCoin(coin) {
    const now = myTurn();
    if (!now || !now.kid.includes(coin)) return;
    picked = picked === coin ? null : coin;
    back = [];
    flash = null;
    draw();
  }

  /** 거스름돈 하나를 더 담는다. 낸 동전보다 적어야 하므로 넘치면 담지 않고 까닭을 적는다 */
  function addBack(coin) {
    const { round } = frame;
    if (!myTurn() || picked === null) return;
    if (sumOf(back) + coin >= picked) {
      round.refuseCount += 1;
      frame.note('refuse', { pay: picked, back: [...back], add: coin });
      flash = T.status['too-much'];
      draw();
      frame.persist();
      return;
    }
    back = sorted([...back, coin]);
    flash = null;
    draw();
  }

  /** 담은 거스름돈 하나를 뺀다 */
  function takeBack(coin) {
    const at = back.indexOf(coin);
    if (at < 0) return;
    back = back.filter((_, index) => index !== at);
    flash = null;
    draw();
  }

  /** "이렇게 내기" */
  function payNow() {
    if (!myTurn() || picked === null) return;
    play('kid', { pay: picked, back });
  }

  /** "먼저 낼래요" / "나중에 낼래요". 이 고르기가 이 판의 답이다(화면에서는 맞았는지 알리지 않는다). */
  function chooseOrder(order) {
    const { round, solution } = frame;
    if (!round || round.done || ready(round)) return;
    round.first = order === 'first' ? 'kid' : 'teacher';
    // correct: 잘 내면 이기는 자리를 골랐는가. 화면에서는 알리지 않는다(해 보면 알게 된다).
    const correct = seatOutcome(solution, round.first) === 'win';
    round.answers.push({ t: frame.stamp(), answer: order, correct });
    frame.note('pick-order', { order, correct });
    draw();
    frame.persist();
    frame.say(T.play[`order-${order}`]);
  }

  /** 끝까지 세어 보기: 켜고 끈다. 처음 켜면 힌트 하나로 센다 */
  function toggleLast() {
    const { round } = frame;
    if (!round || round.done) return;
    round.lastOn = !round.lastOn;
    if (round.lastOn) {
      round.lastShown = true;
      round.lastCount += 1;
    }
    frame.note('last-tool', { on: round.lastOn });
    draw();
    frame.persist();
  }

  // ---- 혼자 하는 판: 무르기, 처음으로, 다시 해 보기 ----
  function undo() {
    const { round } = frame;
    if (!round || round.done || !round.board.solo || round.trail.length === 0) return;
    round.trail = round.trail.slice(0, -1);
    round.undoCount += 1;
    forget();
    frame.note('undo');
    draw();
    frame.persist();
    // 앞에서 한 말(몇 번 냈어요)은 이제 맞지 않을 수 있으니 덮는다.
    frame.say(T.play.undo);
  }

  function restart(kind) {
    const { round } = frame;
    if (!round || round.done || !round.board.solo || round.trail.length === 0) return;
    round.trail = [];
    if (kind === 'again') round.againCount += 1;
    else round.resetCount += 1;
    forget();
    frame.note(kind);
    draw();
    frame.persist();
    frame.say(T.play[kind]);
  }

  // ---- 끝난 뒤: 자리를 바꿔서 다시 하기, 방금 판 다시 보기 ----

  /** 자리를 바꾼 판: 내 지갑과 선생님 지갑을 바꾸고, 판이 정한 먼저 내는 쪽도 바꾼다 */
  const swapped = (board) => ({ ...copyBoard(board), kid: [...board.teacher], teacher: [...board.kid], first: board.first === null ? null : otherSide(board.first) });

  function rematch() {
    const { round } = frame;
    if (!round || !round.done || !ready(round) || round.board.solo) return;
    const next = { first: otherSide(round.first), rematchOf: round.id };
    const start = { level: round.level, seed: round.seed, small: round.small, custom: round.custom, board: swapped(round.board) };
    frame.chooseAfter('swap', () => {
      preset = next;
      frame.startRound(FORMAT, start);
      frame.say(T.play.rematch);
    });
  }

  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 방금 낸 것들을 한 번씩 넘겨 본다. 누가 무엇을 내고 얼마를 받았는지를 그림과 말로 보인다. */
  function replayPages(round) {
    const first = firstOf(round);
    const total = round.trail.length;
    const moves = replay(round.board, round.trail, first).moves;
    return Array.from({ length: total + 1 }, (_, turns) => {
      const trail = round.trail.slice(0, turns);
      const move = turns === 0 ? null : moves[turns - 1];
      const parts = [turns === 0 ? T.replay.start : `${fill(T.replay.turn, { no: ordinal(turns) })} ${payLine(move)}`];
      if (turns === total && round.winner !== null) parts.push(T.replay.last);
      const note = turns === 0 ? T.replay['note-start'] : T.replay[`note-${move.side}`];
      return {
        say: parts.join(' '),
        // 그림은 종이를 넘길 때 그린다.
        get nodes() {
          const view = viewOf(round.board, trail, first);
          if (turns === 0) view.counter = false;
          return [rowOf([boardCard(view, note, { big: true })])];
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

  /** 끝났을 때 하는 말: 누구 지갑이 먼저 비었고 누가 이겼는지(혼자 하는 판은 낸 횟수)를 사실로 말한다. 덧붙이는 말은 하나만 한다. */
  function rightLine(round, solution) {
    const records = frame.records();
    const opened = !round.side && finishedCount(records) === WHY_AFTER;
    if (round.board.solo) {
      const parts = [fill(T.right.solo, { k: solution.most })];
      if (opened) parts.push(T.right['why-invite']);
      return parts;
    }
    const parts = [T.right[round.winner]];
    // 작은 판을 끝냈을 때는 덧붙이지 않는다(끝난 뒤에 고를 것이 다르다).
    if (round.side) return parts;
    const seat = seatOutcome(solution, round.first);
    // 이 판으로 "왜 그럴까?"가 열렸으면 알려 준다.
    if (opened) parts.push(T.right['why-invite']);
    // 아이의 자리가 끝까지 잘 내면 이기는 자리였는데 졌으면 그 사실을 말한다.
    else if (seat === 'win' && round.winner !== 'kid') parts.push(T.right['could-win']);
    // 연달아 졌으면 자리를 바꿔 볼 수 있다고 알려 준다. 몇 번 졌는지는 말하지 않는다.
    else if (round.winner === 'teacher' && lostStreak(records) >= SWAP_INVITE_AFTER) parts.push(T.right['swap-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----

  /** 가게의 동전마다 한 닢으로 낼 수 있는 가장 많은 횟수의 표(풀이 프로그램이 센다) */
  function staminaCard(kinds, note) {
    const W = T.whyNotes;
    const table = staminaTable(kinds);
    return tableCard(
      [W['head-coin'], W['head-turns']],
      kinds.map((coin) => ({ coin, cells: [fill(W.cell, { k: table[coin] })] })),
      W[note],
    );
  }

  /**
   * "왜 그럴까?": 1원과 2원 → 동전마다의 횟수 표 → 지갑은 더하면 된다 → 같으면 먼저 내는 쪽이 먼저 빈다 → (1원이 없는 가게의 표) → 이름과 식.
   * 판을 두 판 끝까지 한 뒤에 열린다(임시). 1원이 없는 가게의 장은 그 가게의 판을 끝까지 한 뒤에만 나온다.
   */
  function whyPages() {
    const records = frame.records();
    if (!whyOpen(records)) return null;
    const bare = bareSeen(records);
    return T.why
      .filter((slide) => !slide.bare || bare)
      .map((slide) => ({
        say: slide.say,
        // 그림은 종이를 펼칠 때 그린다(단추를 보일지 따질 때마다 그리지 않는다).
        get nodes() {
          if (slide.table) return [rowOf([staminaCard(slide.table.kinds, slide.table.note)])];
          return [rowOf(slide.figures.map((item) => boardCard(figureView(item), item.note, { big: slide.figures.length === 1 })))];
        },
      }));
  }

  /** 먼저 내는 쪽부터 둘 다 잘 내면 어떻게 끝나는지의 말(아이 쪽에서 본 끝과 내는 횟수, 두 지갑의 횟수) */
  function endLine(first, solution) {
    return [T.solution[`${first}-${solution[first]}`], fill(T.solution.plies, { k: solution.plies[first] }), fill(T.solution.lasts, { k: solution.last.kid, n: solution.last.teacher })].join(' ');
  }

  /** 풀이: 혼자 하는 판은 많아야 낼 수 있는 횟수, 게임은 먼저 내는 쪽마다 둘 다 잘 내면 어떻게 끝나는지 */
  function solutionPages(round, solution) {
    const { board } = round;
    const card = () => {
      const view = viewOf(board, [], firstOf(round), { counter: false, ...toolOf(board, board.kid, board.teacher) });
      return [rowOf([boardCard(view, T.solution.note, { big: true })])];
    };
    if (board.solo) return [{ say: fill(T.solution.solo, { k: solution.most }), get nodes() { return card(); } }];
    const firsts = board.first !== null ? [board.first] : round.first ? [round.first, otherSide(round.first)] : SIDES;
    return firsts.map((first) => ({ say: endLine(first, solution), get nodes() { return card(); } }));
  }

  // ---- 직접 만들기: 가게의 동전, 두 지갑, 먼저 낼 사람을 정한다 ----
  function draftOk(saved) {
    if (!saved || typeof saved !== 'object' || !kindsOk(saved.kinds) || !SIDES.includes(saved.first)) return false;
    return SIDES.every((side) => Array.isArray(saved[side]) && saved[side].length <= LIMITS.coins && saved[side].every((coin) => saved.kinds.includes(coin)));
  }

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    // 빈 지갑이 있는 판도 만들던 판으로는 그대로 읽는다(다 만들기 전일 수 있다)
    const ok = draftOk(saved);
    const from = ok ? saved : FIRST_DRAFT;
    return { kinds: [...from.kinds], kid: sorted(from.kid), teacher: sorted(from.teacher), first: from.first, solo: false };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    $('change-make-result').textContent = '';
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  /** 만드는 판의 모습: 쓸 수 있는 판이면 null, 아니면 고칠 것 하나 */
  function draftProblem(board) {
    return checkBoard(board) === null ? null : T.make.check.empty;
  }

  function drawMake() {
    for (const button of $('change-make-kinds').querySelectorAll('button')) button.setAttribute('aria-pressed', String(draft.kinds.includes(Number(button.dataset.coin))));
    for (const side of SIDES) $(`change-make-first-${side}`).setAttribute('aria-pressed', String(draft.first === side));
    $('change-make-placing').textContent = draftProblem(draft) ?? T.make.placing;
    drawBoard($('change-make-board'), {
      kinds: draft.kinds,
      solo: false,
      kid: draft.kid,
      teacher: draft.teacher,
      names: T.names,
      sumLine,
      emptyLine: T.empty,
      counter: false,
      onPile: { kid: (coin) => removeCoin('kid', coin), teacher: (coin) => removeCoin('teacher', coin) },
      label: (side, coin, n) => fill(T.labels[`pile-${side}`], { k: coin, n }),
      onAdd: { kid: (coin) => addCoin('kid', coin), teacher: (coin) => addCoin('teacher', coin) },
      addLabel: (side, coin) => fill(T.labels[`add-${side}`], { k: coin }),
    });
  }

  function changeDraft(next) {
    draft = next;
    // 선생님이 앞의 판에 한 대답이 남아 있으면, 판이 바뀌었다는 짧은 말로 덮는다(바뀐 판의 대답이 아니다).
    if ($('change-make-result').textContent !== '') frame.talkers.make.say(T.make.changed);
    $('change-make-result').textContent = '';
    log.saveDraft(draft, FORMAT);
    drawMake();
  }

  function addCoin(side, coin) {
    if (draft[side].length >= LIMITS.coins) {
      frame.talkers.make.say(T.make.full);
      return;
    }
    changeDraft({ ...copyBoard(draft), [side]: sorted([...draft[side], coin]) });
  }

  function removeCoin(side, coin) {
    const at = draft[side].indexOf(coin);
    if (at < 0) return;
    changeDraft({ ...copyBoard(draft), [side]: draft[side].filter((_, index) => index !== at) });
  }

  /** 가게의 동전 한 가지를 넣거나 뺀다. 빼면 두 지갑에서도 그 동전이 빠진다. 한 가지는 남겨 둔다 */
  function toggleKind(coin) {
    const has = draft.kinds.includes(coin);
    if (has && draft.kinds.length === 1) {
      frame.talkers.make.say(T.make.check.kinds);
      return;
    }
    const kinds = has ? draft.kinds.filter((kind) => kind !== coin) : COINS.filter((kind) => kind === coin || draft.kinds.includes(kind));
    changeDraft({ ...copyBoard(draft), kinds, kid: draft.kid.filter((item) => kinds.includes(item)), teacher: draft.teacher.filter((item) => kinds.includes(item)) });
  }

  /** 아이가 만든 판을 풀이 프로그램으로 풀어서, 둘 다 잘 내면 어떻게 끝나는지 알려 준다. */
  function solveDraft() {
    const problem = draftProblem(draft);
    if (problem !== null) {
      $('change-make-result').textContent = problem;
      frame.talkers.make.say(problem);
      return;
    }
    const board = copyBoard(draft);
    const result = solve(board);
    const line = endLine(board.first, result);
    $('change-make-result').textContent = line;
    const now = new Date().toISOString();
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: now,
      endedAt: now,
      board,
      solution: { possible: true, solo: false, kid: result.kid, teacher: result.teacher, plies: result.plies, last: result.last, value: result.value },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판). 쓸 수 없는 판이면 null */
  function madeBoard() {
    return draft && checkBoard(draft) === null ? copyBoard(draft) : null;
  }

  function playDraft() {
    const board = madeBoard();
    if (!board) {
      const problem = draftProblem(draft);
      $('change-make-result').textContent = problem;
      frame.talkers.make.say(problem);
      return;
    }
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('change-first').addEventListener('click', () => chooseOrder('first'));
  $('change-second').addEventListener('click', () => chooseOrder('second'));
  $('change-pay').addEventListener('click', payNow);
  $('change-again').addEventListener('click', () => restart('again'));
  $('change-last').addEventListener('click', toggleLast);
  $('change-swap').addEventListener('click', rematch);
  $('change-replay').addEventListener('click', openReplay);
  $('change-make-kinds').addEventListener('click', (event) => {
    const coin = Number(event.target.closest('button')?.dataset.coin);
    if (COINS.includes(coin)) toggleKind(coin);
  });
  for (const side of SIDES) $(`change-make-first-${side}`).addEventListener('click', () => changeDraft({ ...copyBoard(draft), first: side }));
  $('change-make-solve').addEventListener('click', solveDraft);
  $('change-make-play').addEventListener('click', playDraft);

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  function levelOk(saved) {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  }

  function validSaved(saved) {
    if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
    if (!(saved.first === null || SIDES.includes(saved.first))) return false;
    if (!Array.isArray(saved.trail) || !saved.trail.every(moveShape)) return false;
    // 차례를 정하기 전에는 낸 것이 없다. 끝난 게임은 하던 판이 아니다(혼자 하는 판은 지갑이 빈 채로 다시 해 보기를 기다릴 수 있다).
    if (saved.first === null) {
      if (saved.trail.length > 0 || saved.board.solo) return false;
    } else {
      const now = replay(saved.board, saved.trail, saved.first);
      if (!now.ok || (now.over && !saved.board.solo)) return false;
    }
    if (!Array.isArray(saved.runs) || !saved.runs.every(count)) return false;
    if (![saved.chose, saved.assigned, saved.rematch, saved.lastOn, saved.lastShown].every((value) => typeof value === 'boolean')) return false;
    if (![saved.lastCount, saved.wrongCount, saved.refuseCount, saved.undoCount, saved.resetCount, saved.againCount, saved.replayCount].every(count)) return false;
    return saved.winner === null;
  }

  /** 하던 판과 공책의 작은 그림: 지금까지 낸 모습 */
  function resumeView(saved) {
    const first = saved.first ?? 'kid';
    return viewOf(saved.board, saved.first === null ? [] : saved.trail, first, { small: true });
  }

  return {
    id: FORMAT,
    T,
    padId: 'change-pad',
    makeId: 'make-change',
    homeIds: { sample: 'home-change-sample', blank: 'home-change-blank', ask: 'home-change-ask', play: 'home-change-play', pick: 'home-change-pick', make: 'home-change-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },
    // 판이 위아래로 길어서(선생님 지갑 위, 계산대, 내 지갑 아래) 규칙 글은 왼쪽 칸 맨 위에 둔다.
    ruleAside: true,

    /** 새 판에서 이 형식이 맡는 값 */
    begin({ level, custom, board }) {
      const start = preset;
      preset = null;
      const first = board.solo ? 'kid' : start !== null ? start.first : board.first;
      return {
        mode: custom ? 'made' : rungOf(level).mode,
        board: copyBoard(board), // 판: 가게의 동전, 두 지갑, 판이 정한 먼저 내는 쪽, 혼자 하는 판인가
        first, // 먼저 내는 쪽('kid' | 'teacher'). 아직 고르지 않았으면 null
        chose: start === null && first === null, // 아이가 먼저 낼지 고르는 판인가
        assigned: !board.solo && start === null && first !== null, // 판이 아이의 차례를 정해 준 판인가
        trail: [], // 낸 것들({ pay, back }. 먼저 내는 쪽부터 번갈아. 혼자 하는 판은 지금 해 보는 것)
        winner: null, // 'kid' | 'teacher'. 끝나지 않았거나 혼자 하는 판이면 null
        runs: [], // 혼자 하는 판: 지갑이 빌 때까지 해 본 것마다 낸 횟수
        rematch: start !== null, // 자리를 바꿔서 다시 하는 판인가
        rematchOf: start?.rematchOf ?? null, // 그렇다면 바로 앞 판의 번호
        lastOn: false, // 지금 "끝까지 세어 보기"를 켜 두었는가
        lastShown: false, // 한 번이라도 켰는가
        lastCount: 0, // 켠 수
        wrongCount: 0, // 혼자 하는 판: 가장 많이 낸 횟수에 못 미치고 지갑이 빈 수
        refuseCount: 0, // 낸 동전보다 많거나 같게 거스름돈을 담으려 한 수
        undoCount: 0,
        resetCount: 0,
        againCount: 0, // 혼자 하는 판: "다시 해 보기"를 누른 수
        replayCount: 0, // "방금 판 다시 보기"를 연 수
      };
    },
    solve: (round) => solutionOf(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      try {
        return validSaved(saved);
      } catch {
        return false;
      }
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 도구, 끝난 뒤의 단추 둘)을 보이거나 감춘다. 무르기와 처음으로는 혼자 하는 판에만 있다. */
    showParts(on) {
      $('change-board').hidden = !on;
      $('change-count').hidden = !on;
      $('change-last').hidden = !on;
      if (on) {
        const solo = frame.round?.board?.solo === true;
        $('undo').hidden = !solo;
        $('reset').hidden = !solo;
      } else {
        $('change-swap').hidden = true;
        $('change-replay').hidden = true;
      }
    },
    enter: forget,
    draw,
    ended: forget,
    ruleLine: (round) => T.rules[ruleKey(round)],
    hints: (round) => T.hints[round.custom ? 'made' : rungOf(round.level).hint],
    touched: (round) => round.trail.length > 0 || round.runs.length > 0 || round.answers.length > 0 || round.lastCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const now = replay(round.board, ready(round) ? round.trail : [], firstOf(round));
      return { mode: round.mode, first: round.first, turns: round.trail.length, kid: now.kid, teacher: now.teacher, picked, back: [...back], runs: [...round.runs], lastOn: round.lastOn };
    },
    /** 이 판보다 작은 판: 같은 가게에서 동전 하나를 빼거나 작은 동전으로 바꾼 판(혼자 하는 판은 더 작은 동전 한 닢) */
    smaller: (round, turn) => smallerChange({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const chosen = ready(round);
      const first = firstOf(round);
      const now = replay(round.board, chosen ? round.trail : [], first);
      const moves = now.moves.map((move) => ({ by: move.side, pay: move.pay, back: move.back }));
      const common = {
        mode: round.mode,
        boardKind: kindOf(round.board),
        board: copyBoard(round.board),
        // 내 차례에 낸 것과 지금까지 낸 모든 것
        moves,
        moveCount: moves.filter((move) => move.by === 'kid').length,
        turnCount: moves.length,
        // 아이가 낸 것마다 앞으로 낼 수 있는 횟수를 몇 번 잃었는가(가장 오래 버티는 것을 냈으면 적지 않는다)
        losses: chosen ? lossesOf(round.board, round.trail, first) : [],
        // 도구를 처음 켠 것은 힌트 하나로 센다
        hintsOpened: round.hintsOpened + (round.lastShown ? 1 : 0),
        lastShown: round.lastShown,
        lastCount: round.lastCount,
        refuseCount: round.refuseCount,
      };
      if (round.board.solo) {
        // 혼자 하는 판에는 winner를 적지 않는다(수준 맞추기가 틀린 답과 걸린 시간으로 본다)
        return {
          ...common,
          solution: { possible: true, solo: true, most: solution.most },
          runs: [...round.runs],
          best: Math.max(0, ...round.runs),
          reachedBest: round.runs.includes(solution.most),
          wrongCount: round.wrongCount,
          undoCount: round.undoCount,
          resetCount: round.resetCount,
          againCount: round.againCount,
        };
      }
      const seat = chosen ? seatOutcome(solution, first) : null;
      return {
        ...common,
        // 아이가 먼저 낼 때와 선생님이 먼저 낼 때 둘 다 잘 내면 아이는 어떻게 되는가, 그때 내는 횟수, 두 지갑의 횟수
        solution: { possible: true, solo: false, kid: solution.kid, teacher: solution.teacher, plies: solution.plies, last: solution.last },
        first: round.first,
        chose: round.chose,
        assigned: round.assigned,
        // 아이의 자리가 잘 내면 이기는 자리였는가
        seat,
        choseWinner: seat === null ? null : seat === 'win',
        winner: round.winner,
        // 아이가 이기는 자리에서 지는 자리로 보낸 것(아이가 낸 것만 센 차례)
        slips: chosen ? slipsOf(round.board, round.trail, first) : [],
        rematch: round.rematch,
        rematchOf: round.rematchOf,
        replayCount: round.replayCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset: () => restart('reset'),
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).hint],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawBoard(root, { ...viewOf(board, [], board.first ?? 'kid'), counter: false, names: T.names, small: true });
    },
    drawBlank(root) {
      drawBoard(root, { ...viewOf(BLANK, [], 'kid'), counter: false, small: true });
    },
    drawResume(root, saved) {
      drawBoard(root, resumeView(saved));
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      const picture = entry.picture;
      if (picture.blank) drawBoard(root, { ...viewOf(BLANK, [], 'kid'), counter: false, small: true });
      else drawBoard(root, { ...figureView(picture), small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다). 쓸 수 없는 판이면 null */
    madeBoard,
  };
}
