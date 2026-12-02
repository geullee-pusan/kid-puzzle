// 통 세 개로 물 재기: 판 화면에서 이 형식이 맡는 부분(판, 물 붓기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/jugs.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 물이 든 통이나 수도를 누르면 붓는 곳으로 고르고(굵은 테두리), 부을 수 있는 통과 버리는 곳에 점선 테두리가 생긴다.
//   그곳을 누르면 붓는다(한 번). 붓는 통이 비거나 받는 통이 가득 차면 멈춘다. 수도는 통을 가득 채우고, 버리는 곳은 통을 비운다.
//   고른 것을 다시 누르면 고르기를 그만둔다. 부을 수 없는 곳을 누르면 붓지 않고 판 아래에 사실 한 줄을 적는다(빈 통, 가득 찬 통).
// 어느 통에든 만들 양이 들면(두 통에 나누는 판은 두 통에 그 양씩 들면) 끝난다. 끝나면 선생님은 가장 적은 붓기 수를 사실로 말한다.
//   정한 횟수 안에(4단계): 정한 횟수를 다 부으면 더 붓지 못하고, 무르거나 처음으로 돌아가 다시 해 볼 수 있다.
// 안 되는 판은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말하고 판은 그대로 이어진다.
//   안 되는 판이 섞이는 단계(3단계)와 직접 만든 판에만 그 단추가 있다.
// 왼쪽 칸의 "나온 양 점 찍기"를 켜면 판 아래 수직선에 지금까지 어느 통에든 들었던 양마다 점을 찍는다(무른 뒤에도 한 번 나온 양은 남는다).
//   무엇이 안 나오는지는 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
// 안 되는 판을 "불가능해요"로 끝내면 수직선에 나올 수 있는 양을 모두 찍어 보인다.
import T from '../content/jugs.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard as madeOf, nextSeed, rungOf, solveOnce } from '../core/jugs-ladder.js';
import { DRAIN, MAX_JUGS, MAX_SIZE, MIN_JUGS, MIN_SIZE, TAP, biggest, checkBoard, copyBoard, pourOf, reached, refusalOf, replay, seenAmounts, targetsOf } from '../core/jugs.js';
import { smallerJugs } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { drawJugs, jugCard, lineCard } from '../ui/jugs-board.js';

const FORMAT = 'jugs';
const MODES = ['two', 'closed', 'maybe', 'limit', 'big', 'made'];
/** 처음 화면과 판 고르기에 그리는 빈 판(빈 통 셋) */
const BLANK = { sizes: [4, 7, 9], water: [0, 0, 0], tap: false, counts: false };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { sizes: [4, 9], tap: true, goal: 6, two: false };
/** "모든 경우 펼쳐 보기"로 모습을 모두 그려 보이는 가장 많은 모습 수 */
const SPREAD_MAX = 12;

const count = (value) => Number.isInteger(value) && value >= 0;

/** 직접 만들기에서 만들던 판으로 쓸 수 있는 값인가 */
function draftOk(draft) {
  if (!draft || !Array.isArray(draft.sizes) || draft.sizes.length < MIN_JUGS || draft.sizes.length > MAX_JUGS) return false;
  if (!draft.sizes.every((size) => Number.isInteger(size) && size >= MIN_SIZE && size <= MAX_SIZE)) return false;
  return typeof draft.tap === 'boolean' && typeof draft.two === 'boolean' && Number.isInteger(draft.goal) && draft.goal >= 1 && draft.goal <= MAX_SIZE;
}

