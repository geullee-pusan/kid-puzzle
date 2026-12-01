// 문지기와 문: 판 화면에서 이 형식이 맡는 부분(문이 늘어선 복도, 문지기 되어 보기와 보내기, 깃발, 문지기 고르기, 자물쇠,
// "짝 지어 보기", 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기(문의 수와 걷는 문지기를 정하면 선생님이 문지기를 보낸다).
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/doors.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 처음에는 문이 모두 닫혀 있다. 문지기 k는 k번, 2k번, 3k번… 문을 만지고, 만질 때마다 문이 열리고 닫히기를 바꾼다.
//   문 열 개(1단계), 짐작하고 보내기(3단계), 직접 만든 작은 판: 아이가 지금 문지기가 되어 그 문지기가 만질 문을 누른다.
//     다른 문을 누르면 받지 않고 그 문지기가 만지는 문을 사실로 말한다. "다음 문지기 보내기"를 누르면 그 문지기가 걸어가는 모습을 보여 준다.
//     짐작하는 판은 보내기 전에 열릴 것 같은 문에 깃발을 꽂는다. 짐작은 맞다 틀리다 하지 않는다. 문지기가 모두 지나가면 끝난다.
//   몇 번 만졌을까요?(2단계): 문지기는 다 지나갔고 문은 가렸다. 문 아래 금(만진 횟수)을 보고 열린 문에 깃발을 꽂고 "다 골랐어요".
//     다르면 닫힌 문을 고른 수와 빠진 열린 문의 수만 말한다. 꼭 맞으면 가린 천을 걷고 끝난다.
//   이 문은 누가 만질까요?(4단계): 문 하나를 만지는 문지기를 모두 누른다. 만지지 않는 문지기는 받지 않고 그 문지기가 만지는 문을 말한다.
//   열린 문은 몇 개일까요?(5단계, 직접 만든 큰 판): 문지기를 보내기 전에 열린 문의 수를 자물쇠에 넣는다. 다르면 더 많은지 적은지만 말한다.
// "짝 지어 보기"(왼쪽 칸): 고른 문을 만지는 문지기를 짝으로 묶어 오른쪽 칸에 보인다. 왜 짝인지는 말하지 않는다. 처음 켜면 힌트 하나로 센다.
import T from '../content/doors.json';
import { LADDER, MAKE_FIRST, MAKE_LEVEL, MAKE_MAX, MAKE_MIN, TOP_LEVEL, generateBoard, madeBoard as madeOf, nextSeed, rungOf } from '../core/doors-ladder.js';
import {
  KEEPS,
  ROW_MAX,
  checkBoard,
  copyBoard,
  countsOf,
  keepersOf,
  listText,
  pairsOf,
  replayFound,
  replayMarks,
  replayWalk,
  solve,
  stopsOf,
  stopsUntil,
  tapFact,
  touchersOf,
  walks,
} from '../core/doors.js';
import { smallerDoors } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { drawCorridor, drawHistory, drawPairs, drawWho, figureCard } from '../ui/doors-board.js';

const FORMAT = 'doors';
const MODES = ['walk', 'odd', 'guess', 'who', 'lock', 'made'];
/** 자물쇠에 넣을 수 있는 자릿수(문 백 개까지) */
const TYPE_LIMIT = 3;
/** 끝난 뒤 열린 문을 하나하나 말하는 문의 수의 위 끝(더 많으면 수만 말한다) */
const LIST_MAX = 15;

const count = (value) => Number.isInteger(value) && value >= 0;
/** 문지기 그림: 번호마다 동물 여덟을 돌려 쓴다 */
const faceOf = (keeper) => T.keepers[(keeper - 1) % T.keepers.length];
/** 판의 종류가 쓰는 단계 이름 */
const kindOfMode = (mode) => (mode === 'guess' ? 'walk' : mode);

