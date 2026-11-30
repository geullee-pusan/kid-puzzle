// 대각선이 지나는 칸: 판 화면에서 이 형식이 맡는 부분(격자 판, 대각선 긋기와 칸 누르기, 자물쇠, 표, 같은 수 찾기의 판들,
// 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/diagonal.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 칸 누르기 판(1·2단계, 표 만들기의 크기마다, 더 작은 판, 직접 만든 작은 판): 오른쪽 칸의 "대각선 긋기"를 누르면 왼쪽 위 꼭짓점에서
//   오른쪽 아래 꼭짓점까지 선이 그어진다. 선이 지나는 칸을 누르면 칠해지고 다시 누르면 지워진다. 선이 지나지 않는 칸은 칠하지 않고
//   사실 하나만 판 아래에 적는다(꼭짓점만 스친다, 선이 닿지 않는다). 선이 지나는 칸을 모두 칠하면 끝난다.
//   짐작하는 판(2단계, 표 만들기의 마지막 두 크기)은 긋기 전에 몇 칸일지 자물쇠에 넣는다. 짐작은 맞다 틀리다 하지 않는다.
// 표 만들기(3단계): 크기마다 칸을 다 칠하면 표에 지나는 칸과 꼭짓점의 수가 적힌다. "다음 크기로"를 눌러야 다음 크기로 간다.
// 큰 판 맞히기(4단계, 직접 만든 큰 판): 긋지 않고 지나는 칸 수를 자물쇠에 넣는다. 다르면 더 많은지 적은지만 말한다.
// 같은 수 찾기(5단계): 기준 판과 지나는 칸 수가 같은 판을 모두 고르고 "다 골랐어요". 다르면 다른 판의 수나 빠진 판의 수만 말한다.
// 왼쪽 칸의 "꼭짓점 지나는 곳 보기"를 켜면 선이 지나는 판 안쪽의 꼭짓점에 금빛 점을 찍는다. 무엇을 알려 주는지는 말하지 않는다.
// 처음 켤 때 힌트 하나로 센다.
import T from '../content/diagonal.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard as boardOfSize, nextSeed, rungOf, solveOnce } from '../core/diagonal-ladder.js';
import { MAX_SIDE, MIN_SIDE, allFound, cellFact, checkBoard, copyBoard, countOf, crossingsOf, gcd, hitsOf, replay, sizeOnce, stepsOf } from '../core/diagonal.js';
import { smallerDiagonal } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { drawGrid, drawOptions, drawTable, gridCard } from '../ui/diagonal-board.js';

const FORMAT = 'diagonal';
const MODES = ['tap', 'points', 'table', 'big', 'same', 'made'];
/** 자물쇠에 넣을 수 있는 자릿수 */
const TYPE_LIMIT = 2;
/** 직접 만들기의 처음 크기 */
const FIRST_DRAFT = { w: 6, h: 4 };
/** 처음 화면과 판 고르기에 그리는 빈 판 */
const BLANK = { w: 4, h: 3 };

