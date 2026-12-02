// 있는 만큼 받기: 판 화면에서 이 형식이 맡는 부분(판, 구슬 주고받기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/piles.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 구슬이 있는 그릇을 누르면 주는 그릇으로 고르고(굵은 테두리), 받을 수 있는 그릇에 점선 테두리가 생긴다.
//   그 그릇을 누르면 주는 그릇이 받는 그릇에 지금 받는 그릇에 있는 만큼 구슬을 준다(한 번). 고른 그릇을 다시 누르면 고르기를 그만둔다.
//   받을 수 없는 그릇을 누르면 받지 않고 판 아래에 사실 한 줄을 적는다(주는 그릇에 몇 개뿐인지, 빈 그릇인지).
// 그릇마다 구슬 수가 똑같아지면 끝난다. 다만
//   정한 횟수 안에(2단계): 정한 횟수를 다 옮기면 더 옮기지 못하고, 무르거나 처음으로 돌아가 다시 해 볼 수 있다.
//   가장 적게 옮기기(4단계): 가장 적은 수보다 많이 옮겨 똑같아지면 끝나지 않고 그 사실만 말한다. 다시 해 보거나 "여기까지 할래요"로 끝낸다.
// 안 되는 판은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말하고 판은 그대로 이어진다.
//   안 되는 판이 섞이는 단계(3단계, 5단계)와 직접 만든 판에만 그 단추가 있다.
// 왼쪽 칸의 "모두 몇 개"를 켜면 판 아래에 그릇마다의 수를 더한 식을 적는다. 무엇이 그대로인지는 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
// 안 되는 판을 "불가능해요"로 끝내면 "모두 몇 개"를 켜서 보인다.
import T from '../content/piles.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard as madeOf, nextSeed, rungOf, solveOnce } from '../core/piles-ladder.js';
import { MAX_BOWLS, MAX_TOTAL, MIN_BOWLS, MIN_TOTAL, checkBoard, copyBoard, isEqual, receiversOf, refusalOf, replay, totalOf } from '../core/piles.js';
import { smallerPiles } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { drawPiles, pileCard } from '../ui/piles-board.js';

const FORMAT = 'piles';
const MODES = ['equal', 'limit', 'maybe', 'fewest', 'four', 'made'];
/** 처음 화면과 판 고르기에 그리는 빈 판(빈 그릇 셋) */
const BLANK = { heaps: [0, 0, 0], total: 10, counts: false };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { heaps: [5, 3, 1], limit: null };

const count = (value) => Number.isInteger(value) && value >= 0;

/** 직접 만들기에서 만들던 판으로 쓸 수 있는 값인가(구슬이 둘보다 적어도 된다) */
function draftOk(draft) {
  if (!draft || !Array.isArray(draft.heaps) || draft.heaps.length < MIN_BOWLS || draft.heaps.length > MAX_BOWLS) return false;
  return draft.heaps.every(count) && totalOf(draft.heaps) <= MAX_TOTAL;
}

