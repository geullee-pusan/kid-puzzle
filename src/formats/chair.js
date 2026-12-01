// 의자 돌리기: 판 화면에서 이 형식이 맡는 부분(방, 의자 돌리기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/chair.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 의자 귀퉁이의 동그라미를 누르면 그 귀퉁이가 축이 되고, 그 귀퉁이로 돌릴 수 있는 곳(옆 칸 둘)에 흐린 점선 의자와 굽은 화살표가 생긴다.
//   흐린 의자를 누르거나 오른쪽 칸의 "시계 방향으로 돌리기", "반대 방향으로 돌리기"를 누르면 의자가 그 귀퉁이를 축으로 돌아간다.
//   벽이나 상자 칸에는 흐린 의자를 그리지 않고 그 사실을 판 아래에 적는다. 고른 귀퉁이를 다시 누르면 고르지 않은 것이 된다.
//   돌린 의자는 축 귀퉁이를 중심으로 짧게 돌아 들어온다(CSS. 다음에 무엇을 누르면 바로 끝난다).
// 의자가 점선 자리(칸과 등받이 쪽이 모두 같게)에 놓이면 끝난다.
//   가장 적게 돌리기(5단계)와 직접 만든 판은 기록 깨기다. 가장 적은 횟수로 놓으면 끝나고, 더 많이 돌려 놓으면 틀렸다고 하지 않고
//   횟수를 말한 뒤 더 적게 돌릴 수 있을지 묻는다. 판 아래에 가장 적게 돌린 횟수를 적고, "여기까지 할래요"로 끝낼 수 있다.
// 안 되는 판은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말하고 판은 그대로 이어진다
//   (바뀌지 않는 짝은 안 되는 판만 가려 준다. 되는 판은 실제로 놓아야 끝난다). 1단계와 5단계(모두 되는 판)에는 그 단추가 없다.
// 안 되는 판을 "불가능해요"로 끝내면, 짝이 다른 판은 바닥 칠하기를 켜고, 상자가 막은 판은 의자가 갈 수 있는 칸에 점을 찍는다.
// 왼쪽 칸의 "바닥 칠하기"를 켜면 바닥을 두 색(동그라미 칸, 세모 칸)으로 칠하고 판 아래에 의자와 점선 자리의 칸 모양과 등받이 갈래를 적는다.
//   될지 안 될지, 무엇이 그대로인지는 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/chair.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, solveOnce } from '../core/chair-ladder.js';
import { CCW, CW, MAX_SIDE, MIN_SIDE, SPINS, areaOf, cellOf, checkBoard, colourOf, copyBoard, kindOf, landing, replay, samePose, xyOf } from '../core/chair.js';
import { smallerChair } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { drawRoom, roomCard } from '../ui/chair-board.js';

const FORMAT = 'chair';
const MODES = ['turn', 'next', 'far', 'boxes', 'fewest', 'made'];
/** 처음 화면과 판 고르기에 그리는 빈 방 */
const BLANK = { w: 4, h: 3, boxes: [] };
/** 직접 만들기의 처음 판: 바로 옆 칸에 같은 방향 */
const FIRST_DRAFT = { w: 4, h: 3, boxes: [], start: { cell: 0, face: 0 }, target: { cell: 1, face: 0 } };

const count = (value) => Number.isInteger(value) && value >= 0;

