// 짝수 화단: 판 화면에서 이 형식이 맡는 부분(화단, 꽃 심기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/flowerbed.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 칸을 누르면 꽃을 심고, 다시 누르면 뽑는다(돌이 놓인 칸은 누를 수 없다). 가로줄 오른쪽과 세로줄 아래에 그 줄의 꽃 수가 늘 보인다
// (짝수면 빈 동그라미, 홀수면 찬 네모). 꽃이 꼭 심을 수만큼이고 모든 줄이 짝수 송이가 되면 끝난다.
// 안 되는 판은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말하고 판은 그대로 이어진다.
// 1단계(모두 되는 판)와 "몇 송이까지" 판에는 그 단추가 없다. 안 되는 판을 맞히면 선생님이 까닭을 사실로 말한다(src/core/flowerbed.js의 reasonFor).
// "몇 송이까지" 판: 심은 모습의 모든 줄이 짝수 송이가 되면 그 꽃의 수가 띠에 꽃으로 그려진다(처음의 0송이도). 안 되는 수는 띠에서 눌러 가위표를 한다.
// 모든 수가 꽃이나 가위표가 되면 "다 골랐어요"를 누를 수 있다. 가위표를 한 수 가운데 되는 수가 있으면 그 개수만 말한다.
// 왼쪽 칸의 "줄마다 더해 보기"를 켜면 가로줄 끝의 수에 테두리를 두르고, 그 수를 모두 더한 식을 판 아래에 적는다.
// 무엇을 알려 주는지는 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/flowerbed.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, solveOnce } from '../core/flowerbed-ladder.js';
import { MAX_SIDE, MIN_SIDE, allEven, bedOfRows, capsOf, checkBoard, copyBoard, freeCount, isFree, lineCounts, reachable, replay } from '../core/flowerbed.js';
import { smallerFlowerbed } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { boardCard, drawBoard, drawStrip } from '../ui/flowerbed-board.js';

const FORMAT = 'flowerbed';
const MODES = ['plant', 'odd', 'many', 'stones', 'range', 'made'];
/** 처음 화면과 판 고르기에 그리는 빈 화단(3×3) */
const BLANK = { w: 3, h: 3, stones: [] };
/** 직접 만들기의 처음 판: 돌이 없는 4×4 화단에 6송이 */
const FIRST_DRAFT = { w: 4, h: 4, stones: [], goal: 6 };

