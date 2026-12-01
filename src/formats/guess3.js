// 세 자리 맞히기: 판 화면에서 이 형식이 맡는 부분(적힌 줄의 표, 숨은 줄을 넣는 칸과 숫자판, 물을 줄 고르기, 숫자 지우기 판,
// 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기(줄과 맞는 자리 수를 넣으면 선생님이 맞는 숨은 줄을 센다).
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/guess3.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 숨은 줄은 숫자 카드 몇 장이고, 같은 숫자가 여러 번 나와도 된다. 적힌 줄마다 숨은 줄과 같은 자리에 같은 숫자인 곳의 수만 적혀 있다.
// 오른쪽 칸의 숨은 줄 칸을 누르고 숫자판으로 숫자를 넣은 뒤 "확인"을 누른다.
//   적힌 줄과 모두 맞으면(그런 숨은 줄은 하나뿐이다) 판이 끝난다.
//   맞지 않으면 틀렸다고 하지 않고, 맞지 않는 첫 줄과 그 줄에서 같은 자리에 같은 숫자인 곳의 수를 말한다.
//   그 줄 바로 아래에 넣은 줄을 적고, 같은 자리에 같은 숫자인 카드에 두 겹 테두리를 둘러 나란히 견줘 보게 한다.
// 물을 줄 고르기(4단계): 선생님이 내놓은 줄 셋 가운데 하나를 골라 묻는다. 선생님은 숨은 줄을 미리 정해 두지 않고,
//   숨은 줄이 가장 많이 남는 쪽으로 답한다(src/core/guess3.js). 고른 줄로 물으면 많아야 몇 개가 남는지와 대답을 말한다.
//   숨은 줄이 하나로 좁혀지기 전에 맞는 줄을 넣으면, 맞는 숨은 줄이 몇 개 더 있다는 사실만 말한다.
// 왼쪽 칸의 "숫자 지우기 판"은 아이의 메모다. 자리마다 숫자를 눌러 지우고 다시 누르면 되살린다. 판은 스스로 아무것도 지우지 않는다.
// 무르기와 처음으로는 지우기 판의 표시와 물은 줄을 되돌린다. 넣는 칸의 숫자는 숫자판의 "지우기"로 고친다.
import T from '../content/guess3.json';
import { LADDER, MAKE_FIRST, MAKE_LEVEL, MAKE_MAX_ROWS, MAKE_SHAPES, TOP_LEVEL, generateBoard, madeBoard as madeOf, nextSeed, rungOf } from '../core/guess3-ladder.js';
import {
  MAX_ASKS,
  answerFor,
  bestAsks,
  candidatesOf,
  checkBoard,
  clashOf,
  cluesOk,
  copyBoard,
  copyClues,
  firstMismatch,
  matchCount,
  offersFor,
  openDigits,
  replayAsks,
  rowOk,
  solve,
  trailOf,
  uselessClues,
  worstOf,
  zeroCrossed,
} from '../core/guess3.js';
import { smallerGuess3 } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { drawCases, drawNotes, drawOffers, drawSlots, drawTable, figureCard } from '../ui/guess3-board.js';

const FORMAT = 'guess3';
const MODES = ['zero', 'pair', 'wide', 'ask', 'four', 'made'];
/** 무르기 기록을 간직하는 수의 위 끝 */
const MAX_HISTORY = 80;
/** 직접 만들기에서 맞는 숨은 줄을 적어 보이는 수의 위 끝 */
const MAKE_LIST = 4;
/** 처음 화면의 그림에 보이는 적힌 줄의 수의 위 끝 */
const MINI_ROWS = 3;

