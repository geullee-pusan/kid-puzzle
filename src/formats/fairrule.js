// 공평한 규칙 만들기: 판 화면에서 이 형식이 맡는 부분(나올 수 있는 칸의 표, 색 고르기, 칸 나눠 주기, 답하는 칸, 도구, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/fairrule.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 오른쪽 칸에서 색(또는 다시 하는 칸)을 고르고 칸을 누르거나 그으면 그 칸이 고른 색이 된다. 그 색인 칸에서 시작하면 그은 칸이 모두 빠진다.
// 값으로 나눠 주는 판은 칸 하나를 눌러도 같은 값의 칸이 모두 그 색이 된다. 한 번 누르거나 그은 것이 무르기의 한 걸음이다.
// 모든 칸을 정했고 색마다 받은 칸이 몫대로면(다시 하는 칸은 빼고 센다) 끝난다.
// 다시 굴리기(5단계와 다시 하는 칸을 쓰는 직접 만든 판)는 기록 깨기다. 다시 하는 칸을 가장 적은 수로 써서 공평해지면 끝나고,
//   더 많이 써서 공평해지면 틀렸다고 하지 않고 그 수를 말한 뒤 더 적게 쓸 수 있을지 묻는다. "여기까지 할래요"로 끝낼 수 있다.
// 안 되는 판이 섞이는 판(3, 4단계와 직접 만든 판)은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말한다.
// 왼쪽 칸의 "한 칸씩 돌아가며 놓기"를 켜면 다시 하는 칸이 아닌 칸을 몫의 수만큼의 줄에 하나씩 돌아가며 놓아 보인다(남은 칸은 점선). 처음 켜면 힌트 하나로 센다.
// "컴퓨터가 1,000번 뽑아 보기"는 모든 칸을 정하면 누를 수 있고, 끝난 뒤에도 누를 수 있다. 뽑은 수는 막대로 보이기만 하고 답을 정하지 않는다.
import T from '../content/fairrule.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf } from '../core/fairrule-ladder.js';
import {
  AGAIN,
  DEVICE_IDS,
  MAX_COLOURS,
  MAX_MANY,
  MAX_SHARE,
  MIN_COLOURS,
  NONE,
  SPIN_MAX,
  SPIN_MIN,
  applyStroke,
  boardKey,
  canExperiment,
  cellCount,
  checkBoard,
  checkOwners,
  copyBoard,
  countsOf,
  dealOf,
  experiment,
  groupsOf,
  isFair,
  isSpin,
  manyTally,
  outcomesOf,
  replay,
  shareTotal,
  solve,
  spinCount,
  valueOf,
  verbOf,
} from '../core/fairrule.js';
import { smallerFairrule } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { barsNode, boardCard, card, dealNode, drawBoard, drawMini, markSvg } from '../ui/fairrule-board.js';

const FORMAT = 'fairrule';
const MODES = ['deal', 'table', 'maybe', 'twice', 'reroll', 'made'];
/** 직접 만들기의 고르는 것: 던지는 것(돌림판은 칸 수를 따로 고른다) */
const MAKE_DEVICES = ['die', 'coin2', 'coin3', 'coindie', 'dice', 'spin'];
/** 직접 만들기의 처음 판: 주사위 하나를 네 색에 */
const FIRST_DRAFT = { device: 'die', shares: [1, 1, 1, 1], sums: false, reroll: false };
/** 처음 화면과 판 고르기에 그리는 빈 판 */
const BLANK = FIRST_DRAFT;

