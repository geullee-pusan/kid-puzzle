// 끊긴 내기 나누기: 판 화면에서 이 형식이 맡는 부분(두 접시 사이로 사탕 옮기기, 컴퓨터에게 끝까지 해 보게 하기, 남은 판 끝까지 늘어놓기,
// 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/stake.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판의 종류(mode)는 판이 정한다(board.kind): one(한 판 더 이기면), few(두세 판 남은 내기), wins(이긴 판 수대로?), long(긴 내기), die(주사위로 정하면), made(직접 만든 판).
// 아이는 오른쪽 칸의 두 단추로 사탕을 한 개씩 옮겨 나눈다(처음에는 반씩). 까닭은 말하지 않는다. "끝까지 1,000번 해 보기"를 누르면 판이 끝난다.
// 나눈 것은 맞다 틀리다 하지 않는다. 끝나면 판에 띠(나눈 것, 이긴 판 수대로 나눈 것, 끝까지 해 본 것, 모든 경우, 경우의 수대로 나눈 것)와
// 남은 판을 끝까지 늘어놓은 것이 그려지고, 선생님은 그 사실을 말한다. 실험은 끝난 뒤 "더 많이 해 보기"로 1,000번씩 더한다.
// 왼쪽 칸의 "남은 판 끝까지 늘어놓기"는 처음 켤 때 힌트 하나로 센다. 무르기와 처음으로는 쓰지 않는다(두 단추로 언제든 되돌릴 수 있다).
import T from '../content/stake.json';
import { CHANCES, LADDER, MAKE_FIRST, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeAnswer, madeBoard, nextSeed, rungOf } from '../core/stake-ladder.js';
import { KINDS, LIMITS, MAX_MANY, byWinsOf, checkBoard, copyBoard, endPaths, fairOf, gridOf, layOf, manyOf, nearestOf, pathTally, restOf, rowsOf, solve as solveBoard, tableOf, tally, waysOf } from '../core/stake.js';
import { smallerStake } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { whyUnlocked } from '../core/level.js';
import { card, detached, drawBoard, drawMini, layNode, pathsNode, stripsNode, tableCard } from '../ui/stake-board.js';

const FORMAT = 'stake';
/** 실험 결과를 기억해 두는 수 */
const MEMO = 24;