/** 규칙 글과 걷는 문지기의 말: 걷는 문지기 가운데 3번까지에서 가장 큰 번호를 보기로 든다 */
function keepPhrase(board) {
  if (board.keep === 'upto') return fill(T.keep[board.upto === 1 ? 'upto-one' : 'upto'], { k: board.upto });
  return fill(T.keep[board.keep], { n: board.n });
}
function sampleKeeper(board) {
  const n = board.kind === 'who' ? board.door : board.n;
  return [3, 2, 1].find((keeper) => walks(board, keeper) && 3 * keeper <= n) ?? [3, 2, 1].find((keeper) => walks(board, keeper)) ?? 1;
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createDoors(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 하면 지운다
  let refused = null; // 방금 받지 않은 문(또는 문지기). 다음에 무엇을 하면 지운다
  let told = false; // 선생님이 방금 앞의 한 일에 대한 말(받지 않은 문, 꼭 맞지 않은 깃발)을 했는가. 판이 움직이면 그 말을 새 사실로 덮는다
  let fresh = null; // 방금 한 일의 움직임: 'walk'(문지기를 보냈다), 'sweep'(가린 천을 걷거나 자물쇠가 열렸다). 한 번 그릴 때만 움직인다
  let moving = false; // 지금 움직이는 중인가("바로 보기" 단추)
  let draft = null; // 직접 만들기에서 만들던 판 { n, keep, upto }
  let made = null; // 직접 만들기에서 선생님이 보낸 것(판을 고치면 지운다)

  // ---- 판의 지금 모습 ----
  const walkOf = (round) => replayWalk(round.board, round.trail);
  const marksNow = (round) => (round.board.kind === 'odd' ? replayMarks(round.board, round.trail).marks : round.board.kind === 'walk' ? walkOf(round).marks : []);
  const foundNow = (round) => replayFound(round.board, round.trail).found;
  const solutionOf = (round) => frame.solution ?? solve(round.board);
  /** 판이 끝나 문지기가 모두 지나간 모습을 보이는가 */
  const revealed = (round) => round.done;
  const compactOf = (board) => board.n > ROW_MAX;
  /** 짝을 보는 문 */
  const chosenOf = (round) => (round.board.kind === 'who' ? round.board.door : round.chosen);

  function stateText(isOpen, covered) {
    return T.states[covered ? 'covered' : isOpen ? 'open' : 'shut'];
  }

  /** 복도의 문 하나의 읽어 주는 이름 */
  function doorLabel(door, { isOpen, covered, count: touched, flagged }) {
    const f = stateText(isOpen, covered);
    if (touched === null) return fill(T.labels[flagged ? 'door-flag' : 'door-plain'], { no: door, f });
    return fill(T.labels[flagged ? 'door-flag-count' : 'door'], { no: door, f, k: touched });
  }

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const motion = fresh;
    fresh = null;
    moving = false;
    if (board.kind === 'who') drawWhoBoard(round, playing);
    else drawDoors(round, playing, motion);
    $('doors-board').setAttribute('aria-label', T.labels[board.kind === 'who' ? 'keepers' : 'corridor']);
    $('doors-status').textContent = flash ?? statusOf(round);
    $('doors-skip').hidden = !moving;
    // 자물쇠 판은 무를 것이 없어서 무르기와 처음으로를 감춘다(판 아래가 한 줄이 되어 문 칸이 커진다)
    const undoable = board.kind !== 'lock';
    $('undo').hidden = !undoable;
    $('reset').hidden = !undoable;
    $('undo').disabled = !playing || round.trail.length === 0;
    $('reset').disabled = !playing || round.trail.length === 0;
    drawPad(round, playing);
    // 왼쪽 칸: 짝 지어 보기
    const toolOn = round.toolOn && playing;
    $('doors-tool').textContent = T.tool[toolOn ? 'on' : 'off'];
    $('doors-tool').setAttribute('aria-pressed', String(toolOn));
    $('doors-tool').disabled = !playing;
    frame.showWhy();
  }

  /** 복도(문 서른 개까지)나 작은 문 칸(그보다 많으면) */
  function drawDoors(round, playing, motion) {
    const { board } = round;
    const toolOn = round.toolOn && playing;
    let counts;
    let covered = false;
    let tally = true;
    let move = null;
    let onDoor;
    if (board.kind === 'walk') {
      const state = walkOf(round);
      counts = round.done && round.outcome !== 'solved' ? countsOf(board) : state.counts;
      if (motion === 'walk' && state.last && state.last.kind !== 'tap') move = { kind: state.last.kind === 'all' ? 'all' : 'walk', before: state.last.before, moves: state.last.doors, face: faceOf };
      onDoor = playing && (toolOn || state.phase !== 'done') ? tapDoor : undefined;
    } else if (board.kind === 'odd') {
      counts = countsOf(board);
      covered = !revealed(round);
      if (motion === 'sweep') move = { kind: 'sweep', moves: [] };
      onDoor = playing ? tapDoor : undefined;
    } else {
      // 자물쇠 판: 열리기 전에는 문지기가 지나가지 않은 모습
      counts = revealed(round) ? countsOf(board) : new Array(board.n + 1).fill(0);
      tally = revealed(round);
      if (motion === 'sweep') move = { kind: 'sweep', moves: [] };
      onDoor = playing && toolOn ? tapDoor : undefined;
    }
    const marks = marksNow(round);
    const isOpen = (door) => counts[door] % 2 === 1;
    const compact = compactOf(board);
    drawCorridor($('doors-board'), {
      n: board.n,
      open: isOpen,
      counts: tally ? counts : null,
      covered,
      marks,
      flag: T.flag,
      chosen: toolOn ? round.chosen : null,
      refused: playing ? refused : null,
      motion: move,
      compact,
      label: (door) => doorLabel(door, { isOpen: isOpen(door), covered, count: tally && !compact ? counts[door] : null, flagged: marks.includes(door) }),
      onDoor,
      onEnd: () => {
        moving = false;
        $('doors-skip').hidden = true;
      },
    });
    moving = move !== null;
  }

  /** 이 문은 누가 만질까요?: 문 하나와 문지기들 */
  function drawWhoBoard(round, playing) {
    const { board } = round;
    const found = round.done && round.outcome !== 'solved' ? solutionOf(round).touchers : foundNow(round);
    drawWho($('doors-board'), {
      door: board.door,
      found,
      open: found.length % 2 === 1,
      refused: playing ? refused : null,
      face: faceOf,
      labels: {
        target: fill(T.labels.target, { n: board.door, k: found.length }),
        keeper: (keeper, on) => fill(T.labels[on ? 'keeper-found' : 'keeper'], { k: keeper }),
      },
      onKeeper: playing ? tapKeeper : undefined,
    });
  }

  /** 오른쪽 칸: 판의 종류마다 상자 하나와, 짝 지어 보기를 켜면 짝 */
  function drawPad(round, playing) {
    const { board } = round;
    $('doors-walk-box').hidden = board.kind !== 'walk';
    $('doors-odd-box').hidden = board.kind !== 'odd';
    $('doors-who-box').hidden = board.kind !== 'who';
    $('doors-lock-box').hidden = board.kind !== 'lock';
    if (board.kind === 'walk') {
      const state = walkOf(round);
      const guessing = state.phase === 'guess';
      const walking = state.phase === 'walk';
      $('doors-keeper-line').textContent = guessing ? fill(T.pad.guessed, { k: state.marks.length }) : walking ? fill(T.pad.keeper, { face: faceOf(state.keeper), k: state.keeper }) : T.pad['keeper-none'];
      $('doors-walk-note').textContent = T.pad[guessing ? 'guess-note' : 'walk-note'];
      $('doors-walk-note').hidden = !(guessing || walking);
      $('doors-start').hidden = !guessing;
      $('doors-start').disabled = !playing;
      $('doors-send').hidden = guessing;
      $('doors-send-all').hidden = guessing;
      $('doors-send').disabled = !playing || !walking;
      $('doors-send-all').disabled = !playing || !walking;
    }
    if (board.kind === 'odd') $('doors-check').disabled = !playing;
    if (board.kind === 'who') $('doors-who-line').textContent = fill(T.pad['who-count'], { k: (round.done && round.outcome !== 'solved' ? solutionOf(round).touchers : foundNow(round)).length });
    if (board.kind === 'lock') {
      const opened = round.done && round.outcome === 'solved';
      $('doors-lock').classList.toggle('open', opened);
      $('doors-ask').textContent = opened ? T.lock.opened : T.lock.ask;
      $('doors-typed').textContent = round.typed;
      $('doors-keys').hidden = !playing;
      $('doors-put').hidden = !playing;
      $('doors-put').disabled = round.typed === '';
      for (const key of $('doors-keys').querySelectorAll('button')) {
        if (key.dataset.n === 'erase') key.disabled = round.typed === '';
        else key.disabled = round.typed.length >= TYPE_LIMIT || (key.dataset.n === '0' && round.typed === '');
      }
    }
    drawPairsBox(round, playing);
  }

  /** 짝 지어 보기: 고른 문을 만지는 문지기를 짝으로. 누가 만질까요? 판에서는 찾은 문지기만 */
  function drawPairsBox(round, playing) {
    const on = round.toolOn && playing;
    $('doors-pairs-box').hidden = !on;
    if (!on) return;
    const door = chosenOf(round);
    if (door === null) {
      $('doors-pairs-title').textContent = T.pairs.pick;
      $('doors-pairs').replaceChildren();
      return;
    }
    $('doors-pairs-title').textContent = fill(T.pairs.title, { n: door });
    const keepers = round.board.kind === 'who' ? foundNow(round) : touchersOf(round.board, door);
    if (keepers.length === 0) {
      $('doors-pairs').className = 'dr-pairs';
      $('doors-pairs').replaceChildren(Object.assign(document.createElement('p'), { className: 'pad-note', textContent: T.pairs.none }));
      return;
    }
    const { pairs, alone, waiting } = pairsOf(door, keepers);
    // 누가 만질까요? 판에서는 아직 찾지 않은 짝을 빈 자리로, 다른 판에서는 걷지 않는 짝을 흐린 칸으로 보인다
    drawPairs($('doors-pairs'), { pairs, alone, waiting, partners: round.board.kind !== 'who', face: faceOf, texts: pairTexts });
  }

  /** 짝 지어 보기의 글 */
  const pairTexts = {
    alone: T.pairs.alone,
    waiting: T.pairs.waiting,
    pair: (a, b) => fill(T.labels.pair, { k: a, n: b }),
    aloneLabel: (a) => fill(T.labels.alone, { k: a }),
    waitingLabel: (a) => fill(T.labels.waiting, { k: a }),
    offLabel: (a, b) => fill(T.labels.off, { k: a, n: b }),
  };

  function statusOf(round) {
    const { board } = round;
    if (round.done) {
      if (board.kind === 'who') return T.status['who-done'];
      if (board.kind === 'lock') return round.outcome === 'solved' ? T.status['lock-done'] : T.status.done;
      return T.status.done;
    }
    if (round.toolOn) {
      const door = chosenOf(round);
      return door === null ? T.status['tool-pick'] : fill(T.status['tool-door'], { n: door });
    }
    if (board.kind === 'walk') {
      const state = walkOf(round);
      if (state.phase === 'guess') return T.status.guess;
      if (state.phase === 'walk') return fill(T.status.walk, { k: state.keeper });
      return T.status.walked;
    }
    if (board.kind === 'odd') return T.status.odd;
    if (board.kind === 'who') return fill(T.status.who, { n: board.door });
    return T.status.lock;
  }

  /** 한 일을 적는다 */
  function step(round, move) {
    round.trail = [...round.trail, move];
    round.moveCount += 1;
    flash = null;
    refused = null;
  }

  // ---- 문 누르기: 짝을 볼 문 고르기, 깃발, 문지기가 되어 만지기 ----
  function tapDoor(door) {
    const { round } = frame;
    if (!round || round.done || !Number.isInteger(door) || door < 1 || door > round.board.n) return;
    const { board } = round;
    if (round.toolOn && board.kind !== 'who') {
      round.chosen = door;
      flash = null;
      refused = null;
      frame.note('pairs', { door });
      draw();
      frame.keep();
      return;
    }
    if (board.kind === 'odd') {
      step(round, { mark: door });
      frame.note('mark', { door });
      draw();
      frame.persist();
      moved(fill(T.play[marksNow(round).includes(door) ? 'flag-on' : 'flag-off'], { n: door }));
      return;
    }
    if (board.kind !== 'walk') return;
    const state = walkOf(round);
    if (state.phase === 'guess') {
      step(round, { mark: door });
      frame.note('mark', { door });
      draw();
      frame.persist();
      return;
    }
    if (state.phase !== 'walk') return;
    const fact = tapFact(board, state, door);
    if (fact !== null) {
      round.offCount += 1;
      frame.note('off', { door, keeper: state.keeper, fact });
      flash = null;
      refused = door;
      draw();
      frame.keep();
      sayAbout(fact === 'again' ? fill(T.play.again, { k: state.keeper, n: door }) : otherLine(board, state.keeper));
      return;
    }
    step(round, { tap: door });
    round.tapCount += 1;
    frame.note('tap', { door, keeper: state.keeper });
    afterWalk(round);
    if (!round.done) moved(fill(T.play.tapped, { k: state.keeper, n: door }));
  }

  /** 앞의 한 일에 대한 말을 했다 */
  function sayAbout(line) {
    told = true;
    frame.say(line);
  }

  /** 판이 움직였다: 앞의 한 일에 대한 말이 남아 있으면 지금 판의 사실 한 줄로 덮는다 */
  function moved(line) {
    if (!told) return;
    told = false;
    frame.say(line);
  }

  /** 문지기가 만지는 문이 길면 앞의 셋과 끝의 둘만(사이는 "…") */
  const shortStops = (stops) => (stops.length > 5 ? [...stops.slice(0, 3), T.words.more, ...stops.slice(-2)] : stops);

  /** 받지 않은 문: 지금 문지기가 만지는 문(셋이 넘으면 앞의 셋과 "…") */
  function otherLine(board, keeper) {
    const stops = stopsOf(keeper, board.n);
    return stops.length > 3 ? fill(T.play.other, { k: keeper, no: listText(stops.slice(0, 3)) }) : fill(T.play['other-few'], { k: keeper, no: listText(stops) });
  }

  /** 문지기가 움직인 뒤: 모두 지나갔으면 끝난다 */
  function afterWalk(round) {
    if (walkOf(round).phase === 'done') {
      complete(round, 'walked');
      return;
    }
    draw();
    frame.persist();
  }

  /** 짐작을 마치고 문지기를 보낼 차례로 */
  function startWalking() {
    const { round } = frame;
    if (!round || round.done || round.board.kind !== 'walk' || walkOf(round).phase !== 'guess') return;
    step(round, 'start');
    frame.note('start', { marks: walkOf(round).marks });
    draw();
    frame.persist();
    told = false;
    frame.say(T.play.started);
  }

  /** "다음 문지기 보내기"(all이면 "남은 문지기 모두 보내기") */
  function send(all) {
    const { round } = frame;
    if (!round || round.done || round.board.kind !== 'walk' || walkOf(round).phase !== 'walk') return;
    const { keeper } = walkOf(round);
    step(round, all ? 'all' : 'walk');
    round.sendCount += 1;
    frame.note('send', { all });
    fresh = 'walk';
    afterWalk(round);
    if (!round.done) moved(fill(T.play.sent, { k: keeper }));
  }

  /** "바로 보기": 움직임을 멈추고 지금 모습을 그린다 */
  function skip() {
    if (!frame.round) return;
    fresh = null;
    frame.round.skipCount += 1;
    draw();
    frame.keep();
  }

  /** 판이 끝났다 */
  function complete(round, answer) {
    round.answers.push({ t: frame.stamp(), answer, correct: true, guess: null });
    frame.note('answer', { answer, correct: true });
    frame.finish('solved');
  }

  // ---- 몇 번 만졌을까요?: 깃발을 꽂은 문이 열린 문과 꼭 같은지 ----
  function checkOdd() {
    const { round } = frame;
    if (!round || round.done || round.board.kind !== 'odd') return;
    const marks = marksNow(round);
    const { open } = solutionOf(round);
    if (marks.length === 0) {
      frame.say(T.play['odd-empty']);
      return;
    }
    const wrong = marks.filter((door) => !open.includes(door));
    const missing = open.filter((door) => !marks.includes(door));
    round.tryCount += 1;
    flash = null;
    refused = null;
    if (wrong.length === 0 && missing.length === 0) {
      fresh = 'sweep';
      complete(round, listText(marks));
      return;
    }
    round.wrongCount += 1;
    round.answers.push({ t: frame.stamp(), answer: listText(marks), correct: false, guess: wrong.length > 0 ? 'wrong' : 'missing', wrong: wrong.length, missing: missing.length });
    frame.note('answer', { answer: marks.slice(), correct: false });
    draw();
    frame.persist();
    const parts = [];
    if (wrong.length > 0) parts.push(fill(T.play['odd-wrong'], { n: wrong.length }));
    if (missing.length > 0) parts.push(fill(T.play['odd-missing'], { n: missing.length }));
    sayAbout(parts.join(' '));
  }

  // ---- 이 문은 누가 만질까요? ----
  function tapKeeper(keeper) {
    const { round } = frame;
    if (!round || round.done || round.board.kind !== 'who' || !Number.isInteger(keeper) || keeper < 1 || keeper > round.board.door) return;
    const { door } = round.board;
    const found = foundNow(round);
    if (found.includes(keeper)) {
      flash = fill(T.status['who-again'], { k: keeper });
      refused = null;
      draw();
      frame.keep();
      return;
    }
    if (door % keeper !== 0) {
      round.offCount += 1;
      frame.note('off', { keeper });
      flash = null;
      refused = keeper;
      draw();
      frame.keep();
      sayAbout(fill(T.play['who-no'], { k: keeper, no: listText(shortStops(stopsUntil(keeper, door))), n: door }));
      return;
    }
    step(round, { keeper });
    frame.note('keeper', { keeper });
    if (found.length + 1 === solutionOf(round).touchers.length) {
      complete(round, listText([...found, keeper].sort((a, b) => a - b)));
      return;
    }
    flash = fill(T.status['who-found'], { k: keeper, no: listText(shortStops(stopsOf(keeper, door))) });
    draw();
    frame.persist();
    moved(fill(T.play['who-yes'], { k: keeper, n: door }));
  }

  // ---- 자물쇠: 열린 문은 몇 개일까요? ----
  function press(key) {
    const { round } = frame;
    if (!round || round.done || round.board.kind !== 'lock') return;
    if (key === 'erase') round.typed = round.typed.slice(0, -1);
    else if (/^\d$/.test(key) && round.typed.length < TYPE_LIMIT && !(key === '0' && round.typed === '')) round.typed += key;
    else return;
    draw();
    frame.persist();
  }

  function put() {
    const { round } = frame;
    if (!round || round.done || round.board.kind !== 'lock' || round.typed === '') return;
    const value = Number(round.typed);
    const truth = solutionOf(round).count;
    round.typed = '';
    round.tryCount += 1;
    flash = null;
    refused = null;
    if (value === truth) {
      fresh = 'sweep';
      complete(round, `lock:${value}`);
      return;
    }
    round.wrongCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `lock:${value}`, correct: false, guess: value < truth ? 'fewer' : 'more' });
    frame.note('answer', { answer: value, correct: false });
    draw();
    frame.persist();
    frame.say(fill(T.play[value < truth ? 'more' : 'fewer'], { n: value }));
  }

  // ---- 짝 지어 보기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    refused = null;
    frame.note('pairs-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 무르기, 처음으로 ----
  function undo() {
    const { round } = frame;
    if (!round || round.done || round.trail.length === 0) return;
    round.trail = round.trail.slice(0, -1);
    round.undoCount += 1;
    flash = null;
    refused = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(받지 않은 문, 닫힌 문의 수)은 이제 맞지 않을 수 있으니 덮는다
    told = false;
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (!round || round.done || round.trail.length === 0) return;
    round.trail = [];
    round.resetCount += 1;
    flash = null;
    refused = null;
    frame.note('reset');
    draw();
    frame.persist();
    told = false;
    frame.say(T.play.reset);
  }

  // ---- 끝났을 때 하는 말: 한 일과 사실만 말한다 ----
  function rightLine(round, solution) {
    const { board } = round;
    const parts = [];
    if (board.kind === 'walk') {
      parts.push(fill(T.right.walk, { k: keepersOf(board).length, f: listText(solution.open) }));
      if (board.guess) {
        const { marks } = walkOf(round);
        if (marks.length === 0) parts.push(T.right['guess-none']);
        else parts.push(fill(T.right.guess, { n: marks.length, k: marks.filter((door) => solution.open.includes(door)).length }));
        const missed = solution.open.filter((door) => !marks.includes(door)).length;
        if (marks.length > 0 && missed > 0) parts.push(fill(T.right['guess-missed'], { n: missed }));
      }
    } else if (board.kind === 'odd') {
      parts.push(fill(T.right.odd, { n: board.n, f: listText(solution.open) }));
    } else if (board.kind === 'who') {
      const { touchers } = solution;
      parts.push(fill(T.right.who, { n: board.door, f: listText(touchers), k: touchers.length }));
      parts.push(fill(T.right[touchers.length % 2 === 1 ? 'who-open' : 'who-shut'], { n: board.door, k: touchers.length }));
    } else {
      parts.push(fill(T.right.lock, { k: solution.count }));
      if (solution.count <= LIST_MAX) parts.push(fill(T.right['lock-list'], { f: listText(solution.open) }));
    }
    // 이 형식의 판을 처음으로 끝까지 했으면 "왜 그럴까?"가 생겼다고 알려 준다
    const finished = frame.records().filter((record) => record.kind === 'round' && record.format === FORMAT && (record.outcome === 'solved' || record.outcome === 'solution'));
    if (!round.side && finished.length === 1) parts.push(T.right['why-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 문지기가 모두 지나간 복도(또는 작은 문 칸) */
  function finalDraw(board) {
    const counts = countsOf(board);
    const compact = compactOf(board);
    return (root) => drawCorridor(root, { n: board.n, open: (door) => counts[door] % 2 === 1, counts: compact ? null : counts, compact });
  }

  /** 문 하나를 만지는 문지기의 짝 */
  function pairsDraw(door) {
    return (root) => {
      const { pairs, alone } = pairsOf(door, touchersOf({ n: door, keep: 'all', upto: 0 }, door));
      drawPairs(root, { pairs, alone, face: faceOf, texts: pairTexts });
    };
  }

  /** 풀이: 문지기가 모두 지나간 모습. 누가 만질까요?는 그 문과 짝 */
  function solutionPages(round, solution) {
    const { board } = round;
    if (board.kind === 'who') {
      const card = figureCard([(root) => drawWho(root, { door: board.door, found: solution.touchers, open: solution.touchers.length % 2 === 1, face: faceOf }), pairsDraw(board.door)], fill(T.solution['note-pairs'], { n: board.door }));
      return [{ say: fill(T.solution.who, { n: board.door, f: listText(solution.touchers) }), nodes: [rowOf([card])] }];
    }
    const card = figureCard([finalDraw(board)], T.solution.note);
    const say = board.kind === 'lock' ? fill(T.solution.lock, { k: solution.count }) : fill(T.solution.walk, { f: listText(solution.open) });
    return [{ say, nodes: [rowOf([card])] }];
  }

  /** "왜 그럴까?"의 그림 하나 */
  function figureNode(item) {
    if (item.history) return figureCard([(root) => drawHistory(root, { door: item.history, keepers: touchersOf({ n: item.history, keep: 'all', upto: 0 }, item.history), face: faceOf })], item.note);
    if (item.pairs) return figureCard([pairsDraw(item.pairs)], item.note);
    const board = { kind: 'lock', n: item.doors, keep: item.keep ?? 'all', upto: item.upto ?? 0, door: 0, guess: false };
    return figureCard([finalDraw(board)], item.note);
  }

  /** "왜 그럴까?": 많이 만진 문이 열린다는 짐작이 깨졌다 → 홀수 번 → 짝 → 혼자 남는 문지기 → 짝이 깨지는 판 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map(figureNode))];
      },
    }));
  }

  // ---- 직접 만들기: 문의 수와 걷는 문지기를 정한다 ----
  const draftOk = (saved) =>
    saved && Number.isInteger(saved.n) && saved.n >= MAKE_MIN && saved.n <= MAKE_MAX && KEEPS.includes(saved.keep) && Number.isInteger(saved.upto) && (saved.keep === 'upto' ? saved.upto >= 1 && saved.upto <= saved.n : saved.upto === 0);

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? { n: saved.n, keep: saved.keep, upto: saved.upto } : { ...MAKE_FIRST };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { n, keep, upto } = draft;
    $('doors-make-count').textContent = fill(T.make.count, { n });
    $('doors-make-fewer').disabled = n <= MAKE_MIN;
    $('doors-make-more').disabled = n >= MAKE_MAX;
    $('doors-make-fewer-ten').disabled = n - 10 < MAKE_MIN;
    $('doors-make-more-ten').disabled = n + 10 > MAKE_MAX;
    // 걷는 문지기 단추는 한 번만 만들고(누르던 단추에 글자판 초점이 남게) 눌린 것만 바꾼다
    if ($('doors-make-keeps').children.length !== KEEPS.length) {
      const buttons = KEEPS.map((name) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn dr-keep';
        button.dataset.keep = name;
        button.textContent = T.make.keeps[name];
        return button;
      });
      $('doors-make-keeps').replaceChildren(...buttons);
    }
    for (const button of $('doors-make-keeps').children) button.setAttribute('aria-pressed', String(keep === button.dataset.keep));
    $('doors-make-upto-box').hidden = keep !== 'upto';
    $('doors-make-upto').textContent = fill(T.make.upto, { k: Math.max(upto, 1) });
    $('doors-make-upto-fewer').disabled = upto <= 1;
    $('doors-make-upto-more').disabled = upto >= n;
    const board = madeOf(draft);
    const counts = made ? made.counts : new Array(n + 1).fill(0);
    const compact = compactOf(board);
    drawCorridor($('doors-make-board'), {
      n,
      open: (door) => counts[door] % 2 === 1,
      counts: made && !compact ? counts : null,
      compact,
      chosen: made ? made.chosen : null,
      label: (door) => doorLabel(door, { isOpen: counts[door] % 2 === 1, covered: false, count: made && !compact ? counts[door] : null, flagged: false }),
      onDoor: made ? explainDoor : undefined,
    });
    $('doors-make-result').textContent = made ? made.line : '';
  }

  function changeDraft(next) {
    // 선생님이 보낸 뒤에 판을 고치면, 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    const said = made !== null;
    draft = next;
    made = null;
    log.saveDraft({ ...draft }, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 문의 수를 바꾼다. 몇 번까지만 걷는 판은 마지막 문지기가 문의 수를 넘지 않게 줄인다 */
  function changeDoors(n) {
    if (n < MAKE_MIN || n > MAKE_MAX || n === draft.n) return;
    changeDraft({ n, keep: draft.keep, upto: draft.keep === 'upto' ? Math.min(draft.upto, n) : 0 });
  }

  function changeKeep(keep) {
    if (!KEEPS.includes(keep) || keep === draft.keep) return;
    changeDraft({ n: draft.n, keep, upto: keep === 'upto' ? Math.min(3, draft.n) : 0 });
  }

  function changeUpto(upto) {
    if (draft.keep !== 'upto' || upto < 1 || upto > draft.n || upto === draft.upto) return;
    changeDraft({ ...draft, upto });
  }

  /** 선생님이 문지기를 모두 보내고, 열린 문의 수(적으면 번호까지)를 말한다 */
  function solveDraft() {
    const board = madeOf(draft);
    const counts = countsOf(board);
    const { open } = solve(board);
    const lines = [fill(T.make.solved, { k: open.length })];
    if (open.length > 0 && open.length <= LIST_MAX) lines.push(fill(T.make.list, { f: listText(open) }));
    lines.push(T.make.tap);
    made = { counts, chosen: null, line: lines.join(' ') };
    drawMake();
    const stamp = new Date().toISOString();
    log.saveRecord({ kind: 'made', v: 1, id: log.newId('m'), format: FORMAT, startedAt: stamp, endedAt: stamp, board, solution: { possible: true, count: open.length, open } });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 선생님이 보낸 뒤 문을 누르면, 그 문을 만진 문지기와 열렸는지를 말한다 */
  function explainDoor(door) {
    if (!made || !Number.isInteger(door) || door < 1 || door > draft.n) return;
    const touchers = touchersOf(madeOf(draft), door);
    const parts = [touchers.length === 0 ? fill(T.make['door-none'], { no: door }) : fill(T.make.door, { no: door, f: listText(touchers), k: touchers.length })];
    parts.push(T.make[touchers.length % 2 === 1 ? 'door-open' : 'door-shut']);
    made = { ...made, chosen: door, line: parts.join(' ') };
    drawMake();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판) */
  function madeBoard() {
    if (!draft || !draftOk(draft)) return null;
    return madeOf(draft);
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
  $('doors-start').addEventListener('click', startWalking);
  $('doors-send').addEventListener('click', () => send(false));
  $('doors-send-all').addEventListener('click', () => send(true));
  $('doors-skip').addEventListener('click', skip);
  $('doors-check').addEventListener('click', checkOdd);
  $('doors-put').addEventListener('click', put);
  $('doors-tool').addEventListener('click', toggleTool);
  $('doors-keys').addEventListener('click', (event) => {
    const key = event.target.closest?.('button')?.dataset.n;
    if (key) press(key);
  });
  $('doors-make-fewer').addEventListener('click', () => changeDoors(draft.n - 1));
  $('doors-make-more').addEventListener('click', () => changeDoors(draft.n + 1));
  $('doors-make-fewer-ten').addEventListener('click', () => changeDoors(draft.n - 10));
  $('doors-make-more-ten').addEventListener('click', () => changeDoors(draft.n + 10));
  $('doors-make-keeps').addEventListener('click', (event) => {
    const keep = event.target.closest?.('button')?.dataset.keep;
    if (keep) changeKeep(keep);
  });
  $('doors-make-upto-fewer').addEventListener('click', () => changeUpto(draft.upto - 1));
  $('doors-make-upto-more').addEventListener('click', () => changeUpto(draft.upto + 1));
  $('doors-make-solve').addEventListener('click', solveDraft);
  $('doors-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 종류, 문의 수, 걷는 문지기, 고른 문, 짐작하는가
      trail: [], // 한 일의 차례(깃발, 문지기가 되어 만진 문, 보낸 문지기, 찾은 문지기)
      typed: '', // 자물쇠에 넣는 중인 수
      chosen: null, // 짝을 보는 문
      toolOn: false, // "짝 지어 보기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
      moveCount: 0, // 깃발, 만지기, 보내기, 찾기를 한 수(무르기 전의 것까지 모두)
      tapCount: 0, // 문지기가 되어 문을 만진 수
      sendCount: 0, // 문지기를 보낸 수
      skipCount: 0, // "바로 보기"를 누른 수
      offCount: 0, // 받지 않은 문이나 문지기를 누른 수
      undoCount: 0,
      resetCount: 0,
      tryCount: 0, // "다 골랐어요"와 자물쇠를 열어 본 수
      wrongCount: 0, // 사실과 다른 답의 수(꼭 맞지 않은 "다 골랐어요", 열리지 않은 자물쇠)
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    const { board } = saved;
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && ['walk', 'lock'].includes(board.kind) && board.guess === false;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    const { mode } = rungOf(saved.level);
    return mode === saved.mode && board.kind === kindOfMode(mode) && board.guess === (mode === 'guess');
  };

  /** 한 일이 그 판에서 다시 해 볼 수 있는 것이고, 아직 끝나지 않은 모습인가 */
  function trailOk(board, trail) {
    if (board.kind === 'walk') {
      const state = replayWalk(board, trail);
      return state.ok && state.phase !== 'done';
    }
    if (board.kind === 'odd') return replayMarks(board, trail).ok;
    if (board.kind === 'who') {
      const state = replayFound(board, trail);
      return state.ok && state.found.length < touchersOf(board, board.door).length;
    }
    return Array.isArray(trail) && trail.length === 0;
  }

  return {
    id: FORMAT,
    T,
    padId: 'doors-pad',
    makeId: 'make-doors',
    // 복도가 위아래로 세 줄, 문 백 개면 열 줄이다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-doors-sample', blank: 'home-doors-blank', ask: 'home-doors-ask', play: 'home-doors-play', pick: 'home-doors-pick', make: 'home-doors-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solve(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      const { board } = saved;
      if (!trailOk(board, saved.trail)) return false;
      if (typeof saved.typed !== 'string' || !/^([1-9]\d{0,2})?$/.test(saved.typed) || (saved.typed !== '' && board.kind !== 'lock')) return false;
      if (!(saved.chosen === null || (Number.isInteger(saved.chosen) && saved.chosen >= 1 && saved.chosen <= board.n))) return false;
      if (![saved.toolCount, saved.moveCount, saved.tapCount, saved.sendCount, saved.skipCount, saved.offCount, saved.undoCount, saved.resetCount, saved.tryCount, saved.wrongCount].every(count)) return false;
      return [saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('doors-board').hidden = !on;
      $('doors-count').hidden = !on;
      $('doors-tool').hidden = !on;
      if (!on) $('doors-skip').hidden = true;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다(자물쇠 판은 그릴 때 다시 감춘다)
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      flash = null;
      refused = null;
      fresh = null;
      told = false;
    },
    draw,
    ended() {
      flash = null;
      refused = null;
    },
    ruleLine(round) {
      const { board } = round;
      const keeper = sampleKeeper(board);
      const values = { n: board.kind === 'who' ? board.door : board.n, f: keepPhrase(board), k: keeper, no: listText(stopsOf(keeper, 3 * keeper)) };
      return fill(T.rules[board.kind === 'walk' && board.guess ? 'guess' : board.kind], values);
    },
    hints(round) {
      if (round.mode === 'made') return T.hints.made;
      if (round.board.kind === 'lock' && round.board.keep !== 'all') return T.hints.twist;
      return T.hints[round.mode];
    },
    touched: (round) => round.moveCount > 0 || round.toolCount > 0 || round.tryCount > 0 || round.offCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const { board } = round;
      if (board.kind === 'walk') {
        const state = walkOf(round);
        return { phase: state.phase, keeper: state.keeper, marks: state.marks, tapped: state.tapped, open: state.counts.flatMap((value, door) => (door > 0 && value % 2 === 1 ? [door] : [])) };
      }
      if (board.kind === 'odd') return { marks: marksNow(round) };
      if (board.kind === 'who') return { found: foundNow(round) };
      return { typed: round.typed, tries: round.tryCount };
    },
    /** 이 판보다 작은 판: 문이 적은 같은 종류의 판, 더 작은 문 */
    smaller: (round, turn) => smallerDoors({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const { board } = round;
      return {
        mode: round.mode,
        board: copyBoard(board),
        solution: { possible: true, count: solution.count, open: solution.open, touchers: solution.touchers ?? null },
        // 질문 힌트와 "짝 지어 보기"를 함께 센다
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 모습
        trail: round.trail,
        marks: marksNow(round),
        found: board.kind === 'who' ? foundNow(round) : null,
        moveCount: round.moveCount,
        tapCount: round.tapCount,
        sendCount: round.sendCount,
        skipCount: round.skipCount,
        offCount: round.offCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        tryCount: round.tryCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    /** 글자판이 있는 기기: 자물쇠의 숫자와 지우기, 넣기. 문과 문지기와 단추는 저마다 Enter와 빈칸 글쇠로 누른다 */
    onKey(event) {
      const { round } = frame;
      if (!round || $('doors-pad').hidden || round.done || round.board.kind !== 'lock') return;
      if (/^\d$/.test(event.key)) press(event.key);
      else if (event.key === 'Backspace') press('erase');
      else if (event.key === 'Enter' && !event.target.closest?.('button')) put();
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawMini(root, board, null);
    },
    drawBlank(root) {
      drawMini(root, madeOf(MAKE_FIRST), null);
    },
    /** 하던 판과 공책의 그림: 지금까지 바뀐 문, 깃발, 찾은 문지기 */
    drawResume(root, saved) {
      drawMini(root, saved.board, Array.isArray(saved.trail) ? saved.trail : []);
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 첫 판 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawMini(root, madeOf(MAKE_FIRST), null);
        return;
      }
      drawMini(root, generateBoard(entry.level, entry.picture.seed).board, null);
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };

  /** 작은 그림: 문지기가 되어 걷는 판은 지금까지 바뀐 문, 가린 판은 가린 문, 누가 만질까요?는 그 문 하나 */
  function drawMini(root, board, trail) {
    if (board.kind === 'who') {
      const found = trail ? replayFound(board, trail).found : [];
      drawWho(root, { door: board.door, found, open: found.length % 2 === 1, face: faceOf, small: true });
      return;
    }
    let counts = new Array(board.n + 1).fill(0);
    let marks = [];
    if (board.kind === 'walk' && trail) {
      const state = replayWalk(board, trail);
      if (state.ok) ({ counts, marks } = state);
    }
    if (board.kind === 'odd' && trail) marks = replayMarks(board, trail).marks;
    drawCorridor(root, { n: board.n, open: (door) => counts[door] % 2 === 1, covered: board.kind === 'odd', marks, flag: T.flag, compact: compactOf(board), small: true });
  }
}
