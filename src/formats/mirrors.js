// 두 거울: 판 화면에서 이 형식이 맡는 부분(거울 판, 각 바꾸기와 물고기 옮기기, 오른쪽 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/mirrors.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 실험 형식이다. 각을 바꾸면(− / ＋ 단추로 5도씩, 또는 나 거울 끝의 동그라미를 끌어서) 눈에 보이는 물고기가 판에 그려지고 판 아래에 모두 몇 마리인지 적힌다.
//   진짜 물고기와 거울 속 물고기를 모두 센다(판 아래의 "보이는 물고기 모두"와 선생님의 말이 늘 이렇게 센다). 눈은 늘 두 거울 사이 한가운데 줄 위에 있다.
//   끄는 동안에는 판만 바뀌고, 손을 떼면 그 각으로 한 번 바꾼 것이 된다(무르기는 끌기 하나를 한 번에 무른다).
// 판의 종류(goal): 모두 n마리로 보이게(count), 표의 수마다 그렇게 보이는 각 하나씩(table), 어디에 두어도 n마리인 각(every, 물고기를 세 자리로 옮긴다),
//   n마리가 되는 각 모두(all). 틀린 답은 없다. 맞출 수가 되면 끝나고, 선생님은 그 각을 사실로 말한다.
// 해 본 각과 그때의 수는 오른쪽 칸의 "해 본 각"에 저절로 남는다(지금 물고기 자리의 것만 보인다).
// 왼쪽 칸의 "비친 거울 보기"를 켜면 눈에 보이는 거울의 비친 모습을 점선으로 그린다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/mirrors.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard as makeBoardOf, nextSeed, rungOf, solveOnce } from '../core/mirrors-ladder.js';
import { ANGLES, MAX_ANGLE, MIN_ANGLE, SPOTS, STEP, anglesFor, checkBoard, copiesOf, copyBoard, countOf, fishAngle, mirrorImages, validAngle, validSpot } from '../core/mirrors.js';
import { smallerMirrors } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { boardCard, drawBoard } from '../ui/mirrors-board.js';

const FORMAT = 'mirrors';
const MODES = ['four', 'more', 'table', 'every', 'all', 'made'];
/** 처음 화면과 만들기 목록에 그리는 빈 판 */
const BLANK = { angle: 90, spot: 'mid' };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { angle: 90, spot: 'mid' };
/** 풀이에 그리는 그림의 수(넘으면 몇 가지가 더 있는지 말한다) */
const SOLUTION_CARDS = 6;

