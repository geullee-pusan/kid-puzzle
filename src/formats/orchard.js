// 몇 줄에 몇 개씩: 판 화면에서 이 형식이 맡는 부분(밭, 나무 심기와 뽑기, 오른쪽 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/orchard.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 나무 심기: 빈 점을 누르면 나무를 심고, 나무를 누르면 뽑는다. 정한 수를 다 심으면 더 심지 않고 그 사실을 판 아래에 적는다.
//   곧은 줄 위에 나무가 꼭 정한 수만큼 서면 초록 실선으로 긋고 센다. 더 많이 서면 회색 점선으로 긋고 세지 않는다(처음 생길 때 그렇게 말한다).
// 모든 판이 기록 깨기다. 나무를 다 심었을 때의 줄의 수 가운데 가장 많은 것을 판 아래에 남긴다.
//   풀이 프로그램이 모든 경우를 따져 구한 가장 많은 줄에 닿으면 끝난다(그때만 "이보다 더 많은 줄은 안 돼요").
//   다 심었는데 그보다 적으면 틀렸다고 하지 않고 줄의 수를 말하고 더 많은 줄도 될지 묻는다. "여기까지 할래요"로 끝낼 수도 있다.
// 왼쪽 칸의 "줄 그어 보기"를 켜면 점을 누를 때 심지 않고 고른다. 두 점을 고르면 그 두 점을 지나는 곧은 줄을 밭 끝에서 끝까지 긋고
//   그 줄이 지나는 점과 나무의 수를 판 아래에 적는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/orchard.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, solveOnce } from '../core/orchard-ladder.js';
import { MAX_PER, MAX_SIDE, MIN_PER, MIN_SIDE, checkBoard, copyBoard, lineThrough, rowsAt, rowsOf, solve, validTrees } from '../core/orchard.js';
import { smallerOrchard } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { boardCard, drawBoard, drawTable } from '../ui/orchard-board.js';

const FORMAT = 'orchard';
const MODES = ['small', 'square', 'slant', 'four', 'big', 'made'];
/** 처음 화면과 만들기 목록에 그리는 빈 밭 */
const BLANK = { w: 4, h: 4, trees: 6, per: 3 };
/** 직접 만들기의 처음 밭 */
const FIRST_DRAFT = { w: 4, h: 4, trees: 8, per: 3 };

const count = (value) => Number.isInteger(value) && value >= 0;
const sorted = (list) => [...list].sort((a, b) => a - b);

/** 심고 뽑은 차례를 빈 밭에서 다시 해 본다. 규칙에 맞지 않으면 null */
function replay(board, history) {
  if (!Array.isArray(history)) return null;
  let planted = [];
  for (const step of history) {
    if (!step || !Number.isInteger(step.point) || step.point < 0 || step.point >= board.w * board.h || typeof step.planted !== 'boolean') return null;
    const has = planted.includes(step.point);
    if (step.planted === has) return null;
    if (step.planted && planted.length >= board.trees) return null;
    planted = step.planted ? sorted([...planted, step.point]) : planted.filter((point) => point !== step.point);
  }
  return planted;
}

