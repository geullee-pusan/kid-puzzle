// 모자 게임: 판 화면에서 이 형식이 맡는 부분(작전 표, 표의 칸 바꾸기, 모두 해 보기, 이기는 경우의 수 고르기, 아무렇게나 여러 번 씌워 보기,
// 도구 "말한 것 세어 보기", 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/hatgame.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판의 종류(mode)는 판이 정한다(board.kind): given(작전 보고 세기), one(한 친구의 표), shared(함께 쓰는 표), own(저마다의 표), size(둘이나 넷이면), made(직접 만든 판).
// 목표도 판이 정한다(board.goal).
//   count  작전이 정해져 있다. 아이가 몇 가지 경우에 이길지 고르면 모든 경우를 늘어놓는다. 고른 수가 이긴 경우의 수와 같으면 끝난다.
//          다르면 맞다 틀리다 하지 않고 사실과 "다른 것도 골라 볼 수 있어요"만 말한다.
//   most   아이가 바꿀 수 있는 표의 칸을 눌러 작전을 바꾸고 "모두 해 보기"로 모든 경우를 늘어놓는다.
//          가장 많이 이기는 수(선생님이 모든 작전을 따져 안다)만큼 이기고 꼭 이겨야 하는 경우를 지키면 끝난다.
//          그보다 적으면 사실과 지금까지 가장 많이 이긴 것을 말하고 "더 많이 이기게 할 수 있을까요?"만 묻는다.
import T from '../content/hatgame.json';
import { LADDER, MAKE_FIRST, MAKE_LEVEL, MAKE_SIZES, TOP_LEVEL, generateBoard, givenRules, losePairOf, madeAnswer, madeBoard, nextSeed, rungOf, tablesFor } from '../core/hatgame-ladder.js';
import { BOARD_KINDS, RUNS, caseCount, checkBoard, copyBoard, copyRules, evaluate, hatsOf, mustKept, quietRules, rowCount, rowHats, rulesFit, runMany, solve as solveBoard, tableCount, targetOf } from '../core/hatgame.js';
import { smallerHatgame } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { whyUnlocked } from '../core/level.js';
import { card, casesNode, drawBoard, drawMini, tablesNode } from '../ui/hatgame-board.js';

const FORMAT = 'hatgame';

const count = (value) => Number.isInteger(value) && value >= 0;
/** 큰 수는 세 자리마다 쉼표를 찍는다(531,441) */
const big = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** 모자들의 글: "해 달 해" */
export const hatsText = (hats) => hats.map((hat) => T.hats[hat]).join(' ');
/** 작전의 열쇠(같은 작전인지 견줄 때) */
const keyOf = (rules) => JSON.stringify(rules);

/** 판의 물음 글 */
export function askText(board) {
  const total = caseCount(board.n);
  if (board.kind === 'given') return fill(T.ask.given, { total });
  if (board.kind === 'one') return fill(T.ask.one, { face: T.friends[board.open[0]] });
  if (board.kind === 'own' && board.must.length > 0) return fill(T.ask.own, { total, k: targetOf(board) });
  if (board.kind === 'size') return fill(T.ask.size, { n: board.n });
  if (board.kind === 'shared') return T.ask.shared;
  return T.ask.made;
}

/** 이름이 받침으로 끝나는가(한글 음절의 끝소리) */
const closed = (word) => (word.charCodeAt(word.length - 1) - 0xac00) % 28 !== 0;
/** 줄 머리 아래의 한 줄: 누구를 보는지(마지막 이름의 받침에 따라 을, 를) */
export const seesText = (names) => fill(T.labels[closed(names.at(-1)) ? 'sees-c' : 'sees-o'], { face: names.join('·') });

/** 칸 머리(보는 모자들)의 값: 저마다의 표는 보는 차례대로의 모자들, 함께 쓰는 표는 해와 달의 수 */
function colsOf(board) {
  const { n } = board;
  return Array.from({ length: rowCount(n, board.table) }, (_, r) => {
    if (board.table === 'shared') {
      const suns = n - 1 - r;
      return { hats: [...Array(suns).fill(0), ...Array(r).fill(1)], label: fill(T.labels['col-shared'], { k: suns, n: r }) };
    }
    const hats = rowHats(n, 0, r).map(([, hat]) => hat);
    return { hats, label: fill(T.labels['col-own'], { face: hatsText(hats) }) };
  });
}

