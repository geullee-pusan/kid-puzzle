// 새 모으기: 판 화면에서 이 형식이 맡는 부분(판, 새 날리기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/birds.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 새가 있는 나무를 누르면 새 한 마리를 고르고, 점선 테두리 나무를 누르면 그리로 날아간다(첫째 걸음).
//   점선 테두리는 그리로 날았을 때 반대쪽으로 같은 거리를 날 새가 있는 나무에만 그린다. 고른 나무를 다시 누르면 내려놓는다.
// 그러면 반대쪽으로 같은 거리를 날 수 있는 새의 나무에 점선 테두리가 생기고, 그 나무를 누르면 그 새가 날아가 한 번이 끝난다(둘째 걸음).
//   첫째 걸음으로 막 날아간 새는 고를 수 없다. 날아간 길은 화살표와 칸 수로 보인다.
// 한 번을 끝냈을 때 새가 모두 한 나무에 있으면 끝난다(정해 둔 나무가 있는 판은 그 나무에 모였을 때만. 다른 나무에 모이면 그 사실만 말한다).
// 안 되는 판은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말하고 판은 그대로 이어진다
// (바뀌지 않는 값은 안 되는 판만 가려 준다. 되는 판은 실제로 모아야 끝난다). 1단계와 5단계(모두 되는 판)에는 그 단추가 없다.
// 안 되는 판을 "불가능해요"로 끝내면 "번호 더하기"를 켜서 번호의 합과, 새가 모두 한 나무에 앉을 때의 합을 보인다.
// 옮긴 횟수는 지금 길의 끝난 옮기기 수다(무른 것은 빠진다). 판 아래에는 옮긴 횟수를 늘 적는다.
// 왼쪽 칸의 "번호 더하기"를 켜면 판 아래에 새가 앉은 나무 번호의 합(덧셈식)을, 나무 번호 아래에 새가 모두 그 나무에 앉을 때의 합을 적는다.
// 무엇이 그대로인지는 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/birds.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard as madeOf, nextSeed, rungOf, solveOnce } from '../core/birds-ladder.js';
import { MAX_BIRDS, MAX_TREES, MIN_BIRDS, MIN_TREES, checkBoard, copyBoard, freeIn, gatheredTree, isGathered, partnersOf, replay, sumIfAll, sumOf, targetsOf, totalOf } from '../core/birds.js';
import { smallerBirds } from '../core/smaller.js';
import { endsClosed, fill } from '../core/text.js';
import { drawRow, rowCard } from '../ui/birds-board.js';

const FORMAT = 'birds';
const MODES = ['gather', 'count', 'mixed', 'target', 'fewest', 'made'];
/** 처음 화면과 판 고르기에 그리는 빈 판(나무 다섯 그루) */
const BLANK = { n: 5, birds: Array(5).fill(0), target: null };
/** 직접 만들기의 처음 판: 나무 다섯 그루에 한 마리씩 */
const FIRST_DRAFT = { n: 5, birds: [1, 1, 1, 1, 1], target: null };

const count = (value) => Number.isInteger(value) && value >= 0;

/** 수 뒤에 붙는 말을 고른다: 받침이 없는 수("15예요")는 '-open' 글을 쓴다 */
const ending = (table, key, number) => table[endsClosed(number) ? key : `${key}-open`];

/** 직접 만들기에서 만들던 판으로 쓸 수 있는 값인가(새가 둘보다 적어도 된다) */
function draftOk(draft) {
  if (!draft || !Number.isInteger(draft.n) || draft.n < MIN_TREES || draft.n > MAX_TREES) return false;
  return Array.isArray(draft.birds) && draft.birds.length === draft.n && draft.birds.every(count) && totalOf(draft.birds) <= MAX_BIRDS;
}

/** 걸음들 가운데 한 번 옮기기(걸음 둘)씩 묶는다 */
const pairsOf = (steps) => Array.from({ length: Math.floor(steps.length / 2) }, (_, index) => [steps[2 * index], steps[2 * index + 1]]);

