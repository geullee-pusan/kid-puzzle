// 점 지워 네모 없애기: 판 화면에서 이 형식이 맡는 부분(점 판, 점 지우기와 돌려놓기, 오른쪽 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/nosquare.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 점 지우기: 점을 누르면 지우고(속이 빈 점선 고리가 된다), 지운 점을 누르면 돌려놓는다. 처음부터 빠진 자리(작은 ×)는 누를 수 없다.
//   남은 점 넷이 정사각형의 꼭짓점이 되면 그 정사각형이 남은 것이다. 1~3단계는 반듯한 정사각형만, 비스듬한 판은 비스듬한 정사각형도 센다.
//   남은 정사각형 하나를 굵은 주황 테두리로 보이고, "다른 정사각형 보기"로 다음 것을 보인다. 판 아래에 지운 점과 남은 정사각형의 수를 적는다.
// 모든 판이 기록 깨기다. 정사각형을 모두 없앴을 때 지운 점의 수 가운데 가장 적은 것을 판 아래에 남긴다.
//   풀이 프로그램이 모든 경우를 따져 구한 가장 적은 수에 닿으면 끝난다(그때만 "이보다 더 적게 지우는 것은 안 돼요").
//   그보다 많으면 틀렸다고 하지 않고 지운 수를 말하고 더 적게 지워도 될지 묻는다. "여기까지 할래요"로 끝낼 수도 있다.
// 왼쪽 칸의 "점마다 정사각형 수 보기"를 켜면 남은 점마다 그 점을 꼭짓점으로 쓰는 남은 정사각형의 수를 적는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/nosquare.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard as makeBoardOf, nextSeed, rungOf, solveOnce } from '../core/nosquare-ladder.js';
import { MAKE_LIMIT, MAX_SIDE, MIN_SIDE, boardSquares, busyOf, checkBoard, copyBoard, fewestRemoval, leftSquares, validRemoved } from '../core/nosquare.js';
import { smallerNosquare } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { boardCard, drawBoard } from '../ui/nosquare-board.js';

const FORMAT = 'nosquare';
const MODES = ['small', 'four', 'holes', 'tilt', 'big', 'made'];
/** 처음 화면과 만들기 목록에 그리는 빈 판 */
const BLANK = { n: 4, tilt: false, holes: [] };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { n: 4, tilt: false, holes: [] };

const count = (value) => Number.isInteger(value) && value >= 0;
const sorted = (list) => [...list].sort((a, b) => a - b);
const keyOf = (corners) => corners.join(',');