const count = (value) => Number.isInteger(value) && value >= 0;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createFlowerbed(frame) {
  const { $, log } = frame;
  let changed = null; // 방금 심거나 뽑은 칸(한 번 그릴 때만 움직인다)
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const flowersOf = (round) => replay(round.board, round.trail).flowers;
  const isRange = (round) => round.board.goal === null;
  const hasImpossible = (round) => round.mode !== 'plant' && !isRange(round);

  /** 읽어 주는 이름 */
  const labelsFor = (w, h) => ({
    board: fill(T.labels.board, { n: w, k: h }),
    cell: (cell, flower) => fill(T.labels.cell, { no: ordinal(Math.floor(cell / w) + 1), k: (cell % w) + 1, face: T.faces[flower ? 'flower' : 'empty'] }),
  });
  const makeLabels = (w, h) => ({
    board: fill(T.labels.board, { n: w, k: h }),
    cell: (cell) => fill(T.labels['make-cell'], { no: ordinal(Math.floor(cell / w) + 1), k: (cell % w) + 1, face: T.labels['make-faces'][draft.stones.includes(cell) ? 'stone' : 'empty'] }),
  });

  /** 안 되는 까닭을 말하는 한 줄(src/core/flowerbed.js의 reasonFor가 고른 것) */
  function reasonLine(board, reason) {
    const caps = capsOf(board);
    if (reason === 'odd') return fill(T.reasons.odd, { n: board.goal });
    if (reason === 'rows') return fill(T.reasons.rows, { face: caps.rows.join(', '), k: caps.rowSum });
    if (reason === 'cols') return fill(T.reasons.cols, { face: caps.cols.join(', '), k: caps.colSum });
    return T.reasons[reason];
  }

  /** "몇 송이까지" 판에서 모든 수가 꽃이나 가위표인가 */
  const allMarked = (round) => {
    const total = freeCount(round.board);
    for (let n = 0; n <= total; n++) if (!round.found.includes(n) && !round.marks.includes(n)) return false;
    return true;
  };

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const flowers = flowersOf(round);
    const summing = playing && round.sumOn;
    drawBoard($('flowerbed-board'), {
      w: board.w,
      h: board.h,
      stones: board.stones,
      flowers,
      changed,
      ring: summing ? 'rows' : null,
      labels: labelsFor(board.w, board.h),
      onCell: playing ? plant : undefined,
    });
    changed = null;
    $('flowerbed-planted').textContent = String(flowers.length);
    $('flowerbed-goal-line').hidden = isRange(round);
    $('flowerbed-goal').textContent = isRange(round) ? '' : String(board.goal);
    $('flowerbed-sum-line').hidden = !summing;
    $('flowerbed-sum-line').textContent = summing ? fill(T.status.sum, { face: lineCounts(board.w, board.h, flowers).rows.join(' + '), n: flowers.length }) : '';
    $('flowerbed-status').textContent = flash ?? statusOf(round, flowers);
    $('flowerbed-legend').textContent = T.legend;
    $('flowerbed-stone-note').hidden = board.stones.length === 0;
    $('undo').disabled = !playing || round.trail.length === 0;
    $('reset').disabled = !playing || round.trail.length === 0;
    $('flowerbed-maybe').hidden = !hasImpossible(round);
    $('flowerbed-impossible').disabled = !playing;
    // "몇 송이까지" 판의 띠
    $('flowerbed-range').hidden = !isRange(round);
    if (isRange(round)) {
      drawStrip($('flowerbed-strip'), {
        total: freeCount(board),
        found: round.found,
        no: round.marks,
        labels: { num: (n, state) => fill(T.labels.num, { n, face: T.labels.states[state] }) },
        onNum: playing ? markNum : undefined,
      });
      $('flowerbed-check').disabled = !playing || !allMarked(round);
    }
    // 도구: 가로줄마다 더한 식. 끝난 판에서는 꺼져 있다.
    $('flowerbed-sum').textContent = T.tool[summing ? 'on' : 'off'];
    $('flowerbed-sum').setAttribute('aria-pressed', String(summing));
    $('flowerbed-sum').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, flowers) {
    if (round.done && round.outcome === 'solved') {
      if (isRange(round)) return T.status['range-done'];
      if (round.board.goal === flowers.length && allEven(round.board.w, round.board.h, flowers)) return T.status.done;
    }
    return '';
  }

  // ---- 꽃 심기 ----
  function plant(cell) {
    const { round } = frame;
    if (!round || round.done || !isFree(round.board, cell)) return;
    const { board } = round;
    flash = null;
    round.trail = [...round.trail, cell];
    round.moveCount += 1;
    changed = cell;
    const flowers = flowersOf(round);
    frame.note('plant', { cell, on: flowers.includes(cell) });
    const even = allEven(board.w, board.h, flowers);
    if (!isRange(round) && even && flowers.length === board.goal) {
      round.answers.push({ t: frame.stamp(), answer: 'done', correct: true, guess: null });
      frame.note('answer', { answer: 'done', correct: true });
      frame.finish('solved');
      return;
    }
    // "몇 송이까지" 판: 모든 줄이 짝수 송이인 모습이면 그 수를 띠에 꽃으로 그린다
    if (isRange(round) && even && !round.found.includes(flowers.length)) {
      const n = flowers.length;
      const wasMarked = round.marks.includes(n);
      round.found = [...round.found, n].sort((a, b) => a - b);
      round.marks = round.marks.filter((item) => item !== n);
      frame.note('found-count', { n, wasMarked });
      flash = fill(T.status[wasMarked ? 'found-marked' : 'found'], { n });
    }
    draw();
    frame.persist();
  }

  function undo() {
    const { round } = frame;
    if (round.done || round.trail.length === 0) return;
    changed = round.trail.at(-1);
    round.trail = round.trail.slice(0, -1);
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(되는 판이라는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.trail.length === 0) return;
    round.trail = [];
    round.resetCount += 1;
    changed = null;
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
    frame.say(fill(round.moveCount === 0 ? T.play['possible-press-untried'] : T.play['possible-press'], { n: round.board.goal }));
  }

  // ---- "몇 송이까지" 판의 띠 ----
  /** 수를 눌렀다: 가위표를 하거나 지운다. 심어 본 수(꽃)는 누를 수 없다 */
  function markNum(n) {
    const { round } = frame;
    if (!round || round.done || !isRange(round) || round.found.includes(n)) return;
    round.marks = round.marks.includes(n) ? round.marks.filter((item) => item !== n) : [...round.marks, n].sort((a, b) => a - b);
    flash = null;
    frame.note('mark', { n, on: round.marks.includes(n) });
    draw();
    frame.persist();
  }

  /** "다 골랐어요": 가위표를 한 수가 모두 안 되는 수면 끝난다. 아니면 되는 수가 몇 개 섞였는지만 말한다 */
  function checkRange() {
    const { round, solution } = frame;
    if (!round || round.done || !isRange(round) || !allMarked(round)) return;
    const slips = round.marks.filter((n) => solution.yes.includes(n));
    const correct = slips.length === 0;
    round.checkCount += 1;
    round.answers.push({ t: frame.stamp(), answer: 'check', correct, guess: correct ? null : 'possible-marked' });
    frame.note('answer', { answer: 'check', correct, marks: round.marks.slice() });
    if (correct) {
      frame.finish('solved');
      return;
    }
    round.wrongCount += 1;
    flash = null;
    frame.persist();
    draw();
    frame.say(fill(T.play['check-some'], { n: slips.length }));
  }

  // ---- 줄마다 더해 보기 ----
  function toggleSum() {
    const { round } = frame;
    if (!round || round.done) return;
    round.sumOn = !round.sumOn;
    if (round.sumOn) {
      round.sumShown = true;
      round.sumCount += 1;
    }
    flash = null;
    frame.note('sum-tool', { on: round.sumOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    const parts = [];
    const { board } = round;
    if (isRange(round)) {
      const total = freeCount(board);
      parts.push(fill(T.right['range-done'], { n: total, k: solution.yes.length }));
      const most = solution.yes.at(-1);
      const empties = solution.no.find((item) => item.reason === 'empties');
      if (empties) parts.push(fill(T.right['range-empties'], { n: empties.n }));
      else if (most < total) parts.push(fill(T.right['range-most'], { n: most }));
      return parts;
    }
    if (round.answers.at(-1)?.answer === 'impossible') {
      parts.push(round.moveCount > 0 ? fill(T.right['impossible-tried'], { k: round.moveCount }) : T.right['impossible-untried']);
      parts.push(reasonLine(board, solution.reason));
      return parts;
    }
    const back = round.undoCount + round.resetCount;
    parts.push(fill(T.right[back === 0 ? 'done-clean' : 'done-back'], { n: board.goal, k: back }));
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

  /** 풀이: 되는 판은 한 가지 심는 법, 안 되는 판은 화단과 까닭, "몇 송이까지" 판은 되는 수마다 한 가지 */
  function solutionPages(round, solution) {
    const { board } = round;
    const bed = { w: board.w, h: board.h, stones: board.stones };
    if (isRange(round)) {
      const { ways } = reachable(board);
      const cards = solution.yes.filter((n) => n > 0).map((n) => boardCard({ ...bed, flowers: ways[n] }, fill(T.solution.note, { n })));
      return [{ say: fill(T.solution.range, { k: solution.yes.length }), nodes: [rowOf(cards)] }];
    }
    if (!solution.possible) {
      const say = `${fill(T.solution.impossible, { n: board.goal })} ${reasonLine(board, solution.reason)}`;
      return [{ say, nodes: [rowOf([boardCard({ ...bed, flowers: [] }, T.solution.bed, { big: true })])] }];
    }
    return [{ say: fill(T.solution.possible, { n: board.goal }), nodes: [rowOf([boardCard({ ...bed, flowers: solution.cells }, fill(T.solution.note, { n: board.goal }), { big: true })])] }];
  }

  /** "왜 그럴까?"의 그림 하나 */
  function figureView(item) {
    const { board, flowers } = bedOfRows(item.rows);
    const marks = item.markEmpty ? Array.from({ length: board.w * board.h }, (_, cell) => cell).filter((cell) => !flowers.includes(cell) && !board.stones.includes(cell)) : [];
    return { w: board.w, h: board.h, stones: board.stones, flowers, marks, ring: item.ring ?? null };
  }

  /** "왜 그럴까?": 다섯 송이에서 막힌다 → 줄의 수를 더하면 꽃의 수 → 두 송이 → 한 줄에 들어갈 수 있는 수와 14송이 → 두 번 세기(이름) */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        // 그림이 둘뿐인 장은 크게 그린다
        return [rowOf(slide.figures.map((item) => boardCard(figureView(item), item.note, { mid: slide.figures.length <= 2 })))];
      },
    }));
  }

  // ---- 직접 만들기: 화단의 크기와 꽃의 수를 정하고 칸을 눌러 돌을 놓는다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return saved && checkBoard(saved) === null && saved.goal !== null && saved.goal >= 1 ? copyBoard(saved) : copyBoard(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { w, h, stones, goal } = draft;
    const free = freeCount(draft);
    $('flowerbed-make-w').textContent = fill(T.make.size, { n: w });
    $('flowerbed-make-h').textContent = fill(T.make.size, { n: h });
    $('flowerbed-make-n').textContent = fill(T.make.goal, { n: goal });
    $('flowerbed-make-w-fewer').disabled = w <= MIN_SIDE;
    $('flowerbed-make-w-more').disabled = w >= MAX_SIDE;
    $('flowerbed-make-h-fewer').disabled = h <= MIN_SIDE;
    $('flowerbed-make-h-more').disabled = h >= MAX_SIDE;
    $('flowerbed-make-n-fewer').disabled = goal <= 1;
    $('flowerbed-make-n-more').disabled = goal >= free;
    $('flowerbed-make-clear').disabled = stones.length === 0;
    drawBoard($('flowerbed-make-board'), { w, h, stones, flowers: made?.flowers ?? [], counts: false, labels: makeLabels(w, h), onCell: tapDraft });
    $('flowerbed-make-result').textContent = made ? made.line : '';
    $('flowerbed-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
  }

  function changeDraft(next) {
    // 꽃의 수는 빈칸 수를 넘지 않는다
    draft = { ...next, goal: Math.max(1, Math.min(next.goal, freeCount(next))) };
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
  }

  /** 칸을 눌렀다: 돌을 놓거나 치운다. 빈칸이 하나는 남게 한다 */
  function tapDraft(cell) {
    const on = draft.stones.includes(cell);
    if (!on && freeCount(draft) <= 1) return;
    const stones = on ? draft.stones.filter((item) => item !== cell) : [...draft.stones, cell].sort((a, b) => a - b);
    changeDraft({ ...draft, stones });
  }

  /** 크기를 바꾼다. 겹치는 칸의 돌은 그대로 둔다 */
  function resize(w, h) {
    if (w < MIN_SIDE || w > MAX_SIDE || h < MIN_SIDE || h > MAX_SIDE) return;
    const stones = draft.stones
      .map((cell) => [Math.floor(cell / draft.w), cell % draft.w])
      .filter(([r, c]) => r < h && c < w)
      .map(([r, c]) => r * w + c)
      .sort((a, b) => a - b);
    changeDraft({ ...draft, w, h, stones });
  }

  /** 아이가 만든 판을 풀이 프로그램으로 풀어서 알려 준다. 되면 한 가지 심는 법을, 안 되면 까닭을 말한다 */
  function solveDraft() {
    const board = copyBoard(draft);
    const result = solveOnce(board);
    const bed = { w: board.w, h: board.h, stones: board.stones };
    if (result.possible) {
      made = { line: fill(T.make.possible, { n: board.goal }), node: boardCard({ ...bed, flowers: result.cells }, fill(T.make.picture, { n: board.goal })), flowers: [] };
    } else {
      made = { line: `${fill(T.make.impossible, { n: board.goal })} ${reasonLine(board, result.reason)}`, node: null, flowers: [] };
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
      solution: { possible: result.possible, reason: result.reason, cells: result.cells },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 꽃의 수가 없으면 null */
  function madeBoard() {
    if (!draft || draft.goal === null || draft.goal < 1) return null;
    return copyBoard(draft);
  }

  function playDraft() {
    const board = madeBoard();
    if (!board) {
      frame.talkers.make.say(T.make['keep-not-yet']);
      return;
    }
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 처음 화면의 이름: 대본에서 채운다(index.html에는 홀수, 짝수를 적지 않는다) ----
  $('flowerbed-title').textContent = T.title;
  $('home-flowerbed-name').textContent = T.title;

  // ---- 단추 잇기 ----
  $('flowerbed-impossible').addEventListener('click', sayImpossible);
  $('flowerbed-check').addEventListener('click', checkRange);
  $('flowerbed-sum').addEventListener('click', toggleSum);
  $('flowerbed-make-w-fewer').addEventListener('click', () => resize(draft.w - 1, draft.h));
  $('flowerbed-make-w-more').addEventListener('click', () => resize(draft.w + 1, draft.h));
  $('flowerbed-make-h-fewer').addEventListener('click', () => resize(draft.w, draft.h - 1));
  $('flowerbed-make-h-more').addEventListener('click', () => resize(draft.w, draft.h + 1));
  $('flowerbed-make-n-fewer').addEventListener('click', () => changeDraft({ ...draft, goal: draft.goal - 1 }));
  $('flowerbed-make-n-more').addEventListener('click', () => changeDraft({ ...draft, goal: draft.goal + 1 }));
  $('flowerbed-make-clear').addEventListener('click', () => changeDraft({ ...draft, stones: [] }));
  $('flowerbed-make-solve').addEventListener('click', solveDraft);
  $('flowerbed-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 가로와 세로의 칸 수, 돌이 놓인 칸, 심을 꽃의 수("몇 송이까지" 판은 null)
      trail: [], // 처음 모습(꽃이 없다)에서 지금까지 누른 칸들(같은 칸을 두 번 누르면 뽑힌다)
      moveCount: 0, // 이 판에서 칸을 누른 수(무르고 되돌리기 전의 것까지 모두)
      undoCount: 0,
      resetCount: 0,
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요", 되는 수에 가위표를 한 채 "다 골랐어요")
      sumOn: false, // 지금 "줄마다 더해 보기"를 켜 두었는가
      sumShown: false, // 한 번이라도 켰는가
      sumCount: 0, // 켠 수
      found: board.goal === null ? [0] : [], // "몇 송이까지" 판에서 심어 본 수(처음의 0송이도 모든 줄이 짝수다)
      marks: [], // "몇 송이까지" 판에서 가위표를 한 수
      checkCount: 0, // "다 골랐어요"를 누른 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && saved.board.goal !== null;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode && (saved.mode === 'range') === (saved.board.goal === null);
  };

  const numbersOk = (list, total) => Array.isArray(list) && list.every((n) => Number.isInteger(n) && n >= 0 && n <= total);

  return {
    id: FORMAT,
    T,
    padId: 'flowerbed-pad',
    makeId: 'make-flowerbed',
    // 화단이 정사각형에 가깝고 오른쪽과 아래에 수 표 자리가 있다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-flowerbed-sample', blank: 'home-flowerbed-blank', ask: 'home-flowerbed-ask', play: 'home-flowerbed-play', pick: 'home-flowerbed-pick', make: 'home-flowerbed-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!replay(saved.board, saved.trail).ok) return false;
      if (![saved.moveCount, saved.undoCount, saved.resetCount, saved.impossibleCount, saved.wrongCount, saved.sumCount, saved.checkCount].every(count)) return false;
      if (![saved.sumOn, saved.sumShown].every((value) => typeof value === 'boolean')) return false;
      const total = freeCount(saved.board);
      return numbersOk(saved.found, total) && numbersOk(saved.marks, total);
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('flowerbed-board').hidden = !on;
      $('flowerbed-count').hidden = !on;
      $('flowerbed-sum').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      changed = null;
      flash = null;
    },
    draw,
    ended() {
      flash = null;
    },
    ruleLine: (round) => (isRange(round) ? T.rules.range : `${fill(T.rules.goal, { n: round.board.goal })} ${T.asks[hasImpossible(round) ? 'maybe' : 'plant']}`),
    hints: (round) => T.hints[round.board.goal === 2 ? 'two' : round.mode],
    touched: (round) => round.moveCount > 0 || round.sumCount > 0 || round.marks.length > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const flowers = flowersOf(round);
      return { flowers, count: flowers.length, even: allEven(round.board.w, round.board.h, flowers), found: round.found.slice(), marks: round.marks.slice() };
    },
    /** 이 판보다 작은 판: 한 칸 줄인 화단(같은 화단에 더 적은 꽃)에서 같은 물음 */
    smaller: (round, turn) => smallerFlowerbed({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const flowers = flowersOf(round);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, reason: solution.reason, cells: solution.cells, yes: solution.yes ?? null },
        // 질문 힌트와 "줄마다 더해 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.sumShown ? 1 : 0),
        sumShown: round.sumShown,
        sumCount: round.sumCount,
        // 판을 떠날 때의 길과 모습
        trail: round.trail,
        flowers,
        count: flowers.length,
        moveCount: round.moveCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        impossibleCount: round.impossibleCount,
        found: round.found,
        marks: round.marks,
        checkCount: round.checkCount,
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
      drawBoard(root, { w: board.w, h: board.h, stones: board.stones, counts: false, small: true });
    },
    drawBlank(root) {
      drawBoard(root, { ...BLANK, counts: false, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 모습 */
    drawResume(root, saved) {
      drawBoard(root, { w: saved.board.w, h: saved.board.h, stones: saved.board.stones, flowers: replay(saved.board, saved.trail).flowers, counts: false, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나(빈 화단과 돌) */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBoard(root, { ...BLANK, counts: false, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawBoard(root, { w: board.w, h: board.h, stones: board.stones, counts: false, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
