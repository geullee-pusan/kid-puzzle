// 뛰어넘어 없애기: 판 화면에서 이 형식이 맡는 부분(구멍과 말이 있는 판, 뛰어넘기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/pegjump.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 말을 누르면 고르고, 빈 구멍을 누르면 고른 말이 그리로 뛴다(말을 빈 구멍으로 끌어도 된다). 다른 말을 누르면 그 말을 고른다.
// 뛸 수 없으면 왜 안 되는지 사실 한 줄을 판 아래에 적는다(사이에 말이 없다, 가려는 구멍에 말이 있다, 옆 말 바로 너머가 아니다).
// 무르기는 뛴 것 하나를 무르고(고르는 판에서 뛴 것이 없으면 처음 빈칸을 무른다), 처음으로는 처음 모습으로 돌아간다.
// 말이 하나만 남으면(깃발 구멍이 있으면 그 구멍에) 끝난다. 더 뛸 수 없는데 말이 여럿이면 그 사실과 할 수 있는 일을 말하고, 판은 이어진다.
// 빈칸 고르기(3단계)는 처음에 구멍 하나를 눌러 말을 뺀다. 하나만 남길 수 있는 빈칸인지는 끝난 뒤의 말과 풀이에서만 말한다.
// 안 되는 판이 섞이는 판(4, 5단계와 직접 만든 판)은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말하고 판은 이어진다.
//   "세 가지 무늬"를 켜면 구멍에 동그라미, 세모, 네모 무늬를 입히고 판 아래에 무늬마다 꽂힌 말의 수를 적는다. 될지 안 될지는 말하지 않는다.
//   처음 켜면 힌트 하나로 센다. 빈칸 고르기에서도 켤 수 있다(어느 빈칸이 안 되는지 볼 수 있다).
//   안 되는 판을 "불가능해요"로 끝내면 무늬를 입히고 지금 판의 무늬마다의 말 수(깃발 구멍이면 깃발 구멍의 무늬)를 말한다.
import T from '../content/pegjump.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, solveOnce } from '../core/pegjump-ladder.js';
import { MAKE_COLS, MAKE_MAX, MAKE_ROWS, applyJump, blockOf, checkBoard, copyBoard, explore, has, holeCount, isGoal, layout, movesFrom, patternAt, patternCounts, pegCount, replay, startState, targetHole, tryJump } from '../core/pegjump.js';
import { smallerPegjump } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { boardCard, drawBoard, drawMakeGrid } from '../ui/pegjump-board.js';

const FORMAT = 'pegjump';
const MODES = ['line', 'shape', 'start', 'target', 'big', 'made'];
/** 오른쪽 칸의 보기 그림: 한 줄 세 구멍에서 왼쪽 말이 가운데 말을 뛰어넘는다 */
const EXAMPLE = { rows: ['oo_'], target: null, pick: false };
/** 처음 화면과 판 고르기에 그리는 빈 판 */
const BLANK = { rows: ['o_oo', 'o..o'], target: null, pick: false };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { rows: ['......', '.oooo.', '.o_oo.', '.oooo.', '......', '......'], target: null };
/** 풀이 그림 한 장에 넣는 차례 그림의 수 */
const PER_PAGE = 6;