const count = (value) => Number.isInteger(value) && value >= 0;
const isAsk = (round) => round.board.kind === 'ask';
const blankRow = (places) => Array.from({ length: places }, () => '');
const crossedOk = (notes, board) => Array.isArray(notes) && notes.length === board.places && notes.every((item) => typeof item === 'string' && [...item].every((digit, at) => board.digits.includes(digit) && item.indexOf(digit) === at));
const rangeOf = (digits) => fill(T.words.range, { k: digits[0], n: digits.at(-1) });

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createGuess3(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 하면 지운다
  let draft = null; // 직접 만들기에서 만들던 표 { shape, rows }
  let typed = []; // 직접 만들기에서 넣는 중인 줄
  let typedAt = 0;
  let typedCount = null; // 직접 만들기에서 고른 맞는 자리 수
  let made = null; // 직접 만들기에서 선생님이 따진 것(표를 고치면 지운다)

  // ---- 판의 지금 모습 ----
  /** 처음 적힌 줄과 물은 줄 */
  const cluesOf = (round) => [...round.board.clues, ...round.asked.map((entry) => ({ guess: entry.guess, count: entry.count }))];
  /** 지금까지의 줄과 모두 맞는 숨은 줄들 */
  const aliveOf = (round) => candidatesOf(round.board.places, round.board.digits, cluesOf(round));
  const snapOf = (round) => ({ notes: round.notes.slice(), asked: round.asked.map((entry) => ({ ...entry })) });
  function pushSnap(round) {
    round.history = [...round.history, snapOf(round)].slice(-MAX_HISTORY);
  }
  /** 숫자 지우기 판에 적어 둔 것이 있는가 */
  const hasNotes = (round) => round.notes.some((item) => item !== '');

  // ---- 판 ----
  /** 넣는 칸의 읽어 주는 이름 */
  const slotLabel = (at, ch) => (ch === '' ? fill(T.labels['slot-empty'], { f: T.places[at] }) : fill(T.labels.slot, { f: T.places[at], n: ch }));
  /** 숫자를 넣은 다음 갈 자리: 뒤쪽의 빈 자리, 없으면 앞쪽의 빈 자리, 다 찼으면 다음 자리(끝이면 맨 앞) */
  function nextAt(chars, at) {
    const later = chars.findIndex((ch, place) => ch === '' && place > at);
    if (later >= 0) return later;
    const first = chars.indexOf('');
    return first >= 0 ? first : (at + 1) % chars.length;
  }
  /** 표의 줄 하나 */
  const clueRow = (clue, at, kind = '') => ({ kind, no: String(at + 1), guess: clue.guess, say: fill(T.say, { n: clue.count }) });

  function tableRows(round) {
    const rows = [];
    const clues = cluesOf(round);
    const given = round.board.clues.length;
    clues.forEach((clue, at) => {
      const flagged = !round.done && round.flag && round.flag.at === at;
      const row = clueRow(clue, at, flagged ? 'flagged' : at >= given ? 'asked' : '');
      if (at >= given && !flagged) row.flag = T.rows.asked;
      rows.push(row);
      if (flagged) {
        // 맞지 않는 줄 바로 아래에 넣은 줄을 적고, 같은 자리에 같은 숫자인 카드를 짚는다
        const mine = round.flag.row;
        const rings = [...mine].map((digit, place) => (digit === clue.guess[place] ? place : -1)).filter((place) => place >= 0);
        rows.push({ kind: 'mine', no: T.rows.mine, guess: mine, rings, say: fill(T.same, { n: rings.length }) });
      }
    });
    if (round.done) {
      const alive = aliveOf(round);
      if (alive.length === 1) rows.push({ kind: 'answer', no: T.rows.answer, guess: alive[0], say: '' });
    }
    return rows;
  }

  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const ask = isAsk(round);
    const alive = aliveOf(round);
    drawTable($('guess3-table'), { rows: tableRows(round), label: T.labels.table, follow: true });
    $('guess3-notes').hidden = !round.notesOn;
    if (round.notesOn) {
      drawNotes($('guess3-notes'), {
        places: board.places,
        digits: board.digits,
        crossed: round.notes,
        names: T.places,
        title: T.labels.notes,
        label: (at, digit, off) => fill(T.labels[off ? 'cell-crossed' : 'cell'], { f: T.places[at], n: digit }),
        onTap: playing ? tapNote : undefined,
      });
    }
    $('guess3-board').classList.toggle('with-notes', round.notesOn);

    // 판 아래: 할 일이나 사실 한 줄, 물은 줄의 수(물을 줄 고르기만)
    $('guess3-status').textContent = flash ?? statusOf(round, alive);
    $('guess3-asked-line').hidden = !ask;
    $('guess3-asked').textContent = String(round.asked.length);
    $('undo').disabled = !playing || round.history.length === 0;
    $('reset').disabled = !playing || !(hasNotes(round) || round.asked.length > 0);

    // 오른쪽 칸: 물을 줄, 숨은 줄 넣기
    const asking = ask && playing && alive.length > 1 && round.asked.length < MAX_ASKS;
    $('guess3-ask-box').hidden = !asking;
    if (asking) {
      const offers = offersFor(board, alive, round.asked.length, round.asked);
      if (!offers.includes(round.picked)) round.picked = null;
      drawOffers($('guess3-offers'), { offers, picked: round.picked, label: (guess) => fill(T.labels.offer, { f: [...guess].join(' ') }), onTap: pickOffer });
      $('guess3-ask').disabled = round.picked === null;
    }
    drawSlots($('guess3-slots'), {
      chars: round.typed,
      at: playing ? round.at : -1,
      label: slotLabel,
      onTap: playing ? pickSlot : undefined,
    });
    drawKeys($('guess3-keys'), board.digits, round.typed, round.at, !playing);
    $('guess3-submit').disabled = !playing || round.typed.some((ch) => ch === '');

    // 왼쪽 칸: 숫자 지우기 판
    $('guess3-notes-tool').textContent = T.tool[round.notesOn ? 'on' : 'off'];
    $('guess3-notes-tool').setAttribute('aria-pressed', String(round.notesOn));
    frame.showWhy();
  }

  function statusOf(round, alive) {
    if (round.done) return alive.length === 1 ? T.status.done : '';
    if (isAsk(round) && alive.length === 1) return T.status.found;
    if (round.typed.every((ch) => ch !== '')) return T.status.full;
    if (isAsk(round) && round.typed.every((ch) => ch === '')) return round.picked === null ? T.status.pick : T.status.picked;
    return T.status.start;
  }

  /** 숫자판: 판의 숫자만 보이고, 고른 자리가 없으면 누를 수 없다 */
  function drawKeys(root, digits, chars, at, off) {
    for (const button of root.querySelectorAll('button')) {
      const key = button.dataset.key;
      if (key === 'erase') button.disabled = off || chars.every((ch) => ch === '');
      else {
        button.hidden = !digits.includes(key);
        button.disabled = off || at < 0;
      }
    }
    // 지우기는 두 칸을 차지한다: 숫자 넷은 세 칸씩 두 줄, 여섯은 네 칸씩 두 줄, 열은 네 칸씩 세 줄
    root.style.setProperty('--cols', String(digits.length <= 4 ? 3 : 4));
  }

  // ---- 숨은 줄 넣기 ----
  function pickSlot(at) {
    const { round } = frame;
    if (!round || round.done || at < 0 || at >= round.board.places) return;
    round.at = at;
    flash = null;
    draw();
    frame.keep();
  }

  /** 고른 자리에 숫자를 넣고 다음 빈 자리(없으면 다음 자리)로 간다 */
  function pressKey(key) {
    const { round } = frame;
    if (!round || round.done) return;
    const { digits } = round.board;
    flash = null;
    if (key === 'erase') {
      // 고른 자리가 비어 있으면 앞 자리를 지운다
      let at = round.at;
      if (round.typed[at] === '' && at > 0) at -= 1;
      if (round.typed[at] === '') return;
      round.typed = round.typed.map((ch, place) => (place === at ? '' : ch));
      round.at = at;
    } else {
      if (!digits.includes(key) || round.at < 0) return;
      round.typed = round.typed.map((ch, place) => (place === round.at ? key : ch));
      round.at = nextAt(round.typed, round.at);
    }
    // 넣는 줄을 고치면 견줘 보던 줄은 지운다(이제 넣은 줄과 다르다)
    round.flag = null;
    round.typeCount += 1;
    draw();
    frame.keep();
  }

  /** "확인" */
  function submit() {
    const { round } = frame;
    if (!round || round.done || round.typed.some((ch) => ch === '')) return;
    const row = round.typed.join('');
    if (!rowOk(row, round.board.places, round.board.digits)) return;
    const clues = cluesOf(round);
    const at = firstMismatch(row, clues);
    round.tries = [...round.tries, row];
    flash = null;
    if (at < 0) {
      const alive = aliveOf(round);
      if (alive.length === 1 && alive[0] === row) {
        round.flag = null;
        round.answers.push({ t: frame.stamp(), answer: row, correct: true, guess: null });
        frame.note('answer', { answer: row, correct: true });
        frame.finish('solved');
        return;
      }
      // 물을 줄 고르기에서 아직 숨은 줄이 하나로 좁혀지지 않았다
      round.wrongCount += 1;
      round.answers.push({ t: frame.stamp(), answer: row, correct: false, guess: 'not-pinned', left: alive.length });
      frame.note('answer', { answer: row, correct: false, guess: 'not-pinned', left: alive.length });
      draw();
      frame.persist();
      frame.say(fill(T.play.notyet, { n: alive.length - 1 }));
      return;
    }
    const clue = clues[at];
    const has = matchCount(row, clue.guess);
    round.wrongCount += 1;
    round.flag = { at, row };
    round.answers.push({ t: frame.stamp(), answer: row, correct: false, guess: 'mismatch', row: at + 1, has, said: clue.count });
    frame.note('answer', { answer: row, correct: false, guess: 'mismatch', row: at + 1, has, said: clue.count });
    draw();
    frame.persist();
    frame.say(fill(T.play.mismatch, { no: ordinal(at + 1), n: has, k: clue.count }));
  }

  // ---- 물을 줄 고르기 ----
  function pickOffer(guess) {
    const { round } = frame;
    if (!round || round.done || !isAsk(round)) return;
    round.picked = round.picked === guess ? null : guess;
    flash = null;
    draw();
    frame.keep();
  }

  /** "이 줄을 물어보기": 선생님은 숨은 줄이 가장 많이 남는 쪽으로 답한다 */
  function askPicked() {
    const { round } = frame;
    if (!round || round.done || !isAsk(round) || round.picked === null || round.asked.length >= MAX_ASKS) return;
    const alive = aliveOf(round);
    const offers = offersFor(round.board, alive, round.asked.length, round.asked);
    const guess = round.picked;
    if (alive.length < 2 || !offers.includes(guess)) return;
    const worst = worstOf(alive, guess);
    const least = Math.min(...offers.map((item) => worstOf(alive, item)));
    const answer = answerFor(alive, guess, round.board.tie, round.asked.length);
    const left = alive.filter((row) => matchCount(row, guess) === answer).length;
    pushSnap(round);
    round.asked = [...round.asked, { guess, count: answer, left, worst, best: worst === least, t: frame.stamp() }];
    round.picked = null;
    round.askCount += 1;
    round.moveCount += 1;
    round.flag = null;
    flash = null;
    frame.note('ask', { guess, count: answer, left, worst, least });
    draw();
    frame.persist();
    const lines = [fill(T.play.asked, { n: worst, k: answer })];
    if (left === alive.length) lines.push(T.play['asked-same']);
    if (left === 1) lines.push(T.play['asked-one']);
    frame.say(lines.join(' '));
  }

  // ---- 숫자 지우기 판: 아이의 메모. 맞는지 판정하지 않는다 ----
  function tapNote(at, digit) {
    const { round } = frame;
    if (!round || round.done) return;
    pushSnap(round);
    const off = !round.notes[at].includes(digit);
    round.notes = round.notes.map((item, place) => (place !== at ? item : off ? [...item, digit].sort().join('') : item.replace(digit, '')));
    round.notesUsed = true;
    round.noteCount += 1;
    round.moveCount += 1;
    flash = null;
    frame.note('notes', { at, digit, off });
    draw();
    frame.persist();
  }

  function toggleNotes() {
    const { round } = frame;
    if (!round) return;
    round.notesOn = !round.notesOn;
    if (round.notesOn) round.notesOpened += 1;
    flash = null;
    if (!round.done) frame.note('notes-open', { on: round.notesOn });
    draw();
    frame.keep();
  }

  // ---- 무르기, 처음으로 ----
  function undo() {
    const { round } = frame;
    if (!round || round.done || round.history.length === 0) return;
    const snap = round.history[round.history.length - 1];
    round.history = round.history.slice(0, -1);
    // 지우기 판의 표시를 되돌렸으면 그 판이 보이게 한다
    if (snap.notes.join('|') !== round.notes.join('|')) round.notesOn = true;
    round.notes = snap.notes;
    round.asked = snap.asked;
    round.picked = null;
    round.flag = null;
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(물은 줄의 대답, 견준 줄)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (!round || round.done || !(hasNotes(round) || round.asked.length > 0)) return;
    pushSnap(round);
    round.notes = round.notes.map(() => '');
    round.asked = [];
    round.picked = null;
    round.flag = null;
    round.resetCount += 1;
    flash = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  // ---- 끝났을 때 하는 말: 한 일과 사실만 말한다 ----
  function rightLine(round) {
    const parts = [];
    if (isAsk(round)) {
      const k = round.asked.length;
      parts.push(fill(T.right['ask-done'], { k }));
      const best = round.asked.filter((entry) => entry.best).length;
      if (k > 0 && best === k) parts.push(T.right['ask-best']);
      else if (k > 0) parts.push(fill(T.right['ask-some'], { k, n: k - best }));
    } else {
      const n = round.board.clues.length;
      parts.push(round.tries.length <= 1 ? fill(T.right['table-first'], { n }) : fill(T.right['table-tries'], { n, k: round.tries.length }));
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

  /** 줄들과 줄마다 남는 숨은 줄의 수 */
  function trailRows(places, digits, clues, answer) {
    const { start, counts } = trailOf(places, digits, clues);
    const rows = [{ kind: 'start', no: T.rows.start, say: '', left: fill(T.rows.left, { n: start }) }];
    clues.forEach((clue, at) => rows.push({ ...clueRow(clue, at), left: fill(T.rows.left, { n: counts[at] }) }));
    if (answer) rows.push({ kind: 'answer', no: T.rows.answer, guess: answer, say: '' });
    return rows;
  }

  /** 풀이: 적힌 줄을 차례로 따질 때 남는 수와 숨은 줄. 물을 줄 고르기는 가장 적게 남을 수 있는 줄을 차례로 물을 때 */
  function solutionPages(round) {
    const { board } = round;
    if (board.kind === 'ask') {
      const best = bestAsks(board);
      const clues = [...board.clues, ...best.steps.map((step) => ({ guess: step.guess, count: step.count }))];
      const rows = trailRows(board.places, board.digits, clues, best.alive.length === 1 ? best.alive[0] : null);
      rows.forEach((row, at) => {
        if (at > board.clues.length && row.kind === '') row.flag = T.rows.asked;
      });
      return [{ say: T.solution.ask, nodes: [rowOf([figureCard([(root) => drawTable(root, { rows })], T.solution.note)])] }];
    }
    const answer = solve(board).answer;
    return [{ say: T.solution.table, nodes: [rowOf([figureCard([(root) => drawTable(root, { rows: trailRows(board.places, board.digits, board.clues, answer) })], T.solution.note)])] }];
  }

  /** "왜 그럴까?"의 그림 하나: 적힌 줄, 지우기 판(0자리 줄이 지운 숫자, 또는 남은 숨은 줄에 없는 숫자), 경우 나누기 */
  function figureNode(item) {
    const draws = [];
    // 경우를 나누는 줄은 굵은 테두리로 짚는다
    if (item.rows.length > 0) draws.push((root) => drawTable(root, { rows: item.rows.map((clue, at) => clueRow(clue, at, at === item.split ? 'flagged' : '')) }));
    if (item.grid) {
      const open = openDigits(item.places, item.digits, item.rows);
      const crossed = item.grid === 'zero' ? zeroCrossed(item.places, item.rows) : open.map((digits) => [...item.digits].filter((digit) => !digits.includes(digit)).join(''));
      draws.push((root) => drawNotes(root, { places: item.places, digits: item.digits, crossed, names: T.places }));
    }
    if (item.split !== undefined) {
      const clue = item.rows[item.split];
      const alive = candidatesOf(item.places, item.digits, item.rows);
      const lines = Array.from({ length: item.places }, (_, at) => fill(T.cases, { f: T.places[at], n: alive.filter((row) => row[at] === clue.guess[at]).length }));
      draws.push((root) => drawCases(root, lines));
    }
    return figureCard(draws, item.note);
  }

  /** "왜 그럴까?": 0자리 줄이 지우는 숫자 → 0자리 줄 둘이면 8가지 → 한 자리만 다른 두 줄 → 경우 나누기 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map(figureNode))];
      },
    }));
  }

  // ---- 직접 만들기: 줄과 맞는 자리 수를 넣어 표를 만든다 ----
  const shapeOf = (at) => MAKE_SHAPES[at];
  function draftOk(saved) {
    if (!saved || !Number.isInteger(saved.shape) || !shapeOf(saved.shape)) return false;
    const { places, digits } = shapeOf(saved.shape);
    return cluesOk(saved.rows, places, digits, MAKE_MAX_ROWS);
  }

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? { shape: saved.shape, rows: copyClues(saved.rows) } : { shape: MAKE_FIRST, rows: [] };
  }

  function clearEntry() {
    const { places } = shapeOf(draft.shape);
    typed = blankRow(places);
    typedAt = 0;
    typedCount = null;
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    clearEntry();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { places, digits } = shapeOf(draft.shape);
    const full = draft.rows.length >= MAKE_MAX_ROWS;
    $('guess3-make-shape').textContent = fill(T.make.shape, { n: places, f: fill(T.words['range-short'], { k: digits[0], n: digits.at(-1) }) });
    $('guess3-make-prev').disabled = draft.shape <= 0;
    $('guess3-make-next').disabled = draft.shape >= MAKE_SHAPES.length - 1;
    const marks = made?.clash ?? [];
    drawTable($('guess3-make-board'), {
      rows: draft.rows.map((clue, at) => clueRow(clue, at, marks.includes(at) ? 'flagged' : '')),
      label: T.labels.table,
      follow: true,
    });
    $('guess3-make-count').textContent = fill(T.make.count, { n: draft.rows.length });
    drawSlots($('guess3-make-slots'), {
      chars: typed,
      at: full ? -1 : typedAt,
      label: slotLabel,
      onTap: full
        ? undefined
        : (at) => {
            typedAt = at;
            drawMake();
          },
    });
    drawKeys($('guess3-make-keys'), digits, typed, full ? -1 : typedAt, full);
    const picks = Array.from({ length: places + 1 }, (_, n) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn g3-pick';
      button.dataset.n = String(n);
      button.textContent = String(n);
      button.setAttribute('aria-label', fill(T.make['pick-count'], { n }));
      button.disabled = full;
      button.setAttribute('aria-pressed', String(typedCount === n));
      return button;
    });
    $('guess3-make-counts').replaceChildren(...picks);
    // 넷까지는 한 줄에, 다섯이면 세 칸씩 두 줄
    $('guess3-make-counts').style.setProperty('--cols', String(places + 1 <= 4 ? places + 1 : 3));
    $('guess3-make-add').disabled = full || typed.some((ch) => ch === '') || typedCount === null;
    $('guess3-make-undo').disabled = draft.rows.length === 0;
    $('guess3-make-clear').disabled = draft.rows.length === 0;
    $('guess3-make-solve').disabled = draft.rows.length === 0;
    $('guess3-make-result').textContent = made ? made.line : '';
    $('guess3-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('guess3-make-play').disabled = madeBoard() === null;
  }

  function changeDraft(next) {
    // 선생님이 따져 준 뒤에 표를 고치면, 앞의 표에 한 말이 남지 않게 표가 바뀌었다는 사실만 말한다
    const said = made !== null;
    draft = next;
    made = null;
    log.saveDraft({ shape: draft.shape, rows: copyClues(draft.rows) }, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  function pressMakeKey(key) {
    const { digits } = shapeOf(draft.shape);
    if (draft.rows.length >= MAKE_MAX_ROWS) return;
    if (key === 'erase') {
      let at = typedAt;
      if (typed[at] === '' && at > 0) at -= 1;
      typed = typed.map((ch, place) => (place === at ? '' : ch));
      typedAt = at;
    } else if (digits.includes(key)) {
      typed = typed.map((ch, place) => (place === typedAt ? key : ch));
      typedAt = nextAt(typed, typedAt);
    }
    drawMake();
  }

  function addRow() {
    const { places, digits } = shapeOf(draft.shape);
    if (draft.rows.length >= MAKE_MAX_ROWS) {
      frame.talkers.make.say(fill(T.make.full, { n: MAKE_MAX_ROWS }));
      return;
    }
    const guess = typed.join('');
    if (!rowOk(guess, places, digits) || typedCount === null) return;
    const rows = [...draft.rows, { guess, count: typedCount }];
    clearEntry();
    changeDraft({ shape: draft.shape, rows });
  }

  /** 판의 꼴을 바꾼다. 적어 둔 줄은 그 꼴에 맞지 않으므로 지운다 */
  function changeShape(at) {
    if (!shapeOf(at) || at === draft.shape) return;
    draft = { shape: at, rows: [] };
    clearEntry();
    changeDraft(draft);
  }

  /** 아이가 만든 표를 풀이 프로그램으로 풀어서, 맞는 숨은 줄이 몇 개인지 알려 준다. 숨은 줄이 하나뿐이면 그 줄은 알려 주지 않는다 */
  function solveDraft() {
    if (draft.rows.length === 0) {
      frame.talkers.make.say(T.make.empty);
      return;
    }
    const { places, digits } = shapeOf(draft.shape);
    const board = madeOf(places, digits, draft.rows);
    const alive = candidatesOf(places, digits, board.clues);
    const lines = [];
    let node = null;
    let clash = [];
    const numbers = (list) => list.map((at) => at + 1).join(T.words.join);
    if (alive.length === 0) {
      clash = clashOf(places, digits, board.clues);
      lines.push(fill(T.make.none, { f: numbers(clash) }));
    } else if (alive.length === 1) {
      lines.push(T.make.one);
      const extra = uselessClues(places, digits, board.clues);
      if (extra.length > 0) lines.push(fill(T.make['one-extra'], { f: numbers(extra) }));
    } else {
      lines.push(fill(T.make.many, { k: alive.length }));
      const shown = alive.slice(0, MAKE_LIST);
      const note = alive.length > MAKE_LIST ? fill(T.make['picture-some'], { k: alive.length, n: shown.length }) : fill(T.make['picture-all'], { k: alive.length });
      node = figureCard([(root) => drawTable(root, { rows: shown.map((row) => ({ kind: 'answer', no: '', guess: row, say: '' })), small: true })], note);
    }
    const line = lines.join(' ');
    made = { line, node, clash, count: alive.length };
    drawMake();
    const stamp = new Date().toISOString();
    log.saveRecord({ kind: 'made', v: 1, id: log.newId('m'), format: FORMAT, startedAt: stamp, endedAt: stamp, board, solution: { count: alive.length, answer: alive.length === 1 ? alive[0] : null, clash } });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 숨은 줄이 하나뿐인 표만 */
  function madeBoard() {
    if (!draft || draft.rows.length === 0) return null;
    const { places, digits } = shapeOf(draft.shape);
    if (candidatesOf(places, digits, draft.rows).length !== 1) return null;
    return madeOf(places, digits, draft.rows);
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
  $('guess3-keys').addEventListener('click', (event) => {
    const key = event.target.closest('button')?.dataset.key;
    if (key) pressKey(key);
  });
  $('guess3-submit').addEventListener('click', submit);
  $('guess3-ask').addEventListener('click', askPicked);
  $('guess3-notes-tool').addEventListener('click', toggleNotes);
  $('guess3-make-prev').addEventListener('click', () => changeShape(draft.shape - 1));
  $('guess3-make-next').addEventListener('click', () => changeShape(draft.shape + 1));
  $('guess3-make-keys').addEventListener('click', (event) => {
    const key = event.target.closest('button')?.dataset.key;
    if (key) pressMakeKey(key);
  });
  $('guess3-make-counts').addEventListener('click', (event) => {
    const n = event.target.closest('button')?.dataset.n;
    if (n === undefined) return;
    typedCount = Number(n);
    drawMake();
  });
  $('guess3-make-add').addEventListener('click', addRow);
  $('guess3-make-undo').addEventListener('click', () => changeDraft({ shape: draft.shape, rows: draft.rows.slice(0, -1) }));
  $('guess3-make-clear').addEventListener('click', () => changeDraft({ shape: draft.shape, rows: [] }));
  $('guess3-make-solve').addEventListener('click', solveDraft);
  $('guess3-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 종류, 자리 수, 숫자, 적힌 줄, 시드
      typed: blankRow(board.places), // 넣는 중인 숨은 줄(자리마다 숫자, 빈칸은 '')
      at: 0, // 고른 자리
      notes: blankRow(board.places), // 숫자 지우기 판에서 자리마다 지운 숫자들
      notesOn: false, // 숫자 지우기 판이 보이는 중인가
      notesUsed: false,
      notesOpened: 0,
      noteCount: 0,
      asked: [], // 물을 줄 고르기에서 물은 줄 { guess, count, left, worst, best, t }
      picked: null, // 고른 물을 줄
      history: [], // 무르기를 위한 앞의 모습들 { notes, asked }
      tries: [], // 넣어 본 줄들
      flag: null, // 견줘 볼 줄 { at(0부터), row }
      typeCount: 0,
      askCount: 0,
      undoCount: 0,
      resetCount: 0,
      moveCount: 0, // 지우기 판에 표시한 수와 물은 수
      wrongCount: 0, // 적힌 줄과 맞지 않는 줄을 넣은 수(물을 줄 고르기에서 하나로 좁혀지기 전에 넣은 맞는 줄도 센다)
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && saved.board.kind === 'table' && solve(saved.board).count === 1;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    const { mode } = rungOf(saved.level);
    if (mode !== saved.mode) return false;
    return mode === 'ask' ? saved.board.kind === 'ask' : saved.board.kind === 'table' && solve(saved.board).count === 1;
  };

  /** 적어 둔 모습 하나(지금 모습이나 무르기의 모습)가 맞는 값인가 */
  function stateOk(saved, state) {
    if (!crossedOk(state.notes, saved.board) || !Array.isArray(state.asked)) return false;
    if (saved.board.kind !== 'ask') return state.asked.length === 0;
    const replayed = replayAsks(saved.board, state.asked);
    return replayed.ok && state.asked.every((entry, at) => entry.left === replayed.lefts[at]);
  }

  return {
    id: FORMAT,
    T,
    padId: 'guess3-pad',
    makeId: 'make-guess3',
    // 오른쪽 칸에 물을 줄과 넣는 칸이 있고 판에는 줄이 여럿 쌓인다. 규칙 글은 왼쪽 칸 맨 위에 두고 표를 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-guess3-sample', blank: 'home-guess3-blank', ask: 'home-guess3-ask', play: 'home-guess3-play', pick: 'home-guess3-pick', make: 'home-guess3-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solve(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      const { places, digits } = saved.board;
      if (!stateOk(saved, saved)) return false;
      if (!Array.isArray(saved.history) || !saved.history.every((state) => state && stateOk(saved, state))) return false;
      if (!Array.isArray(saved.typed) || saved.typed.length !== places || !saved.typed.every((ch) => ch === '' || (ch.length === 1 && digits.includes(ch)))) return false;
      if (!Number.isInteger(saved.at) || saved.at < 0 || saved.at >= places) return false;
      if (!(saved.picked === null || rowOk(saved.picked, places, digits))) return false;
      if (!Array.isArray(saved.tries) || !saved.tries.every((row) => rowOk(row, places, digits))) return false;
      if (saved.flag !== null && !(saved.flag && Number.isInteger(saved.flag.at) && saved.flag.at >= 0 && saved.flag.at < saved.board.clues.length + saved.asked.length && rowOk(saved.flag.row, places, digits))) return false;
      if (![saved.notesOpened, saved.noteCount, saved.typeCount, saved.askCount, saved.undoCount, saved.resetCount, saved.moveCount, saved.wrongCount].every(count)) return false;
      return [saved.notesOn, saved.notesUsed].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 지우기 판 단추)을 보이거나 감춘다 */
    showParts(on) {
      $('guess3-board').hidden = !on;
      $('guess3-count').hidden = !on;
      $('guess3-notes-tool').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다(지우기 판의 표시와 물은 줄을 무른다)
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      flash = null;
    },
    draw,
    ended() {
      flash = null;
    },
    ruleLine: (round) => fill(T.rules[isAsk(round) ? 'ask' : 'table'], { n: round.board.places, f: rangeOf(round.board.digits) }),
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.typeCount > 0 || round.tries.length > 0 || round.asked.length > 0 || round.notesUsed,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { typed: round.typed.join(''), notes: round.notes.slice(), asked: round.asked.map((entry) => `${entry.guess}=${entry.count}`), left: isAsk(round) ? aliveOf(round).length : null, tries: round.tries.length, notesOn: round.notesOn };
    },
    /** 이 판보다 작은 판: 자리나 숫자가 적은 같은 종류의 판 */
    smaller: (round, turn) => smallerGuess3({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, count: solution.count, answer: solution.answer, start: solution.start, trail: solution.trail },
        // 숫자 지우기 판은 아이의 메모라서 힌트로 세지 않는다(숫자 추리의 메모판과 같다)
        hintsOpened: round.hintsOpened,
        // 판을 떠날 때 넣던 줄, 넣어 본 줄, 지우기 판, 물은 줄
        typed: round.typed.join(''),
        tries: round.tries,
        notes: round.notes,
        notesUsed: round.notesUsed,
        notesOpened: round.notesOpened,
        noteCount: round.noteCount,
        asked: round.asked,
        left: aliveOf(round).length,
        bestAsks: round.asked.filter((entry) => entry.best).length,
        askCount: round.askCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        moveCount: round.moveCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    /** 글자판이 있는 기기에서는 숫자, 지우기, 엔터, 좌우 화살표로 넣을 수도 있다 */
    onKey(event) {
      const { round } = frame;
      if ($('guess3-pad').hidden || !round) return;
      if (/^[0-9]$/.test(event.key)) pressKey(event.key);
      else if (event.key === 'Backspace') pressKey('erase');
      else if (event.key === 'ArrowLeft') pickSlot(Math.max(0, round.at - 1));
      else if (event.key === 'ArrowRight') pickSlot(Math.min(round.board.places - 1, round.at + 1));
      else if (event.key === 'Enter') {
        // 눌러 둔 단추가 엔터로 한 번 더 눌리지 않게 한다
        event.preventDefault();
        submit();
      }
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawMini(root, board.clues, board.places);
    },
    drawBlank(root) {
      drawMini(root, [], shapeOf(MAKE_FIRST).places);
    },
    /** 하던 판과 공책의 그림: 적힌 줄(물은 줄까지)의 마지막 몇 줄과 넣던 줄 */
    drawResume(root, saved) {
      const clues = [...saved.board.clues, ...(saved.asked ?? []).map((entry) => ({ guess: entry.guess, count: entry.count }))];
      drawMini(root, clues.slice(-MINI_ROWS), saved.board.places, saved.typed);
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 첫 판 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawMini(root, [], shapeOf(MAKE_FIRST).places);
        return;
      }
      // 줄 둘과 숨은 줄만 그린다(그림 칸이 낮다)
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawMini(root, board.clues.slice(0, 2), board.places);
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };

  /** 작은 그림: 적힌 줄 몇 개와 숨은 줄(물음표나 넣던 숫자) */
  function drawMini(root, clues, places, typedRow = null) {
    const rows = clues.slice(0, MINI_ROWS).map((clue, at) => clueRow(clue, at));
    const hidden = Array.from({ length: places }, (_, at) => (typedRow && typedRow[at] ? typedRow[at] : '?'));
    rows.push({ kind: 'answer', no: T.rows.answer, guess: hidden, say: '' });
    drawTable(root, { rows, small: true });
  }
}
