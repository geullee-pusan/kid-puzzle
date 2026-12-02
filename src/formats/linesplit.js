// 직선으로 가르기: 판 화면에서 이 형식이 맡는 부분(점이 놓인 판, 직선 긋기와 지우기, 판 아래의 글, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/linesplit.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 직선 긋기: 테두리의 표시 하나를 누르면 고르고(굵은 고리), 다른 변의 표시를 누르면 두 표시를 잇는 직선이 그어진다. 한 표시에서 다른 표시로 끌어도 된다.
//   같은 표시를 다시 누르면 고른 것을 푼다. 그은 직선을 누르면 지워진다.
//   점에 닿는 직선, 같은 변의 두 표시, 벌써 그은 직선은 긋지 않고 그 사실만 말한다(받지 않은 직선은 가는 점선으로 보인다). 틀린 답으로 세지 않는다.
// 조각마다 점이 하나를 넘지 않으면 모든 점을 가른 것이다(점이 없는 조각은 있어도 된다). 점이 둘 이상 든 조각에는 빗금과 든 점의 수를 적는다.
// 모든 판이 기록 깨기다. 직선을 긋거나 지우거나 무른 뒤, 모든 점이 갈라져 있고 그 앞에는 갈라져 있지 않았거나 직선이 줄었으면 "모든 점을 갈랐다"고 본다.
//   그때의 직선 수 가운데 가장 적은 것을 판 아래에 남긴다. 풀이 프로그램이 구한 가장 적은 수에 닿으면 끝난다(그때만 "이보다 적은 직선으로는 안 돼요").
//   그보다 많으면 틀렸다고 하지 않고 한 일을 말하고 더 해 볼지 묻는다. "여기까지 할래요"로 끝낼 수도 있다.
// 왼쪽 칸의 "한 조각에 든 점 잇기"를 켜면 같은 조각에 함께 든 점을 가는 점선으로 잇는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/linesplit.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard as makeBoardOf, nextSeed, rungOf, solveOnce } from '../core/linesplit-ladder.js';
import { CELLS, MAKE_LIMIT, MARKS, MAX_DOTS, MAX_LINES, PER_SIDE, checkBoard, copyBoard, crowdedGroups, isSplit, lineOf, lineProblem, linesOk, lowerBound, piecesOf, sideOf, solveBoard, threadsOf } from '../core/linesplit.js';
import { smallerLinesplit } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { boardCard, drawBoard } from '../ui/linesplit-board.js';

const FORMAT = 'linesplit';
const MODES = ['small', 'line', 'scatter', 'long', 'many', 'made'];
/** 처음 화면과 만들기 목록에 그리는 빈 판(점 셋) */
const BLANK = { dots: [[1, 1], [6, 2], [3, 6]] };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { dots: [[1, 1], [6, 2], [3, 6], [5, 5]] };

const count = (value) => Number.isInteger(value) && value >= 0;

/** 긋고 지운 차례를 처음 판에서 다시 해 본다. 규칙에 맞지 않으면 null */
function replay(board, history) {
  if (!Array.isArray(history)) return null;
  let lines = [];
  for (const step of history) {
    if (!step || !Array.isArray(step.line) || typeof step.add !== 'boolean' || !Number.isInteger(step.at)) return null;
    if (step.add) {
      if (step.at !== lines.length || lineProblem(board, lines, step.line) !== null) return null;
      lines = [...lines, [...step.line]];
    } else {
      if (step.at < 0 || step.at >= lines.length || lines[step.at].join(',') !== step.line.join(',')) return null;
      lines = lines.filter((_, index) => index !== step.at);
    }
  }
  return lines;
}

