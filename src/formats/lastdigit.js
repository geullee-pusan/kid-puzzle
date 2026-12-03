// 끝자리의 되풀이: 판 화면에서 이 형식이 맡는 부분(곱해 가는 칸의 줄, 한 번 더 곱해 보기, 끝자리나 요일 고르기, 고르면 끝까지 곱한 사실과 마디 그림,
// 도구 "되풀이 마디 보기", 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/lastdigit.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판의 종류(mode)는 판이 정한다(board.kind): few(작은 횟수), far(아주 많이 곱하면), other(다른 수), week(며칠 뒤 무슨 요일), sum(두 수를 더하면), made(직접 만든 판).
// 아이는 곱하지 않는다. "한 번 더 곱해 보기"를 누르면 컴퓨터가 곱해서 칸에 끝자리(요일 판은 요일)를 적고 곱한 수를 보여 준다.
// 칸은 열두 칸까지, 그리고 물은 칸 바로 앞까지만 적는다. 그 뒤는 짐작해서 오른쪽 칸에서 고른다.
// 고르면 맞든 다르든 끝까지 곱한 수의 숫자 개수와 끝자리, 물은 칸까지 마디로 늘어놓은 그림이 나온다. 다르면 맞다 틀리다 하지 않고 "다른 것도 골라 볼 수 있어요"만 말한다.
// 답과 같은 것을 고르면 판이 끝난다. 무르기와 처음으로는 쓰지 않는다(칸을 늘리는 것과 고르는 것뿐이다).
import T from '../content/lastdigit.json';
import { LADDER, MAKE_ASKS, MAKE_FIRST, MAKE_LEVEL, MAKE_RANGES, TOP_LEVEL, generateBoard, madeAnswer, madeBoard, nextSeed, rungOf } from '../core/lastdigit-ladder.js';
import { BOARD_KINDS, cellOf, checkBoard, choicesOf, copyBoard, factsOf, layoutOf, limitOf, marksOf, shownNumber, solve as solveBoard } from '../core/lastdigit.js';
import { smallerLastdigit } from '../core/smaller.js';
import { endsClosed, fill } from '../core/text.js';
import { whyUnlocked } from '../core/level.js';
import { card, drawBoard, drawMini, layoutNode, powerNode, splitNode, stripNode } from '../ui/lastdigit-board.js';

const FORMAT = 'lastdigit';

const count = (value) => Number.isInteger(value) && value >= 0;
/** 큰 수는 세 자리마다 쉼표를 찍는다(1,996) */
const big = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** 수 뒤에 붙는 말: 받침이 있으면 c, 없으면 o */
const endOf = (value) => (endsClosed(value) ? 'c' : 'o');
const byEnd = (group, key, value) => group[`${key}-${endOf(value)}`];

/** 칸에 적는 값: 끝자리는 숫자, 요일은 한 글자 */
const cellText = (ask, value) => (ask === 'week' ? T.days[value] : String(value));
/** 고를 것과 답의 글: 끝자리는 숫자, 요일은 이름 */
export const answerText = (ask, value) => (ask === 'week' ? T.dayNames[value] : String(value));

/** 물음 글 */
export function questionText(board) {
  const [first, second] = board.bases;
  if (board.ask === 'sum') return fill(T.ask[`sum-${endOf(first)}${endOf(second)}`], { f: first, k: second, n: board.times });
  return fill(byEnd(T.ask, board.ask, first), { f: first, n: board.times });
}

/** 줄마다 "{f}을 {n}번 곱한 수"의 이름 */
const nowLabel = (base, times) => fill(byEnd(T.labels, 'now', base), { f: base, n: times });

/** 곱해 가는 칸의 줄의 값. marks가 참이면 마디 괄호도 */
export function stripView(board, shown, marks = false) {
  const limit = limitOf(board);
  const cells = Array.from({ length: limit }, (_, at) => (at < shown ? cellOf(board, at + 1) : null));
  return {
    label: T.labels.strip,
    head: { label: T.labels.times, cells: cells.map((_, at) => String(at + 1)) },
    rows: board.bases.map((base, row) => ({
      label: board.ask === 'week' ? T.labels['row-week'] : String(base),
      week: board.ask === 'week',
      cells: cells.map((cell) => (cell === null ? null : cellText(board.ask, cell[row]))),
    })),
    marks: marks ? board.bases.map((base) => marksOf(base, board.ask, shown)) : null,
    target: null,
  };
}

