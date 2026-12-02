// 같은 수 카드 사이에 끼워 넣기: 판 화면에서 이 형식이 맡는 부분(자리의 줄, 남은 카드, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/cardgap.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 오른쪽 칸에서 카드(수)를 고르고 빈자리를 누르면 놓인다. 그 수가 더 남아 있으면 고른 채로 있다. 놓인 카드를 누르면 오른쪽으로 돌아온다.
// 미리 놓인 카드는 옮길 수 없다. 같은 수 한 장이 놓여 있을 때 그 수를 고르면 짝이 갈 수 있는 빈자리에 점선 테두리가 생긴다(규칙을 그대로 보이는 사실).
// 카드를 다 놓으면: 모든 쌍의 사이가 맞으면 끝난다. 아니면 사이가 맞지 않는 쌍 가운데 가장 작은 수 하나의 사실만 말한다("두 3 사이에 카드가 2장 있어요").
// 안 되는 판이 섞이는 판(1, 3, 4, 5단계와 직접 만든 판)은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말하고 판은 이어진다.
//   "자리마다 해와 달"을 켜면 자리에 해와 달을 번갈아 그리고, 판 아래에 빈 해 자리와 빈 달 자리의 수를 적는다. 될지 안 될지는 말하지 않는다. 처음 켜면 힌트 하나로 센다.
//   안 되는 판을 "불가능해요"로 끝내면 까닭을 판에 보인다: 무늬로 안 되는 판은 해와 달, 짝이 갈 자리가 없는 판은 그 카드의 고리와 막힌 자리.
import T from '../content/cardgap.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, solveOnce } from '../core/cardgap-ladder.js';
import { MAX_N, MIN_N, RULES, checkBoard, copyBoard, distanceOf, emptyBoard, emptyByPattern, givenCount, judge, mixedNumbers, partnerSpots, sameNumbers, seatsOf } from '../core/cardgap.js';
import { smallerCardgap } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { boardCard, drawBoard, drawHand } from '../ui/cardgap-board.js';

const FORMAT = 'cardgap';
const MODES = ['small', 'four', 'maybe', 'given', 'big', 'made'];
/** 기록에 남기는 무르기 차례와 채워 본 줄의 수의 위 끝 */
const MAX_MOVES = 400;
const MAX_TRIES = 200;
/** 처음 화면과 판 고르기에 그리는 빈 판 */
const BLANK = [0, 0, 0, 0, 0, 0];
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { n: 5, rule: 'gap' };