/** 점이 가장 많이 든 조각의 점 수(점이 둘 이상 든 조각이 없으면 0) */
const crowdOf = (board, lines) => Math.max(0, ...crowdedGroups(board, lines).map((group) => group.length));

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createLinesplit(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let refused = null; // 방금 받지 않은 직선(가는 점선). 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  /** 읽어 주는 이름 */
  function labelsFor(board, lines, pick) {
    const markName = (mark) => ({ face: T.labels.sides[sideOf(mark)], no: (mark % PER_SIDE) + 1 });
    return {
      board: fill(T.labels.board, { n: board.dots.length }),
      mark: (mark) => fill(T.labels[pick === mark ? 'picked' : 'mark'], markName(mark)),
      line: (index) => fill(T.labels.line, { no: index + 1 }),
    };
  }

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const toolOn = round.toolOn && playing;
    drawBoard($('linesplit-board'), {
      dots: board.dots,
      lines: round.lines,
      threads: toolOn ? threadsOf(board, round.lines) : [],
      refused: playing ? refused : null,
      pick: playing ? round.pick : null,
      labels: labelsFor(board, round.lines, round.pick),
      onPair: playing ? tryLine : undefined,
      onTap: playing ? tapMark : undefined,
      onLine: playing ? removeLine : undefined,
    });
    $('linesplit-lines').textContent = String(round.lines.length);
    $('linesplit-pieces').textContent = String(piecesOf(round.lines));
    $('linesplit-best-line').hidden = round.best === null;
    $('linesplit-best-line').textContent = round.best === null ? '' : fill(T.counts.best, { k: round.best });
    $('linesplit-status').textContent = flash ?? statusOf(round);
    $('linesplit-tool-note').hidden = !toolOn;
    $('undo').disabled = !playing || round.history.length === 0;
    $('reset').disabled = !playing || round.lines.length === 0;
    $('linesplit-stop').hidden = !(playing && round.best !== null);
    // 도구: 한 조각에 함께 든 점을 잇는다. 끝난 판에서는 누를 수 없다.
    $('linesplit-tool').textContent = T.tool[toolOn ? 'on' : 'off'];
    $('linesplit-tool').setAttribute('aria-pressed', String(toolOn));
    $('linesplit-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round) {
    const { board, lines } = round;
    if (round.done && round.answers.at(-1)?.answer?.startsWith('done')) return T.status.done;
    if (round.pick !== null) return T.status.picked;
    if (lines.length === 0) return T.status.empty;
    const crowd = crowdOf(board, lines);
    if (crowd === 2) return T.status.two;
    if (crowd > 2) return fill(T.status.many, { n: crowd });
    return T.status.clear;
  }

  // ---- 직선 긋기와 지우기 ----
  /** 표시 하나를 눌렀다: 고른 표시가 없으면 고르고, 있으면 두 표시를 잇는다. 같은 표시를 다시 누르면 고른 것을 푼다 */
  function tapMark(mark) {
    const { round } = frame;
    if (!round || round.done) return;
    flash = null;
    refused = null;
    if (round.pick === null || round.pick === mark) {
      round.pick = round.pick === mark ? null : mark;
      frame.note('pick', { mark: round.pick });
      draw();
      frame.keep();
      return;
    }
    const from = round.pick;
    round.pick = null;
    tryLine([from, mark]);
  }

  /** 두 표시를 이어 긋는다. 그을 수 없으면 그 사실만 말한다 */
  function tryLine([a, b]) {
    const { round } = frame;
    if (!round || round.done) return;
    round.pick = null;
    flash = null;
    refused = null;
    const why = lineProblem(round.board, round.lines, [a, b]);
    if (why === 'point') {
      draw();
      return;
    }
    if (why !== null) {
      round.refuseCount += 1;
      frame.note('refuse', { line: [a, b], why });
      flash = T.status[why];
      // 받지 않은 직선을 가는 점선으로 보인다(같은 변의 두 표시와 벌써 그은 직선은 그리지 않는다)
      refused = why === 'dot' || why === 'full' ? lineOf(a, b) : null;
      draw();
      frame.keep();
      if (why === 'dot' || why === 'side') frame.say(T.play[why]);
      if (why === 'full') frame.say(fill(T.play.full, { k: MAX_LINES }));
      return;
    }
    const line = lineOf(a, b);
    const before = { split: isSplit(round.board, round.lines), lines: round.lines.length };
    round.history.push({ add: true, at: round.lines.length, line: [...line] });
    round.lines = [...round.lines, line];
    round.drawCount += 1;
    frame.note('draw', { line });
    after(before);
  }

  /** 그은 직선을 눌렀다: 지운다 */
  function removeLine(at) {
    const { round } = frame;
    if (!round || round.done || at < 0 || at >= round.lines.length) return;
    const line = round.lines[at];
    const before = { split: isSplit(round.board, round.lines), lines: round.lines.length };
    round.history.push({ add: false, at, line: [...line] });
    round.lines = round.lines.filter((_, index) => index !== at);
    round.pick = null;
    round.removeCount += 1;
    refused = null;
    frame.note('remove', { line });
    after(before);
  }

  /** 긋거나 지우거나 무른 뒤: 모든 점이 갈라졌는데 그 앞에는 갈라져 있지 않았거나 직선이 줄었으면 다 가른 것으로 본다 */
  function after(before) {
    const { round } = frame;
    if (isSplit(round.board, round.lines) && (!before.split || round.lines.length < before.lines)) {
      flash = null;
      clear(round.lines.length);
      return true;
    }
    draw();
    frame.persist();
    return false;
  }

  /** 모든 점을 갈랐다: 가장 적은 수면 끝나고, 아니면 한 일을 말하고 더 해 볼지 묻는다(앞서 갈랐을 때와 견준다) */
  function clear(k) {
    const { round, solution } = frame;
    const before = round.completions.length === 0 ? null : round.best;
    round.completions.push(k);
    if (round.best === null || k < round.best) {
      round.best = k;
      round.bestLines = round.lines.map((line) => [...line]);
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
    if (before === null) line = fill(T.play.clear, { k });
    else if (k === before) line = fill(T.play.same, { k });
    else if (k < before) line = fill(T.play.fewer, { k });
    else line = fill(T.play.more, { k, n: round.best });
    frame.say(line);
  }

  /** 무르기: 마지막으로 긋거나 지운 것을 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.history.length === 0) return;
    const before = { split: isSplit(round.board, round.lines), lines: round.lines.length };
    const last = round.history.pop();
    if (last.add) round.lines = round.lines.slice(0, -1);
    else round.lines = [...round.lines.slice(0, last.at), [...last.line], ...round.lines.slice(last.at)];
    round.pick = null;
    round.undoCount += 1;
    flash = null;
    refused = null;
    frame.note('undo');
    // 무른 뒤에 직선이 줄어 모든 점이 갈라져 있으면 다 가른 것으로 본다(그때는 그 말을 한다)
    if (after(before)) return;
    // 앞의 모습에 한 말(다 갈랐다는 말, 직선의 수)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.lines.length === 0) return;
    round.lines = [];
    round.history = [];
    round.pick = null;
    round.resetCount += 1;
    flash = null;
    refused = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  /** "여기까지 할래요": 지금까지 가장 적은 수로 판을 끝낸다. 이것도 끝까지 한 판이다 */
  function stop() {
    const { round } = frame;
    if (!round || round.done || round.best === null) return;
    round.stopped = true;
    frame.note('stop-here', { best: round.best });
    frame.finish('solved');
  }

  // ---- 한 조각에 든 점 잇기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('thread-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    if (round.stopped) return [fill(T.right.stopped, { k: round.best })];
    const parts = [fill(T.right.best, { k: solution.best })];
    if (round.completions.length > 1) parts.push(fill(T.right.after, { n: round.completions[0] }));
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 풀이: 가장 적은 직선으로 가른 한 가지 */
  function solutionPages(round, solution) {
    const card = boardCard({ dots: round.board.dots, lines: solution.lines }, fill(T.solution.note, { k: solution.best }), { big: true });
    return [{ say: fill(T.solution.say, { k: solution.best }), nodes: [rowOf([card])] }];
  }

  /** "왜 그럴까?": 점 5개에 직선 2개 → 새 직선이 늘리는 조각 → 한 줄 → 동그라미 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const size = slide.figures.length === 1 ? { big: true } : slide.figures.length >= 3 ? {} : { mid: true };
        return [rowOf(slide.figures.map((item) => boardCard({ dots: item.dots, lines: item.lines }, item.note, size)))];
      },
    }));
  }

  // ---- 직접 만들기: 칸을 눌러 점을 놓는다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return saved && typeof saved === 'object' && checkBoard(saved) === null ? copyBoard(saved) : copyBoard(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const has = (cell) => draft.dots.some(([c, r]) => c === cell % CELLS && r === Math.floor(cell / CELLS));
    drawBoard($('linesplit-make-board'), {
      dots: draft.dots,
      lines: made?.lines ?? [],
      grid: true,
      labels: { board: fill(T.labels.board, { n: draft.dots.length }), cell: (cell) => fill(T.labels[has(cell) ? 'dot' : 'cell'], { no: cell + 1 }) },
      onCell: toggleDot,
    });
    $('linesplit-make-count').textContent = fill(T.make.count, { n: draft.dots.length });
    $('linesplit-make-clear').disabled = draft.dots.length === 0;
    $('linesplit-make-solve').disabled = checkBoard(draft) !== null;
    $('linesplit-make-result').textContent = made ? made.line : '';
    $('linesplit-make-play').disabled = checkBoard(draft) !== null;
  }

  /** 칸을 눌렀다: 점이 없으면 놓고, 있으면 뺀다 */
  function toggleDot(cell) {
    const c = cell % CELLS;
    const r = Math.floor(cell / CELLS);
    const at = draft.dots.findIndex(([x, y]) => x === c && y === r);
    if (at < 0 && draft.dots.length >= MAX_DOTS) {
      frame.talkers.make.say(fill(T.make.full, { k: MAX_DOTS }));
      return;
    }
    changeDraft({ dots: at < 0 ? [...draft.dots, [c, r]] : draft.dots.filter((_, index) => index !== at) });
  }

  function changeDraft(next) {
    // 선생님이 따져 준 뒤에 판을 고치면, 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    const said = made !== null;
    draft = { dots: next.dots.map((dot) => [...dot]) };
    made = null;
    // 점이 모자란 판도 만들던 판으로 남겨 둔다(다시 열면 처음 판으로 돌아간다)
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 점 모두 지우기 */
  function clearDraft() {
    if (draft.dots.length === 0) return;
    changeDraft({ dots: [] });
  }

  /** 아이가 놓은 점을 풀이 프로그램으로 풀어서 가장 적은 직선의 수와 그렇게 가른 한 가지를 판에 그려 보인다 */
  function solveDraft() {
    if (checkBoard(draft) !== null) {
      frame.talkers.make.say(T.make['keep-not-yet']);
      return;
    }
    const board = copyBoard(draft);
    const result = solveBoard(board, { limit: MAKE_LIMIT });
    if (!result.done) {
      made = { line: T.make['too-long'], lines: [] };
      drawMake();
      frame.talkers.make.say(T.make['too-long']);
      return;
    }
    // 아래 끝(조각 수, 한 줄, 동그라미)과 같으면 어디에 그어도 이보다 적게는 안 된다고 말할 수 있다
    const sure = result.best === lowerBound(board).best;
    const line = fill(T.make[sure ? 'answer-sure' : 'answer'], { k: result.best });
    made = { line, lines: result.lines };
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
      solution: { possible: true, best: result.best, lines: result.lines, sure },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 정한 판(공책에 남기거나 풀어 볼 판). 점이 모자라면 null */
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
  $('linesplit-stop').addEventListener('click', stop);
  $('linesplit-tool').addEventListener('click', toggleTool);
  $('linesplit-make-clear').addEventListener('click', clearDraft);
  $('linesplit-make-solve').addEventListener('click', solveDraft);
  $('linesplit-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 점들
      lines: [], // 그은 직선들 [표시, 표시](그은 차례)
      pick: null, // 고른 표시(없으면 null)
      history: [], // 긋고 지운 차례 { add, at, line }. 처음으로 돌아가면 비운다(무르기가 쓴다)
      drawCount: 0, // 그은 수(무르기 전의 것까지 모두)
      removeCount: 0, // 지운 수
      refuseCount: 0, // 그을 수 없는 직선을 고른 수(점에 닿음, 같은 변, 벌써 그음, 더 그을 수 없음)
      undoCount: 0,
      resetCount: 0,
      wrongCount: 0, // 모든 점을 갈랐는데 가장 적은 수에 닿지 않았던 수
      toolOn: false, // 지금 "한 조각에 든 점 잇기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
      best: null, // 모든 점을 갈랐을 때의 가장 적은 직선 수
      bestLines: [], // 그렇게 가른 직선들
      completions: [], // 모든 점을 가를 때마다의 직선 수
      stopped: false, // "여기까지 할래요"로 끝냈는가
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  };

  /** 판의 그림만(처음 화면, 판 고르기, 공책): 점만 그린다(답을 보이지 않는다) */
  function drawSample(root, board) {
    drawBoard(root, { dots: board.dots, small: true });
  }

  return {
    id: FORMAT,
    T,
    padId: 'linesplit-pad',
    makeId: 'make-linesplit',
    // 규칙 글이 두 줄이라 판 위에 두면 판이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-linesplit-sample', blank: 'home-linesplit-blank', ask: 'home-linesplit-ask', play: 'home-linesplit-play', pick: 'home-linesplit-pick', make: 'home-linesplit-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!linesOk(saved.board, saved.lines) || !linesOk(saved.board, saved.bestLines)) return false;
      const again = replay(saved.board, saved.history);
      if (!again || JSON.stringify(again) !== JSON.stringify(saved.lines)) return false;
      if (!(saved.pick === null || (Number.isInteger(saved.pick) && saved.pick >= 0 && saved.pick < MARKS))) return false;
      if (![saved.drawCount, saved.removeCount, saved.refuseCount, saved.undoCount, saved.resetCount, saved.wrongCount, saved.toolCount].every(count)) return false;
      if (!(saved.best === null || count(saved.best)) || !Array.isArray(saved.completions) || !saved.completions.every(count)) return false;
      return [saved.toolOn, saved.toolShown, saved.stopped].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('linesplit-board').hidden = !on;
      $('linesplit-count').hidden = !on;
      $('linesplit-tool').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      flash = null;
      refused = null;
    },
    draw,
    ended() {
      flash = null;
      refused = null;
    },
    ruleLine: (round) => `${T.rule} ${T.asks[round.mode]}`,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.lines.length > 0 || round.drawCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { lines: round.lines.map((line) => [...line]), pieces: piecesOf(round.lines), crowd: crowdOf(round.board, round.lines), best: round.best, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 점 하나를 뺀 판 */
    smaller: (round, turn) => smallerLinesplit({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, best: solution.best, lines: solution.lines },
        // 질문 힌트와 "한 조각에 든 점 잇기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때 그은 직선과 조각, 모든 점을 갈랐을 때의 가장 적은 수
        lines: round.lines,
        pieces: piecesOf(round.lines),
        best: round.best,
        bestLines: round.bestLines,
        completions: round.completions,
        reachedBest: round.best !== null && round.best === solution.best,
        stopped: round.stopped === true,
        drawCount: round.drawCount,
        removeCount: round.removeCount,
        refuseCount: round.refuseCount,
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
    /** 글자판: 표시와 직선은 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다) */
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    /** 처음 화면의 그림: 그 판의 점들(답을 보이지 않는다) */
    drawSample,
    drawBlank(root) {
      drawBoard(root, { ...BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 그은 직선 */
    drawResume(root, saved) {
      const { board } = saved;
      const lines = linesOk(board, saved.lines) ? saved.lines : [];
      drawBoard(root, { dots: board.dots, lines, small: true });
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
    /** 가장 좋은 기록(공책에 저절로 남는다). 모든 점을 가른 적이 없으면 null. 직선은 적을수록 좋은 기록이다 */
    bestOf: (round) => (round.best === null ? null : { value: -round.best, name: fill(T.notebook.best, { k: round.best }) }),
  };
}