/** 새가 앉은 나무 번호의 덧셈식(같은 나무의 새는 그 수만큼 적는다) */
function sumLine(birds) {
  const terms = birds.flatMap((value, tree) => Array(value).fill(tree + 1));
  return `${terms.join(' + ')} = ${sumOf(birds)}`;
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createBirds(frame) {
  const { $, log } = frame;
  let lifted = null; // 새 한 마리를 고른 나무(아직 날리지 않았다)
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판
  let tool = 'add'; // 직접 만들기에서 나무를 누르면 새를 앉히는지('add') 날려 보내는지('remove')
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const now = (round) => replay(round.board, round.trail);
  const hasImpossible = (round) => !['gather', 'fewest'].includes(round.mode);
  const hasTarget = (round) => round.board.target !== null;
  /** 끝난 안 되는 판은 까닭을 보이려고 "번호 더하기"를 켠다 */
  const sumShowing = (round, solution) => (round.done ? Boolean(solution && !solution.possible) : round.sumOn);

  /** 읽어 주는 이름 */
  const labelsFor = (n) => ({
    board: fill(T.labels.board, { n }),
    tree: (no, birds) => fill(T.labels.tree, { no, n: birds }),
  });

  /** 지금 점선 테두리로 짚을 나무들: 고른 새가 갈 수 있는 나무, 또는 둘째 새를 고를 나무 */
  function marksOf(round, state) {
    const { n } = round.board;
    if (state.pending) return partnersOf(n, replay(round.board, round.trail.slice(0, -1)).birds, state.pending);
    return lifted === null ? [] : targetsOf(n, state.birds, lifted);
  }

  // ---- 판 ----
  function draw() {
    const { round, solution } = frame;
    const { board } = round;
    const playing = !round.done;
    const state = now(round);
    const sumOn = sumShowing(round, solution);
    if (!playing) lifted = null;
    const gathered = gatheredTree(state.birds);
    drawRow($('birds-board'), {
      n: board.n,
      birds: state.birds,
      target: board.target,
      lifted,
      targets: playing ? marksOf(round, state) : [],
      fresh: state.pending ? state.pending[1] : null,
      flight: state.pending,
      sumOn,
      ring: round.done && gathered >= 0 ? gathered : null,
      labels: labelsFor(board.n),
      onTree: playing ? tapTree : undefined,
    });
    $('birds-moves').textContent = String(state.moves);
    // 판 아래의 높이가 늘 같게(판이 줄었다 늘었다 하지 않게) 자리는 두고 글만 감춘다
    $('birds-sum-line').classList.toggle('bd-off', !sumOn);
    $('birds-if-line').classList.toggle('bd-off', !sumOn);
    $('birds-sum').textContent = sumLine(state.birds);
    $('birds-status').textContent = flash ?? statusOf(round, solution, state);
    $('undo').disabled = !playing || round.trail.length === 0;
    $('reset').disabled = !playing || round.trail.length === 0;
    $('birds-maybe').hidden = !hasImpossible(round);
    $('birds-impossible').disabled = !playing;
    // 도구: 번호의 합을 적는다. 끝난 판에서는 누를 수 없다.
    $('birds-tool').textContent = T.tool[round.sumOn && playing ? 'on' : 'off'];
    $('birds-tool').setAttribute('aria-pressed', String(round.sumOn && playing));
    $('birds-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, solution, state) {
    if (round.done) {
      const gathered = gatheredTree(state.birds);
      if (gathered >= 0) return fill(T.status.done, { no: gathered + 1 });
      return solution && !solution.possible ? fill(ending(T.status, 'reason', solution.sum), { total: solution.sum }) : '';
    }
    if (state.pending) return fill(T.status.half, { n: Math.abs(state.pending[1] - state.pending[0]) });
    if (lifted !== null) return T.status.lift;
    const gathered = gatheredTree(state.birds);
    if (round.trail.length > 0 && gathered >= 0) return fill(T.status.done, { no: gathered + 1 });
    return round.trail.length === 0 ? T.status.start : '';
  }

  // ---- 새 날리기 ----
  /** 나무를 눌렀다: 새를 고르고, 점선 나무로 날리고, 둘째 새를 날린다 */
  function tapTree(tree) {
    const { round } = frame;
    if (!round || round.done) return;
    const { n } = round.board;
    const state = now(round);
    flash = null;
    if (state.pending) {
      const [from, to] = state.pending;
      const back = from - to;
      if (marksOf(round, state).includes(tree)) {
        step(tree, tree + back);
        return;
      }
      if (state.birds[tree] === 0) flash = T.status.empty;
      else if (freeIn(state.birds, state.pending, tree) === 0) flash = T.status.fresh;
      else flash = fill(T.status.far, { n: Math.abs(back) });
      draw();
      return;
    }
    if (lifted !== null && targetsOf(n, state.birds, lifted).includes(tree)) {
      step(lifted, tree);
      return;
    }
    if (lifted === tree) lifted = null;
    else if (state.birds[tree] > 0) {
      if (targetsOf(n, state.birds, tree).length > 0) lifted = tree;
      else flash = T.status.nowhere;
    } else flash = lifted === null ? T.status.empty : T.status.notarget;
    draw();
  }

  /** 새 한 마리를 날린다. 둘째 새면 한 번이 끝난다 */
  function step(from, to) {
    const { round } = frame;
    const trail = [...round.trail, [from, to]];
    if (!replay(round.board, trail).ok) return;
    lifted = null;
    round.trail = trail;
    const after = now(round);
    frame.note('step', { from, to });
    if (after.pending) {
      draw();
      frame.persist();
      return;
    }
    round.moveCount += 1;
    const gathered = gatheredTree(after.birds);
    if (gathered >= 0 && (round.board.target === null || gathered === round.board.target)) {
      round.answers.push({ t: frame.stamp(), answer: 'done', correct: true, guess: null });
      frame.note('answer', { answer: 'done', correct: true });
      frame.finish('solved');
      return;
    }
    // 정해 둔 나무가 아닌 나무에 모였으면 그 사실만 말한다
    if (gathered >= 0) {
      round.elsewhereCount += 1;
      frame.note('elsewhere', { tree: gathered });
      draw();
      frame.persist();
      frame.say(fill(T.play.elsewhere, { no: gathered + 1, f: round.board.target + 1 }));
      return;
    }
    // 지나온 모습으로 되돌아왔으면 그 사실을 알려 준다. 말은 한 판에 한 번만 한다.
    const again = seenBefore(round, after.birds);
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

  /** 이 모습이 지금 길에서 앞서 한 번을 끝냈을 때(또는 처음) 있었던 모습인가 */
  function seenBefore(round, birds) {
    const key = birds.join(',');
    for (let length = 0; length < round.trail.length; length += 2) {
      if (replay(round.board, round.trail.slice(0, length)).birds.join(',') === key) return true;
    }
    return false;
  }

  /** 무르기: 한 번의 첫째 걸음만 했으면 그 걸음을, 아니면 마지막 한 번(걸음 둘)을 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.trail.length === 0) return;
    const back = round.trail.length % 2 === 1 ? 1 : 2;
    round.trail = round.trail.slice(0, -back);
    round.undoCount += 1;
    lifted = null;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(아까도 있던 모습, 되는 판이라는 말, 다른 나무에 모였다는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.trail.length === 0) return;
    round.trail = [];
    round.resetCount += 1;
    lifted = null;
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
    lifted = null;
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
    if (hasTarget(round)) frame.say(fill(T.play['possible-press-target'], { no: round.board.target + 1 }));
    else frame.say(round.moveCount === 0 ? T.play['possible-press-untried'] : T.play['possible-press']);
  }

  // ---- 번호 더하기 ----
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
    if (round.answers.at(-1)?.answer === 'impossible') {
      parts.push(round.moveCount > 0 ? fill(T.right['impossible-tried'], { k: round.moveCount }) : T.right['impossible-untried']);
      parts.push(fill(ending(T.right, 'reason', solution.sum), { total: solution.sum }));
      if (hasTarget(round)) {
        const no = round.board.target + 1;
        const n = sumIfAll(round.board.birds, round.board.target);
        parts.push(fill(ending(T.right, 'reason-target', n), { k: solution.total, no, n }));
      }
      return parts;
    }
    const back = round.undoCount + round.resetCount;
    const { moves, birds } = now(round);
    parts.push(fill(T.right[back === 0 ? 'done-clean' : 'done-back'], { no: gatheredTree(birds) + 1, k: moves, n: back }));
    if (round.impossibleCount > 0) parts.push(T.right['after-press']);
    if (moves > solution.min) parts.push(T.right.fewer);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 풀이: 되는 판은 가장 적게 옮기는 차례를 한 장씩(그 장에서 다음에 날 두 새는 화살표), 안 되는 판은 "번호 더하기"를 켠 판 */
  function solutionPages(round, solution) {
    const { board } = round;
    if (!solution.possible) {
      const total = solution.sum;
      const say = hasTarget(round) ? fill(T.solution['impossible-target'], { no: board.target + 1, total }) : fill(T.solution.impossible, { total });
      return [{ say, nodes: [rowOf([rowCard({ ...board, sumOn: true }, fill(ending(T.solution, 'reason-note', total), { total }), { big: true })])] }];
    }
    const moves = pairsOf(solution.steps);
    const cards = [];
    let birds = board.birds.slice();
    moves.forEach((pair, index) => {
      cards.push(rowCard({ n: board.n, birds, target: board.target, arrows: pair }, index === 0 ? T.solution.start : fill(T.solution.step, { no: index })));
      birds = replay({ n: board.n, birds, target: null }, pair).birds;
    });
    cards.push(rowCard({ n: board.n, birds, target: board.target, ring: solution.tree }, fill(T.solution.step, { no: moves.length })));
    return [{ say: fill(T.solution.possible, { k: solution.min, no: solution.tree + 1 }), nodes: [rowOf(cards)] }];
  }

  /** "왜 그럴까?": 합을 적어 가다 그대로인 것을 알아챈다 → 한 새가 커진 만큼 다른 새가 작아진다 → 모은 모습의 합 → 되는 판은 직접 모아 본다 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        // 새가 읽히게 한 줄에 두 장씩 크게 그린다
        return [rowOf(slide.figures.map((item) => rowCard({ n: item.n, birds: item.birds, target: null, arrows: item.arrows ?? [], sumOn: item.sumOn === true, ring: item.ring ?? null }, item.note, { mid: true })))];
      },
    }));
  }

  // ---- 직접 만들기: 나무 수를 정하고 나무를 눌러 새를 앉히거나 날려 보낸다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? madeOf(saved.n, saved.birds) : copyBoard(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { n, birds } = draft;
    const total = totalOf(birds);
    $('birds-make-n').textContent = fill(T.make.size, { n });
    $('birds-make-fewer').disabled = n <= MIN_TREES;
    $('birds-make-more').disabled = n >= MAX_TREES;
    $('birds-make-clear').disabled = total === 0;
    for (const button of $('birds-make-tool').querySelectorAll('[data-tool]')) button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
    drawRow($('birds-make-board'), { n, birds, sumOn: made?.sumOn ?? false, ring: made?.ring ?? null, labels: labelsFor(n), onTree: tapDraft });
    $('birds-make-result').textContent = made ? made.line : '';
    $('birds-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('birds-make-play').disabled = madeBoard() === null;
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

  function tapDraft(tree) {
    const birds = draft.birds.slice();
    if (tool === 'remove') {
      if (birds[tree] === 0) return;
      birds[tree] -= 1;
    } else {
      if (totalOf(birds) >= MAX_BIRDS) {
        frame.talkers.make.say(fill(T.make.full, { n: MAX_BIRDS }));
        return;
      }
      birds[tree] += 1;
    }
    changeDraft(madeOf(draft.n, birds));
  }

  /** 나무 수를 바꾼다. 남는 나무의 새는 그대로 두고, 없어지는 나무의 새는 뺀다. 새 나무는 비어 있다 */
  function resize(n) {
    if (n < MIN_TREES || n > MAX_TREES) return;
    changeDraft(madeOf(n, Array.from({ length: n }, (_, tree) => draft.birds[tree] ?? 0)));
  }

  function pickTool(next) {
    tool = next;
    drawMake();
  }

  /** 아이가 만든 판을 풀이 프로그램으로 풀어서 알려 준다. 되면 모일 나무에 굵은 테두리를, 안 되면 "번호 더하기"를 켠 판을 그린다 */
  function solveDraft() {
    const board = madeOf(draft.n, draft.birds);
    if (totalOf(board.birds) < MIN_BIRDS) {
      made = { line: T.make.few, node: null };
      drawMake();
      frame.talkers.make.say(T.make.few);
      return;
    }
    if (isGathered(board.birds)) {
      made = { line: T.make.done, node: null };
      drawMake();
      frame.talkers.make.say(T.make.done);
      return;
    }
    const result = solveOnce(board);
    if (result.possible) {
      const ring = result.tree;
      made = { line: fill(T.make.possible, { no: ring + 1, k: result.min }), node: rowCard({ ...board, ring }, T.make['picture-possible']), ring };
    } else {
      const total = result.sum;
      made = { line: fill(T.make.impossible, { total, k: result.total }), node: rowCard({ ...board, sumOn: true }, fill(ending(T.make, 'picture-impossible', total), { total })), sumOn: true };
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
      solution: { possible: result.possible, min: result.min, tree: result.tree, sum: result.sum, total: result.total, other: result.other },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 새가 둘보다 적거나 이미 모두 한 나무에 있으면 null */
  function madeBoard() {
    if (!draft || checkBoard(draft) !== null || isGathered(draft.birds)) return null;
    return madeOf(draft.n, draft.birds);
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
  $('birds-impossible').addEventListener('click', sayImpossible);
  $('birds-tool').addEventListener('click', toggleSum);
  $('birds-make-fewer').addEventListener('click', () => resize(draft.n - 1));
  $('birds-make-more').addEventListener('click', () => resize(draft.n + 1));
  for (const button of $('birds-make-tool').querySelectorAll('[data-tool]')) button.addEventListener('click', () => pickTool(button.dataset.tool));
  $('birds-make-clear').addEventListener('click', () => changeDraft(madeOf(draft.n, draft.birds.map(() => 0))));
  $('birds-make-solve').addEventListener('click', solveDraft);
  $('birds-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 나무 수, 나무마다 새의 수, 정해 둔 나무
      trail: [], // 처음 모습에서 지금까지 날린 걸음([나간 나무, 들어간 나무]). 걸음 둘이 한 번이다
      moveCount: 0, // 이 판에서 끝낸 옮기기의 수(무르고 되돌리기 전의 것까지 모두)
      undoCount: 0,
      resetCount: 0,
      loopCount: 0, // 지나온 모습으로 돌아온 수
      loopSaid: false,
      elsewhereCount: 0, // 정해 둔 나무가 아닌 나무에 모인 수
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요")
      sumOn: false, // 지금 "번호 더하기"를 켜 두었는가
      sumShown: false, // 한 번이라도 켰는가
      sumCount: 0, // 켠 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && saved.board.target === null;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode && (saved.mode === 'target') === (saved.board.target !== null);
  };

  return {
    id: FORMAT,
    T,
    padId: 'birds-pad',
    makeId: 'make-birds',
    // 규칙 글이 세 줄이라 판 위에 두면 나무와 새가 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-birds-sample', blank: 'home-birds-blank', ask: 'home-birds-ask', play: 'home-birds-play', pick: 'home-birds-pick', make: 'home-birds-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!replay(saved.board, saved.trail).ok) return false;
      if (![saved.moveCount, saved.undoCount, saved.resetCount, saved.loopCount, saved.elsewhereCount, saved.impossibleCount, saved.wrongCount, saved.sumCount].every(count)) return false;
      return [saved.loopSaid, saved.sumOn, saved.sumShown].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('birds-board').hidden = !on;
      $('birds-count').hidden = !on;
      $('birds-tool').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      lifted = null;
      flash = null;
    },
    draw,
    ended() {
      lifted = null;
      flash = null;
    },
    ruleLine(round) {
      if (hasTarget(round)) return `${T.rules.move} ${fill(T.asks.target, { no: round.board.target + 1 })}`;
      if (round.mode === 'fewest') return `${T.rules.move} ${T.asks.fewest}`;
      return `${T.rules.move} ${T.asks[hasImpossible(round) ? 'maybe' : 'gather']}`;
    },
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.trail.length > 0 || round.moveCount > 0 || round.sumCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const state = now(round);
      return { birds: state.birds.join(','), moves: state.moves, pending: state.pending, lifted, sumOn: round.sumOn };
    },
    /** 이 판보다 작은 판: 나무가 적거나 새가 적은 같은 종류의 판(안 되는 판에서는 안 되는 작은 판도) */
    smaller: (round, turn) => smallerBirds({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const state = now(round);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, min: solution.min, tree: solution.tree, sum: solution.sum, total: solution.total, other: solution.other },
        // 질문 힌트와 "번호 더하기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.sumShown ? 1 : 0),
        sumShown: round.sumShown,
        sumCount: round.sumCount,
        // 판을 떠날 때의 길과 모습
        trail: round.trail,
        birds: state.birds.join(','),
        count: state.moves,
        moveCount: round.moveCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        loopCount: round.loopCount,
        elsewhereCount: round.elsewhereCount,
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
    /** 글자판: 나무는 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다). Escape는 고른 새를 내려놓는다 */
    onKey(event) {
      if ($('birds-pad').hidden || event.key !== 'Escape' || lifted === null) return;
      lifted = null;
      draw();
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawRow(root, { n: board.n, birds: board.birds, target: board.target, small: true });
    },
    drawBlank(root) {
      drawRow(root, { ...BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 모습 */
    drawResume(root, saved) {
      drawRow(root, { n: saved.board.n, birds: replay(saved.board, saved.trail).birds, target: saved.board.target, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawRow(root, { ...BLANK, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawRow(root, { n: board.n, birds: board.birds, target: board.target, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