/** 지우고 돌려놓은 차례를 처음 판에서 다시 해 본다. 규칙에 맞지 않으면 null */
function replay(board, history) {
  if (!Array.isArray(history)) return null;
  const gone = new Set(board.holes);
  let removed = [];
  for (const step of history) {
    if (!step || !Number.isInteger(step.point) || step.point < 0 || step.point >= board.n * board.n || gone.has(step.point) || typeof step.removed !== 'boolean') return null;
    const has = removed.includes(step.point);
    if (step.removed === has) return null;
    removed = step.removed ? sorted([...removed, step.point]) : removed.filter((point) => point !== step.point);
  }
  return removed;
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createNosquare(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄 { status }. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  /** 읽어 주는 이름 */
  const labelsFor = (board) => ({
    board: fill(T.labels.board, { n: board.n }),
    point: (point, gone) => fill(T.labels[gone ? 'gone' : 'point'], { no: point + 1 }),
  });

  /** 보이는 정사각형: 적어 둔 것이 아직 남아 있으면 그것, 아니면 그 뒤로 처음 남은 것(차례는 판의 정사각형 차례) */
  function shownOf(round) {
    const left = leftSquares(round.board, round.removed);
    if (left.length === 0) return null;
    const keys = left.map((square) => keyOf(square.corners));
    if (round.show !== null && keys.includes(round.show)) return left[keys.indexOf(round.show)].corners;
    const all = boardSquares(round.board).map((square) => keyOf(square.corners));
    const from = round.show === null ? -1 : all.indexOf(round.show);
    for (let step = 1; step <= all.length; step++) {
      const key = all[(from + step) % all.length];
      if (keys.includes(key)) return left[keys.indexOf(key)].corners;
    }
    return left[0].corners;
  }

  // ---- 점 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const left = leftSquares(board, round.removed);
    const show = shownOf(round);
    round.show = show ? keyOf(show) : round.show;
    const toolOn = round.toolOn && playing;
    drawBoard($('nosquare-board'), {
      n: board.n,
      holes: board.holes,
      removed: round.removed,
      show: playing ? show : null,
      numbers: toolOn ? busyOf(board, round.removed) : null,
      labels: labelsFor(board),
      onTap: playing ? tap : undefined,
    });
    $('nosquare-removed').textContent = String(round.removed.length);
    $('nosquare-left').textContent = String(left.length);
    $('nosquare-best-line').hidden = round.best === null;
    $('nosquare-best').textContent = round.best === null ? '' : String(round.best);
    $('nosquare-status').textContent = flash?.status ?? statusOf(round, left.length);
    $('nosquare-kind').textContent = T.kinds[board.tilt ? 'tilt' : 'plain'];
    $('undo').disabled = !playing || round.history.length === 0;
    $('reset').disabled = !playing || round.removed.length === 0;
    $('nosquare-next').disabled = !playing || left.length <= 1;
    $('nosquare-stop').hidden = !(playing && round.best !== null);
    $('nosquare-tool-note').hidden = !toolOn;
    // 도구: 점마다 그 점을 쓰는 남은 정사각형의 수를 적는다. 끝난 판에서는 누를 수 없다.
    $('nosquare-tool').textContent = T.tool[toolOn ? 'on' : 'off'];
    $('nosquare-tool').setAttribute('aria-pressed', String(toolOn));
    $('nosquare-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, left) {
    if (round.done && round.answers.at(-1)?.answer?.startsWith('done')) return T.status.done;
    if (left === 0) return T.status.clear;
    if (round.removed.length === 0) return T.status.empty;
    return T.status.left;
  }

  // ---- 점 지우기와 돌려놓기 ----
  /** 점을 눌렀다: 남은 점이면 지우고, 지운 점이면 돌려놓는다 */
  function tap(point) {
    const { round } = frame;
    if (!round || round.done || round.board.holes.includes(point)) return;
    flash = null;
    const before = leftSquares(round.board, round.removed).length;
    const restore = round.removed.includes(point);
    round.removed = restore ? round.removed.filter((item) => item !== point) : sorted([...round.removed, point]);
    round.history.push({ point, removed: !restore });
    if (restore) round.restoreCount += 1;
    else round.removeCount += 1;
    frame.note(restore ? 'restore' : 'remove', { point });
    const after = leftSquares(round.board, round.removed).length;
    // 정사각형이 모두 없어졌다(지워서 없앴거나, 없는 채로 점 하나를 돌려놓았다)
    if (after === 0 && (before > 0 || restore)) {
      clear(round.removed.length);
      return;
    }
    if (after === 0 && !restore) flash = { status: T.status['none-left'] };
    else flash = { status: T.status[restore ? 'restored' : 'removed'] };
    draw();
    frame.persist();
  }

  /** 정사각형을 모두 없앴다: 가장 적은 수면 끝나고, 아니면 지운 수를 말하고 더 적게 지워도 될지 묻는다(앞서 없앴을 때와 견준다) */
  function clear(k) {
    const { round, solution } = frame;
    const before = round.completions.length === 0 ? null : Math.min(...round.completions);
    round.completions.push(k);
    if (round.best === null || k < round.best) {
      round.best = k;
      round.bestRemoved = round.removed.slice();
    }
    if (k === solution.fewest) {
      round.answers.push({ t: frame.stamp(), answer: `done:${k}`, correct: true, guess: null });
      frame.note('answer', { answer: `done:${k}`, correct: true });
      frame.finish('solved');
      return;
    }
    round.wrongCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `clear:${k}`, correct: false, guess: 'more-than-fewest' });
    frame.note('answer', { answer: `clear:${k}`, correct: false, guess: 'more-than-fewest' });
    draw();
    frame.persist();
    let line;
    if (before === null) line = fill(T.play.clear, { k });
    else if (k < before) line = fill(T.play['clear-fewer'], { k });
    else if (k === before) line = fill(T.play['clear-same'], { k });
    else line = fill(T.play['clear-more'], { k, n: round.best });
    frame.say(line);
  }

  /** 무르기: 마지막으로 지우거나 돌려놓은 것을 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.history.length === 0) return;
    const last = round.history.pop();
    round.removed = last.removed ? round.removed.filter((point) => point !== last.point) : sorted([...round.removed, last.point]);
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(지운 수, 모두 없앴다는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.removed.length === 0) return;
    round.removed = [];
    round.history = [];
    round.resetCount += 1;
    flash = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  /** "다른 정사각형 보기": 남은 정사각형 가운데 다음 것을 굵은 테두리로 보인다 */
  function next() {
    const { round } = frame;
    if (!round || round.done) return;
    const left = leftSquares(round.board, round.removed);
    if (left.length <= 1) return;
    const all = boardSquares(round.board).map((square) => keyOf(square.corners));
    const keys = new Set(left.map((square) => keyOf(square.corners)));
    const from = all.indexOf(round.show);
    for (let step = 1; step <= all.length; step++) {
      const key = all[(from + step) % all.length];
      if (keys.has(key)) {
        round.show = key;
        break;
      }
    }
    round.nextCount += 1;
    flash = null;
    frame.note('next-square', { show: round.show });
    draw();
    frame.keep();
  }

  /** "여기까지 할래요": 지금까지 가장 적게 지운 수로 판을 끝낸다. 이것도 끝까지 한 판이다 */
  function stop() {
    const { round } = frame;
    if (!round || round.done || round.best === null) return;
    round.stopped = true;
    frame.note('stop-here', { best: round.best });
    frame.finish('solved');
  }

  // ---- 점마다 정사각형 수 보기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('busy-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    if (round.stopped) return [fill(T.right.stopped, { k: round.best })];
    const parts = [fill(T.right.best, { k: solution.fewest })];
    if (round.completions.length > 1) parts.push(fill(T.right['best-after'], { n: round.completions[0] }));
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 그림 하나의 판: 지운 점, 짚은 정사각형, 보이는 정사각형, (적을 때) 점마다 정사각형 수 */
  function figureView(item) {
    const board = { n: item.n, tilt: item.tilt === true, holes: item.holes ?? [] };
    const removed = item.removed ?? [];
    return {
      n: board.n,
      holes: board.holes,
      removed,
      show: item.show ?? null,
      marks: item.marks ?? [],
      numbers: item.numbers ? busyOf(board, removed) : null,
    };
  }

  /** 풀이: 가장 적게 지운 한 가지 */
  function solutionPages(round, solution) {
    const { board } = round;
    const card = boardCard({ n: board.n, holes: board.holes, removed: solution.removed }, fill(T.solution.note, { k: solution.fewest }), { big: true });
    return [{ say: fill(T.solution.say, { k: solution.fewest }), nodes: [rowOf([card])] }];
  }

  /** "왜 그럴까?": 가운데 점 하나가 넷에 → 꼭짓점을 나누지 않는 넷 → 3×3 판의 하나씩 지우기 → 5×5 판에서는 모자람 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const many = slide.figures.length >= 3;
        return [rowOf(slide.figures.map((item) => boardCard(figureView(item), item.note, many ? {} : { mid: true })))];
      },
    }));
  }

  // ---- 직접 만들기: 판의 크기, 셀 정사각형, 처음부터 빠진 자리를 정한다 ----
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
    const { n, tilt, holes } = draft;
    $('nosquare-make-n').textContent = fill(T.make.size, { n });
    $('nosquare-make-fewer').disabled = n <= MIN_SIDE;
    $('nosquare-make-more').disabled = n >= MAX_SIDE;
    for (const button of $('nosquare-make-kind').querySelectorAll('[data-kind]')) button.setAttribute('aria-pressed', String((button.dataset.kind === 'tilt') === tilt));
    drawBoard($('nosquare-make-board'), { n, holes, labels: labelsFor(draft), onTap: toggleHole });
    $('nosquare-make-result').textContent = made ? made.line : '';
    $('nosquare-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('nosquare-make-play').disabled = madeBoard() === null;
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

  /** 판의 크기를 바꾼다. 빠진 자리는 같은 가로세로 자리에 둔다(판 밖으로 나가는 것은 뺀다) */
  function resize(n) {
    if (n < MIN_SIDE || n > MAX_SIDE) return;
    const holes = draft.holes
      .map((point) => [point % draft.n, Math.floor(point / draft.n)])
      .filter(([x, y]) => x < n && y < n)
      .map(([x, y]) => y * n + x)
      .sort((a, b) => a - b);
    changeDraft({ n, tilt: draft.tilt, holes });
  }

  /** 만드는 판의 점을 눌렀다: 빠진 자리로 하거나 점을 다시 둔다 */
  function toggleHole(point) {
    const holes = draft.holes.includes(point) ? draft.holes.filter((item) => item !== point) : sorted([...draft.holes, point]);
    changeDraft({ n: draft.n, tilt: draft.tilt, holes });
  }

  /** 아이가 정한 판을 풀이 프로그램으로 풀어서 가장 적게 지우는 수와 그렇게 지운 한 가지를 알려 준다 */
  function solveDraft() {
    const board = madeBoard();
    if (!board) {
      made = { line: T.make['keep-not-yet'], node: null };
      drawMake();
      frame.talkers.make.say(T.make['keep-not-yet']);
      return;
    }
    const result = fewestRemoval(board, { limit: MAKE_LIMIT });
    if (!result.done) {
      made = { line: T.make['too-long'], node: null };
      drawMake();
      frame.talkers.make.say(T.make['too-long']);
      return;
    }
    const line = fill(T.make.answer, { k: result.fewest });
    made = { line, node: boardCard({ n: board.n, holes: board.holes, removed: result.removed }, fill(T.make.picture, { k: result.fewest }), { mid: true }) };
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
      solution: { possible: true, fewest: result.fewest, removed: result.removed },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 정한 판(공책에 남기거나 풀어 볼 판). 규격에 맞지 않거나 정사각형이 없으면 null */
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
  $('nosquare-stop').addEventListener('click', stop);
  $('nosquare-next').addEventListener('click', next);
  $('nosquare-tool').addEventListener('click', toggleTool);
  $('nosquare-make-fewer').addEventListener('click', () => resize(draft.n - 1));
  $('nosquare-make-more').addEventListener('click', () => resize(draft.n + 1));
  $('nosquare-make-kind').addEventListener('click', (event) => {
    const button = event.target.closest('[data-kind]');
    if (button) changeDraft({ n: draft.n, tilt: button.dataset.kind === 'tilt', holes: draft.holes });
  });
  $('nosquare-make-solve').addEventListener('click', solveDraft);
  $('nosquare-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 점 판: 크기, 비스듬한 정사각형도 세는지, 처음부터 빠진 자리
      removed: [], // 지금 지운 점들(작은 것부터)
      history: [], // 지우고 돌려놓은 차례 { point, removed }. 처음으로 돌아가면 비운다(무르기가 쓴다)
      removeCount: 0, // 지운 수(무르기 전의 것까지 모두)
      restoreCount: 0, // 돌려놓은 수
      undoCount: 0,
      resetCount: 0,
      wrongCount: 0, // 사실과 다른 답의 수(정사각형을 모두 없앴는데 가장 적은 수보다 많이 지웠던 수)
      show: null, // 굵은 테두리로 보이는 정사각형(꼭짓점 번호를 이은 글)
      nextCount: 0, // "다른 정사각형 보기"를 누른 수
      toolOn: false, // 지금 "점마다 정사각형 수 보기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
      best: null, // 정사각형을 모두 없앴을 때 지운 가장 적은 점의 수
      bestRemoved: [], // 그렇게 지운 점들
      completions: [], // 모두 없앨 때마다 지운 점의 수
      stopped: false, // "여기까지 할래요"로 끝냈는가
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  };

  /** 판의 그림만(처음 화면, 판 고르기): 그 판의 정사각형 하나를 굵은 테두리로(비스듬한 것도 세는 판은 비스듬한 것 하나) */
  function drawSample(root, board) {
    const list = boardSquares(board);
    const first = (board.tilt ? list.find((square) => square.tilted) : null) ?? list[0];
    drawBoard(root, { n: board.n, holes: board.holes, show: first ? first.corners : null, small: true });
  }

  return {
    id: FORMAT,
    T,
    padId: 'nosquare-pad',
    makeId: 'make-nosquare',
    // 규칙 글이 두 줄이라 판 위에 두면 판이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-nosquare-sample', blank: 'home-nosquare-blank', ask: 'home-nosquare-ask', play: 'home-nosquare-play', pick: 'home-nosquare-pick', make: 'home-nosquare-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!validRemoved(saved.board, saved.removed) || !validRemoved(saved.board, saved.bestRemoved)) return false;
      const again = replay(saved.board, saved.history);
      if (!again || again.join(',') !== saved.removed.join(',')) return false;
      if (![saved.removeCount, saved.restoreCount, saved.undoCount, saved.resetCount, saved.wrongCount, saved.nextCount, saved.toolCount].every(count)) return false;
      if (!(saved.best === null || count(saved.best)) || !Array.isArray(saved.completions) || !saved.completions.every(count)) return false;
      if (!(saved.show === null || typeof saved.show === 'string')) return false;
      return [saved.toolOn, saved.toolShown, saved.stopped].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(점 판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('nosquare-board').hidden = !on;
      $('nosquare-count').hidden = !on;
      $('nosquare-tool').hidden = !on;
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
    ruleLine: (round) => `${T.rules[round.board.tilt ? 'tilt' : 'plain']} ${T.asks[round.mode]}`,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.removed.length > 0 || round.removeCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { removed: round.removed.slice(), left: leftSquares(round.board, round.removed).length, best: round.best, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 반듯한 것만 세는 판이나 한 줄이 작은 판 */
    smaller: (round, turn) => smallerNosquare({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: true, fewest: solution.fewest, removed: solution.removed },
        // 질문 힌트와 "점마다 정사각형 수 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때 지운 점과 남은 정사각형, 모두 없앴을 때 지운 가장 적은 수
        removed: round.removed,
        left: leftSquares(round.board, round.removed).length,
        best: round.best,
        bestRemoved: round.bestRemoved,
        completions: round.completions,
        reachedBest: round.best !== null && round.best === solution.fewest,
        stopped: round.stopped === true,
        removeCount: round.removeCount,
        restoreCount: round.restoreCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        nextCount: round.nextCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    /** 글자판: 점은 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다) */
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    /** 처음 화면의 그림: 그 판의 정사각형 하나 */
    drawSample,
    drawBlank(root) {
      drawBoard(root, { ...BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 지운 점 */
    drawResume(root, saved) {
      const { board } = saved;
      drawBoard(root, { n: board.n, holes: board.holes, removed: saved.removed ?? [], small: true });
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
    /** 가장 좋은 기록(공책에 저절로 남는다). 정사각형을 모두 없앤 적이 없으면 null. 적게 지울수록 좋은 기록이다 */
    bestOf: (round) => (round.best === null ? null : { value: -round.best, name: fill(T.notebook.best, { k: round.best }) }),
  };
}
