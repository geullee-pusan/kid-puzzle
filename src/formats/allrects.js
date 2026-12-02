// 서로 다른 직사각형으로 나누기: 판 화면에서 이 형식이 맡는 부분(칸 판, 조각 놓기와 치우기, 오른쪽 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/allrects.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 조각 놓기: 빈칸 하나를 누르면 귀퉁이로 고르고(점선 네모와 점), 빈칸 하나를 더 누르면 두 칸을 맞은편 귀퉁이로 하는 직사각형 조각이 놓인다.
//   같은 칸을 두 번 누르면 1×1 조각이다. 그 사이에 다른 조각이 있으면 놓지 않고 고른 것을 푼다. 놓은 조각을 누르면 치워진다. 처음부터 놓인 조각(빗금)은 치울 수 없다.
//   조각마다 '1×2'처럼 크기를 적고, 같은 모양의 조각이 둘 이상이면 모두 굵은 점선 테두리로 짚는다. 오른쪽 칸에 쓴 조각의 크기를 적는다.
// 모든 판이 기록 깨기다. 빈칸이 없고 모든 조각이 서로 다르면(크기를 고르게 하는 판은 조각이 둘 이상) 다 나눈 것이고, 그때의 값 가운데 가장 좋은 것을 판 아래에 남긴다.
//   풀이 프로그램이 모든 경우를 따져 구한 가장 좋은 값에 닿으면 끝난다(그때만 "이보다 더 …는 없어요").
//   그보다 못하면 틀렸다고 하지 않고 한 일을 말하고 더 해 볼지 묻는다. "여기까지 할래요"로 끝낼 수도 있다.
// 왼쪽 칸의 "작은 조각부터 늘어놓기"를 켜면 오른쪽 칸에 판에 들어가는 조각을 칸이 적은 것부터 늘어놓고 칸 수를 더해 간다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/allrects.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard as makeBoardOf, nextSeed, rungOf, solveOnce } from '../core/allrects-ladder.js';
import { MAKE_LIMIT, MAX_SIDE, MIN_SIDE, better, checkBoard, copyBoard, coverOf, emptyCells, isDone, sameShapes, shapeKey, shapesFor, smallFirst, solveBoard, validPieces, valueOf } from '../core/allrects.js';
import { smallerAllrects } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { TONES, boardCard, drawBoard } from '../ui/allrects-board.js';

const FORMAT = 'allrects';
const MODES = ['small', 'four', 'big', 'fixed', 'even', 'made'];
/** 처음 화면과 만들기 목록에 그리는 빈 판 */
const BLANK = { w: 4, h: 4, goal: 'most', fixed: [] };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { w: 4, h: 4, goal: 'most', fixed: [] };

const count = (value) => Number.isInteger(value) && value >= 0;
const isRect = (piece) => Array.isArray(piece) && piece.length === 4 && piece.every((value) => Number.isInteger(value));

/** 놓고 치운 차례를 처음 판에서 다시 해 본다. 규칙에 맞지 않으면 null */
function replay(board, history) {
  if (!Array.isArray(history)) return null;
  let pieces = [];
  for (const step of history) {
    if (!step || !isRect(step.piece) || typeof step.add !== 'boolean' || !Number.isInteger(step.at)) return null;
    if (step.add) {
      if (step.at !== pieces.length || !validPieces(board, [...pieces, step.piece])) return null;
      pieces = [...pieces, [...step.piece]];
    } else {
      if (step.at < 0 || step.at >= pieces.length || pieces[step.at].join(',') !== step.piece.join(',')) return null;
      pieces = pieces.filter((_, index) => index !== step.at);
    }
  }
  return pieces;
}

