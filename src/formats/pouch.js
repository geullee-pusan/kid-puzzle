// 가장 나쁜 주머니: 판 화면에서 이 형식이 맡는 부분(판, 손으로 꺼내 보기, 숫자판과 선생님의 꺼내기, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/pouch.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 주머니 속 구슬은 다 보인다. 물음은 "적어도 몇 개를 꺼내면 반드시 …?"이다(같은 색 k개, 정한 색 k개, 모든 색 하나씩, 서로 다른 색 둘).
// 손으로 꺼내 보기: 주머니의 색 묶음을 누르면 그 색 구슬 하나가 쟁반으로 나온다. 물음대로 되었는지 사실 한 줄을 적는다.
//   무르기는 하나를 주머니에 다시 넣고, 처음으로는 모두 다시 넣는다.
// 숫자판으로 수를 넣고 "선생님, 꺼내 보세요"를 누르면 선생님이 그 수만큼 가장 운이 나쁘게 꺼내 쟁반에 놓는다.
//   모자라면: 물음대로 되지 않은 꺼내기를 보이고 사실만 말한다. 판은 이어진다.
//   넉넉하지만 가장 적은 수가 아니면: 그래도 물음대로 된 꺼내기를 보이고 "더 적게 꺼내도 반드시 그럴까요?"만 묻는다. 판은 이어진다.
//   가장 적은 수면: 하나 적게 꺼낸 가장 나쁜 꺼내기(아직 물음대로가 아니다)와 그다음 자리(물음표)를 보이고 끝난다.
// 왼쪽 칸의 "색마다 한 줄로"를 켜면 쟁반의 구슬을 색마다 한 줄씩 놓는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/pouch.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard as madeOf, needOnce, nextSeed, rungOf } from '../core/pouch-ladder.js';
import { MAX_COLORS, MAX_K, MAX_PER, MAX_TOTAL, MIN_COLORS, canDraw, checkBoard, copyBoard, drawFor, isMet, judge, solve, tally, totalOf, worstOrder } from '../core/pouch.js';
import { smallerPouch } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { drawPouch, pouchCard } from '../ui/pouch-board.js';

const FORMAT = 'pouch';
const MODES = ['pair', 'many', 'named', 'short', 'mixed', 'made'];
const OWNERS = [null, 'kid', 'teacher'];
const VERDICTS = ['short', 'more', 'exact', 'over'];
/** 처음 화면과 판 고르기에 그리는 빈 판(색 셋 자리의 빈 주머니. 색 이름과 수는 적지 않는다) */
const BLANK = { counts: [0, 0, 0], hues: [0, 1, 2], plain: true };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { counts: [3, 2, 4], hues: [0, 1, 2], goal: { kind: 'same', k: 2, color: null } };
/** 직접 만들기에서 새 색을 더할 때 쓰는 물감의 차례 */
const HUE_ORDER = [0, 1, 2, 3, 4];

const count = (value) => Number.isInteger(value) && value >= 0;

