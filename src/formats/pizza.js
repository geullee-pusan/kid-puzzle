// 직선으로 피자 자르기: 판 화면에서 이 형식이 맡는 부분(피자 판, 자르기, 자물쇠, 표, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/pizza.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 자르기: 테두리의 한 점에서 다른 점으로 끌고 손을 떼거나, 두 점을 차례로 누르면 두 점을 잇는 선으로 자른다.
//   자를 때마다 선생님이 조각을 세어 빗금 무늬와 번호를 입히고, 피자 안에서 선끼리 만나는 점에 동그라미를 찍는다(셈은 src/core/pizza.js가 정확히 한다).
//   벌써 그은 선과 정한 횟수를 넘는 자르기는 받지 않고 사실 하나만 말한다(틀린 답으로 세지 않는다).
// 판의 종류(board.kind)
//   most   가장 많이 자르기(1단계, 5단계 여섯 번 자르기). 기록 깨기다. 정한 횟수를 다 잘랐을 때 가장 많은 조각이면 끝난다.
//          아니면 틀렸다고 하지 않고 조각의 수를 말한 뒤 "더 많이 만들 수 있을까요?"라고 묻는다. 판 아래에 이 판에서 가장 많이 만든 조각을 적고,
//          "여기까지 할래요"로 끝낼 수 있다. 가장 많은 조각은 판이 끝나기 전에 말하지 않는다
//   table  표 만들기(2단계). 줄마다 그 횟수로 가장 많이 자르면 표에 적힌다. "다음 줄로"를 눌러야 다음 줄로 간다. 짐작하는 줄은 자르기 전에 짐작한다
//   count  몇 조각일까요?(3단계). 그어 둔 선과 만나는 점을 보고 조각의 수를 자물쇠에 넣는다. 다르면 더 많은지 적은지만 말한다. 열리면 조각을 칠한다
//   exact  꼭 맞게 자르기(4단계, 직접 만든 판). 정한 횟수를 다 잘랐을 때 조각이 정한 수면 끝난다
// 왼쪽 칸의 "만나는 점 세기"를 켜면 마지막에 자른 선에 금빛 띠를 깔고, 그 선이 앞의 선들과 만나는 점에 네모를 두르고, 그 수를 판 아래에 적는다.
// 무엇을 알려 주는지는 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/pizza.json';
import { LADDER, MAKE_CUTS, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard as boardOfCuts, nextSeed, recordMode, rungOf, solveOnce } from '../core/pizza-ladder.js';
import { checkBoard, copyBoard, countCuts, cutKey, cutOf, cutProblem, cutsOk, mostOf, newestMeets, piecesOf, readCuts } from '../core/pizza.js';
import { smallerPizza } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { drawPizza, drawTable, pizzaCard } from '../ui/pizza-board.js';

const FORMAT = 'pizza';
const MODES = ['most', 'table', 'count', 'exact', 'six', 'made'];
/** 자물쇠에 넣을 수 있는 자릿수 */
const TYPE_LIMIT = 2;

