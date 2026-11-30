// 기차 비켜 가기: 판 화면에서 이 형식이 맡는 부분(판, 기관차 움직이기, 고리, 갈림목, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/train.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 기관차를 누르면 고르고, 오른쪽 칸의 화살표(또는 글자판의 왼쪽·오른쪽 화살표)로 고른 기관차를 한 칸씩 움직인다.
// 앞에 붙어 있는 것은 모두 밀고, 뒤쪽은 고리로 이어진 것만 끈다(src/core/train.js의 step). 고리 단추를 누르면 이웃한 둘을 떼거나 잇는다.
// "갈림목 바꾸기"는 갈림목 칸이 비어 있을 때만 길을 바꾼다. 더 갈 길이 없거나 갈림목이 다른 길로 놓여 있으면 움직이지 않고 그 사실만 말한다.
// 움직인 횟수: 같은 기관차가 같은 쪽으로 이어서 가면(그사이에 고리나 갈림목을 바꾸지 않으면) 한 번으로 센다. 판 아래에 늘 적는다.
// 판의 종류(mode)
//   shunt   곁길 써 보기(1단계). 기관차 하나로 칸을 흐린 그림 자리로 옮기면 끝난다
//   give, parts, both   두 기차가 비켜 가기(2~4단계). 모두 흐린 그림 자리에 오면 끝난다. 가장 적은 횟수였으면 그 사실을 덧붙인다
//   fewest  가장 적게 움직이기(5단계, 기록 깨기). 가장 적은 횟수로 끝 자리에 닿으면 끝난다. 더 많이 움직여 닿으면 틀렸다고 하지 않고
//           횟수를 말한 뒤 "더 적게 움직일 수 있을까요?"라고 묻는다. 가장 적은 횟수는 판이 끝나기 전에 말하지 않는다.
//           "처음 모습으로 다시 해 볼래요"와 "여기까지 할래요"를 고를 수 있다. 판 아래에 이 판에서 가장 적게 움직인 횟수를 적는다
//   made    직접 만든 판. 가장 적게 움직이기와 같다
// 사다리의 판은 모두 되는 판이다. 그래서 "불가능해요" 단추가 없다(안 되는 판은 직접 만들기에서 선생님이 모든 경우를 해 보고 말한다).
// "한 번 무르기"는 움직임 하나(한 칸, 고리 하나, 갈림목 한 번)를, "처음으로 되돌리기"는 처음 모습으로 돌아간다.
import T from '../content/train.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, recordMode, rungOf, solveOnce } from '../core/train-ladder.js';
import { MAX_SPUR, MIN_MAIN, checkBoard, copyBoard, engines, flipSwitch, isDone, linkKey, liveLinks, neighbours, passBoard, replayRuns, startLinks, startState, step } from '../core/train.js';
import { smallerTrain } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { drawTrain, numberTable, runStrip } from '../ui/train-board.js';

const FORMAT = 'train';
const MODES = ['shunt', 'give', 'parts', 'both', 'fewest', 'made'];
/** 기록에 남기는 무르기 차례와 한 일의 위 끝 */
const MAX_HISTORY = 400;
/** 풀이 한 장에 그리는 움직임의 수 */
const PER_PAGE = 5;
/** 직접 만들기: 두 기차의 칸 수의 위 끝, 큰길과 곁길을 합한 칸 수의 위 끝(모습의 수가 수만 개를 넘지 않게) */
const MAKE_CARS = 2;
const MAKE_CELLS = 9;
/** 직접 만들기의 처음 판: 칸 하나씩 달린 두 기차, 곁길 두 칸, 빈칸 두 칸(비켜 갈 수 있는 판. 곁길을 한 칸 줄이면 안 되는 판이 된다) */
const firstDraft = () => ({ left: 1, right: 1, spur: 2, gap: 2, at: 3 });

