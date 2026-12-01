// 제 몸에 닿지 않는 가장 긴 뱀: 판 화면에서 이 형식이 맡는 부분(판, 뱀 그리기, 오른쪽 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/snake.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 뱀 그리기: 머리에서 이웃한 칸으로 끌거나 다음 칸을 누르면 뱀이 한 칸 자란다. 바로 뒤 칸으로 되돌아 끌면 한 칸 줄어든다.
//   출발 칸이 정해지지 않은 판은 빈 칸을 눌러 뱀을 시작하고, 뱀이 한 칸뿐일 때 떨어진 칸을 누르면 출발 칸을 옮긴다.
//   몸에 옆으로 닿는 칸, 돌, 이미 몸인 칸, 머리 옆이 아닌 칸은 받지 않고 그 사실을 판 아래에 적는다.
//   몸에 닿는 칸은 받지 않은 칸을 굵은 점선과 X로, 닿는 몸의 칸을 두 겹 고리로 짚는다(다음에 무엇을 누르면 지운다).
// 모든 판이 기록 깨기다. 그린 가장 긴 뱀의 길이를 판 아래에 남긴다.
//   풀이 프로그램이 구한 가장 긴 길이에 닿으면 끝난다(그때만 "이보다 길게는 안 돼요"). 머리가 더 갈 칸이 없으면 틀렸다고 하지 않고
//   길이를 말하고 더 긴 뱀도 될지 묻는다. "여기까지 할래요"로 끝낼 수도 있다.
// 줄 판(3단계)은 더 짧은 같은 줄 판의 가장 긴 뱀을 오른쪽 칸의 표로 보이고, 그리기 전에 짐작을 적는다(맞다 다르다 하지 않는다).
// 왼쪽 칸의 "닿는 칸 보기"를 켜면 몸에 옆으로 닿아 쓸 수 없게 된 빈칸에 빗금을 긋고 그 수를 판 아래에 적는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/snake.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, solveOnce } from '../core/snake-ladder.js';
import { MAX_SIDE, MIN_SIDE, cellOf, checkBoard, copyBoard, firstPath, freeCount, isStuck, nextTo, stepCheck, stripMax, touchedCells, validPath, xyOf } from '../core/snake.js';
import { smallerSnake } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { drawSnakeBoard, drawTable, snakeCard } from '../ui/snake-board.js';

const FORMAT = 'snake';
const MODES = ['free', 'start', 'strip', 'rocks', 'big', 'made'];
/** 처음 화면과 판 고르기에 그리는 빈 판 */
const BLANK = { w: 4, h: 3, rocks: [], start: null, strip: false };
/** 처음 화면의 그림에 그리는 뱀의 길이 */
const SAMPLE_LENGTH = 4;
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { w: 4, h: 4, rocks: [], start: null, strip: false };

const count = (value) => Number.isInteger(value) && value >= 0;