const count = (value) => Number.isInteger(value) && value >= 0;
/** 큰 수는 세 자리마다 쉼표를 찍는다(1,000번) */
const big = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** 값들을 글에 넣을 모양으로(수는 쉼표를 찍는다) */
const shown = (values) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, typeof value === 'number' ? big(value) : value]));
const NAMES = T.names;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createStake(frame) {
  const { $, log } = frame;
  let draft = null; // 직접 만들기에서 만들던 값 { goal, a, b, prize, chance }
  let asked = null; // 직접 만들기에서 선생님이 나눠 본 말(값을 고치면 지운다)
  const memo = new Map(); // 실험 결과

  /** 컴퓨터에게 presses번 시킨 결과(기억해 둔다) */
  function many(board, presses) {
    const key = `${JSON.stringify(copyBoard(board))}|${presses}`;
    if (!memo.has(key)) {
      if (memo.size >= MEMO) memo.delete(memo.keys().next().value);
      memo.set(key, manyOf(board, presses));
    }
    return memo.get(key);
  }

  function ruleLine(round) {
    const { board } = round;
    const values = { k: board.goal, total: board.prize, f: board.a, n: board.b, no: board.mine };
    if (board.sides === 6) return fill(T.rules.die, values);
    return fill(round.mode === 'wins' ? T.rules.wins : T.rules.coin, values);
  }

  // ---- 판의 값 ----
  function friendsOf(board) {
    return [board.a, board.b].map((won, side) => ({
      side,
      name: NAMES[side],
      mark: T.marks[side],
      goal: board.goal,
      won,
      label: fill(T.labels.slots, { face: NAMES[side], k: board.goal, n: won }),
      wonText: fill(T.labels.won, { n: won }),
    }));
  }

  function platesOf(board, split) {
    return [split, board.prize - split].map((value, side) => ({ count: value, text: fill(T.labels.plate, { face: NAMES[side], n: value }), label: fill(T.labels['plate-label'], { face: NAMES[side], n: value }) }));
  }

  /** 띠 하나: 두 쪽의 수와 그 글(번, 개, 가지) */
  function strip(title, first, second, unit, kind = '') {
    const text = (side, value) => fill(T.labels[unit], { face: NAMES[side], n: big(value) });
    return {
      title,
      kind,
      label: fill(T.labels['strip-label'], { face: title, k: text(0, first), n: text(1, second) }),
      parts: [
        { share: first, text: text(0, first) },
        { share: second, text: text(1, second) },
      ],
    };
  }

  /** 이긴 판 수대로 나눈 띠(이긴 판 수대로?에서만) */
  function winsStrip(board) {
    const wins = byWinsOf(board);
    return wins && wins.whole ? strip(T.labels['strip-wins'], wins.first, wins.second, 'plate', 'wins') : null;
  }

  /** 끝난 판의 띠들: 나눈 것, 이긴 판 수대로, 끝까지 해 본 것, 모든 경우, 경우의 수대로 나눈 것 */
  function stripsOf(round, presses) {
    const { board } = round;
    const list = [strip(T.labels['strip-mine'], round.split, board.prize - round.split, 'plate', 'mine')];
    if (round.mode === 'wins') list.push(winsStrip(board));
    const result = many(board, presses);
    list.push(strip(fill(T.labels['strip-many'], { total: big(result.rounds) }), result.first, result.second, 'times', 'many'));
    const ways = waysOf(board);
    list.push(strip(fill(T.labels[board.sides === 2 ? 'strip-ways' : 'strip-ways-die'], { total: big(ways.cases) }), ways.first, ways.second, 'ways', 'ways'));
    const fair = fairOf(board);
    if (fair.whole) list.push(strip(T.labels['strip-fair'], fair.first, fair.second, 'plate', 'fair'));
    return list.filter(Boolean);
  }

  /** 남은 판을 끝까지 늘어놓은 것의 값 */
  function layView(board) {
    const kind = layOf(board);
    const rest = restOf(board);
    const ways = waysOf(board);
    const base = { kind, marks: T.marks, names: NAMES, rest };
    if (kind === 'rows') {
      const sweets = board.prize % ways.cases === 0 ? board.prize / ways.cases : 0;
      const rows = rowsOf(board).map((row, index) => ({
        ...row,
        sweets,
        label: fill(T.labels['row-label'], { no: ordinal(index + 1), face: `${row.wins.map((side) => NAMES[side]).join(' ')}, ${T.labels[row.winner === 0 ? 'row-first' : 'row-second']}` }),
      }));
      const notes = [];
      if (rows.some((row) => row.endAt < rest - 1)) notes.push(T.labels['after-note']);
      if (sweets > 0) notes.push(T.labels['sweets-note']);
      return { ...base, title: fill(T.labels['rows-title'], { n: rest, total: ways.cases }), rows, notes };
    }
    if (kind === 'grid') {
      const cells = gridOf(board).map((cell) => ({
        ...cell,
        label: rest === 1 ? fill(T.labels['cell-one'], { face: NAMES[cell.winner], n: cell.faces[0] }) : fill(T.labels['cell-label'], { face: NAMES[cell.winner], k: cell.faces[0], n: cell.faces[1] }),
      }));
      return { ...base, title: fill(T.labels['grid-title'], { n: rest, total: ways.cases }), cells, corner: T.labels.corner, single: T.labels.single, notes: rest === 2 ? [T.labels['grid-note']] : [] };
    }
    const rows = tableOf(board).map((row) => ({ winner: row.winner, cells: [fill(T.labels['table-wins'], { n: row.k }), fill(T.labels['table-count'], { n: big(row.count) }), NAMES[row.winner]] }));
    return { ...base, title: fill(T.labels['table-title'], { n: rest }), heads: T.labels['table-heads'], rows, notes: [] };
  }

  /** 판의 그림 값 */
  function boardView(board, split, { strips = null, lay = false, proposal = null, small = false, plates = true } = {}) {
    return {
      label: T.labels.board,
      small,
      head: fill(T.labels.head, { k: board.goal, total: board.prize }),
      chance: board.sides === 2 ? T.labels.coin : fill(T.labels.die, { no: board.mine }),
      friends: friendsOf(board),
      plates: plates ? platesOf(board, split) : null,
      proposal,
      strips,
      lay: lay ? layView(board) : null,
    };
  }

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const ran = round.done && round.presses > 0;
    drawBoard(
      $('stake-board'),
      boardView(board, round.split, {
        strips: ran ? stripsOf(round, round.presses) : null,
        proposal: playing && round.mode === 'wins' ? winsStrip(board) : null,
        lay: round.toolOn || ran,
      }),
    );

    // 판 아래: 할 일 한 줄
    $('stake-status').textContent = playing ? T.status[round.moveCount > 0 ? 'run' : 'split'] : '';

    // 오른쪽 칸
    $('stake-split-line').textContent = fill(T.labels.split, { k: round.split, n: board.prize - round.split });
    $('stake-to-first').disabled = !playing || round.split >= board.prize;
    $('stake-to-second').disabled = !playing || round.split <= 0;
    $('stake-run').disabled = !playing;

    // 왼쪽 칸의 도구
    $('stake-tool').hidden = false;
    $('stake-tool').textContent = T.tool[round.toolOn ? 'on' : 'off'];
    $('stake-tool').setAttribute('aria-pressed', String(round.toolOn));

    // 끝난 뒤: "더 많이 해 보기"를 "같은 단계 새 판" 앞에 둔다
    const more = round.done && !round.side && round.presses > 0;
    $('stake-more').hidden = !more;
    $('stake-more').disabled = round.presses >= MAX_MANY;
    if (more) $('after-same').before($('stake-more'));
    frame.showWhy();
  }

  // ---- 나누기 ----
  /** 사탕 한 개를 side 쪽 접시로 옮긴다(side 0은 가온 쪽) */
  function give(side) {
    const { round } = frame;
    if (!round || round.done) return;
    const next = round.split + (side === 0 ? 1 : -1);
    if (next < 0 || next > round.board.prize) return;
    round.split = next;
    round.moveCount += 1;
    frame.note('give', { to: side, split: next });
    draw();
    frame.persist();
  }

  /** 컴퓨터에게 끝까지 1,000번 해 보게 하면 판이 끝난다 */
  function run() {
    const { round, solution } = frame;
    if (!round || round.done) return;
    round.presses = 1;
    // fair: 나눈 것이 경우의 수대로 나눈 것과 같은가. 화면에서 판정하지 않고 기록에만 남긴다
    const fair = solution.whole && round.split === solution.fairFirst;
    round.answers.push({ t: frame.stamp(), answer: `split:${round.split}`, correct: fair, guess: null });
    frame.note('many', { presses: round.presses, split: round.split });
    frame.finish('solved');
  }

  /** 끝난 판의 "더 많이 해 보기": 1,000번씩 더하고 해 본 사실을 다시 말한다 */
  function more() {
    const { round } = frame;
    if (!round || !round.done || round.presses < 1 || round.presses >= MAX_MANY) return;
    round.presses += 1;
    round.moreCount += 1;
    frame.note('more', { presses: round.presses });
    frame.keep();
    draw();
    frame.say(manyLine(round));
  }

  /** 남은 판 끝까지 늘어놓기(처음 켜면 힌트 하나로 센다) */
  function toggleTool() {
    const { round } = frame;
    if (!round) return;
    round.toolOn = !round.toolOn;
    const first = round.toolOn && !round.toolShown;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    frame.note('tool', { on: round.toolOn });
    draw();
    frame.keep();
    if (first && !round.done) frame.say(T.play[`tool-${layOf(round.board)}`]);
  }

  // ---- 끝났을 때 하는 말 ----
  function whyJustOpened(round) {
    const records = frame.records();
    return whyUnlocked(records, FORMAT) && !whyUnlocked(records.filter((record) => record.id !== round.id), FORMAT);
  }

  function manyLine(round) {
    const result = many(round.board, round.presses);
    return fill(T.right.many, shown({ total: result.rounds, k: result.first, n: result.second }));
  }

  /** 경우의 수와 경우의 수대로 나눈 것(꼭 맞지 않으면 가장 가깝게) */
  function exactLines(board, script) {
    const ways = waysOf(board);
    const fair = fairOf(board);
    const lines = [fill(script[board.sides === 2 ? 'cases' : 'cases-die'], shown({ total: ways.cases, k: ways.first, n: ways.second, no: restOf(board) }))];
    if (fair.whole) lines.push(fill(script.fair, { total: board.prize, k: fair.first, n: fair.second }));
    else {
      const nearest = nearestOf(board);
      lines.push(fill(script[nearest.tie ? 'fair-tie' : 'fair-not'], { total: board.prize, k: nearest.first, n: nearest.second }));
    }
    return lines;
  }

  function rightLine(round) {
    const { board } = round;
    const parts = [fill(T.right.split, { k: round.split, n: board.prize - round.split }), manyLine(round), ...exactLines(board, T.right)];
    const fair = fairOf(board);
    if (fair.whole) parts.push(round.split === fair.first ? T.right.same : fill(T.right.gap, { n: Math.abs(round.split - fair.first) }));
    if (round.mode === 'wins') {
      const wins = byWinsOf(board);
      if (wins?.whole) parts.push(fill(T.right.wins, { k: wins.first, n: wins.second }));
    }
    if (!round.side && !whyJustOpened(round)) parts.push(T.right.more);
    if (!round.side && whyJustOpened(round)) parts.push(T.right['why-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  function solutionPages(round) {
    const { board } = round;
    const presses = Math.max(1, round.presses);
    const say = [T.solution.say, ...exactLines(board, T.right)].join(' ');
    return [{ say, nodes: [rowOf([card(stripsNode(stripsOf(round, presses)), T.solution['note-strips'], { big: true }), card(layNode(layView(board)), T.solution['note-lay'], { big: true })])] }];
  }

  /** "왜 그럴까?"의 그림 속 판: [먼저 이기는 판 수, 가온, 나래, 사탕 수, (주사위면 가온이 이기는 눈의 수)] */
  function figureBoard(values, seed = 1) {
    const [goal, a, b, prize, mine] = values;
    return mine ? { kind: 'die', goal, a, b, prize, sides: 6, mine, seed } : { kind: 'few', goal, a, b, prize, sides: 2, mine: 1, seed };
  }

  /** "왜 그럴까?"의 그림 하나 */
  function figureNode(item, slide) {
    if (item.kind === 'strips') {
      const board = figureBoard(item.board, item.seed);
      const result = tally(board, item.n, item.seed);
      const wins = byWinsOf(board);
      const strips = [strip(T.labels['strip-wins'], wins.first, wins.second, 'plate', 'wins'), strip(fill(T.labels['strip-many'], { total: big(item.n) }), result.first, result.second, 'times', 'many')];
      return card(stripsNode(strips), item.note, { big: true });
    }
    if (item.kind === 'paths') {
      const board = figureBoard(item.board, item.seed);
      const counts = pathTally(board, item.n, item.seed);
      const rows = endPaths(board).map(({ path, winner }) => {
        const name = path.map((side) => NAMES[side]).join(' ');
        const value = counts.get(path.join('')) ?? 0;
        return { path, winner, count: value, countText: fill(T.labels['paths-count'], { n: big(value) }), label: fill(T.labels['paths-label'], { face: name, n: big(value) }) };
      });
      return card(pathsNode({ rows, marks: T.marks }), item.note, { big: true });
    }
    if (item.kind === 'lay') return card(layNode(layView(figureBoard(item.board))), item.note, { big: true });
    // 끝 장의 표: 남은 판마다 동전을 끝까지 다 던지는 경우의 수
    const rows = item.lefts.map((left) => [fill(slide.cells.left, { n: left }), fill(slide.cells.all, { n: 2 ** left })]);
    return tableCard(slide.heads, rows, item.note);
  }

  /** "왜 그럴까?": 이긴 판 수대로 → 끝나는 길 셋 → 끝까지 다 던지면 넷 → 주사위면 36칸 → 이름(끝 장) */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map((item) => figureNode(item, slide)))];
      },
    }));
  }

  // ---- 직접 만들기: 먼저 이기는 판 수, 그만둔 자리, 사탕 수, 동전이나 주사위를 정한다. 선생님이 나눠 보거나, 아이가 해 본다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && madeBoard(saved)) return { goal: saved.goal, a: saved.a, b: saved.b, prize: saved.prize, chance: saved.chance };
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
    $('stake-make-goal').textContent = fill(T.make.goal, { n: draft.goal });
    $('stake-make-a').textContent = fill(T.make.wins, { n: draft.a });
    $('stake-make-b').textContent = fill(T.make.wins, { n: draft.b });
    $('stake-make-prize').textContent = fill(T.make.prize, { n: draft.prize });
    $('stake-make-chance').textContent = T.make.chances[draft.chance];
    $('stake-make-goal-less').disabled = draft.goal <= LIMITS.minGoal;
    $('stake-make-goal-more').disabled = draft.goal >= LIMITS.maxGoal;
    $('stake-make-a-less').disabled = draft.a <= 0;
    $('stake-make-a-more').disabled = draft.a >= draft.goal - 1;
    $('stake-make-b-less').disabled = draft.b <= 0;
    $('stake-make-b-more').disabled = draft.b >= draft.goal - 1;
    $('stake-make-prize-less').disabled = draft.prize <= LIMITS.minPrize;
    $('stake-make-prize-more').disabled = draft.prize >= LIMITS.maxPrize;
    $('stake-make-chance-less').disabled = draft.chance <= 0;
    $('stake-make-chance-more').disabled = draft.chance >= CHANCES.length - 1;
    const board = madeNow();
    // 선생님이 나눠 본 뒤에는 경우의 수대로 나눈 접시와 남은 판을 늘어놓은 것을 함께 그린다
    const split = asked ? asked.split : null;
    drawBoard($('stake-make-board'), boardView(board, split ?? 0, { small: true, plates: split !== null, lay: asked !== null && layOf(board) !== 'table' }));
    $('stake-make-result').textContent = asked ? asked.line : '';
  }

  function changeDraft(next) {
    const fixed = { ...next, a: Math.min(next.a, next.goal - 1), b: Math.min(next.b, next.goal - 1) };
    if (!madeBoard(fixed)) return;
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

  /** 선생님이 나눠 본다. 무엇을 말할지는 src/core/stake-ladder.js의 madeAnswer가 정한다(테스트가 같은 함수를 부른다) */
  function solveDraft() {
    const board = madeNow();
    if (!board) return;
    const answer = madeAnswer(board);
    const line = answer.parts.map((part) => fill(T.make[part.key], shown(part.values))).join(' ');
    const split = answer.fair.whole ? answer.fair.first : nearestOf(board).first;
    asked = { line, split };
    drawMake();
    const now = new Date().toISOString();
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: now,
      endedAt: now,
      board,
      solution: { possible: true, cases: answer.ways.cases, first: answer.ways.first, fairFirst: answer.fair.first, whole: answer.fair.whole, many: answer.many.first },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  function playDraft() {
    const board = madeNow();
    if (!board) return;
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('stake-to-first').addEventListener('click', () => give(0));
  $('stake-to-second').addEventListener('click', () => give(1));
  $('stake-run').addEventListener('click', run);
  $('stake-more').addEventListener('click', more);
  $('stake-tool').addEventListener('click', toggleTool);
  $('stake-make-goal-less').addEventListener('click', () => changeDraft({ ...draft, goal: draft.goal - 1 }));
  $('stake-make-goal-more').addEventListener('click', () => changeDraft({ ...draft, goal: draft.goal + 1 }));
  $('stake-make-a-less').addEventListener('click', () => changeDraft({ ...draft, a: draft.a - 1 }));
  $('stake-make-a-more').addEventListener('click', () => changeDraft({ ...draft, a: draft.a + 1 }));
  $('stake-make-b-less').addEventListener('click', () => changeDraft({ ...draft, b: draft.b - 1 }));
  $('stake-make-b-more').addEventListener('click', () => changeDraft({ ...draft, b: draft.b + 1 }));
  $('stake-make-prize-less').addEventListener('click', () => changeDraft({ ...draft, prize: draft.prize - 1 }));
  $('stake-make-prize-more').addEventListener('click', () => changeDraft({ ...draft, prize: draft.prize + 1 }));
  $('stake-make-chance-less').addEventListener('click', () => changeDraft({ ...draft, chance: draft.chance - 1 }));
  $('stake-make-chance-more').addEventListener('click', () => changeDraft({ ...draft, chance: draft.chance + 1 }));
  $('stake-make-solve').addEventListener('click', solveDraft);
  $('stake-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림). 처음에는 사탕을 반씩 놓는다(홀수면 나래 쪽이 하나 많다) */
  function begin({ board }) {
    const start = copyBoard(board);
    return {
      mode: start.kind,
      board: start, // 판: 먼저 이기는 판 수, 그만둔 자리, 사탕 수, 동전이나 주사위, 시드
      split: Math.floor(start.prize / 2), // 가온 쪽 접시의 사탕 수(나래 쪽은 나머지)
      presses: 0, // 컴퓨터에게 1,000번씩 해 보게 한 수(끝난 뒤 "더 많이 해 보기"까지)
      moreCount: 0, // 끝난 뒤 "더 많이 해 보기"를 누른 수
      toolOn: false, // 지금 남은 판 끝까지 늘어놓기를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가(처음 켜면 힌트 하나로 센다)
      toolCount: 0, // 켠 수
      wrongCount: 0, // 늘 0이다(나눈 것에는 틀린 답이 없다). 수준 맞추기가 "한 번에"를 본다
      moveCount: 0, // 사탕을 옮긴 수
    };
  }

  /** 기기에 적어 둔 하던 판이 쓸 수 있는 값인가 */
  function valid(saved) {
    if (checkBoard(saved.board) !== null || !KINDS.includes(saved.board.kind) || saved.mode !== saved.board.kind) return false;
    if (!Number.isInteger(saved.split) || saved.split < 0 || saved.split > saved.board.prize) return false;
    // 컴퓨터가 해 보면 끝나므로 하던 판에는 해 본 수가 없다
    if (saved.presses !== 0) return false;
    if (typeof saved.toolOn !== 'boolean' || typeof saved.toolShown !== 'boolean') return false;
    return [saved.moreCount, saved.toolCount, saved.wrongCount, saved.moveCount].every(count);
  }

  /** 작은 그림의 값 */
  function miniOf(board, split = null) {
    const share = split ?? Math.floor(board.prize / 2);
    return { goal: board.goal, won: [board.a, board.b], share: [share, board.prize - share], die: board.sides === 6 };
  }

  return {
    id: FORMAT,
    T,
    padId: 'stake-pad',
    makeId: 'make-stake',
    // 판이 위아래로 길다(두 사람과 접시, 띠들, 늘어놓은 것). 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-stake-sample', blank: 'home-stake-blank', ask: 'home-stake-ask', play: 'home-stake-play', pick: 'home-stake-pick', make: 'home-stake-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveBoard(round.board),
    valid,
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 늘어놓기, 끝난 뒤의 "더 많이 해 보기")을 보이거나 감춘다. 무르기와 처음으로는 쓰지 않는다 */
    showParts(on) {
      $('stake-board').hidden = !on;
      $('stake-count').hidden = !on;
      if (on) {
        $('undo').hidden = true;
        $('reset').hidden = true;
      } else {
        $('stake-tool').hidden = true;
        $('stake-more').hidden = true;
      }
    },
    enter() {},
    draw,
    ended() {},
    ruleLine,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.moveCount > 0 || round.toolShown || round.answers.length > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view: (round) => ({ mode: round.mode, split: round.split, tool: round.toolOn }),
    /** 이 판보다 작은 판: 앞으로 더 이겨야 하는 판이 더 적은 판 */
    smaller: (round, turn) => smallerStake({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const result = round.presses > 0 ? many(round.board, round.presses) : null;
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution,
        moveCount: round.moveCount,
        wrongCount: round.wrongCount,
        // 남은 판 끝까지 늘어놓기는 처음 켤 때 힌트 하나로 센다
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        split: round.split,
        // 나눈 것이 경우의 수대로 나눈 것과 같은가(화면에서는 판정하지 않는다)
        splitFair: solution.whole ? round.split === solution.fairFirst : null,
        presses: round.presses,
        moreCount: round.moreCount,
        tally: result ? { first: result.first, second: result.second, rounds: result.rounds } : null,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo() {},
    reset() {},
    /** 글자판: 단추는 저마다 Enter와 빈칸 글쇠로 누른다 */
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawMini(root, miniOf(board));
    },
    drawBlank(root) {
      drawMini(root, { goal: 3, blank: true });
    },
    /** 하던 판과 공책의 그림 */
    drawResume(root, saved) {
      drawMini(root, miniOf(saved.board, Number.isInteger(saved.split) ? saved.split : null));
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawMini(root, { goal: 3, blank: true });
        return;
      }
      drawMini(root, miniOf(generateBoard(entry.level, entry.picture.seed).board));
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard: madeNow,
  };
}

