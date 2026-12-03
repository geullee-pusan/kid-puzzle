// 구석으로 가는 말: 판 화면에서 이 형식이 맡는 부분(판, 먼저 옮길지 고르기, 선생님이 옮기는 차례, 칸 칠하기와 다 칠한 뒤 견주기,
// 한 번에 가는 칸 보기, 끝났을 때 하는 말, 다시 보기와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/corner.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 네모 판의 한 칸에 말이 하나 있다. 말은 오른쪽이나 위로만 간다(판마다 한 칸씩, 몇 칸이든 곧게, 오른쪽 위 비스듬히도).
// 할 일(task)은 둘이다.
//   play   선생님과 번갈아 말을 옮긴다. 말을 오른쪽 위 구석에 놓는 사람이 이긴다. 갈 칸을 누르면 옮겨진다.
//          먼저 옮기는 쪽은 판이 정하거나(1단계 한 칸씩) 옮기기 전에 아이가 고른다. 선생님은 잠깐 뜸을 들이고 옮긴다.
//          선생님은 이길 수 있는 자리에서는 이기는 칸에, 아니면 갈 수 있는 칸 아무 데나 놓는다(누가 이길까와 같다).
//          판이 끝나면 누가 구석에 놓았는지와 몇 번 옮겼는지를 사실로만 말한다. 몇 번 이기고 졌는지는 세어 보여 주지 않는다. 무르기는 없다.
//   paint  칸마다 "여기에 말을 놓은 사람이 둘 다 잘 두면 이기는 칸"과 "지는 칸"을 칠한다. 구석은 처음부터 이기는 칸이다.
//          고른 붓으로 칸을 누르면 칠해지고, 같은 붓으로 다시 누르면 지워진다. 다 칠하고 "다 칠했어요"를 누르면 풀이 프로그램과 견준다.
//          다르게 칠한 칸이 있으면 그 가운데 구석에 가장 가까운 칸 하나에 테두리를 치고, 그 칸에서 한 번에 가는 칸들의 사실만 말한다.
// 왼쪽 칸의 "한 번에 가는 칸 보기"는 칸에서 한 번에 갈 수 있는 칸에 점을 찍는다(두는 판은 말이 있는 칸, 칠하는 판은 켠 뒤에 누른 칸.
// 켜 두면 칠하는 판에서 칸을 눌러도 칠하지 않는다). 어느 칸이 이기는 칸인지는 말하지 않는다. 처음 켜면 힌트 하나로 센다.
import T from '../content/corner.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, checkTask, generateBoard, madeAnswer, nextSeed, rungOf } from '../core/corner-ladder.js';
import {
  MOVES,
  SIDES,
  checkBoard,
  colorsOf,
  copyBoard,
  cornerOf,
  cutCells,
  marksOk,
  movesFrom,
  otherSide,
  paintCells,
  paintCheck,
  paintedCount,
  lostStreak,
  replay,
  seatOutcome,
  sizeOk,
  slipsOf,
  solve,
  teacherMove,
  whyOpen,
} from '../core/corner.js';
import { smallerCorner } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { cornerCard, drawCorner } from '../ui/corner-board.js';

const FORMAT = 'corner';
const MODES = ['walk', 'paint', 'rook', 'blocked', 'queen', 'made'];
const TASKS = ['play', 'paint'];
/** 선생님이 옮기기 전에 뜸을 들이는 시간(밀리초, 임시) */
const THINK_MS = 900;
/** 연달아 이만큼 지면 자리를 바꿔 보기를 권한다(임시) */
const SWAP_INVITE_AFTER = 2;
/** 무르기로 돌아갈 수 있는 칠한 모습의 수 */
const MAX_HISTORY = 60;
/** 처음 화면과 판 고르기에 그리는 빈 판 */
const BLANK = { rows: 4, cols: 4, move: 'rook', blocked: [], start: 12, first: null, task: 'play' };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { rows: 4, cols: 4, move: 'rook', blocked: [], start: 12 };

