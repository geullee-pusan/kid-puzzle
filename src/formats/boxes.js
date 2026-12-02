// 선 그어 칸 차지: 판 화면에서 이 형식이 맡는 부분(판, 먼저 그을지 고르기, 선생님이 긋는 차례, 세 변 칸 보기, 끝났을 때 하는 말,
// 다시 보기와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/boxes.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 바둑판처럼 놓인 점에서 선생님과 번갈아 이웃한 두 점 사이에 선을 하나씩 긋는다. 칸의 네 번째 변을 그은 쪽이 그 칸을 갖고 한 번 더 긋는다.
// 선을 다 그었을 때 칸이 더 많은 쪽이 이기고, 같으면 비긴다. 선은 두 점 사이를 누르면 그어진다(판이 누른 자리에서 가장 가까운 선을 고른다).
// 먼저 긋는 쪽은 판이 정하거나(작은 판, 선이 그어진 판, 잘 두는 선생님), 긋기 전에 아이가 고른다(먼저 할까 나중에 할까, 직접 만든 판).
// 선생님은 자기 차례에 잠깐 뜸을 들이고 긋는다. 두는 법은 단계가 정한다(쉬운 선생님: 보이는 칸은 다 가져가고 세 변 칸을 만들지 않는 선을 고른다,
// 잘 두는 선생님: 끝까지 따진다). 선생님의 선은 (단계, 판 번호, 먼저 긋는 쪽, 선생님이 두는 법, 지금까지 그은 선들)로 정해진다.
// 판이 끝나면 칸의 수와 누가 이겼는지를 사실로만 말한다. 몇 번 이기고 졌는지는 세어 보여 주지 않는다. 무르기는 없다(선생님과 두는 게임).
// 왼쪽 칸의 "세 변 칸 보기"는 세 변이 그어진 칸과 그으면 세 변 칸이 생기는 선을 보여 준다(어디에 그으라고 하지 않는다. 처음 켜면 힌트 하나로 센다).
import T from '../content/boxes.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, linesOfText, nextSeed, rungOf, teacherOf } from '../core/boxes-ladder.js';
import {
  SIDES,
  bestLines,
  checkBoard,
  copyBoard,
  finishedCount,
  isLevel,
  lineCount,
  lostStreak,
  otherSide,
  outcomeOf,
  replay,
  seatOutcome,
  shapeOf,
  sizeOk,
  slipsOf,
  solve,
  teacherMove,
  threeFacts,
  WHY_AFTER,
  whyOpen,
} from '../core/boxes.js';
import { smallerBoxes } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { boxesCard, drawBoxes } from '../ui/boxes-board.js';

const FORMAT = 'boxes';
const MODES = ['play', 'end', 'cross', 'order', 'best', 'made'];
/** 선생님이 긋기 전에 뜸을 들이는 시간(밀리초, 임시) */
const THINK_MS = 900;
/** 연달아 이만큼 지면 자리를 바꿔 보기를 권한다(임시) */
const SWAP_INVITE_AFTER = 2;
/** 처음 화면과 판 고르기에 그리는 빈 판 */
const BLANK = { rows: 2, cols: 2, drawn: [], first: null };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { rows: 2, cols: 2, drawn: [] };