/** 줄 하나의 나무 수가 꼭 정한 수인 줄로 그린 밭의 그림(처음 화면): 가장 많은 줄의 한 가지에서 줄 하나만 */
function sampleTrees(board) {
  const { planted } = solve(board);
  const [line] = rowsOf(board, planted).counted;
  return line ? line.on : [];
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createOrchard(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄 { status }. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 밭
  let made = null; // 직접 만들기에서 선생님이 따진 것(밭을 고치면 지운다)

  /** 읽어 주는 이름 */
  const labelsFor = (board) => ({
    board: fill(T.labels.board, { n: board.w, k: board.h }),
    point: (point, tree) => fill(T.labels[tree ? 'tree' : 'point'], { no: point + 1 }),
  });

  /** 줄 그어 보기로 고른 두 점을 지나는 줄 */
  const probeOf = (round) => {
    if (!round.toolOn || round.done) return null;
    const line = round.picks.length === 2 ? lineThrough(round.board.w, round.board.h, round.picks[0], round.picks[1]) : null;
    return { picks: round.picks, line };
  };

  // ---- 밭 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const rows = rowsOf(board, round.planted);
    const probe = probeOf(round);
    drawBoard($('orchard-board'), {
      w: board.w,
      h: board.h,
      planted: round.planted,
      rows,
      probe,
      labels: labelsFor(board),
      onTap: playing ? tap : undefined,
    });
    $('orchard-total').textContent = String(board.trees);
    $('orchard-planted').textContent = String(round.planted.length);
    $('orchard-rows').textContent = String(rows.counted.length);
    // 판 아래의 높이가 늘 같게(판이 줄었다 늘었다 하지 않게) 자리는 두고 글만 감춘다
    $('orchard-over-line').classList.toggle('or-off', rows.over.length === 0);
    $('orchard-over').textContent = String(rows.over.length);
    $('orchard-best-line').hidden = round.best === null;
    $('orchard-best').textContent = round.best === null ? '' : String(round.best);
    $('orchard-status').textContent = flash?.status ?? statusOf(round, probe);
    $('undo').disabled = !playing || round.history.length === 0;
    $('reset').disabled = !playing || round.planted.length === 0;
    $('orchard-stop').hidden = !(playing && round.best !== null && round.best >= 1);
    // 도구: 두 점을 지나는 곧은 줄을 긋는다. 끝난 판에서는 누를 수 없다.
    $('orchard-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('orchard-tool').setAttribute('aria-pressed', String(round.toolOn && playing));
    $('orchard-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, probe) {
    if (round.done && round.answers.at(-1)?.answer?.startsWith('done')) return T.status.done;
    if (probe) {
      if (round.picks.length === 0) return T.status['probe-start'];
      if (!probe.line) return T.status['probe-one'];
      return fill(T.status.probe, { total: probe.line.points.length, n: probe.line.points.filter((point) => round.planted.includes(point)).length });
    }
    const left = round.board.trees - round.planted.length;
    if (round.planted.length === 0) return T.status.empty;
    if (left > 0) return fill(T.status.more, { n: left });
    return T.status.full;
  }

  // ---- 나무 심기 ----
  /** 점을 눌렀다: 줄 그어 보기를 켰으면 점을 고르고, 아니면 나무를 심거나 뽑는다 */
  function tap(point) {
    const { round } = frame;
    if (!round || round.done) return;
    flash = null;
    if (round.toolOn) {
      pick(point);
      return;
    }
    if (round.planted.includes(point)) {
      round.planted = round.planted.filter((item) => item !== point);
      round.history.push({ point, planted: false });
      round.removeCount += 1;
      flash = { status: T.status.removed };
      frame.note('remove', { point });
      draw();
      frame.persist();
      return;
    }
    if (round.planted.length >= round.board.trees) {
      round.fullTapCount += 1;
      flash = { status: T.status['full-tap'] };
      frame.note('full-tap', { point });
      draw();
      frame.keep();
      if (!round.fullTapSaid) {
        round.fullTapSaid = true;
        frame.say(fill(T.play['full-tap'], { n: round.board.trees }));
      }
      return;
    }
    plant(point);
  }

  /** 나무 한 그루를 심는다. 다 심었으면 줄을 센다 */
  function plant(point) {
    const { round } = frame;
    round.planted = sorted([...round.planted, point]);
    round.history.push({ point, planted: true });
    round.plantCount += 1;
    frame.note('plant', { point });
    const rows = rowsOf(round.board, round.planted);
    // 나무가 너무 많이 선 줄이 처음 생기면 세지 않는다고 말한다(한 판에 한 번)
    let overLine = null;
    if (rows.over.length > 0 && !round.overSaid) {
      round.overSaid = true;
      overLine = fill(T.play['over-first'], { n: rows.over[0].on.length, k: round.board.per });
    }
    if (round.planted.length === round.board.trees) {
      full(rows.counted.length, overLine);
      return;
    }
    draw();
    frame.persist();
    if (overLine) frame.say(overLine);
  }

  /** 나무를 다 심었다: 가장 많은 줄이면 끝나고, 아니면 줄의 수를 말하고 더 많은 줄도 될지 묻는다(앞서 다 심었을 때와 견준다) */
  function full(k, overLine) {
    const { round, solution } = frame;
    const before = round.completions.length === 0 ? null : Math.max(...round.completions);
    round.completions.push(k);
    if (round.best === null || k > round.best) {
      round.best = k;
      round.bestPlanted = round.planted.slice();
    }
    if (k === solution.max) {
      round.answers.push({ t: frame.stamp(), answer: `done:${k}`, correct: true, guess: null });
      frame.note('answer', { answer: `done:${k}`, correct: true });
      frame.finish('solved');
      return;
    }
    round.wrongCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `full:${k}`, correct: false, guess: 'fewer-than-most' });
    frame.note('answer', { answer: `full:${k}`, correct: false, guess: 'fewer-than-most' });
    draw();
    frame.persist();
    let line;
    if (k === 0) line = T.play['full-none'];
    else if (before === null) line = fill(T.play.full, { k });
    else if (k > before) line = fill(T.play['full-more'], { k });
    else if (k === before) line = fill(T.play['full-same'], { k });
    else line = fill(T.play['full-fewer'], { k, n: round.best });
    frame.say(overLine ? `${overLine} ${line}` : line);
  }

  /** 무르기: 마지막으로 심거나 뽑은 것을 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.history.length === 0) return;
    const last = round.history.pop();
    round.planted = last.planted ? round.planted.filter((point) => point !== last.point) : sorted([...round.planted, last.point]);
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(줄의 수, 다 심었다는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.planted.length === 0) return;
    round.planted = [];
    round.history = [];
    round.resetCount += 1;
    flash = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  /** "여기까지 할래요": 지금까지 만든 가장 많은 줄로 판을 끝낸다. 이것도 끝까지 한 판이다 */
  function stop() {
    const { round } = frame;
    if (!round || round.done || round.best === null || round.best < 1) return;
    round.stopped = true;
    frame.note('stop-here', { best: round.best });
    frame.finish('solved');
  }

  // ---- 줄 그어 보기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    round.picks = [];
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('line-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  /** 줄 그어 보기에서 점을 골랐다. 셋째 점은 새로 고르는 첫 점이다. 고른 점을 다시 누르면 빠진다 */
  function pick(point) {
    const { round } = frame;
    if (round.picks.length === 2) round.picks = [point];
    else if (round.picks.includes(point)) round.picks = round.picks.filter((item) => item !== point);
    else round.picks = [...round.picks, point];
    if (round.picks.length === 2) {
      round.probeCount += 1;
      frame.note('probe', { points: round.picks.slice() });
    }
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    if (round.stopped) return [fill(T.right.stopped, { k: round.best })];
    const parts = [fill(T.right.best, { k: solution.max })];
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

  /** 그림 하나의 밭: 심은 나무와 줄, (적을 때) 나무마다 지나는 줄의 수, 짚은 줄, 줄 그어 보기 */
  function figureView(item) {
    const board = { w: item.w, h: item.h, trees: item.planted.length, per: item.per };
    return {
      w: item.w,
      h: item.h,
      planted: item.planted,
      rows: rowsOf(board, item.planted),
      numbers: item.numbers ? rowsAt(board, item.planted) : null,
      marks: item.marks ?? [],
      probe: item.probe ? { picks: item.probe, line: lineThrough(item.w, item.h, item.probe[0], item.probe[1]) } : null,
    };
  }

  /** 나무 수마다 가장 많은 줄의 표를 담은 그림 조각 */
  function tableCard(spec, note) {
    const card = document.createElement('div');
    card.className = 'or-card or-table-card';
    const table = document.createElement('table');
    table.className = 'or-table';
    const caption = document.createElement('caption');
    caption.textContent = fill(T.table.title, { n: spec.w, k: spec.h });
    const body = document.createElement('tbody');
    const rows = [];
    for (let trees = spec.from; trees <= spec.to; trees++) rows.push({ name: fill(T.table.trees, { n: trees }), value: fill(T.table.rows, { n: solve({ w: spec.w, h: spec.h, trees, per: spec.per }).max }) });
    drawTable(body, rows);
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

  /** 풀이: 가장 많은 줄의 한 가지 */
  function solutionPages(round, solution) {
    const { board } = round;
    const card = boardCard({ w: board.w, h: board.h, planted: solution.planted, rows: rowsOf(board, solution.planted) }, fill(T.solution.note, { k: solution.max }), { big: true });
    return [{ say: fill(T.solution.say, { k: solution.max }), nodes: [rowOf([card])] }];
  }

  /** "왜 그럴까?": 9그루로 10줄 → 점을 건너뛰는 줄 → 너무 많이 선 줄 → 4×4 밭의 표 → 이름과 식 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const many = slide.figures.length >= 3;
        return [rowOf(slide.figures.map((item) => (item.table ? tableCard(item.table, item.note) : boardCard(figureView(item), item.note, many ? {} : { mid: true }))))];
      },
    }));
  }

  // ---- 직접 만들기: 밭의 크기, 나무 수, 한 줄에 설 나무 수를 정한다 ----
  /** 고친 값이 규격 안에 들게 나무 수와 한 줄에 설 나무 수를 맞춘다 */
  function fit(next) {
    const per = Math.min(Math.max(next.per, MIN_PER), MAX_PER, Math.max(next.w, next.h));
    const trees = Math.min(Math.max(next.trees, per), next.w * next.h);
    return { w: next.w, h: next.h, trees, per };
  }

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
    const { w, h, trees, per } = draft;
    $('orchard-make-w').textContent = fill(T.make.size, { n: w });
    $('orchard-make-h').textContent = fill(T.make.size, { n: h });
    $('orchard-make-trees').textContent = fill(T.make.count, { n: trees });
    $('orchard-make-per').textContent = fill(T.make.count, { n: per });
    $('orchard-make-w-fewer').disabled = w <= MIN_SIDE;
    $('orchard-make-w-more').disabled = w >= MAX_SIDE;
    $('orchard-make-h-fewer').disabled = h <= MIN_SIDE;
    $('orchard-make-h-more').disabled = h >= MAX_SIDE;
    $('orchard-make-trees-fewer').disabled = trees <= per;
    $('orchard-make-trees-more').disabled = trees >= w * h;
    $('orchard-make-per-fewer').disabled = per <= MIN_PER;
    $('orchard-make-per-more').disabled = per >= Math.min(MAX_PER, Math.max(w, h));
    drawBoard($('orchard-make-board'), { w, h });
    $('orchard-make-result').textContent = made ? made.line : '';
    $('orchard-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('orchard-make-play').disabled = madeBoard() === null;
  }

  function changeDraft(next) {
    // 선생님이 따져 준 뒤에 밭을 고치면, 앞의 밭에 한 말이 남지 않게 밭이 바뀌었다는 사실만 말한다
    const said = made !== null;
    const fitted = fit(next);
    if (checkBoard(fitted) !== null) return;
    draft = fitted;
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 아이가 정한 밭을 풀이 프로그램으로 풀어서 가장 많은 줄의 수와 그렇게 심은 한 가지를 알려 준다 */
  function solveDraft() {
    const board = madeBoard();
    if (!board) {
      made = { line: T.make['keep-not-yet'], node: null };
      drawMake();
      frame.talkers.make.say(T.make['keep-not-yet']);
      return;
    }
    const result = solveOnce(board);
    const line = fill(T.make.answer, { n: board.trees, k: result.max });
    made = { line, node: boardCard({ w: board.w, h: board.h, planted: result.planted, rows: rowsOf(board, result.planted) }, fill(T.make.picture, { k: result.max }), { mid: true }) };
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
      solution: { possible: true, max: result.max, planted: result.planted },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 정한 밭(공책에 남기거나 풀어 볼 밭). 규격에 맞지 않으면 null */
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
  $('orchard-stop').addEventListener('click', stop);
  $('orchard-tool').addEventListener('click', toggleTool);
  $('orchard-make-w-fewer').addEventListener('click', () => changeDraft({ ...draft, w: draft.w - 1 }));
  $('orchard-make-w-more').addEventListener('click', () => changeDraft({ ...draft, w: draft.w + 1 }));
  $('orchard-make-h-fewer').addEventListener('click', () => changeDraft({ ...draft, h: draft.h - 1 }));
  $('orchard-make-h-more').addEventListener('click', () => changeDraft({ ...draft, h: draft.h + 1 }));
  $('orchard-make-trees-fewer').addEventListener('click', () => changeDraft({ ...draft, trees: draft.trees - 1 }));
  $('orchard-make-trees-more').addEventListener('click', () => changeDraft({ ...draft, trees: draft.trees + 1 }));
  $('orchard-make-per-fewer').addEventListener('click', () => changeDraft({ ...draft, per: draft.per - 1 }));
  $('orchard-make-per-more').addEventListener('click', () => changeDraft({ ...draft, per: draft.per + 1 }));
  $('orchard-make-solve').addEventListener('click', solveDraft);
  $('orchard-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 밭: 크기, 나무 수, 한 줄에 설 나무 수
      planted: [], // 지금 나무를 심은 점들(작은 것부터)
      history: [], // 심고 뽑은 차례 { point, planted }. 처음으로 돌아가면 비운다(무르기가 쓴다)
      plantCount: 0, // 심은 수(무르기 전의 것까지 모두)
      removeCount: 0, // 뽑은 수
      undoCount: 0,
      resetCount: 0,
      fullTapCount: 0, // 다 심은 뒤에 빈 점을 누른 수
      fullTapSaid: false, // 다 심었다는 말을 했는가(한 판에 한 번)
      overSaid: false, // 나무가 너무 많이 선 줄은 세지 않는다는 말을 했는가(한 판에 한 번)
      wrongCount: 0, // 사실과 다른 답의 수(다 심었는데 가장 많은 줄보다 적었던 수)
      toolOn: false, // 지금 "줄 그어 보기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
      picks: [], // 줄 그어 보기로 고른 점(둘까지)
      probeCount: 0, // 줄 그어 보기로 줄을 그은 수
      best: null, // 다 심었을 때 만든 가장 많은 줄
      bestPlanted: [], // 그렇게 심은 점들
      completions: [], // 다 심을 때마다의 줄의 수
      stopped: false, // "여기까지 할래요"로 끝냈는가
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode && rungOf(saved.level).per === saved.board.per;
  };

  /** 밭의 그림만(처음 화면, 판 고르기): 가장 많은 줄의 한 가지에서 줄 하나의 나무 */
  function drawSample(root, board) {
    const planted = sampleTrees(board);
    drawBoard(root, { w: board.w, h: board.h, planted, rows: rowsOf(board, planted), small: true });
  }

  return {
    id: FORMAT,
    T,
    padId: 'orchard-pad',
    makeId: 'make-orchard',
    // 규칙 글이 두 줄이라 판 위에 두면 판이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-orchard-sample', blank: 'home-orchard-blank', ask: 'home-orchard-ask', play: 'home-orchard-play', pick: 'home-orchard-pick', make: 'home-orchard-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!validTrees(saved.board, saved.planted) || !validTrees(saved.board, saved.bestPlanted)) return false;
      const again = replay(saved.board, saved.history);
      if (!again || again.join(',') !== saved.planted.join(',')) return false;
      if (![saved.plantCount, saved.removeCount, saved.undoCount, saved.resetCount, saved.fullTapCount, saved.wrongCount, saved.toolCount, saved.probeCount].every(count)) return false;
      if (!(saved.best === null || count(saved.best)) || !Array.isArray(saved.completions) || !saved.completions.every(count)) return false;
      if (!Array.isArray(saved.picks) || saved.picks.length > 2 || !saved.picks.every((point) => count(point) && point < saved.board.w * saved.board.h)) return false;
      return [saved.fullTapSaid, saved.overSaid, saved.toolOn, saved.toolShown, saved.stopped].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(밭, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('orchard-board').hidden = !on;
      $('orchard-count').hidden = !on;
      $('orchard-tool').hidden = !on;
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
    ruleLine: (round) => `${fill(T.rules.plant, { n: round.board.trees, k: round.board.per })} ${T.asks[round.mode]}`,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.planted.length > 0 || round.plantCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { planted: round.planted.slice(), rows: rowsOf(round.board, round.planted).counted.length, best: round.best, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 한 줄에 설 나무 수가 같고 밭이 작거나 나무가 적은 판 */
    smaller: (round, turn) => smallerOrchard({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const rows = rowsOf(round.board, round.planted);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: true, max: solution.max, planted: solution.planted },
        // 질문 힌트와 "줄 그어 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        probeCount: round.probeCount,
        // 판을 떠날 때 심은 나무와 줄, 다 심었을 때 만든 가장 많은 줄
        planted: round.planted,
        rows: rows.counted.length,
        overRows: rows.over.length,
        best: round.best,
        bestPlanted: round.bestPlanted,
        completions: round.completions,
        reachedBest: round.best !== null && round.best === solution.max,
        stopped: round.stopped === true,
        plantCount: round.plantCount,
        removeCount: round.removeCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        fullTapCount: round.fullTapCount,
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
    /** 처음 화면의 그림: 그 밭에 한 줄로 선 나무(줄 하나) */
    drawSample,
    drawBlank(root) {
      drawBoard(root, { ...BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 심은 나무와 줄 */
    drawResume(root, saved) {
      const { board } = saved;
      const planted = saved.planted ?? [];
      drawBoard(root, { w: board.w, h: board.h, planted, rows: rowsOf(board, planted), small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 밭 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBoard(root, { ...BLANK, small: true });
        return;
      }
      drawSample(root, generateBoard(entry.level, entry.picture.seed).board);
    },
    showMake,
    /** 직접 만들기에서 다 정한 밭(공책에 남기기가 쓴다) */
    madeBoard,
    /** 가장 좋은 기록(공책에 저절로 남는다). 다 심어 세는 줄을 만든 적이 없으면 null. 줄이 많을수록 좋은 기록이다 */
    bestOf: (round) => (round.best === null || round.best < 1 ? null : { value: round.best, name: fill(T.notebook.best, { k: round.best }) }),
  };
}
