// 두 단추 승강기: 판 화면에서 이 형식이 맡는 부분(건물, 두 단추, 방 칠하기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/lift.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 오른쪽 칸의 두 단추를 누르면 승강기가 정한 층 수만큼 움직인다. 맨 위층보다 높아지거나 1층보다 낮아지면 움직이지 않고 판 아래에 그 사실 한 줄을 적는다.
// 가기 판(task 'go'): 가려는 층에 닿으면 끝난다. 끝나면 선생님은 가장 적게 누르는 횟수를 사실로 말한다.
//   가장 적게 판(4단계): 가장 적은 횟수로 닿아야 끝난다. 그보다 많으면 틀렸다고 하지 않고 지금까지 가장 적게 온 횟수와 "더 줄일 수 있을까요?"만 말한다.
//   못 가는 층이 섞이는 단계(3, 5단계)의 가기 판에만 "불가능해요" 단추가 있다. 갈 수 있는 층에 누르면 그 사실만 말하고 판은 이어진다.
// 칠하기 판(task 'paint'): 방을 누르면 칠하고 다시 누르면 지운다. "다 칠했어요"를 누르면 갈 수 있는 층과 견준다.
//   같으면 끝나고, 다르면 빠진 층과 더 칠한 층의 수만 사실로 말한다(어느 층인지는 말하지 않는다).
// 왼쪽 칸의 "다녀온 층 보기"를 켜면 이 판에서 승강기가 한 번이라도 서 본 층마다 오른쪽 칸에 동그라미를 찍는다(무른 뒤에도 남는다).
//   어느 층에 못 가는지는 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
// 못 가는 층을 "불가능해요"로 끝내면 갈 수 있는 층에 동그라미를 모두 찍어 보인다.
import T from '../content/lift.json';
import { LADDER, MAKE_FIRST, MAKE_LEVEL, TOP_LEVEL, draftOk, generateBoard, madeAnswer, madeBoard as madeOf, nextSeed, rungOf, solveOnce } from '../core/lift-ladder.js';
import { MAX_FLOORS, MAX_STEP, MIN_FLOORS, MIN_STEP, chainOf, checkBoard, copyBoard, paintCheck, pressOf, replay, stuckAt } from '../core/lift.js';
import { smallerLift } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { buildingCard, drawBuilding, lineCard, showHere } from '../ui/lift-board.js';

const FORMAT = 'lift';
const MODES = ['go', 'paint', 'maybe', 'far', 'short', 'made'];
/** 처음 화면과 판 고르기에 그리는 빈 건물 */
const BLANK = { floors: 8, here: 1 };
/** 판 아래에 적는 지나온 층의 수(그보다 길면 앞을 줄인다) */
const PATH_SHOWN = 8;

const count = (value) => Number.isInteger(value) && value >= 0;

/** 층들을 "1층 → 4층 → 2층"처럼 */
export const pathText = (floors) => floors.map((floor) => fill(T.labels.floor, { n: floor })).join(' → ');