const count = (value) => Number.isInteger(value) && value >= 0;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createBoxes(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 사실. 다음에 무엇을 누르면 지운다
  let timer = null; // 선생님이 뜸을 들이는 중이면 그 타이머
  let preset = null; // 자리를 바꿔서 다시 둘 때, 새 판에 미리 정해 줄 것 { first, rematchOf }
  let draft = null; // 직접 만들기에서 만들던 판 { rows, cols, drawn }
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다) { line, node }

  const ready = (round) => round.first !== null;
  const firstOf = (round) => round.first ?? 'kid';
  const ruleKey = (round) => (round.custom ? 'made' : round.mode);

  /** 선을 읽어 주는 이름: 자리와 그 선의 모습 */
  function labelOf(board, now) {
    const shape = shapeOf(board.rows, board.cols);
    const drawnBy = new Map(now.placed.map((item) => [item.line, item.by]));
    for (const line of board.drawn) drawnBy.set(line, 'given');
    return (line) => {
      const face = T.labels.faces[drawnBy.get(line) ?? 'open'];
      if (isLevel(shape, line)) return fill(T.labels.level, { no: ordinal(Math.floor(line / board.cols) + 1), k: (line % board.cols) + 1, face });
      const at = line - shape.H;
      return fill(T.labels.upright, { no: ordinal((at % (board.cols + 1)) + 1), k: Math.floor(at / (board.cols + 1)) + 1, face });
    };
  }

  /** 판과 그은 선들로 그릴 것(보기만 하는 그림) */
  function viewOf(board, trail, first, more = {}) {
    const now = replay(board, trail, first);
    const lines = [...board.drawn.map((line) => ({ line, by: 'given' })), ...now.placed.map((item) => ({ line: item.line, by: item.by }))];
    return { rows: board.rows, cols: board.cols, lines, owners: now.owners, fresh: now.placed.at(-1)?.line ?? null, ...more };
  }

  /** 대본의 그림 하나(why): 그은 선을 그대로 따라간 모습 */
  function figureView(item) {
    const board = { rows: item.rows, cols: item.cols, drawn: linesOfText(item.drawn), first: item.first };
    return viewOf(board, item.trail, item.first, { rings: item.rings ?? [], fresh: null });
  }

  function clearTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function forget() {
    flash = null;
    clearTimer();
  }

  // ---- 판 ----
  function statusOf(round, now) {
    if (!ready(round)) return T.status.choose;
    if (now.over) return T.status.over;
    const last = now.placed.at(-1);
    if (now.next === 'teacher') return T.status[last && last.by === 'teacher' && last.took > 0 ? 'teacher-again' : 'teacher-turn'];
    if (last && last.by === 'kid' && last.took > 0) return T.status['kid-again'];
    if (last && last.by === 'teacher') return T.status['teacher-drew'];
    return T.status['kid-turn'];
  }

  function draw() {
    const { round } = frame;
    const { board } = round;
    const first = firstOf(round);
    const trail = ready(round) ? round.trail : [];
    const now = replay(board, trail, first);
    const playing = !round.done;
    const live = ready(round) && !now.over && playing;
    const mine = live && now.next === 'kid';
    const facts = round.toolOn && playing ? threeFacts(board, now.mask) : null;

    drawBoxes($('boxes-board'), { ...viewOf(board, trail, first), facts, label: labelOf(board, now), onLine: mine ? tapLine : undefined });
    $('boxes-status').textContent = flash ?? statusOf(round, now);
    $('boxes-kid').textContent = String(now.kid);
    $('boxes-teacher').textContent = String(now.teacher);
    $('boxes-left').textContent = String(now.open.length);
    $('boxes-tool-note').hidden = !facts;

    // 오른쪽 칸: 먼저 그을지 → 차례
    $('boxes-order').hidden = !(playing && round.first === null);
    $('boxes-first-line').hidden = round.first === null;
    if (round.first !== null) $('boxes-first-line').textContent = T.firsts[round.first];
    $('boxes-turn-box').hidden = !live;
    if (live) $('boxes-turn').textContent = T.turn[mine ? 'kid' : 'teacher'];

    // 도구: 처음 켜면 힌트 하나로 센다. 끝난 판에서는 누를 수 없다
    $('boxes-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('boxes-tool').setAttribute('aria-pressed', String(Boolean(round.toolOn && playing)));
    $('boxes-tool').disabled = !playing;

    // 끝난 뒤 고르기에 게임만의 것 둘을 더한다. 진 판 뒤에는 "자리를 바꿔서 다시 두기"를 맨 위에 둔다.
    // 작은 판을 끝낸 뒤에는 틀의 두 단추(원래 판으로 돌아가기, 작은 판 하나 더)만 나온다.
    const done = round.done && !round.side;
    const lost = done && round.winner === 'teacher';
    $('boxes-swap').hidden = !(done && ready(round));
    $('boxes-replay').hidden = !(done && round.trail.length > 0);
    $('boxes-swap').classList.toggle('primary', lost);
    if (done) {
      $(lost ? 'after-same' : 'after-make').before($('boxes-swap'), $('boxes-replay'));
      // 어느 자리가 이기는 자리인지는 자리를 바꿔 해 보며 알아낸다. 게임이 끝난 뒤에는 풀이 단추를 두지 않는다.
      $('after-solution').hidden = true;
    }
    frame.showWhy();
    wait();
  }

  /** 선생님 차례면 잠깐 뜸을 들인 뒤에 긋게 한다. 그사이 판이 바뀌었으면 긋지 않는다. */
  function wait() {
    clearTimer();
    const { round } = frame;
    if (!round || round.done || !ready(round)) return;
    const first = firstOf(round);
    const now = replay(round.board, round.trail, first);
    if (now.over || now.next !== 'teacher') return;
    const turns = round.trail.length;
    timer = setTimeout(() => {
      timer = null;
      if (frame.round !== round || round.trail.length !== turns || round.done) return;
      // 직접 만든 판과 작은 판에는 판 번호가 없다.
      const numbered = !round.custom && !round.side;
      const line = teacherMove(round.board, round.trail, { level: numbered ? round.level : null, seed: numbered ? round.seed : null, first, teacher: teacherOf(round.level, round.custom) });
      if (line !== null) play('teacher', line);
    }, THINK_MS);
  }

  /** 선 하나를 긋는다. 차례가 아닌 쪽의 선과 그을 수 없는 선은 긋지 않는다. */
  function play(who, line) {
    const { round } = frame;
    if (!ready(round) || round.done) return;
    const first = firstOf(round);
    const before = replay(round.board, round.trail, first);
    if (before.over || before.next !== who) return;
    const after = replay(round.board, [...round.trail, line], first);
    if (!after.ok) return;
    round.trail = [...round.trail, line];
    flash = null;
    const took = after.placed.at(-1).took;
    frame.note('move', { by: who, turn: round.trail.length, line, took });
    if (after.over) {
      // 선을 다 그었다. 이긴 판도 진 판도 비긴 판도 "끝까지 둔 판"으로 끝낸다.
      round.winner = after.winner;
      round.got = { kid: after.kid, teacher: after.teacher };
      frame.note('over', { winner: round.winner, kid: after.kid, teacher: after.teacher });
      frame.finish('solved');
      return;
    }
    // 선생님이 그은 것은 판 아래에만 적는다(말로 하면 판마다 여러 번 되풀이된다).
    draw();
    frame.persist();
  }

  /** 아이가 선을 눌렀다: 아직 긋지 않은 선이면 긋고, 벌써 그어진 선이면 그 사실을 판 아래에 적는다(긋지 않는다). */
  function tapLine(line) {
    const { round } = frame;
    if (round.done || !ready(round)) return;
    const now = replay(round.board, round.trail, firstOf(round));
    if (now.over || now.next !== 'kid') return;
    if (now.open.includes(line)) {
      play('kid', line);
      return;
    }
    round.refuseCount += 1;
    frame.note('refuse', { line });
    flash = T.status.drawn;
    draw();
    frame.persist();
  }

  /** "먼저 그을래요" / "나중에 그을래요". 이 고르기가 이 판의 답이다. */
  function chooseOrder(order) {
    const { round, solution } = frame;
    if (!round || round.done || round.first !== null) return;
    round.first = order === 'first' ? 'kid' : 'teacher';
    // correct: 잘 두면 지지 않는 자리를 골랐는가. 화면에서는 알리지 않는다(해 보면 알게 된다).
    const seat = seatOutcome(solution, round.first);
    const correct = seat === null ? null : seat !== 'lose';
    round.answers.push({ t: frame.stamp(), answer: order, correct });
    frame.note('pick-order', { order, correct });
    draw();
    frame.persist();
    frame.say(T.play[`order-${order}`]);
  }

  /** 세 변 칸 보기: 켜고 끈다. 처음 켜면 힌트 하나로 센다 */
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('three-tool', { on: round.toolOn });
    draw();
    frame.persist();
  }

  // ---- 끝난 뒤: 자리를 바꿔서 다시 두기, 방금 판 다시 보기 ----
  function rematch() {
    const { round } = frame;
    if (!round || !round.done || !ready(round)) return;
    // 같은 판에서 먼저 긋는 쪽을 바꾼다.
    const next = { first: otherSide(round.first), rematchOf: round.id };
    const board = { ...copyBoard(round.board), first: round.board.first === null ? null : otherSide(round.first) };
    const start = { level: round.level, seed: round.seed, small: round.small, custom: round.custom, board };
    frame.chooseAfter('swap', () => {
      preset = next;
      frame.startRound(FORMAT, start);
      frame.say(T.play.rematch);
    });
  }

  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 방금 그은 선들을 하나씩 넘겨 본다. 누가 그었는지, 칸을 가졌는지를 그림과 말로 보인다. */
  function replayPages(round) {
    const first = firstOf(round);
    const total = round.trail.length;
    return Array.from({ length: total + 1 }, (_, turns) => {
      const trail = round.trail.slice(0, turns);
      const last = turns === 0 ? null : replay(round.board, trail, first).placed.at(-1);
      const parts = [last === null ? T.replay.start : fill(T.replay[last.by], { no: ordinal(turns) })];
      if (last && last.took > 0) parts.push(fill(T.replay.took, { n: last.took }));
      if (turns === total && round.winner !== null) parts.push(T.replay.last);
      const note = last === null ? T.replay['note-start'] : T.replay[`note-${last.by}`];
      return {
        say: parts.join(' '),
        get nodes() {
          return [rowOf([boxesCard(viewOf(round.board, trail, first), note, { big: true })])];
        },
      };
    });
  }

  function openReplay() {
    const { round } = frame;
    if (!round || !round.done || round.trail.length === 0) return;
    round.replayCount += 1;
    frame.note('replay');
    frame.keep();
    frame.openSheet({ title: T.replay.title, pages: replayPages(round) });
  }

  /** 빈 판의 사실: 둘 다 잘 그으면 먼저 긋는 쪽과 나중에 긋는 쪽이 몇 칸씩 가져가는가 */
  function emptyLine(solution) {
    const value = solution.kid;
    return fill(T.right.empty, { f: (solution.boxes + value) / 2, total: (solution.boxes - value) / 2 });
  }

  /** 끝났을 때 하는 말: 칸의 수와 누가 이겼는지를 사실로 말한다. 덧붙이는 말은 하나만 한다. */
  function rightLine(round, solution) {
    const got = round.got ?? { kid: 0, teacher: 0 };
    const parts = [fill(T.right[round.winner], { k: got.kid, n: got.teacher })];
    // 작은 판을 끝냈을 때는 덧붙이지 않는다(끝난 뒤에 고를 것이 다르다).
    if (round.side) return parts;
    const records = frame.records();
    const seat = seatOutcome(solution, firstOf(round));
    const could = seat !== null && ((seat === 'win' && round.winner !== 'kid') || (seat === 'draw' && round.winner === 'teacher'));
    // 이 판으로 "왜 그럴까?"가 열렸으면 알려 준다.
    if (finishedCount(records) === WHY_AFTER) parts.push(T.right['why-invite']);
    // 빈 판이면 둘 다 잘 그을 때 누가 몇 칸을 가져가는지 사실로 말한다(끝까지 해 본 뒤에만).
    else if (round.board.drawn.length === 0) parts.push(emptyLine(solution));
    // 아이의 자리가 끝까지 잘 그으면 이기는(또는 지지 않는) 자리였으면 그 사실을 말한다.
    else if (could) parts.push(T.right[`could-${seat}`]);
    // 연달아 졌으면 자리를 바꿔 볼 수 있다고 알려 준다. 몇 번 졌는지는 말하지 않는다.
    else if (round.winner === 'teacher' && lostStreak(records) >= SWAP_INVITE_AFTER) parts.push(T.right['swap-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----

  /**
   * "왜 그럴까?": 다 가져갔더니 진 판 → 끝 무렵에는 무엇을 내줄지(한 칸과 세 칸) → 두 칸 남기고 내주기 → 마지막 줄에서는 다 가져간다 → 이름.
   * 게임을 두 판 끝까지 둔 뒤에 열린다(임시).
   */
  function whyPages() {
    if (!whyOpen(frame.records())) return null;
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다(단추를 보일지 따질 때마다 그리지 않는다).
      get nodes() {
        return [rowOf(slide.figures.map((item) => boxesCard(figureView(item), item.note, { big: slide.figures.length === 1, mid: slide.figures.length === 2 })))];
      },
    }));
  }

  /** 먼저 긋는 쪽(first)이 정해졌을 때 둘 다 잘 그으면 어떻게 끝나는지의 말 */
  function endLine(first, value) {
    const outcome = outcomeOf(value);
    const parts = [T.solution[`${first}-${outcome}`]];
    if (outcome !== 'draw') parts.push(fill(T.solution.margin, { k: Math.abs(value) }));
    return parts.join(' ');
  }

  /** 풀이: 먼저 긋는 쪽마다 둘 다 잘 그으면 어떻게 끝나는지와 가장 좋은 첫 선 */
  function solutionPages(round, solution) {
    const { board } = round;
    const firsts = round.first ? [round.first, otherSide(round.first)] : SIDES;
    return firsts.map((first) => ({
      say: endLine(first, solution[first]),
      get nodes() {
        return [rowOf([boxesCard(viewOf(board, [], first, { rings: bestLines(board, [], first) }), T.solution[`note-${first}`], { big: true })])];
      },
    }));
  }

  // ---- 직접 만들기: 판의 크기를 정하고, 두 점 사이를 눌러 처음 선을 긋거나 지운다 ----
  function draftOk(saved) {
    if (!saved || !sizeOk(saved.rows, saved.cols) || !Array.isArray(saved.drawn)) return false;
    const L = lineCount(saved.rows, saved.cols);
    return saved.drawn.every((line, at) => Number.isInteger(line) && line >= 0 && line < L && (at === 0 || saved.drawn[at - 1] < line));
  }

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? { rows: saved.rows, cols: saved.cols, drawn: [...saved.drawn] } : structuredClone(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  const draftBoard = () => ({ rows: draft.rows, cols: draft.cols, drawn: [...draft.drawn], first: null });

  function drawMake() {
    const board = draftBoard();
    $('boxes-make-cols').textContent = String(draft.cols);
    $('boxes-make-rows').textContent = String(draft.rows);
    $('boxes-make-cols-fewer').disabled = !sizeOk(draft.rows, draft.cols - 1);
    $('boxes-make-cols-more').disabled = !sizeOk(draft.rows, draft.cols + 1);
    $('boxes-make-rows-fewer').disabled = !sizeOk(draft.rows - 1, draft.cols);
    $('boxes-make-rows-more').disabled = !sizeOk(draft.rows + 1, draft.cols);
    $('boxes-make-clear').disabled = draft.drawn.length === 0;
    const now = replay(board, [], 'kid');
    drawBoxes($('boxes-make-board'), { ...viewOf(board, [], 'kid'), fresh: null, label: labelOf(board, now), onLine: toggleLine });
    $('boxes-make-result').textContent = made ? made.line : '';
    $('boxes-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('boxes-make-play').disabled = madeBoard() === null;
  }

  /** 만들던 판을 바꾼다. 선생님이 따진 것은 지운다(따진 뒤에 고쳤으면 앞의 판에 한 말을 덮는다) */
  function changeDraft(next) {
    const said = made !== null;
    draft = next;
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 두 점 사이를 눌렀다: 처음 선을 긋거나 지운다 */
  function toggleLine(line) {
    const drawn = draft.drawn.includes(line) ? draft.drawn.filter((item) => item !== line) : [...draft.drawn, line].sort((a, b) => a - b);
    changeDraft({ ...draft, drawn });
  }

  /** 판의 크기를 바꾼다. 판 밖으로 나가는 선은 지우고, 남는 선은 같은 두 점 사이에 그대로 둔다 */
  function resize(rows, cols) {
    if (!sizeOk(rows, cols)) return;
    const from = shapeOf(draft.rows, draft.cols);
    const to = shapeOf(rows, cols);
    const name = (ends) => ends.map((point) => point.join(',')).join('-');
    const index = new Map(to.ends.map((ends, line) => [name(ends), line]));
    const drawn = draft.drawn
      .map((line) => index.get(name(from.ends[line])))
      .filter((line) => line !== undefined)
      .sort((a, b) => a - b);
    changeDraft({ rows, cols, drawn });
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판). 그을 선이 남지 않았으면 null */
  function madeBoard() {
    if (!draft) return null;
    const board = draftBoard();
    return checkBoard(board) === null ? board : null;
  }

  /** 아이가 만든 판을 풀이 프로그램으로 따져서, 먼저 긋는 쪽과 나중에 긋는 쪽이 몇 칸씩 가져가는지와 가장 좋은 첫 선 하나를 알려 준다. */
  function solveDraft() {
    const board = madeBoard();
    if (!board) {
      made = { line: T.make.full, node: null };
      drawMake();
      frame.talkers.make.say(T.make.full);
      return;
    }
    const result = solve(board);
    const value = result.kid;
    const outcome = value > 0 ? 'first-win' : value < 0 ? 'second-win' : 'draw';
    const best = bestLines(board, [], 'kid');
    const parts = [T.make[outcome], fill(T.make.split, { k: (result.boxes + value) / 2, n: (result.boxes - value) / 2 }), fill(T.make.best, { n: best.length })];
    const node = boxesCard(viewOf(board, [], 'kid', { rings: best.slice(0, 1) }), T.make.picture);
    made = { line: parts.join(' '), node };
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
      solution: { possible: true, kid: result.kid, teacher: result.teacher, boxes: result.boxes, best },
    });
    log.flush();
    frame.talkers.make.say(made.line);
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
  $('boxes-first').addEventListener('click', () => chooseOrder('first'));
  $('boxes-second').addEventListener('click', () => chooseOrder('second'));
  $('boxes-tool').addEventListener('click', toggleTool);
  $('boxes-swap').addEventListener('click', rematch);
  $('boxes-replay').addEventListener('click', openReplay);
  $('boxes-make-cols-fewer').addEventListener('click', () => resize(draft.rows, draft.cols - 1));
  $('boxes-make-cols-more').addEventListener('click', () => resize(draft.rows, draft.cols + 1));
  $('boxes-make-rows-fewer').addEventListener('click', () => resize(draft.rows - 1, draft.cols));
  $('boxes-make-rows-more').addEventListener('click', () => resize(draft.rows + 1, draft.cols));
  $('boxes-make-clear').addEventListener('click', () => changeDraft({ ...draft, drawn: [] }));
  $('boxes-make-solve').addEventListener('click', solveDraft);
  $('boxes-make-play').addEventListener('click', playDraft);

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  function levelOk(saved) {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  }

  function validSaved(saved) {
    if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
    if (!(saved.first === null || SIDES.includes(saved.first))) return false;
    if (!Array.isArray(saved.trail)) return false;
    // 차례를 정하기 전에는 그은 선이 없다. 끝난 게임은 하던 판이 아니다.
    if (saved.first === null) {
      if (saved.trail.length > 0) return false;
    } else {
      const now = replay(saved.board, saved.trail, saved.first);
      if (!now.ok || now.over) return false;
    }
    if (![saved.chose, saved.assigned, saved.rematch, saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean')) return false;
    if (![saved.replayCount, saved.refuseCount, saved.toolCount].every(count)) return false;
    return saved.winner === null;
  }

  /** 하던 판과 공책의 작은 그림: 지금까지 그은 선 */
  function resumeView(saved) {
    const chosen = saved.first !== null;
    return { ...viewOf(saved.board, chosen ? saved.trail : [], saved.first ?? 'kid'), fresh: null };
  }

  return {
    id: FORMAT,
    T,
    padId: 'boxes-pad',
    makeId: 'make-boxes',
    homeIds: { sample: 'home-boxes-sample', blank: 'home-boxes-blank', ask: 'home-boxes-ask', play: 'home-boxes-play', pick: 'home-boxes-pick', make: 'home-boxes-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },
    // 판을 크게 그리도록 규칙 글은 왼쪽 칸 맨 위에 둔다.
    ruleAside: true,

    /** 새 판에서 이 형식이 맡는 값 */
    begin({ level, custom, board }) {
      const start = preset;
      preset = null;
      const first = start !== null ? start.first : board.first;
      return {
        mode: custom ? 'made' : rungOf(level).mode,
        board: copyBoard(board), // 판: 칸의 세로 줄 수와 가로 칸 수, 처음 선, 판이 정한 먼저 긋는 쪽
        first, // 먼저 긋는 쪽('kid' | 'teacher'). 아직 고르지 않았으면 null
        chose: start === null && first === null, // 아이가 먼저 그을지 고르는 판인가
        assigned: start === null && first !== null, // 판이 아이의 차례를 정해 준 판인가
        trail: [], // 그은 선들(차례대로)
        winner: null, // 'kid' | 'teacher' | 'draw'. 끝나지 않았으면 null
        got: null, // 끝났을 때 차지한 칸의 수 { kid, teacher }
        toolOn: false, // 지금 "세 변 칸 보기"를 켜 두었는가
        toolShown: false, // 한 번이라도 켰는가
        toolCount: 0, // 켠 수
        rematch: start !== null, // 자리를 바꿔서 다시 두는 판인가
        rematchOf: start?.rematchOf ?? null, // 그렇다면 바로 앞 판의 번호
        replayCount: 0, // "방금 판 다시 보기"를 연 수
        refuseCount: 0, // 벌써 그어진 선을 누른 수
      };
    },
    solve: (round) => solve(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      try {
        return validSaved(saved);
      } catch {
        return false;
      }
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 도구, 끝난 뒤의 단추 둘)을 보이거나 감춘다. 무르기와 처음으로는 없다(선생님과 두는 게임). */
    showParts(on) {
      $('boxes-board').hidden = !on;
      $('boxes-count').hidden = !on;
      $('boxes-tool').hidden = !on;
      if (on) {
        $('undo').hidden = true;
        $('reset').hidden = true;
      } else {
        $('boxes-swap').hidden = true;
        $('boxes-replay').hidden = true;
        clearTimer();
      }
    },
    enter: forget,
    draw,
    ended: forget,
    ruleLine: (round) => T.rules[ruleKey(round)],
    hints: (round) => T.hints[ruleKey(round)],
    touched: (round) => round.trail.length > 0 || round.answers.length > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const now = replay(round.board, ready(round) ? round.trail : [], firstOf(round));
      return { mode: round.mode, first: round.first, turns: round.trail.length, kid: now.kid, teacher: now.teacher, left: now.open.length, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 같은 단계에서 긋지 않은 선이 더 적은 판(직접 만든 판은 더 작은 빈 판) */
    smaller: (round, turn) => smallerBoxes({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const chosen = ready(round);
      const first = firstOf(round);
      const now = replay(round.board, chosen ? round.trail : [], first);
      const moves = now.placed.map((item) => ({ by: item.by, line: item.line, took: item.took }));
      const seat = chosen ? seatOutcome(solution, first) : null;
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        // 아이가 먼저 그을 때와 선생님이 먼저 그을 때 둘 다 잘 그으면 끝에 (내 칸 − 선생님 칸)이 얼마인가, 차지할 수 있는 칸의 수
        solution: { possible: true, kid: solution.kid, teacher: solution.teacher, boxes: solution.boxes },
        first: round.first,
        chose: round.chose,
        assigned: round.assigned,
        teacher: teacherOf(round.level, round.custom),
        // 아이의 자리가 잘 그으면 어떻게 끝나는 자리였는가('win' | 'draw' | 'lose', 고르기 전이면 null), 지지 않는 자리였는가
        seat,
        choseWinner: seat === null ? null : seat !== 'lose',
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 그은 선의 차례(누가, 어느 선을, 칸을 몇 개 닫았는지)
        moves,
        moveCount: moves.filter((move) => move.by === 'kid').length,
        turnCount: moves.length,
        winner: round.winner,
        got: round.got ?? { kid: now.kid, teacher: now.teacher },
        // 아이가 잘 그으면 갈 수 있던 끝보다 나쁜 자리로 보낸 선(몇 번째 선인지)
        slips: chosen ? slipsOf(round.board, round.trail, first) : [],
        rematch: round.rematch,
        rematchOf: round.rematchOf,
        replayCount: round.replayCount,
        refuseCount: round.refuseCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo() {},
    reset() {},
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawBoxes(root, { ...viewOf(board, [], board.first ?? 'kid'), fresh: null, small: true });
    },
    drawBlank(root) {
      drawBoxes(root, { ...viewOf(BLANK, [], 'kid'), small: true });
    },
    drawResume(root, saved) {
      drawBoxes(root, { ...resumeView(saved), small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      const board = entry.picture.blank ? BLANK : generateBoard(entry.level, entry.picture.seed).board;
      drawBoxes(root, { ...viewOf(board, [], 'kid'), fresh: null, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다). 쓸 수 없는 판이면 null */
    madeBoard,
  };
}