/** 줄 판의 표: 가로 2칸부터 지금 판보다 한 칸 짧은 판까지의 가장 긴 뱀, 그리고 지금 판 */
export function tableRows(board, done) {
  const rows = [];
  for (let cols = 2; cols < board.w; cols++) rows.push({ name: fill(T.table.cols, { n: cols }), value: fill(T.table.cells, { n: stripMax(board.h, cols) }) });
  rows.push({ name: fill(T.table.cols, { n: board.w }), value: done ? fill(T.table.cells, { n: stripMax(board.h, board.w) }) : null });
  return rows;
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createSnake(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄과 짚을 칸 { status, refused, touching }. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판
  let tool = 'rock'; // 직접 만들기에서 칸을 누르면 돌('rock')을 놓는지 출발 칸('start')을 정하는지
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const needGuess = (round) => round.board.strip && !round.guessDone && !round.done;
  const firstLength = (round) => firstPath(round.board).length;

  /** 읽어 주는 이름 */
  const labelsFor = (board) => ({
    board: fill(T.labels.board, { n: board.w, k: board.h }),
    cell: (cell) => fill(T.labels.cell, { no: cell + 1 }),
  });

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const path = round.path;
    const touched = touchedCells(board, path);
    drawSnakeBoard($('snake-board'), {
      w: board.w,
      h: board.h,
      rocks: board.rocks,
      start: board.start,
      path,
      touched: round.toolOn && playing ? touched : [],
      refused: playing ? (flash?.refused ?? null) : null,
      touching: playing ? (flash?.touching ?? []) : [],
      labels: labelsFor(board),
      onCell: playing && !needGuess(round) ? tapCell : undefined,
    });
    $('snake-length').textContent = String(path.length);
    $('snake-best-line').hidden = round.best === null;
    $('snake-best').textContent = round.best === null ? '' : String(round.best);
    // 판 아래의 높이가 늘 같게(판이 줄었다 늘었다 하지 않게) 자리는 두고 글만 감춘다
    $('snake-touched-line').classList.toggle('sn-off', !(round.toolOn && playing));
    $('snake-touched').textContent = String(touched.length);
    $('snake-status').textContent = flash?.status ?? statusOf(round);
    $('undo').disabled = !playing || path.length <= firstLength(round);
    $('reset').disabled = !playing || path.length <= firstLength(round);
    $('snake-stop').hidden = !(playing && round.best !== null && round.best >= 2);
    drawStrip(round);
    // 도구: 닿는 칸에 빗금을 긋는다. 끝난 판에서는 누를 수 없다.
    $('snake-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('snake-tool').setAttribute('aria-pressed', String(round.toolOn && playing));
    $('snake-tool').disabled = round.done;
    frame.showWhy();
  }

  /** 오른쪽 칸의 줄 판 상자: 표와 짐작 */
  function drawStrip(round) {
    const { board } = round;
    $('snake-strip').hidden = !board.strip;
    // 짐작을 적는 동안에는 그리는 법을 감춘다(오른쪽 칸이 넘치지 않게. 그리기는 짐작을 적은 뒤에 한다)
    $('snake-how').hidden = needGuess(round);
    if (!board.strip) return;
    $('snake-table-title').textContent = fill(T.table.rows, { n: board.h });
    const rows = tableRows(board, round.done);
    drawTable($('snake-table-rows'), { rows, current: rows.length - 1 });
    const asking = needGuess(round);
    $('snake-guess-box').hidden = !asking;
    $('snake-guess-ask').textContent = fill(T.guess.ask, { n: board.w });
    $('snake-guess-value').textContent = fill(T.table.cells, { n: round.typed });
    $('snake-guess-fewer').disabled = !asking || round.typed <= 1;
    $('snake-guess-more').disabled = !asking || round.typed >= freeCount(board);
    $('snake-guess-line').hidden = !round.guessDone;
    $('snake-guess-line').textContent = round.guess === null ? T.guess.unknown : fill(T.guess.line, { n: round.guess });
  }

  function statusOf(round) {
    if (round.done && round.answers.at(-1)?.answer?.startsWith('done')) return T.status.done;
    if (needGuess(round)) return T.status.guess;
    const path = round.path;
    if (path.length === 0) return T.status.empty;
    if (path.length === 1) return T.status.start;
    if (isStuck(round.board, path)) return T.status.stuck;
    return fill(T.status.grew, { n: path.length });
  }

  // ---- 뱀 그리기 ----
  /** 칸을 눌렀거나('tap') 끌어서 지났다('drag') */
  function tapCell(cell, kind) {
    const { round } = frame;
    if (!round || round.done || needGuess(round)) return;
    const { board } = round;
    const path = round.path;
    const head = path.at(-1);
    flash = null;
    if (kind === 'drag') {
      // 바로 뒤 칸으로 되돌아 끌면 한 칸 줄어든다(처음 칸은 남긴다)
      if (path.length >= 2 && cell === path.at(-2) && path.length > firstLength(round)) {
        round.path = path.slice(0, -1);
        round.backCount += 1;
        flash = { status: T.status.back };
        frame.note('back', { cell: head });
        draw();
        frame.persist();
        return;
      }
      // 머리 옆이 아닌 칸을 스쳐 지나는 것은 받지 않고 말하지도 않는다
      if (cell === head || head === undefined || !nextTo(board.w, head, cell)) return;
    } else if (cell === head) {
      flash = { status: T.status.head };
      draw();
      return;
    }
    // 출발 칸이 정해지지 않은 판: 뱀이 한 칸뿐이면 떨어진 빈 칸을 눌러 출발 칸을 옮긴다
    if (kind === 'tap' && board.start === null && path.length === 1 && !nextTo(board.w, head, cell) && !board.rocks.includes(cell)) {
      round.path = [cell];
      flash = { status: T.status.moved };
      frame.note('start', { cell });
      draw();
      frame.persist();
      return;
    }
    const check = stepCheck(board, path, cell);
    if (!check.ok) {
      refuse(cell, check);
      return;
    }
    grow(cell);
  }

  /** 받지 않는다. 몸에 닿으면 받지 않은 칸과 닿는 몸의 칸을 짚는다 */
  function refuse(cell, check) {
    const { round } = frame;
    round.refuseCount += 1;
    frame.note('refuse', { cell, reason: check.reason });
    if (check.reason === 'touch') {
      round.touchCount += 1;
      flash = { status: T.status.touch, refused: cell, touching: check.touching };
    } else flash = { status: T.status[check.reason] ?? T.status.far };
    draw();
    frame.keep();
    if (check.reason === 'touch' && !round.touchSaid) {
      round.touchSaid = true;
      frame.say(T.play['touch-first']);
    }
  }

  /** 머리가 한 칸 자란다 */
  function grow(cell) {
    const { round, solution } = frame;
    round.path = [...round.path, cell];
    round.moveCount += 1;
    const k = round.path.length;
    const before = round.best;
    if (before === null || k > before) {
      round.best = k;
      round.bestPath = round.path.slice();
    }
    frame.note('grow', { cell, length: k });
    if (k === solution.max) {
      arrive();
      return;
    }
    if (isStuck(round.board, round.path)) {
      stuck();
      return;
    }
    draw();
    frame.persist();
  }

  /** 가장 긴 뱀에 닿았다: 끝난다 */
  function arrive() {
    const { round } = frame;
    const k = round.path.length;
    round.completions.push(k);
    round.answers.push({ t: frame.stamp(), answer: `done:${k}`, correct: true, guess: null });
    frame.note('answer', { answer: `done:${k}`, correct: true });
    frame.finish('solved');
  }

  /** 머리가 더 갈 칸이 없는데 가장 긴 뱀보다 짧다. 틀렸다고 하지 않고 길이를 말한 뒤 더 긴 뱀도 될지 묻는다(앞서 막혔던 길이와 견준다) */
  function stuck() {
    const { round } = frame;
    const k = round.path.length;
    const before = round.completions.length === 0 ? null : Math.max(...round.completions);
    round.completions.push(k);
    round.stuckCount += 1;
    round.wrongCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `stuck:${k}`, correct: false, guess: 'shorter-than-longest' });
    frame.note('answer', { answer: `stuck:${k}`, correct: false, guess: 'shorter-than-longest' });
    draw();
    frame.persist();
    if (before === null) frame.say(fill(T.play.stuck, { k }));
    else if (k > before) frame.say(fill(T.play['stuck-up'], { k }));
    else if (k === before) frame.say(fill(T.play[round.board.start === null ? 'same' : 'same-start'], { k }));
    else frame.say(fill(T.play['stuck-short'], { k, n: round.best }));
  }

  /** 무르기: 머리 한 칸을 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.path.length <= firstLength(round)) return;
    round.path = round.path.slice(0, -1);
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 뱀에 한 말(막혔다는 말, 길이)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.path.length <= firstLength(round)) return;
    round.path = firstPath(round.board);
    round.resetCount += 1;
    flash = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  /** "여기까지 할래요": 지금까지 그린 가장 긴 뱀으로 판을 끝낸다. 이것도 끝까지 한 판이다 */
  function stop() {
    const { round } = frame;
    if (!round || round.done || round.best === null) return;
    round.stopped = true;
    frame.note('stop-here', { best: round.best });
    frame.finish('solved');
  }

  // ---- 줄 판의 짐작 ----
  function stepGuess(delta) {
    const { round } = frame;
    if (!round || !needGuess(round)) return;
    round.typed = Math.min(freeCount(round.board), Math.max(1, round.typed + delta));
    draw();
  }

  function noteGuess(value) {
    const { round } = frame;
    if (!round || !needGuess(round)) return;
    round.guessDone = true;
    round.guess = value;
    round.guessAt = frame.stamp();
    frame.note('guess', { guess: value });
    flash = null;
    draw();
    frame.persist();
    frame.say(T.play[value === null ? 'skipped' : 'guessed']);
  }

  // ---- 닿는 칸 보기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('touch-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    if (round.stopped) return [fill(T.right.stopped, { k: round.best })];
    const parts = [fill(T.right.best, { k: solution.max })];
    if (round.completions.length > 1) parts.push(fill(T.right['best-after'], { n: round.completions[0] }));
    if (round.board.strip && round.guessDone && round.guess !== null) parts.push(fill(T.right['guess-was'], { n: round.guess }));
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 줄 판의 표 하나를 담은 그림 조각 */
  function tableCard(spec, note) {
    const card = document.createElement('div');
    card.className = 'sn-card sn-table-card';
    const table = document.createElement('table');
    table.className = 'sn-table';
    const caption = document.createElement('caption');
    caption.textContent = fill(T.table.rows, { n: spec.rows });
    const body = document.createElement('tbody');
    const rows = [];
    for (let cols = spec.from; cols <= spec.to; cols++) rows.push({ name: fill(T.table.cols, { n: cols }), value: fill(T.table.cells, { n: stripMax(spec.rows, cols) }) });
    drawTable(body, { rows, current: -1 });
    table.append(caption, body);
    card.append(table);
    if (note) {
      const line = document.createElement('p');
      line.className = 'strip-note';
      line.textContent = note;
      card.append(line);
    }
    return card;
  }

  /** 풀이: 가장 긴 뱀 하나 */
  function solutionPages(round, solution) {
    const { board } = round;
    const card = snakeCard({ w: board.w, h: board.h, rocks: board.rocks, start: board.start, path: solution.path }, fill(T.solution.note, { k: solution.max }), { big: true });
    return [{ say: fill(T.solution.say, { k: solution.max }), nodes: [rowOf([card])] }];
  }

  /** "왜 그럴까?": 3×3에서 여덟 칸이 안 된다 → 모양마다 쓸 수 없게 되는 칸 → 두 줄 네모에는 세 칸 → 세 줄 판의 표 → 이름과 식 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const many = slide.figures.length >= 3;
        return [
          rowOf(
            slide.figures.map((item) => {
              if (item.table) return tableCard(item.table, item.note);
              const view = { w: item.w, h: item.h, rocks: [], path: item.path, touched: item.touched ?? [], refused: item.refused ?? null, touching: item.touching ?? [], blocks: item.blocks ?? [] };
              return snakeCard(view, item.note, many ? {} : { mid: true });
            }),
          ),
        ];
      },
    }));
  }

  // ---- 직접 만들기: 판의 크기를 정하고 칸을 눌러 돌과 출발 칸을 놓는다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return saved && typeof saved === 'object' && checkBoard({ ...saved, strip: false }) === null ? copyBoard({ ...saved, strip: false }) : copyBoard(FIRST_DRAFT);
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
    $('snake-make-w').textContent = fill(T.make.size, { n: w });
    $('snake-make-h').textContent = fill(T.make.size, { n: h });
    $('snake-make-w-fewer').disabled = w <= MIN_SIDE;
    $('snake-make-w-more').disabled = w >= MAX_SIDE;
    $('snake-make-h-fewer').disabled = h <= MIN_SIDE;
    $('snake-make-h-more').disabled = h >= MAX_SIDE;
    $('snake-make-clear').disabled = draft.rocks.length === 0;
    for (const button of $('snake-make-tool').querySelectorAll('[data-tool]')) button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
    drawSnakeBoard($('snake-make-board'), {
      w,
      h,
      rocks: draft.rocks,
      start: draft.start,
      path: [],
      labels: labelsFor(draft),
      onCell: (cell, kind) => {
        if (kind === 'tap') tapDraft(cell);
      },
    });
    $('snake-make-result').textContent = made ? made.line : '';
    $('snake-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('snake-make-play').disabled = madeBoard() === null;
  }

  function changeDraft(next) {
    // 선생님이 따져 준 뒤에 판을 고치면, 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    const said = made !== null;
    draft = next;
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 칸을 눌렀다: 돌을 놓거나 빼고, 출발 칸을 정하거나(같은 칸이면) 뺀다 */
  function tapDraft(cell) {
    const next = copyBoard(draft);
    if (tool === 'rock') {
      if (cell === next.start) {
        frame.talkers.make.say(T.make['on-start']);
        return;
      }
      next.rocks = next.rocks.includes(cell) ? next.rocks.filter((item) => item !== cell) : [...next.rocks, cell].sort((a, b) => a - b);
    } else {
      next.start = next.start === cell ? null : cell;
      next.rocks = next.rocks.filter((item) => item !== cell);
    }
    changeDraft(next);
  }

  /** 판의 크기를 바꾼다. 남는 칸의 돌과 출발 칸은 그대로 두고, 판 밖으로 나간 것은 뺀다 */
  function resize(w, h) {
    if (w < MIN_SIDE || w > MAX_SIDE || h < MIN_SIDE || h > MAX_SIDE) return;
    const keep = (cell) => {
      const [x, y] = xyOf(draft.w, cell);
      return x < w && y < h ? cellOf(w, x, y) : null;
    };
    const rocks = draft.rocks
      .map(keep)
      .filter((cell) => cell !== null)
      .sort((a, b) => a - b);
    const start = draft.start === null ? null : keep(draft.start);
    changeDraft({ w, h, rocks, start, strip: false });
  }

  function pickTool(next) {
    tool = next;
    drawMake();
  }

  /** 아이가 만든 판을 풀이 프로그램으로 풀어서 가장 긴 뱀의 길이와 그런 뱀 하나를 알려 준다 */
  function solveDraft() {
    const board = madeBoard();
    if (!board) {
      made = { line: T.make['keep-not-yet'], node: null };
      drawMake();
      frame.talkers.make.say(T.make['keep-not-yet']);
      return;
    }
    const result = solveOnce(board);
    const line = fill(T.make[board.start === null ? 'answer' : 'answer-start'], { k: result.max });
    made = { line, node: snakeCard({ w: board.w, h: board.h, rocks: board.rocks, start: board.start, path: result.path }, fill(T.make.picture, { k: result.max }), { mid: true }) };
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
      solution: { possible: true, max: result.max, path: result.path },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 빈칸이 두 칸보다 적으면 null */
  function madeBoard() {
    if (!draft || checkBoard(draft) !== null) return null;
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

  // ---- 단추 잇기 ----
  $('snake-stop').addEventListener('click', stop);
  $('snake-tool').addEventListener('click', toggleTool);
  $('snake-guess-fewer').addEventListener('click', () => stepGuess(-1));
  $('snake-guess-more').addEventListener('click', () => stepGuess(1));
  $('snake-guess-go').addEventListener('click', () => {
    const { round } = frame;
    if (round) noteGuess(round.typed);
  });
  $('snake-guess-skip').addEventListener('click', () => noteGuess(null));
  $('snake-make-w-fewer').addEventListener('click', () => resize(draft.w - 1, draft.h));
  $('snake-make-w-more').addEventListener('click', () => resize(draft.w + 1, draft.h));
  $('snake-make-h-fewer').addEventListener('click', () => resize(draft.w, draft.h - 1));
  $('snake-make-h-more').addEventListener('click', () => resize(draft.w, draft.h + 1));
  for (const button of $('snake-make-tool').querySelectorAll('[data-tool]')) button.addEventListener('click', () => pickTool(button.dataset.tool));
  $('snake-make-clear').addEventListener('click', () => changeDraft({ ...copyBoard(draft), rocks: [] }));
  $('snake-make-solve').addEventListener('click', solveDraft);
  $('snake-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    const plain = copyBoard(board);
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: plain, // 판: 크기, 돌, 출발 칸, 줄 판인가
      path: firstPath(plain), // 지금 뱀(꼬리부터 머리까지)
      moveCount: 0, // 뱀이 자란 수(무르고 되돌리기 전의 것까지 모두)
      undoCount: 0,
      resetCount: 0,
      backCount: 0, // 바로 뒤 칸으로 되돌아 끌어 줄인 수
      refuseCount: 0, // 받지 않은 칸을 누른 수
      touchCount: 0, // 그 가운데 몸에 닿는 칸이었던 수
      touchSaid: false, // 몸에 닿는다는 말을 했는가(한 판에 한 번)
      stuckCount: 0, // 가장 긴 뱀보다 짧은데 머리가 더 갈 칸이 없었던 수
      wrongCount: 0, // 사실과 다른 답의 수(가장 긴 뱀보다 짧은 뱀에서 막힌 수)
      toolOn: false, // 지금 "닿는 칸 보기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
      best: null, // 지금까지 그린 가장 긴 뱀의 길이
      bestPath: [], // 그 뱀
      completions: [], // 막히거나 끝날 때마다의 길이
      stopped: false, // "여기까지 할래요"로 끝냈는가
      typed: plain.strip ? stripMax(plain.h, plain.w - 1) : 0, // 짐작 칸의 수(줄 판만)
      guessDone: false, // 짐작을 적었는가(줄 판만)
      guess: null, // 그 짐작(모르겠어요는 null). 맞다 다르다 하지 않는다
      guessAt: null, // 짐작을 적은 때(초)
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && saved.board.strip === false;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode && saved.board.strip === (saved.mode === 'strip');
  };

  return {
    id: FORMAT,
    T,
    padId: 'snake-pad',
    makeId: 'make-snake',
    // 규칙 글이 두 줄이라 판 위에 두면 판이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-snake-sample', blank: 'home-snake-blank', ask: 'home-snake-ask', play: 'home-snake-play', pick: 'home-snake-pick', make: 'home-snake-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!validPath(saved.board, saved.path) || saved.path.length < firstPath(saved.board).length) return false;
      if (![saved.moveCount, saved.undoCount, saved.resetCount, saved.backCount, saved.refuseCount, saved.touchCount, saved.stuckCount, saved.wrongCount, saved.toolCount, saved.typed].every(count)) return false;
      if (!(saved.best === null || count(saved.best)) || !Array.isArray(saved.completions) || !saved.completions.every(count)) return false;
      if (!validPath(saved.board, saved.bestPath ?? null) || !(saved.guess === null || count(saved.guess))) return false;
      return [saved.touchSaid, saved.toolOn, saved.toolShown, saved.stopped, saved.guessDone].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('snake-board').hidden = !on;
      $('snake-count').hidden = !on;
      $('snake-tool').hidden = !on;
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
    ruleLine: (round) => `${T.rules.grow} ${T.asks[round.mode]}`,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.path.length > firstPath(round.board).length || round.moveCount > 0 || round.toolCount > 0 || round.guessDone,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { path: round.path.slice(), length: round.path.length, best: round.best, toolOn: round.toolOn, guessDone: round.guessDone };
    },
    /** 이 판보다 작은 판: 빈칸이 더 적은 같은 종류의 판 */
    smaller: (round, turn) => smallerSnake({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: true, max: solution.max, path: solution.path },
        // 질문 힌트와 "닿는 칸 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 뱀과 가장 긴 뱀
        path: round.path,
        length: round.path.length,
        best: round.best,
        bestPath: round.bestPath,
        completions: round.completions,
        reachedBest: round.best !== null && round.best === solution.max,
        stopped: round.stopped === true,
        guessDone: round.guessDone,
        guess: round.guess,
        guessAt: round.guessAt,
        guessMatched: round.guess === null ? null : round.guess === solution.max,
        moveCount: round.moveCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        backCount: round.backCount,
        refuseCount: round.refuseCount,
        touchCount: round.touchCount,
        stuckCount: round.stuckCount,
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
    /** 처음 화면의 그림: 그 판에 꼬리와 머리가 보이는 짧은 뱀(출발 칸이 정해진 판은 그 칸의 머리 하나) */
    drawSample(root, board) {
      const path = board.start === null ? solveOnce(board).path.slice(0, SAMPLE_LENGTH) : [board.start];
      drawSnakeBoard(root, { w: board.w, h: board.h, rocks: board.rocks, start: board.start, path, small: true });
    },
    drawBlank(root) {
      drawSnakeBoard(root, { ...BLANK, path: [], small: true });
    },
    /** 하던 판과 공책의 그림: 지금 뱀 */
    drawResume(root, saved) {
      const { board } = saved;
      drawSnakeBoard(root, { w: board.w, h: board.h, rocks: board.rocks, start: board.start, path: saved.path ?? [], small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawSnakeBoard(root, { ...BLANK, path: [], small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawSnakeBoard(root, { w: board.w, h: board.h, rocks: board.rocks, start: board.start, path: [], small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
    /** 가장 좋은 기록(공책에 저절로 남는다). 한 칸도 그리지 않았으면 null. 길수록 좋은 기록이다 */
    bestOf: (round) => (round.best === null ? null : { value: round.best, name: fill(T.notebook.best, { k: round.best }) }),
  };
}