const count = (value) => Number.isInteger(value) && value >= 0;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createCorner(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 사실. 다음에 무엇을 누르면 지운다
  let timer = null; // 선생님이 뜸을 들이는 중이면 그 타이머
  let preset = null; // 자리를 바꾸거나 할 일을 바꿔서 다시 할 때, 새 판에 미리 정해 줄 것 { first, rematchOf, switchOf }
  let draft = null; // 직접 만들기에서 만들던 판 { rows, cols, move, blocked, start }
  let tap = 'block'; // 직접 만들기에서 칸을 누르면 할 일('block' 막기 | 'piece' 말 놓기)
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다) { line, node }

  const isPaint = (round) => round.task === 'paint';
  const ready = (round) => isPaint(round) || round.first !== null;
  const firstOf = (round) => round.first ?? 'kid';
  const hintKey = (round) => `${round.task}-${round.board.move}`;

  /** 규칙 글: 가는 법(빗금 칸이 있으면 그 말까지), 할 일, 고르는 판이면 고르기 */
  function ruleOf(round) {
    const { board } = round;
    const move = T.rules[board.blocked.length > 0 ? 'blocked' : 'move'][board.move];
    if (isPaint(round)) return `${move} ${T.rules.paint}`;
    return round.chose ? `${move} ${T.rules.play} ${T.rules.choose}` : `${move} ${T.rules.play}`;
  }

  /** 칸을 읽어 주는 이름: 자리와 그 칸의 모습 */
  function labelOf(board, { at = null, marks = {}, dots = [], cut = [] } = {}) {
    const blocked = new Set(board.blocked);
    const corner = cornerOf(board);
    return (cell) => {
      const faces = [];
      if (blocked.has(cell)) faces.push(T.labels.faces.blocked);
      else if (cell === corner) faces.push(T.labels.faces.corner);
      if (cell === at) faces.push(T.labels.faces.piece);
      if (marks[cell] && cell !== corner) faces.push(T.labels.faces[marks[cell]]);
      if (dots.includes(cell)) faces.push(T.labels.faces.dot);
      if (cut.includes(cell)) faces.push(T.labels.faces.cut);
      if (faces.length === 0) faces.push(T.labels.faces.open);
      return fill(T.labels.cell, { no: ordinal(Math.floor(cell / board.cols) + 1), k: (cell % board.cols) + 1, face: faces.join(', ') });
    };
  }

  /** 판과 옮긴 길로 그릴 것(보기만 하는 그림) */
  function playView(board, trail, first, more = {}) {
    const now = replay(board, trail, first);
    return { rows: board.rows, cols: board.cols, blocked: board.blocked, start: board.start, at: now.at, trail: now.placed, ...more };
  }

  /** 칠한 그림: 구석은 늘 이기는 칸으로 칠해 보인다 */
  function paintView(board, marks, more = {}) {
    return { rows: board.rows, cols: board.cols, blocked: board.blocked, start: board.start, at: board.start, marks: { ...marks, [cornerOf(board)]: 'win' }, ...more };
  }

  /** 풀이 프로그램이 칠한 모습(칠할 칸 모두) */
  function solvedMarks(board, colors = colorsOf(board)) {
    const marks = {};
    colors.forEach((color, cell) => {
      if (color) marks[cell] = color;
    });
    return marks;
  }

  /** 대본의 그림 하나(why) */
  function figureView(item) {
    const cols = item.cols;
    const cellOf = (text) => {
      const [r, c] = text.split(',').map(Number);
      return r * cols + c;
    };
    const list = (text) => (text ? text.split(' ').map(cellOf) : []);
    const board = { rows: item.rows, cols, move: item.move, blocked: list(item.blocked).sort((a, b) => a - b), start: cellOf(item.start), first: item.first };
    const colors = colorsOf(board);
    const shown = item.shown === 'all' ? colors.flatMap((color, cell) => (color ? [cell] : [])) : list(item.shown);
    const marks = Object.fromEntries(shown.map((cell) => [cell, colors[cell]]));
    const trail = list(item.trail);
    const now = replay(board, trail, item.first);
    return { rows: board.rows, cols, blocked: board.blocked, start: board.start, at: now.at, trail: now.placed, marks, rings: list(item.rings) };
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
  function playStatus(round, now) {
    if (!ready(round)) return T.status.choose;
    if (now.over) return T.status.over;
    if (now.next === 'teacher') return T.status['teacher-turn'];
    if (now.placed.at(-1)?.by === 'teacher') return T.status['teacher-moved'];
    return T.status['kid-turn'];
  }

  function paintStatus(round) {
    if (round.done) return T.status.painted;
    if (round.toolOn && !round.done) return T.status.look;
    if (round.pointed !== null) return T.status.checked;
    return leftToPaint(round) === 0 ? T.status.full : T.status.paint;
  }

  const leftToPaint = (round) => paintCells(round.board).filter((cell) => !round.marks[cell]).length;

  function drawPlay(round) {
    const { board } = round;
    const first = firstOf(round);
    const trail = ready(round) ? round.trail : [];
    const now = replay(board, trail, first);
    const playing = !round.done;
    const live = ready(round) && !now.over && playing;
    const mine = live && now.next === 'kid';
    const dots = round.toolOn && playing ? movesFrom(board, now.at) : [];
    drawCorner($('corner-board'), { ...playView(board, trail, first), dots, label: labelOf(board, { at: now.at, dots }), onCell: mine ? tapPlay : undefined });
    $('corner-status').textContent = flash ?? playStatus(round, now);
    $('corner-moves').textContent = String(now.placed.length);
    $('corner-moves-line').hidden = false;
    $('corner-left-line').hidden = true;

    $('corner-play-box').hidden = false;
    $('corner-paint-box').hidden = true;
    $('corner-order').hidden = !(playing && round.first === null);
    $('corner-first-line').hidden = round.first === null;
    if (round.first !== null) $('corner-first-line').textContent = T.firsts[round.first];
    $('corner-turn-box').hidden = !live;
    if (live) $('corner-turn').textContent = T.turn[mine ? 'kid' : 'teacher'];
  }

  function drawPaint(round) {
    const { board } = round;
    const playing = !round.done;
    // 끝난 판은 풀이 프로그램이 칠한 모습과 같다(다 맞게 칠해야 끝난다). 풀이를 보고 나간 판은 아이가 칠한 그대로 둔다.
    const marks = round.marks;
    const look = round.toolOn && playing ? round.look : null;
    const dots = look !== null ? movesFrom(board, look) : [];
    const rings = round.pointed !== null ? [round.pointed] : look !== null ? [look] : [];
    const view = paintView(board, marks, { dots, rings });
    drawCorner($('corner-board'), { ...view, label: labelOf(board, { at: board.start, marks: view.marks, dots }), onCell: playing ? tapPaint : undefined });
    const left = leftToPaint(round);
    $('corner-status').textContent = flash ?? paintStatus(round);
    $('corner-left').textContent = String(left);
    $('corner-moves-line').hidden = true;
    $('corner-left-line').hidden = false;

    $('corner-play-box').hidden = true;
    $('corner-paint-box').hidden = false;
    for (const brush of ['win', 'lose']) {
      $(`corner-brush-${brush}`).setAttribute('aria-pressed', String(round.brush === brush));
      $(`corner-brush-${brush}`).disabled = !playing;
    }
    $('corner-check').disabled = !playing || left > 0;
    $('undo').disabled = !playing || round.history.length === 0;
    $('reset').disabled = !playing || Object.keys(round.marks).length === 0;
  }

  function draw() {
    const { round } = frame;
    const paint = isPaint(round);
    $('undo').hidden = !paint;
    $('reset').hidden = !paint;
    if (paint) drawPaint(round);
    else drawPlay(round);
    const playing = !round.done;
    $('corner-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('corner-tool').setAttribute('aria-pressed', String(Boolean(round.toolOn && playing)));
    $('corner-tool').disabled = !playing || (!paint && !ready(round));
    $('corner-tool-note').hidden = !(round.toolOn && playing);

    // 끝난 뒤 고르기에 형식만의 것을 더한다: 같은 판을 다른 할 일로(칠하기 ↔ 두기), 진 판 뒤에는 "자리를 바꿔서 다시 두기"를 맨 위에.
    // 작은 판을 끝낸 뒤에는 틀의 두 단추(원래 판으로 돌아가기, 작은 판 하나 더)만 나온다.
    const done = round.done && !round.side;
    const lost = done && !paint && round.winner === 'teacher';
    $('corner-swap').hidden = !(done && !paint && ready(round));
    $('corner-replay').hidden = !(done && !paint && round.trail.length > 0);
    $('corner-to-paint').hidden = !(done && !paint);
    $('corner-to-play').hidden = !(done && paint);
    $('corner-swap').classList.toggle('primary', lost);
    if (done) {
      $(lost ? 'after-same' : 'after-make').before($('corner-swap'), $('corner-to-paint'), $('corner-to-play'), $('corner-replay'));
      // 두는 판: 어느 자리가 이기는 자리인지는 자리를 바꿔 해 보며 알아낸다. 칠하는 판: 다 칠한 모습이 풀이와 같다. 풀이 단추를 두지 않는다.
      $('after-solution').hidden = true;
    }
    frame.showWhy();
    wait();
  }

  /** 선생님 차례면 잠깐 뜸을 들인 뒤에 옮긴다. 그사이 판이 바뀌었으면 옮기지 않는다. */
  function wait() {
    clearTimer();
    const { round } = frame;
    if (!round || round.done || isPaint(round) || !ready(round)) return;
    const first = firstOf(round);
    const now = replay(round.board, round.trail, first);
    if (now.over || now.next !== 'teacher') return;
    const turns = round.trail.length;
    timer = setTimeout(() => {
      timer = null;
      if (frame.round !== round || round.trail.length !== turns || round.done) return;
      // 직접 만든 판과 작은 판에는 판 번호가 없다.
      const numbered = !round.custom && !round.side;
      const cell = teacherMove(round.board, round.trail, { level: numbered ? round.level : null, seed: numbered ? round.seed : null, first });
      if (cell !== null) play('teacher', cell);
    }, THINK_MS);
  }

  /** 말을 한 번 옮긴다. 차례가 아닌 쪽의 수와 갈 수 없는 칸은 받지 않는다. */
  function play(who, cell) {
    const { round } = frame;
    if (!ready(round) || round.done || isPaint(round)) return;
    const first = firstOf(round);
    const before = replay(round.board, round.trail, first);
    if (before.over || before.next !== who) return;
    const after = replay(round.board, [...round.trail, cell], first);
    if (!after.ok) return;
    round.trail = [...round.trail, cell];
    flash = null;
    frame.note('move', { by: who, turn: round.trail.length, from: before.at, to: cell });
    if (after.over) {
      // 말이 구석에 닿았다. 이긴 판도 진 판도 "끝까지 둔 판"으로 끝낸다.
      round.winner = after.winner;
      frame.note('over', { winner: round.winner, moves: round.trail.length });
      frame.finish('solved');
      return;
    }
    // 선생님이 옮긴 것은 판 아래에만 적는다(말로 하면 판마다 여러 번 되풀이된다).
    draw();
    frame.persist();
  }

  /** 두는 판에서 칸을 눌렀다: 한 번에 갈 수 있는 칸이면 옮기고, 아니면 그 사실을 판 아래에 적는다(옮기지 않는다). */
  function tapPlay(cell) {
    const { round } = frame;
    if (round.done || !ready(round) || isPaint(round)) return;
    const now = replay(round.board, round.trail, firstOf(round));
    if (now.over || now.next !== 'kid' || cell === now.at) return;
    if (movesFrom(round.board, now.at).includes(cell)) {
      play('kid', cell);
      return;
    }
    round.refuseCount += 1;
    frame.note('refuse', { cell });
    flash = T.status.far;
    draw();
    frame.persist();
  }

  /** 칠하는 판에서 칸을 눌렀다: 도구를 켜 두었으면 그 칸을 보고, 아니면 고른 붓으로 칠하거나(같은 붓이면) 지운다. */
  function tapPaint(cell) {
    const { round } = frame;
    if (round.done || !isPaint(round)) return;
    const { board } = round;
    if (board.blocked.includes(cell) || cell === cornerOf(board)) {
      round.refuseCount += 1;
      frame.note('refuse', { cell });
      flash = board.blocked.includes(cell) ? T.status.blocked : T.status.corner;
      draw();
      frame.persist();
      return;
    }
    flash = null;
    if (round.toolOn) {
      round.look = cell;
      round.lookCount += 1;
      frame.note('look', { cell });
      draw();
      frame.persist();
      return;
    }
    round.history = [...round.history, { ...round.marks }].slice(-MAX_HISTORY);
    const marks = { ...round.marks };
    if (marks[cell] === round.brush) {
      delete marks[cell];
      round.eraseCount += 1;
    } else {
      marks[cell] = round.brush;
      round.paintCount += 1;
    }
    round.marks = marks;
    // 선생님이 테두리를 친 칸에 대한 말은 칠한 것이 바뀌면 지운다.
    round.pointed = null;
    frame.note('paint', { cell, color: marks[cell] ?? null });
    draw();
    frame.persist();
  }

  function chooseBrush(brush) {
    const { round } = frame;
    if (!round || round.done || !isPaint(round)) return;
    round.brush = brush;
    flash = null;
    frame.note('brush', { brush });
    draw();
    frame.persist();
  }

  /** "다 칠했어요": 풀이 프로그램과 견준다. 같으면 끝나고, 다르면 구석에 가장 가까운 다른 칸 하나에 대해 사실을 말한다. */
  function checkPaint() {
    const { round, solution } = frame;
    if (!round || round.done || !isPaint(round)) return;
    const result = paintCheck(round.board, round.marks, solution.colors);
    if (!result.full) {
      frame.say(fill(T.paint['not-full'], { n: leftToPaint(round) }));
      return;
    }
    const correct = result.wrong.length === 0;
    round.answers.push({ t: frame.stamp(), wrong: result.wrong.length, correct });
    frame.note('check', { wrong: result.wrong, pick: result.pick });
    if (correct) {
      frame.finish('solved');
      return;
    }
    round.wrongCount += 1;
    round.pointed = result.pick;
    round.toolOn = false;
    flash = null;
    draw();
    frame.persist();
    frame.say(`${T.paint[result.fact]} ${T.paint.again}`);
  }

  /** 한 번 무르기(칠하는 판) */
  function undo() {
    const { round } = frame;
    if (!round || round.done || !isPaint(round) || round.history.length === 0) return;
    round.marks = { ...round.history.at(-1) };
    round.history = round.history.slice(0, -1);
    round.undoCount += 1;
    round.pointed = null;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 견주기에 한 말은 이제 맞지 않을 수 있으니 덮는다.
    frame.say(T.paint.undo);
  }

  /** 처음으로: 칠한 칸을 모두 지운다. 무르기로 돌아올 수 있다 */
  function reset() {
    const { round } = frame;
    if (!round || round.done || !isPaint(round) || Object.keys(round.marks).length === 0) return;
    round.history = [...round.history, { ...round.marks }].slice(-MAX_HISTORY);
    round.marks = {};
    round.resetCount += 1;
    round.pointed = null;
    flash = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.paint.reset);
  }

  /** "먼저 둘래요" / "나중에 둘래요". 이 고르기가 이 판의 답이다. */
  function chooseOrder(order) {
    const { round, solution } = frame;
    if (!round || round.done || isPaint(round) || round.first !== null) return;
    round.first = order === 'first' ? 'kid' : 'teacher';
    // correct: 잘 두면 이기는 자리를 골랐는가. 화면에서는 알리지 않는다(해 보면 알게 된다).
    const seat = seatOutcome(solution, round.first);
    round.answers.push({ t: frame.stamp(), answer: order, correct: seat === null ? null : seat === 'win' });
    frame.note('pick-order', { order, correct: seat === 'win' });
    draw();
    frame.persist();
    frame.say(T.play[`order-${order}`]);
  }

  /** 한 번에 가는 칸 보기: 켜고 끈다. 처음 켜면 힌트 하나로 센다 */
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    round.look = null;
    flash = null;
    frame.note('reach-tool', { on: round.toolOn });
    draw();
    frame.persist();
  }

  // ---- 끝난 뒤: 자리를 바꿔서 다시 두기, 같은 판을 다른 할 일로, 방금 판 다시 보기 ----
  function again(choice, board, next, line) {
    const { round } = frame;
    const start = { level: round.level, seed: round.seed, small: round.small, custom: round.custom, board };
    frame.chooseAfter(choice, () => {
      preset = next;
      frame.startRound(FORMAT, start);
      frame.say(line);
    });
  }

  function rematch() {
    const { round } = frame;
    if (!round || !round.done || isPaint(round) || !ready(round)) return;
    // 같은 판에서 먼저 옮기는 쪽을 바꾼다.
    const board = { ...copyBoard(round.board), first: round.board.first === null ? null : otherSide(round.first) };
    again('swap', board, { first: otherSide(round.first), rematchOf: round.id }, T.play.rematch);
  }

  /** 같은 판을 다른 할 일로: 둔 판은 칠해 보고, 칠한 판은 선생님과 두어 본다(먼저 옮길지 고른다) */
  function switchTask() {
    const { round } = frame;
    if (!round || !round.done || round.side) return;
    const task = isPaint(round) ? 'play' : 'paint';
    const board = { ...copyBoard(round.board), task, first: null };
    again(task === 'paint' ? 'to-paint' : 'to-play', board, { switchOf: round.id }, T.play[task === 'paint' ? 'to-paint' : 'to-play']);
  }

  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 방금 둔 수들을 하나씩 넘겨 본다. 누가 옮겼는지를 그림과 말로 보인다. */
  function replayPages(round) {
    const first = firstOf(round);
    const total = round.trail.length;
    return Array.from({ length: total + 1 }, (_, turns) => {
      const trail = round.trail.slice(0, turns);
      const last = turns === 0 ? null : replay(round.board, trail, first).placed.at(-1);
      const parts = [last === null ? T.replay.start : fill(T.replay[last.by], { no: ordinal(turns) })];
      if (turns === total && round.winner !== null) parts.push(T.replay.last);
      const note = last === null ? T.replay['note-start'] : T.replay[`note-${last.by}`];
      return {
        say: parts.join(' '),
        get nodes() {
          return [rowOf([cornerCard(playView(round.board, trail, first), note, { big: true })])];
        },
      };
    });
  }

  function openReplay() {
    const { round } = frame;
    if (!round || !round.done || isPaint(round) || round.trail.length === 0) return;
    round.replayCount += 1;
    frame.note('replay');
    frame.keep();
    frame.openSheet({ title: T.replay.title, pages: replayPages(round) });
  }

  /** 끝났을 때 하는 말: 누가 구석에 놓았는지(칠한 판은 이기는 칸의 수와 처음 칸)를 사실로 말한다. 덧붙이는 말은 하나만 한다. */
  function rightLine(round, solution) {
    const records = frame.records();
    if (isPaint(round)) {
      const parts = [fill(T.right.painted, { n: solution.wins.length })];
      if (round.side) return parts;
      // 이 판으로 "왜 그럴까?"가 열렸으면 알려 주고, 아니면 처음 칸의 사실을 말한다.
      if (paintedCount(records) === 1) parts.push(T.right['why-invite']);
      else parts.push(T.right[`start-${solution.start}`]);
      return parts;
    }
    const parts = [T.right[round.winner], fill(T.right.moves, { n: round.trail.length })];
    // 작은 판을 끝냈을 때는 덧붙이지 않는다(끝난 뒤에 고를 것이 다르다).
    if (round.side) return parts;
    const seat = seatOutcome(solution, firstOf(round));
    // 아이의 자리가 끝까지 잘 두면 이기는 자리였으면 그 사실을 말한다.
    if (seat === 'win' && round.winner !== 'kid') parts.push(T.right['could-win']);
    // 연달아 졌으면 자리를 바꿔 볼 수 있다고 알려 준다. 몇 번 졌는지는 말하지 않는다.
    else if (round.winner === 'teacher' && lostStreak(records) >= SWAP_INVITE_AFTER) parts.push(T.right['swap-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----

  /**
   * "왜 그럴까?": 끝에서부터 칠하기 → 다 칠한 두 판(바둑판, 비스듬한 줄) → 따라 옮기기와 두 더미 → 줄이 깨지는 판 → 이름.
   * 판 하나를 끝까지 칠한 뒤에 열린다(임시).
   */
  function whyPages() {
    if (!whyOpen(frame.records())) return null;
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다(단추를 보일지 따질 때마다 그리지 않는다).
      get nodes() {
        return [rowOf(slide.figures.map((item) => cornerCard(figureView(item), item.note, { big: slide.figures.length === 1, mid: slide.figures.length === 2 })))];
      },
    }));
  }

  /** 풀이: 판 전체를 칠한 모습과 처음 칸의 사실 */
  function solutionPages(round, solution) {
    return [
      {
        say: `${T.solution.colors} ${T.right[`start-${solution.start}`]}`,
        get nodes() {
          return [rowOf([cornerCard(paintView(round.board, solvedMarks(round.board, solution.colors)), T.solution.note, { big: true })])];
        },
      },
    ];
  }

  // ---- 직접 만들기: 판의 크기와 가는 법을 정하고, 칸을 눌러 막거나 말을 놓는다 ----
  function draftOk(saved) {
    if (!saved || !sizeOk(saved.rows, saved.cols) || !MOVES.includes(saved.move) || !Array.isArray(saved.blocked)) return false;
    const N = saved.rows * saved.cols;
    const corner = saved.cols - 1;
    if (!saved.blocked.every((cell, at) => Number.isInteger(cell) && cell >= 0 && cell < N && cell !== corner && (at === 0 || saved.blocked[at - 1] < cell))) return false;
    return Number.isInteger(saved.start) && saved.start >= 0 && saved.start < N && saved.start !== corner && !saved.blocked.includes(saved.start);
  }

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? { rows: saved.rows, cols: saved.cols, move: saved.move, blocked: [...saved.blocked], start: saved.start } : structuredClone(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    tap = 'block';
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  const draftBoard = (task = 'play') => ({ rows: draft.rows, cols: draft.cols, move: draft.move, blocked: [...draft.blocked], start: draft.start, first: null, task });

  function drawMake() {
    const board = draftBoard();
    $('corner-make-cols').textContent = String(draft.cols);
    $('corner-make-rows').textContent = String(draft.rows);
    $('corner-make-cols-fewer').disabled = !sizeOk(draft.rows, draft.cols - 1);
    $('corner-make-cols-more').disabled = !sizeOk(draft.rows, draft.cols + 1);
    $('corner-make-rows-fewer').disabled = !sizeOk(draft.rows - 1, draft.cols);
    $('corner-make-rows-more').disabled = !sizeOk(draft.rows + 1, draft.cols);
    for (const move of MOVES) $(`corner-make-move-${move}`).setAttribute('aria-pressed', String(draft.move === move));
    $('corner-make-tap-block').setAttribute('aria-pressed', String(tap === 'block'));
    $('corner-make-tap-piece').setAttribute('aria-pressed', String(tap === 'piece'));
    $('corner-make-clear').disabled = draft.blocked.length === 0;
    const cut = cutCells(board);
    drawCorner($('corner-make-board'), { rows: board.rows, cols: board.cols, blocked: board.blocked, start: board.start, at: board.start, cut, label: labelOf(board, { at: board.start, cut }), onCell: tapMake });
    $('corner-make-result').textContent = made ? made.line : '';
    $('corner-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    const ok = madeBoard() !== null;
    $('corner-make-play').disabled = !ok;
    $('corner-make-paint').disabled = !ok;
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

  /** 칸을 눌렀다: 막기(다시 누르면 연다) 또는 말 놓기. 구석은 막을 수도 말을 놓을 수도 없다 */
  function tapMake(cell) {
    if (cell === draft.cols - 1) {
      frame.talkers.make.say(T.make['no-corner']);
      return;
    }
    if (tap === 'piece') {
      if (cell === draft.start) return;
      changeDraft({ ...draft, start: cell, blocked: draft.blocked.filter((item) => item !== cell) });
      return;
    }
    if (cell === draft.start) {
      frame.talkers.make.say(T.make['no-block']);
      return;
    }
    const blocked = draft.blocked.includes(cell) ? draft.blocked.filter((item) => item !== cell) : [...draft.blocked, cell].sort((a, b) => a - b);
    changeDraft({ ...draft, blocked });
  }

  function chooseTap(next) {
    tap = next;
    drawMake();
  }

  function chooseMove(move) {
    if (draft.move === move) return;
    changeDraft({ ...draft, move });
  }

  /** 판의 크기를 바꾼다. 판 밖으로 나가는 칸의 막음은 지우고, 남는 칸은 같은 자리(왼쪽 아래를 기준으로)에 둔다. 구석은 늘 오른쪽 위다 */
  function resize(rows, cols) {
    if (!sizeOk(rows, cols)) return;
    // 왼쪽 아래 칸에서 센 자리(아래에서 몇째 줄, 왼쪽에서 몇째 칸)를 그대로 옮긴다.
    const move = (cell) => {
      const up = draft.rows - 1 - Math.floor(cell / draft.cols);
      const c = cell % draft.cols;
      const r = rows - 1 - up;
      return r < 0 || c >= cols ? null : r * cols + c;
    };
    const corner = cols - 1;
    let start = move(draft.start);
    if (start === null || start === corner) start = (rows - 1) * cols;
    const blocked = draft.blocked
      .map(move)
      .filter((cell) => cell !== null && cell !== corner && cell !== start)
      .sort((a, b) => a - b);
    changeDraft({ rows, cols, move: draft.move, blocked, start });
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판). 구석까지 갈 수 없는 칸이 있으면 null */
  function madeBoard() {
    if (!draft) return null;
    const board = draftBoard();
    return checkBoard(board) === null ? board : null;
  }

  /** 아이가 만든 판을 풀이 프로그램으로 따져서, 판을 칠하고 둘 다 잘 두면 누가 이기는지 알려 준다(말은 madeAnswer가 정한다). */
  function solveDraft() {
    const board = draftBoard();
    const answer = madeAnswer(board);
    const line = answer.parts.map(([key, values]) => fill(T.make[key], values)).join(' ');
    const node = answer.ok ? cornerCard(paintView(board, solvedMarks(board, answer.colors)), T.make.picture) : null;
    made = { line, node };
    drawMake();
    frame.talkers.make.say(line);
    if (!answer.ok) return;
    const result = solve(board);
    const now = new Date().toISOString();
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: now,
      endedAt: now,
      board,
      solution: { possible: true, start: result.start, winner: result.winner, wins: result.wins },
    });
    log.flush();
  }

  function playDraft(task) {
    const board = madeBoard();
    if (!board) {
      frame.talkers.make.say(T.make['keep-not-yet']);
      return;
    }
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board: { ...board, task } });
  }

  // ---- 단추 잇기 ----
  $('corner-first').addEventListener('click', () => chooseOrder('first'));
  $('corner-second').addEventListener('click', () => chooseOrder('second'));
  $('corner-brush-win').addEventListener('click', () => chooseBrush('win'));
  $('corner-brush-lose').addEventListener('click', () => chooseBrush('lose'));
  $('corner-check').addEventListener('click', checkPaint);
  $('corner-tool').addEventListener('click', toggleTool);
  $('corner-swap').addEventListener('click', rematch);
  $('corner-to-paint').addEventListener('click', switchTask);
  $('corner-to-play').addEventListener('click', switchTask);
  $('corner-replay').addEventListener('click', openReplay);
  $('corner-make-cols-fewer').addEventListener('click', () => resize(draft.rows, draft.cols - 1));
  $('corner-make-cols-more').addEventListener('click', () => resize(draft.rows, draft.cols + 1));
  $('corner-make-rows-fewer').addEventListener('click', () => resize(draft.rows - 1, draft.cols));
  $('corner-make-rows-more').addEventListener('click', () => resize(draft.rows + 1, draft.cols));
  for (const move of MOVES) $(`corner-make-move-${move}`).addEventListener('click', () => chooseMove(move));
  $('corner-make-tap-block').addEventListener('click', () => chooseTap('block'));
  $('corner-make-tap-piece').addEventListener('click', () => chooseTap('piece'));
  $('corner-make-clear').addEventListener('click', () => changeDraft({ ...draft, blocked: [] }));
  $('corner-make-solve').addEventListener('click', solveDraft);
  $('corner-make-play').addEventListener('click', () => playDraft('play'));
  $('corner-make-paint').addEventListener('click', () => playDraft('paint'));

  /** 적어 둔 단계가 판의 종류와 맞는가 */
  function levelOk(saved) {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  }

  function validSaved(saved) {
    if (!MODES.includes(saved.mode) || !TASKS.includes(saved.task) || checkTask(saved.board) !== null || saved.board.task !== saved.task || !levelOk(saved)) return false;
    if (![saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean')) return false;
    if (![saved.toolCount, saved.refuseCount].every(count)) return false;
    if (saved.task === 'paint') {
      if (!marksOk(saved.board, saved.marks) || !Array.isArray(saved.history) || !saved.history.every((marks) => marksOk(saved.board, marks))) return false;
      if (!['win', 'lose'].includes(saved.brush)) return false;
      if (!(saved.pointed === null || paintCells(saved.board).includes(saved.pointed))) return false;
      if (!(saved.look === null || paintCells(saved.board).includes(saved.look))) return false;
      return [saved.paintCount, saved.eraseCount, saved.undoCount, saved.resetCount, saved.wrongCount, saved.lookCount].every(count);
    }
    if (!(saved.first === null || SIDES.includes(saved.first))) return false;
    if (!Array.isArray(saved.trail)) return false;
    // 차례를 정하기 전에는 둔 수가 없다. 끝난 게임은 하던 판이 아니다.
    if (saved.first === null) {
      if (saved.trail.length > 0) return false;
    } else {
      const now = replay(saved.board, saved.trail, saved.first);
      if (!now.ok || now.over) return false;
    }
    if (![saved.chose, saved.assigned, saved.rematch].every((value) => typeof value === 'boolean')) return false;
    if (!count(saved.replayCount)) return false;
    return saved.winner === null;
  }

  /** 하던 판과 공책의 작은 그림: 지금까지 옮긴 길이나 칠한 칸 */
  function resumeView(saved) {
    if (saved.task === 'paint') return paintView(saved.board, saved.marks);
    const chosen = saved.first !== null;
    return playView(saved.board, chosen ? saved.trail : [], saved.first ?? 'kid');
  }

  return {
    id: FORMAT,
    T,
    padId: 'corner-pad',
    makeId: 'make-corner',
    homeIds: { sample: 'home-corner-sample', blank: 'home-corner-blank', ask: 'home-corner-ask', play: 'home-corner-play', pick: 'home-corner-pick', make: 'home-corner-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },
    // 판을 크게 그리도록 규칙 글은 왼쪽 칸 맨 위에 둔다.
    ruleAside: true,

    /** 새 판에서 이 형식이 맡는 값 */
    begin({ level, custom, board }) {
      const start = preset;
      preset = null;
      const task = board.task === 'paint' ? 'paint' : 'play';
      const common = {
        mode: custom ? 'made' : rungOf(level).mode,
        task, // 할 일: 'play'(선생님과 두기) | 'paint'(칸 칠하기)
        board: { ...copyBoard(board), task }, // 판: 크기, 가는 법, 빗금 칸, 처음 칸, 판이 정한 먼저 옮기는 쪽
        switchOf: start?.switchOf ?? null, // 같은 판을 다른 할 일로 다시 하는 판이면 바로 앞 판의 번호
        toolOn: false, // 지금 "한 번에 가는 칸 보기"를 켜 두었는가
        toolShown: false, // 한 번이라도 켰는가
        toolCount: 0, // 켠 수
        refuseCount: 0, // 갈 수 없는 칸(두는 판), 빗금 칸이나 구석(칠하는 판)을 누른 수
      };
      if (task === 'paint') {
        return {
          ...common,
          marks: {}, // 아이가 칠한 칸 { 칸: 'win' | 'lose' }(구석은 넣지 않는다)
          history: [], // 무르기로 돌아갈 칠한 모습들
          brush: 'win', // 고른 붓
          pointed: null, // 다 칠한 뒤 견주고 선생님이 테두리를 친 칸(칠한 것이 바뀌면 지운다)
          look: null, // 도구를 켜고 누른 칸
          paintCount: 0, // 칠한 수(지운 것은 빼고)
          eraseCount: 0, // 같은 붓으로 다시 눌러 지운 수
          undoCount: 0,
          resetCount: 0,
          lookCount: 0, // 도구를 켜고 칸을 본 수
          wrongCount: 0, // 다 칠했는데 풀이와 다른 칸이 있던 수
        };
      }
      const first = start?.first ?? board.first ?? null;
      return {
        ...common,
        first, // 먼저 옮기는 쪽('kid' | 'teacher'). 아직 고르지 않았으면 null
        chose: !start?.first && first === null, // 아이가 먼저 옮길지 고르는 판인가
        assigned: !start?.first && first !== null, // 판이 아이의 차례를 정해 준 판인가
        trail: [], // 말을 놓은 칸들(차례대로)
        winner: null, // 'kid' | 'teacher'. 끝나지 않았으면 null
        rematch: Boolean(start?.first), // 자리를 바꿔서 다시 두는 판인가
        rematchOf: start?.rematchOf ?? null, // 그렇다면 바로 앞 판의 번호
        replayCount: 0, // "방금 판 다시 보기"를 연 수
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
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 도구, 끝난 뒤의 단추들)을 보이거나 감춘다. 무르기와 처음으로는 칠하는 판에만 있다. */
    showParts(on) {
      $('corner-board').hidden = !on;
      $('corner-count').hidden = !on;
      $('corner-tool').hidden = !on;
      if (on) {
        const paint = frame.round?.task === 'paint';
        $('undo').hidden = !paint;
        $('reset').hidden = !paint;
      } else {
        for (const id of ['corner-swap', 'corner-replay', 'corner-to-paint', 'corner-to-play', 'corner-tool-note']) $(id).hidden = true;
        clearTimer();
      }
    },
    enter: forget,
    draw,
    ended: forget,
    ruleLine: ruleOf,
    hints: (round) => T.hints[hintKey(round)],
    touched: (round) => (isPaint(round) ? round.paintCount + round.eraseCount + round.lookCount > 0 || round.answers.length > 0 : round.trail.length > 0 || round.answers.length > 0) || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      if (isPaint(round)) return { mode: round.mode, task: 'paint', painted: Object.keys(round.marks).length, left: leftToPaint(round), toolOn: round.toolOn };
      const now = replay(round.board, ready(round) ? round.trail : [], firstOf(round));
      return { mode: round.mode, task: 'play', first: round.first, turns: round.trail.length, at: now.at, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 같은 단계, 같은 가는 법의 칸이 더 적은 판(직접 만든 판은 더 작은 빈 판). 할 일은 그대로다 */
    smaller: (round, turn) => smallerCorner({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const common = {
        mode: round.mode,
        task: round.task,
        board: copyBoard(round.board),
        // 처음 칸의 색, 둘 다 잘 두면 이기는 쪽(먼저 옮기는 쪽 'first' | 나중 'second'), 이기는 칸들
        solution: { possible: true, start: solution.start, winner: solution.winner, wins: solution.wins },
        switchOf: round.switchOf,
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        refuseCount: round.refuseCount,
      };
      if (isPaint(round)) {
        // 혼자 칠하는 판이라 winner가 없다(수준 맞추기는 틀린 답의 수와 걸린 시간으로 본다).
        const check = paintCheck(round.board, round.marks, solution.colors);
        return {
          ...common,
          marks: { ...round.marks },
          painted: Object.keys(round.marks).length,
          wrongCells: check.wrong.length,
          paintCount: round.paintCount,
          moveCount: round.paintCount + round.eraseCount,
          eraseCount: round.eraseCount,
          undoCount: round.undoCount,
          resetCount: round.resetCount,
          lookCount: round.lookCount,
          wrongCount: round.wrongCount,
        };
      }
      const chosen = ready(round);
      const first = firstOf(round);
      const now = replay(round.board, chosen ? round.trail : [], first);
      const seat = chosen ? seatOutcome(solution, first) : null;
      const moves = now.placed.map((item) => ({ by: item.by, to: item.to }));
      return {
        ...common,
        first: round.first,
        chose: round.chose,
        assigned: round.assigned,
        // 아이의 자리가 잘 두면 어떻게 끝나는 자리였는가('win' | 'lose', 고르기 전이면 null), 이기는 자리였는가
        seat,
        choseWinner: seat === null ? null : seat === 'win',
        moves,
        moveCount: moves.filter((move) => move.by === 'kid').length,
        turnCount: moves.length,
        winner: round.winner,
        // 아이가 이기는 자리에서 지는 칸에 놓은 수(몇 번째 수인지)
        slips: chosen ? slipsOf(round.board, round.trail, first) : [],
        rematch: round.rematch,
        rematchOf: round.rematchOf,
        replayCount: round.replayCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawCorner(root, { ...(board.task === 'paint' ? paintView(board, {}) : playView(board, [], board.first ?? 'kid')), small: true });
    },
    drawBlank(root) {
      drawCorner(root, { ...playView(BLANK, [], 'kid'), small: true });
    },
    drawResume(root, saved) {
      drawCorner(root, { ...resumeView(saved), small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      const board = entry.picture.blank ? BLANK : generateBoard(entry.level, entry.picture.seed).board;
      drawCorner(root, { ...(board.task === 'paint' ? paintView(board, {}) : playView(board, [], 'kid')), small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다). 쓸 수 없는 판이면 null */
    madeBoard,
  };
}