/** 마디 보기를 켰을 때 칸 아래에 적는 사실(줄마다 한 줄) */
export function markNotes(board, shown) {
  const sum = board.ask === 'sum';
  return board.bases.map((base, row) => {
    const marks = marksOf(base, board.ask, shown);
    const side = sum ? (row === 0 ? '-top' : '-bottom') : '';
    if (!marks) return T.tool[sum ? `not-yet${side}` : board.ask === 'week' ? 'not-yet-week' : 'not-yet'];
    return fill(T.tool[`marks${side}`], { k: marks.period, n: marks.full });
  });
}

/** 지금까지 곱한 수(줄마다) */
function numbersView(board, shown) {
  return board.bases.map((base) => {
    const now = shownNumber(base, shown);
    return {
      label: nowLabel(base, shown),
      groups: now.groups ? now.groups.map((group) => ({ text: group.text, unit: T.groupUnits[group.at] })) : null,
      long: fill(T.labels.long, { k: big(now.digits) }),
    };
  });
}

/** 물은 칸까지 몇 마디를 가는지 한 줄 */
function placeText(base, ask, times) {
  const layout = layoutOf(base, ask, times);
  if (layout.period === 1) return T.facts[ask === 'week' ? 'same-week' : 'same'];
  if (layout.rest === 0) return fill(T.facts['place-even'], { k: layout.period, n: layout.full, total: times });
  return fill(T.facts.place, { k: layout.period, n: layout.full, f: layout.rest, total: times });
}

/** 컴퓨터가 끝까지 곱한 사실들(선생님이 말하고 판에 적는다) */
export function factLines(board) {
  const facts = factsOf(board);
  const { times } = board;
  if (board.ask === 'sum') {
    return [
      ...facts.rows.map((row) => fill(byEnd(T.facts, 'row', row.base), { f: row.base, n: times, k: row.value })),
      fill(T.facts.total, { k: big(facts.total.digits), n: facts.total.value }),
    ];
  }
  const [row] = facts.rows;
  const long = fill(byEnd(T.facts, 'long', row.base), { f: row.base, n: times, k: big(row.digits) });
  const last = board.ask === 'week' ? fill(T.facts.day, { face: T.dayNames[row.value] }) : fill(T.facts.last, { k: row.value });
  return [long, last, placeText(row.base, board.ask, times)];
}

/** 물은 칸까지 마디로 늘어놓은 그림의 값(줄마다) */
export function layoutViews(board) {
  return board.bases.map((base) => {
    const layout = layoutOf(base, board.ask, board.times);
    const rows = layout.blocks.map((block) => ({
      kind: block.values.length === layout.period ? 'block' : 'part',
      range: block.from === block.to ? fill(T.labels['cell-times'], { n: block.from }) : fill(T.labels.block, { k: block.from, n: block.to }),
      values: block.values.map((value) => cellText(board.ask, value)),
    }));
    if (layout.skipped > 0) rows.splice(2, 0, { kind: 'skip', text: fill(T.labels.skip, { n: layout.skipped }) });
    return { label: nowLabel(base, board.times), rows, targetLabel: T.labels.target };
  });
}

/** 고른 뒤에 판에 그리는 것 */
function playedView(board, pick) {
  return {
    picked: pick === null ? '' : fill(T.labels.picked, { face: answerText(board.ask, pick) }),
    facts: factLines(board),
    layouts: layoutViews(board),
  };
}

/** 판의 그림 값 */
function boardView(board, shown, { marks = false, pick = null, played = false, small = false } = {}) {
  return {
    label: T.labels.board,
    small,
    question: questionText(board),
    strip: stripView(board, shown, marks),
    markNotes: marks ? markNotes(board, shown) : [],
    numbers: numbersView(board, shown),
    played: played ? playedView(board, pick) : null,
  };
}