/** 못 가는 층의 까닭 한 줄: 처음 층과 같은 줄이 아니면 갈 수 있는 층들, 승강기가 멈추면 지나는 길 */
export function reasonLine(board, solution) {
  if (solution.reason === 'stuck') return fill(T.right['reason-stuck'], { face: pathText(chainOf(board)) });
  return fill(T.right['reason-divisor'], { face: solution.reach.join(', ') });
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createLift(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 값 { floors, up, down, start }
  let made = null; // 직접 만들기에서 선생님이 한 말(값을 고치면 지운다)

  const now = (round) => replay(round.board, round.trail);
  const hasImpossible = (round) => round.board.task === 'go' && ['maybe', 'short'].includes(round.mode);
  /** 끝난 못 가는 판은 까닭을 보이려고 갈 수 있는 층에 동그라미를 모두 찍는다 */
  const reasonShown = (round, solution) => round.done && round.board.task === 'go' && Boolean(solution && !solution.possible);

  const roomLabel = (board, here) => (floor, painted) => {
    if (painted) return fill(T.labels['room-painted'], { n: floor });
    if (floor === board.goal) return fill(T.labels['room-goal'], { n: floor });
    if (floor === here) return fill(T.labels['room-here'], { n: floor });
    return fill(T.labels.room, { n: floor });
  };

  /** 그림 한 장의 값 */
  const pictureOf = (board, more = {}) => ({ floors: board.floors, goal: board.goal ?? null, label: fill(T.labels.board, { n: board.floors }), flag: T.labels.flag, ...more });

  // ---- 판 ----
  function draw() {
    const { round, solution } = frame;
    const { board } = round;
    const playing = !round.done;
    const state = now(round);
    const dots = reasonShown(round, solution) ? solution.reach : round.toolOn && playing ? round.seen : null;
    drawBuilding($('lift-board'), {
      ...pictureOf(board),
      here: state.floor,
      painted: round.painted,
      path: state.path,
      dots,
      roomLabel: roomLabel(board, state.floor),
      onRoom: playing && board.task === 'paint' ? tapRoom : undefined,
    });
    $('lift-moves').textContent = String(round.trail.length);
    const path = state.path.length > PATH_SHOWN ? ['…', pathText(state.path.slice(-PATH_SHOWN))].join(' → ') : pathText(state.path);
    $('lift-path').textContent = path;
    $('lift-best-line').hidden = !(board.fewest && round.best !== null);
    $('lift-best').textContent = String(round.best ?? '');
    // 판 아래의 높이가 늘 같게 자리는 두고 글만 감춘다
    $('lift-seen-line').classList.toggle('lf-off', !(round.toolOn && playing));
    $('lift-seen').textContent = round.toolOn && playing ? round.seen.join(', ') : '';
    $('lift-status').textContent = flash ?? statusOf(round, solution, state);
    $('undo').disabled = !playing || round.trail.length === 0;
    $('reset').disabled = !playing || round.trail.length === 0;
    $('lift-up').textContent = fill(T.buttons.up, { k: board.up });
    $('lift-down').textContent = fill(T.buttons.down, { n: board.down });
    $('lift-up').disabled = !playing;
    $('lift-down').disabled = !playing;
    $('lift-paint-box').hidden = board.task !== 'paint';
    $('lift-check').disabled = !playing;
    $('lift-maybe').hidden = !hasImpossible(round);
    $('lift-impossible').disabled = !playing;
    // 도구: 다녀온 층에 동그라미를 찍는다. 끝난 판에서는 누를 수 없다.
    $('lift-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('lift-tool').setAttribute('aria-pressed', String(round.toolOn && playing));
    $('lift-tool').disabled = round.done;
    showHere($('lift-board'));
    frame.showWhy();
  }

  function statusOf(round, solution, state) {
    const { board } = round;
    if (board.task === 'go' && state.floor === board.goal) return fill(T.status.done, { n: board.goal });
    if (round.done) {
      if (reasonShown(round, solution)) return T.status.reason;
      return board.task === 'paint' && round.solved ? T.status['done-paint'] : '';
    }
    if (round.trail.length > 0 && stuckAt(board, state.floor)) return fill(T.status.stuck, { n: state.floor });
    if (round.trail.length > 0) return fill(T.status.moved, { n: state.floor });
    return T.status[board.task === 'paint' ? 'start-paint' : 'start-go'];
  }

  // ---- 단추 누르기 ----
  function press(button) {
    const { round, solution } = frame;
    if (!round || round.done) return;
    const { board } = round;
    const from = now(round).floor;
    const next = pressOf(board, from, button);
    flash = null;
    if (next === null) {
      // 움직이지 않는다. 사실 한 줄만 적는다
      round.stillCount += 1;
      frame.note('still', { button, floor: from });
      flash = button === 'u' ? fill(T.status.top, { n: board.floors }) : T.status.bottom;
      if (stuckAt(board, from)) flash = fill(T.status.stuck, { n: from });
      draw();
      frame.persist();
      return;
    }
    round.trail = [...round.trail, button];
    round.moveCount += 1;
    if (!round.seen.includes(next)) round.seen = [...round.seen, next].sort((a, b) => a - b);
    frame.note('press', { button, floor: next });
    if (board.task === 'go' && next === board.goal) {
      arrive(round, solution);
      return;
    }
    draw();
    frame.persist();
    // 두 단추 모두 움직이지 않는 층에 처음 왔으면 한 번만 그 사실을 말한다
    if (stuckAt(board, next) && !round.stuckSaid) {
      round.stuckSaid = true;
      frame.say(fill(T.play.stuck, { n: next }));
    }
  }

  /** 가려는 층에 닿았다. 가장 적게 판은 가장 적은 횟수로 닿아야 끝난다 */
  function arrive(round, solution) {
    const presses = round.trail.length;
    round.arrivals += 1;
    if (!round.board.fewest || presses === solution.min) {
      round.solved = true;
      round.answers.push({ t: frame.stamp(), answer: 'arrived', correct: true, guess: null });
      frame.note('answer', { answer: 'arrived', correct: true, presses });
      frame.finish('solved');
      return;
    }
    round.best = round.best === null ? presses : Math.min(round.best, presses);
    round.answers.push({ t: frame.stamp(), answer: presses, correct: false, guess: 'more-presses' });
    frame.note('answer', { answer: presses, correct: false });
    draw();
    frame.persist();
    frame.say(fill(T.play['far-more'], { k: presses, n: round.board.goal, f: round.best }));
  }

  /** 무르기: 마지막 한 번을 무른다 */
  function undo() {
    const { round } = frame;
    if (!round || round.done || round.trail.length === 0) return;
    round.trail = round.trail.slice(0, -1);
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 층에 한 말(멈춘 층, 가장 적게 온 횟수)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (!round || round.done || round.trail.length === 0) return;
    round.trail = [];
    round.resetCount += 1;
    flash = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  // ---- 칠하기 ----
  function tapRoom(floor) {
    const { round } = frame;
    if (!round || round.done || round.board.task !== 'paint' || !Number.isInteger(floor) || floor < 1 || floor > round.board.floors) return;
    const had = round.painted.includes(floor);
    round.painted = had ? round.painted.filter((item) => item !== floor) : [...round.painted, floor].sort((a, b) => a - b);
    round.paintCount += 1;
    flash = fill(T.status[had ? 'cleared' : 'painted'], { n: floor });
    frame.note('paint', { floor, on: !had });
    draw();
    frame.persist();
  }

  /** "다 칠했어요": 갈 수 있는 층과 같으면 끝난다. 다르면 빠진 수와 더 칠한 수만 말한다 */
  function checkPaint() {
    const { round, solution } = frame;
    if (!round || round.done || round.board.task !== 'paint') return;
    flash = null;
    const result = paintCheck(solution.reach, round.painted);
    round.checkCount += 1;
    round.answers.push({ t: frame.stamp(), answer: round.painted.slice(), correct: result.same, guess: result.same ? null : 'paint' });
    frame.note('answer', { answer: 'painted', correct: result.same, missed: result.missed.length, extra: result.extra.length });
    if (result.same) {
      round.solved = true;
      frame.finish('solved');
      return;
    }
    round.wrongCount += 1;
    draw();
    frame.persist();
    if (round.painted.length === 0) {
      frame.say(T.play['check-none']);
      return;
    }
    const lines = [];
    if (result.missed.length > 0) lines.push(fill(T.play['check-missed'], { k: result.missed.length }));
    if (result.extra.length > 0) lines.push(fill(T.play['check-extra'], { k: result.extra.length }));
    lines.push(T.play['check-try']);
    frame.say(lines.join(' '));
  }

  /** "불가능해요". 갈 수 있는 층이면 틀렸다고 하지 않고 그 사실만 말한다. 판은 그대로 이어진다. */
  function sayImpossible() {
    const { round, solution } = frame;
    if (!round || round.done || !hasImpossible(round)) return;
    const correct = solution.possible === false;
    const guess = correct ? null : 'impossible-on-possible';
    round.answers.push({ t: frame.stamp(), answer: 'impossible', correct, guess });
    frame.note('answer', { answer: 'impossible', correct, guess });
    if (correct) {
      round.solved = true;
      frame.finish('solved');
      return;
    }
    round.impossibleCount += 1;
    round.wrongCount += 1;
    flash = null;
    draw();
    frame.persist();
    frame.say(fill(T.play[round.moveCount === 0 ? 'possible-press-untried' : 'possible-press'], { n: round.board.goal }));
  }

  // ---- 다녀온 층 보기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('seen-tool', { on: round.toolOn });
    draw();
    frame.persist();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    const { board } = round;
    const last = round.answers.at(-1)?.answer;
    if (last === 'impossible') {
      const parts = [round.moveCount > 0 ? fill(T.right['impossible-tried'], { k: round.moveCount }) : T.right['impossible-untried']];
      return [...parts, reasonLine(board, solution)];
    }
    if (board.task === 'paint') return [fill(T.right['paint-done'], { k: solution.reach.length }), ...paintLines(board, solution)];
    const presses = round.trail.length;
    if (board.fewest) return [fill(T.right['far-done'], { k: presses, n: board.goal })];
    const back = round.undoCount + round.resetCount;
    const parts = [fill(T.right[back === 0 ? 'done-clean' : 'done-back'], { n: board.goal, k: presses, f: back })];
    if (round.impossibleCount > 0) parts.push(T.right['after-press']);
    // 가장 적게 누르는 횟수는 판정하지 않고 사실로만 말한다
    parts.push(fill(T.right.fewest, { k: solution.min }));
    return parts;
  }

  /** 칠하기 판의 사실: 모든 층에 가면 그 사실, 못 가는 층이 있으면 칠한 층의 간격(줄이 다른 층)이나 승강기가 지나는 길(멈추는 층) */
  function paintLines(board, solution) {
    if (solution.possible) return [fill(T.right.all, { total: board.floors })];
    const lines = [];
    if (['divisor', 'both'].includes(solution.reason)) lines.push(fill(T.right.spaced, { no: board.start, f: solution.divisor }));
    if (['stuck', 'both'].includes(solution.reason)) lines.push(fill(T.right['reason-stuck'], { face: pathText(chainOf(board)) }));
    return lines;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards, className = 'figure-row') {
    const row = document.createElement('div');
    row.className = className;
    row.append(...cards);
    return row;
  }

  /** 층마다 가장 적게 누르는 횟수의 글(못 가는 층은 비운다) */
  const numbersOf = (fewest) => fewest.map((value) => (value === null ? null : fill(T.labels.press, { k: value })));
  /** 누르는 차례의 글: "올라가기, 올라가기, 내려가기" */
  const stepsText = (steps) => steps.map((button) => T.labels[button === 'u' ? 'up' : 'down']).join(', ');

  /** 풀이: 가기 판은 가장 적게 누르는 차례, 칠하기 판과 못 가는 층은 갈 수 있는 층과 가장 적게 누르는 횟수 */
  function solutionPages(round, solution) {
    const { board } = round;
    const reachPicture = buildingCard(pictureOf(board, { here: board.start, painted: solution.reach, numbers: numbersOf(solution.fewest) }), T.solution['fewest-note'], { wide: true });
    if (board.task === 'paint') return [{ say: [T.solution.paint, ...paintLines(board, solution)].join(' '), nodes: [rowOf([reachPicture])] }];
    if (!solution.possible) return [{ say: [fill(T.solution.impossible, { n: board.goal }), reasonLine(board, solution)].join(' '), nodes: [rowOf([reachPicture])] }];
    const path = replay(board, solution.steps).path;
    const cards = [buildingCard(pictureOf(board, { here: board.goal, path }), T.solution['ring-note'], { wide: true }), lineCard(pathText(path), T.solution['path-note']), lineCard(stepsText(solution.steps), T.solution['steps-note'])];
    return [{ say: fill(T.solution.possible, { k: solution.min }), nodes: [rowOf(cards)] }];
  }

  /** "왜 그럴까?"의 그림 하나: 대본의 값으로 건물이나 지나온 층의 줄 */
  function figureOf(item) {
    if (item.line) return lineCard(pathText(item.line), item.note);
    const { floors, goal = null, dots = [], path = [], here = null } = item.building;
    return buildingCard({ floors, goal, dots, path, here, flag: T.labels.flag }, item.note, { wide: true });
  }

  /** "왜 그럴까?": 한 층씩 건너뛴다 → 누를 때마다 정한 수만큼 → 모든 층에 가는 승강기 → 낮은 건물에서 멈춘다 → 이름(끝 장) */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map(figureOf))];
      },
    }));
  }

  // ---- 직접 만들기: 건물 높이, 두 단추, 처음 층을 정한다. 선생님이 갈 수 있는 층을 칠하고 까닭을 말한다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? { floors: saved.floors, up: saved.up, down: saved.down, start: saved.start } : { ...MAKE_FIRST };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  /** 다 만든 판(해 보기와 공책에 남기기에 쓴다) */
  function madeNow() {
    if (!draft || !draftOk(draft)) return null;
    const board = madeOf(draft);
    return checkBoard(board) === null ? board : null;
  }

  function drawMake() {
    const board = madeOf(draft);
    $('lift-make-floors').textContent = fill(T.make.floors, { n: draft.floors });
    $('lift-make-floors-less').disabled = draft.floors <= MIN_FLOORS;
    $('lift-make-floors-more').disabled = draft.floors >= MAX_FLOORS;
    $('lift-make-up').textContent = fill(T.make.step, { n: draft.up });
    $('lift-make-up-less').disabled = draft.up <= MIN_STEP;
    $('lift-make-up-more').disabled = draft.up >= MAX_STEP;
    $('lift-make-down').textContent = fill(T.make.step, { n: draft.down });
    $('lift-make-down-less').disabled = draft.down <= MIN_STEP;
    $('lift-make-down-more').disabled = draft.down >= MAX_STEP;
    $('lift-make-start').textContent = fill(T.make.start, { n: draft.start });
    $('lift-make-start-less').disabled = draft.start <= 1;
    $('lift-make-start-more').disabled = draft.start >= draft.floors;
    // 선생님이 칠한 뒤에는 갈 수 있는 층을 칠하고 방마다 가장 적게 누르는 횟수를 적는다
    drawBuilding($('lift-make-board'), {
      ...pictureOf(board),
      here: board.start,
      painted: made ? made.reach : [],
      numbers: made ? numbersOf(made.fewest) : null,
      card: true,
    });
    $('lift-make-result').textContent = made ? made.line : '';
    $('lift-make-play').disabled = madeNow() === null;
  }

  function changeDraft(next) {
    const floors = Math.min(MAX_FLOORS, Math.max(MIN_FLOORS, next.floors));
    const value = {
      floors,
      up: Math.min(MAX_STEP, Math.max(MIN_STEP, next.up)),
      down: Math.min(MAX_STEP, Math.max(MIN_STEP, next.down)),
      start: Math.min(floors, Math.max(1, next.start)),
    };
    if (Object.entries(value).every(([key, item]) => draft[key] === item)) return;
    // 선생님이 칠해 준 뒤에 판을 고치면, 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    const said = made !== null;
    draft = value;
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 선생님이 칠한다. 무엇을 말할지는 src/core/lift-ladder.js의 madeAnswer가 정한다(테스트가 같은 함수를 부른다) */
  function solveDraft() {
    const board = madeNow();
    if (!board) return;
    const result = madeAnswer(board);
    const line = result.parts.map(([key, values]) => fill(T.make[key], values)).join(' ');
    made = { line, reach: result.reach, fewest: result.fewest };
    drawMake();
    const stamp = new Date().toISOString();
    const found = solveOnce(board);
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: stamp,
      endedAt: stamp,
      board,
      solution: { possible: found.possible, min: found.min, reason: found.reason, reach: found.reach, stuck: found.stuck, divisor: found.divisor },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  function playDraft() {
    const board = madeNow();
    if (!board) return;
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('lift-up').addEventListener('click', () => press('u'));
  $('lift-down').addEventListener('click', () => press('d'));
  $('lift-check').addEventListener('click', checkPaint);
  $('lift-impossible').addEventListener('click', sayImpossible);
  $('lift-tool').addEventListener('click', toggleTool);
  for (const [name, key, delta] of [['floors-less', 'floors', -1], ['floors-more', 'floors', 1], ['up-less', 'up', -1], ['up-more', 'up', 1], ['down-less', 'down', -1], ['down-more', 'down', 1], ['start-less', 'start', -1], ['start-more', 'start', 1]]) {
    $(`lift-make-${name}`).addEventListener('click', () => changeDraft({ ...draft, [key]: draft[key] + delta }));
  }
  $('lift-make-solve').addEventListener('click', solveDraft);
  $('lift-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 층 수, 두 단추, 처음 층, 할 일, 가려는 층
      trail: [], // 처음 층에서 지금까지 누른 단추('u', 'd'). 움직이지 않은 누름은 적지 않는다
      painted: [], // 칠한 층들
      seen: [board.start], // 이 판에서 승강기가 서 본 층들(무른 뒤에도 남는다)
      best: null, // 가장 적게 판에서 지금까지 가려는 층에 가장 적게 온 횟수
      solved: false, // 목표에 닿았는가
      moveCount: 0, // 승강기가 움직인 누름의 수(무르기 전의 것까지 모두)
      stillCount: 0, // 눌렀는데 움직이지 않은 수
      stuckSaid: false,
      undoCount: 0,
      resetCount: 0,
      paintCount: 0, // 방을 칠하거나 지운 수
      checkCount: 0, // "다 칠했어요"를 누른 수
      arrivals: 0, // 가려는 층에 닿은 수
      impossibleCount: 0, // 갈 수 있는 층에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(갈 수 있는 층의 "불가능해요", 갈 수 있는 층과 다르게 칠한 "다 칠했어요")
      toolOn: false, // 지금 "다녀온 층 보기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  function levelOk(saved) {
    const { board } = saved;
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && board.task === 'paint';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    const { mode } = rungOf(saved.level);
    if (mode !== saved.mode || board.fewest !== (mode === 'far')) return false;
    if (mode === 'go' || mode === 'far') return board.task === 'go';
    if (mode === 'paint') return board.task === 'paint';
    return true;
  }

  /** 기기에 적어 둔 하던 판이 쓸 수 있는 값인가 */
  function validSaved(saved) {
    const { board } = saved;
    if (!MODES.includes(saved.mode) || checkBoard(board) !== null || !levelOk(saved)) return false;
    if (!Array.isArray(saved.trail) || !saved.trail.every((button) => button === 'u' || button === 'd')) return false;
    const state = replay(board, saved.trail);
    if (!state.ok) return false;
    const floorOk = (value) => Number.isInteger(value) && value >= 1 && value <= board.floors;
    if (!Array.isArray(saved.painted) || !saved.painted.every(floorOk) || new Set(saved.painted).size !== saved.painted.length) return false;
    if (!Array.isArray(saved.seen) || !saved.seen.every(floorOk) || !state.path.every((floor) => saved.seen.includes(floor))) return false;
    if (saved.best !== null && !(count(saved.best) && saved.best > 0)) return false;
    // 하던 판은 아직 목표에 닿지 않았다
    if (saved.solved !== false) return false;
    if (![saved.stuckSaid, saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean')) return false;
    return [saved.moveCount, saved.stillCount, saved.undoCount, saved.resetCount, saved.paintCount, saved.checkCount, saved.arrivals, saved.impossibleCount, saved.wrongCount, saved.toolCount].every(count);
  }

  return {
    id: FORMAT,
    T,
    padId: 'lift-pad',
    makeId: 'make-lift',
    // 건물이 위아래로 길다. 규칙 글은 왼쪽 칸 맨 위에 두고 건물을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-lift-sample', blank: 'home-lift-blank', ask: 'home-lift-ask', play: 'home-lift-play', pick: 'home-lift-pick', make: 'home-lift-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    valid(saved) {
      try {
        return validSaved(saved);
      } catch {
        return false;
      }
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('lift-board').hidden = !on;
      $('lift-count').hidden = !on;
      $('lift-tool').hidden = !on;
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
    ruleLine(round) {
      const { board } = round;
      const rule = fill(T.rules.lift, { k: board.up, n: board.down, total: board.floors });
      const ask = board.task === 'paint' ? 'paint' : board.fewest ? 'far' : hasImpossible(round) ? 'maybe' : 'go';
      return `${rule} ${fill(T.asks[ask], { f: board.goal ?? 0 })}`;
    },
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.trail.length > 0 || round.moveCount > 0 || round.paintCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const state = now(round);
      return { floor: state.floor, path: state.path.join(','), painted: round.painted.join(','), best: round.best, toolOn: round.toolOn, seen: round.seen.join(',') };
    },
    /** 이 판보다 작은 판: 건물이 낮거나 두 수가 작은 같은 할 일의 판(못 가는 층에서는 같은 까닭으로 못 가는 작은 판도) */
    smaller: (round, turn) => smallerLift({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const state = now(round);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        // 칠하기 판의 possible은 모든 층에 가는가다(못 가는 층이 있는 판을 안 되는 판으로 센다)
        solution: { possible: solution.possible, min: solution.min, reason: solution.reason, reach: solution.reach, stuck: solution.stuck, divisor: solution.divisor },
        // 질문 힌트와 "다녀온 층 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 길과 층
        trail: round.trail.join(''),
        floor: state.floor,
        painted: round.painted,
        seen: round.seen,
        best: round.best,
        fewest: round.board.task === 'go' && state.floor === round.board.goal && round.trail.length === solution.min,
        solved: round.solved,
        moveCount: round.moveCount,
        stillCount: round.stillCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        paintCount: round.paintCount,
        checkCount: round.checkCount,
        arrivals: round.arrivals,
        impossibleCount: round.impossibleCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    /** 글자판: 위쪽 화살표는 올라가기, 아래쪽 화살표는 내려가기 */
    onKey(event) {
      if ($('lift-pad').hidden || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      press(event.key === 'ArrowUp' ? 'u' : 'd');
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawBuilding(root, { floors: board.floors, here: board.start, goal: board.goal ?? null, small: true });
    },
    drawBlank(root) {
      drawBuilding(root, { ...BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 층과 칠한 층 */
    drawResume(root, saved) {
      const trail = Array.isArray(saved.trail) ? saved.trail : String(saved.trail ?? '').split('').filter(Boolean);
      const state = replay(saved.board, trail);
      drawBuilding(root, { floors: saved.board.floors, here: state.floor, goal: saved.board.goal ?? null, painted: saved.painted ?? [], small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBuilding(root, { ...BLANK, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawBuilding(root, { floors: board.floors, here: board.start, goal: board.goal, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard: madeNow,
  };
}