const count = (value) => Number.isInteger(value) && value >= 0;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createDiagonal(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let refused = null; // 방금 받지 않은 칸(점선 테두리). 다음에 무엇을 누르면 지운다
  let fresh = false; // 방금 그은 선(한 번 그릴 때만 움직인다)
  let draft = null; // 직접 만들기에서 만들던 크기 { w, h }
  let made = null; // 직접 만들기에서 선생님이 그은 것(크기를 고치면 지운다)

  const sizeName = (w, h) => fill(T.size, { n: w, k: h });
  const isTapping = (round) => round.board.kind === 'tap' || round.board.kind === 'table';
  const stepsFor = (round) => stepsOf(round.board);
  /** 지금 칸을 누르는 크기(칸 누르기가 아닌 판은 null) */
  const sizeNow = (round) => (isTapping(round) ? stepsFor(round)[round.step] : null);
  /** 지금 크기를 다 칠하고 "다음 크기로"를 기다리는가 */
  const waiting = (round) => isTapping(round) && round.results.length > round.step;
  const stateOf = (round) => (round.board.kind === 'same' ? replay(null, round.trail, round.board.options.length) : replay(sizeNow(round) ?? null, isTapping(round) ? round.trail : []));
  /** 긋기 전에 짐작해야 하는데 아직 짐작하지 않았는가 */
  const needGuess = (round) => isTapping(round) && !waiting(round) && sizeNow(round).guess && round.guess === null;
  /** 자물쇠가 보이는가: 짐작하는 때와 큰 판 맞히기 */
  const locking = (round) => round.board.kind === 'lock' || needGuess(round);

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const showPoints = playing && round.pointsOn;
    if (board.kind === 'same') drawSame(round, playing, showPoints);
    else if (board.kind === 'table' && round.done) drawDoneTable(round);
    else drawPlain(round, playing, showPoints);
    $('diagonal-status').textContent = flash ?? statusOf(round);
    const state = stateOf(round);
    // 끝난 표 만들기는 판 자리에 표를 그리므로 판 아래의 수를 적지 않는다
    const tableDone = board.kind === 'table' && round.done;
    $('diagonal-marked-line').hidden = !isTapping(round) || tableDone;
    $('diagonal-marked').textContent = String(isTapping(round) ? state.marks.length : 0);
    const size = board.kind === 'table' ? sizeNow(round) : board;
    $('diagonal-size').textContent = board.kind === 'same' || tableDone ? '' : fill(T.foot.size, { n: size.w, k: size.h });
    const back = playing && !waiting(round) && round.trail.length > 0;
    $('undo').disabled = !back;
    $('reset').disabled = !back;
    drawPad(round, playing, state);
    // 도구: 꼭짓점 지나는 곳 보기. 끝난 판에서는 꺼져 있다
    $('diagonal-points').textContent = T.tool[showPoints ? 'on' : 'off'];
    $('diagonal-points').setAttribute('aria-pressed', String(showPoints));
    $('diagonal-points').disabled = round.done;
    fresh = false;
    frame.showWhy();
  }

  /** 격자 판(칸 누르기와 큰 판). 끝난 판과 다 칠한 크기에는 꼭짓점을 찍는다 */
  function drawPlain(round, playing, showPoints) {
    const { board } = round;
    const size = board.kind === 'table' ? sizeNow(round) : board;
    const state = stateOf(round);
    const solved = round.done && round.outcome === 'solved';
    const finishedSize = waiting(round) || solved;
    const lockOpen = board.kind === 'lock' && solved;
    const marks = board.kind === 'lock' ? (lockOpen ? sizeOnce(size.w, size.h).cells : []) : state.marks;
    const canTap = playing && isTapping(round) && !waiting(round);
    drawGrid($('diagonal-board'), {
      w: size.w,
      h: size.h,
      line: state.line || lockOpen,
      fresh,
      marks,
      refused: playing ? refused : null,
      hits: showPoints || finishedSize ? hitsOf(size.w, size.h) : [],
      labels: {
        board: fill(T.labels.board, { n: size.w, k: size.h }),
        cell: (cell, on) => fill(T.labels.cell, { no: ordinal(Math.floor(cell / size.w) + 1), k: (cell % size.w) + 1, face: T.labels.faces[on ? 'marked' : 'plain'] }),
      },
      onCell: canTap ? tapCell : undefined,
    });
  }

  /** 표 만들기가 끝나면 오른쪽 칸이 끝난 뒤 고르기로 바뀌므로, 다 채운 표를 판 자리에 크게 그린다 */
  function drawDoneTable(round) {
    const root = $('diagonal-board');
    root.className = 'dx-done-table';
    drawTable(root, { className: 'dx-table big', head: T.table.head, rows: tableRows(round) });
  }

  function drawSame(round, playing, showPoints) {
    const { board } = round;
    const state = stateOf(round);
    drawOptions($('diagonal-board'), {
      target: [board.w, board.h],
      options: board.options,
      picks: state.marks,
      hitsOf: showPoints ? hitsOf : null,
      reveal: round.done && round.outcome === 'solved' ? reveal : null,
      texts: optionTexts(board),
      onPick: playing ? pickOption : undefined,
    });
  }

  /** 끝난 뒤와 풀이에서 판마다 보이는 것: 대각선, 꼭짓점, 지나는 칸 수 */
  const reveal = { hitsOf, count: (w, h) => fill(T.labels.passed, { n: countOf(w, h) }) };

  const optionTexts = (board) => ({
    target: T.labels.target,
    size: (w, h) => [`${T.table.head[0]} ${fill(T.make.size, { n: w })}`, `${T.table.head[1]} ${fill(T.make.size, { n: h })}`],
    option: (at, on) => fill(T.labels.option, { n: board.options[at][0], k: board.options[at][1], face: T.labels.picks[on ? 'on' : 'off'] }),
  });

  /** 오른쪽 칸: 대각선 긋기, 다음 크기로, 자물쇠와 숫자판, 표, 다 골랐어요 */
  function drawPad(round, playing, state) {
    const { board } = round;
    const tapping = isTapping(round);
    $('diagonal-draw-box').hidden = !tapping;
    if (tapping) {
      // 짐작하는 동안에는 자물쇠와 표가 함께 보이게 긋기 단추를 감춘다
      $('diagonal-draw').hidden = waiting(round) || needGuess(round);
      $('diagonal-draw').disabled = !playing || state.line || needGuess(round);
      $('diagonal-next').hidden = !(playing && waiting(round));
      $('diagonal-guess-line').hidden = round.guess === null;
      $('diagonal-guess-line').textContent = round.guess === null ? '' : fill(T.lock.guessed, { n: round.guess });
    }
    const lock = locking(round);
    $('diagonal-lock-box').hidden = !lock;
    if (lock) {
      const opened = board.kind === 'lock' && round.done && round.outcome === 'solved';
      $('diagonal-lock').classList.toggle('open', opened);
      $('diagonal-lock').hidden = board.kind !== 'lock';
      const size = board.kind === 'lock' ? board : sizeNow(round);
      $('diagonal-ask').textContent = opened ? T.lock.opened : board.kind === 'lock' ? T.lock.ask : fill(T.lock.guess, { n: size.w, k: size.h });
      $('diagonal-typed').textContent = round.typed;
      const typing = playing;
      $('diagonal-keys').hidden = !typing;
      $('diagonal-put').hidden = !typing;
      $('diagonal-put').textContent = T.buttons[board.kind === 'lock' ? 'put-lock' : 'put-guess'];
      $('diagonal-put').disabled = round.typed === '';
      for (const key of $('diagonal-keys').querySelectorAll('button')) {
        if (key.dataset.n === 'erase') key.disabled = round.typed === '';
        else key.disabled = round.typed.length >= TYPE_LIMIT || (key.dataset.n === '0' && round.typed === '');
      }
    }
    $('diagonal-table-box').hidden = board.kind !== 'table';
    if (board.kind === 'table') drawTable($('diagonal-table'), { head: T.table.head, rows: tableRows(round) });
    $('diagonal-same-box').hidden = board.kind !== 'same';
    if (board.kind === 'same') $('diagonal-check').disabled = !playing;
  }

  /** 표의 줄: 가로, 세로, 짐작, 지나는 칸, 꼭짓점. 아직 세지 않은 칸은 비워 둔다 */
  function tableRows(round) {
    return stepsFor(round).map((size, index) => {
      const result = round.results[index];
      const guess = result ? result.guess : index === round.step ? round.guess : null;
      return {
        now: index === round.step && !round.done,
        cells: [String(size.w), String(size.h), size.guess ? (guess === null || guess === undefined ? '?' : String(guess)) : '', result ? String(result.count) : '', result ? String(result.hits) : ''],
      };
    });
  }

  function statusOf(round) {
    const { kind } = round.board;
    if (round.done && round.outcome === 'solved') {
      if (kind === 'lock') return T.status['lock-done'];
      if (kind === 'same') return T.status['same-done'];
      if (kind === 'table') return T.status['table-done'];
      return T.status.done;
    }
    if (round.done || !isTapping(round)) return '';
    if (waiting(round)) return rowLine(round.results[round.step]);
    if (needGuess(round)) return T.status['guess-first'];
    return stateOf(round).line ? T.status.tap : T.status.start;
  }

  /** 표에 적은 줄을 말하는 한 줄 */
  const rowLine = (result) =>
    result.guess === null ? fill(T.status.row, { face: sizeName(result.w, result.h), n: result.count }) : fill(T.status['row-guess'], { face: sizeName(result.w, result.h), n: result.count, k: result.guess });

  /** 한 일을 적고 다시 그린다 */
  function step(round, move) {
    round.trail = [...round.trail, move];
    round.moveCount += 1;
    flash = null;
    refused = null;
  }

  // ---- 대각선 긋기와 칸 누르기 ----
  function drawLine() {
    const { round } = frame;
    if (!round || round.done || !isTapping(round) || waiting(round) || needGuess(round) || stateOf(round).line) return;
    step(round, 'line');
    fresh = true;
    frame.note('line', { w: sizeNow(round).w, h: sizeNow(round).h });
    draw();
    frame.persist();
  }

  function tapCell(cell) {
    const { round } = frame;
    if (!round || round.done || !isTapping(round) || waiting(round)) return;
    const size = sizeNow(round);
    if (!Number.isInteger(cell) || cell < 0 || cell >= size.w * size.h) return;
    // 긋기 전에는 칠하지 않는다
    if (!stateOf(round).line) {
      round.earlyCount += 1;
      frame.note('early', { cell });
      flash = T.status[needGuess(round) ? 'guess-first' : 'start'];
      refused = null;
      draw();
      frame.keep();
      return;
    }
    // 선이 지나지 않는 칸은 칠하지 않고 사실 하나만 적는다
    const fact = cellFact(size.w, size.h, cell);
    if (fact !== null) {
      round.offCount += 1;
      frame.note('off', { cell, fact });
      flash = T.status[fact];
      refused = cell;
      draw();
      frame.keep();
      return;
    }
    step(round, cell);
    const marks = stateOf(round).marks;
    frame.note('cell', { cell, on: marks.includes(cell) });
    if (allFound(size, marks)) {
      completeStep(round);
      return;
    }
    draw();
    frame.persist();
  }

  /** 지금 크기를 다 칠했다: 표에 적는다. 마지막 크기면 판이 끝난다 */
  function completeStep(round) {
    const size = sizeNow(round);
    const { count: n, hits } = sizeOnce(size.w, size.h);
    round.results = [...round.results, { w: size.w, h: size.h, count: n, hits, guess: size.guess ? round.guess : null }];
    frame.note('found', { w: size.w, h: size.h, count: n });
    if (round.results.length === stepsFor(round).length) {
      round.answers.push({ t: frame.stamp(), answer: 'done', correct: true, guess: null });
      frame.note('answer', { answer: 'done', correct: true });
      frame.finish('solved');
      return;
    }
    flash = null;
    draw();
    frame.persist();
  }

  /** "다음 크기로" */
  function nextStep() {
    const { round } = frame;
    if (!round || round.done || !waiting(round)) return;
    round.step += 1;
    round.trail = [];
    round.guess = null;
    flash = null;
    refused = null;
    frame.note('next', { step: round.step });
    draw();
    frame.persist();
    const size = sizeNow(round);
    frame.say(fill(T.play[size.guess ? 'next-guess' : 'next'], { face: sizeName(size.w, size.h) }));
  }

  function undo() {
    const { round } = frame;
    if (round.done || waiting(round) || round.trail.length === 0) return;
    round.trail = round.trail.slice(0, -1);
    round.undoCount += 1;
    flash = null;
    refused = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || waiting(round) || round.trail.length === 0) return;
    round.trail = [];
    round.resetCount += 1;
    flash = null;
    refused = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  // ---- 자물쇠: 짐작과 큰 판 맞히기 ----
  function press(key) {
    const { round } = frame;
    if (!round || round.done || !locking(round)) return;
    if (key === 'erase') round.typed = round.typed.slice(0, -1);
    else if (/^\d$/.test(key) && round.typed.length < TYPE_LIMIT && !(key === '0' && round.typed === '')) round.typed += key;
    else return;
    draw();
    frame.persist();
  }

  /** 넣은 수를 낸다: 짐작이면 적어 두고, 큰 판이면 열어 본다 */
  function put() {
    const { round } = frame;
    if (!round || round.done || !locking(round) || round.typed === '') return;
    const value = Number(round.typed);
    round.typed = '';
    flash = null;
    refused = null;
    if (round.board.kind !== 'lock') {
      round.guess = value;
      frame.note('guess', { value });
      draw();
      frame.persist();
      frame.say(T.play.guessed);
      return;
    }
    const truth = frame.solution.count;
    const correct = value === truth;
    round.tryCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `lock:${value}`, correct, guess: correct ? null : value < truth ? 'fewer' : 'more' });
    frame.note('answer', { answer: value, correct });
    if (correct) {
      frame.finish('solved');
      return;
    }
    round.wrongCount += 1;
    draw();
    frame.persist();
    frame.say(fill(T.play[value < truth ? 'more' : 'fewer'], { n: value }));
  }

  // ---- 같은 수 찾기 ----
  function pickOption(at) {
    const { round } = frame;
    if (!round || round.done || round.board.kind !== 'same' || !Number.isInteger(at) || at < 0 || at >= round.board.options.length) return;
    step(round, at);
    frame.note('pick', { at, on: stateOf(round).marks.includes(at) });
    draw();
    frame.persist();
  }

  /** "다 골랐어요": 고른 판이 같은 수인 판과 꼭 같으면 끝난다. 아니면 다른 판의 수나 빠진 판의 수만 말한다 */
  function checkSame() {
    const { round, solution } = frame;
    if (!round || round.done || round.board.kind !== 'same') return;
    const picks = stateOf(round).marks;
    if (picks.length === 0) {
      frame.say(T.play['same-empty']);
      return;
    }
    const wrong = picks.filter((at) => !solution.answer.includes(at));
    const missing = solution.answer.filter((at) => !picks.includes(at));
    const correct = wrong.length === 0 && missing.length === 0;
    round.tryCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `same:${picks.join('.')}`, correct, guess: correct ? null : wrong.length > 0 ? 'wrong' : 'missing' });
    frame.note('answer', { answer: picks.slice(), correct });
    if (correct) {
      frame.finish('solved');
      return;
    }
    round.wrongCount += 1;
    flash = null;
    draw();
    frame.persist();
    frame.say(wrong.length > 0 ? fill(T.play['same-wrong'], { n: wrong.length }) : fill(T.play['same-missing'], { n: missing.length }));
  }

  // ---- 꼭짓점 지나는 곳 보기 ----
  function togglePoints() {
    const { round } = frame;
    if (!round || round.done) return;
    round.pointsOn = !round.pointsOn;
    if (round.pointsOn) {
      round.pointsShown = true;
      round.pointsCount += 1;
    }
    flash = null;
    refused = null;
    frame.note('points-tool', { on: round.pointsOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  const hitsLine = (hits) => (hits > 0 ? fill(T.right.hits, { n: hits }) : T.right['no-hits']);

  function rightLine(round, solution) {
    const parts = [];
    const { board } = round;
    if (board.kind === 'tap') {
      parts.push(fill(T.right.tap, { n: solution.count }), hitsLine(solution.hits));
      if (round.results[0]?.guess !== null && round.results[0]?.guess !== undefined) parts.push(fill(T.right.guess, { k: round.results[0].guess }));
      if (round.mode === 'tap' && !round.side) parts.push(T.right['tap-next']);
    } else if (board.kind === 'table') {
      parts.push(fill(T.right.table, { n: round.results.length }));
      for (const result of round.results.filter((item) => item.guess !== null)) parts.push(fill(T.right['table-guess'], { face: sizeName(result.w, result.h), k: result.guess, n: result.count }));
    } else if (board.kind === 'lock') {
      parts.push(fill(T.right.lock, { n: solution.count }), hitsLine(solution.hits));
      if (round.tryCount > 1) parts.push(fill(T.right['lock-tries'], { n: round.tryCount }));
    } else {
      parts.push(fill(T.right.same, { n: solution.count, k: solution.answer.length }));
      if (round.tryCount > 1) parts.push(fill(T.right['same-tries'], { n: round.tryCount }));
    }
    // 이 형식의 판을 처음 끝까지 했으면 "왜 그럴까?"가 열렸다고 알려 준다
    const finished = new Set(frame.records().filter((record) => record.kind === 'round' && record.format === FORMAT && record.outcome === 'solved').map((record) => record.id));
    if (!round.side && finished.size === 1 && finished.has(round.id)) parts.push(T.right['why-open']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    // 그림 석 장이 한 줄에 들어가게 사이를 조금 좁힌다
    row.className = 'figure-row dx-row';
    row.append(...cards);
    return row;
  }

  /** 한 크기의 풀이 그림: 선, 지나는 칸, 꼭짓점 */
  const answerView = (w, h) => ({ w, h, line: true, marks: sizeOnce(w, h).cells, hits: hitsOf(w, h) });
  const noteOf = (w, h) => {
    const { count: n, hits } = sizeOnce(w, h);
    return hits > 0 ? fill(T.solution['note-hits'], { face: sizeName(w, h), n, k: hits }) : fill(T.solution.note, { face: sizeName(w, h), n });
  };

  /** 풀이: 칸 누르기와 큰 판은 지나는 칸, 표는 크기마다, 같은 수 찾기는 같은 수인 판에 굵은 테두리 */
  function solutionPages(round, solution) {
    const { board } = round;
    if (board.kind === 'table') {
      const cards = solution.steps.map(({ w, h }) => gridCard(answerView(w, h), noteOf(w, h)));
      return [{ say: T.solution.table, nodes: [rowOf(cards)] }];
    }
    if (board.kind === 'same') {
      const box = document.createElement('div');
      drawOptions(box, { target: [board.w, board.h], options: board.options, answer: solution.answer, reveal, texts: optionTexts(board) });
      return [{ say: fill(T.solution.same, { n: solution.count }), nodes: [box] }];
    }
    const say = `${fill(T.solution.tap, { n: solution.count })} ${hitsLine(solution.hits)}`;
    return [{ say, nodes: [rowOf([gridCard(answerView(board.w, board.h), noteOf(board.w, board.h), { big: true })])] }];
  }

  /** "왜 그럴까?"의 그림 하나: 판이나 표 */
  function figureNode(item, many) {
    if (item.table) {
      const box = document.createElement('div');
      box.className = 'dx-why-table';
      drawTable(box, {
        className: 'dx-table why',
        head: T.whyTable.head,
        rows: item.table.map(([w, h]) => ({ cells: [String(w), String(h), String(gcd(w, h)), fill(T.whyTable.formula, { n: w, k: h, f: gcd(w, h) }), String(countOf(w, h))] })),
      });
      if (item.note) {
        const note = document.createElement('p');
        note.className = 'strip-note';
        note.textContent = item.note;
        box.append(note);
      }
      return box;
    }
    const { w, h } = item;
    const view = {
      w,
      h,
      line: item.line === true,
      marks: item.cells ? sizeOnce(w, h).cells : [],
      hits: item.hits ? hitsOf(w, h) : [],
      cross: item.cross ? crossingsOf(w, h) : null,
      joins: item.joins ? gcd(w, h) : 0,
    };
    return gridCard(view, item.note, { big: many === 1, mid: many === 2 });
  }

  /** "왜 그럴까?": 4×2에서 짐작이 깨진다 → 금을 넘을 때마다 새 칸 → 꼭짓점에서는 한 번 → 작은 판이 이어진 모양 → 수학의 이름(최대공약수) */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map((item) => figureNode(item, slide.figures.length)))];
      },
    }));
  }

  // ---- 직접 만들기: 가로 칸 수와 세로 칸 수를 정하면 선생님이 긋고 센다 ----
  const draftOk = (saved) => saved && Number.isInteger(saved.w) && Number.isInteger(saved.h) && saved.w >= MIN_SIDE && saved.w <= MAX_SIDE && saved.h >= MIN_SIDE && saved.h <= MAX_SIDE;

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? { w: saved.w, h: saved.h } : { ...FIRST_DRAFT };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { w, h } = draft;
    $('diagonal-make-w').textContent = fill(T.make.size, { n: w });
    $('diagonal-make-h').textContent = fill(T.make.size, { n: h });
    $('diagonal-make-w-fewer').disabled = w <= MIN_SIDE;
    $('diagonal-make-w-more').disabled = w >= MAX_SIDE;
    $('diagonal-make-h-fewer').disabled = h <= MIN_SIDE;
    $('diagonal-make-h-more').disabled = h >= MAX_SIDE;
    drawGrid($('diagonal-make-board'), made ? answerView(w, h) : { w, h });
    $('diagonal-make-result').textContent = made ? made.line : '';
  }

  function resize(w, h) {
    if (w < MIN_SIDE || w > MAX_SIDE || h < MIN_SIDE || h > MAX_SIDE) return;
    const had = made !== null;
    draft = { w, h };
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (had) frame.talkers.make.say(T.make.changed);
  }

  /** 선생님이 긋고 센다: 지나는 칸을 칠하고 꼭짓점을 찍고, 칸 수와 꼭짓점의 수를 말한다 */
  function solveDraft() {
    const { w, h } = draft;
    const { count: n, hits } = sizeOnce(w, h);
    made = { line: `${fill(T.make.result, { n })} ${hitsLine(hits)}` };
    drawMake();
    const now = new Date().toISOString();
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: now,
      endedAt: now,
      board: boardOfSize(w, h),
      solution: { count: n, hits },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판) */
  function madeBoard() {
    if (!draft || !draftOk(draft)) return null;
    return boardOfSize(draft.w, draft.h);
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
  $('diagonal-draw').addEventListener('click', drawLine);
  $('diagonal-next').addEventListener('click', nextStep);
  $('diagonal-put').addEventListener('click', put);
  $('diagonal-check').addEventListener('click', checkSame);
  $('diagonal-points').addEventListener('click', togglePoints);
  $('diagonal-keys').addEventListener('click', (event) => {
    const key = event.target.closest?.('button')?.dataset.n;
    if (key) press(key);
  });
  $('diagonal-make-w-fewer').addEventListener('click', () => resize(draft.w - 1, draft.h));
  $('diagonal-make-w-more').addEventListener('click', () => resize(draft.w + 1, draft.h));
  $('diagonal-make-h-fewer').addEventListener('click', () => resize(draft.w, draft.h - 1));
  $('diagonal-make-h-more').addEventListener('click', () => resize(draft.w, draft.h + 1));
  $('diagonal-make-solve').addEventListener('click', solveDraft);
  $('diagonal-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판(칸 누르기, 표 만들기, 큰 판, 같은 수 찾기)
      step: 0, // 칸을 누르는 크기의 차례(표 만들기만 바뀐다)
      trail: [], // 지금 크기에서 누른 차례('line'은 대각선 긋기, 수는 칸 번호). 같은 수 찾기는 누른 판의 번호
      guess: null, // 지금 크기의 짐작(짐작하는 크기만)
      results: [], // 다 칠한 크기마다 { w, h, count, hits, guess }
      typed: '', // 자물쇠에 넣는 중인 수
      moveCount: 0, // 긋고 칠하고 고른 수(무르고 되돌리기 전의 것까지 모두)
      offCount: 0, // 선이 지나지 않는 칸을 누른 수(칠하지 않는다)
      earlyCount: 0, // 긋기 전에 칸을 누른 수
      undoCount: 0,
      resetCount: 0,
      tryCount: 0, // 큰 판의 자물쇠를 열어 본 수, 같은 수 찾기의 "다 골랐어요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(열리지 않은 자물쇠, 같은 수 찾기의 맞지 않는 "다 골랐어요")
      pointsOn: false, // 지금 "꼭짓점 지나는 곳 보기"를 켜 두었는가
      pointsShown: false, // 한 번이라도 켰는가
      pointsCount: 0, // 켠 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && ['tap', 'lock'].includes(saved.board.kind);
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    const rung = rungOf(saved.level);
    return rung.mode === saved.mode && rung.kinds.includes(saved.board.kind);
  };

  /** 적어 둔 표의 줄이 그 크기를 센 것과 맞는가 */
  const resultsOk = (saved) => {
    const steps = stepsOf(saved.board);
    if (!Array.isArray(saved.results) || saved.results.length > steps.length) return false;
    return saved.results.every((item, index) => {
      const size = steps[index];
      const truth = sizeOnce(size.w, size.h);
      return item && item.w === size.w && item.h === size.h && item.count === truth.count && item.hits === truth.hits && (size.guess ? count(item.guess) : item.guess === null);
    });
  };

  return {
    id: FORMAT,
    T,
    padId: 'diagonal-pad',
    makeId: 'make-diagonal',
    // 판이 가로로 길다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-diagonal-sample', blank: 'home-diagonal-blank', ask: 'home-diagonal-ask', play: 'home-diagonal-play', pick: 'home-diagonal-pick', make: 'home-diagonal-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      const steps = stepsOf(saved.board);
      if (!Number.isInteger(saved.step) || saved.step < 0 || saved.step >= Math.max(1, steps.length)) return false;
      if (steps.length === 0 && saved.step !== 0) return false;
      if (!resultsOk(saved) || (steps.length > 0 && saved.results.length < saved.step)) return false;
      const size = steps[saved.step] ?? null;
      const state = saved.board.kind === 'same' ? replay(null, saved.trail, saved.board.options.length) : replay(size, saved.trail);
      if (!state.ok || (saved.board.kind === 'lock' && saved.trail.length > 0)) return false;
      if (!(saved.guess === null || count(saved.guess)) || (saved.guess !== null && !size?.guess)) return false;
      if (typeof saved.typed !== 'string' || !/^([1-9]\d?)?$/.test(saved.typed)) return false;
      if (![saved.moveCount, saved.offCount, saved.earlyCount, saved.undoCount, saved.resetCount, saved.tryCount, saved.wrongCount, saved.pointsCount].every(count)) return false;
      return [saved.pointsOn, saved.pointsShown].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('diagonal-board').hidden = !on;
      $('diagonal-count').hidden = !on;
      $('diagonal-points').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      flash = null;
      refused = null;
      fresh = false;
    },
    draw,
    ended() {
      flash = null;
      refused = null;
    },
    ruleLine(round) {
      const { board } = round;
      if (board.kind === 'tap') return T.rules[board.guess ? 'guess' : 'tap'];
      if (board.kind === 'table') return T.rules.table;
      return fill(T.rules[board.kind], { n: board.w, k: board.h });
    },
    hints(round) {
      if (round.mode === 'made') return T.hints.made;
      const { board } = round;
      return T.hints[board.kind === 'tap' ? (board.guess ? 'guess' : 'tap') : board.kind];
    },
    touched: (round) => round.moveCount > 0 || round.pointsCount > 0 || round.tryCount > 0 || round.guess !== null || round.results.length > 0 || round.offCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const state = stateOf(round);
      return { step: round.step, line: state.line, marks: state.marks, guess: round.guess, results: round.results.length, typed: round.typed };
    },
    /** 이 판보다 작은 판: 같은 꼴의 더 작은 크기를 칸 누르기로 */
    smaller: (round, turn) => smallerDiagonal({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const state = stateOf(round);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: true, count: solution.count ?? null, hits: solution.hits ?? null, steps: solution.steps ?? null, answer: solution.answer ?? null },
        // 질문 힌트와 "꼭짓점 지나는 곳 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.pointsShown ? 1 : 0),
        pointsShown: round.pointsShown,
        pointsCount: round.pointsCount,
        // 판을 떠날 때의 모습
        step: round.step,
        trail: round.trail,
        marks: state.marks,
        guess: round.guess,
        results: round.results,
        moveCount: round.moveCount,
        offCount: round.offCount,
        earlyCount: round.earlyCount,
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
    /** 글자판이 있는 기기: 자물쇠의 숫자와 지우기, 넣기. 칸과 단추는 저마다 Enter와 빈칸 글쇠로 누른다 */
    onKey(event) {
      const { round } = frame;
      if (!round || $('diagonal-pad').hidden || round.done || !locking(round)) return;
      if (/^\d$/.test(event.key)) press(event.key);
      else if (event.key === 'Backspace') press('erase');
      else if (event.key === 'Enter' && !event.target.closest?.('button')) put();
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawPicture(root, board);
    },
    drawBlank(root) {
      drawGrid(root, { ...BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 크기와 그은 선, 칠한 칸 */
    drawResume(root, saved) {
      if (saved.board.kind === 'tap' || saved.board.kind === 'table') {
        const size = stepsOf(saved.board)[saved.step] ?? stepsOf(saved.board)[0];
        const state = replay(size, saved.trail ?? []);
        drawGrid(root, { w: size.w, h: size.h, line: state.ok && state.line, marks: state.ok ? state.marks : [], small: true });
        return;
      }
      drawPicture(root, saved.board);
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawGrid(root, { ...BLANK, small: true });
        return;
      }
      drawPicture(root, generateBoard(entry.level, entry.picture.seed).board);
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };

  /** 판의 작은 그림: 칸 누르기와 표는 첫 크기에 선을 그은 모습, 큰 판과 같은 수 찾기는 판(기준 판)만 */
  function drawPicture(root, board) {
    if (board.kind === 'tap' || board.kind === 'table') {
      const [size] = stepsOf(board);
      drawGrid(root, { w: size.w, h: size.h, line: true, small: true });
      return;
    }
    drawGrid(root, { w: board.w, h: board.h, small: true });
  }
}