const count = (value) => Number.isInteger(value) && value >= 0;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createPizza(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let refused = null; // 방금 받지 않은 선(가는 점선). 다음에 무엇을 누르면 지운다
  let pick = null; // 하나씩 눌러 골라 둔 점
  let draft = null; // 직접 만들기에서 그은 선들
  let made = null; // 직접 만들기에서 선생님이 센 것(선을 고치면 지운다)
  let makePick = null; // 직접 만들기에서 골라 둔 점

  // ---- 판의 모습 ----
  const kindOf = (round) => round.board.kind;
  const isRecord = (round) => kindOf(round) === 'most';
  /** 선생님이 미리 그어 둔 선 */
  const givenOf = (round) => (kindOf(round) === 'most' || kindOf(round) === 'count' ? round.board.given : []);
  /** 지금 줄에서 모두 자를 횟수(몇 조각일까요?는 0) */
  const budgetOf = (round) => (kindOf(round) === 'table' ? round.board.rows[round.step] : kindOf(round) === 'count' ? 0 : round.board.cuts);
  /** 판 위의 모든 선(미리 그은 선이 앞) */
  const allCuts = (round) => [...givenOf(round), ...round.cuts];
  /** 지금 줄을 다 채우고 "다음 줄로"를 기다리는가 */
  const waiting = (round) => kindOf(round) === 'table' && round.results.length > round.step;
  /** 자르기 전에 짐작해야 하는데 아직 짐작하지 않았는가 */
  const needGuess = (round) => kindOf(round) === 'table' && !waiting(round) && round.board.guesses.includes(round.board.rows[round.step]) && round.guess === null;
  /** 자물쇠가 보이는가: 몇 조각일까요?와 짐작하는 때 */
  const locking = (round) => kindOf(round) === 'count' || needGuess(round);
  /** 지금 자를 수 있는 판인가 */
  const canCut = (round) => !round.done && kindOf(round) !== 'count' && !waiting(round) && !needGuess(round);
  const lineItems = (round) => [...givenOf(round).map((cut) => ({ cut, by: 'given' })), ...round.cuts.map((cut) => ({ cut, by: 'kid' }))];

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const playing = !round.done;
    const kind = kindOf(round);
    const cuts = allCuts(round);
    const opened = kind === 'count' && round.done && round.outcome === 'solved';
    const live = playing && canCut(round);
    if (kind === 'table' && round.done) {
      // 표 만들기가 끝나면 오른쪽 칸이 끝난 뒤 고르기로 바뀌므로, 다 채운 표를 판 자리에 크게 그린다
      const root = $('pizza-board');
      root.className = 'pz-done-table';
      drawTable(root, { className: 'pz-table big', head: T.table.head, rows: tableRows(round) });
    } else drawPizza($('pizza-board'), {
      cuts: lineItems(round),
      shade: kind !== 'count' || opened,
      points: true,
      newest: playing && round.meetOn,
      refused: playing ? refused : null,
      pick: live ? pick : null,
      label: (point) => fill(T.labels[pick === point ? 'picked' : 'point'], { no: point + 1 }),
      onPair: live ? tryPair : undefined,
      onTap: live ? tapPoint : undefined,
    });
    $('pizza-status').textContent = flash ?? statusOf(round);
    // 판 아래: 자른 수와 자를 횟수, 조각의 수, 가장 많이 만든 조각, 도구의 수
    const drawing = kind !== 'count';
    $('pizza-cut-line').hidden = !drawing;
    $('pizza-cut').textContent = String(cuts.length);
    $('pizza-budget').textContent = drawing ? fill(T.foot.budget, { k: budgetOf(round) }) : '';
    $('pizza-given-line').hidden = drawing;
    $('pizza-given').textContent = String(cuts.length);
    $('pizza-pieces-line').hidden = !(drawing || opened);
    $('pizza-pieces').textContent = String(piecesOf(cuts));
    $('pizza-best-line').hidden = !(isRecord(round) && round.best !== null);
    $('pizza-best').textContent = round.best === null ? '' : String(round.best);
    const toolOn = playing && round.meetOn;
    $('pizza-meet-line').hidden = !toolOn;
    $('pizza-meet-line').textContent = toolOn ? (cuts.length === 0 ? T.tool.empty : fill(T.tool.line, { n: newestMeets(cuts).length })) : '';
    const back = playing && !waiting(round) && round.cuts.length > 0;
    $('undo').disabled = !back;
    $('reset').disabled = !back;
    drawPad(round, playing);
    // 도구: 만나는 점 세기. 끝난 판에서는 꺼져 있다
    $('pizza-meet').textContent = T.tool[toolOn ? 'on' : 'off'];
    $('pizza-meet').setAttribute('aria-pressed', String(toolOn));
    $('pizza-meet').disabled = round.done;
    frame.showWhy();
  }

  /** 오른쪽 칸: 자르는 법, 자물쇠와 숫자판, 표, 다음 줄로, 여기까지 할래요 */
  function drawPad(round, playing) {
    const kind = kindOf(round);
    $('pizza-how').hidden = !canCut(round);
    const lock = playing && locking(round);
    $('pizza-lock-box').hidden = !lock;
    if (lock) {
      $('pizza-lock').hidden = kind !== 'count';
      $('pizza-ask').textContent = kind === 'count' ? T.lock.ask : fill(T.lock.guess, { k: budgetOf(round) });
      $('pizza-typed').textContent = round.typed;
      $('pizza-put').textContent = T.buttons[kind === 'count' ? 'put-lock' : 'put-guess'];
      $('pizza-put').disabled = round.typed === '';
      for (const key of $('pizza-keys').querySelectorAll('button')) {
        if (key.dataset.n === 'erase') key.disabled = round.typed === '';
        else key.disabled = round.typed.length >= TYPE_LIMIT || (key.dataset.n === '0' && round.typed === '');
      }
    }
    $('pizza-guess-line').hidden = !(kind === 'table' && round.guess !== null && !waiting(round));
    $('pizza-guess-line').textContent = round.guess === null ? '' : fill(T.lock.guessed, { n: round.guess });
    $('pizza-table-box').hidden = kind !== 'table';
    if (kind === 'table') drawTable($('pizza-table'), { head: T.table.head, rows: tableRows(round) });
    $('pizza-next').hidden = !(playing && waiting(round));
    $('pizza-stop').hidden = !(playing && isRecord(round) && round.best !== null);
  }

  /** 표의 줄: 자른 수, 짐작, 가장 많은 조각, 만나는 점. 아직 채우지 않은 칸은 비워 둔다 */
  function tableRows(round) {
    return round.board.rows.map((k, index) => {
      const result = round.results[index];
      const guessing = round.board.guesses.includes(k);
      const guess = result ? result.guess : index === round.step ? round.guess : null;
      return {
        now: index === round.step && !round.done,
        cells: [fill(T.table.cuts, { k }), guessing ? (guess === null || guess === undefined ? '?' : fill(T.table.pieces, { n: guess })) : '', result ? fill(T.table.pieces, { n: result.pieces }) : '', result ? fill(T.table.points, { n: result.points }) : ''],
      };
    });
  }

  function statusOf(round) {
    const kind = kindOf(round);
    if (round.done && round.outcome === 'solved') return T.status[kind === 'count' ? 'lock-done' : kind === 'table' ? 'table-done' : 'done'];
    if (round.done) return '';
    if (kind === 'count') return T.status.lock;
    if (waiting(round)) {
      const result = round.results[round.step];
      return fill(T.status.row, { k: result.cuts, n: result.pieces });
    }
    if (needGuess(round)) return T.status['guess-first'];
    if (pick !== null) return T.status.picked;
    const cuts = allCuts(round).length;
    if (cuts >= budgetOf(round)) return T.status.full;
    return round.cuts.length === 0 ? T.status.start : T.status.cutting;
  }

  /** 받지 않은 자르기: 사실 하나만 말한다(틀린 답으로 세지 않는다) */
  function refuse(round, why, cut) {
    if (why === 'same') round.sameCount += 1;
    else round.overCount += 1;
    frame.note('refuse', { cut, why });
    pick = null;
    flash = T.status[why];
    refused = why === 'same' ? null : cut;
    draw();
    frame.keep();
    frame.say(fill(T.play[why], { k: budgetOf(round) }));
  }

  /** 점 하나를 눌렀다: 고른 점이 없으면 고르고, 있으면 두 점을 잇는다. 같은 점을 다시 누르면 고른 것을 푼다 */
  function tapPoint(point) {
    const { round } = frame;
    if (!round || !canCut(round)) return;
    if (pick === null || pick === point) {
      pick = pick === point ? null : point;
      flash = null;
      refused = null;
      draw();
      return;
    }
    const from = pick;
    pick = null;
    tryPair([from, point]);
  }

  /** 두 점을 이어 자른다 */
  function tryPair([a, b]) {
    const { round } = frame;
    if (!round || !canCut(round)) return;
    pick = null;
    flash = null;
    refused = null;
    if (a === b) {
      draw();
      return;
    }
    const cut = cutOf(a, b);
    if (cutProblem(allCuts(round), cut) === 'same') {
      refuse(round, 'same', cut);
      return;
    }
    if (allCuts(round).length >= budgetOf(round)) {
      refuse(round, 'over', cut);
      return;
    }
    round.cuts = [...round.cuts, cut];
    round.moveCount += 1;
    frame.note('cut', { cut, pieces: piecesOf(allCuts(round)) });
    if (allCuts(round).length === budgetOf(round)) {
      complete(round);
      return;
    }
    draw();
    frame.persist();
  }

  /** 정한 횟수를 다 잘랐다 */
  function complete(round) {
    const { solution } = frame;
    const kind = kindOf(round);
    const k = budgetOf(round);
    const pieces = piecesOf(allCuts(round));
    if (kind === 'table') {
      if (pieces === mostOf(k)) {
        round.results = [...round.results, { cuts: k, pieces, points: countCuts(allCuts(round)).points.length, guess: round.board.guesses.includes(k) ? round.guess : null }];
        frame.note('row', { cuts: k, pieces });
        if (round.results.length === round.board.rows.length) {
          round.answers.push({ t: frame.stamp(), answer: 'table', correct: true, guess: null });
          frame.note('answer', { answer: 'table', correct: true });
          frame.finish('solved');
          return;
        }
        draw();
        frame.persist();
        frame.say(T.play.row);
        return;
      }
      // 가장 많은 조각이 아니면 표에 적지 않는다. 틀렸다고 하지 않고 조각의 수를 말한다
      round.wrongCount += 1;
      round.answers.push({ t: frame.stamp(), answer: `row:${k}:${pieces}`, correct: false, guess: 'short' });
      frame.note('answer', { answer: pieces, correct: false });
      draw();
      frame.persist();
      frame.say(fill(T.play['row-short'], { n: pieces, k }));
      return;
    }
    if (kind === 'most') {
      const before = round.best;
      round.completions = [...round.completions, pieces];
      if (before === null || pieces > before) {
        round.best = pieces;
        round.bestCuts = round.cuts.map((cut) => cut.slice());
      }
      const top = pieces === solution.most;
      round.answers.push({ t: frame.stamp(), answer: `cut:${pieces}`, correct: top, guess: top ? null : 'fewer-than-most' });
      frame.note('answer', { answer: pieces, correct: top });
      if (top) {
        frame.finish('solved');
        return;
      }
      // 틀렸다고 하지 않는다. 조각의 수를 말하고 더 많이 만들 수 있을지 묻는다. 가장 많은 조각은 말하지 않는다
      round.wrongCount += 1;
      draw();
      frame.persist();
      if (before === null) frame.say(fill(T.play.more, { n: pieces }));
      else if (pieces > before) frame.say(fill(T.play['more-up'], { n: pieces }));
      else if (pieces === before) frame.say(fill(T.play['more-same'], { n: pieces }));
      else frame.say(fill(T.play['more-less'], { n: pieces, f: before }));
      return;
    }
    // 꼭 맞게 자르기
    round.tryCount += 1;
    const correct = pieces === round.board.target;
    round.answers.push({ t: frame.stamp(), answer: `cut:${pieces}`, correct, guess: correct ? null : pieces < round.board.target ? 'fewer' : 'more' });
    frame.note('answer', { answer: pieces, correct });
    if (correct) {
      frame.finish('solved');
      return;
    }
    round.wrongCount += 1;
    draw();
    frame.persist();
    frame.say(fill(T.play['exact-off'], { n: pieces }));
  }

  /** "다음 줄로" */
  function nextRow() {
    const { round } = frame;
    if (!round || round.done || !waiting(round)) return;
    round.step += 1;
    round.cuts = [];
    round.guess = null;
    flash = null;
    refused = null;
    pick = null;
    frame.note('next', { step: round.step });
    draw();
    frame.persist();
    const k = budgetOf(round);
    frame.say(fill(T.play[round.board.guesses.includes(k) ? 'next-guess' : 'next'], { k }));
  }

  /** 가장 많이 자르기에서 "여기까지 할래요": 지금까지 가장 많이 만든 것으로 판을 끝낸다. 이것도 끝까지 한 판이다 */
  function stop() {
    const { round } = frame;
    if (!round || round.done || !isRecord(round) || round.best === null) return;
    round.stopped = true;
    frame.note('stop-here', { best: round.best });
    frame.finish('solved');
  }

  function undo() {
    const { round } = frame;
    if (round.done || waiting(round) || round.cuts.length === 0) return;
    round.cuts = round.cuts.slice(0, -1);
    round.undoCount += 1;
    flash = null;
    refused = null;
    pick = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(몇 조각이 되었어요)은 이제 맞지 않으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || waiting(round) || round.cuts.length === 0) return;
    round.cuts = [];
    round.resetCount += 1;
    flash = null;
    refused = null;
    pick = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  // ---- 자물쇠: 몇 조각일까요?와 짐작 ----
  function press(key) {
    const { round } = frame;
    if (!round || round.done || !locking(round)) return;
    if (key === 'erase') round.typed = round.typed.slice(0, -1);
    else if (/^\d$/.test(key) && round.typed.length < TYPE_LIMIT && !(key === '0' && round.typed === '')) round.typed += key;
    else return;
    flash = null;
    draw();
    frame.persist();
  }

  /** 넣은 수를 낸다: 짐작이면 적어 두고, 몇 조각일까요?면 열어 본다 */
  function put() {
    const { round } = frame;
    if (!round || round.done || !locking(round) || round.typed === '') return;
    const value = Number(round.typed);
    round.typed = '';
    flash = null;
    if (kindOf(round) !== 'count') {
      round.guess = value;
      frame.note('guess', { value });
      draw();
      frame.persist();
      frame.say(T.play.guessed);
      return;
    }
    const truth = frame.solution.pieces;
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
    frame.say(fill(T.play[value < truth ? 'lock-more' : 'lock-fewer'], { n: value }));
  }

  // ---- 만나는 점 세기 ----
  function toggleMeet() {
    const { round } = frame;
    if (!round || round.done) return;
    round.meetOn = !round.meetOn;
    if (round.meetOn) {
      round.meetShown = true;
      round.meetCount += 1;
    }
    flash = null;
    refused = null;
    frame.note('meet-tool', { on: round.meetOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    const kind = kindOf(round);
    const parts = [];
    if (kind === 'most') {
      if (round.stopped) parts.push(fill(T.right.stopped, { n: round.best }));
      else {
        parts.push(fill(T.right.most, { k: round.board.cuts, n: solution.most }), T.right.top);
        if (round.completions.length > 1) parts.push(fill(T.right['most-after'], { n: round.completions[0] }));
      }
    } else if (kind === 'table') {
      parts.push(fill(T.right.table, { n: round.results.length }));
      for (const result of round.results.filter((item) => item.guess !== null)) parts.push(fill(T.right['table-guess'], { k: result.cuts, f: result.guess, n: result.pieces }));
    } else if (kind === 'count') {
      parts.push(fill(T.right.count, { n: solution.pieces }), fill(T.right['count-points'], { n: solution.points }));
      if (round.tryCount > 1) parts.push(fill(T.right['count-tries'], { n: round.tryCount }));
    } else {
      parts.push(fill(T.right.exact, { k: round.board.cuts, n: round.board.target }));
      if (round.tryCount > 1) parts.push(fill(T.right['exact-tries'], { n: round.tryCount }));
    }
    // 이 형식의 판을 처음 끝까지 했으면 "왜 그럴까?"가 열렸다고 알려 준다
    const finished = new Set(frame.records().filter((record) => record.kind === 'round' && record.format === FORMAT && record.outcome === 'solved').map((record) => record.id));
    if (!round.side && finished.size === 1 && finished.has(round.id)) parts.push(T.right['why-open']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row pz-row';
    row.append(...cards);
    return row;
  }

  /** 다 자른 그림: 조각과 만나는 점. 미리 그은 선은 점선 */
  const doneView = (cuts, given = []) => ({ cuts: cuts.map((cut) => ({ cut, by: given.some((item) => cutKey(item) === cutKey(cut)) ? 'given' : 'kid' })), shade: true, points: true });
  const noteOf = (cuts) => {
    const { pieces, points } = countCuts(cuts);
    return points.length > 0 ? fill(T.solution['note-points'], { k: cuts.length, n: pieces, f: points.length }) : fill(T.solution.note, { k: cuts.length, n: pieces });
  };

  function solutionPages(round, solution) {
    const kind = kindOf(round);
    if (kind === 'table') {
      const cards = solution.rows.map((row) => pizzaCard(doneView(row.example), fill(T.solution.note, { k: row.cuts, n: row.most }), { three: true }));
      return [{ say: T.solution.table, nodes: [rowOf(cards)] }];
    }
    if (kind === 'count') {
      const cuts = round.board.given;
      return [{ say: fill(T.solution.count, { n: solution.pieces }), nodes: [rowOf([pizzaCard(doneView(cuts, cuts), noteOf(cuts), { big: true })])] }];
    }
    const { example } = solution;
    const say = kind === 'most' ? fill(T.solution.most, { k: round.board.cuts, n: solution.most }) : fill(T.solution.exact, { k: round.board.cuts, n: round.board.target });
    return [{ say, nodes: [rowOf([pizzaCard(doneView(example, givenOf(round)), noteOf(example), { big: true })])] }];
  }

  /** "왜 그럴까?"의 표: 자른 수마다 늘어난 조각이나 식과 가장 많은 조각 */
  function whyTable(item) {
    const box = document.createElement('div');
    box.className = 'pz-why-table';
    const middle = T.whyTable[item.column];
    drawTable(box, {
      className: 'pz-table why',
      head: [T.whyTable.head[0], middle, T.whyTable.head[1]],
      rows: item.table.map((k) => ({
        cells: [fill(T.table.cuts, { k }), item.column === 'formula' ? fill(T.whyTable.sum, { k, f: k + 1 }) : fill(T.table.pieces, { n: k }), fill(T.table.pieces, { n: mostOf(k) })],
      })),
    });
    const note = document.createElement('p');
    note.className = 'strip-note';
    note.textContent = item.note;
    box.append(note);
    return box;
  }

  /** "왜 그럴까?": 두 배씩일 줄 알았는데 7조각 → 새 선은 만나는 곳 수 + 1도막 → 세 선이 한 점에서 → 늘어나는 수의 표 → 이름과 식 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const cards = slide.figures.map((item) => {
          if (item.table) return whyTable(item);
          const cuts = readCuts(item.cuts);
          return pizzaCard({ cuts: cuts.map((cut) => ({ cut, by: 'kid' })), shade: item.shade === true, points: item.points === true, newest: item.newest === true }, item.note, { big: slide.figures.length === 1, three: slide.figures.length === 3 });
        });
        return [rowOf(cards)];
      },
    }));
  }

  // ---- 직접 만들기: 피자를 마음대로 자르면 선생님이 조각과 만나는 점을 세고, 같은 횟수로 가장 많이 몇 조각인지 말한다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return Array.isArray(saved) && cutsOk(saved, MAKE_CUTS) ? saved.map((cut) => cut.slice()) : [];
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    makePick = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    drawPizza($('pizza-make-board'), {
      cuts: draft.map((cut) => ({ cut, by: 'kid' })),
      shade: made !== null,
      points: true,
      pick: makePick,
      label: (point) => fill(T.labels[makePick === point ? 'picked' : 'point'], { no: point + 1 }),
      onPair: makePair,
      onTap: makeTap,
    });
    $('pizza-make-count').textContent = fill(T.make.count, { k: draft.length });
    $('pizza-make-undo').disabled = draft.length === 0;
    $('pizza-make-clear').disabled = draft.length === 0;
    $('pizza-make-result').textContent = made ? made.line : '';
  }

  function changeDraft(next) {
    const had = made !== null;
    draft = next;
    made = null;
    makePick = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (had) frame.talkers.make.say(T.make.changed);
  }

  function makeTap(point) {
    if (makePick === null || makePick === point) {
      makePick = makePick === point ? null : point;
      drawMake();
      return;
    }
    const from = makePick;
    makePick = null;
    makePair([from, point]);
  }

  function makePair([a, b]) {
    makePick = null;
    if (a === b) {
      drawMake();
      return;
    }
    const cut = cutOf(a, b);
    if (cutProblem(draft, cut) === 'same') {
      drawMake();
      frame.talkers.make.say(T.make.same);
      return;
    }
    if (draft.length >= MAKE_CUTS) {
      drawMake();
      frame.talkers.make.say(fill(T.make.full, { k: MAKE_CUTS }));
      return;
    }
    changeDraft([...draft, cut]);
  }

  /** 선생님이 센다: 조각과 만나는 점, 같은 횟수로 가장 많이 몇 조각인지 */
  function solveDraft() {
    if (draft.length === 0) {
      frame.talkers.make.say(T.make['keep-not-yet']);
      return;
    }
    const k = draft.length;
    const { pieces, points } = countCuts(draft);
    const top = mostOf(k);
    const parts = [fill(T.make.result, { n: pieces, f: points.length })];
    if (pieces === top) parts.push(fill(T.make.top, { k }));
    else parts.push(fill(T.make.most, { k, n: top }), fill(T.make.more, { n: top - pieces }));
    made = { line: parts.join(' ') };
    drawMake();
    const now = new Date().toISOString();
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: now,
      endedAt: now,
      board: boardOfCuts(draft, pieces),
      solution: { pieces, points: points.length, most: top },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판): 같은 횟수로 꼭 같은 조각 수를 만드는 판 */
  function madeBoard() {
    if (!draft || draft.length === 0 || !cutsOk(draft, MAKE_CUTS)) return null;
    return boardOfCuts(draft, piecesOf(draft));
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
  $('pizza-put').addEventListener('click', put);
  $('pizza-next').addEventListener('click', nextRow);
  $('pizza-stop').addEventListener('click', stop);
  $('pizza-meet').addEventListener('click', toggleMeet);
  $('pizza-keys').addEventListener('click', (event) => {
    const key = event.target.closest?.('button')?.dataset.n;
    if (key) press(key);
  });
  $('pizza-make-undo').addEventListener('click', () => {
    if (draft.length > 0) changeDraft(draft.slice(0, -1));
  });
  $('pizza-make-clear').addEventListener('click', () => {
    if (draft.length > 0) changeDraft([]);
  });
  $('pizza-make-solve').addEventListener('click', solveDraft);
  $('pizza-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판(가장 많이 자르기, 표 만들기, 몇 조각일까요?, 꼭 맞게 자르기)
      step: 0, // 표의 몇째 줄을 자르는가(표 만들기만 바뀐다)
      cuts: [], // 지금 줄에서 아이가 자른 선(차례대로)
      guess: null, // 지금 줄의 짐작(짐작하는 줄만)
      results: [], // 다 채운 줄마다 { cuts, pieces, points, guess }
      typed: '', // 자물쇠에 넣는 중인 수
      completions: [], // 가장 많이 자르기에서 정한 횟수를 다 자를 때마다의 조각 수
      best: null, // 이 판에서 지금까지 가장 많이 만든 조각
      bestCuts: [], // 그때 아이가 자른 선
      stopped: false, // "여기까지 할래요"로 끝냈는가
      moveCount: 0, // 자른 수(무른 것도 센다)
      sameCount: 0, // 벌써 그은 선을 또 그으려 한 수
      overCount: 0, // 정한 횟수를 넘게 자르려 한 수
      undoCount: 0,
      resetCount: 0,
      tryCount: 0, // 자물쇠를 열어 본 수, 꼭 맞게 자르기에서 정한 횟수를 다 자른 수
      wrongCount: 0, // 사실과 다른 답의 수(열리지 않은 자물쇠, 가장 많은 조각이 아니었던 끝내기, 정한 조각 수가 아니었던 끝내기)
      meetOn: false, // 지금 "만나는 점 세기"를 켜 두었는가
      meetShown: false, // 한 번이라도 켰는가
      meetCount: 0, // 켠 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && saved.board.kind === 'exact';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    const rung = rungOf(saved.level);
    return rung.mode === saved.mode && rung.kinds.includes(saved.board.kind);
  };

  /** 적어 둔 표의 줄이 그 횟수의 가장 많은 조각과 맞는가 */
  const resultsOk = (saved) => {
    if (!Array.isArray(saved.results)) return false;
    if (saved.board.kind !== 'table') return saved.results.length === 0;
    if (saved.results.length > saved.board.rows.length) return false;
    return saved.results.every((item, index) => {
      const k = saved.board.rows[index];
      return item && item.cuts === k && item.pieces === mostOf(k) && count(item.points) && (saved.board.guesses.includes(k) ? count(item.guess) : item.guess === null);
    });
  };

  return {
    id: FORMAT,
    T,
    padId: 'pizza-pad',
    makeId: 'make-pizza',
    // 피자가 둥글어서 판을 크게 그린다. 규칙 글은 왼쪽 칸 맨 위에 둔다(테두리 점이 44픽셀보다 작아지지 않게)
    ruleAside: true,
    homeIds: { sample: 'home-pizza-sample', blank: 'home-pizza-blank', ask: 'home-pizza-ask', play: 'home-pizza-play', pick: 'home-pizza-pick', make: 'home-pizza-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      const { board } = saved;
      const rows = board.kind === 'table' ? board.rows.length : 1;
      if (!Number.isInteger(saved.step) || saved.step < 0 || saved.step >= rows) return false;
      if (!resultsOk(saved) || (board.kind === 'table' && saved.results.length < saved.step)) return false;
      const given = board.kind === 'most' || board.kind === 'count' ? board.given : [];
      const budget = board.kind === 'table' ? board.rows[saved.step] : board.kind === 'count' ? 0 : board.cuts;
      if (!Array.isArray(saved.cuts) || !cutsOk([...given, ...saved.cuts]) || given.length + saved.cuts.length > Math.max(budget, given.length)) return false;
      if (board.kind === 'count' && saved.cuts.length > 0) return false;
      if (!(saved.guess === null || count(saved.guess)) || (saved.guess !== null && !(board.kind === 'table' && board.guesses.includes(board.rows[saved.step])))) return false;
      if (typeof saved.typed !== 'string' || !/^([1-9]\d?)?$/.test(saved.typed)) return false;
      if (!Array.isArray(saved.completions) || !saved.completions.every(count) || !Array.isArray(saved.bestCuts)) return false;
      if (!(saved.best === null || count(saved.best)) || typeof saved.stopped !== 'boolean') return false;
      if (![saved.moveCount, saved.sameCount, saved.overCount, saved.undoCount, saved.resetCount, saved.tryCount, saved.wrongCount, saved.meetCount].every(count)) return false;
      return [saved.meetOn, saved.meetShown].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('pizza-board').hidden = !on;
      $('pizza-count').hidden = !on;
      $('pizza-meet').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      flash = null;
      refused = null;
      pick = null;
    },
    draw,
    ended() {
      flash = null;
      refused = null;
      pick = null;
    },
    ruleLine(round) {
      const { board } = round;
      if (board.kind === 'most') return fill(T.rules[board.given.length > 0 ? 'most-given' : 'most'], { k: board.cuts });
      if (board.kind === 'exact') return fill(T.rules.exact, { k: board.cuts, n: board.target });
      return T.rules[board.kind];
    },
    hints(round) {
      if (round.mode === 'made') return T.hints.made;
      if (round.mode === 'six') return T.hints.six;
      return T.hints[kindOf(round)];
    },
    touched: (round) => round.moveCount > 0 || round.meetCount > 0 || round.tryCount > 0 || round.guess !== null || round.results.length > 0 || round.sameCount > 0 || round.overCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { step: round.step, cuts: round.cuts.map((cut) => cut.slice()), pieces: piecesOf(allCuts(round)), guess: round.guess, results: round.results.length, typed: round.typed, best: round.best };
    },
    /** 이 판보다 작은 판: 같은 종류로 자르는 횟수가 적은 판 */
    smaller: (round, turn) => smallerPizza({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: true, most: solution.most ?? null, pieces: solution.pieces ?? null, points: solution.points ?? null, target: solution.target ?? null },
        // 질문 힌트와 "만나는 점 세기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.meetShown ? 1 : 0),
        meetShown: round.meetShown,
        meetCount: round.meetCount,
        // 판을 떠날 때의 모습, 가장 많이 자르기의 기록
        step: round.step,
        cuts: round.cuts,
        pieces: piecesOf(allCuts(round)),
        guess: round.guess,
        results: round.results,
        completions: round.completions,
        best: round.best,
        bestCuts: round.bestCuts,
        reachedMost: kindOf(round) === 'most' && round.best !== null && round.best === solution.most,
        stopped: round.stopped === true,
        moveCount: round.moveCount,
        sameCount: round.sameCount,
        overCount: round.overCount,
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
    /** 글자판이 있는 기기: 자물쇠의 숫자와 지우기, 넣기. 테두리 점과 단추는 저마다 Enter와 빈칸 글쇠로 누른다 */
    onKey(event) {
      const { round } = frame;
      if (!round || $('pizza-pad').hidden || round.done || !locking(round)) return;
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
      drawPizza(root, { small: true });
    },
    /** 하던 판과 공책의 그림: 그어 둔 선과 자른 선(몇 조각일까요?는 칠하지 않는다) */
    drawResume(root, saved) {
      const { board } = saved;
      const given = board.kind === 'most' || board.kind === 'count' ? board.given : [];
      const cut = Array.isArray(saved.cuts) && cutsOk([...given, ...saved.cuts]) ? saved.cuts : [];
      // 직접 만든 판을 아직 자르지 않았으면(공책에 남긴 그림) 아이가 만든 자르기를 그린다
      const mine = cut.length === 0 && saved.mode === 'made' && board.kind === 'exact' ? board.example : cut;
      drawPizza(root, {
        cuts: [...given.map((cut) => ({ cut, by: 'given' })), ...mine.map((cut) => ({ cut, by: 'kid' }))],
        shade: board.kind !== 'count' && given.length + mine.length > 0,
        points: true,
        small: true,
      });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawPizza(root, { small: true });
        return;
      }
      drawPicture(root, generateBoard(entry.level, entry.picture.seed).board);
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
    /** 가장 좋은 기록(공책에 저절로 남는다). 가장 많이 자르는 판에서 한 번도 다 자르지 않았으면 null. 많을수록 좋은 기록이다 */
    bestOf: (round) => (!recordMode(round.mode) || round.best === null ? null : { value: round.best, name: fill(T.notebook.best, { n: round.best }) }),
  };

  /** 판의 작은 그림: 그어 둔 선이 있으면 그 선과 만나는 점(칠하지 않는다), 없으면 빈 피자 */
  function drawPicture(root, board) {
    const given = board.kind === 'most' || board.kind === 'count' ? board.given : [];
    drawPizza(root, { cuts: given.map((cut) => ({ cut, by: 'given' })), points: true, small: true });
  }
}