/** 붓는 곳/받는 곳을 판이 쓰는 수로: 수도와 버리는 곳은 -1 */
const fromOf = (spot) => (spot === 'tap' ? TAP : spot);
const toOf = (spot) => (spot === 'drain' ? DRAIN : spot);

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createJugs(frame) {
  const { $, log } = frame;
  let lifted = null; // 붓는 곳으로 고른 것: 통 번호나 'tap'(아직 붓지 않았다)
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판 { sizes, tap, goal, two }
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const names = { jugs: T.labels.names, tap: T.labels.tap, drain: T.labels.drain };
  const sizeTexts = (sizes) => sizes.map((size) => fill(T.labels.size, { n: size }));
  const now = (round) => replay(round.board, round.trail);
  const hasImpossible = (round) => ['maybe', 'made'].includes(round.mode);
  const limitOf = (round) => round.board.limit ?? null;
  const usedUp = (round, state) => limitOf(round) !== null && state.moves >= limitOf(round) && !reached(round.board, state.water);
  /** 끝난 안 되는 판은 까닭을 보이려고 나올 수 있는 양을 모두 찍는다 */
  const reasonShown = (round, solution) => round.done && Boolean(solution && !solution.possible);
  /** 두 통에 나누는 판은 그 판의 말(이름 끝에 -two)을 쓴다 */
  const twoKey = (board, key) => (board.two ? `${key}-two` : key);
  /** 만들 양이 든 통들 */
  const goalJugs = (board, water) => water.flatMap((value, jug) => (value === board.goal ? [jug] : []));

  /** 읽어 주는 이름 */
  const labelsFor = (n) => ({
    board: fill(T.labels.board, { n }),
    jug: (face, amount, size) => fill(T.labels.jug, { face, n: amount, k: size }),
    tap: T.labels['tap-said'],
    drain: T.labels['drain-said'],
  });

  /** 방금 한 붓기와 옮겨 간 양(없으면 null) */
  function lastOf(round) {
    if (round.trail.length === 0) return null;
    const move = round.trail.at(-1);
    const before = replay(round.board, round.trail.slice(0, -1)).water;
    return { move, n: pourOf(round.board, before, move[0], move[1]).moved };
  }

  /** 수직선: 끝난 안 되는 판은 나올 수 있는 양, 도구를 켜면 지금까지 나온 양 */
  function lineOf(round, solution) {
    const { board } = round;
    if (reasonShown(round, solution)) return { top: Math.max(biggest(board.sizes), board.goal), dots: solution.reach, goal: board.goal };
    if (round.toolOn && !round.done) return { top: Math.max(biggest(board.sizes), board.goal), dots: round.seen, goal: board.goal };
    return null;
  }

  // ---- 판 ----
  function draw() {
    const { round, solution } = frame;
    const { board } = round;
    const playing = !round.done;
    const state = now(round);
    if (!playing) lifted = null;
    const line = lineOf(round, solution);
    const from = lifted === null ? null : fromOf(lifted);
    drawJugs($('jugs-board'), {
      sizes: board.sizes,
      water: state.water,
      tap: board.tap,
      scale: Math.max(biggest(board.sizes), board.goal),
      names,
      sizeTexts: sizeTexts(board.sizes),
      lifted: from,
      targets: playing && from !== null ? targetsOf(board, state.water, from) : [],
      last: lastOf(round),
      ring: reached(board, state.water) ? goalJugs(board, state.water) : [],
      line,
      lineSpace: true,
      labels: labelsFor(board.sizes.length),
      onSpot: playing ? tapSpot : undefined,
    });
    $('jugs-moves').textContent = String(state.moves);
    $('jugs-limit-line').hidden = limitOf(round) === null;
    $('jugs-limit').textContent = String(limitOf(round) ?? '');
    // 판 아래의 높이가 늘 같게 자리는 두고 글만 감춘다
    $('jugs-seen-line').classList.toggle('jg-off', line === null);
    $('jugs-seen').textContent = line === null ? '' : line.dots.join(', ');
    $('jugs-status').textContent = flash ?? statusOf(round, solution, state);
    $('undo').disabled = !playing || round.trail.length === 0;
    $('reset').disabled = !playing || round.trail.length === 0;
    $('jugs-maybe').hidden = !hasImpossible(round);
    $('jugs-impossible').disabled = !playing;
    // 도구: 나온 양에 점을 찍는다. 끝난 판에서는 누를 수 없다.
    $('jugs-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('jugs-tool').setAttribute('aria-pressed', String(round.toolOn && playing));
    $('jugs-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, solution, state) {
    const { board } = round;
    if (reached(board, state.water) && round.trail.length > 0) {
      if (board.two) return fill(T.status['done-two'], { n: board.goal });
      return fill(T.status.done, { face: names.jugs[goalJugs(board, state.water)[0]], n: board.goal });
    }
    if (round.done) return reasonShown(round, solution) ? T.status.reason : '';
    if (lifted === 'tap') return T.status['lift-tap'];
    if (lifted !== null) return T.status.lift;
    if (usedUp(round, state)) return fill(T.status.used, { k: limitOf(round) });
    const last = lastOf(round);
    if (last) {
      const [from, to] = last.move;
      if (from === TAP) return fill(T.status.filled, { face: names.jugs[to] });
      if (to === DRAIN) return fill(T.status.emptied, { face: names.jugs[from] });
      return fill(T.status.poured, { face: names.jugs[to], n: last.n });
    }
    return T.status[board.tap ? 'start-tap' : 'start'];
  }

  // ---- 물 붓기 ----
  /** 붓는 곳으로 고를 수 있으면 고르고, 아니면 그 사실 한 줄을 적는다 */
  function lift(round, state, spot) {
    const { board } = round;
    if (spot === 'drain') flash = T.status[board.tap ? 'start-tap' : 'start'];
    else if (usedUp(round, state)) flash = fill(T.status.used, { k: limitOf(round) });
    else if (spot === 'tap') {
      if (targetsOf(board, state.water, TAP).length === 0) flash = T.status['all-full'];
      else lifted = 'tap';
    } else if (state.water[spot] === 0) flash = fill(T.status['empty-from'], { face: names.jugs[spot] });
    else if (targetsOf(board, state.water, spot).length === 0) flash = fill(T.status.nowhere, { face: names.jugs[spot] });
    else lifted = spot;
  }

  /** 수도, 통, 버리는 곳을 눌렀다: 붓는 곳을 고르고, 받는 곳을 누르면 붓는다 */
  function tapSpot(spot) {
    const { round } = frame;
    if (!round || round.done) return;
    const state = now(round);
    flash = null;
    if (lifted === null || spot === 'tap') {
      // 수도를 누르면 언제나 붓는 곳을 수도로 다시 고른다(이미 수도를 골랐으면 그만둔다)
      if (lifted === 'tap' && spot === 'tap') lifted = null;
      else {
        lifted = null;
        lift(round, state, spot);
      }
      draw();
      return;
    }
    if (lifted === spot) {
      lifted = null;
      draw();
      return;
    }
    const from = fromOf(lifted);
    const to = toOf(spot);
    const why = refusalOf(round.board, state.water, from, to);
    if (why === null) {
      pourMove(from, to);
      return;
    }
    // 붓지 않는다. 사실 한 줄만 적는다
    round.refuseCount += 1;
    frame.note('refuse', { from, to, why });
    if (why === 'tap-drain') flash = T.status['tap-drain'];
    else flash = fill(T.status['full-to'], { face: names.jugs[to] });
    draw();
    frame.persist();
  }

  /** from(통 번호, 수도는 -1)에서 to(통 번호, 버리는 곳은 -1)로 붓는다 */
  function pourMove(from, to) {
    const { round } = frame;
    const trail = [...round.trail, [from, to]];
    if (!replay(round.board, trail).ok) return;
    lifted = null;
    round.trail = trail;
    round.moveCount += 1;
    const after = now(round);
    round.seen = [...new Set([...round.seen, ...after.water])].sort((a, b) => a - b);
    frame.note('pour', { from, to });
    if (reached(round.board, after.water)) {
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
    const again = seenBefore(round, after.water);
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
  function seenBefore(round, water) {
    const key = water.join(',');
    for (let length = 0; length < round.trail.length; length++) {
      if (replay(round.board, round.trail.slice(0, length)).water.join(',') === key) return true;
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
    // 앞의 모습에 한 말(아까도 있던 모습, 정한 횟수를 다 부었다는 말)은 이제 맞지 않을 수 있으니 덮는다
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
    frame.say(fill(T.play[round.moveCount === 0 ? 'possible-press-untried' : 'possible-press'], { n: round.board.goal }));
  }

  // ---- 나온 양 점 찍기 ----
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
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  /** 안 되는 판의 까닭: 통의 크기와 나올 수 있는 양, 가장 큰 통보다 많은 양, 또는 해 본 모습의 수 */
  function reasonLines(solution, board) {
    if (solution.reason === 'big') return [fill(T.right['reason-big'], { n: board.goal, k: biggest(board.sizes) })];
    if (solution.reason === 'search') return [fill(T.right[twoKey(board, 'reason-search')], { k: solution.states, n: board.goal })];
    return [fill(T.right['reason-sizes'], { face: board.sizes.join(', ') }), fill(T.right['reason-reach'], { face: solution.reach.join(', ') })];
  }

  function rightLine(round, solution) {
    const { board } = round;
    if (round.answers.at(-1)?.answer === 'impossible') {
      const parts = [round.moveCount > 0 ? fill(T.right['impossible-tried'], { k: round.moveCount }) : T.right['impossible-untried']];
      return [...parts, ...reasonLines(solution, board)];
    }
    const back = round.undoCount + round.resetCount;
    const { moves } = now(round);
    const key = `${board.two ? 'done-two' : 'done'}-${back === 0 ? 'clean' : 'back'}`;
    const parts = [fill(T.right[key], { n: board.goal, k: moves, f: back })];
    if (round.impossibleCount > 0) parts.push(T.right['after-press']);
    // 가장 적은 붓기 수는 판정하지 않고 사실로만 말한다
    parts.push(fill(T.right.fewest, { k: solution.min }));
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards, className = 'figure-row') {
    const row = document.createElement('div');
    row.className = className;
    row.append(...cards);
    return row;
  }

  /** 그림 한 장의 값 */
  const pictureOf = (board, water, more = {}) => ({ sizes: board.sizes, water, tap: board.tap, scale: biggest(board.sizes), names, sizeTexts: sizeTexts(board.sizes), ...more });

  /** 가장 적게 붓는 차례를 한 장씩(그 장에서 다음에 하는 붓기는 화살표). 마지막 장은 만들 양이 든 모습 */
  function stepCards(board, solution) {
    const cards = [];
    let water = board.start.slice();
    solution.steps.forEach((move, index) => {
      cards.push(jugCard(pictureOf(board, water, { arrows: [move] }), index === 0 ? T.solution.start : fill(T.solution.step, { no: index })));
      water = pourOf(board, water, move[0], move[1]).water;
    });
    cards.push(jugCard(pictureOf(board, water, { ring: goalJugs(board, water) }), fill(T.solution.step, { no: solution.steps.length })));
    return cards;
  }

  /** 안 되는 판의 그림: 나올 수 있는 양을 찍은 수직선. 모든 경우를 따져야 아는 작은 판은 모습을 모두 펼친다 */
  function reasonNodes(board, solution) {
    const nodes = [rowOf([lineCard({ top: Math.max(biggest(board.sizes), board.goal), dots: solution.reach, goal: board.goal }, T.solution['reach-note'])])];
    if (solution.reason === 'search' && solution.states <= SPREAD_MAX) {
      const cards = solution.all.map((water) => jugCard(pictureOf(board, water), ''));
      nodes.push(Object.assign(document.createElement('p'), { className: 'strip-note', textContent: fill(T.solution['all-note'], { n: solution.states }) }));
      nodes.push(rowOf(cards, 'figure-row jg-spread'));
    }
    return nodes;
  }

  /** 풀이: 되는 판은 가장 적게 붓는 차례, 안 되는 판은 나올 수 있는 양 */
  function solutionPages(round, solution) {
    const { board } = round;
    if (!solution.possible) {
      const say = fill(T.solution[twoKey(board, solution.reason === 'search' ? 'impossible-search' : 'impossible')], { n: board.goal, k: solution.states });
      return [{ say, nodes: reasonNodes(board, solution) }];
    }
    return [{ say: fill(T.solution.possible, { k: solution.min }), nodes: [rowOf(stepCards(board, solution))] }];
  }

  /** "왜 그럴까?": 나온 양이 2씩 뛰어 센 수뿐 → 새 양은 더하고 뺀 양 → 1씩 뛰어 세는 통 → 수도 없는 판은 다르다 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const cards = slide.figures.map((item) => {
          // 수직선은 늘 넓게(한 줄에 하나) 그려 수가 읽히게 한다
          if (item.line) return lineCard(item.line, item.note);
          const board = { sizes: item.jugs.sizes, tap: item.jugs.tap };
          return jugCard(pictureOf(board, item.jugs.water, { arrows: item.jugs.arrows ?? [] }), item.note, { mid: true });
        });
        return [rowOf(cards)];
      },
    }));
  }

  // ---- 직접 만들기: 판의 종류, 통 수와 크기, 만들 양을 정한다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? { sizes: saved.sizes.slice(), tap: saved.tap, goal: saved.goal, two: saved.two } : { ...FIRST_DRAFT, sizes: FIRST_DRAFT.sizes.slice() };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  /** 두 통에 똑같이 나누기는 닫힌 판에서 가장 큰 통이 2씩 뛰어 세는 수일 때만 고를 수 있다 */
  const twoAllowed = (sizes, tap) => !tap && biggest(sizes) % 2 === 0;

  function drawMake() {
    const { sizes, tap, goal, two } = draft;
    const board = madeOf(draft);
    for (const button of $('jugs-make-kind').querySelectorAll('[data-kind]')) button.setAttribute('aria-pressed', String((button.dataset.kind === 'tap') === tap));
    $('jugs-make-n').textContent = fill(T.make.count, { n: sizes.length });
    $('jugs-make-fewer').disabled = sizes.length <= MIN_JUGS;
    $('jugs-make-more').disabled = sizes.length >= MAX_JUGS;
    for (let jug = 0; jug < MAX_JUGS; jug++) {
      $(`jugs-make-row-${jug}`).hidden = jug >= sizes.length;
      if (jug >= sizes.length) continue;
      $(`jugs-make-size-${jug}`).textContent = fill(T.make.size, { n: sizes[jug] });
      $(`jugs-make-size-less-${jug}`).disabled = sizes[jug] <= MIN_SIZE;
      $(`jugs-make-size-more-${jug}`).disabled = sizes[jug] >= MAX_SIZE;
    }
    $('jugs-make-goal').textContent = fill(T.make.goal, { n: board.goal });
    $('jugs-make-goal-less').disabled = two || goal <= 1;
    $('jugs-make-goal-more').disabled = two || goal >= MAX_SIZE;
    $('jugs-make-two').disabled = !twoAllowed(sizes, tap);
    $('jugs-make-two').setAttribute('aria-pressed', String(two));
    // 선생님이 따진 그림이 있으면 가운데 판에 그 그림을, 없으면 만든 판의 처음 모습을 그린다
    if (made?.node) {
      $('jugs-make-board').className = 'jg-made';
      $('jugs-make-board').replaceChildren(made.node);
    } else drawJugs($('jugs-make-board'), { ...pictureOf(board, board.start), scale: MAX_SIZE });
    $('jugs-make-result').textContent = made ? made.line : '';
    $('jugs-make-picture').textContent = made?.caption ?? '';
    $('jugs-make-play').disabled = madeBoard() === null;
  }

  function changeDraft(next) {
    // 선생님이 따져 준 뒤에 판을 고치면, 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    const said = made !== null;
    // 두 통에 나누기를 고를 수 없게 되었으면 그만둔다
    draft = { ...next, two: next.two && twoAllowed(next.sizes, next.tap) };
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  const withSize = (jug, delta) => {
    const sizes = draft.sizes.slice();
    sizes[jug] = Math.min(MAX_SIZE, Math.max(MIN_SIZE, sizes[jug] + delta));
    return sizes;
  };

  /** 통 수를 바꾼다. 새 통은 2리터에서 시작한다 */
  function resize(n) {
    if (n < MIN_JUGS || n > MAX_JUGS) return;
    changeDraft({ ...draft, sizes: Array.from({ length: n }, (_, jug) => draft.sizes[jug] ?? 2) });
  }

  /** 아이가 만든 판을 풀이 프로그램으로 풀어서 알려 준다. 되면 가장 적게 붓는 차례를, 안 되면 나올 수 있는 양(과 모든 모습)을 가운데에 그린다 */
  function solveDraft() {
    const board = madeOf(draft);
    if (reached(board, board.start)) {
      made = { line: fill(T.make.already, { n: board.goal }), node: null };
      drawMake();
      frame.talkers.make.say(made.line);
      return;
    }
    const result = solveOnce(board);
    if (result.possible) {
      const row = rowOf(stepCards(board, result), 'figure-row jg-made-steps');
      made = { line: fill(T.make[board.two ? 'possible-two' : 'possible'], { n: board.goal, k: result.min }), node: row, caption: T.make['picture-possible'] };
    } else {
      const holder = document.createElement('div');
      holder.className = 'jg-made-reason';
      holder.append(...reasonNodes(board, result));
      const line =
        result.reason === 'divisor'
          ? fill(T.make[twoKey(board, 'impossible-divisor')], { n: board.goal, face: result.reach.join(', ') })
          : result.reason === 'big'
            ? fill(T.make['impossible-big'], { n: board.goal })
            : fill(T.make[twoKey(board, 'impossible-search')], { n: board.goal, k: result.states });
      const spread = result.reason === 'search' && result.states <= SPREAD_MAX;
      made = { line, node: holder, caption: spread ? fill(T.make['picture-all'], { n: result.states }) : T.make['picture-reach'] };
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
      solution: { possible: result.possible, min: result.min, reason: result.reason, states: result.states, divisor: result.divisor, reach: result.reach },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 처음부터 만들 양이 들어 있으면 null */
  function madeBoard() {
    if (!draft) return null;
    const board = madeOf(draft);
    if (checkBoard(board) !== null || reached(board, board.start)) return null;
    return board;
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
  $('jugs-impossible').addEventListener('click', sayImpossible);
  $('jugs-tool').addEventListener('click', toggleTool);
  for (const button of $('jugs-make-kind').querySelectorAll('[data-kind]')) button.addEventListener('click', () => changeDraft({ ...draft, tap: button.dataset.kind === 'tap' }));
  $('jugs-make-fewer').addEventListener('click', () => resize(draft.sizes.length - 1));
  $('jugs-make-more').addEventListener('click', () => resize(draft.sizes.length + 1));
  for (let jug = 0; jug < MAX_JUGS; jug++) {
    $(`jugs-make-size-less-${jug}`).addEventListener('click', () => changeDraft({ ...draft, sizes: withSize(jug, -1) }));
    $(`jugs-make-size-more-${jug}`).addEventListener('click', () => changeDraft({ ...draft, sizes: withSize(jug, 1) }));
  }
  $('jugs-make-goal-less').addEventListener('click', () => changeDraft({ ...draft, goal: Math.max(1, draft.goal - 1) }));
  $('jugs-make-goal-more').addEventListener('click', () => changeDraft({ ...draft, goal: Math.min(MAX_SIZE, draft.goal + 1) }));
  $('jugs-make-two').addEventListener('click', () => changeDraft({ ...draft, two: !draft.two }));
  $('jugs-make-solve').addEventListener('click', solveDraft);
  $('jugs-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 통의 크기, 처음 물, 수도, 만들 양, 정한 횟수
      trail: [], // 처음 모습에서 지금까지 한 붓기([붓는 곳, 받는 곳])
      seen: [...new Set(board.start)].sort((a, b) => a - b), // 지금까지 어느 통에든 들었던 양(무른 뒤에도 남는다)
      moveCount: 0, // 이 판에서 부은 수(무르고 되돌리기 전의 것까지 모두)
      undoCount: 0,
      resetCount: 0,
      refuseCount: 0, // 부을 수 없는 곳을 누른 수
      loopCount: 0, // 지나온 모습으로 돌아온 수
      loopSaid: false,
      usedCount: 0, // 정한 횟수를 다 부었는데 만들 양이 없었던 수
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요")
      toolOn: false, // 지금 "나온 양 점 찍기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    const { board } = saved;
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && board.limit === null;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    const rung = rungOf(saved.level);
    if (rung.mode !== saved.mode || (saved.mode === 'limit') !== (board.limit !== null)) return false;
    if (saved.mode === 'two') return board.tap && board.sizes.length === 2;
    if (saved.mode === 'closed') return !board.tap && board.sizes.length === 3;
    if (saved.mode === 'maybe') return board.tap;
    return true;
  };

  /** 지금까지 나온 양으로 쓸 수 있는 값인가 */
  const seenOk = (saved) => Array.isArray(saved.seen) && saved.seen.every((value) => count(value) && value <= MAX_SIZE) && seenAmounts(saved.board, saved.trail).every((value) => saved.seen.includes(value));

  return {
    id: FORMAT,
    T,
    padId: 'jugs-pad',
    makeId: 'make-jugs',
    // 규칙 글이 세 문장이라 판 위에 두면 통이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-jugs-sample', blank: 'home-jugs-blank', ask: 'home-jugs-ask', play: 'home-jugs-play', pick: 'home-jugs-pick', make: 'home-jugs-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!replay(saved.board, saved.trail).ok || !seenOk(saved)) return false;
      if (![saved.moveCount, saved.undoCount, saved.resetCount, saved.refuseCount, saved.loopCount, saved.usedCount, saved.impossibleCount, saved.wrongCount, saved.toolCount].every(count)) return false;
      return [saved.loopSaid, saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('jugs-board').hidden = !on;
      $('jugs-count').hidden = !on;
      $('jugs-tool').hidden = !on;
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
      const { board } = round;
      const rule = T.rules[board.tap ? 'tap' : 'closed'];
      const values = { n: board.goal, k: limitOf(round) ?? 0 };
      if (round.mode === 'limit') return `${rule} ${fill(T.asks[board.two ? 'limit-two' : 'limit'], values)}`;
      if (hasImpossible(round)) return `${rule} ${fill(T.asks[board.two ? 'maybe-two' : 'maybe'], values)}`;
      return `${rule} ${fill(T.asks[board.two ? 'two' : 'one'], values)}`;
    },
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.trail.length > 0 || round.moveCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const state = now(round);
      return { water: state.water.join(','), moves: state.moves, lifted, toolOn: round.toolOn, seen: round.seen.join(',') };
    },
    /** 이 판보다 작은 판: 통이 작은 같은 종류의 판(안 되는 판에서는 같은 까닭으로 안 되는 작은 판도) */
    smaller: (round, turn) => smallerJugs({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const state = now(round);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, min: solution.min, reason: solution.reason, states: solution.states, divisor: solution.divisor, reach: solution.reach },
        // 질문 힌트와 "나온 양 점 찍기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 길과 모습
        trail: round.trail,
        water: state.water.join(','),
        count: state.moves,
        seen: round.seen,
        reachedMin: reached(round.board, state.water) && state.moves === solution.min,
        moveCount: round.moveCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        refuseCount: round.refuseCount,
        loopCount: round.loopCount,
        usedCount: round.usedCount,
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
    /** 글자판: 수도, 통, 버리는 곳은 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다). Escape는 고른 것을 내려놓는다 */
    onKey(event) {
      if ($('jugs-pad').hidden || event.key !== 'Escape' || lifted === null) return;
      lifted = null;
      draw();
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawJugs(root, { sizes: board.sizes, water: board.start, tap: board.tap, names, small: true });
    },
    drawBlank(root) {
      drawJugs(root, { ...BLANK, names, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 모습 */
    drawResume(root, saved) {
      drawJugs(root, { sizes: saved.board.sizes, water: replay(saved.board, saved.trail ?? []).water, tap: saved.board.tap, names, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawJugs(root, { ...BLANK, names, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawJugs(root, { sizes: board.sizes, water: board.start, tap: board.tap, names, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