const count = (value) => Number.isInteger(value) && value >= 0;
/** 큰 수는 세 자리마다 쉼표를 찍는다(1,000번) */
const big = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
function solveOnce(board) {
  const key = boardKey(board);
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createFairrule(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let stroke = null; // 지금 긋고 있는 것 { cells, to }. 손을 떼면 한 걸음이 된다
  let draft = null; // 직접 만들기에서 만들던 판
  let spinPick = 8; // 직접 만들기에서 돌림판을 고르면 쓸 칸 수
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const hasImpossible = (round) => ['maybe', 'twice', 'made'].includes(round.mode);
  /** 기록 깨기 판: 다시 하는 칸을 쓰고 공평하게 나눌 수 있는 판 */
  const isRecord = (round) => round.board.reroll && solveOnce(round.board).possible;
  const againOf = (board) => T.again[verbOf(board.device)];
  /** 손을 떼기 전까지 놓은 모습 */
  const committed = (round) => replay(round.board, round.steps);
  const ownersOf = (round) => (stroke ? applyStroke(round.board, committed(round), stroke.cells, stroke.to) : committed(round));
  /** 끝난 안 되는 판은 까닭(돌아가며 놓고 남은 칸, 또는 몫보다 많은 값의 칸)을 보인다 */
  const reasonShown = (round, solution) => round.done && solution && !solution.possible;

  // ---- 읽는 법 ----
  const ownerName = (board, owner) => (owner === NONE ? T.labels.none : owner === AGAIN ? againOf(board).brush : T.colours[owner]);

  function cellText(board, cell) {
    const faces = outcomesOf(board.device)[cell];
    let text;
    if (board.device === 'die') text = fill(T.labels.die, { k: faces[0] });
    else if (board.device === 'dice') text = `${fill(T.labels.first, { k: faces[0] })}, ${fill(T.labels.second, { k: faces[1] })}`;
    else if (board.device === 'coindie') text = `${fill(T.labels.coin, { face: T.faceNames[faces[0]] })}, ${fill(T.labels.die, { k: faces[1] })}`;
    else if (isSpin(board.device)) text = fill(T.labels.spin, { k: faces[0] });
    else text = faces.map((face) => T.faceNames[face]).join(', ');
    return board.sums ? `${text}, ${fill(T.bigFace[board.device === 'dice' ? 'sum' : 'heads'], { k: valueOf(board.device, faces) })}` : text;
  }

  const labelsFor = (board, name = T.labels.board) => ({
    board: fill(name, { n: cellCount(board.device) }),
    cell: (cell, owner) => fill(T.labels.cell, { face: cellText(board, cell), f: ownerName(board, owner) }),
  });

  /** 값으로 나눠 주는 판에서 그 값들의 칸 */
  const cellsOfValues = (board, values) => groupsOf(board).filter((group) => values.includes(group.value)).flatMap((group) => group.cells);

  /** 판 그림에 쓸 것: 돌아가며 놓기(다시 하는 칸은 빼고), 짚는 칸 */
  function extrasOf(round, solution, owners) {
    const { board } = round;
    const reason = reasonShown(round, solution) ? solution.reason : null;
    const kept = owners.filter((owner) => owner !== AGAIN).length;
    const parts = shareTotal(board.shares);
    const deal = (round.dealOn && !round.done) || (reason && reason.kind !== 'big') ? dealOf(kept, parts) : null;
    const pins = reason?.kind === 'big' ? cellsOfValues(board, [reason.value]) : [];
    return { deal, pins };
  }

  // ---- 판 ----
  function draw() {
    const { round, solution } = frame;
    const { board } = round;
    const playing = !round.done;
    const owners = ownersOf(round);
    const total = owners.length;
    const { deal, pins } = extrasOf(round, solution, owners);
    const settled = committed(round);
    const bars = round.presses > 0 ? manyTally(board, settled, round.presses) : null;
    drawBoard($('fairrule-board'), {
      board,
      owners,
      faceText: T.faces,
      labels: labelsFor(board),
      live: playing ? { onStroke } : null,
      pins,
      deal,
      dealLabel: deal ? fill(T.labels.deal, { total: deal.total, k: deal.parts, n: deal.left }) : '',
      bars,
      barsLabel: T.labels.bars,
    });

    // 오른쪽 칸: 색 고르기(색마다 지금 받은 칸 수)
    const { counts, again, none } = countsOf(board, owners);
    const entries = [...board.shares.map((_, index) => index), ...(board.reroll ? [AGAIN] : [])];
    const brushes = $('fairrule-brushes');
    // 단추는 판이 바뀔 때만 새로 만든다(누르는 동안 글자판의 자리가 그대로 남게)
    const key = `${board.shares.length}|${board.reroll}|${verbOf(board.device)}`;
    if (brushes.dataset.key !== key) {
      brushes.dataset.key = key;
      brushes.replaceChildren(
        ...entries.map((owner) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = `btn fa-brush ${owner === AGAIN ? 'fa-again' : `fa-o${owner}`}`;
          button.dataset.owner = String(owner);
          const name = document.createElement('span');
          name.className = 'fa-brush-name';
          name.textContent = ownerName(board, owner);
          const many = document.createElement('strong');
          many.className = 'fa-brush-n';
          button.append(markSvg(owner), name, many);
          return button;
        }),
      );
    }
    for (const button of brushes.querySelectorAll('button')) {
      const owner = Number(button.dataset.owner);
      const n = owner === AGAIN ? again : counts[owner];
      button.setAttribute('aria-pressed', String(round.brush === owner));
      button.setAttribute('aria-label', fill(T.labels.brush, { f: owner === AGAIN ? ownerName(board, owner) : `${T.colours[owner]} ${T.marks[owner]}`, n }));
      button.disabled = !playing;
      button.querySelector('.fa-brush-n').textContent = fill(T.cells, { n });
    }
    $('fairrule-pick').textContent = T.pick;
    $('fairrule-brush-note').textContent = T['brush-note'];
    const layout = isSpin(board.device) ? 'spin' : board.device;
    $('fairrule-table-note').textContent = board.sums ? `${T.table[layout]} ${T.table[board.device === 'dice' ? 'sum' : 'heads']}` : T.table[layout];
    $('fairrule-share-note').hidden = board.shares[0] === 1;
    $('fairrule-share-note').textContent = fill(T['share-note'], { n: board.shares[0] });
    $('fairrule-maybe').hidden = !hasImpossible(round);
    $('fairrule-maybe-note').textContent = T['maybe-note'];
    $('fairrule-impossible').disabled = !playing;
    $('fairrule-stop').hidden = !(playing && isRecord(round) && round.best !== null);

    // 판 아래: 할 일이나 사실 한 줄, 정한 칸 수와 다시 하는 칸 수, 가장 적게 쓴 다시 하는 칸
    $('fairrule-given').textContent = String(total - none);
    $('fairrule-total').textContent = String(total);
    $('fairrule-again-line').hidden = !board.reroll;
    $('fairrule-again-name').textContent = fill(T['again-count'], { face: againOf(board).cell });
    $('fairrule-again').textContent = String(again);
    $('fairrule-best-line').hidden = !(isRecord(round) && round.best !== null);
    $('fairrule-best-name').textContent = fill(T.best, { face: againOf(board).cell });
    $('fairrule-best').textContent = round.best === null ? '' : String(round.best);
    $('fairrule-note').textContent = deal ? T['deal-note'] : bars ? T['many-note'] : '';
    $('fairrule-note').hidden = !(deal || bars);
    $('fairrule-status').textContent = flash ?? statusOf(round, solution, owners);
    $('undo').disabled = !playing || round.steps.length === 0;
    $('reset').disabled = !playing || round.steps.length === 0;

    // 왼쪽 칸의 도구: 돌아가며 놓기(끝난 판에서는 누를 수 없다), 컴퓨터가 뽑아 보기(모든 칸을 정하면. 끝난 뒤에도)
    $('fairrule-deal').textContent = T.tool[round.dealOn && playing ? 'on' : 'off'];
    $('fairrule-deal').setAttribute('aria-pressed', String(round.dealOn && playing));
    $('fairrule-deal').disabled = round.done;
    $('fairrule-many').textContent = T.many[round.presses === 0 ? 'first' : 'more'];
    $('fairrule-many').disabled = !canExperiment(settled) || round.presses >= MAX_MANY;
    frame.showWhy();
  }

  function statusOf(round, solution, owners) {
    const { board } = round;
    if (reasonShown(round, solution)) {
      const { reason } = solution;
      if (reason.kind === 'big') return fill(T.status.big, { n: reason.size });
      if (reason.kind === 'few') return T.status.few;
      return fill(T.status.divide, { n: solution.total % solution.parts });
    }
    if (round.done) return T.status.done;
    const { none, again } = countsOf(board, owners);
    if (round.steps.length === 0 && none === owners.length) return T.status.start;
    if (none > 0) return fill(T.status.left, { n: none });
    if (isFair(board, owners)) return fill(T.status['again-more'], { n: again });
    return T.status.all;
  }

  // ---- 칸 나눠 주기 ----
  /** 판이 알려 주는 누름: start(누른 칸), add(그어서 지난 칸), end(손을 뗌) */
  function onStroke(kind, cell) {
    const { round } = frame;
    if (!round || round.format !== FORMAT || round.done) return;
    if (kind === 'start') {
      const owners = committed(round);
      stroke = { cells: [cell], to: owners[cell] === round.brush ? NONE : round.brush };
      flash = null;
      draw();
      return;
    }
    if (!stroke) return;
    if (kind === 'add') {
      if (stroke.cells.includes(cell)) return;
      stroke.cells.push(cell);
      draw();
      return;
    }
    const before = committed(round);
    const after = applyStroke(round.board, before, stroke.cells, stroke.to);
    const step = { cells: stroke.cells.slice(), to: stroke.to };
    stroke = null;
    if (after.every((owner, at) => owner === before[at])) {
      draw();
      return;
    }
    round.steps = [...round.steps, step];
    round.strokeCount += 1;
    // 컴퓨터가 뽑은 수는 그때의 규칙의 것이라 규칙이 바뀌면 지운다
    round.presses = 0;
    frame.note('give', { cells: step.cells, to: step.to });
    if (isFair(round.board, after)) {
      arrive(after);
      return;
    }
    draw();
    frame.persist();
  }

  /** 몫대로 다 나눴다. 기록 깨기 판이 아니면 끝난다. 그 판은 다시 하는 칸을 가장 적게 썼으면 끝나고, 아니면 더 적게 쓸 수 있을지 묻는다 */
  function arrive(owners) {
    const { round, solution } = frame;
    if (!isRecord(round)) {
      round.answers.push({ t: frame.stamp(), answer: 'fair', correct: true, guess: null });
      frame.note('answer', { answer: 'fair', correct: true });
      frame.finish('solved');
      return;
    }
    const k = countsOf(round.board, owners).again;
    const before = round.best;
    round.completions.push(k);
    if (before === null || k < before) round.best = k;
    const fewest = k === solution.fewest;
    const guess = fewest ? null : 'more-than-fewest';
    round.answers.push({ t: frame.stamp(), answer: `fair:${k}`, correct: fewest, guess });
    frame.note('answer', { answer: `fair:${k}`, correct: fewest, guess });
    if (fewest) {
      frame.finish('solved');
      return;
    }
    // 틀렸다고 하지 않는다. 쓴 수를 말하고 더 적게 쓸 수 있을지 묻는다. 가장 적은 수는 말하지 않는다.
    round.wrongCount += 1;
    draw();
    frame.persist();
    const face = againOf(round.board).cell;
    if (before !== null && k === before) frame.say(fill(T.play['again-same'], { face, k }));
    else frame.say(fill(before !== null && k < before ? T.play['again-up'] : T.play['again-more'], { face, k }));
  }

  /** 무르기: 마지막으로 누르거나 그은 것 하나를 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.steps.length === 0) return;
    round.steps = round.steps.slice(0, -1);
    round.undoCount += 1;
    round.presses = 0;
    stroke = null;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(되는 판이라는 말, 몇 개를 썼다는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.steps.length === 0) return;
    round.steps = [];
    round.resetCount += 1;
    round.presses = 0;
    stroke = null;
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
    frame.say(round.strokeCount === 0 ? T.play['possible-press-untried'] : T.play['possible-press']);
  }

  /** 기록 깨기 판에서 "여기까지 할래요": 지금까지 가장 적게 쓴 것으로 판을 끝낸다. 이것도 끝까지 한 판이다 */
  function stop() {
    const { round } = frame;
    if (!round || round.done || !isRecord(round) || round.best === null) return;
    round.stopped = true;
    frame.note('stop-here', { best: round.best });
    frame.finish('solved');
  }

  function pickBrush(owner) {
    const { round } = frame;
    if (!round || round.done) return;
    const allowed = owner === AGAIN ? round.board.reroll : Number.isInteger(owner) && owner >= 0 && owner < round.board.shares.length;
    if (!allowed || round.brush === owner) return;
    round.brush = owner;
    flash = null;
    frame.note('brush', { owner });
    draw();
    frame.persist();
  }

  // ---- 도구 ----
  function toggleDeal() {
    const { round } = frame;
    if (!round || round.done) return;
    round.dealOn = !round.dealOn;
    const first = round.dealOn && !round.dealShown;
    if (round.dealOn) {
      round.dealShown = true;
      round.dealCount += 1;
    }
    flash = null;
    frame.note('deal-tool', { on: round.dealOn });
    draw();
    frame.keep();
    if (first) frame.say(fill(T.play.deal, { k: shareTotal(round.board.shares) }));
  }

  /** 컴퓨터가 1,000번 뽑아 본다. 지금 규칙(손을 뗀 모습)으로. 끝난 뒤에도 할 수 있다 */
  function throwMany() {
    const { round } = frame;
    if (!round || round.presses >= MAX_MANY) return;
    const owners = committed(round);
    if (!canExperiment(owners)) {
      frame.say(T.play['many-not-yet']);
      return;
    }
    round.presses += 1;
    round.manyCount += 1;
    flash = null;
    frame.note('many', { presses: round.presses });
    draw();
    frame.keep();
    const tally = manyTally(round.board, owners, round.presses);
    const parts = [fill(T.play.many, { total: big(tally.total) })];
    if (tally.again > 0) parts.push(fill(againOf(round.board).many, { n: big(tally.again) }));
    frame.say(parts.join(' '));
  }

  // ---- 끝났을 때 하는 말: 한 일과 센 수를 그대로 말한다 ----
  /** 공평하게 나눈 모습을 센 말 */
  function fairLines(board, owners) {
    const { counts, again } = countsOf(board, owners);
    const kept = owners.length - again;
    const parts = [];
    if (again > 0) parts.push(fill(T.right['fair-again'], { face: againOf(board).cell, n: again, total: kept }));
    if (board.shares[0] > 1) parts.push(fill(T.right[board.shares.length === 2 ? 'fair-ratio-two' : 'fair-ratio'], { n: counts[0], k: counts[1], total: board.shares[0] }));
    else parts.push(fill(T.right['fair-equal'], { total: kept, k: board.shares.length, n: counts[0] }));
    return parts;
  }

  /** 안 되는 까닭을 센 말 */
  function reasonLines(board, solution) {
    const { reason, total, parts } = solution;
    if (reason.kind === 'few') return [fill(T.right.few, { total, k: parts })];
    if (reason.kind === 'big') {
      const face = fill(T.bigFace[board.device === 'dice' ? 'sum' : 'heads'], { k: reason.value });
      return [fill(T.right.big, { face, n: reason.size, k: reason.share })];
    }
    if (reason.kind === 'divide') {
      const lines = board.shares[0] > 1 ? [fill(T.right['ratio-parts'], { n: board.shares[0], k: parts })] : [];
      return [...lines, fill(T.right.divide, { total, k: parts, n: reason.left })];
    }
    return [];
  }

  function rightLine(round, solution) {
    const owners = committed(round);
    if (round.answers.at(-1)?.answer === 'impossible') {
      return [round.strokeCount > 0 ? fill(T.right['impossible-tried'], { k: round.strokeCount }) : T.right['impossible-untried'], ...reasonLines(round.board, solution)];
    }
    if (isRecord(round)) {
      if (round.stopped) return [fill(T.right.stopped, { face: againOf(round.board).cell, k: round.best })];
      const parts = [...fairLines(round.board, owners), T.right.fewest];
      if (round.completions.length > 1) parts.push(fill(T.right['fewest-after'], { n: round.completions[0] }));
      parts.push(T.right['many-invite']);
      return parts;
    }
    const parts = fairLines(round.board, owners);
    if (round.impossibleCount > 0) parts.push(T.right['after-press']);
    parts.push(T.right['many-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 풀이: 되는 판은 공평하게 나눈 한 가지 모습(다시 하는 칸을 가장 적게 쓴 것), 안 되는 판은 까닭(돌아가며 놓고 남은 칸이나 짚은 칸) */
  function solutionPages(round, solution) {
    const { board } = round;
    if (!solution.possible) {
      const say = [T.solution.impossible, ...reasonLines(board, solution)].join(' ');
      if (solution.reason.kind === 'big') {
        const pins = cellsOfValues(board, [solution.reason.value]);
        return [{ say, nodes: [rowOf([boardCard({ board, owners: new Array(solution.total).fill(NONE), faceText: T.faces, pins }, T.solution['big-note'], { big: true })])] }];
      }
      return [{ say, nodes: [rowOf([card(dealNode(dealOf(solution.total, solution.parts)), T.solution['deal-note'], { big: true })])] }];
    }
    const say = board.reroll ? fill(T.solution.again, { face: againOf(board).cell, k: solution.fewest }) : T.solution.possible;
    return [{ say, nodes: [rowOf([boardCard({ board, owners: solution.owners, faceText: T.faces }, T.solution['board-note'], { big: true })])] }];
  }

  /** "왜 그럴까?"의 그림 하나: 판, 돌아가며 놓기, 컴퓨터가 뽑은 막대 */
  function figureNode(item, size) {
    if (item.kind === 'deal') return card(dealNode(dealOf(item.total, item.parts)), item.note, size);
    const board = { device: item.device, shares: item.shares, sums: item.sums === true, reroll: item.reroll === true };
    if (item.kind === 'bars') return card(barsNode(experiment(board, item.owners, item.n, item.seed)), item.note, size);
    return boardCard({ board, owners: item.owners, faceText: T.faces, pins: cellsOfValues(board, item.pins ?? []) }, item.note, size);
  }

  /** "왜 그럴까?": 막혔다 → 돌아가며 놓으면 남는다 → 남지 않아도 안 되는 판 → 다시 굴리기와 1,000번 → 이름(나누어떨어진다, 약수, 확률) */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map((item) => figureNode(item, slide.figures.length === 1 ? { big: true } : {})))];
      },
    }));
  }

  // ---- 직접 만들기: 던지는 것, 색의 수, 빨강의 몫, 다시 하는 칸을 고른다. 선생님이 되는지, 안 되면 다시 하는 칸이 몇 개면 되는지 따진다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && typeof saved === 'object' && checkBoard(saved) === null && saved.sums === false) return copyBoard(saved);
    return copyBoard(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    if (isSpin(draft.device)) spinPick = spinCount(draft.device);
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const kind = isSpin(draft.device) ? 'spin' : draft.device;
    $('fairrule-make-device-title').textContent = T.make.device;
    $('fairrule-make-devices').replaceChildren(
      ...MAKE_DEVICES.map((device) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn';
        button.dataset.device = device;
        button.textContent = T.deviceNames[device];
        button.setAttribute('aria-pressed', String(device === kind));
        return button;
      }),
    );
    $('fairrule-make-spin-box').hidden = kind !== 'spin';
    $('fairrule-make-spin-title').textContent = T.make.spin;
    $('fairrule-make-spin-n').textContent = String(spinPick);
    $('fairrule-make-spin-fewer').disabled = spinPick <= SPIN_MIN;
    $('fairrule-make-spin-more').disabled = spinPick >= SPIN_MAX;
    $('fairrule-make-colour-title').textContent = T.make.colours;
    $('fairrule-make-k').textContent = String(draft.shares.length);
    $('fairrule-make-k-fewer').disabled = draft.shares.length <= MIN_COLOURS;
    $('fairrule-make-k-more').disabled = draft.shares.length >= MAX_COLOURS;
    $('fairrule-make-share-title').textContent = T.make.share;
    $('fairrule-make-shares').replaceChildren(
      ...Array.from({ length: MAX_SHARE }, (_, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn';
        button.dataset.share = String(index + 1);
        button.textContent = T.make.shares[index + 1];
        button.setAttribute('aria-pressed', String(draft.shares[0] === index + 1));
        return button;
      }),
    );
    $('fairrule-make-again').textContent = fill(T.make.again, { face: againOf(draft).brush });
    $('fairrule-make-again').setAttribute('aria-pressed', String(draft.reroll));
    drawBoard($('fairrule-make-board'), {
      board: draft,
      owners: made?.owners ?? new Array(cellCount(draft.device)).fill(NONE),
      faceText: T.faces,
      labels: labelsFor(draft, T.labels['make-board']),
      live: null,
      deal: made?.deal ?? null,
      dealLabel: made?.deal ? fill(T.labels.deal, { total: made.deal.total, k: made.deal.parts, n: made.deal.left }) : '',
    });
    $('fairrule-make-result').textContent = made ? made.line : '';
    $('fairrule-make-play').disabled = madeBoard() === null;
  }

  function changeDraft(next) {
    // 선생님이 따져 준 뒤에 판을 고치면, 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    const said = made !== null;
    draft = copyBoard(next);
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  function setDevice(kind) {
    const device = kind === 'spin' ? `spin${spinPick}` : kind;
    if (!DEVICE_IDS.includes(device) || device === draft.device) return;
    changeDraft({ ...draft, device });
  }

  function stepSpin(delta) {
    const next = spinPick + delta;
    if (next < SPIN_MIN || next > SPIN_MAX) return;
    spinPick = next;
    if (isSpin(draft.device)) changeDraft({ ...draft, device: `spin${spinPick}` });
    else drawMake();
  }

  function stepColours(delta) {
    const k = draft.shares.length + delta;
    if (k < MIN_COLOURS || k > MAX_COLOURS) return;
    changeDraft({ ...draft, shares: [draft.shares[0], ...new Array(k - 1).fill(1)] });
  }

  function setShare(m) {
    if (!Number.isInteger(m) || m < 1 || m > MAX_SHARE || m === draft.shares[0]) return;
    changeDraft({ ...draft, shares: [m, ...draft.shares.slice(1)] });
  }

  /** 아이가 만든 규칙을 따져서 알려 준다. 되면 나눈 모습을, 안 되면 다시 하는 칸이 몇 개면 되는지(그렇게 나눈 모습)를 판에 그린다 */
  function solveDraft() {
    const board = copyBoard(draft);
    const plain = solve({ ...board, reroll: false });
    const again = solve({ ...board, reroll: true });
    const face = againOf(board).cell;
    if (plain.possible) made = { line: fill(T.make.possible, { total: plain.total }), owners: plain.owners, deal: null };
    else if (again.possible) {
      made = { line: [T.make['again-needed'], ...reasonLines(board, plain), fill(T.make['again-fix'], { face, k: again.fewest })].join(' '), owners: again.owners, deal: dealOf(again.total, again.parts) };
    } else made = { line: fill(T.make.few, { total: plain.total, k: plain.parts }), owners: null, deal: null };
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
      solution: { possible: plain.possible, total: plain.total, parts: plain.parts, reason: plain.reason, fewest: again.fewest },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(해 보기와 공책에 남기기에 쓴다). 한 몫에 한 칸도 돌아가지 않는 판이면 null */
  function madeBoard() {
    if (!draft || checkBoard(draft) !== null || cellCount(draft.device) < shareTotal(draft.shares)) return null;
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
  $('fairrule-brushes').addEventListener('click', (event) => {
    const owner = event.target.closest('button')?.dataset.owner;
    if (owner !== undefined) pickBrush(Number(owner));
  });
  $('fairrule-impossible').addEventListener('click', sayImpossible);
  $('fairrule-stop').addEventListener('click', stop);
  $('fairrule-deal').addEventListener('click', toggleDeal);
  $('fairrule-many').addEventListener('click', throwMany);
  $('fairrule-make-devices').addEventListener('click', (event) => {
    const device = event.target.closest('button')?.dataset.device;
    if (device) setDevice(device);
  });
  $('fairrule-make-spin-fewer').addEventListener('click', () => stepSpin(-1));
  $('fairrule-make-spin-more').addEventListener('click', () => stepSpin(1));
  $('fairrule-make-k-fewer').addEventListener('click', () => stepColours(-1));
  $('fairrule-make-k-more').addEventListener('click', () => stepColours(1));
  $('fairrule-make-shares').addEventListener('click', (event) => {
    const share = event.target.closest('button')?.dataset.share;
    if (share) setShare(Number(share));
  });
  $('fairrule-make-again').addEventListener('click', () => changeDraft({ ...draft, reroll: !draft.reroll }));
  $('fairrule-make-solve').addEventListener('click', solveDraft);
  $('fairrule-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 던지는 것, 색마다의 몫, 값으로 나눠 주는가, 다시 하는 칸을 쓰는가
      steps: [], // 처음부터 누르거나 그은 것 [{ cells, to }]. 무르기는 하나씩 뺀다
      brush: 0, // 지금 고른 색(다시 하는 칸은 -2)
      strokeCount: 0, // 이 판에서 누르거나 그은 수(무르고 되돌리기 전의 것까지 모두)
      undoCount: 0,
      resetCount: 0,
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요", 다시 하는 칸을 가장 적은 수보다 많이 써서 맞춘 수)
      dealOn: false, // 지금 "한 칸씩 돌아가며 놓기"를 켜 두었는가
      dealShown: false, // 한 번이라도 켰는가
      dealCount: 0, // 켠 수
      presses: 0, // 지금 규칙으로 컴퓨터에게 1,000번씩 뽑게 한 수(규칙이 바뀌면 0으로)
      manyCount: 0, // 컴퓨터에게 뽑게 한 모든 수
      best: null, // 다시 굴리기에서 지금까지 가장 적게 쓴 다시 하는 칸의 수
      completions: [], // 다시 굴리기에서 공평해질 때마다 쓴 다시 하는 칸의 수
      stopped: false, // "여기까지 할래요"로 끝냈는가
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && saved.board.sums === false;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode && saved.board.reroll === (saved.mode === 'reroll');
  };

  return {
    id: FORMAT,
    T,
    padId: 'fairrule-pad',
    makeId: 'make-fairrule',
    // 규칙 글이 세 문장이라 판 위에 두면 표가 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 표를 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-fairrule-sample', blank: 'home-fairrule-blank', ask: 'home-fairrule-ask', play: 'home-fairrule-play', pick: 'home-fairrule-pick', make: 'home-fairrule-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      const steps = saved.steps;
      if (!Array.isArray(steps) || !steps.every((step) => step && Array.isArray(step.cells) && step.cells.every(count) && Number.isInteger(step.to))) return false;
      if (!checkOwners(saved.board, replay(saved.board, steps))) return false;
      const brushOk = saved.brush === AGAIN ? saved.board.reroll : Number.isInteger(saved.brush) && saved.brush >= 0 && saved.brush < saved.board.shares.length;
      if (!brushOk) return false;
      if (![saved.strokeCount, saved.undoCount, saved.resetCount, saved.impossibleCount, saved.wrongCount, saved.dealCount, saved.manyCount].every(count)) return false;
      if (!(count(saved.presses) && saved.presses <= MAX_MANY)) return false;
      if (!(saved.best === null || count(saved.best)) || !Array.isArray(saved.completions) || !saved.completions.every(count)) return false;
      return [saved.dealOn, saved.dealShown, saved.stopped].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('fairrule-board').hidden = !on;
      $('fairrule-count').hidden = !on;
      $('fairrule-deal').hidden = !on;
      $('fairrule-many').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      flash = null;
      stroke = null;
    },
    draw,
    ended() {
      flash = null;
      stroke = null;
    },
    ruleLine(round) {
      const { board } = round;
      const k = board.shares.length;
      const m = board.shares[0];
      const again = againOf(board);
      const device = isSpin(board.device) ? fill(T.devices.spin, { n: spinCount(board.device) }) : T.devices[board.device];
      const pick = board.sums ? fill(T.rules[board.device === 'dice' ? 'sum' : 'heads'], { k }) : board.reroll ? fill(T.rules['cells-again'], { k, face: again.brush }) : fill(T.rules.cells, { k });
      let goal;
      if (board.reroll) goal = m > 1 ? fill(T.rules['again-ratio'], { face: again.cell, n: m }) : fill(T.rules.again, { face: again.cell });
      else if (m > 1) goal = fill(T.rules[k === 2 ? 'ratio-two' : 'ratio-many'], { n: m });
      else goal = T.rules[hasImpossible(round) ? 'maybe' : 'equal'];
      return `${device} ${pick} ${goal}`;
    },
    hints(round) {
      const { board } = round;
      if (round.mode === 'twice' && board.sums) return T.hints[board.device === 'dice' ? 'sums' : 'heads'];
      return T.hints[round.mode];
    },
    touched: (round) => round.steps.length > 0 || round.strokeCount > 0 || round.dealCount > 0 || round.manyCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const owners = committed(round);
      const { counts, again, none } = countsOf(round.board, owners);
      return { owners, counts, again, none, brush: round.brush, dealOn: round.dealOn, presses: round.presses, best: round.best };
    },
    /** 이 판보다 작은 판: 색을 하나 줄이거나 칸이 더 적은 것의 판 */
    smaller: (round, turn) => smallerFairrule({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const owners = committed(round);
      const { counts, again, none } = countsOf(round.board, owners);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, total: solution.total, parts: solution.parts, reason: solution.reason, fewest: solution.fewest },
        // 질문 힌트와 "한 칸씩 돌아가며 놓기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.dealShown ? 1 : 0),
        dealShown: round.dealShown,
        dealCount: round.dealCount,
        // 판을 떠날 때 칸마다 정한 것과 색마다의 칸 수
        steps: round.steps,
        owners,
        counts,
        again,
        none,
        fair: isFair(round.board, owners),
        // 컴퓨터에게 뽑게 한 것(지금 규칙의 결과)
        presses: round.presses,
        manyCount: round.manyCount,
        manyTally: round.presses > 0 ? manyTally(round.board, owners, round.presses) : null,
        completions: round.completions,
        best: round.best,
        fewest: isRecord(round) && round.best !== null && round.stopped !== true && round.best === solution.fewest,
        stopped: round.stopped === true,
        strokeCount: round.strokeCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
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
    /** 글자판: 칸은 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다) */
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawMini(root, { board });
    },
    drawBlank(root) {
      drawMini(root, { board: BLANK });
    },
    /** 하던 판과 공책의 그림: 지금 정한 모습 */
    drawResume(root, saved) {
      const { board } = saved;
      const owners = Array.isArray(saved.steps) ? replay(board, saved.steps) : null;
      drawMini(root, { board, owners: owners && checkOwners(board, owners) ? owners : null });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawMini(root, { board: BLANK });
        return;
      }
      drawMini(root, { board: generateBoard(entry.level, entry.picture.seed).board });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
    /** 가장 좋은 기록(공책에 저절로 남는다). 다시 굴리기에서 한 번도 공평하게 맞추지 않았으면 null. 적을수록 좋은 기록이다 */
    bestOf: (round) => (!isRecord(round) || round.best === null ? null : { value: -round.best, name: fill(T.notebook.best, { k: round.best }) }),
  };
}