/** 조각 그리기 값: 모양의 차례로 고른 바탕, 크기 글자, 같은 모양이 또 있는지 */
function piecesView(board, pieces) {
  const order = shapesFor(board.w, board.h).map((shape) => shape.join('×'));
  const same = new Set(sameShapes(board, pieces));
  const all = [...board.fixed.map((rect) => ({ rect, fixed: true })), ...pieces.map((rect) => ({ rect, fixed: false }))];
  return all.map((item, index) => ({ rect: item.rect, label: shapeKey(item.rect), tone: Math.max(0, order.indexOf(shapeKey(item.rect))) % TONES, fixed: item.fixed, same: same.has(index) }));
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createAllrects(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄 { status }. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  /** 읽어 주는 이름 */
  function labelsFor(board, pieces = []) {
    const grid = coverOf(board, pieces) ?? [];
    const all = [...board.fixed, ...pieces];
    return {
      board: fill(T.labels.board, { n: board.w, k: board.h }),
      cell(cell) {
        const index = grid[cell] ?? -1;
        if (index < 0) return fill(T.labels.cell, { no: cell + 1 });
        return fill(T.labels[index < board.fixed.length ? 'fixed' : 'covered'], { no: cell + 1, face: shapeKey(all[index]) });
      },
    };
  }

  // ---- 칸 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const toolOn = round.toolOn && playing;
    drawBoard($('allrects-board'), {
      w: board.w,
      h: board.h,
      pieces: piecesView(board, round.pieces),
      pick: playing ? round.pick : null,
      labels: labelsFor(board, round.pieces),
      onTap: playing ? tap : undefined,
    });
    $('allrects-pieces').textContent = String(board.fixed.length + round.pieces.length);
    $('allrects-empty').textContent = String(emptyCells(board, round.pieces));
    $('allrects-best-line').hidden = round.best === null;
    $('allrects-best-line').textContent = round.best === null ? '' : fill(T.counts[`best-${board.goal}`], { k: round.best });
    $('allrects-status').textContent = flash?.status ?? statusOf(round);
    $('allrects-fixed-note').hidden = board.fixed.length === 0;
    $('allrects-same-note').hidden = sameShapes(board, round.pieces).length === 0;
    drawSizes(round);
    drawList(board, toolOn);
    $('undo').disabled = !playing || round.history.length === 0;
    $('reset').disabled = !playing || round.pieces.length === 0;
    $('allrects-stop').hidden = !(playing && round.best !== null);
    // 도구: 판에 들어가는 조각을 칸이 적은 것부터 늘어놓는다. 끝난 판에서는 누를 수 없다.
    $('allrects-tool').textContent = T.tool[toolOn ? 'on' : 'off'];
    $('allrects-tool').setAttribute('aria-pressed', String(toolOn));
    $('allrects-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round) {
    const { board, pieces } = round;
    if (round.done && round.answers.at(-1)?.answer?.startsWith('done')) return T.status[`done-${board.goal}`];
    const same = sameShapes(board, pieces).length;
    if (same === 2) return T.status.same;
    if (same > 2) return fill(T.status['same-many'], { n: same });
    if (round.pick !== null) return T.status.picked;
    if (pieces.length === 0) return T.status.empty;
    if (emptyCells(board, pieces) > 0) return T.status.left;
    if (!isDone(board, pieces)) return T.status.one;
    return T.status.clear;
  }

  /** 오른쪽 칸: 쓴 조각의 크기(칸이 적은 것부터). 같은 모양이 둘 이상이면 몇 개인지 적고 점선 테두리로 짚는다 */
  function drawSizes(round) {
    const { board, pieces } = round;
    const all = [...board.fixed, ...pieces];
    const counts = new Map();
    for (const piece of all) counts.set(shapeKey(piece), (counts.get(shapeKey(piece)) ?? 0) + 1);
    const keys = [...counts.keys()].sort((a, b) => {
      const [p, q] = [a, b].map((key) => key.split('×').map(Number));
      return p[0] * p[1] - q[0] * q[1] || p[0] - q[0];
    });
    const chips = keys.map((key) => {
      const [a, b] = key.split('×').map(Number);
      const many = counts.get(key);
      const chip = document.createElement('li');
      chip.className = many > 1 ? 'ar-chip same' : 'ar-chip';
      if (many > 1) chip.textContent = fill(T.sizes.twice, { face: key, n: many });
      else chip.textContent = fill(T.sizes[board.goal === 'even' ? 'chip-even' : 'chip'], { face: key, n: a * b });
      return chip;
    });
    $('allrects-sizes').replaceChildren(...chips);
    $('allrects-sizes-none').hidden = all.length > 0;
  }

  /** 도구를 켰을 때 오른쪽 칸에 늘어놓는 줄들 */
  function drawList(board, on) {
    $('allrects-list-box').hidden = !on;
    if (!on) {
      $('allrects-list').replaceChildren();
      return;
    }
    const rows = smallFirst(board).rows.map((row) => {
      const item = document.createElement('li');
      const face = row.shape.join('×');
      if (row.fixed) item.textContent = fill(T.tool.fixed, { face, n: row.area });
      else item.textContent = fill(T.tool[row.over ? 'over' : 'row'], { face, n: row.area, total: row.total });
      item.className = row.over ? 'ar-row over' : row.fixed ? 'ar-row fixed' : 'ar-row';
      return item;
    });
    $('allrects-list').replaceChildren(...rows);
    $('allrects-cells').textContent = fill(T.tool.cells, { total: board.w * board.h });
  }

  // ---- 조각 놓기와 치우기 ----
  /** 칸을 눌렀다: 조각이 있으면 치우고, 빈칸이면 귀퉁이로 고르거나 고른 귀퉁이와 이어 조각을 놓는다 */
  function tap(cell) {
    const { round } = frame;
    if (!round || round.done) return;
    const { board } = round;
    const grid = coverOf(board, round.pieces);
    const index = grid[cell];
    flash = null;
    if (index >= 0 && index < board.fixed.length) {
      round.pick = null;
      flash = { status: T.status.fixed };
      draw();
      frame.keep();
      return;
    }
    if (index >= 0) {
      remove(index - board.fixed.length);
      return;
    }
    if (round.pick === null) {
      round.pick = cell;
      frame.note('pick', { cell });
      draw();
      frame.keep();
      return;
    }
    const [x1, y1] = [round.pick % board.w, Math.floor(round.pick / board.w)];
    const [x2, y2] = [cell % board.w, Math.floor(cell / board.w)];
    const piece = [Math.min(x1, x2), Math.min(y1, y2), Math.abs(x1 - x2) + 1, Math.abs(y1 - y2) + 1];
    round.pick = null;
    if (!validPieces(board, [...round.pieces, piece])) {
      round.overlapCount += 1;
      flash = { status: T.status.overlap };
      frame.note('overlap', { piece });
      draw();
      frame.persist();
      return;
    }
    place(piece);
  }

  function place(piece) {
    const { round } = frame;
    round.history.push({ add: true, at: round.pieces.length, piece: [...piece] });
    round.pieces = [...round.pieces, piece];
    round.placeCount += 1;
    frame.note('place', { piece });
    // 같은 조각이 생겼으면 "놓았어요" 대신 그 사실(판 아래의 한 줄)이 보이게 한다
    flash = sameShapes(round.board, round.pieces).length > 0 ? null : { status: T.status.placed };
    if (isDone(round.board, round.pieces)) {
      flash = null;
      clear(valueOf(round.board, round.pieces));
      return;
    }
    draw();
    frame.persist();
  }

  function remove(at) {
    const { round } = frame;
    const piece = round.pieces[at];
    round.history.push({ add: false, at, piece: [...piece] });
    round.pieces = round.pieces.filter((_, index) => index !== at);
    round.pick = null;
    round.removeCount += 1;
    frame.note('remove', { piece });
    flash = { status: T.status.removed };
    draw();
    frame.persist();
  }

  /** 판을 다 나눴다: 가장 좋은 값이면 끝나고, 아니면 한 일을 말하고 더 해 볼지 묻는다(앞서 다 나눴을 때와 견준다) */
  function clear(k) {
    const { round, solution } = frame;
    const { goal } = round.board;
    const before = round.completions.length === 0 ? null : round.best;
    round.completions.push(k);
    if (better(goal, k, round.best)) {
      round.best = k;
      round.bestPieces = round.pieces.map((piece) => [...piece]);
    }
    if (k === solution.best) {
      round.answers.push({ t: frame.stamp(), answer: `done:${k}`, correct: true, guess: null });
      frame.note('answer', { answer: `done:${k}`, correct: true });
      frame.finish('solved');
      return;
    }
    round.wrongCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `clear:${k}`, correct: false, guess: 'not-best' });
    frame.note('answer', { answer: `clear:${k}`, correct: false, guess: 'not-best' });
    draw();
    frame.persist();
    let line;
    if (before === null) line = fill(T.play[`clear-${goal}`], { k });
    else if (k === before) line = fill(T.play[`same-${goal}`], { k });
    else if (better(goal, k, before)) line = fill(T.play[`more-${goal}`], { k });
    else line = fill(T.play[`less-${goal}`], { k, n: round.best });
    frame.say(line);
  }

  /** 무르기: 마지막으로 놓거나 치운 것을 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.history.length === 0) return;
    const last = round.history.pop();
    if (last.add) round.pieces = round.pieces.slice(0, -1);
    else round.pieces = [...round.pieces.slice(0, last.at), [...last.piece], ...round.pieces.slice(last.at)];
    round.pick = null;
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(다 나눴다는 말, 조각의 수)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.pieces.length === 0) return;
    round.pieces = [];
    round.history = [];
    round.pick = null;
    round.resetCount += 1;
    flash = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  /** "여기까지 할래요": 지금까지 가장 좋은 값으로 판을 끝낸다. 이것도 끝까지 한 판이다 */
  function stop() {
    const { round } = frame;
    if (!round || round.done || round.best === null) return;
    round.stopped = true;
    frame.note('stop-here', { best: round.best });
    frame.finish('solved');
  }

  // ---- 작은 조각부터 늘어놓기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('small-first-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    const { goal } = round.board;
    if (round.stopped) return [fill(T.right[`stopped-${goal}`], { k: round.best })];
    const parts = [fill(T.right[`best-${goal}`], { k: solution.best })];
    if (round.completions.length > 1) parts.push(fill(T.right[`after-${goal}`], { n: round.completions[0] }));
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 그림 하나의 판 */
  function figureView(item) {
    const board = { w: item.w, h: item.h, goal: 'most', fixed: item.fixed ?? [] };
    return { w: item.w, h: item.h, pieces: piecesView(board, item.pieces) };
  }

  /** 늘어놓은 줄들(그림 옆에 둔다) */
  function listNode(board) {
    const list = document.createElement('ul');
    list.className = 'ar-list ar-figure-list';
    for (const row of smallFirst(board).rows) {
      const item = document.createElement('li');
      const face = row.shape.join('×');
      item.textContent = fill(T.tool[row.over ? 'over' : 'row'], { face, n: row.area, total: row.total });
      item.className = row.over ? 'ar-row over' : 'ar-row';
      list.append(item);
    }
    return list;
  }

  /** 풀이: 가장 좋게 나눈 한 가지 */
  function solutionPages(round, solution) {
    const { board } = round;
    const { goal } = board;
    const card = boardCard({ w: board.w, h: board.h, pieces: piecesView(board, solution.pieces) }, fill(T.solution[`note-${goal}`], { k: solution.best }), { big: true });
    return [{ say: fill(T.solution[`say-${goal}`], { k: solution.best }), nodes: [rowOf([card])] }];
  }

  /** "왜 그럴까?": 큰 조각부터와 작은 조각부터 → 칸 수 더하기 → 2×2 판은 모양이 맞지 않음 → 크기를 고르게 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        // 그림이 하나뿐이고 옆에 늘어놓은 줄이 없으면 크게 그린다
        const size = slide.figures.length === 1 && !slide.figures[0].list ? { big: true } : slide.figures.length >= 3 ? {} : { mid: true };
        const cards = slide.figures.map((item) => boardCard(figureView(item), item.note, size));
        const lists = slide.figures.filter((item) => item.list).map((item) => listNode({ w: item.w, h: item.h, goal: 'most', fixed: [] }));
        return [rowOf([...cards, ...lists])];
      },
    }));
  }

  // ---- 직접 만들기: 판의 크기와 할 일을 정한다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return saved && typeof saved === 'object' && checkBoard(saved) === null && saved.fixed.length === 0 ? copyBoard(saved) : copyBoard(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { w, h, goal } = draft;
    $('allrects-make-cols').textContent = fill(T.make.cols, { n: w });
    $('allrects-make-rows').textContent = fill(T.make.rows, { n: h });
    $('allrects-make-cols-fewer').disabled = w <= MIN_SIDE;
    $('allrects-make-cols-more').disabled = w >= MAX_SIDE;
    $('allrects-make-rows-fewer').disabled = h <= MIN_SIDE;
    $('allrects-make-rows-more').disabled = h >= MAX_SIDE;
    for (const button of $('allrects-make-goal').querySelectorAll('[data-goal]')) button.setAttribute('aria-pressed', String(button.dataset.goal === goal));
    drawBoard($('allrects-make-board'), { w, h, pieces: made?.pieces ? piecesView(draft, made.pieces) : [] });
    $('allrects-make-result').textContent = made ? made.line : '';
    $('allrects-make-play').disabled = made !== null && made.playable === false;
  }

  function changeDraft(next) {
    // 선생님이 따져 준 뒤에 판을 고치면, 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    const said = made !== null;
    if (checkBoard(next) !== null) return;
    draft = next;
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 아이가 정한 판을 풀이 프로그램으로 풀어서 가장 좋은 값과 그렇게 나눈 한 가지를 가운데 판에 그려 보인다 */
  function solveDraft() {
    const board = copyBoard(draft);
    const result = solveBoard(board, { limit: MAKE_LIMIT });
    if (!result.done) {
      made = { line: T.make['too-long'], pieces: null, playable: true };
      drawMake();
      frame.talkers.make.say(T.make['too-long']);
      return;
    }
    if (!result.possible || (board.goal === 'most' && result.best < 2)) {
      made = { line: T.make.none, pieces: result.pieces, playable: false };
      drawMake();
      frame.talkers.make.say(T.make.none);
      return;
    }
    const line = fill(T.make[`answer-${board.goal}`], { k: result.best });
    made = { line, pieces: result.pieces, playable: true };
    drawMake();
    const stamp = new Date().toISOString();
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: stamp,
      endedAt: stamp,
      board,
      solution: { possible: true, best: result.best, pieces: result.pieces },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 정한 판(공책에 남기거나 풀어 볼 판). 서로 다른 조각 둘 이상으로 나눌 수 없으면 null */
  function madeBoard() {
    return makeBoardOf(draft);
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
  $('allrects-stop').addEventListener('click', stop);
  $('allrects-tool').addEventListener('click', toggleTool);
  $('allrects-make-cols-fewer').addEventListener('click', () => changeDraft({ ...draft, w: draft.w - 1 }));
  $('allrects-make-cols-more').addEventListener('click', () => changeDraft({ ...draft, w: draft.w + 1 }));
  $('allrects-make-rows-fewer').addEventListener('click', () => changeDraft({ ...draft, h: draft.h - 1 }));
  $('allrects-make-rows-more').addEventListener('click', () => changeDraft({ ...draft, h: draft.h + 1 }));
  $('allrects-make-goal').addEventListener('click', (event) => {
    const button = event.target.closest('[data-goal]');
    if (button) changeDraft({ ...draft, goal: button.dataset.goal });
  });
  $('allrects-make-solve').addEventListener('click', solveDraft);
  $('allrects-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 크기, 할 일, 처음부터 놓인 조각
      pieces: [], // 아이가 놓은 조각들 [x, y, 가로, 세로](놓은 차례)
      pick: null, // 고른 귀퉁이 칸(없으면 null)
      history: [], // 놓고 치운 차례 { add, at, piece }. 처음으로 돌아가면 비운다(무르기가 쓴다)
      placeCount: 0, // 놓은 수(무르기 전의 것까지 모두)
      removeCount: 0, // 치운 수
      overlapCount: 0, // 사이에 다른 조각이 있어 놓지 못한 수
      undoCount: 0,
      resetCount: 0,
      wrongCount: 0, // 다 나눴는데 가장 좋은 값에 닿지 않았던 수
      toolOn: false, // 지금 "작은 조각부터 늘어놓기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
      best: null, // 다 나눴을 때의 가장 좋은 값(조각의 수, 크기를 고르게 하는 판은 차이)
      bestPieces: [], // 그렇게 나눈 조각들
      completions: [], // 다 나눌 때마다의 값
      stopped: false, // "여기까지 할래요"로 끝냈는가
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode && rungOf(saved.level).goal === saved.board.goal;
  };

  /** 판의 그림만(처음 화면, 판 고르기): 놓인 조각과, 조각이 어떻게 생겼는지 보이는 1×1과 1×2 하나씩(답을 보이지 않는다) */
  function drawSample(root, board) {
    const pieces = [];
    for (const piece of [[0, 0, 1, 1], [1, 0, 2, 1]]) if (validPieces(board, [...pieces, piece])) pieces.push(piece);
    drawBoard(root, { w: board.w, h: board.h, pieces: piecesView(board, pieces), small: true });
  }

  return {
    id: FORMAT,
    T,
    padId: 'allrects-pad',
    makeId: 'make-allrects',
    // 규칙 글이 두 줄이라 판 위에 두면 판이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-allrects-sample', blank: 'home-allrects-blank', ask: 'home-allrects-ask', play: 'home-allrects-play', pick: 'home-allrects-pick', make: 'home-allrects-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!Array.isArray(saved.pieces) || !saved.pieces.every(isRect) || !validPieces(saved.board, saved.pieces)) return false;
      if (!Array.isArray(saved.bestPieces) || !saved.bestPieces.every(isRect) || !validPieces(saved.board, saved.bestPieces)) return false;
      const again = replay(saved.board, saved.history);
      if (!again || JSON.stringify(again) !== JSON.stringify(saved.pieces)) return false;
      if (!(saved.pick === null || (Number.isInteger(saved.pick) && saved.pick >= 0 && saved.pick < saved.board.w * saved.board.h))) return false;
      if (![saved.placeCount, saved.removeCount, saved.overlapCount, saved.undoCount, saved.resetCount, saved.wrongCount, saved.toolCount].every(count)) return false;
      if (!(saved.best === null || count(saved.best)) || !Array.isArray(saved.completions) || !saved.completions.every(count)) return false;
      return [saved.toolOn, saved.toolShown, saved.stopped].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(칸 판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('allrects-board').hidden = !on;
      $('allrects-count').hidden = !on;
      $('allrects-tool').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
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
    ruleLine: (round) => `${T.rules[round.board.goal]} ${T.asks[round.mode === 'made' ? `made-${round.board.goal}` : round.mode]}`,
    hints: (round) => T.hints[round.mode === 'made' ? `made-${round.board.goal}` : round.mode],
    touched: (round) => round.pieces.length > 0 || round.placeCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { pieces: round.pieces.map((piece) => [...piece]), empty: emptyCells(round.board, round.pieces), same: sameShapes(round.board, round.pieces).length, best: round.best, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 가로나 세로를 한 칸 줄인 판 */
    smaller: (round, turn) => smallerAllrects({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, best: solution.best, pieces: solution.pieces },
        // 질문 힌트와 "작은 조각부터 늘어놓기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때 놓은 조각과 빈칸, 다 나눴을 때의 가장 좋은 값
        pieces: round.pieces,
        empty: emptyCells(round.board, round.pieces),
        best: round.best,
        bestPieces: round.bestPieces,
        completions: round.completions,
        reachedBest: round.best !== null && round.best === solution.best,
        stopped: round.stopped === true,
        placeCount: round.placeCount,
        removeCount: round.removeCount,
        overlapCount: round.overlapCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    /** 글자판: 칸은 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다) */
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    /** 처음 화면의 그림: 그 판을 가장 좋게 나눈 한 가지 */
    drawSample,
    drawBlank(root) {
      drawBoard(root, { ...BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 놓은 조각 */
    drawResume(root, saved) {
      const { board } = saved;
      const pieces = Array.isArray(saved.pieces) && validPieces(board, saved.pieces) ? saved.pieces : [];
      drawBoard(root, { w: board.w, h: board.h, pieces: piecesView(board, pieces), small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBoard(root, { ...BLANK, small: true });
        return;
      }
      drawSample(root, generateBoard(entry.level, entry.picture.seed).board);
    },
    showMake,
    /** 직접 만들기에서 다 정한 판(공책에 남기기가 쓴다) */
    madeBoard,
    /** 가장 좋은 기록(공책에 저절로 남는다). 다 나눈 적이 없으면 null. 조각은 많을수록, 차이는 작을수록 좋은 기록이다 */
    bestOf: (round) => (round.best === null ? null : { value: round.board.goal === 'most' ? round.best : -round.best, name: fill(T.notebook[`best-${round.board.goal}`], { k: round.best }) }),
  };
}