/** 직접 만들기에서 만들던 판으로 쓸 수 있는 값인가 */
const draftOk = (draft) => checkBoard(draft) === null;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createPouch(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판
  let tool = 'add'; // 직접 만들기에서 색 묶음을 누르면: 'add' 넣기, 'remove' 빼기, 'pick' 정한 색 고르기
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const names = T.colors;
  /** 물음의 글에 채울 값(색 이름과 수) */
  const goalValues = (board) => ({ k: board.goal.k ?? 0, face: board.goal.color === null ? '' : names[board.hues[board.goal.color]] });
  const goalText = (board, key) => fill(T.goals[board.goal.kind][key], goalValues(board));
  /** 쟁반의 구슬이 물음대로인지 사실 한 줄 */
  const factOf = (board, seq) => goalText(board, isMet(board.goal, tally(board.counts.length, seq)) ? 'met' : 'not');

  /** 읽어 주는 이름 */
  const labelsFor = (board) => ({
    board: fill(T.labels.board, { n: totalOf(board.counts) }),
    color: (face, n) => fill(T.labels.color, { face, n }),
  });

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const teacher = round.owner === 'teacher';
    drawPouch($('pouch-board'), {
      counts: board.counts,
      hues: board.hues,
      names,
      seq: round.seq,
      ask: teacher && round.shown?.verdict === 'exact',
      rows: round.toolOn,
      teacher,
      marked: board.goal.color,
      labels: labelsFor(board),
      onColor: playing ? tapColor : undefined,
    });
    $('pouch-drawn').textContent = String(round.seq.length);
    $('pouch-who-kid').hidden = teacher;
    $('pouch-who-teacher').hidden = !teacher;
    $('pouch-status').textContent = flash ?? statusOf(round);
    $('pouch-goal').textContent = goalText(board, 'name');
    $('pouch-typed').textContent = round.typed;
    for (const key of $('pouch-keys').querySelectorAll('button')) {
      key.disabled = !playing || (key.dataset.n === 'erase' ? round.typed === '' : round.typed.length >= 2 || (round.typed === '' && key.dataset.n === '0'));
    }
    $('pouch-try').disabled = !playing || round.typed === '' || Number(round.typed) < 1;
    $('undo').disabled = !playing || teacher || round.seq.length === 0;
    $('reset').disabled = !playing || round.seq.length === 0;
    // 도구: 쟁반의 구슬을 색마다 한 줄로 놓는다. 끝난 판에서도 켜고 끌 수 있다(보이는 것만 바뀐다)
    $('pouch-tool').textContent = T.tool[round.toolOn ? 'on' : 'off'];
    $('pouch-tool').setAttribute('aria-pressed', String(round.toolOn));
    frame.showWhy();
  }

  function statusOf(round) {
    if (round.seq.length > 0) return factOf(round.board, round.seq);
    if (round.typed !== '') return T.status.typing;
    return T.status.start;
  }

  // ---- 손으로 꺼내 보기 ----
  function tapColor(slot) {
    const { round } = frame;
    if (!round || round.done) return;
    const { board } = round;
    flash = null;
    // 선생님이 꺼낸 것이 쟁반에 있으면 주머니에 다시 넣고 새로 꺼낸다
    const back = round.owner === 'teacher';
    const seq = back ? [] : round.seq;
    const left = board.counts[slot] - tally(board.counts.length, seq)[slot];
    if (left === 0) {
      round.emptyCount += 1;
      frame.note('empty', { slot });
      flash = fill(T.status.empty, { face: names[board.hues[slot]] });
      draw();
      frame.persist();
      return;
    }
    round.seq = [...seq, slot];
    round.owner = 'kid';
    round.shown = null;
    round.moveCount += 1;
    // 물음대로 되지 않은 채 가장 많이 꺼낸 수(기록만 한다)
    if (!isMet(board.goal, tally(board.counts.length, round.seq))) round.handBest = Math.max(round.handBest, round.seq.length);
    frame.note('draw', { slot });
    draw();
    frame.persist();
    if (back) frame.say(T.play.back);
  }

  /** 무르기: 손으로 꺼낸 마지막 하나를 주머니에 다시 넣는다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.owner !== 'kid' || round.seq.length === 0) return;
    round.seq = round.seq.slice(0, -1);
    if (round.seq.length === 0) round.owner = null;
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  /** 처음으로: 쟁반의 구슬(선생님이 꺼낸 것도)을 모두 주머니에 다시 넣는다 */
  function reset() {
    const { round } = frame;
    if (round.done || round.seq.length === 0) return;
    round.seq = [];
    round.owner = null;
    round.shown = null;
    round.resetCount += 1;
    flash = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  // ---- 숫자판과 선생님의 꺼내기 ----
  function press(key) {
    const { round } = frame;
    if (!round || round.done) return;
    if (key === 'erase') round.typed = round.typed.slice(0, -1);
    else if (/^\d$/.test(key) && round.typed.length < 2 && !(round.typed === '' && key === '0')) round.typed += key;
    else return;
    flash = null;
    draw();
    frame.keep();
  }

  /** 아이가 넣은 수만큼 선생님이 가장 운이 나쁘게 꺼낸다 */
  function tryNumber() {
    const { round } = frame;
    if (!round || round.done || round.typed === '') return;
    const n = Number(round.typed);
    if (n < 1) return;
    const { board } = round;
    const verdict = judge(board, n);
    round.typed = '';
    flash = null;
    const correct = verdict === 'exact';
    const guess = verdict === 'exact' ? null : verdict;
    round.answers.push({ t: frame.stamp(), answer: n, correct, guess });
    frame.note('answer', { answer: n, correct, guess });
    if (verdict === 'over') {
      round.overCount += 1;
      draw();
      frame.persist();
      frame.say(fill(T.play.over, { total: totalOf(board.counts) }));
      return;
    }
    round.owner = 'teacher';
    round.shown = { n, verdict };
    if (verdict === 'exact') {
      // 하나 적게 꺼낸 가장 나쁜 꺼내기와 그다음 자리
      round.seq = worstOrder(board);
      frame.finish('solved');
      return;
    }
    round.seq = drawFor(board, n);
    if (verdict === 'short') {
      round.shortCount += 1;
      round.wrongCount += 1;
    } else round.moreCount += 1;
    draw();
    frame.persist();
    const fact = `${factOf(board, round.seq)}.`;
    if (verdict === 'short') frame.say([fill(T.play.short, { n }), fact, T.play['short-next']].join(' '));
    else frame.say([fill(T.play.more, { n }), fact, T.play['more-next']].join(' '));
  }

  // ---- 색마다 한 줄로 ----
  function toggleRows() {
    const { round } = frame;
    if (!round) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn && !round.done) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    frame.note('rows-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    const { board } = round;
    const parts = [fill(T.right.worst, { f: solution.min - 1 }), `${goalText(board, 'not')}.`, fill(T.right.next, { n: solution.min })];
    if (round.answers.length > 1) parts.push(fill(T.right.tries, { k: round.answers.length }));
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 가장 나쁜 꺼내기(하나 적게)와 그다음 자리를 그린 카드 */
  function worstCard(board, solution, note, size) {
    return pouchCard({ counts: board.counts, hues: board.hues, names, seq: solution.worst, ask: true, rows: true, marked: board.goal.color }, note, size);
  }

  /** 풀이: 하나 적게 꺼낸 가장 나쁜 꺼내기와 그다음 자리 */
  function solutionPages(round, solution) {
    const values = { f: solution.min - 1, n: solution.min };
    return [{ say: fill(T.solution.say, values), nodes: [rowOf([worstCard(round.board, solution, fill(T.solution.note, values), { big: true })])] }];
  }

  /** "왜 그럴까?": 둘만 꺼내면 될 줄 알았다 → 색마다 하나씩 나온 뒤 → 셋과 적은 색 → 정한 색 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [
          rowOf(
            slide.figures.map((item) =>
              pouchCard({ counts: item.counts, hues: item.hues, names, seq: item.seq, extra: item.extra ?? null, rows: item.rows === true, trayOnly: item.trayOnly === true, marked: item.goal.color }, item.note, { mid: slide.figures.length < 3 }),
            ),
          ),
        ];
      },
    }));
  }

  // ---- 직접 만들기: 색의 수와 물음을 정하고 색 묶음을 눌러 구슬을 넣거나 뺀다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? madeOf(saved) : copyBoard(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { counts, goal } = draft;
    $('pouch-make-n').textContent = fill(T.make.colors, { n: counts.length });
    $('pouch-make-fewer').disabled = counts.length <= MIN_COLORS;
    $('pouch-make-more').disabled = counts.length >= MAX_COLORS;
    for (const button of $('pouch-make-goal').querySelectorAll('[data-goal]')) button.setAttribute('aria-pressed', String(button.dataset.goal === goal.kind));
    const hasK = goal.kind === 'same' || goal.kind === 'color';
    $('pouch-make-k-box').hidden = !hasK;
    $('pouch-make-k').textContent = hasK ? fill(T.make.k, { k: goal.k }) : '';
    $('pouch-make-k-fewer').disabled = !hasK || goal.k <= (goal.kind === 'same' ? 2 : 1);
    $('pouch-make-k-more').disabled = !hasK || goal.k >= MAX_K;
    if (goal.kind !== 'color' && tool === 'pick') tool = 'add';
    for (const button of $('pouch-make-tool').querySelectorAll('[data-tool]')) {
      button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
      if (button.dataset.tool === 'pick') button.hidden = goal.kind !== 'color';
    }
    drawPouch($('pouch-make-board'), { counts, hues: draft.hues, names, marked: goal.color, bare: true, labels: labelsFor(draft), onColor: tapDraft });
    $('pouch-make-ask').textContent = goalText(draft, 'ask');
    $('pouch-make-result').textContent = made ? made.line : '';
    $('pouch-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('pouch-make-play').disabled = madeBoard() === null;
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

  function tapDraft(slot) {
    const next = copyBoard(draft);
    if (tool === 'pick') {
      next.goal.color = slot;
    } else if (tool === 'remove') {
      if (next.counts[slot] <= 1) {
        frame.talkers.make.say(T.make.one);
        return;
      }
      next.counts[slot] -= 1;
    } else {
      if (totalOf(next.counts) >= MAX_TOTAL) {
        frame.talkers.make.say(fill(T.make.full, { n: MAX_TOTAL }));
        return;
      }
      if (next.counts[slot] >= MAX_PER) {
        frame.talkers.make.say(fill(T.make.per, { n: MAX_PER }));
        return;
      }
      next.counts[slot] += 1;
    }
    changeDraft(next);
  }

  /** 색의 수를 바꾼다. 늘리면 아직 쓰지 않은 물감으로 구슬 하나짜리 색을 더하고, 줄이면 맨 뒤의 색을 뺀다 */
  function resize(n) {
    if (n < MIN_COLORS || n > MAX_COLORS) return;
    const next = copyBoard(draft);
    if (n > next.counts.length) {
      if (totalOf(next.counts) >= MAX_TOTAL) {
        frame.talkers.make.say(fill(T.make.full, { n: MAX_TOTAL }));
        return;
      }
      next.counts.push(1);
      next.hues.push(HUE_ORDER.find((hue) => !next.hues.includes(hue)));
    } else {
      next.counts.pop();
      next.hues.pop();
      if (next.goal.color !== null && next.goal.color >= n) next.goal.color = 0;
    }
    changeDraft(next);
  }

  function pickGoal(kind) {
    const next = copyBoard(draft);
    next.goal = { kind, k: kind === 'same' ? Math.max(2, draft.goal.k ?? 2) : kind === 'color' ? (draft.goal.k ?? 1) : null, color: kind === 'color' ? 0 : null };
    if (kind === 'color') tool = 'pick';
    changeDraft(next);
  }

  function stepK(step) {
    const { kind, k } = draft.goal;
    if (kind !== 'same' && kind !== 'color') return;
    const value = k + step;
    if (value < (kind === 'same' ? 2 : 1) || value > MAX_K) return;
    const next = copyBoard(draft);
    next.goal.k = value;
    changeDraft(next);
  }

  function pickTool(next) {
    tool = next;
    drawMake();
  }

  /** 아이가 만든 주머니를 풀이 프로그램으로 따져 알려 준다: 가장 적은 수와 하나 적게 꺼낸 가장 나쁜 꺼내기 */
  function solveDraft() {
    const board = madeOf(draft);
    const result = solve(board);
    if (result.possible) {
      made = { line: fill(T.make.answer, { n: result.min, f: result.min - 1 }), node: worstCard(board, result, fill(T.make.picture, { f: result.min - 1 }), {}) };
    } else {
      made = { line: T.make.never, node: null };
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
      solution: { possible: result.possible, min: result.min, total: result.total, worst: result.worst },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 구슬을 모두 꺼내도 물음대로 되지 않으면 null */
  function madeBoard() {
    if (!draft || checkBoard(draft) !== null || needOnce(draft) === null) return null;
    return madeOf(draft);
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
  // 단추 글(다른 형식의 검사가 처음 화면 파일에서 막는 낱말이 들어 있어 대본에서 받는다)
  $('pouch-tool').textContent = T.tool.off;
  for (const button of $('pouch-make-goal').querySelectorAll('[data-goal]')) button.textContent = T.make.goals[button.dataset.goal];
  $('pouch-make-tool').querySelector('[data-tool="pick"]').textContent = T.make.pick;
  $('pouch-keys').addEventListener('click', (event) => {
    const key = event.target.closest?.('[data-n]');
    if (key) press(key.dataset.n);
  });
  $('pouch-try').addEventListener('click', tryNumber);
  $('pouch-tool').addEventListener('click', toggleRows);
  $('pouch-make-fewer').addEventListener('click', () => resize(draft.counts.length - 1));
  $('pouch-make-more').addEventListener('click', () => resize(draft.counts.length + 1));
  for (const button of $('pouch-make-goal').querySelectorAll('[data-goal]')) button.addEventListener('click', () => pickGoal(button.dataset.goal));
  $('pouch-make-k-fewer').addEventListener('click', () => stepK(-1));
  $('pouch-make-k-more').addEventListener('click', () => stepK(1));
  for (const button of $('pouch-make-tool').querySelectorAll('[data-tool]')) button.addEventListener('click', () => pickTool(button.dataset.tool));
  $('pouch-make-solve').addEventListener('click', solveDraft);
  $('pouch-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 색마다 구슬 수, 물감, 물음
      seq: [], // 쟁반에 있는 구슬(꺼낸 차례, 색의 자리)
      owner: null, // 쟁반의 구슬을 누가 꺼냈는가: 'kid' | 'teacher' | null(비었다)
      shown: null, // 선생님이 마지막으로 꺼내 본 것 { n, verdict }
      typed: '', // 숫자판으로 넣는 중인 수
      moveCount: 0, // 손으로 꺼낸 수(무른 것까지 모두)
      undoCount: 0,
      resetCount: 0,
      emptyCount: 0, // 다 꺼낸 색을 누른 수
      handBest: 0, // 손으로 꺼낼 때 물음대로 되지 않은 채 가장 많이 꺼낸 수
      shortCount: 0, // 모자란 수를 넣은 수
      moreCount: 0, // 넉넉하지만 가장 적은 수가 아닌 수를 넣은 수
      overCount: 0, // 주머니의 구슬보다 많은 수를 넣은 수
      wrongCount: 0, // 사실과 다른 답의 수(모자란 수: 그 수로는 반드시가 아니다)
      toolOn: false, // 지금 "색마다 한 줄로"를 켜 두었는가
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

  return {
    id: FORMAT,
    T,
    padId: 'pouch-pad',
    makeId: 'make-pouch',
    // 규칙 글이 세 문장이라 판 위에 두면 주머니와 쟁반이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고, 물음의 이름은 오른쪽 칸에 적는다
    ruleAside: true,
    homeIds: { sample: 'home-pouch-sample', blank: 'home-pouch-blank', ask: 'home-pouch-ask', play: 'home-pouch-play', pick: 'home-pouch-pick', make: 'home-pouch-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solve(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (needOnce(saved.board) === null || !canDraw(saved.board, saved.seq) || !OWNERS.includes(saved.owner)) return false;
      if (saved.shown !== null && !(saved.shown && count(saved.shown.n) && VERDICTS.includes(saved.shown.verdict))) return false;
      if (typeof saved.typed !== 'string' || !/^\d{0,2}$/.test(saved.typed)) return false;
      if (![saved.moveCount, saved.undoCount, saved.resetCount, saved.emptyCount, saved.handBest, saved.shortCount, saved.moreCount, saved.overCount, saved.wrongCount, saved.toolCount].every(count)) return false;
      return [saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('pouch-board').hidden = !on;
      $('pouch-count').hidden = !on;
      $('pouch-tool').hidden = !on;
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
    ruleLine: (round) => `${T.rules.draw} ${goalText(round.board, 'ask')}`,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.seq.length > 0 || round.moveCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { seq: round.seq.join(','), owner: round.owner, typed: round.typed, toolOn: round.toolOn, tries: round.answers.length };
    },
    /** 이 판보다 작은 판: 색이 하나 적거나, 물음의 수가 하나 적거나, 구슬이 반쯤인 판 */
    smaller: (round, turn) => smallerPouch({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, min: solution.min, total: solution.total, worst: solution.worst },
        // 질문 힌트와 "색마다 한 줄로"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 쟁반
        seq: round.seq,
        owner: round.owner,
        tries: round.answers.map((item) => item.answer),
        moveCount: round.moveCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        emptyCount: round.emptyCount,
        handBest: round.handBest,
        shortCount: round.shortCount,
        moreCount: round.moreCount,
        overCount: round.overCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    /** 글자판: 숫자, 지우기(Backspace), 꺼내 보기(Enter). 색 묶음은 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다) */
    onKey(event) {
      if ($('pouch-pad').hidden || frame.round?.done) return;
      if (event.target?.closest?.('[data-slot]')) return;
      if (/^\d$/.test(event.key)) press(event.key);
      else if (event.key === 'Backspace') press('erase');
      else if (event.key === 'Enter' && event.target?.tagName !== 'BUTTON') tryNumber();
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawPouch(root, { counts: board.counts, hues: board.hues, names, marked: board.goal.color, bare: true, small: true });
    },
    drawBlank(root) {
      drawPouch(root, { ...BLANK, names, bare: true, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 쟁반(쟁반이 비었으면 주머니만) */
    drawResume(root, saved) {
      const seq = saved.seq ?? [];
      drawPouch(root, { counts: saved.board.counts, hues: saved.board.hues, names, seq, rows: saved.toolOn === true, teacher: saved.owner === 'teacher', marked: saved.board.goal.color, bare: seq.length === 0, fit: true, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawPouch(root, { ...BLANK, names, bare: true, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawPouch(root, { counts: board.counts, hues: board.hues, names, marked: board.goal.color, bare: true, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