const count = (value) => Number.isInteger(value) && value >= 0;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createPegjump(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄(뛸 수 없는 까닭). 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 모눈 { rows, target }
  let brush = 'hole'; // 직접 만들기에서 누르면 생기는 것
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const hasImpossible = (round) => ['target', 'big', 'made'].includes(round.mode);
  const hasTool = (round) => ['start', 'target', 'big', 'made'].includes(round.mode);
  /** 처음 빈칸을 아직 고르지 않은 고르는 판인가 */
  const choosing = (round) => round.board.pick && round.start === null;
  /** 처음 모습(고르는 판은 고른 빈칸의 말을 뺀 모습) */
  const baseOf = (round) => {
    const full = startState(round.board);
    return round.board.pick && round.start !== null ? full & ~(1 << round.start) : full;
  };
  const jumpsOf = (round) => round.jumps.map(([from, over, to]) => ({ from, over, to }));
  const stateOf = (round) => replay(round.board, baseOf(round), jumpsOf(round)).at(-1);
  /** 끝난 안 되는 판은 까닭(무늬와 무늬마다의 수)을 보인다 */
  const reasonShown = (round, solution) => round.done && solution && !solution.possible;

  const labelsFor = (board, state) => ({
    board: fill(T.labels.board, { n: holeCount(board), k: pegCount(state) }),
    hole: (at, peg, picked, isFlag) => fill(T.labels[picked ? 'picked' : isFlag && !peg ? 'flag' : peg ? 'peg' : 'empty'], { no: at + 1 }),
  });

  // ---- 판 ----
  function draw() {
    const { round, solution } = frame;
    const { board } = round;
    const playing = !round.done;
    const state = choosing(round) ? startState(board) : stateOf(round);
    const reason = reasonShown(round, solution);
    const patterns = reason || (round.patternOn && playing);
    drawBoard($('pegjump-board'), {
      board,
      state,
      picked: playing ? round.picked : null,
      patterns,
      labels: labelsFor(board, state),
      onTap: playing ? tapHole : undefined,
      onDrag: playing ? dragPeg : undefined,
    });
    $('pegjump-left').textContent = String(pegCount(state));
    const counts = patternCounts(board, state);
    $('pegjump-pattern-line').hidden = !patterns;
    counts.forEach((value, at) => {
      $(`pegjump-pat-${at}`).textContent = String(value);
    });
    $('pegjump-note').textContent = patterns ? T['pattern-note'] : '';
    $('pegjump-note').hidden = !patterns;
    $('pegjump-status').textContent = flash ?? statusOf(round, solution, state);
    const back = round.jumps.length > 0 || (board.pick && round.start !== null);
    $('undo').disabled = !playing || !back;
    $('reset').disabled = !playing || !back;
    $('pegjump-flag-note').hidden = !board.target;
    $('pegjump-maybe').hidden = !hasImpossible(round);
    $('pegjump-impossible').disabled = !playing;
    // 도구: 세 가지 무늬(빈칸 고르기, 깃발 구멍, 큰 판, 직접 만든 판). 끝난 판에서는 누를 수 없다.
    $('pegjump-tool').hidden = !hasTool(round);
    $('pegjump-tool').textContent = T.tool[round.patternOn && playing ? 'on' : 'off'];
    $('pegjump-tool').setAttribute('aria-pressed', String(round.patternOn && playing));
    $('pegjump-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, solution, state) {
    if (reasonShown(round, solution)) return T.status.reason;
    if (choosing(round)) return T.status.choose;
    if (isGoal(round.board, state)) return T.status.done;
    if (round.picked !== null) return T.status.picked;
    if (pegCount(state) === 1) return T.status['off-target'];
    if (movesFrom(round.board, state).length === 0) return T.status.stuck;
    return T.status.start;
  }

  // ---- 뛰기 ----
  /** 구멍을 눌렀다: 처음 빈칸 고르기, 말 고르기(다시 누르면 내려놓기), 고른 말을 빈 구멍으로 뛰게 하기 */
  function tapHole(at) {
    const { round } = frame;
    if (!round || round.done) return;
    flash = null;
    if (choosing(round)) {
      round.start = at;
      round.startsTried = [...round.startsTried, at];
      frame.note('start', { at });
      draw();
      frame.persist();
      return;
    }
    const state = stateOf(round);
    if (has(state, at)) {
      round.picked = round.picked === at ? null : at;
      frame.note('pick', { at: round.picked });
      draw();
      frame.keep();
      return;
    }
    if (round.picked === null) {
      flash = T.refuse['pick-first'];
      draw();
      return;
    }
    jump(round.picked, at);
  }

  /** 말을 끌어 다른 구멍에 놓았다 */
  function dragPeg(from, to) {
    const { round } = frame;
    if (!round || round.done) return;
    flash = null;
    if (choosing(round) || !has(stateOf(round), from)) {
      tapHole(to);
      return;
    }
    round.picked = from;
    jump(from, to);
  }

  function jump(from, to) {
    const { round } = frame;
    const before = stateOf(round);
    const result = tryJump(round.board, before, from, to);
    if (result.why) {
      round.refusedCount += 1;
      frame.note('refused', { from, to, why: result.why });
      flash = T.refuse[result.why];
      draw();
      frame.persist();
      return;
    }
    const { over } = result.jump;
    round.jumps = [...round.jumps, [from, over, to]];
    round.jumpCount += 1;
    round.picked = null;
    frame.note('jump', { from, over, to });
    const after = applyJump(before, result.jump);
    if (isGoal(round.board, after)) {
      round.answers.push({ t: frame.stamp(), answer: 'done', correct: true, guess: null });
      frame.note('answer', { answer: 'done', correct: true });
      frame.finish('solved');
      return;
    }
    draw();
    frame.persist();
    if (pegCount(after) === 1) {
      frame.say(T.play['off-target']);
      return;
    }
    if (movesFrom(round.board, after).length === 0) {
      round.stuckCount += 1;
      frame.say(fill(T.play.stuck, { n: pegCount(after) }));
    }
  }

  /** 무르기: 뛴 것 하나를 무른다. 고르는 판에서 뛴 것이 없으면 처음 빈칸을 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done) return;
    if (round.jumps.length > 0) round.jumps = round.jumps.slice(0, -1);
    else if (round.board.pick && round.start !== null) round.start = null;
    else return;
    round.undoCount += 1;
    round.picked = null;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(더 뛸 말이 없다는 말, 되는 판이라는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || (round.jumps.length === 0 && !(round.board.pick && round.start !== null))) return;
    round.jumps = [];
    if (round.board.pick) round.start = null;
    round.picked = null;
    round.resetCount += 1;
    flash = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(round.board.pick ? T.play['reset-pick'] : T.play.reset);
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
    const key = round.board.target ? 'possible-press-flag' : 'possible-press';
    frame.say(T.play[round.jumpCount === 0 ? `${key}-untried` : key]);
  }

  // ---- 도구 ----
  function togglePatterns() {
    const { round } = frame;
    if (!round || round.done || !hasTool(round)) return;
    round.patternOn = !round.patternOn;
    if (round.patternOn) {
      round.patternShown = true;
      round.patternCount += 1;
    }
    flash = null;
    frame.note('pattern-tool', { on: round.patternOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  /**
   * 안 되는 까닭: 무늬마다의 말 수(깃발 구멍이면 그 무늬도). state가 있으면 그 모습(끝낸 판의 지금 모습)의 수, 없으면 처음 모습의 수.
   * 무늬로 막히지 않은 판(직접 만든 판)은 모든 경우를 해 본 모습의 수를 말한다.
   */
  function reasonLines(board, solution, state = null) {
    const [n, k, f] = patternCounts(board, state ?? startState(board));
    const counts = fill(T.right[state === null ? 'reason' : 'reason-now'], { n, k, f });
    if (solution.block === 'target') {
      const [r, c] = board.target;
      return [fill(T.right['reason-flag'], { face: T.patterns[patternAt(r, c)] }), counts];
    }
    if (solution.block === 'all') return [counts];
    return [fill(T.right.searched, { n: explore(board, startState(board)).states })];
  }

  function rightLine(round, solution) {
    if (round.answers.at(-1)?.answer === 'impossible') {
      return [round.jumpCount > 0 ? fill(T.right['impossible-tried'], { k: round.jumpCount }) : T.right['impossible-untried'], ...reasonLines(round.board, solution, stateOf(round))];
    }
    const pegs = pegCount(baseOf(round));
    const back = round.undoCount + round.resetCount;
    const parts = [fill(T.right[back === 0 ? 'done-clean' : 'done-back'], { n: pegs, k: back })];
    if (round.board.target) parts.push(T.right['done-flag']);
    if (round.board.pick) parts.push(fill(T.right.starts, { n: solution.starts.length }));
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

  /** 차례 그림들: 뛰기 전 모습마다 화살표, 끝 모습 */
  function stepCards(board, base, path, notes, size) {
    const states = replay(board, base, path);
    const { cells } = layout(board);
    return states.map((state, at) => {
      const step = path[at];
      const note = step ? fill(notes.step, { no: at + 1 }) : notes.end;
      return boardCard({ board, state, arrow: step ? [cells[step.from], cells[step.to]] : null }, note, size);
    });
  }

  /** 풀이: 되는 판은 한 가지 차례(한 장에 여섯 그림씩), 고르는 판은 되는 빈칸을 짚은 그림부터, 안 되는 판은 무늬를 입힌 처음 모습 */
  function solutionPages(round, solution) {
    const { board } = round;
    if (!solution.possible) {
      const say = [T.solution[board.target ? 'impossible-flag' : 'impossible'], ...reasonLines(board, solution)].join(' ');
      return [{ say, nodes: [rowOf([boardCard({ board, patterns: solution.block !== null }, T.solution['pattern-note'], { big: true })])] }];
    }
    const base = board.pick ? startState(board) & ~(1 << solution.start) : startState(board);
    const cards = stepCards(board, base, solution.path, { step: T.solution['step-note'], end: T.solution['end-note'] }, {});
    const pages = [];
    for (let at = 0; at < cards.length; at += PER_PAGE) pages.push(cards.slice(at, at + PER_PAGE));
    const say = T.solution[board.pick ? 'starts' : board.target ? 'flag' : 'possible'];
    const list = pages.map((group) => ({ say, nodes: [rowOf(group)] }));
    if (board.pick) list.unshift({ say, nodes: [rowOf([boardCard({ board, marks: solution.starts }, T.solution['starts-note'], { big: true })])] });
    return list;
  }

  /** "왜 그럴까?": 막혔다 → 무늬마다 세어 본다 → 한 번 뛸 때마다 셋 다 하나씩 → 짝수 홀수가 함께 바뀐다 → 무늬로는 될 것 같은데 안 되는 판 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const many = slide.figures.length >= 3;
        return [
          rowOf(
            slide.figures.map((item) => {
              const board = { rows: item.rows, target: item.target ?? null, pick: false };
              return boardCard({ board, patterns: item.patterns === true, numbers: item.numbers === true, arrow: item.arrow ?? null, marks: [] }, item.note, many ? {} : slide.figures.length === 1 ? { big: true } : { mid: true });
            }),
          ),
        ];
      },
    }));
  }

  // ---- 직접 만들기: 모눈의 칸을 눌러 구멍을 뚫고, 빈 구멍과 깃발 구멍을 정한다 ----
  const blankDraft = () => ({ rows: Array.from({ length: MAKE_ROWS }, () => '.'.repeat(MAKE_COLS)), target: null });
  const copyDraft = (item) => ({ rows: item.rows.slice(), target: item.target ? [...item.target] : null });

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    const ok = saved && Array.isArray(saved.rows) && saved.rows.length === MAKE_ROWS && saved.rows.every((row) => typeof row === 'string' && row.length === MAKE_COLS && /^[o_.]+$/.test(row));
    if (ok && (saved.target === null || (Array.isArray(saved.target) && saved.rows[saved.target[0]]?.[saved.target[1]] !== undefined && saved.rows[saved.target[0]][saved.target[1]] !== '.'))) return copyDraft(saved);
    return copyDraft(FIRST_DRAFT);
  }

  /** 모눈 → 판(구멍이 있는 줄과 칸만 남긴다). 규격에 맞지 않으면 null */
  function boardOfDraft(item) {
    const rowsWith = item.rows.map((row, r) => (row.replace(/\./g, '').length > 0 ? r : -1)).filter((r) => r >= 0);
    if (rowsWith.length === 0) return null;
    const colsWith = [];
    for (let c = 0; c < MAKE_COLS; c++) if (item.rows.some((row) => row[c] !== '.')) colsWith.push(c);
    const top = rowsWith[0];
    const left = colsWith[0];
    const rows = item.rows.slice(top, rowsWith.at(-1) + 1).map((row) => row.slice(left, colsWith.at(-1) + 1));
    const board = { rows, target: item.target ? [item.target[0] - top, item.target[1] - left] : null, pick: false };
    if (checkBoard(board) !== null || holeCount(board) > MAKE_MAX) return null;
    return board;
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    brush = 'hole';
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const holes = draft.rows.join('').replace(/\./g, '').length;
    const empties = draft.rows.join('').replace(/[^_]/g, '').length;
    drawMakeGrid($('pegjump-make-board'), {
      rows: draft.rows,
      target: draft.target,
      labels: {
        board: fill(T.labels['make-board'], { n: holes }),
        cell: (r, c, ch, isFlag) => fill(T.labels[ch === '.' ? 'make-none' : isFlag ? 'flag' : ch === 'o' ? 'peg' : 'empty'], { no: r * MAKE_COLS + c + 1 }),
      },
      onCell: tapCell,
    });
    for (const name of ['hole', 'empty', 'flag']) {
      $(`pegjump-make-${name}`).setAttribute('aria-pressed', String(brush === name));
    }
    $('pegjump-make-brush-note').textContent = T.make['brush-notes'][brush];
    $('pegjump-make-count').textContent = fill(T.make.count, { n: holes, k: empties });
    $('pegjump-make-result').textContent = made ? made.line : '';
    $('pegjump-make-picture').replaceChildren(...(made?.nodes ?? []));
    $('pegjump-make-play').disabled = madeBoard() === null;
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

  /** 칸을 눌렀다: 고른 것(구멍 뚫기, 빈 구멍, 깃발 구멍)에 따라 바꾼다 */
  function tapCell(r, c) {
    const next = copyDraft(draft);
    const ch = next.rows[r][c];
    const put = (value) => {
      next.rows[r] = `${next.rows[r].slice(0, c)}${value}${next.rows[r].slice(c + 1)}`;
    };
    const isFlag = next.target !== null && next.target[0] === r && next.target[1] === c;
    if (brush === 'hole') {
      if (ch === '.') {
        if (draft.rows.join('').replace(/\./g, '').length >= MAKE_MAX) {
          frame.talkers.make.say(T.make.many);
          return;
        }
        put('o');
      } else {
        put('.');
        if (isFlag) next.target = null;
      }
    } else if (ch === '.') {
      frame.talkers.make.say(T.make['no-hole']);
      return;
    } else if (brush === 'empty') put(ch === 'o' ? '_' : 'o');
    else next.target = isFlag ? null : [r, c];
    changeDraft(next);
  }

  function pickBrush(name) {
    brush = name;
    drawMake();
  }

  /** 아이가 만든 판을 따져서 알려 준다. 되면 한 가지 차례와 하나가 남을 수 있는 구멍, 안 되면 무늬마다의 수나 모든 경우를 해 본 수 */
  function solveDraft() {
    const board = madeBoard();
    if (!board) {
      frame.talkers.make.say(T.make.need);
      return;
    }
    const result = solveOnce(board);
    const state = startState(board);
    const [n, k, f] = patternCounts(board, state);
    const card = (view, note) => boardCard(view, note, { tiny: true });
    const nodes = [];
    let line;
    if (result.possible) {
      const { finals } = explore({ ...board, target: null }, state);
      line = T.make[board.target ? 'possible-flag' : 'possible'];
      if (!board.target) line = `${line} ${fill(T.make.finals, { n: finals.length })}`;
      const { cells } = layout(board);
      const states = replay(board, state, result.path);
      states.forEach((s, at) => {
        const step = result.path[at];
        nodes.push(card({ board, state: s, arrow: step ? [cells[step.from], cells[step.to]] : null, marks: at === 0 && !board.target ? finals : [] }, step ? fill(T.make['picture-step'], { no: at + 1 }) : T.make['picture-end']));
      });
    } else if (result.block) {
      const face = board.target ? T.patterns[patternAt(board.target[0], board.target[1])] : '';
      line = fill(T.make[result.block === 'target' ? 'pattern-flag' : 'pattern'], { n, k, f, face });
      nodes.push(boardCard({ board, patterns: true }, T.make['picture-pattern'], { mid: true }));
    } else {
      const all = explore({ ...board, target: null }, state);
      if (board.target) {
        const goal = targetHole(board);
        line = fill(T.make['searched-flag'], { n: all.states, k: all.finals.filter((at) => at !== goal).length });
      } else line = fill(T.make.searched, { n: all.states, k: all.fewest });
      nodes.push(boardCard({ board, marks: board.target ? all.finals : [] }, board.target ? T.make['picture-finals'] : null, { mid: true }));
    }
    made = { line, nodes };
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
      solution: { possible: result.possible, block: result.block },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 규격에 맞지 않으면 null */
  function madeBoard() {
    if (!draft) return null;
    return boardOfDraft(draft);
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
  $('pegjump-impossible').addEventListener('click', sayImpossible);
  $('pegjump-tool').addEventListener('click', togglePatterns);
  for (const name of ['hole', 'empty', 'flag']) $(`pegjump-make-${name}`).addEventListener('click', () => pickBrush(name));
  $('pegjump-make-clear').addEventListener('click', () => changeDraft(blankDraft()));
  $('pegjump-make-solve').addEventListener('click', solveDraft);
  $('pegjump-make-play').addEventListener('click', playDraft);

  /** 오른쪽 칸의 보기 그림과 글, 무늬의 이름, 직접 만들기의 글. 글은 대본에서 받는다 */
  function drawLegend() {
    drawBoard($('pegjump-example'), { board: EXAMPLE, arrow: [[0, 0], [0, 2]], small: true });
    $('pegjump-example-note').textContent = T.example;
    $('pegjump-flag-note').textContent = T['flag-note'];
  }
  // 무늬의 이름과 직접 만들기의 단추 글(처음 화면 파일에 적지 않는다)
  T.patterns.forEach((name, at) => {
    $(`pegjump-name-${at}`).textContent = name;
  });
  $('pegjump-make-brush-title').textContent = T.make['brush-title'];
  for (const name of ['hole', 'empty', 'flag']) $(`pegjump-make-${name}`).textContent = T.make.brushes[name];
  $('pegjump-make-clear').textContent = T.make.clear;

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 구멍과 말, 깃발 구멍, 처음 빈칸을 고르는 판인지
      start: null, // 고르는 판에서 처음 말을 뺀 구멍
      jumps: [], // 처음 모습에서 지금까지 뛴 것 [처음 구멍, 넘긴 구멍, 간 구멍]
      picked: null, // 고른 말의 구멍
      jumpCount: 0, // 이 판에서 뛴 수(무르고 되돌리기 전의 것까지 모두)
      undoCount: 0,
      resetCount: 0,
      refusedCount: 0, // 뛸 수 없는 곳을 누른 수
      stuckCount: 0, // 말이 여럿인데 더 뛸 수 없게 된 수
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요")
      patternOn: false, // 지금 "세 가지 무늬"를 켜 두었는가
      patternShown: false, // 한 번이라도 켰는가
      patternCount: 0, // 켠 수
      startsTried: [], // 고르는 판에서 고른 처음 빈칸들
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && saved.board.pick !== true;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode && (saved.mode === 'start') === (saved.board.pick === true);
  };

  /** 적어 둔 뛰기가 처음 모습에서 차례로 할 수 있는 것인가 */
  function jumpsOk(saved) {
    if (!Array.isArray(saved.jumps)) return false;
    const total = holeCount(saved.board);
    if (saved.board.pick && !(saved.start === null || (Number.isInteger(saved.start) && saved.start >= 0 && saved.start < total))) return false;
    if (saved.board.pick && saved.start === null && saved.jumps.length > 0) return false;
    let state = saved.board.pick && saved.start !== null ? startState(saved.board) & ~(1 << saved.start) : startState(saved.board);
    for (const step of saved.jumps) {
      if (!Array.isArray(step) || step.length !== 3 || !step.every((at) => Number.isInteger(at) && at >= 0 && at < total)) return false;
      const result = tryJump(saved.board, state, step[0], step[2]);
      if (!result.jump || result.jump.over !== step[1]) return false;
      state = applyJump(state, result.jump);
    }
    return saved.picked === null || (Number.isInteger(saved.picked) && has(state, saved.picked));
  }

  return {
    id: FORMAT,
    T,
    padId: 'pegjump-pad',
    makeId: 'make-pegjump',
    // 규칙 글이 두 줄이라 판 위에 두면 판이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-pegjump-sample', blank: 'home-pegjump-blank', ask: 'home-pegjump-ask', play: 'home-pegjump-play', pick: 'home-pegjump-pick', make: 'home-pegjump-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (![saved.jumpCount, saved.undoCount, saved.resetCount, saved.refusedCount, saved.stuckCount, saved.impossibleCount, saved.wrongCount, saved.patternCount].every(count)) return false;
      if (!Array.isArray(saved.startsTried) || !saved.startsTried.every(count)) return false;
      if (![saved.patternOn, saved.patternShown].every((value) => typeof value === 'boolean')) return false;
      return jumpsOk(saved);
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('pegjump-board').hidden = !on;
      $('pegjump-count').hidden = !on;
      if (!on) $('pegjump-tool').hidden = true;
      if (on) {
        drawLegend();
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
    ruleLine(round) {
      const rule = T.rules[round.board.pick ? 'pick' : 'jump'];
      if (round.board.target) return `${rule} ${T.asks.target}`;
      return `${rule} ${T.asks[hasImpossible(round) ? 'maybe' : 'free']}`;
    },
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.jumps.length > 0 || round.jumpCount > 0 || round.start !== null || round.patternCount > 0 || round.refusedCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const state = choosing(round) ? startState(round.board) : stateOf(round);
      return { pegs: pegCount(state), moves: movesFrom(round.board, state).length, jumps: round.jumps.length, start: round.start, patternOn: round.patternOn, block: blockOf(round.board, state) };
    },
    /** 이 판보다 작은 판: 같은 종류의 판 모음에서 구멍(1단계는 말)이 더 적은 판. 안 되는 판에서는 같은 까닭으로 안 되는 작은 판도 */
    smaller: (round, turn) => smallerPegjump({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const state = choosing(round) ? startState(round.board) : stateOf(round);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, block: solution.block, starts: solution.starts },
        // 질문 힌트와 도구를 함께 센다.
        hintsOpened: round.hintsOpened + (round.patternShown ? 1 : 0),
        patternShown: round.patternShown,
        patternCount: round.patternCount,
        // 판을 떠날 때의 처음 빈칸과 뛴 차례
        start: round.start,
        startsTried: round.startsTried,
        jumps: round.jumps,
        pegsLeft: pegCount(state),
        jumpCount: round.jumpCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        refusedCount: round.refusedCount,
        stuckCount: round.stuckCount,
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
    /** 글자판: 구멍은 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다) */
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawBoard(root, { board, small: true });
    },
    drawBlank(root) {
      drawBoard(root, { board: BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 모습 */
    drawResume(root, saved) {
      const { board } = saved;
      let state = startState(board);
      if (board.pick && Number.isInteger(saved.start)) state &= ~(1 << saved.start);
      state = replay(board, state, (saved.jumps ?? []).map(([from, over, to]) => ({ from, over, to }))).at(-1);
      drawBoard(root, { board, state, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBoard(root, { board: BLANK, small: true });
        return;
      }
      drawBoard(root, { board: generateBoard(entry.level, entry.picture.seed).board, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