/** 직접 만든 판에 선생님이 하는 말을 대본에서 채운다(값의 이름을 글에 맞춘다) */
function makeValues(board, result, key, values) {
  if (key.startsWith('cycle')) return { k: values.k, face: result.cycle.map((value) => answerText(board.ask, value)).join(', ') };
  if (key.startsWith('answer')) return { n: values.n, k: values.value, face: answerText(board.ask, values.value) };
  if (key.startsWith('check')) return { k: big(values.k) };
  return values;
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createLastdigit(frame) {
  const { $, log } = frame;
  let draft = null; // 직접 만들기에서 만들던 값 { ask, base, times }
  let asked = null; // 직접 만들기에서 선생님이 한 말(값을 고치면 지운다)

  function ruleLine(round) {
    return T.rules[round.board.ask];
  }

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const last = round.picks.at(-1) ?? null;
    drawBoard($('lastdigit-board'), boardView(board, round.shown, { marks: round.toolOn && playing, pick: last, played: last !== null }));

    // 판 아래: 할 일 한 줄
    const full = round.shown >= limitOf(board);
    const status = round.done ? 'done' : round.picks.length > 0 ? 'again' : full ? 'full' : board.ask === 'week' ? 'look-week' : 'look';
    $('lastdigit-status').textContent = T.status[status];

    // 오른쪽 칸: 한 번 더 곱해 보기와 고를 것(단추는 판마다 새로 만든다)
    $('lastdigit-more').disabled = !playing || full;
    const answer = frame.solution.answer;
    const keys = choicesOf(board).map((value) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = board.ask === 'week' ? 'btn ld-day' : 'btn key ld-key';
      button.dataset.pick = String(value);
      button.textContent = answerText(board.ask, value);
      const tried = round.picks.includes(value);
      if (tried && !(round.done && value === answer)) button.classList.add('tried');
      button.setAttribute('aria-pressed', String(round.done && round.solved && value === answer));
      button.disabled = !playing;
      button.addEventListener('click', () => choose(value));
      return button;
    });
    $('lastdigit-keys').className = board.ask === 'week' ? 'ld-keys days' : 'ld-keys';
    $('lastdigit-keys').replaceChildren(...keys);

    // 도구
    $('lastdigit-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('lastdigit-tool').setAttribute('aria-pressed', String(Boolean(round.toolOn && playing)));
    $('lastdigit-tool').disabled = !playing;
    frame.showWhy();
  }

  /** 고른 뒤의 그림이 판 칸 밖에 있으면 보이게 판을 굴린다 */
  function showPlayed() {
    $('lastdigit-board').querySelector('.ld-played')?.scrollIntoView?.({ block: 'nearest' });
  }

  // ---- 한 번 더 곱해 보기 ----
  function more() {
    const { round } = frame;
    if (!round || round.done) return;
    const limit = limitOf(round.board);
    if (round.shown >= limit) return;
    round.shown += 1;
    round.moveCount += 1;
    frame.note('more', { shown: round.shown });
    draw();
    frame.persist();
    if (round.shown >= limit) frame.say(T.play.full);
    else if (round.toolOn) frame.say(markNotes(round.board, round.shown).join(' '));
  }

  // ---- 고르기 ----
  function choose(value) {
    const { round, solution } = frame;
    if (!round || round.done) return;
    if (!choicesOf(round.board).includes(value)) return;
    const right = value === solution.answer;
    round.picks.push(value);
    round.answers.push({ t: frame.stamp(), answer: value, correct: right, guess: null });
    frame.note('pick', { value, right, shown: round.shown });
    if (!right) {
      round.wrongCount += 1;
      draw();
      frame.persist();
      showPlayed();
      frame.say([...factLines(round.board), T.play.again].join(' '));
      return;
    }
    round.solved = true;
    frame.finish('solved');
    showPlayed();
  }

  // ---- 도구: 되풀이 마디 보기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    frame.note('marks-tool', { on: round.toolOn, shown: round.shown });
    draw();
    frame.persist();
    if (round.toolOn) frame.say(markNotes(round.board, round.shown).join(' '));
  }

  // ---- 끝났을 때 하는 말 ----
  function whyJustOpened(round) {
    const records = frame.records();
    return whyUnlocked(records, FORMAT) && !whyUnlocked(records.filter((record) => record.id !== round.id), FORMAT);
  }

  function rightLine(round) {
    const parts = [...factLines(round.board), T.right[round.board.ask]];
    if (!round.side && whyJustOpened(round)) parts.push(T.right['why-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function solutionPages(round, solution) {
    const { board } = round;
    const line = fill(T.solution.answer, { face: answerText(board.ask, solution.answer) });
    const nodes = layoutViews(board).map(layoutNode);
    return [{ say: [T.solution.say, line, ...factLines(board)].join(' '), nodes: [card(nodes, line)] }];
  }

  /** "왜 그럴까?"의 그림: 대본의 값으로 판을 만들어 같은 그림을 쓴다 */
  function figureOf(item) {
    if (item.kind === 'strip') {
      const board = { kind: 'made', ask: item.ask, bases: [item.base], times: item.count + 1 };
      return stripNode(stripView(board, item.count, item.marks));
    }
    if (item.kind === 'split') {
      const head = item.a - (item.a % 10);
      const tail = item.a % 10;
      const lines = [
        [{ text: `${head} × ${item.b} = ` }, { text: String(head * item.b), last: true }],
        [{ text: `${tail} × ${item.b} = ` }, { text: String(tail * item.b), last: true }],
        [{ text: `${item.a} × ${item.b} = ` }, { text: String(item.a * item.b), last: true }],
      ];
      return splitNode({ lines });
    }
    const board = { kind: 'made', ask: item.ask ?? 'digit', bases: [item.base], times: item.times };
    if (item.kind === 'layout') return layoutNode(layoutViews(board)[0]);
    // 끝 장: 적는 꼴과 한 마디(물은 칸까지)
    const layout = layoutOf(item.base, 'digit', item.times);
    const values = layout.blocks.at(-1).values.map((value) => cellText('digit', value));
    return powerNode({ base: String(item.base), times: String(item.times), layout: { label: '', rows: [{ kind: 'part', range: fill(T.labels.block, { k: layout.blocks.at(-1).from, n: item.times }), values }], targetLabel: T.labels.target } });
  }

  /** "왜 그럴까?": 84개짜리 수와 끝자리 → 끝자리끼리만 → 돌아오면 되풀이 → 요일(세는 노래) → 이름(끝 장) */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return slide.figures.map((item) => card([figureOf(item)], item.note));
      },
    }));
  }

  // ---- 직접 만들기: 물음, 곱할 수, 횟수를 고른다. 선생님이 되풀이로 짐작하고 컴퓨터가 끝까지 곱해 맞춰 보거나, 아이가 풀어 본다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && madeBoard(saved)) return { ask: saved.ask, base: saved.base, times: saved.times };
    return { ...MAKE_FIRST };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    asked = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const [baseLow, baseHigh] = MAKE_RANGES.base;
    const [timesLow, timesHigh] = MAKE_RANGES.times;
    for (const ask of MAKE_ASKS) $(`lastdigit-make-ask-${ask}`).setAttribute('aria-pressed', String(draft.ask === ask));
    $('lastdigit-make-base').textContent = fill(T.make.base, { n: draft.base });
    $('lastdigit-make-times').textContent = fill(T.make.times, { n: draft.times });
    $('lastdigit-make-base-less').disabled = draft.base <= baseLow;
    $('lastdigit-make-base-more').disabled = draft.base >= baseHigh;
    $('lastdigit-make-base-less10').disabled = draft.base <= baseLow;
    $('lastdigit-make-base-more10').disabled = draft.base >= baseHigh;
    $('lastdigit-make-times-less').disabled = draft.times <= timesLow;
    $('lastdigit-make-times-more').disabled = draft.times >= timesHigh;
    $('lastdigit-make-times-less10').disabled = draft.times <= timesLow;
    $('lastdigit-make-times-more10').disabled = draft.times >= timesHigh;
    $('lastdigit-make-times-less100').disabled = draft.times <= timesLow;
    $('lastdigit-make-times-more100').disabled = draft.times >= timesHigh;
    const board = madeNow();
    // 선생님이 해 본 뒤에는 칸을 다 채우고 마디 괄호와 물은 칸까지의 그림을 함께 그린다
    const shown = asked ? limitOf(board) : 1;
    drawBoard($('lastdigit-make-board'), boardView(board, shown, { marks: asked !== null, played: asked !== null, small: true }));
    $('lastdigit-make-result').textContent = asked ? asked.line : '';
  }

  function changeDraft(next) {
    const [baseLow, baseHigh] = MAKE_RANGES.base;
    const [timesLow, timesHigh] = MAKE_RANGES.times;
    const fixed = { ask: next.ask, base: Math.min(baseHigh, Math.max(baseLow, next.base)), times: Math.min(timesHigh, Math.max(timesLow, next.times)) };
    if (!madeBoard(fixed) || (fixed.ask === draft.ask && fixed.base === draft.base && fixed.times === draft.times)) return;
    const had = asked !== null;
    draft = fixed;
    asked = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (had) frame.talkers.make.say(T.make.changed);
  }

  /** 다 만든 판(해 보기와 공책에 남기기에 쓴다) */
  function madeNow() {
    return draft ? madeBoard(draft) : null;
  }

  /** 선생님이 해 본다. 무엇을 말할지는 src/core/lastdigit-ladder.js의 madeAnswer가 정한다(테스트가 같은 함수를 부른다) */
  function solveDraft() {
    const board = madeNow();
    if (!board) return;
    const result = madeAnswer(board);
    const line = result.parts.map(([key, values]) => fill(T.make[key], makeValues(board, result, key, values))).join(' ');
    asked = { line, answer: result.answer };
    drawMake();
    const now = new Date().toISOString();
    log.saveRecord({ kind: 'made', v: 1, id: log.newId('m'), format: FORMAT, startedAt: now, endedAt: now, board, solution: { possible: true, answer: result.answer } });
    log.flush();
    frame.talkers.make.say(line);
  }

  function playDraft() {
    const board = madeNow();
    if (!board) return;
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('lastdigit-more').addEventListener('click', more);
  $('lastdigit-tool').addEventListener('click', toggleTool);
  for (const ask of MAKE_ASKS) $(`lastdigit-make-ask-${ask}`).addEventListener('click', () => changeDraft({ ...draft, ask }));
  $('lastdigit-make-base-less').addEventListener('click', () => changeDraft({ ...draft, base: draft.base - 1 }));
  $('lastdigit-make-base-more').addEventListener('click', () => changeDraft({ ...draft, base: draft.base + 1 }));
  $('lastdigit-make-base-less10').addEventListener('click', () => changeDraft({ ...draft, base: draft.base - 10 }));
  $('lastdigit-make-base-more10').addEventListener('click', () => changeDraft({ ...draft, base: draft.base + 10 }));
  $('lastdigit-make-times-less').addEventListener('click', () => changeDraft({ ...draft, times: draft.times - 1 }));
  $('lastdigit-make-times-more').addEventListener('click', () => changeDraft({ ...draft, times: draft.times + 1 }));
  $('lastdigit-make-times-less10').addEventListener('click', () => changeDraft({ ...draft, times: draft.times - 10 }));
  $('lastdigit-make-times-more10').addEventListener('click', () => changeDraft({ ...draft, times: draft.times + 10 }));
  $('lastdigit-make-times-less100').addEventListener('click', () => changeDraft({ ...draft, times: draft.times - 100 }));
  $('lastdigit-make-times-more100').addEventListener('click', () => changeDraft({ ...draft, times: draft.times + 100 }));
  $('lastdigit-make-solve').addEventListener('click', solveDraft);
  $('lastdigit-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ board }) {
    const start = copyBoard(board);
    return {
      mode: start.kind,
      board: start, // 판: 물음, 곱하는 수, 횟수
      shown: 1, // 칸에 적은 칸 수(처음에는 곱하는 수 그대로인 첫 칸)
      picks: [], // 고른 것의 차례
      solved: false, // 답과 같은 것을 골랐는가
      wrongCount: 0, // 답과 다른 것을 고른 수
      moveCount: 0, // "한 번 더 곱해 보기"를 누른 수
      toolOn: false, // 지금 "되풀이 마디 보기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
    };
  }

  /** 적어 둔 단계가 판의 종류와 맞는가 */
  function levelOk(saved) {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  }

  /** 기기에 적어 둔 하던 판이 쓸 수 있는 값인가 */
  function validSaved(saved) {
    const { board } = saved;
    if (checkBoard(board) !== null || !BOARD_KINDS.includes(board.kind) || saved.mode !== board.kind || !levelOk(saved)) return false;
    if (!Number.isInteger(saved.shown) || saved.shown < 1 || saved.shown > limitOf(board)) return false;
    const choices = choicesOf(board);
    if (!Array.isArray(saved.picks) || !saved.picks.every((value) => choices.includes(value))) return false;
    // 하던 판은 아직 답을 찾지 않았다
    if (saved.solved !== false) return false;
    if (![saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean')) return false;
    return [saved.wrongCount, saved.moveCount, saved.toolCount].every(count);
  }

  /** 작은 그림의 값: 줄마다 앞의 세 칸(적은 만큼)과 물음표 칸 */
  function miniOf(board, shown = 3) {
    return { rows: board.bases.map((_, row) => [1, 2, 3].map((k) => (k <= shown ? cellText(board.ask, cellOf(board, k)[row]) : null)).concat([null])) };
  }

  return {
    id: FORMAT,
    T,
    padId: 'lastdigit-pad',
    makeId: 'make-lastdigit',
    // 판이 위아래로 길다(물음, 칸의 줄, 곱한 수, 고른 뒤의 사실과 그림). 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-lastdigit-sample', blank: 'home-lastdigit-blank', ask: 'home-lastdigit-ask', play: 'home-lastdigit-play', pick: 'home-lastdigit-pick', make: 'home-lastdigit-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveBoard(round.board),
    valid(saved) {
      try {
        return validSaved(saved);
      } catch {
        return false;
      }
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 도구)을 보이거나 감춘다. 무르기와 처음으로는 쓰지 않는다 */
    showParts(on) {
      $('lastdigit-board').hidden = !on;
      $('lastdigit-count').hidden = !on;
      $('lastdigit-tool').hidden = !on;
      if (on) {
        $('undo').hidden = true;
        $('reset').hidden = true;
      }
    },
    enter() {},
    draw,
    ended() {},
    ruleLine,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.moveCount > 0 || round.picks.length > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view: (round) => ({ mode: round.mode, shown: round.shown, picks: round.picks.slice(), toolOn: round.toolOn }),
    /** 이 판보다 작은 판: 같은 수를 더 적게 곱하는 판(여러 자리 수는 먼저 끝자리가 같은 한 자리 수) */
    smaller: (round, turn) => smallerLastdigit({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution,
        shown: round.shown,
        moveCount: round.moveCount,
        wrongCount: round.wrongCount,
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 처음 고른 것, 고른 횟수, 답을 찾았는가
        first: round.picks[0] ?? null,
        tries: round.picks.length,
        solved: round.solved,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo() {},
    reset() {},
    /** 글자판: 숫자 글쇠는 끝자리(요일 판은 1~7이 월요일~일요일) */
    onKey(event) {
      const { round } = frame;
      if (!round || round.done || !/^[0-9]$/.test(event.key)) return;
      const value = round.board.ask === 'week' ? Number(event.key) - 1 : Number(event.key);
      if (!choicesOf(round.board).includes(value)) return;
      event.preventDefault();
      choose(value);
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawMini(root, miniOf(board));
    },
    drawBlank(root) {
      drawMini(root, { rows: null });
    },
    /** 하던 판과 공책의 그림 */
    drawResume(root, saved) {
      drawMini(root, miniOf(saved.board, Number.isInteger(saved.shown) ? saved.shown : 1));
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawMini(root, { rows: null });
        return;
      }
      drawMini(root, miniOf(generateBoard(entry.level, entry.picture.seed).board));
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard: madeNow,
  };
}