/** 그릇마다의 수를 더한 식 */
const sumLine = (heaps) => `${heaps.join(' + ')} = ${totalOf(heaps)}`;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createPiles(frame) {
  const { $, log } = frame;
  let lifted = null; // 주는 그릇으로 고른 그릇(아직 주지 않았다)
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판
  let tool = 'add'; // 직접 만들기에서 그릇을 누르면 구슬을 넣는지('add') 빼는지('remove')
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const names = T.labels.names;
  const now = (round) => replay(round.board, round.trail);
  const hasImpossible = (round) => ['maybe', 'four', 'made'].includes(round.mode);
  const limitOf = (round) => round.board.limit ?? null;
  const usedUp = (round, state) => limitOf(round) !== null && state.moves >= limitOf(round) && !isEqual(state.heaps);
  /** 끝난 안 되는 판은 까닭을 보이려고 "모두 몇 개"를 켠다 */
  const totalShowing = (round, solution) => (round.done ? Boolean(solution && !solution.possible) : round.toolOn);

  /** 읽어 주는 이름 */
  const labelsFor = (n) => ({
    board: fill(T.labels.board, { n }),
    bowl: (face, value) => fill(T.labels.bowl, { face, n: value }),
  });

  /** 방금 한 옮기기와 옮긴 구슬 수(없으면 null) */
  function lastOf(round) {
    if (round.trail.length === 0) return null;
    const move = round.trail.at(-1);
    const before = replay(round.board, round.trail.slice(0, -1)).heaps;
    return { move, n: before[move[1]] };
  }

  // ---- 판 ----
  function draw() {
    const { round, solution } = frame;
    const { board } = round;
    const playing = !round.done;
    const state = now(round);
    const totalOn = totalShowing(round, solution);
    if (!playing) lifted = null;
    drawPiles($('piles-board'), {
      heaps: state.heaps,
      total: totalOf(board.heaps),
      names,
      lifted,
      targets: playing && lifted !== null ? receiversOf(state.heaps, lifted) : [],
      last: lastOf(round),
      ring: isEqual(state.heaps) && round.trail.length > 0,
      labels: labelsFor(board.heaps.length),
      onBowl: playing ? tapBowl : undefined,
    });
    $('piles-moves').textContent = String(state.moves);
    $('piles-limit-line').hidden = limitOf(round) === null;
    $('piles-limit').textContent = String(limitOf(round) ?? '');
    // 판 아래의 높이가 늘 같게 자리는 두고 글만 감춘다
    $('piles-total-line').classList.toggle('pl-off', !totalOn);
    $('piles-total').textContent = sumLine(state.heaps);
    $('piles-status').textContent = flash ?? statusOf(round, solution, state);
    $('undo').disabled = !playing || round.trail.length === 0;
    $('reset').disabled = !playing || round.trail.length === 0;
    $('piles-maybe').hidden = !hasImpossible(round);
    $('piles-impossible').disabled = !playing;
    $('piles-stop').hidden = !(playing && round.mode === 'fewest' && round.best !== null);
    // 도구: 모두 몇 개인지 적는다. 끝난 판에서는 누를 수 없다.
    $('piles-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('piles-tool').setAttribute('aria-pressed', String(round.toolOn && playing));
    $('piles-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, solution, state) {
    if (isEqual(state.heaps) && round.trail.length > 0) return fill(T.status.done, { n: state.heaps[0] });
    if (round.done) return solution && !solution.possible ? fill(T.status.reason, { total: solution.total }) : '';
    if (lifted !== null) return T.status.lift;
    if (usedUp(round, state)) return fill(T.status.used, { k: limitOf(round) });
    const last = lastOf(round);
    if (last) return fill(T.status.moved, { face: names[last.move[1]], n: last.n, k: state.heaps[last.move[1]] });
    return T.status.start;
  }

  // ---- 구슬 주고받기 ----
  /** 그릇을 눌렀다: 주는 그릇을 고르고, 받는 그릇을 누르면 준다 */
  function tapBowl(bowl) {
    const { round } = frame;
    if (!round || round.done) return;
    const state = now(round);
    const { heaps } = state;
    flash = null;
    if (lifted === null) {
      if (heaps[bowl] === 0) flash = fill(T.status['empty-from'], { face: names[bowl] });
      else if (usedUp(round, state)) flash = fill(T.status.used, { k: limitOf(round) });
      else if (receiversOf(heaps, bowl).length === 0) flash = fill(T.status.nowhere, { face: names[bowl] });
      else lifted = bowl;
      draw();
      return;
    }
    if (lifted === bowl) {
      lifted = null;
      draw();
      return;
    }
    const why = refusalOf(heaps, lifted, bowl);
    if (why === null) {
      give(lifted, bowl);
      return;
    }
    // 받지 않는다. 사실 한 줄만 적는다
    round.refuseCount += 1;
    frame.note('refuse', { from: lifted, to: bowl, why });
    if (why === 'empty') flash = fill(T.status['empty-to'], { face: names[bowl] });
    else flash = fill(T.status.few, { n: heaps[lifted], face: names[bowl], k: heaps[bowl] });
    draw();
    frame.persist();
  }

  /** 주는 그릇 from이 받는 그릇 to에 준다 */
  function give(from, to) {
    const { round, solution } = frame;
    const trail = [...round.trail, [from, to]];
    if (!replay(round.board, trail).ok) return;
    lifted = null;
    round.trail = trail;
    round.moveCount += 1;
    frame.note('move', { from, to });
    const after = now(round);
    if (isEqual(after.heaps)) {
      // 가장 적게 옮기기: 가장 적은 수보다 많이 옮겼으면 끝나지 않고 그 사실만 말한다
      if (round.mode === 'fewest' && after.moves > solution.min) {
        round.overCount += 1;
        round.best = round.best === null ? after.moves : Math.min(round.best, after.moves);
        frame.note('over', { moves: after.moves });
        draw();
        frame.persist();
        frame.say(fill(T.play.more, { n: after.heaps[0], k: after.moves }));
        return;
      }
      if (round.mode === 'fewest') round.best = after.moves;
      round.answers.push({ t: frame.stamp(), answer: 'done', correct: true, guess: null });
      frame.note('answer', { answer: 'done', correct: true });
      frame.finish('solved');
      return;
    }
    if (usedUp(round, after)) {
      round.usedCount += 1;
      frame.note('used');
      draw();
      frame.persist();
      frame.say(fill(T.play.used, { k: limitOf(round) }));
      return;
    }
    // 지나온 모습으로 되돌아왔으면 그 사실을 알려 준다. 말은 한 판에 한 번만 한다.
    const again = seenBefore(round, after.heaps);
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

  /** 이 모습이 지금 길에서 앞서(또는 처음에) 있었던 모습인가 */
  function seenBefore(round, heaps) {
    const key = heaps.join(',');
    for (let length = 0; length < round.trail.length; length++) {
      if (replay(round.board, round.trail.slice(0, length)).heaps.join(',') === key) return true;
    }
    return false;
  }

  /** 무르기: 마지막 한 번을 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.trail.length === 0) return;
    round.trail = round.trail.slice(0, -1);
    round.undoCount += 1;
    lifted = null;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(아까도 있던 모습, 정한 횟수를 다 옮겼다는 말, 더 적게도 될까라는 말)은 이제 맞지 않을 수 있으니 덮는다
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
    frame.say(round.moveCount === 0 ? T.play['possible-press-untried'] : T.play['possible-press']);
  }

  /** "여기까지 할래요"(가장 적게 옮기기에서 한 번 이상 똑같이 만든 뒤) */
  function stop() {
    const { round } = frame;
    if (!round || round.done || round.mode !== 'fewest' || round.best === null) return;
    lifted = null;
    flash = null;
    round.stopped = true;
    round.answers.push({ t: frame.stamp(), answer: `stop:${round.best}`, correct: true, guess: null });
    frame.note('stop', { best: round.best });
    frame.finish('solved');
  }

  // ---- 모두 몇 개 ----
  function toggleTotal() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('total-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  /** 안 되는 판의 까닭: 모두 몇 개(그리고 가까운 똑같은 모습의 수), 또는 해 본 모습의 수 */
  function reasonLines(table, solution, bowls) {
    if (solution.reason === 'search') return [fill(table['reason-search'], { n: solution.tried })];
    const lines = [fill(table.reason, { total: solution.total })];
    const low = Math.floor(solution.total / bowls);
    if (low > 0) lines.push(fill(table['reason-near'], { no: low, n: low * bowls, f: low + 1, k: (low + 1) * bowls }));
    return lines;
  }

  function rightLine(round, solution) {
    const bowls = round.board.heaps.length;
    if (round.answers.at(-1)?.answer === 'impossible') {
      const parts = [round.moveCount > 0 ? fill(T.right['impossible-tried'], { k: round.moveCount }) : T.right['impossible-untried']];
      return [...parts, ...reasonLines(T.right, solution, bowls)];
    }
    if (round.stopped) return [fill(T.right.stopped, { k: round.best })];
    const parts = [];
    const back = round.undoCount + round.resetCount;
    const { moves, heaps } = now(round);
    parts.push(fill(T.right[back === 0 ? 'done-clean' : 'done-back'], { n: heaps[0], k: moves, f: back }));
    if (round.impossibleCount > 0) parts.push(T.right['after-press']);
    if (round.mode === 'fewest') parts.push(T.right.fewest);
    else if (moves > solution.min) parts.push(T.right.fewer);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 가장 적게 옮기는 차례를 한 장씩(그 장에서 다음에 하는 옮기기는 화살표). 마지막 장은 똑같아진 모습 */
  function stepCards(board, solution) {
    const total = totalOf(board.heaps);
    const cards = [];
    let heaps = board.heaps.slice();
    solution.steps.forEach((move, index) => {
      cards.push(pileCard({ heaps, total, names, arrows: [move] }, index === 0 ? T.solution.start : fill(T.solution.step, { no: index })));
      heaps = replay({ heaps, limit: null }, [move]).heaps;
    });
    cards.push(pileCard({ heaps, total, names, ring: true }, fill(T.solution.step, { no: solution.steps.length })));
    return cards;
  }

  /** 풀이: 되는 판은 가장 적게 옮기는 차례, 안 되는 판은 모두 몇 개(또는 해 본 모습의 수) */
  function solutionPages(round, solution) {
    const { board } = round;
    if (!solution.possible) {
      const search = solution.reason === 'search';
      const say = search ? fill(T.solution['impossible-search'], { n: solution.tried }) : fill(T.solution.impossible, { total: solution.total });
      const note = search ? fill(T.solution['search-note'], { n: solution.tried }) : fill(T.solution['reason-note'], { total: solution.total });
      return [{ say, nodes: [rowOf([pileCard({ heaps: board.heaps, names }, note, { big: true })])] }];
    }
    return [{ say: fill(T.solution.possible, { k: solution.min, n: solution.share }), nodes: [rowOf(stepCards(board, solution))] }];
  }

  /** "왜 그럴까?": 모두 몇 개를 적어 가다 그대로인 것을 알아챈다 → 똑같은 모습의 수 → 끝에서 거꾸로 → 반으로 쪼갤 수 없는 판 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map((item) => pileCard({ heaps: item.heaps, names, arrows: item.arrows ?? [], ring: item.ring === true }, item.note, { mid: true })))];
      },
    }));
  }

  // ---- 직접 만들기: 그릇 수를 정하고 그릇을 눌러 구슬을 넣거나 뺀다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? madeOf(saved.heaps) : copyBoard(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { heaps } = draft;
    const total = totalOf(heaps);
    $('piles-make-n').textContent = fill(T.make.size, { n: heaps.length });
    $('piles-make-fewer').disabled = heaps.length <= MIN_BOWLS;
    $('piles-make-more').disabled = heaps.length >= MAX_BOWLS;
    $('piles-make-clear').disabled = total === 0;
    for (const button of $('piles-make-tool').querySelectorAll('[data-tool]')) button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
    // 판의 높이는 구슬 20개 더미에 맞추고, 한 그릇이 그보다 많아질 때만 높인다
    drawPiles($('piles-make-board'), { heaps, total: Math.max(MAX_TOTAL / 2, ...heaps), names, labels: labelsFor(heaps.length), onBowl: tapDraft });
    $('piles-make-result').textContent = made ? made.line : '';
    $('piles-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('piles-make-play').disabled = madeBoard() === null;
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

  function tapDraft(bowl) {
    const heaps = draft.heaps.slice();
    if (tool === 'remove') {
      if (heaps[bowl] === 0) return;
      heaps[bowl] -= 1;
    } else {
      if (totalOf(heaps) >= MAX_TOTAL) {
        frame.talkers.make.say(fill(T.make.full, { n: MAX_TOTAL }));
        return;
      }
      heaps[bowl] += 1;
    }
    changeDraft(madeOf(heaps));
  }

  /** 그릇 수를 바꾼다. 남는 그릇의 구슬은 그대로 두고, 없어지는 그릇의 구슬은 뺀다. 새 그릇은 비어 있다 */
  function resize(n) {
    if (n < MIN_BOWLS || n > MAX_BOWLS) return;
    changeDraft(madeOf(Array.from({ length: n }, (_, bowl) => draft.heaps[bowl] ?? 0)));
  }

  function pickTool(next) {
    tool = next;
    drawMake();
  }

  /** 아이가 만든 판을 풀이 프로그램으로 풀어서 알려 준다. 되면 가장 적게 옮기는 차례를, 안 되면 모두 몇 개(또는 해 본 모습의 수)를 그린다 */
  function solveDraft() {
    const board = madeOf(draft.heaps);
    if (totalOf(board.heaps) < MIN_TOTAL) {
      made = { line: T.make.few, node: null };
      drawMake();
      frame.talkers.make.say(T.make.few);
      return;
    }
    if (isEqual(board.heaps)) {
      made = { line: T.make.done, node: null };
      drawMake();
      frame.talkers.make.say(T.make.done);
      return;
    }
    const result = solveOnce(board);
    if (result.possible) {
      const row = rowOf(stepCards(board, result));
      row.prepend(Object.assign(document.createElement('p'), { className: 'strip-note pl-make-note', textContent: T.make['picture-possible'] }));
      made = { line: fill(T.make.possible, { n: result.share, k: result.min }), node: row };
    } else if (result.reason === 'count') {
      made = { line: fill(T.make.impossible, { total: result.total }), node: pileCard({ heaps: board.heaps, names }, fill(T.make['picture-impossible'], { total: result.total })) };
    } else {
      made = { line: fill(T.make['impossible-search'], { n: result.tried }), node: pileCard({ heaps: board.heaps, names }, fill(T.make['picture-search'], { n: result.tried })) };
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
      solution: { possible: result.possible, min: result.min, total: result.total, share: result.share, reason: result.reason, tried: result.tried },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 구슬이 둘보다 적거나 이미 똑같으면 null */
  function madeBoard() {
    if (!draft || checkBoard(draft) !== null || isEqual(draft.heaps)) return null;
    return madeOf(draft.heaps);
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
  $('piles-impossible').addEventListener('click', sayImpossible);
  $('piles-stop').addEventListener('click', stop);
  $('piles-tool').addEventListener('click', toggleTotal);
  $('piles-make-fewer').addEventListener('click', () => resize(draft.heaps.length - 1));
  $('piles-make-more').addEventListener('click', () => resize(draft.heaps.length + 1));
  for (const button of $('piles-make-tool').querySelectorAll('[data-tool]')) button.addEventListener('click', () => pickTool(button.dataset.tool));
  $('piles-make-clear').addEventListener('click', () => changeDraft(madeOf(draft.heaps.map(() => 0))));
  $('piles-make-solve').addEventListener('click', solveDraft);
  $('piles-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 그릇마다 구슬 수, 정한 횟수
      trail: [], // 처음 모습에서 지금까지 한 옮기기([주는 그릇, 받는 그릇])
      moveCount: 0, // 이 판에서 한 옮기기의 수(무르고 되돌리기 전의 것까지 모두)
      undoCount: 0,
      resetCount: 0,
      refuseCount: 0, // 받을 수 없는 그릇을 누른 수
      loopCount: 0, // 지나온 모습으로 돌아온 수
      loopSaid: false,
      usedCount: 0, // 정한 횟수를 다 옮겼는데 똑같지 않았던 수
      overCount: 0, // 가장 적은 수보다 많이 옮겨 똑같아진 수
      best: null, // 가장 적게 옮기기에서 똑같이 만든 가장 적은 횟수
      stopped: false, // "여기까지 할래요"로 끝냈는가
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요")
      toolOn: false, // 지금 "모두 몇 개"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && saved.board.limit === null;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    const rung = rungOf(saved.level);
    return rung.mode === saved.mode && rung.bowls === saved.board.heaps.length && (saved.mode === 'limit') === (saved.board.limit !== null);
  };

  return {
    id: FORMAT,
    T,
    padId: 'piles-pad',
    makeId: 'make-piles',
    // 규칙 글이 세 문장이라 판 위에 두면 그릇과 구슬이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-piles-sample', blank: 'home-piles-blank', ask: 'home-piles-ask', play: 'home-piles-play', pick: 'home-piles-pick', make: 'home-piles-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!replay(saved.board, saved.trail).ok) return false;
      if (![saved.moveCount, saved.undoCount, saved.resetCount, saved.refuseCount, saved.loopCount, saved.usedCount, saved.overCount, saved.impossibleCount, saved.wrongCount, saved.toolCount].every(count)) return false;
      if (!(saved.best === null || count(saved.best))) return false;
      return [saved.loopSaid, saved.stopped, saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('piles-board').hidden = !on;
      $('piles-count').hidden = !on;
      $('piles-tool').hidden = !on;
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
      if (round.mode === 'limit') return `${T.rules.move} ${fill(T.asks.limit, { k: limitOf(round) })}`;
      if (round.mode === 'fewest') return `${T.rules.move} ${T.asks.fewest}`;
      return `${T.rules.move} ${T.asks[hasImpossible(round) ? 'maybe' : 'equal']}`;
    },
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.trail.length > 0 || round.moveCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const state = now(round);
      return { heaps: state.heaps.join(','), moves: state.moves, lifted, toolOn: round.toolOn, best: round.best };
    },
    /** 이 판보다 작은 판: 구슬이 적은 같은 종류의 판(안 되는 판에서는 같은 까닭으로 안 되는 작은 판도) */
    smaller: (round, turn) => smallerPiles({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const state = now(round);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, min: solution.min, total: solution.total, share: solution.share, reason: solution.reason, tried: solution.tried },
        // 질문 힌트와 "모두 몇 개"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 길과 모습
        trail: round.trail,
        heaps: state.heaps.join(','),
        count: state.moves,
        best: round.best,
        reachedBest: round.best !== null && round.best === solution.min,
        stopped: round.stopped,
        moveCount: round.moveCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        refuseCount: round.refuseCount,
        loopCount: round.loopCount,
        usedCount: round.usedCount,
        overCount: round.overCount,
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
    /** 글자판: 그릇은 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다). Escape는 고른 그릇을 내려놓는다 */
    onKey(event) {
      if ($('piles-pad').hidden || event.key !== 'Escape' || lifted === null) return;
      lifted = null;
      draw();
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawPiles(root, { heaps: board.heaps, names, small: true });
    },
    drawBlank(root) {
      drawPiles(root, { ...BLANK, names, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 모습 */
    drawResume(root, saved) {
      drawPiles(root, { heaps: replay(saved.board, saved.trail ?? []).heaps, total: totalOf(saved.board.heaps), names, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawPiles(root, { ...BLANK, names, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawPiles(root, { heaps: board.heaps, names, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
    /** 가장 좋은 기록(공책에 저절로 남는다). 가장 적게 옮기기 판에서 한 번도 똑같이 만들지 않았으면 null. 적을수록 좋은 기록이다 */
    bestOf: (round) => (round.mode !== 'fewest' || round.best === null ? null : { value: -round.best, name: fill(T.notebook.best, { k: round.best }) }),
  };
}