const count = (value) => Number.isInteger(value) && value >= 0;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createCardgap(frame) {
  const { $, log } = frame;
  let draft = null; // 직접 만들기에서 정한 판 { n, rule }
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 바꾸면 지운다)

  const hasImpossible = (round) => round.mode === 'made' || rungOf(round.level).mixesNo === true;
  /** 끝난 안 되는 판은 까닭을 보인다 */
  const reasonShown = (round, solution) => round.done && solution && !solution.possible;

  /** 수마다 남은 장수 */
  function leftOf(round) {
    const left = new Array(round.board.n + 1).fill(2);
    left[0] = 0;
    for (const value of round.seats) if (value > 0) left[value] -= 1;
    return left;
  }

  /** 미리 놓인 자리들 */
  const fixedSeats = (board) => board.given.flatMap((value, seat) => (value > 0 ? [seat] : []));

  /** 자리의 이름(읽어 줄 것): 카드와 무늬 */
  function seatFace(round, seat, patterns) {
    const value = round.seats[seat];
    const parts = [value === 0 ? T.empty : fill(T[round.board.given[seat] > 0 ? 'fixed' : 'card'], { n: value })];
    if (patterns) parts.push(T.patterns[seat % 2]);
    return parts.join(', ');
  }

  /** 고른 수의 짝이 갈 수 있는 자리(같은 수 한 장만 놓여 있을 때) */
  function spotsOf(round) {
    const k = round.picked;
    if (!k) return [];
    const placed = seatsOf(round.seats, k);
    if (placed.length !== 1) return [];
    return partnerSpots(round.board.rule, round.seats, k, placed[0]);
  }

  /** 짝이 갈 자리가 없는 카드의 막힌 자리(판 안의 것만) */
  function blockedOf(board, stuck) {
    const d = distanceOf(board.rule, stuck.k);
    return [stuck.seat - d, stuck.seat + d].filter((spot) => spot >= 0 && spot < board.given.length);
  }

  // ---- 판 ----
  function draw() {
    const { round, solution } = frame;
    const { board } = round;
    const playing = !round.done;
    const reason = reasonShown(round, solution);
    const patterns = (reason && solution.reason === 'pattern') || (round.toolOn && playing);
    const stuck = reason && solution.reason === 'stuck' ? solution.stuck : null;
    drawBoard($('cardgap-board'), {
      seats: round.seats,
      given: fixedSeats(board),
      patterns,
      spots: playing ? spotsOf(round) : [],
      stuck: stuck ? stuck.seat : null,
      blocked: stuck ? blockedOf(board, stuck) : [],
      labels: {
        board: fill(T.labels.board, { n: round.seats.length }),
        seat: (seat) => fill(T.labels.seat, { no: seat + 1, face: seatFace(round, seat, patterns) }),
      },
      onTap: playing ? tapSeat : undefined,
    });
    // 판 아래: 남은 카드, 도구를 켜면 빈 해 자리와 빈 달 자리
    $('cardgap-status').textContent = statusOf(round, solution);
    const counts = emptyByPattern(round.seats);
    $('cardgap-pattern').hidden = !(round.toolOn && playing);
    $('cardgap-pattern').textContent = fill(T.status.pattern, { n: counts.sun, k: counts.moon });
    // 오른쪽 칸: 남은 카드
    drawHand($('cardgap-hand'), {
      left: leftOf(round),
      selected: playing ? round.picked : 0,
      label: (k, n) => fill(T.labels.hand, { n: k, k: n }),
      onPick: playing ? pickCard : undefined,
    });
    $('undo').disabled = !playing || round.moves.length === 0;
    $('reset').disabled = !playing || round.seats.every((value, seat) => value === board.given[seat]);
    $('cardgap-maybe').hidden = !hasImpossible(round);
    $('cardgap-impossible').disabled = !playing;
    // 도구: 자리마다 해와 달(안 되는 판이 섞이는 판). 끝난 판에서는 누를 수 없다.
    $('cardgap-tool').hidden = !hasImpossible(round);
    $('cardgap-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('cardgap-tool').setAttribute('aria-pressed', String(round.toolOn && playing));
    $('cardgap-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, solution) {
    if (reasonShown(round, solution)) return solution.reason === 'stuck' ? T.status['reason-stuck'] : T.status['reason-pattern'];
    if (round.done) return T.status.done;
    const left = round.seats.filter((value) => value === 0).length;
    if (left === 0) return T.status.full;
    if (round.placeCount === 0) return T.status.start;
    return fill(T.status.left, { n: left });
  }

  // ---- 놓기 ----
  /** 남은 카드를 골랐다. 고른 것을 다시 누르면 고르지 않은 것으로 */
  function pickCard(k) {
    const { round } = frame;
    if (!round || round.done || !Number.isInteger(k) || k < 1 || k > round.board.n) return;
    if (leftOf(round)[k] === 0) return;
    round.picked = round.picked === k ? 0 : k;
    frame.note('pick', { k: round.picked });
    draw();
    frame.keep();
  }

  /** 자리를 눌렀다: 빈자리면 고른 카드를 놓고, 놓인 카드면 오른쪽으로 돌려보낸다 */
  function tapSeat(seat) {
    const { round } = frame;
    if (!round || round.done || !Number.isInteger(seat) || seat < 0 || seat >= round.seats.length) return;
    if (round.board.given[seat] > 0) {
      frame.say(T.play.fixed);
      return;
    }
    const next = round.seats.slice();
    if (next[seat] > 0) {
      next[seat] = 0;
      change(next, 'take', { seat });
      return;
    }
    const k = round.picked;
    if (!k || leftOf(round)[k] === 0) {
      frame.say(T.play['pick-first']);
      return;
    }
    next[seat] = k;
    change(next, 'place', { seat, k });
  }

  function change(next, type, detail) {
    const { round } = frame;
    round.moves = [...round.moves, { seats: round.seats.slice() }].slice(-MAX_MOVES);
    round.seats = next;
    round.placeCount += 1;
    // 그 수가 다 놓였으면 고른 것을 푼다
    if (round.picked && leftOf(round)[round.picked] === 0) round.picked = 0;
    frame.note(type, detail);
    if (next.every((value) => value > 0)) {
      judgeFull();
      return;
    }
    draw();
    frame.persist();
  }

  /** 카드를 다 놓았다: 모든 쌍이 맞으면 끝, 아니면 사이가 맞지 않는 쌍 가운데 가장 작은 수 하나를 말한다 */
  function judgeFull() {
    const { round } = frame;
    const key = round.seats.join(',');
    const fresh = !round.tries.includes(key);
    if (fresh) round.tries = [...round.tries, key].slice(-MAX_TRIES);
    const { wrong } = judge(round.board.rule, round.seats);
    if (wrong.length === 0) {
      round.answers.push({ t: frame.stamp(), answer: `row:${key}`, correct: true, guess: null });
      frame.note('answer', { answer: key, correct: true });
      frame.finish('solved');
      return;
    }
    round.answers.push({ t: frame.stamp(), answer: `row:${key}`, correct: false, guess: 'gap-off' });
    frame.note('answer', { answer: key, correct: false, guess: 'gap-off' });
    draw();
    frame.persist();
    if (!fresh) {
      frame.say(T.play.again);
      return;
    }
    const [first] = wrong;
    frame.say(first.between === 0 ? fill(T.play.touch, { n: first.k }) : fill(T.play.gap, { n: first.k, k: first.between }));
  }

  function undo() {
    const { round } = frame;
    if (round.done || round.moves.length === 0) return;
    const last = round.moves.at(-1);
    round.moves = round.moves.slice(0, -1);
    round.seats = last.seats.slice();
    round.undoCount += 1;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(사이가 맞지 않는 쌍, 되는 판이라는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  /** 처음으로: 미리 놓인 카드만 남긴다. 되돌린 것도 무르기로 돌아올 수 있다 */
  function reset() {
    const { round } = frame;
    const start = round.board.given.slice();
    if (round.done || round.seats.join(',') === start.join(',')) return;
    round.moves = [...round.moves, { seats: round.seats.slice() }].slice(-MAX_MOVES);
    round.seats = start;
    round.picked = 0;
    round.resetCount += 1;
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
    frame.persist();
    draw();
    frame.say(T.play[round.placeCount === 0 ? 'possible-press-untried' : 'possible-press']);
  }

  // ---- 도구 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done || !hasImpossible(round)) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    frame.note('pattern-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  const listOf = (numbers) => numbers.join(', ');

  /** 안 되는 까닭: 무늬마다 놓이는 쌍, 짝이 갈 자리가 없는 카드, 또는 모든 경우를 해 봤다는 것 */
  function reasonLines(board, solution) {
    if (solution.reason === 'pattern') {
      const lines = [];
      const same = sameNumbers(board.n, board.rule);
      const mixed = mixedNumbers(board.n, board.rule);
      if (same.length > 0) lines.push(fill(T.right['reason-same'], { face: listOf(same) }));
      if (mixed.length > 0) lines.push(fill(T.right['reason-mixed'], { face: listOf(mixed) }));
      return lines;
    }
    if (solution.reason === 'stuck') {
      // 짝이 갈 두 자리가 모두 판 밖이면 그렇게, 하나라도 판 안이면 막혀 있다고 말한다
      const key = blockedOf(board, solution.stuck).length === 0 ? 'reason-edge' : 'reason-stuck';
      return [fill(T.right[key], { n: solution.stuck.k, k: distanceOf(board.rule, solution.stuck.k) })];
    }
    return [T.right['reason-search']];
  }

  /** 맞게 놓는 방법의 수(빈 판은 거꾸로 놓은 줄도 셌다는 말을 붙인다) */
  function countLines(board, solution) {
    if (solution.count === 1) return [T.right['count-one']];
    const lines = [fill(T.right.count, { n: solution.count })];
    if (givenCount(board) === 0) lines.push(T.right.mirror);
    return lines;
  }

  function rightLine(round, solution) {
    const tries = round.tries.length;
    if (round.answers.at(-1)?.answer === 'impossible') {
      return [tries > 0 ? fill(T.right['impossible-tried'], { k: tries }) : T.right['impossible-untried'], ...reasonLines(round.board, solution)];
    }
    const parts = [T.right.done];
    if (tries > 1) parts.push(fill(T.right['done-tries'], { k: tries }));
    parts.push(...countLines(round.board, solution));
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

  /** 안 되는 판의 그림: 해와 달, 또는 짝이 갈 자리가 없는 카드 */
  function reasonCard(board, solution, size) {
    if (solution.reason === 'stuck') {
      return boardCard({ seats: board.given.slice(), given: fixedSeats(board), stuck: solution.stuck.seat, blocked: blockedOf(board, solution.stuck) }, T.solution['stuck-note'], size);
    }
    return boardCard({ seats: board.given.slice(), given: fixedSeats(board), patterns: true }, T.solution['pattern-note'], size);
  }

  /** 풀이: 되는 판은 맞게 놓은 한 가지, 안 되는 판은 까닭 */
  function solutionPages(round, solution) {
    const { board } = round;
    if (!solution.possible) {
      const say = [T.solution.impossible, ...reasonLines(board, solution)].join(' ');
      return [{ say, nodes: [rowOf([reasonCard(board, solution, { big: true })])] }];
    }
    const say = [T.solution.possible, ...countLines(board, solution)].join(' ');
    return [{ say, nodes: [rowOf([boardCard({ seats: solution.seats, given: fixedSeats(board) }, T.solution.note, { big: true })])] }];
  }

  /** "왜 그럴까?": 다섯 쌍에서 막혔다 → 해와 달 → 다섯 쌍의 해 자리 셈 → 셈으로는 되는데 안 되는 판 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const size = slide.figures.length >= 3 ? {} : slide.figures.length === 1 ? { big: true } : { mid: true };
        return [
          rowOf(
            slide.figures.map((item) => {
              const board = { n: item.n, rule: 'gap', given: item.seats.map((value, seat) => ((item.given ?? []).includes(seat) ? value : 0)) };
              const stuck = Number.isInteger(item.stuck) ? item.stuck : null;
              const blocked = stuck === null ? [] : blockedOf(board, { k: item.seats[stuck], seat: stuck });
              return boardCard({ seats: item.seats, given: item.given ?? [], patterns: item.patterns === true, stuck, blocked }, item.note, size);
            }),
          ),
        ];
      },
    }));
  }

  // ---- 직접 만들기: 쌍의 수와 규칙을 정한다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && typeof saved === 'object' && Number.isInteger(saved.n) && saved.n >= MIN_N && saved.n <= MAX_N && RULES.includes(saved.rule)) return { n: saved.n, rule: saved.rule };
    return { ...FIRST_DRAFT };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { n, rule } = draft;
    $('cardgap-make-n').textContent = fill(T.make.size, { n });
    $('cardgap-make-fewer').disabled = n <= MIN_N;
    $('cardgap-make-more').disabled = n >= MAX_N;
    for (const button of $('cardgap-make-rules').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.rule === rule));
    $('cardgap-make-rule-note').textContent = T.make[`rule-note-${rule}`];
    // 가운데 판: 선생님이 따지기 전에는 빈 줄, 따진 뒤에는 맞게 놓은 한 가지나 해 자리와 달 자리
    drawBoard($('cardgap-make-board'), { seats: new Array(2 * n).fill(0), ...(made?.view ?? {}), labels: { board: fill(T.labels['make-board'], { n: 2 * n }) } });
    $('cardgap-make-result').textContent = made ? made.line : '';
    $('cardgap-make-picture').textContent = made?.note ?? '';
  }

  function changeDraft(next) {
    // 선생님이 따져 준 뒤에 판을 바꾸면, 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    const said = made !== null;
    draft = next;
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 아이가 정한 판을 풀이 프로그램으로 따져서 알려 준다. 되면 맞게 놓는 방법의 수와 한 가지, 안 되면 까닭 */
  function solveDraft() {
    const board = madeBoard();
    const result = solveOnce(board);
    if (result.possible) {
      const line = result.count === 1 ? T.make['possible-one'] : [fill(T.make.possible, { n: result.count }), T.right.mirror].join(' ');
      made = { line, view: { seats: result.seats }, note: T.make.picture };
    } else if (result.reason === 'pattern') {
      made = { line: [T.make.impossible, ...reasonLines(board, result)].join(' '), view: { patterns: true }, note: T.make['picture-pattern'] };
    } else {
      made = { line: T.make['impossible-search'], view: null, note: '' };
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
      solution: { possible: result.possible, count: result.count, reason: result.reason },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 쌍의 수와 규칙만 정하니 늘 있다 */
  function madeBoard() {
    if (!draft) return null;
    const board = emptyBoard(draft.n, draft.rule);
    return checkBoard(board) === null ? board : null;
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
  $('cardgap-impossible').addEventListener('click', sayImpossible);
  $('cardgap-tool').addEventListener('click', toggleTool);
  $('cardgap-make-fewer').addEventListener('click', () => changeDraft({ ...draft, n: Math.max(MIN_N, draft.n - 1) }));
  $('cardgap-make-more').addEventListener('click', () => changeDraft({ ...draft, n: Math.min(MAX_N, draft.n + 1) }));
  $('cardgap-make-rules').addEventListener('click', (event) => {
    const rule = event.target.closest('button')?.dataset.rule;
    if (!RULES.includes(rule) || rule === draft.rule) return;
    changeDraft({ ...draft, rule });
  });
  $('cardgap-make-solve').addEventListener('click', solveDraft);
  $('cardgap-make-play').addEventListener('click', playDraft);
  // 글(처음 화면 파일에 적지 않는다)
  for (const button of $('cardgap-make-rules').querySelectorAll('button')) button.textContent = T.make[`rule-${button.dataset.rule}`];
  $('cardgap-hand-note').textContent = T['hand-note'];

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    const start = copyBoard(board);
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: start, // 판: 쌍의 수, 규칙, 미리 놓인 카드
      seats: start.given.slice(), // 자리마다 카드(0은 빈자리)
      picked: 0, // 고른 카드(0은 고르지 않음)
      moves: [], // 무르기에 쓰는 차례: { seats: 그 전의 자리 }
      tries: [], // 다 채워 본 줄(같은 줄은 한 번)
      placeCount: 0, // 카드를 놓거나 돌려보낸 수
      undoCount: 0,
      resetCount: 0,
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요")
      toolOn: false, // 지금 "자리마다 해와 달"을 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  };

  /** 자리의 카드가 판에 맞는가(미리 놓인 카드는 그대로, 수마다 두 장까지) */
  const seatsOk = (list, board) => {
    if (!Array.isArray(list) || list.length !== board.given.length || !list.every((value) => Number.isInteger(value) && value >= 0 && value <= board.n)) return false;
    if (!board.given.every((value, seat) => value === 0 || list[seat] === value)) return false;
    for (let k = 1; k <= board.n; k++) if (list.filter((value) => value === k).length > 2) return false;
    return true;
  };

  return {
    id: FORMAT,
    T,
    padId: 'cardgap-pad',
    makeId: 'make-cardgap',
    // 규칙 글이 두세 문장이라 판 위에 두면 판이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-cardgap-sample', blank: 'home-cardgap-blank', ask: 'home-cardgap-ask', play: 'home-cardgap-play', pick: 'home-cardgap-pick', make: 'home-cardgap-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!seatsOk(saved.seats, saved.board) || !Array.isArray(saved.moves) || !saved.moves.every((move) => seatsOk(move?.seats, saved.board))) return false;
      if (!Number.isInteger(saved.picked) || saved.picked < 0 || saved.picked > saved.board.n) return false;
      if (!Array.isArray(saved.tries) || !saved.tries.every((key) => typeof key === 'string')) return false;
      if (![saved.placeCount, saved.undoCount, saved.resetCount, saved.impossibleCount, saved.wrongCount, saved.toolCount].every(count)) return false;
      return [saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('cardgap-board').hidden = !on;
      $('cardgap-count').hidden = !on;
      if (!on) $('cardgap-tool').hidden = true;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {},
    draw,
    ended() {
      frame.round.picked = 0;
    },
    ruleLine: (round) => `${T.rules[round.board.rule]} ${T.asks[hasImpossible(round) ? 'maybe' : 'free']}`,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.placeCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { seats: round.seats.join(','), left: round.seats.filter((value) => value === 0).length, tries: round.tries.length, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 쌍이 더 적은 판. 안 되는 판에서는 같은 까닭으로 안 되는 작은 판도 */
    smaller: (round, turn) => smallerCardgap({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, count: solution.count, reason: solution.reason, stuck: solution.stuck },
        // 질문 힌트와 도구를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 자리와 다 채워 본 줄
        seats: round.seats.slice(),
        tries: round.tries,
        placeCount: round.placeCount,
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
    /** 글자판: 자리와 카드 단추는 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다) */
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawBoard(root, { seats: board.given.slice(), given: fixedSeats(board), small: true });
    },
    drawBlank(root) {
      drawBoard(root, { seats: BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 놓은 모습 */
    drawResume(root, saved) {
      const { board } = saved;
      const seats = Array.isArray(saved.seats) && saved.seats.length === board.given.length ? saved.seats : board.given;
      drawBoard(root, { seats, given: fixedSeats(board), small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBoard(root, { seats: BLANK, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawBoard(root, { seats: board.given.slice(), given: fixedSeats(board), small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