/** 작전 표의 그림 값. 줄은 친구(함께 쓰는 표는 "모두" 한 줄). editable이 참이면 바꿀 수 있는 표의 칸을 단추로 */
export function tablesView(board, rules, editable) {
  const { n } = board;
  const cols = colsOf(board);
  return {
    label: T.labels.tables,
    corner: T.labels.seen,
    cols,
    rows: Array.from({ length: tableCount(n, board.table) }, (_, t) => {
      const open = board.open.includes(t);
      const shared = board.table === 'shared';
      const title = shared ? T.labels.everyone : T.friends[t];
      return {
        title,
        sub: shared ? '' : seesText(rowHats(n, t, 0).map(([who]) => T.friends[who])),
        locked: board.goal === 'most' && !open,
        lockedLabel: T.labels.locked,
        cells: cols.map((col, r) => {
          const act = rules[t][r];
          const can = editable && open;
          return { act, actText: T.acts[act], editable: can, table: t, row: r, cellLabel: fill(T.labels[can ? 'cell-edit' : 'cell'], { face: `${title} ${col.label} ${T.acts[act]}` }) };
        }),
      };
    }),
  };
}

/** 모든 경우의 카드 값. said가 참이면 경우마다 맞게, 잘못 말한 수도. only가 있으면 그 경우들만 */
export function casesView(board, rules, said = false, only = null) {
  const result = evaluate(board, rules);
  const items = result.cases
    .filter((item) => only === null || only.includes(item.c))
    .map((item) => ({
      label: `${fill(T.labels.case, { no: item.c + 1, face: hatsText(item.hats) })} ${item.win ? T.labels.win : T.labels.lose}`,
      people: item.hats.map((hat, i) => ({ hat, actText: T.acts[item.acts[i]], mark: item.marks[i] })),
      win: item.win,
      result: item.win ? T.labels.win : T.labels.lose,
      must: board.must.includes(item.c),
      mustText: T.labels['must-card'],
      said: said ? fill(T.labels['case-said'], { k: item.right, n: item.wrong }) : null,
    }));
  return { label: T.labels.cases, order: fill(T.labels.order, { face: T.friends.slice(0, board.n).join(', ') }), items };
}

/** 이긴 경우의 수 한 줄(아무도 말하지 않으면 그 사실) */
function countLine(board, rules) {
  const result = evaluate(board, rules);
  if (result.right + result.wrong === 0) return T.facts.none;
  return fill(T.facts.count, { total: result.total, k: result.wins });
}

/** 도구의 한 줄: 모든 경우에서 맞게, 잘못 말한 것의 수 */
export function saidLine(board, rules) {
  const result = evaluate(board, rules);
  if (result.right + result.wrong === 0) return T.tool.none;
  return fill(T.tool.note, { k: result.right, n: result.wrong });
}

/** 끝까지 한 판에 선생님이 덧붙이는 사실: 모든 작전을 따져 본 것과, 지는 두 경우가 서로 반대인 것 */
export function finishFacts(board, rules) {
  if (board.goal === 'count') return [countLine(board, rules)];
  const found = solveBoard(board);
  const lines = [countLine(board, rules), fill(T.facts[board.must.length > 0 ? 'searched-must' : 'searched'], { n: big(found.space), k: found.answer })];
  if (losePairOf(board, rules)) lines.push(T.facts.pair);
  return lines;
}