/** 칸의 모양과 등받이 갈래를 이은 말(예: 동그라미 칸, 등받이 가로) */
const pairName = (w, pose) => T.pair[colourOf(w, pose.cell) * 2 + kindOf(pose.face)];

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createChair(frame) {
  const { $, log } = frame;
  let pivot = null; // 고른 귀퉁이(아직 돌리지 않았다)
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let turned = null; // 방금 돌린 것 { corner, spin }. 그림이 돌아 들어오는 움직임을 보인다. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판
  let tool = 'box'; // 직접 만들기에서 칸을 누르면 상자('box'), 의자('chair'), 점선 자리('target') 가운데 무엇을 놓는지
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const now = (round) => replay(round.board, round.trail).pose;
  const hasImpossible = (round) => !['turn', 'fewest'].includes(round.mode);
  /** 기록 깨기 판(가장 적게 돌리기, 직접 만든 판) */
  const isRecord = (round) => round.mode === 'fewest' || round.mode === 'made';

  /** 끝난 안 되는 판은 까닭을 보인다: 짝이 다른 판은 바닥 칠하기, 상자가 막은 판은 갈 수 있는 칸의 점 */
  const shownReason = (round, solution) => (round.done && solution && !solution.possible ? solution.reason : null);
  const colourShowing = (round, solution) => (round.done ? shownReason(round, solution) === 'colour' : round.colourOn);

  /** 읽어 주는 이름 */
  const labelsFor = (board) => ({
    board: fill(T.labels.board, { n: board.w, k: board.h }),
    corner: (corner) => T.labels.corners[corner],
    ghost: (spin) => (spin === CW ? T.labels.cw : T.labels.ccw),
    cell: (cell) => fill(T.labels.cell, { no: cell + 1 }),
  });

  /** 고른 귀퉁이로 돌릴 수 있는 곳 */
  function ghostsOf(board, pose) {
    if (pivot === null) return [];
    return SPINS.map((spin) => ({ spin, pose: landing(board, pose, pivot, spin) })).filter((item) => item.pose !== null);
  }

  // ---- 판 ----
  function draw() {
    const { round, solution } = frame;
    const { board } = round;
    const playing = !round.done;
    if (!playing) pivot = null;
    const pose = now(round);
    const colour = colourShowing(round, solution);
    const reason = shownReason(round, solution);
    const ghosts = playing ? ghostsOf(board, pose) : [];
    drawRoom($('chair-board'), {
      w: board.w,
      h: board.h,
      boxes: board.boxes,
      chair: pose,
      target: board.target,
      colour,
      pivot,
      ghosts,
      turned,
      dots: reason === 'walled' || reason === 'stuck' ? [...areaOf(board, board.start.cell)] : [],
      labels: labelsFor(board),
      onCorner: playing ? tapCorner : undefined,
      onGhost: playing ? spinChair : undefined,
    });
    $('chair-moves').textContent = String(round.trail.length);
    // 판 아래의 높이가 늘 같게(판이 줄었다 늘었다 하지 않게) 자리는 두고 글만 감춘다
    $('chair-pair-line').classList.toggle('cr-off', !colour);
    $('chair-goal-line').classList.toggle('cr-off', !colour);
    $('chair-pair').textContent = pairName(board.w, pose);
    $('chair-goal').textContent = pairName(board.w, board.target);
    $('chair-best-line').hidden = !(isRecord(round) && round.best !== null);
    $('chair-best').textContent = round.best === null ? '' : String(round.best);
    $('chair-status').textContent = flash ?? statusOf(round, solution, pose, ghosts);
    $('undo').disabled = !playing || round.trail.length === 0;
    $('reset').disabled = !playing || round.trail.length === 0;
    $('chair-cw').disabled = !playing || !ghosts.some((item) => item.spin === CW);
    $('chair-ccw').disabled = !playing || !ghosts.some((item) => item.spin === CCW);
    $('chair-maybe').hidden = !hasImpossible(round);
    $('chair-impossible').disabled = !playing;
    $('chair-stop').hidden = !(playing && isRecord(round) && round.best !== null);
    // 도구: 바닥을 칠한다. 끝난 판에서는 누를 수 없다.
    $('chair-tool').textContent = T.tool[round.colourOn && playing ? 'on' : 'off'];
    $('chair-tool').setAttribute('aria-pressed', String(round.colourOn && playing));
    $('chair-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, solution, pose, ghosts) {
    const reason = shownReason(round, solution);
    if (reason === 'colour') return T.status.colour;
    if (reason === 'walled' || reason === 'stuck') return T.status.walled;
    if (samePose(pose, round.board.target) && round.trail.length > 0) return T.status.done;
    if (pivot !== null) return ghosts.length === 2 ? T.status.picked : ghosts.length === 1 ? T.status['picked-one'] : T.status['picked-none'];
    if (round.trail.length === 0) return T.status.start;
    if (pose.cell === round.board.target.cell) return T.status['cell-only'];
    return fill(T.status.turned, { face: T.faces[pose.face] });
  }

  // ---- 의자 돌리기 ----
  /** 귀퉁이를 눌렀다: 축으로 고르거나, 고른 귀퉁이를 다시 누르면 내려놓는다 */
  function tapCorner(corner) {
    const { round } = frame;
    if (!round || round.done) return;
    flash = null;
    turned = null;
    pivot = pivot === corner ? null : corner;
    draw();
  }

  /** 고른 귀퉁이를 축으로 그쪽으로 돌린다 */
  function spinChair(spin) {
    const { round } = frame;
    if (!round || round.done || pivot === null) return;
    flash = null;
    turned = null;
    const corner = pivot;
    if (!landing(round.board, now(round), corner, spin)) {
      flash = T.status.blocked;
      draw();
      return;
    }
    pivot = null;
    round.trail = [...round.trail, [corner, spin]];
    round.moveCount += 1;
    turned = { corner, spin };
    frame.note('turn', { corner, spin });
    const pose = now(round);
    if (samePose(pose, round.board.target)) {
      arrive();
      return;
    }
    // 지나온 자리로 되돌아왔으면 그 사실을 알려 준다. 말은 한 판에 한 번만 한다.
    const again = seenBefore(round, pose);
    if (again) {
      round.loopCount += 1;
      frame.note('loop');
    }
    draw();
    frame.persist();
    if (again && !round.loopSaid) {
      round.loopSaid = true;
      frame.say(T.play.loop);
    }
  }

  /** 점선 자리에 놓였다. 기록 깨기 판이 아니면 끝난다. 그 판은 가장 적은 횟수면 끝나고, 아니면 더 적게 돌려 볼지 묻는다 */
  function arrive() {
    const { round, solution } = frame;
    const k = round.trail.length;
    const before = round.best;
    if (!isRecord(round)) {
      round.answers.push({ t: frame.stamp(), answer: 'done', correct: true, guess: null });
      frame.note('answer', { answer: 'done', correct: true });
      frame.finish('solved');
      return;
    }
    round.completions.push(k);
    if (before === null || k < before) round.best = k;
    const fewest = k === solution.min;
    const guess = fewest ? null : 'more-than-fewest';
    round.answers.push({ t: frame.stamp(), answer: `done:${k}`, correct: fewest, guess });
    frame.note('answer', { answer: `done:${k}`, correct: fewest, guess });
    if (fewest) {
      frame.finish('solved');
      return;
    }
    // 틀렸다고 하지 않는다. 횟수를 말하고 더 적게 돌릴 수 있을지 묻는다. 가장 적은 횟수는 말하지 않는다.
    round.wrongCount += 1;
    draw();
    frame.persist();
    if (before !== null && k === before) frame.say(fill(T.play.same, { k }));
    else frame.say(fill(before !== null && k < before ? T.play['fewer-up'] : T.play.fewer, { k }));
  }

  /** 이 자리가 지금 길에서 앞서(또는 처음에) 있었던 자리인가 */
  function seenBefore(round, pose) {
    for (let length = 0; length < round.trail.length; length++) {
      if (samePose(replay(round.board, round.trail.slice(0, length)).pose, pose)) return true;
    }
    return false;
  }

  /** 무르기: 마지막 한 번을 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.trail.length === 0) return;
    round.trail = round.trail.slice(0, -1);
    round.undoCount += 1;
    pivot = null;
    flash = null;
    turned = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 자리에 한 말(아까도 있던 자리, 되는 판이라는 말, 몇 번에 놓았다는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.trail.length === 0) return;
    round.trail = [];
    round.resetCount += 1;
    pivot = null;
    flash = null;
    turned = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  /** "불가능해요". 되는 판이면 틀렸다고 하지 않고 되는 판이라는 사실만 말한다. 판은 그대로 이어진다. */
  function sayImpossible() {
    const { round, solution } = frame;
    if (!round || round.done || !hasImpossible(round)) return;
    pivot = null;
    turned = null;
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
    frame.say(round.moveCount === 0 ? T.play['possible-press-untried'] : T.play['possible-press']);
  }

  /** 기록 깨기 판에서 "여기까지 할래요": 지금까지 가장 적게 돌린 것으로 판을 끝낸다. 이것도 끝까지 한 판이다 */
  function stop() {
    const { round } = frame;
    if (!round || round.done || !isRecord(round) || round.best === null) return;
    round.stopped = true;
    frame.note('stop-here', { best: round.best });
    frame.finish('solved');
  }

  // ---- 바닥 칠하기 ----
  function toggleColour() {
    const { round } = frame;
    if (!round || round.done) return;
    round.colourOn = !round.colourOn;
    if (round.colourOn) {
      round.colourShown = true;
      round.colourCount += 1;
    }
    flash = null;
    turned = null;
    frame.note('colour-tool', { on: round.colourOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function reasonLines(board, solution) {
    if (solution.reason === 'colour') return [fill(T.right['reason-start'], { face: pairName(board.w, board.start) }), fill(T.right['reason-target'], { face: pairName(board.w, board.target) })];
    return [T.right[solution.reason === 'stuck' ? 'reason-stuck' : 'reason-walled']];
  }

  function rightLine(round, solution) {
    if (round.answers.at(-1)?.answer === 'impossible') {
      return [round.moveCount > 0 ? fill(T.right['impossible-tried'], { k: round.moveCount }) : T.right['impossible-untried'], ...reasonLines(round.board, solution)];
    }
    if (isRecord(round)) {
      if (round.stopped) return [fill(T.right.stopped, { k: round.best })];
      const parts = [fill(T.right.fewest, { k: solution.min })];
      if (round.completions.length > 1) parts.push(fill(T.right['fewest-after'], { n: round.completions[0] }));
      if (round.impossibleCount > 0) parts.push(T.right['after-press']);
      return parts;
    }
    const back = round.undoCount + round.resetCount;
    const k = round.trail.length;
    const parts = [fill(T.right[back === 0 ? 'done-clean' : 'done-back'], { k, n: back })];
    parts.push(k === solution.min ? T.right.least : T.right.fewer);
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

  /** 안 되는 판의 그림: 짝이 다른 판은 바닥을 칠한 방, 상자가 막은 판은 의자가 갈 수 있는 칸에 점 */
  function reasonCard(board, solution, notes) {
    const view = { w: board.w, h: board.h, boxes: board.boxes, chair: board.start, target: board.target };
    if (solution.reason === 'colour') return roomCard({ ...view, colour: true }, notes.colour, { big: true });
    return roomCard({ ...view, dots: [...areaOf(board, board.start.cell)] }, notes.walled, { big: true });
  }

  /** 풀이: 되는 판은 가장 적게 돌리는 차례를 한 장씩(그 장에서 다음에 돌리는 귀퉁이와 화살표), 안 되는 판은 까닭을 보이는 방 */
  function solutionPages(round, solution) {
    const { board } = round;
    if (!solution.possible) {
      const say = [T.solution.impossible, ...(solution.reason === 'colour' ? reasonLines(board, solution) : [T.solution.walled])].join(' ');
      return [{ say, nodes: [rowOf([reasonCard(board, solution, { colour: T.solution['colour-note'], walled: T.solution['walled-note'] })])] }];
    }
    const cards = [];
    let pose = board.start;
    const view = { w: board.w, h: board.h, boxes: board.boxes, target: board.target };
    solution.path.forEach((move, index) => {
      cards.push(roomCard({ ...view, chair: pose, arrows: [move] }, index === 0 ? T.solution.start : fill(T.solution.step, { no: index })));
      pose = landing(board, pose, move[0], move[1]);
    });
    cards.push(roomCard({ ...view, chair: pose, rings: [pose.cell] }, fill(T.solution.step, { no: solution.path.length })));
    return [{ say: fill(T.solution.possible, { k: solution.min }), nodes: [rowOf(cards)] }];
  }

  /** "왜 그럴까?": 옆 칸에 같은 방향으로 놓으려다 막힌다 → 바닥을 칠하니 색과 등받이가 함께 바뀐다 → 짝이 그대로 → 짝이 맞아도 안 되는 방과 되는 방 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const many = slide.figures.length >= 3;
        return [
          rowOf(
            slide.figures.map((item) =>
              roomCard(
                { w: item.w, h: item.h, boxes: item.boxes, chair: item.chair, target: item.target ?? null, colour: item.colour === true, arrows: item.arrows ?? [], dots: item.dots ?? [], rings: item.rings ?? [] },
                item.note,
                many ? {} : { mid: true },
              ),
            ),
          ),
        ];
      },
    }));
  }

  // ---- 직접 만들기: 방의 크기를 정하고 칸을 눌러 상자, 의자, 점선 자리를 놓는다 ----
  function draftOk(saved) {
    if (!saved || typeof saved !== 'object') return false;
    return checkBoard(saved) === null;
  }

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? copyBoard(saved) : copyBoard(FIRST_DRAFT);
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
    $('chair-make-w').textContent = fill(T.make.size, { n: w });
    $('chair-make-h').textContent = fill(T.make.size, { n: h });
    $('chair-make-w-fewer').disabled = w <= MIN_SIDE || w * h <= 2;
    $('chair-make-w-more').disabled = w >= MAX_SIDE;
    $('chair-make-h-fewer').disabled = h <= MIN_SIDE || w * h <= 2;
    $('chair-make-h-more').disabled = h >= MAX_SIDE;
    $('chair-make-clear').disabled = draft.boxes.length === 0;
    for (const button of $('chair-make-tool').querySelectorAll('[data-tool]')) button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
    drawRoom($('chair-make-board'), {
      w,
      h,
      boxes: draft.boxes,
      chair: draft.start,
      target: draft.target,
      colour: made?.colour ?? false,
      dots: made?.dots ?? [],
      labels: labelsFor(draft),
      onCell: tapDraft,
    });
    $('chair-make-result').textContent = made ? made.line : '';
    $('chair-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('chair-make-play').disabled = madeBoard() === null;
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

  /** 칸을 눌렀다: 상자를 놓거나 빼고, 의자나 점선 자리를 옮기거나(같은 칸이면) 시계 방향으로 돌린다 */
  function tapDraft(cell) {
    const next = copyBoard(draft);
    if (tool === 'box') {
      if (cell === next.start.cell || cell === next.target.cell) {
        frame.talkers.make.say(T.make['on-chair']);
        return;
      }
      next.boxes = next.boxes.includes(cell) ? next.boxes.filter((item) => item !== cell) : [...next.boxes, cell].sort((a, b) => a - b);
    } else {
      const key = tool === 'chair' ? 'start' : 'target';
      const pose = next[key];
      if (pose.cell === cell) pose.face = (pose.face + 1) % 4;
      else {
        pose.cell = cell;
        next.boxes = next.boxes.filter((item) => item !== cell);
      }
    }
    changeDraft(next);
  }

  /** 방의 크기를 바꾼다. 남는 칸의 상자는 그대로 두고, 의자와 점선 자리는 방 안으로 당긴다 */
  function resize(w, h) {
    if (w < MIN_SIDE || w > MAX_SIDE || h < MIN_SIDE || h > MAX_SIDE || w * h < 2) return;
    const move = (pose) => {
      const [x, y] = xyOf(draft.w, pose.cell);
      return { cell: cellOf(w, Math.min(x, w - 1), Math.min(y, h - 1)), face: pose.face };
    };
    const start = move(draft.start);
    const target = move(draft.target);
    const boxes = draft.boxes
      .map((cell) => xyOf(draft.w, cell))
      .filter(([x, y]) => x < w && y < h)
      .map(([x, y]) => cellOf(w, x, y))
      .filter((cell) => cell !== start.cell && cell !== target.cell)
      .sort((a, b) => a - b);
    changeDraft({ w, h, boxes, start, target });
  }

  function pickTool(next) {
    tool = next;
    drawMake();
  }

  /** 아이가 만든 판을 풀이 프로그램으로 풀어서 알려 준다. 되면 가장 적은 횟수, 안 되면 바닥을 칠해서 까닭이 보이는지 말한다 */
  function solveDraft() {
    const board = copyBoard(draft);
    if (samePose(board.start, board.target)) {
      made = { line: T.make.same, node: null };
      drawMake();
      frame.talkers.make.say(T.make.same);
      return;
    }
    const result = solveOnce(board);
    const view = { w: board.w, h: board.h, boxes: board.boxes, chair: board.start, target: board.target };
    if (result.possible) {
      made = { line: fill(T.make.possible, { k: result.min }), node: roomCard({ ...view, arrows: [result.path[0]] }, fill(T.make['picture-possible'], { k: result.min })) };
    } else if (result.reason === 'colour') {
      made = { line: T.make.colour, node: roomCard({ ...view, colour: true }, T.make['picture-colour']), colour: true };
    } else {
      const dots = [...areaOf(board, board.start.cell)];
      made = { line: T.make[result.reason], node: roomCard({ ...view, dots }, T.make['picture-walled']), dots };
    }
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
      solution: { possible: result.possible, min: result.min, reason: result.reason, path: result.path },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 의자가 벌써 점선 자리에 있으면 null */
  function madeBoard() {
    if (!draft || checkBoard(draft) !== null || samePose(draft.start, draft.target)) return null;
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
  $('chair-cw').addEventListener('click', () => spinChair(CW));
  $('chair-ccw').addEventListener('click', () => spinChair(CCW));
  $('chair-impossible').addEventListener('click', sayImpossible);
  $('chair-stop').addEventListener('click', stop);
  $('chair-tool').addEventListener('click', toggleColour);
  $('chair-make-w-fewer').addEventListener('click', () => resize(draft.w - 1, draft.h));
  $('chair-make-w-more').addEventListener('click', () => resize(draft.w + 1, draft.h));
  $('chair-make-h-fewer').addEventListener('click', () => resize(draft.w, draft.h - 1));
  $('chair-make-h-more').addEventListener('click', () => resize(draft.w, draft.h + 1));
  for (const button of $('chair-make-tool').querySelectorAll('[data-tool]')) button.addEventListener('click', () => pickTool(button.dataset.tool));
  $('chair-make-clear').addEventListener('click', () => changeDraft({ ...copyBoard(draft), boxes: [] }));
  $('chair-make-solve').addEventListener('click', solveDraft);
  $('chair-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 방의 크기, 상자, 처음 의자, 점선 자리
      trail: [], // 처음 자리에서 지금까지 돌린 것([귀퉁이, 돌리는 쪽])
      moveCount: 0, // 이 판에서 돌린 수(무르고 되돌리기 전의 것까지 모두)
      undoCount: 0,
      resetCount: 0,
      loopCount: 0, // 지나온 자리로 돌아온 수
      loopSaid: false,
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요", 기록 깨기 판에서 가장 적은 횟수보다 많이 돌려 놓은 수)
      colourOn: false, // 지금 "바닥 칠하기"를 켜 두었는가
      colourShown: false, // 한 번이라도 켰는가
      colourCount: 0, // 켠 수
      best: null, // 기록 깨기 판에서 지금까지 가장 적게 돌려 놓은 횟수
      completions: [], // 기록 깨기 판에서 점선 자리에 놓을 때마다의 횟수
      stopped: false, // "여기까지 할래요"로 끝냈는가
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  };

  return {
    id: FORMAT,
    T,
    padId: 'chair-pad',
    makeId: 'make-chair',
    // 규칙 글이 두 줄이라 판 위에 두면 방이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 방을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-chair-sample', blank: 'home-chair-blank', ask: 'home-chair-ask', play: 'home-chair-play', pick: 'home-chair-pick', make: 'home-chair-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (samePose(saved.board.start, saved.board.target) || !replay(saved.board, saved.trail).ok) return false;
      if (![saved.moveCount, saved.undoCount, saved.resetCount, saved.loopCount, saved.impossibleCount, saved.wrongCount, saved.colourCount].every(count)) return false;
      if (!(saved.best === null || count(saved.best)) || !Array.isArray(saved.completions) || !saved.completions.every(count)) return false;
      return [saved.loopSaid, saved.colourOn, saved.colourShown, saved.stopped].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('chair-board').hidden = !on;
      $('chair-count').hidden = !on;
      $('chair-tool').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      pivot = null;
      flash = null;
      turned = null;
    },
    draw,
    ended() {
      pivot = null;
      flash = null;
    },
    ruleLine(round) {
      if (round.mode === 'turn') return `${T.rules.move} ${T.asks.turn}`;
      if (round.mode === 'fewest') return `${T.rules.move} ${T.asks.fewest}`;
      return `${T.rules.move} ${T.asks.maybe}`;
    },
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.trail.length > 0 || round.moveCount > 0 || round.colourCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const pose = now(round);
      return { cell: pose.cell, face: pose.face, moves: round.trail.length, pivot, colourOn: round.colourOn, best: round.best };
    },
    /** 이 판보다 작은 판: 방이 더 작은 같은 종류의 판(안 되는 판에서는 같은 까닭으로 안 되는 작은 판도) */
    smaller: (round, turn) => smallerChair({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const pose = now(round);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, min: solution.min, reason: solution.reason, path: solution.path },
        // 질문 힌트와 "바닥 칠하기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.colourShown ? 1 : 0),
        colourShown: round.colourShown,
        colourCount: round.colourCount,
        // 판을 떠날 때의 길과 자리
        trail: round.trail,
        pose: { cell: pose.cell, face: pose.face },
        count: round.trail.length,
        completions: round.completions,
        best: round.best,
        fewest: isRecord(round) && round.best !== null && round.stopped !== true && round.best === solution.min,
        stopped: round.stopped === true,
        moveCount: round.moveCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        loopCount: round.loopCount,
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
    /** 글자판: 귀퉁이와 흐린 의자는 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다). Escape는 고른 귀퉁이를 내려놓는다 */
    onKey(event) {
      if ($('chair-pad').hidden || event.key !== 'Escape' || pivot === null) return;
      pivot = null;
      draw();
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawRoom(root, { w: board.w, h: board.h, boxes: board.boxes, chair: board.start, target: board.target, small: true });
    },
    drawBlank(root) {
      drawRoom(root, { ...BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 자리 */
    drawResume(root, saved) {
      const { board } = saved;
      drawRoom(root, { w: board.w, h: board.h, boxes: board.boxes, chair: replay(board, saved.trail ?? []).pose, target: board.target, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawRoom(root, { ...BLANK, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawRoom(root, { w: board.w, h: board.h, boxes: board.boxes, chair: board.start, target: board.target, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
    /** 가장 좋은 기록(공책에 저절로 남는다). 기록 깨기 판에서 한 번도 점선 자리에 놓지 않았으면 null. 적을수록 좋은 기록이다 */
    bestOf: (round) => (!isRecord(round) || round.best === null ? null : { value: -round.best, name: fill(T.notebook.best, { k: round.best }) }),
  };
}