const count = (value) => Number.isInteger(value) && value >= 0;
const sameSpot = (a, b) => a.angle === b.angle && a.spot === b.spot;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createMirrors(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄 { status }. 다음에 무엇을 누르면 지운다
  let dragFrom = null; // 끄는 중이면 끌기 전의 모습 { angle, spot }
  let draft = null; // 직접 만들기에서 정하던 판 { angle, spot }
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  /** 읽어 주는 이름과 거울 이름 */
  const labels = (angle) => ({
    board: fill(T.labels.board, { k: angle }),
    handle: (value) => fill(T.labels.handle, { k: value }),
    a: T.labels.a,
    b: T.labels.b,
  });

  /** 그림 하나의 모습: 각, 물고기 자리, 보이는 물고기(images가 거짓이면 진짜 물고기만), 비친 거울 */
  const viewOf = (angle, spot, { images = true, lines = false } = {}) => ({
    angle,
    fish: fishAngle(angle, spot),
    copies: images ? copiesOf(angle, spot) : null,
    lines: lines ? mirrorImages(angle) : null,
  });

  /** 모두 찾기: 정한 자리에서 맞출 수로 본 각들(해 본 차례대로) */
  const foundOf = (round) => {
    const [target] = round.board.targets;
    return [...new Set(round.tried.filter((item) => item.spot === round.board.spot && item.n === target).map((item) => item.angle))];
  };

  // ---- 거울 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const toolOn = round.toolOn && playing;
    const seen = countOf(round.angle, round.spot);
    drawBoard($('mirrors-board'), {
      ...viewOf(round.angle, round.spot, { lines: toolOn }),
      labels: labels(round.angle),
      onAngle: playing ? setAngle : undefined,
    });
    $('mirrors-angle').textContent = String(round.angle);
    $('mirrors-seen').textContent = String(seen);
    $('mirrors-status').textContent = flash?.status ?? statusOf(round);
    $('mirrors-goal').textContent = fill(T.goals[board.goal], { n: board.targets[0] });
    $('mirrors-less').disabled = !playing || round.angle <= MIN_ANGLE;
    $('mirrors-more').disabled = !playing || round.angle >= MAX_ANGLE;
    $('undo').disabled = !playing || round.history.length === 0;
    $('reset').disabled = !playing || (round.angle === board.start && round.spot === board.spot);
    // 물고기 자리(옮길 수 있는 판만)
    $('mirrors-spot-box').hidden = !board.move;
    for (const button of $('mirrors-spot').querySelectorAll('[data-spot]')) {
      button.setAttribute('aria-pressed', String(button.dataset.spot === round.spot));
      button.disabled = !playing;
    }
    drawTable(round);
    drawEvery(round);
    drawTried(round);
    $('mirrors-stop').hidden = !(playing && board.goal === 'all' && foundOf(round).length > 0);
    $('mirrors-tool-note').hidden = !toolOn;
    // 도구: 눈에 보이는 거울의 비친 모습을 점선으로 그린다. 끝난 판에서는 누를 수 없다.
    $('mirrors-tool').textContent = T.tool[toolOn ? 'on' : 'off'];
    $('mirrors-tool').setAttribute('aria-pressed', String(toolOn));
    $('mirrors-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round) {
    if (round.done) return T.status.done;
    if (round.history.length === 0) return T.status.start;
    return T.status.angle;
  }

  /** 표 채우기: 맞출 수마다 그렇게 보인 각(아직 못 찾았으면 비어 있다) */
  function drawTable(round) {
    const on = round.board.goal === 'table';
    $('mirrors-table-box').hidden = !on;
    if (!on) return;
    const rows = round.board.targets.map((target, index) => {
      const row = document.createElement('tr');
      const head = document.createElement('th');
      head.scope = 'row';
      head.textContent = fill(T.table.count, { n: target });
      const cell = document.createElement('td');
      const angle = round.rows[index];
      cell.textContent = angle === null ? T.table.empty : fill(T.table.angle, { k: angle });
      cell.className = angle === null ? 'mi-empty' : 'mi-filled';
      row.append(head, cell);
      return row;
    });
    $('mirrors-table-body').replaceChildren(...rows);
  }

  /** 어디에 두어도: 지금 각에서 본 자리마다의 수 */
  function drawEvery(round) {
    const on = round.board.goal === 'every';
    $('mirrors-every-box').hidden = !on;
    if (!on) return;
    const items = SPOTS.map((spot) => {
      const item = document.createElement('li');
      const looked = round.checked.includes(spot);
      item.textContent = looked ? fill(T.every.seen, { f: T.spots[spot], n: countOf(round.angle, spot) }) : fill(T.every.unseen, { f: T.spots[spot] });
      item.className = looked ? 'mi-looked' : 'mi-unlooked';
      return item;
    });
    $('mirrors-every').replaceChildren(...items);
  }

  /** 해 본 각: 지금 물고기 자리에서 해 본 각과 수(각이 작은 것부터). 모두 찾기에서는 맞출 수인 것을 굵게 */
  function drawTried(round) {
    const [target] = round.board.targets;
    const all = round.board.goal === 'all';
    const mine = round.tried.filter((item) => item.spot === round.spot).sort((a, b) => a.angle - b.angle);
    const chips = mine.map((item) => {
      const chip = document.createElement('span');
      const hit = all && item.n === target;
      chip.className = hit ? 'mi-chip hit' : 'mi-chip';
      chip.textContent = fill(T.tried.item, { k: item.angle, n: item.n });
      return chip;
    });
    if (chips.length === 0) chips.push(Object.assign(document.createElement('span'), { className: 'mi-none', textContent: T.tried.none }));
    $('mirrors-tried').replaceChildren(...chips);
    $('mirrors-found-line').hidden = !all;
    if (all) $('mirrors-found').textContent = String(foundOf(round).length);
  }

  // ---- 각 바꾸기와 물고기 옮기기 ----
  /**
   * 각을 바꾼다. phase가 'move'면 끄는 중이라 판만 바꾸고, 'end'면(단추, 글자판, 끌기를 마칠 때) 한 번 바꾼 것으로 친다.
   */
  function setAngle(next, phase = 'end') {
    const { round } = frame;
    if (!round || round.done || !validAngle(next)) return;
    if (phase === 'move') {
      if (dragFrom === null) dragFrom = { angle: round.angle, spot: round.spot };
      round.angle = next;
      flash = { status: T.status.dragging };
      draw();
      return;
    }
    const from = dragFrom ?? { angle: round.angle, spot: round.spot };
    dragFrom = null;
    round.angle = next;
    if (sameSpot(from, round)) {
      flash = null;
      draw();
      return;
    }
    commit(from, 'angle');
  }

  /** 물고기를 다른 자리로 옮긴다(옮길 수 있는 판만) */
  function setSpot(spot) {
    const { round } = frame;
    if (!round || round.done || !round.board.move || !validSpot(spot) || spot === round.spot) return;
    const from = { angle: round.angle, spot: round.spot };
    round.spot = spot;
    commit(from, 'spot');
  }

  /** 바꾼 모습을 적고, 맞출 수가 되었는지 본다 */
  function commit(from, kind) {
    const { round } = frame;
    const { board } = round;
    round.history.push(from);
    if (kind === 'spot') round.spotCount += 1;
    else round.moveCount += 1;
    // 어디에 두어도: 각이 바뀌면 그 각에서 본 자리를 새로 센다
    if (from.angle !== round.angle) round.checked = [round.spot];
    else if (!round.checked.includes(round.spot)) round.checked = [...round.checked, round.spot];
    const n = countOf(round.angle, round.spot);
    const before = round.tried.some((item) => item.angle === round.angle && item.spot === round.spot);
    if (!before) round.tried.push({ angle: round.angle, spot: round.spot, n });
    frame.note(kind, { angle: round.angle, spot: round.spot, n });
    flash = { status: T.status[kind] };
    let line = null;
    const [target] = board.targets;
    if (board.goal === 'count' && n === target) {
      done();
      return;
    }
    if (board.goal === 'table') {
      const index = board.targets.indexOf(n);
      if (index >= 0 && round.rows[index] === null) {
        round.rows[index] = round.angle;
        if (round.rows.every((angle) => angle !== null)) {
          done();
          return;
        }
        flash = { status: T.status.row };
        line = fill(T.play.row, { n, k: round.angle });
      } else if (index >= 0) flash = { status: T.status.again };
    }
    if (board.goal === 'every') {
      const counts = round.checked.map((spot) => countOf(round.angle, spot));
      if (round.checked.length === SPOTS.length && counts.every((value) => value === target)) {
        done();
        return;
      }
      if (counts.some((value) => value !== counts[0])) flash = { status: T.status.differ };
      else if (round.checked.length > 1) flash = { status: T.status.same };
    }
    if (board.goal === 'all' && n === target && round.spot === board.spot) {
      if (foundOf(round).length === frame.solution.angles.length) {
        done();
        return;
      }
      flash = { status: T.status[before ? 'found' : 'new'] };
    }
    draw();
    frame.persist();
    if (line) frame.say(line);
  }

  /** 맞출 수가 되었다: 그 모습을 답으로 남기고 판을 끝낸다 */
  function done() {
    const { round } = frame;
    flash = null;
    const answer = `angle:${round.angle}:${round.spot}`;
    round.answers.push({ t: frame.stamp(), answer, correct: true, guess: null });
    frame.note('answer', { answer, correct: true });
    frame.finish('solved');
  }

  /** 무르기: 마지막으로 바꾼 것(끌기 하나, 단추 하나, 옮기기 하나)을 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.history.length === 0) return;
    const last = round.history.pop();
    round.angle = last.angle;
    round.spot = last.spot;
    round.checked = [round.spot];
    round.undoCount += 1;
    flash = null;
    dragFrom = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(표에 적었다는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || (round.angle === round.board.start && round.spot === round.board.spot)) return;
    round.angle = round.board.start;
    round.spot = round.board.spot;
    round.history = [];
    round.checked = [round.spot];
    round.resetCount += 1;
    flash = null;
    dragFrom = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  /** "여기까지 할래요"(모두 찾기): 지금까지 찾은 각으로 판을 끝낸다. 이것도 끝까지 한 판이다 */
  function stop() {
    const { round } = frame;
    if (!round || round.done || round.board.goal !== 'all' || foundOf(round).length === 0) return;
    round.stopped = true;
    frame.note('stop-here', { found: foundOf(round).length });
    flash = null;
    frame.finish('solved');
  }

  // ---- 비친 거울 보기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('mirror-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    const { goal, targets } = round.board;
    const [n] = targets;
    if (goal === 'count') return [fill(T.right.count, { k: round.angle, n })];
    if (goal === 'table') return [T.right.table];
    if (goal === 'every') return [fill(T.right.every, { k: round.angle, n })];
    if (round.stopped) return [fill(T.right.stopped, { n, total: foundOf(round).length })];
    return [fill(T.right.all, { n, total: solution.angles.length })];
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 풀이: 맞는 각의 그림(표는 수마다 하나, 어디에 두어도는 세 자리, 나머지는 맞는 각 모두. 많으면 앞의 여섯) */
  function solutionPages(round, solution) {
    const { goal, spot } = round.board;
    // 그림이 하나면 크게, 둘이면 중간, 셋 이상이면 작게
    const sizeOf = (many) => (many === 1 ? { big: true } : many === 2 ? { mid: true } : {});
    let cards;
    let more = 0;
    if (goal === 'every') {
      const [angle] = solution.angles;
      cards = SPOTS.map((place) => boardCard(viewOf(angle, place), fill(T.solution.spot, { k: angle, f: T.spots[place] })));
    } else {
      const picks = goal === 'table' ? solution.rows.map((row) => row[0]) : solution.angles;
      more = Math.max(0, picks.length - SOLUTION_CARDS);
      const shown = picks.slice(0, SOLUTION_CARDS);
      cards = shown.map((angle) => boardCard(viewOf(angle, spot), fill(T.solution.note, { k: angle, n: countOf(angle, spot) }), sizeOf(shown.length)));
    }
    const say = more > 0 ? `${T.solution.say} ${fill(T.solution.more, { n: more })}` : T.solution.say;
    return [{ say, nodes: [rowOf(cards)] }];
  }

  /** "왜 그럴까?": 네 칸에 한 마리씩 → 각이 작을수록 칸이 많다 → 칸이 딱 맞지 않는 100도 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        // 그림이 하나면 크게, 둘이면 중간, 셋 이상이면 작게
        const size = slide.figures.length === 1 ? { big: true } : slide.figures.length === 2 ? { mid: true } : {};
        return [rowOf(slide.figures.map((item) => boardCard(viewOf(item.angle, item.spot, { lines: item.lines === true }), item.note, size)))];
      },
    }));
  }

  // ---- 직접 만들기: 각과 물고기 자리를 정하면 선생님이 모두 몇 마리 보이는지 알려 주고 그려 준다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return saved && typeof saved === 'object' && validAngle(saved.angle) && validSpot(saved.spot) ? { angle: saved.angle, spot: saved.spot } : { ...FIRST_DRAFT };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { angle, spot } = draft;
    $('mirrors-make-angle').textContent = fill(T.make.angle, { k: angle });
    $('mirrors-make-less').disabled = angle <= MIN_ANGLE;
    $('mirrors-make-more').disabled = angle >= MAX_ANGLE;
    for (const button of $('mirrors-make-spot').querySelectorAll('[data-spot]')) button.setAttribute('aria-pressed', String(button.dataset.spot === spot));
    // 선생님에게 묻기 전에는 진짜 물고기만 그린다
    drawBoard($('mirrors-make-board'), { ...viewOf(angle, spot, { images: made !== null }), labels: labels(angle), onAngle: (value, phase) => changeDraft({ angle: value, spot: draft.spot }, phase) });
    $('mirrors-make-result').textContent = made ? made.line : '';
    $('mirrors-make-play').disabled = madeBoard() === null;
  }

  function changeDraft(next, phase = 'end') {
    if (!validAngle(next.angle) || !validSpot(next.spot)) return;
    if (next.angle === draft.angle && next.spot === draft.spot) {
      if (phase === 'end') drawMake();
      return;
    }
    // 선생님이 따져 준 뒤에 판을 고치면, 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    const said = made !== null;
    draft = { angle: next.angle, spot: next.spot };
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 정한 각과 자리에서 보이는 물고기를 세어 알려 주고, 같은 자리에서 같은 수가 되는 각이 몇 가지인지도 말한다 */
  function solveDraft() {
    const { angle, spot } = draft;
    const n = countOf(angle, spot);
    const line = fill(T.make.answer, { k: angle, n, total: anglesFor(n, spot).length });
    made = { line };
    drawMake();
    const board = madeBoard();
    const stamp = new Date().toISOString();
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: stamp,
      endedAt: stamp,
      draft: { angle, spot },
      seen: n,
      board,
      solution: board ? solveOnce(board) : null,
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 정한 판(공책에 남기거나 풀어 볼 판): 그 자리에서 같은 수가 되는 각을 모두 찾는 판 */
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
  $('mirrors-less').addEventListener('click', () => frame.round && setAngle(frame.round.angle - STEP));
  $('mirrors-more').addEventListener('click', () => frame.round && setAngle(frame.round.angle + STEP));
  $('mirrors-spot').addEventListener('click', (event) => {
    const button = event.target.closest('[data-spot]');
    if (button) setSpot(button.dataset.spot);
  });
  $('mirrors-stop').addEventListener('click', stop);
  $('mirrors-tool').addEventListener('click', toggleTool);
  $('mirrors-make-less').addEventListener('click', () => changeDraft({ angle: draft.angle - STEP, spot: draft.spot }));
  $('mirrors-make-more').addEventListener('click', () => changeDraft({ angle: draft.angle + STEP, spot: draft.spot }));
  $('mirrors-make-spot').addEventListener('click', (event) => {
    const button = event.target.closest('[data-spot]');
    if (button) changeDraft({ angle: draft.angle, spot: button.dataset.spot });
  });
  $('mirrors-make-solve').addEventListener('click', solveDraft);
  $('mirrors-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    const start = copyBoard(board);
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: start, // 판: 맞출 것, 맞출 수, 처음 물고기 자리, 옮길 수 있는지, 처음 각
      angle: start.start, // 지금 각
      spot: start.spot, // 지금 물고기 자리
      history: [], // 바꾸기 전의 모습들 { angle, spot }. 처음으로 돌아가면 비운다(무르기가 쓴다)
      tried: [{ angle: start.start, spot: start.spot, n: countOf(start.start, start.spot) }], // 해 본 모습과 그때 보인 수 { angle, spot, n }(같은 모습은 한 번, 처음 모습부터)
      rows: start.goal === 'table' ? start.targets.map(() => null) : [], // 표 채우기: 맞출 수마다 그렇게 보인 각
      checked: [start.spot], // 어디에 두어도: 지금 각에서 본 자리들
      moveCount: 0, // 각을 바꾼 수(끌기 하나는 한 번)
      spotCount: 0, // 물고기를 옮긴 수
      undoCount: 0,
      resetCount: 0,
      toolOn: false, // 지금 "비친 거울 보기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
      stopped: false, // "여기까지 할래요"로 끝냈는가(모두 찾기)
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  };

  const validPlace = (item) => item && typeof item === 'object' && validAngle(item.angle) && validSpot(item.spot);

  /** 판의 그림만(처음 화면, 판 고르기, 공책): 처음 각에서 보이는 물고기 모두 */
  function drawSample(root, board) {
    drawBoard(root, { ...viewOf(board.start, board.spot), small: true });
  }

  return {
    id: FORMAT,
    T,
    padId: 'mirrors-pad',
    makeId: 'make-mirrors',
    // 규칙 글이 세 문장이라 판 위에 두면 판이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-mirrors-sample', blank: 'home-mirrors-blank', ask: 'home-mirrors-ask', play: 'home-mirrors-play', pick: 'home-mirrors-pick', make: 'home-mirrors-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!validAngle(saved.angle) || !validSpot(saved.spot) || (!saved.board.move && saved.spot !== saved.board.spot)) return false;
      if (!Array.isArray(saved.history) || !saved.history.every(validPlace)) return false;
      if (!Array.isArray(saved.tried) || !saved.tried.every((item) => validPlace(item) && item.n === countOf(item.angle, item.spot))) return false;
      const rowsOk = saved.board.goal === 'table' ? saved.board.targets.length : 0;
      if (!Array.isArray(saved.rows) || saved.rows.length !== rowsOk || !saved.rows.every((angle, index) => angle === null || (ANGLES.includes(angle) && countOf(angle, saved.board.spot) === saved.board.targets[index]))) return false;
      if (!Array.isArray(saved.checked) || !saved.checked.every(validSpot)) return false;
      if (![saved.moveCount, saved.spotCount, saved.undoCount, saved.resetCount, saved.toolCount].every(count)) return false;
      return [saved.toolOn, saved.toolShown, saved.stopped].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(거울 판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('mirrors-board').hidden = !on;
      $('mirrors-count').hidden = !on;
      $('mirrors-tool').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      flash = null;
      dragFrom = null;
    },
    draw,
    ended() {
      flash = null;
      dragFrom = null;
    },
    ruleLine: (round) => `${T.rules.base} ${fill(T.asks[round.board.goal], { n: round.board.targets[0] })}`,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.moveCount > 0 || round.spotCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { angle: round.angle, spot: round.spot, seen: countOf(round.angle, round.spot), tried: round.tried.length, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 보이는 물고기가 더 적은 판 */
    smaller: (round, turn) => smallerMirrors({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: true, angles: solution.angles, rows: solution.rows },
        // 질문 힌트와 "비친 거울 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 각과 물고기 자리, 그때 보인 수, 해 본 모습들, 표, 모두 찾기에서 찾은 각
        angle: round.angle,
        spot: round.spot,
        seen: countOf(round.angle, round.spot),
        tried: round.tried,
        rows: round.rows,
        found: round.board.goal === 'all' ? foundOf(round) : [],
        stopped: round.stopped === true,
        moveCount: round.moveCount,
        spotCount: round.spotCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        // 실험이라 틀린 답이 없다. 수준 맞추기는 끝까지 한 시간만 본다
        wrongCount: 0,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    /** 글자판: 나 거울 끝의 동그라미가 화살표를 맡는다 */
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample,
    drawBlank(root) {
      drawBoard(root, { ...viewOf(BLANK.angle, BLANK.spot, { images: false }), small: true });
    },
    /** 하던 판과 공책의 그림: 지금 각과 물고기 자리 */
    drawResume(root, saved) {
      drawBoard(root, { ...viewOf(saved.angle ?? saved.board.start, saved.spot ?? saved.board.spot), small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBoard(root, { ...viewOf(BLANK.angle, BLANK.spot, { images: false }), small: true });
        return;
      }
      drawSample(root, generateBoard(entry.level, entry.picture.seed).board);
    },
    showMake,
    /** 직접 만들기에서 다 정한 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