/** 작은 그림의 모자들: 친구 수만큼, 둘째 친구의 모자는 물음표(자기 모자는 못 본다). 꼭 이길 경우가 있으면 그 경우, 아니면 판의 갈래마다 한 경우 */
function miniOf(board) {
  const c = board.must?.length ? board.must[0] : [1, 6, 3, 5, 2, 4][Math.max(0, BOARD_KINDS.indexOf(board.kind))] % caseCount(board.n);
  const hats = hatsOf(board.n, c);
  return { hats: hats.map((hat, i) => (i === 1 ? null : hat)) };
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createHatgame(frame) {
  const { $, log } = frame;
  let draft = null; // 직접 만들기에서 만들던 값 { n, table, rules }
  let asked = null; // 직접 만들기에서 선생님이 한 말(값을 고치면 지운다)

  function ruleLine() {
    return T.rules.game;
  }

  /** 지금 작전을 모두 늘어놓았는가 */
  const laidNow = (round) => round.laid !== null && round.laid === keyOf(round.rules);

  // ---- 판 ----
  function resultView(round) {
    const { board } = round;
    const laid = laidNow(round);
    const total = caseCount(board.n);
    const result = {};
    if (board.goal === 'count' && round.picks.length > 0) result.picked = fill(T.labels.picked, { total, k: round.picks.at(-1) });
    if (round.laid !== null && !laid) result.stale = T.labels.stale;
    if (laid) result.count = fill(T.labels.count, { total, k: evaluate(board, round.rules).wins });
    if (board.goal === 'most' && round.best !== null) result.best = fill(T.labels.best, { total, k: round.best });
    const playing = !round.done;
    if (round.toolOn && playing) result.said = saidLine(board, round.rules);
    if (round.run && round.run.key === keyOf(round.rules)) result.run = fill(T.labels.run, { total: RUNS, k: round.run.wins });
    if (laid || round.done) result.cases = casesView(board, round.rules, round.toolOn && playing);
    return Object.keys(result).length ? result : null;
  }

  function boardView(round) {
    const { board } = round;
    const playing = !round.done;
    return {
      label: T.labels.board,
      strategy: board.name ? fill(T.labels.strategy, { face: T.strategies[board.name] }) : '',
      ask: askText(board),
      must: board.must.length ? fill(T.labels.must, { face: hatsText(hatsOf(board.n, board.must[0])) }) : '',
      note: board.name && /next/.test(board.name) ? T.labels.next : '',
      tables: tablesView(board, round.rules, playing && board.goal === 'most'),
      result: resultView(round),
    };
  }

  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const total = caseCount(board.n);
    drawBoard($('hatgame-board'), boardView(round));

    // 판 아래: 할 일 한 줄
    const laid = laidNow(round);
    let status;
    if (round.done) status = 'done';
    else if (board.goal === 'count') status = round.picks.length > 0 ? 'again' : 'pick';
    else status = laid ? 'laid' : round.laid !== null ? 'changed' : 'edit';
    $('hatgame-status').textContent = T.status[status];

    // 오른쪽 칸: 고를 수(이기는 경우의 수) 또는 모두 해 보기, 그리고 아무렇게나 씌워 보기
    $('hatgame-pick-box').hidden = board.goal !== 'count';
    $('hatgame-try-box').hidden = board.goal !== 'most';
    $('hatgame-all').textContent = fill(T.buttons.all, { total });
    $('hatgame-all').disabled = !playing;
    $('hatgame-run').textContent = fill(T.buttons.run, { total: RUNS });
    $('hatgame-run').disabled = !playing;
    const answer = frame.solution.answer;
    const keys = Array.from({ length: total + 1 }, (_, value) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn key hg-key';
      button.dataset.pick = String(value);
      button.textContent = String(value);
      const tried = round.picks.includes(value);
      if (tried && !(round.done && value === answer)) button.classList.add('tried');
      button.setAttribute('aria-pressed', String(Boolean(round.done && round.solved && value === answer)));
      button.disabled = !playing;
      button.addEventListener('click', () => choose(value));
      return button;
    });
    $('hatgame-keys').replaceChildren(...keys);

    // 무르기와 처음으로(작전을 바꾸는 판에서만)
    if (board.goal === 'most') {
      $('undo').disabled = !playing || round.history.length === 0;
      $('reset').disabled = !playing || keyOf(round.rules) === keyOf(board.rules);
    }

    // 도구
    $('hatgame-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('hatgame-tool').setAttribute('aria-pressed', String(Boolean(round.toolOn && playing)));
    $('hatgame-tool').disabled = !playing;
    frame.showWhy();
  }

  /** 늘어놓은 경우가 판 칸 밖에 있으면 보이게 판을 굴린다 */
  function showCases() {
    $('hatgame-board').querySelector('.hg-result-card')?.scrollIntoView?.({ block: 'nearest' });
  }

  // ---- 표의 칸 바꾸기: 해 → 달 → 가만히 → 해 ----
  function cycle(table, row) {
    const { round } = frame;
    if (!round || round.done || round.board.goal !== 'most' || !round.board.open.includes(table)) return;
    if (!Number.isInteger(row) || row < 0 || row >= rowCount(round.board.n, round.board.table)) return;
    const before = round.rules[table][row];
    const wasLaid = laidNow(round);
    round.rules[table][row] = (before + 1) % 3;
    round.history.push([table, row, before]);
    round.moveCount += 1;
    frame.note('cell', { table, row, act: round.rules[table][row] });
    draw();
    frame.persist();
    // 늘어놓은 경우에 한 말은 이제 맞지 않으니 덮는다
    if (wasLaid) frame.say(T.play.changed);
  }

  // ---- 모두 해 보기 ----
  function tryAll() {
    const { round } = frame;
    if (!round || round.done || round.board.goal !== 'most') return;
    const { board } = round;
    const key = keyOf(round.rules);
    const same = round.tried.at(-1) === key;
    const result = evaluate(board, round.rules);
    const kept = mustKept(board, result);
    round.tries += 1;
    round.laid = key;
    round.tried = [...round.tried.slice(-49), key];
    if (kept && (round.best === null || result.wins > round.best)) round.best = result.wins;
    frame.note('try', { wins: result.wins, kept });
    if (result.wins === frame.solution.answer && kept) {
      round.solved = true;
      frame.finish('solved');
      showCases();
      return;
    }
    draw();
    frame.persist();
    showCases();
    const total = caseCount(board.n);
    const lines = [];
    if (same) lines.push(T.play.same);
    lines.push(countLine(board, round.rules));
    if (!kept) lines.push(T.play['must-lost']);
    if (round.best !== null) lines.push(fill(T.play.best, { total, k: round.best }));
    lines.push(kept ? T.play.more : T.play['more-must']);
    frame.say(lines.join(' '));
  }

  // ---- 고르기(작전 보고 세기) ----
  function choose(value) {
    const { round, solution } = frame;
    if (!round || round.done || round.board.goal !== 'count') return;
    if (!Number.isInteger(value) || value < 0 || value > caseCount(round.board.n)) return;
    const right = value === solution.answer;
    round.picks.push(value);
    round.laid = keyOf(round.rules);
    round.answers.push({ t: frame.stamp(), answer: value, correct: right, guess: null });
    frame.note('pick', { value, right });
    if (!right) {
      round.wrongCount += 1;
      draw();
      frame.persist();
      showCases();
      frame.say([countLine(round.board, round.rules), T.play.again].join(' '));
      return;
    }
    round.solved = true;
    frame.finish('solved');
    showCases();
  }

  // ---- 아무렇게나 천 번 씌워 보기 ----
  function runIt() {
    const { round } = frame;
    if (!round || round.done) return;
    round.runs += 1;
    const wins = runMany(round.board, round.rules, round.runs);
    round.run = { key: keyOf(round.rules), wins };
    frame.note('run', { wins });
    draw();
    frame.persist();
    const lines = [fill(T.play.run, { total: RUNS, k: wins })];
    if (laidNow(round)) lines.push(fill(T.play['run-cases'], { total: caseCount(round.board.n), k: evaluate(round.board, round.rules).wins }));
    frame.say(lines.join(' '));
  }

  // ---- 무르기, 처음으로 ----
  function undo() {
    const { round } = frame;
    if (!round || round.done || round.board.goal !== 'most' || round.history.length === 0) return;
    const [table, row, before] = round.history.pop();
    round.rules[table][row] = before;
    round.undoCount += 1;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(이긴 경우의 수)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (!round || round.done || round.board.goal !== 'most' || keyOf(round.rules) === keyOf(round.board.rules)) return;
    round.rules = copyRules(round.board.rules);
    round.history = [];
    round.resetCount += 1;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  // ---- 도구: 말한 것 세어 보기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    frame.note('said-tool', { on: round.toolOn });
    draw();
    frame.persist();
    if (round.toolOn) frame.say(saidLine(round.board, round.rules));
  }

  // ---- 끝났을 때 하는 말 ----
  function whyJustOpened(round) {
    const records = frame.records();
    return whyUnlocked(records, FORMAT) && !whyUnlocked(records.filter((record) => record.id !== round.id), FORMAT);
  }

  function rightLine(round) {
    const parts = finishFacts(round.board, round.rules);
    if (round.board.goal === 'count') parts.push(T.right.given);
    if (!round.side && whyJustOpened(round)) parts.push(T.right['why-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function solutionPages(round, solution) {
    const { board } = round;
    const line = fill(T.solution.answer, { total: caseCount(board.n), k: solution.answer });
    const rules = board.goal === 'count' ? board.rules : solution.rules;
    const nodes = [tablesNode(tablesView(board, rules, false)), casesNode(casesView(board, rules))];
    return [{ say: [T.solution[board.goal], line].join(' '), nodes: [card(nodes, line)] }];
  }

  /** "왜 그럴까?"의 그림: 대본의 값으로 판을 만들어 같은 그림을 쓴다 */
  function figureOf(item) {
    const shared = Array.isArray(item.shared);
    const board = { kind: 'made', n: 3, table: shared ? 'shared' : 'own', open: [], goal: 'count', must: [] };
    if (item.kind === 'table') return tablesNode(tablesView(board, [item.shared], false));
    if (item.kind === 'pair') {
      // 한 친구가 한 줄에서만 말하고 나머지는 모두 가만히인 작전: 그 줄이 쓰이는 두 경우
      const rules = quietRules(3, 'own');
      rules[item.who][item.row] = item.act;
      const cases = evaluate(board, rules).cases.filter((one) => one.acts[item.who] !== 2).map((one) => one.c);
      return casesNode(casesView(board, rules, false, cases));
    }
    const rules = shared ? [item.shared] : givenRules(item.name, 3);
    return casesNode(casesView(board, rules, item.count));
  }

  /** "왜 그럴까?": 모두 해라고 말하면 → 한 줄은 두 경우에 한 번씩 맞다 → 맞게 말한 것과 잘못 말한 것은 같다 → 몰아 두면 6가지 → 이름(끝 장) */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return slide.figures.map((item) => card([figureOf(item)], item.note));
      },
    }));
  }

  // ---- 직접 만들기: 친구 수, 표, 작전을 정한다. 선생님이 모든 경우를 세고 가장 많이 이기는 수를 말하거나, 아이가 풀어 본다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && madeBoard(saved)) return { n: saved.n, table: saved.table, rules: copyRules(saved.rules) };
    return { n: MAKE_FIRST.n, table: MAKE_FIRST.table, rules: copyRules(MAKE_FIRST.rules) };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    asked = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  /** 다 만든 판(해 보기와 공책에 남기기에 쓴다) */
  function madeNow() {
    return draft ? madeBoard(draft) : null;
  }

  function drawMake() {
    $('hatgame-make-size').textContent = fill(T.make.size, { n: draft.n });
    $('hatgame-make-size-less').disabled = draft.n <= MAKE_SIZES[0];
    $('hatgame-make-size-more').disabled = draft.n >= MAKE_SIZES.at(-1);
    for (const table of ['shared', 'own']) {
      $(`hatgame-make-table-${table}`).setAttribute('aria-pressed', String(draft.table === table));
      $(`hatgame-make-table-${table}`).disabled = !tablesFor(draft.n).includes(table);
    }
    const board = madeNow();
    drawBoard($('hatgame-make-board'), {
      label: T.labels.board,
      small: true,
      strategy: '',
      ask: '',
      must: '',
      note: '',
      tables: tablesView(board, draft.rules, true),
      // 선생님이 센 뒤에는 모든 경우를 늘어놓는다
      result: asked ? { count: fill(T.labels.count, { total: caseCount(board.n), k: asked.wins }), cases: casesView(board, draft.rules, true) } : null,
    });
    $('hatgame-make-result').textContent = asked ? asked.line : '';
  }

  /** 친구 수나 표를 바꾸면 작전은 모두 가만히로 새로 시작한다 */
  function changeDraft(next) {
    const n = Math.min(MAKE_SIZES.at(-1), Math.max(MAKE_SIZES[0], next.n));
    const table = tablesFor(n).includes(next.table) ? next.table : 'shared';
    if (n === draft.n && table === draft.table) return;
    const had = asked !== null;
    draft = { n, table, rules: quietRules(n, table) };
    asked = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (had) frame.talkers.make.say(T.make.changed);
  }

  function cycleDraft(table, row) {
    if (!draft || !Number.isInteger(table) || !Number.isInteger(row) || table >= draft.rules.length || row >= draft.rules[table].length) return;
    const had = asked !== null;
    draft.rules[table][row] = (draft.rules[table][row] + 1) % 3;
    asked = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (had) frame.talkers.make.say(T.make.changed);
  }

  /** 선생님이 센다. 무엇을 말할지는 src/core/hatgame-ladder.js의 madeAnswer가 정한다(테스트가 같은 함수를 부른다) */
  function solveDraft() {
    const board = madeNow();
    if (!board) return;
    const result = madeAnswer(board);
    const line = result.parts.map(([key, values]) => fill(T.make[key], key.startsWith('best') ? { ...values, n: big(values.n) } : values)).join(' ');
    asked = { line, wins: result.wins };
    drawMake();
    const now = new Date().toISOString();
    log.saveRecord({ kind: 'made', v: 1, id: log.newId('m'), format: FORMAT, startedAt: now, endedAt: now, board, solution: { possible: true, answer: result.best } });
    log.flush();
    frame.talkers.make.say(line);
  }

  function playDraft() {
    const board = madeNow();
    if (!board) return;
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  /** 판(또는 만드는 판)의 칸 단추를 누르면 */
  function cellOf(event) {
    const button = event.target.closest('button[data-row]');
    if (!button || button.disabled) return null;
    return [Number(button.dataset.table), Number(button.dataset.row)];
  }

  // ---- 단추 잇기 ----
  $('hatgame-board').addEventListener('click', (event) => {
    const cell = cellOf(event);
    if (cell) cycle(...cell);
  });
  $('hatgame-make-board').addEventListener('click', (event) => {
    const cell = cellOf(event);
    if (cell) cycleDraft(...cell);
  });
  $('hatgame-all').addEventListener('click', tryAll);
  $('hatgame-run').addEventListener('click', runIt);
  $('hatgame-tool').addEventListener('click', toggleTool);
  $('hatgame-make-size-less').addEventListener('click', () => changeDraft({ ...draft, n: draft.n - 1 }));
  $('hatgame-make-size-more').addEventListener('click', () => changeDraft({ ...draft, n: draft.n + 1 }));
  for (const table of ['shared', 'own']) $(`hatgame-make-table-${table}`).addEventListener('click', () => changeDraft({ ...draft, table }));
  $('hatgame-make-solve').addEventListener('click', solveDraft);
  $('hatgame-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ board }) {
    const start = copyBoard(board);
    return {
      mode: start.kind,
      board: start, // 판: 친구 수, 표, 처음 작전, 바꿀 수 있는 표, 목표, 꼭 이겨야 하는 경우
      rules: copyRules(start.rules), // 지금 작전
      history: [], // 바꾼 칸의 차례 [표, 줄, 바꾸기 전에 할 것](무르기)
      laid: null, // 모든 경우를 늘어놓은 작전의 열쇠(작전을 바꾸면 지금 작전과 달라진다)
      tried: [], // 모두 해 본 작전의 열쇠들(최근 50개)
      picks: [], // 고른 수의 차례(작전 보고 세기)
      best: null, // 지금까지 가장 많이 이긴 수(꼭 이겨야 하는 경우를 지킨 작전만)
      run: null, // 마지막으로 아무렇게나 씌워 본 것 { key, wins }
      solved: false, // 목표에 닿았는가
      wrongCount: 0, // 이긴 경우의 수와 다른 수를 고른 수
      moveCount: 0, // 칸을 바꾼 수
      undoCount: 0,
      resetCount: 0,
      tries: 0, // "모두 해 보기"를 누른 수
      runs: 0, // 아무렇게나 씌워 본 수
      toolOn: false, // 지금 "말한 것 세어 보기"를 켜 두었는가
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
    if (!rulesFit(board, saved.rules)) return false;
    // 바꿀 수 없는 표는 처음 그대로다
    for (let t = 0; t < tableCount(board.n, board.table); t++) if (!board.open.includes(t) && keyOf(saved.rules[t]) !== keyOf(board.rules[t])) return false;
    const total = caseCount(board.n);
    if (!Array.isArray(saved.picks) || !saved.picks.every((value) => Number.isInteger(value) && value >= 0 && value <= total)) return false;
    if (!Array.isArray(saved.history) || !saved.history.every((item) => Array.isArray(item) && item.length === 3 && item.every(count))) return false;
    if (!Array.isArray(saved.tried) || !saved.tried.every((item) => typeof item === 'string')) return false;
    if (saved.laid !== null && typeof saved.laid !== 'string') return false;
    if (saved.best !== null && !(count(saved.best) && saved.best <= total)) return false;
    if (saved.run !== null && !(saved.run && typeof saved.run.key === 'string' && count(saved.run.wins))) return false;
    // 하던 판은 아직 목표에 닿지 않았다
    if (saved.solved !== false) return false;
    if (![saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean')) return false;
    return [saved.wrongCount, saved.moveCount, saved.undoCount, saved.resetCount, saved.tries, saved.runs, saved.toolCount].every(count);
  }

  return {
    id: FORMAT,
    T,
    padId: 'hatgame-pad',
    makeId: 'make-hatgame',
    // 판이 위아래로 길다(물음, 표, 모든 경우). 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-hatgame-sample', blank: 'home-hatgame-blank', ask: 'home-hatgame-ask', play: 'home-hatgame-play', pick: 'home-hatgame-pick', make: 'home-hatgame-make' },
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
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 도구)을 보이거나 감춘다. 무르기와 처음으로는 작전을 바꾸는 판에서만 쓴다 */
    showParts(on) {
      $('hatgame-board').hidden = !on;
      $('hatgame-count').hidden = !on;
      $('hatgame-tool').hidden = !on;
      if (on) {
        const most = frame.round?.board?.goal === 'most';
        $('undo').hidden = !most;
        $('reset').hidden = !most;
      }
    },
    enter() {},
    draw,
    ended() {},
    ruleLine,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.moveCount > 0 || round.picks.length > 0 || round.tries > 0 || round.runs > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view: (round) => ({ mode: round.mode, rules: copyRules(round.rules), laid: laidNow(round), picks: round.picks.slice(), best: round.best, toolOn: round.toolOn }),
    /** 이 판보다 작은 판: 친구가 더 적은 판, 한 친구의 표만 바꾸는 판, 같은 작전을 친구 둘이 하는 판 */
    smaller: (round, turn) => smallerHatgame({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution,
        rules: copyRules(round.rules),
        moveCount: round.moveCount,
        wrongCount: round.wrongCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 모두 해 본 수, 가장 많이 이긴 수, 아무렇게나 씌워 본 수, 처음 고른 수, 고른 횟수, 목표에 닿았는가
        tries: round.tries,
        best: round.best,
        runs: round.runs,
        first: round.picks[0] ?? null,
        picks: round.picks.length,
        solved: round.solved,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    /** 글자판: 작전 보고 세기에서 숫자 글쇠는 고를 수 */
    onKey(event) {
      const { round } = frame;
      if (!round || round.done || round.board.goal !== 'count' || !/^[0-9]$/.test(event.key)) return;
      const value = Number(event.key);
      if (value > caseCount(round.board.n)) return;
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
      drawMini(root, { hats: null });
    },
    /** 하던 판과 공책의 그림 */
    drawResume(root, saved) {
      drawMini(root, miniOf(saved.board));
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawMini(root, { hats: null });
        return;
      }
      drawMini(root, miniOf(generateBoard(entry.level, entry.picture.seed).board));
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard: madeNow,
  };
}