const count = (value) => Number.isInteger(value) && value >= 0;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createTrain(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 값
  let made = null; // 직접 만들기에서 선생님이 따진 것(값을 고치면 지운다)

  const isRecord = (round) => recordMode(round.mode);
  /** 규칙 글의 이름 */
  const ruleKey = (round) => (isRecord(round) ? 'fewest' : round.mode === 'shunt' ? 'shunt' : 'pass');
  /** 힌트의 이름: 직접 만든 판은 가장 적게 움직이기와 같다 */
  const hintKey = (round) => (round.mode === 'made' ? 'fewest' : round.mode);

  /** 한 번 푼 판은 적어 둔다 */
  const solutionOf = (board) => solveOnce(board);

  // ---- 이름표 ----
  const engineName = (unit) => T.names.engines[unit.train];
  const markOf = (unit) => T.names.marks[unit.train][unit.no - 1] ?? String(unit.no);
  const unitName = (unit) => (unit.kind === 'engine' ? engineName(unit) : fill(T.names.cars[unit.train], { face: markOf(unit) }));
  const carLabel = (unit) => (unit.kind === 'car' ? markOf(unit) : '');

  function labelsOf(round) {
    const { board } = round;
    return {
      board: T.labels.board,
      unit: (index) => fill(index === round.selected ? T.labels.picked : T.labels.engine, { face: unitName(board.units[index]) }),
      link: (a, b, on) => fill(on ? T.labels['link-on'] : T.labels['link-off'], { face: unitName(board.units[a]), f: unitName(board.units[b]) }),
    };
  }

  // ---- 판 ----
  const stateOf = (round) => ({ pos: round.pos, sw: round.sw });

  function draw() {
    const { round } = frame;
    const playing = !round.done;
    const state = stateOf(round);
    const done = isDone(round.board, state);
    const record = isRecord(round);
    drawTrain($('train-board'), {
      board: round.board,
      pos: state.pos,
      sw: state.sw,
      links: round.links,
      pairs: neighbours(round.board, state),
      selected: round.selected,
      carLabel,
      labels: labelsOf(round),
      onUnit: playing ? pick : undefined,
      onLink: playing ? toggleLink : undefined,
    });
    $('train-runs').textContent = String(round.runs);
    $('train-best-line').hidden = !(record && round.best !== null);
    $('train-best').textContent = round.best === null ? '' : String(round.best);
    $('train-status').textContent = flash ?? statusOf(round, state, playing);
    $('train-picked').textContent = round.selected >= 0 ? engineName(round.board.units[round.selected]) : '';
    $('train-picked-line').hidden = engines(round.board).length < 2;
    const still = playing && !done;
    $('train-left').disabled = !still;
    $('train-right').disabled = !still;
    $('train-switch').disabled = !still;
    $('train-switch').setAttribute('aria-pressed', String(state.sw === 1));
    $('undo').disabled = !playing || round.history.length === 0;
    $('reset').disabled = !playing || round.history.length === 0;
    $('train-again').hidden = !(playing && record && done);
    $('train-stop').hidden = !(playing && record && round.best !== null);
    frame.showWhy();
  }

  function statusOf(round, state, playing) {
    if (!playing) return '';
    if (isDone(round.board, state)) return T.status.done;
    if (round.history.length === 0) return T.status.begin;
    return '';
  }

  /** 지금 모습을 무르기 차례에 넣는다 */
  function remember(round) {
    round.history = [...round.history, { pos: round.pos.slice(), sw: round.sw, links: round.links.slice(), runs: round.runs, run: round.run ? { ...round.run } : null }].slice(-MAX_HISTORY);
  }
  function did(round, item) {
    round.acts = [...round.acts, item].slice(-MAX_HISTORY);
  }

  /** 기관차를 눌렀다: 고른다(움직임으로 세지 않는다) */
  function pick(index) {
    const { round } = frame;
    if (!round || round.done || round.board.units[index]?.kind !== 'engine') return;
    if (round.selected === index) return;
    round.selected = index;
    flash = engines(round.board).length > 1 ? fill(T.status.picked, { face: engineName(round.board.units[index]) }) : null;
    frame.note('pick', { engine: index });
    draw();
    frame.keep();
  }

  /** 고른 기관차를 d쪽으로 한 칸 */
  function move(d) {
    const { round } = frame;
    if (!round || round.done || round.selected < 0) return;
    const state = stateOf(round);
    flash = null;
    if (isDone(round.board, state)) {
      // 가장 적게 움직이는 판에서 끝 자리에 닿은 뒤: 더 움직이지 않는다(처음 모습으로 다시 하거나 여기까지 한다)
      flash = T.status.done;
      draw();
      return;
    }
    const e = round.selected;
    const result = step(round.board, state, round.links, e, d);
    if (result.problem) {
      // 길이 없으면 움직이지 않고 사실만 말한다(이어 가던 움직임은 끊지 않는다)
      round.stopCount += 1;
      frame.note('stop', { engine: e, dir: d, why: result.problem });
      flash = T.status[result.problem] ?? T.status.end;
      draw();
      frame.keep();
      frame.say(T.play[result.problem] ?? T.play.end);
      return;
    }
    remember(round);
    const same = round.run && round.run.engine === e && round.run.dir === d;
    if (!same) round.runs += 1;
    round.run = { engine: e, dir: d };
    round.pos = result.state.pos;
    round.stepCount += 1;
    did(round, `${e}${d > 0 ? '>' : '<'}`);
    frame.note('step', { engine: e, dir: d, runs: round.runs });
    if (isDone(round.board, stateOf(round))) {
      complete();
      return;
    }
    draw();
    frame.persist();
  }

  /** 고리 단추: 이웃한 둘을 떼거나 잇는다(횟수에 넣지 않는다. 이어 가던 움직임은 끊긴다) */
  function toggleLink(a, b) {
    const { round } = frame;
    if (!round || round.done) return;
    const key = linkKey(a, b);
    const near = neighbours(round.board, stateOf(round)).some(([x, y]) => linkKey(x, y) === key);
    if (!near) return;
    remember(round);
    const on = round.links.includes(key);
    round.links = on ? round.links.filter((item) => item !== key) : [...round.links, key].sort();
    round.run = null;
    round.linkCount += 1;
    flash = null;
    did(round, `${on ? '/' : '+'}${key}`);
    frame.note('link', { link: key, on: !on });
    draw();
    frame.persist();
  }

  /** 갈림목 바꾸기(횟수에 넣지 않는다. 이어 가던 움직임은 끊긴다) */
  function toggleSwitch() {
    const { round } = frame;
    if (!round || round.done) return;
    const next = flipSwitch(round.board, stateOf(round));
    if (!next) {
      round.lockedCount += 1;
      frame.note('locked');
      flash = T.status.locked;
      draw();
      frame.keep();
      frame.say(T.play.locked);
      return;
    }
    remember(round);
    round.sw = next.sw;
    round.run = null;
    round.switchCount += 1;
    flash = null;
    did(round, `s${next.sw}`);
    frame.note('switch', { sw: next.sw });
    draw();
    frame.persist();
  }

  /** 끝 자리에 닿았다. 가장 적게 움직이는 판이 아니면 끝난다. 그 판은 가장 적은 횟수면 끝나고, 아니면 더 적게 움직여 볼지 묻는다 */
  function complete() {
    const { round, solution } = frame;
    const k = round.runs;
    const before = round.best;
    round.completions.push(k);
    if (before === null || k < before) {
      round.best = k;
      round.bestActs = round.acts.slice();
    }
    const fewest = !isRecord(round) || k === solution.fewest;
    const guess = fewest ? null : 'more-than-fewest';
    round.answers.push({ t: frame.stamp(), answer: `done:${k}`, correct: fewest, guess });
    frame.note('answer', { answer: `done:${k}`, correct: fewest, guess });
    if (fewest) {
      frame.finish('solved');
      return;
    }
    // 틀렸다고 하지 않는다. 횟수를 말하고 더 적게 움직일 수 있을지 묻는다. 가장 적은 횟수는 말하지 않는다.
    round.wrongCount += 1;
    frame.persist();
    draw();
    if (before !== null && k === before) frame.say(fill(T.play.same, { k }));
    else frame.say(fill(before !== null && k < before ? T.play['fewer-up'] : T.play.fewer, { k }));
  }

  /** 처음 모습(무르기 차례와 기록은 그대로) */
  function toStart(round) {
    const start = startState(round.board);
    round.pos = start.pos;
    round.sw = start.sw;
    round.links = startLinks(round.board);
    round.runs = 0;
    round.run = null;
  }

  /** 가장 적게 움직이는 판에서 "처음 모습으로 다시 해 볼래요" */
  function again() {
    const { round } = frame;
    if (round.done || round.history.length === 0) return;
    remember(round);
    toStart(round);
    round.retryCount += 1;
    flash = null;
    did(round, 'again');
    frame.note('again');
    draw();
    frame.persist();
    frame.say(T.play.again);
  }

  /** 가장 적게 움직이는 판에서 "여기까지 할래요": 지금까지 가장 적게 움직인 것으로 판을 끝낸다. 이것도 끝까지 한 판이다 */
  function stop() {
    const { round } = frame;
    if (round.done || round.best === null) return;
    round.stopped = true;
    frame.note('stop-here', { best: round.best });
    frame.finish('solved');
  }

  /** 한 번 무르기(처음으로 되돌린 것도 무를 수 있다) */
  function undo() {
    const { round } = frame;
    if (round.done || round.history.length === 0) return;
    const before = round.history.at(-1);
    round.history = round.history.slice(0, -1);
    round.pos = before.pos.slice();
    round.sw = before.sw;
    round.links = before.links.slice();
    round.runs = before.runs;
    round.run = before.run ? { ...before.run } : null;
    round.undoCount += 1;
    flash = null;
    did(round, 'undo');
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 움직임에 한 말(길이 없어요, 몇 번에 옮겼어요)은 이제 맞지 않으니 덮는다
    frame.say(T.play.undo);
  }

  /** 처음으로: 처음 모습으로 돌아간다. 무르기로 돌아올 수 있다 */
  function reset() {
    const { round } = frame;
    if (round.done || round.history.length === 0) return;
    remember(round);
    toStart(round);
    round.resetCount += 1;
    flash = null;
    did(round, 'reset');
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    if (isRecord(round)) {
      if (round.stopped) return [fill(T.right.stopped, { k: round.best })];
      const parts = [fill(T.right.fewest, { k: solution.fewest })];
      if (round.completions.length > 1) parts.push(fill(T.right['fewest-after'], { n: round.completions[0] }));
      return parts;
    }
    const k = round.runs;
    const parts = [fill(T.right.done, { k })];
    if (solution.possible && k === solution.fewest) parts.push(T.right.least);
    const back = round.undoCount + round.resetCount;
    parts.push(back === 0 ? T.right.clean : fill(T.right.back, { n: back }));
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  const caption = (run, index) => fill(run.dir > 0 ? T.solution.right : T.solution.left, { no: index + 1, k: run.steps });

  /** 방법의 from번째부터 to번째 앞까지를 그린 띠 */
  function stripOf(board, path, from, to, note = '') {
    const frames = replayRuns(board, path) ?? [];
    const first = from === 0 ? { pos: board.start, sw: 0 } : frames[from - 1];
    return runStrip(board, frames.slice(from, to), path.slice(from, to), caption, { carLabel, from, note, first });
  }

  function solutionPages(round, solution) {
    const { path } = solutionOf(round.board);
    const pages = [];
    for (let from = 0; from < Math.max(1, path.length); from += PER_PAGE) {
      const to = Math.min(path.length, from + PER_PAGE);
      pages.push({
        say: from === 0 ? fill(T.solution.path, { k: solution.fewest }) : fill(T.solution.more, { no: from + 1 }),
        nodes: [stripOf(round.board, path, from, to)],
      });
    }
    return pages;
  }

  /** 곁길의 길이마다 가장 적은 횟수의 표(풀이 프로그램이 그 자리에서 따진다) */
  function spurTable(item) {
    const { spurs, ...spec } = item;
    const cells = spurs.map((spur) => {
      const result = solutionOf(passBoard({ ...spec, spur }));
      return result.possible ? fill(T.table.times, { k: result.fewest }) : T.table.never;
    });
    return numberTable([T.table.spur, ...spurs.map((n) => fill(T.table.length, { n }))], [[T.table.fewest, ...cells]]);
  }

  /** "왜 그럴까?": 곁길에 잠깐 넣어 두기 → 나눠 보내기(두 장) → 곁길의 길이마다의 표 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return slide.figures.map((item) => {
          if (item.table) {
            const box = document.createElement('div');
            box.className = 'tn-table-box';
            const note = document.createElement('p');
            note.className = 'strip-note';
            note.textContent = item.note;
            box.append(spurTable(item.table), note);
            return box;
          }
          const board = passBoard(item.pass);
          return stripOf(board, solutionOf(board).path, item.from, item.to, item.note);
        });
      },
    }));
  }

  // ---- 직접 만들기: 두 기차의 칸 수, 곁길, 빈칸을 정하고 큰길 칸을 눌러 갈림목 자리를 고른다 ----
  const mainOf = (value) => value.left + value.right + 2 + value.gap;
  const fitsMake = (value) =>
    value.left >= 0 && value.left <= MAKE_CARS && value.right >= 0 && value.right <= MAKE_CARS && value.spur >= 1 && value.spur <= MAX_SPUR && value.gap >= 1 && mainOf(value) >= MIN_MAIN && mainOf(value) + value.spur <= MAKE_CELLS && value.at >= 1 && value.at <= mainOf(value) - 2;
  const boardOfDraft = (value) => passBoard({ left: value.left, right: value.right, main: mainOf(value), at: value.at, spur: value.spur });

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && typeof saved === 'object' && [saved.left, saved.right, saved.spur, saved.gap, saved.at].every(Number.isInteger) && fitsMake(saved)) return { left: saved.left, right: saved.right, spur: saved.spur, gap: saved.gap, at: saved.at };
    return firstDraft();
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  /** 값 하나를 바꾼 다음 값. 큰길이 줄면 갈림목을 안으로 들이고, 칸 수가 넘치면 빈칸을 줄인다. 그래도 안 되면 null */
  function changed(key, value) {
    const next = { ...draft, [key]: value };
    while (next.gap > 1 && mainOf(next) + next.spur > MAKE_CELLS) next.gap -= 1;
    if (key !== 'gap') while (next.gap >= 1 && mainOf(next) < MIN_MAIN) next.gap += 1;
    next.at = Math.max(1, Math.min(next.at, mainOf(next) - 2));
    return fitsMake(next) ? next : null;
  }

  function drawMake() {
    const board = boardOfDraft(draft);
    $('train-make-left').textContent = fill(T.make.count, { n: draft.left });
    $('train-make-right').textContent = fill(T.make.count, { n: draft.right });
    $('train-make-spur').textContent = fill(T.make.count, { n: draft.spur });
    $('train-make-gap').textContent = fill(T.make.count, { n: draft.gap });
    for (const [key, id] of [['left', 'left'], ['right', 'right'], ['spur', 'spur'], ['gap', 'gap']]) {
      $(`train-make-${id}-fewer`).disabled = changed(key, draft[key] - 1) === null;
      $(`train-make-${id}-more`).disabled = changed(key, draft[key] + 1) === null;
    }
    const showing = made && made.frames && made.index > 0 ? made.frames[made.index - 1] : { pos: board.start, sw: 0 };
    drawTrain($('train-make-board'), {
      board,
      pos: showing.pos,
      sw: showing.sw,
      carLabel,
      moved: made && made.index > 0 ? { engine: made.path[made.index - 1].engine, dir: made.path[made.index - 1].dir } : null,
      onCell: made && made.index > 0 ? undefined : placeJunction,
      labels: { board: T.labels.board, cell: (cell) => fill(T.labels.cell, { no: cell + 1 }) },
    });
    $('train-make-result').textContent = made ? made.line : '';
    const replay = Boolean(made && made.frames && made.frames.length > 0);
    $('train-make-replay').hidden = !replay;
    if (replay) {
      $('train-make-step').textContent = made.index === 0 ? T.make.start : fill(T.make.step, { total: made.frames.length, no: made.index });
      $('train-make-prev').disabled = made.index === 0;
      $('train-make-next').disabled = made.index >= made.frames.length;
    }
  }

  function changeDraft(next) {
    if (!next) return;
    draft = next;
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
  }

  function stepDraft(key, delta) {
    const next = changed(key, draft[key] + delta);
    if (!next) {
      if (delta > 0 && (key === 'spur' || key === 'gap' || key === 'left' || key === 'right')) frame.talkers.make.say(T.make.full);
      return;
    }
    changeDraft(next);
  }

  /** 큰길 칸을 눌렀다: 갈림목이 그 자리로 온다 */
  function placeJunction(cell) {
    if (cell < 1 || cell > mainOf(draft) - 2 || cell === draft.at) return;
    changeDraft({ ...draft, at: cell });
  }

  /** 아이가 만든 판을 풀이 프로그램으로 따져서 알려 준다. 되면 가장 적은 횟수와 한 가지 방법(한 번씩 넘겨 보기), 안 되면 해 본 모습의 수 */
  function solveDraft() {
    const board = boardOfDraft(draft);
    const result = solutionOf(board);
    const line = result.possible ? fill(T.make.fewest, { k: result.fewest }) : fill(T.make.never, { n: result.states });
    made = { line, path: result.path, frames: result.possible ? replayRuns(board, result.path) : null, index: 0 };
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
      solution: { possible: result.possible, fewest: result.fewest, path: result.path, states: result.states },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 선생님의 방법을 한 번씩 넘겨 본다 */
  function turnReplay(delta) {
    if (!made || !made.frames) return;
    made.index = Math.max(0, Math.min(made.frames.length, made.index + delta));
    drawMake();
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판): 비켜 갈 수 있는 판 */
  function madeBoard() {
    if (!draft || !fitsMake(draft)) return null;
    const board = boardOfDraft(draft);
    return board && solutionOf(board).possible ? copyBoard(board) : null;
  }

  function playDraft() {
    const board = madeBoard();
    if (!board) {
      frame.talkers.make.say(T.make['keep-not-yet']);
      return;
    }
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  /** 직접 만들기의 빈 그림: 처음 판 */
  function drawBlank(root) {
    const board = boardOfDraft(firstDraft());
    drawTrain(root, { board, pos: board.start, carLabel, small: true, ghost: false });
  }

  // ---- 단추 잇기 ----
  $('train-left').addEventListener('click', () => move(-1));
  $('train-right').addEventListener('click', () => move(1));
  $('train-switch').addEventListener('click', toggleSwitch);
  $('train-again').addEventListener('click', again);
  $('train-stop').addEventListener('click', stop);
  for (const key of ['left', 'right', 'spur', 'gap']) {
    $(`train-make-${key}-fewer`).addEventListener('click', () => stepDraft(key, -1));
    $(`train-make-${key}-more`).addEventListener('click', () => stepDraft(key, 1));
  }
  $('train-make-solve').addEventListener('click', solveDraft);
  $('train-make-play').addEventListener('click', playDraft);
  $('train-make-prev').addEventListener('click', () => turnReplay(-1));
  $('train-make-next').addEventListener('click', () => turnReplay(1));

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    const start = startState(board);
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 선로와 기관차, 칸, 처음 자리와 끝 자리
      pos: start.pos, // 지금 자리
      sw: start.sw, // 지금 갈림목(0 곧은 길, 1 곁길)
      links: startLinks(board), // 이어진 고리
      selected: engines(board)[0], // 고른 기관차
      runs: 0, // 움직인 횟수(같은 기관차가 같은 쪽으로 이어서 간 것은 한 번)
      run: null, // 지금 이어 가는 움직임 { engine, dir }
      history: [], // 무르기에 쓰는 차례: 그 전의 모습
      acts: [], // 한 일의 차례('0>'처럼 기관차와 쪽, '+0-1'·'/0-1' 고리 잇기와 떼기, 's1' 갈림목, 'undo', 'reset', 'again')
      stepCount: 0, // 한 칸씩 움직인 수(무른 것도 센다)
      stopCount: 0, // 길이 없어 움직이지 못한 수
      linkCount: 0, // 고리를 떼거나 이은 수
      switchCount: 0, // 갈림목을 바꾼 수
      lockedCount: 0, // 갈림목 위에 무엇이 있어 바꾸지 못한 수
      undoCount: 0,
      resetCount: 0, // 처음 모습으로 되돌린 수
      retryCount: 0, // 끝 자리에 닿은 뒤에 처음 모습으로 다시 해 본 수(가장 적게 움직이는 판)
      wrongCount: 0, // 사실과 다른 답의 수(가장 적게 움직이는 판에서 가장 적은 횟수가 아니었던 끝내기)
      completions: [], // 끝 자리에 닿을 때마다의 횟수
      best: null, // 이 판에서 지금까지 가장 적게 움직인 횟수
      bestActs: [], // 그때 한 일의 차례
      stopped: false, // "여기까지 할래요"로 끝냈는가
    };
  }

  function validState(saved) {
    const { board } = saved;
    const cells = board.main + board.spur;
    const goodPos = (pos) => Array.isArray(pos) && pos.length === board.units.length && pos.every((cell) => Number.isInteger(cell) && cell >= 0 && cell < cells) && new Set(pos).size === pos.length;
    if (!goodPos(saved.pos) || (saved.sw !== 0 && saved.sw !== 1)) return false;
    if (!Array.isArray(saved.links) || !saved.links.every((key) => typeof key === 'string')) return false;
    if (liveLinks(board, { pos: saved.pos, sw: saved.sw }, saved.links).length !== saved.links.length) return false;
    if (!Array.isArray(saved.history)) return false;
    return saved.history.every((item) => item && goodPos(item.pos) && (item.sw === 0 || item.sw === 1) && Array.isArray(item.links) && count(item.runs));
  }

  return {
    id: FORMAT,
    T,
    padId: 'train-pad',
    makeId: 'make-train',
    // 큰길이 길어서 판이 가로로 넓다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다(칸과 고리 단추가 44픽셀보다 작아지지 않게).
    ruleAside: true,
    homeIds: { sample: 'home-train-sample', blank: 'home-train-blank', ask: 'home-train-ask', play: 'home-train-play', pick: 'home-train-pick', make: 'home-train-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => {
      const { possible, fewest, path } = solutionOf(round.board);
      return { possible, fewest, path };
    },
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null) return false;
      if (!validState(saved)) return false;
      if (!Number.isInteger(saved.selected) || saved.board.units[saved.selected]?.kind !== 'engine') return false;
      if (saved.run !== null && !(saved.run && Number.isInteger(saved.run.engine) && (saved.run.dir === 1 || saved.run.dir === -1))) return false;
      if (![saved.completions, saved.bestActs, saved.acts].every(Array.isArray)) return false;
      if (typeof saved.stopped !== 'boolean') return false;
      if (![saved.runs, saved.stepCount, saved.stopCount, saved.linkCount, saved.switchCount, saved.lockedCount, saved.undoCount, saved.resetCount, saved.retryCount, saved.wrongCount].every(count)) return false;
      return saved.best === null || count(saved.best);
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글)을 보이거나 감춘다 */
    showParts(on) {
      $('train-board').hidden = !on;
      $('train-count').hidden = !on;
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
    ruleLine: (round) => T.rules[ruleKey(round)],
    hints: (round) => T.hints[hintKey(round)],
    touched: (round) => round.stepCount > 0 || round.linkCount > 0 || round.switchCount > 0 || round.stopCount > 0 || round.lockedCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { pos: round.pos.slice(), sw: round.sw, links: round.links.slice(), runs: round.runs, best: round.best };
    },
    /** 이 판보다 작은 판: 같은 종류로 칸이 하나 적은 판 */
    smaller: (round, turn) => smallerTrain({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, fewest: solution.fewest, path: solution.path },
        // 판을 떠날 때의 모습, 한 일의 차례, 끝 자리에 닿을 때마다의 횟수, 가장 적게 움직인 횟수와 그때 한 일
        pos: round.pos,
        sw: round.sw,
        links: round.links,
        runs: round.runs,
        acts: round.acts,
        completions: round.completions,
        best: round.best,
        bestActs: round.bestActs,
        fewest: round.best !== null && round.stopped !== true && round.best === solution.fewest,
        stopped: round.stopped === true,
        // 수준 맞추기가 보는 손댄 수와 "틀린 답"의 수
        moveCount: round.stepCount,
        stepCount: round.stepCount,
        stopCount: round.stopCount,
        linkCount: round.linkCount,
        switchCount: round.switchCount,
        lockedCount: round.lockedCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        retryCount: round.retryCount,
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    onKey(event) {
      if (event.key === 'ArrowLeft') move(-1);
      else if (event.key === 'ArrowRight') move(1);
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawTrain(root, { board, pos: board.start, carLabel, small: true });
    },
    drawBlank,
    /** 하던 판과 공책의 그림: 지금 모습 */
    drawResume(root, saved) {
      const pos = Array.isArray(saved.pos) && saved.pos.length === saved.board.units.length ? saved.pos : saved.board.start;
      drawTrain(root, { board: saved.board, pos, sw: saved.sw ?? 0, carLabel, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      const picture = entry.picture;
      if (picture.blank) {
        drawBlank(root);
        return;
      }
      const { board } = generateBoard(entry.level, picture.seed);
      drawTrain(root, { board, pos: board.start, carLabel, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
    /** 가장 좋은 기록(공책에 저절로 남는다). 가장 적게 움직이는 판에서 한 번도 끝 자리에 닿지 않았으면 null. 적을수록 좋은 기록이다 */
    bestOf: (round) => (!isRecord(round) || round.best === null ? null : { value: -round.best, name: fill(T.notebook.best, { k: round.best }) }),
  };
}

