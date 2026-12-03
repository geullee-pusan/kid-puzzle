// 꽃잎 뜯기: 판 화면에서 이 형식이 맡는 부분(판, 먼저 뜯을지 고르기, 꽃잎 고르기와 뜯기, 선생님이 뜯는 차례, 남은 줄,
// 줄 나누어 보기, 끝났을 때 하는 말, 다시 보기와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/petals.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 꽃(꽃잎이 동그랗게 붙어 있다)이나 줄기(꽃잎이 한 줄로 붙어 있다)의 꽃잎을 선생님과 번갈아 뜯는다.
// 한 번에 한 장, 또는 붙어 있는 두 장을 뜯고, 마지막 꽃잎을 뜯는 사람이 이긴다.
// 꽃잎을 누르면 골라지고(다시 누르면 놓는다), 고른 꽃잎과 붙어 있는 옆 꽃잎을 누르면 두 장이 골라진다. "뜯기" 단추를 눌러야 뜯긴다.
// 먼저 뜯는 쪽은 판이 정하거나(1, 2단계) 뜯기 전에 아이가 고른다. 선생님은 잠깐 뜸을 들이고 뜯는다.
// 1단계의 선생님은 남은 꽃잎이 넉 장 이하일 때만 잘 두고, 그 위 단계와 직접 만든 판의 선생님은 이길 수 있는 모습에서는 늘 이기는 수를 둔다.
// 판이 끝나면 누가 마지막 꽃잎을 뜯었는지와 몇 번 뜯었는지를 사실로만 말한다. 몇 번 이기고 졌는지는 세어 보여 주지 않는다. 무르기는 없다.
// 꽃이 한 장이라도 뜯기면 판 아래에 남은 줄의 길이를 적는다.
// 왼쪽 칸의 "줄 나누어 보기"는 남은 줄을 곧게 펴서 왼쪽을 맞춰 위아래로 놓는다. 누가 이기는지는 말하지 않는다. 처음 켜면 힌트 하나로 센다.
import T from '../content/petals.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeAnswer, nextSeed, oneWinningMove, rungOf, simpleTeacher } from '../core/petals-ladder.js';
import { SIDES, besideOf, checkBoard, copyBoard, lengthsOf, lostStreak, otherSide, replay, rowsOf, seatOutcome, sizeOk, slipsOf, solve, teacherMove, whyOpen, LIMITS } from '../core/petals.js';
import { smallerPetals } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { drawPetals, drawRows, petalsCard } from '../ui/petals-board.js';

const FORMAT = 'petals';
const MODES = ['flower', 'copy', 'circle', 'line', 'uneven', 'made'];
/** 선생님이 뜯기 전에 뜸을 들이는 시간(밀리초, 임시) */
const THINK_MS = 900;
/** 연달아 이만큼 지면 자리를 바꿔 보기를 권한다(임시) */
const SWAP_INVITE_AFTER = 2;
/** 처음 화면과 판 고르기에 그리는 빈 판 */
const BLANK = { shape: 'ring', n: 8, gone: [], first: null };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { shape: 'ring', n: 8, gone: [] };

const count = (value) => Number.isInteger(value) && value >= 0;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createPetals(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 사실. 다음에 무엇을 누르면 지운다
  let timer = null; // 선생님이 뜸을 들이는 중이면 그 타이머
  let preset = null; // 자리를 바꿔서 다시 둘 때, 새 판에 미리 정해 줄 것 { first, rematchOf }
  let picked = []; // 아이가 고른 꽃잎 자리(한두 개). 뜯거나 판이 바뀌면 지운다
  let draft = null; // 직접 만들기에서 만들던 판 { shape, n, gone }
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다) { line, node }

  const ready = (round) => round.first !== null;
  const firstOf = (round) => round.first ?? 'kid';

  /** 규칙 글: 꽃잎이 놓인 꼴, 뜯는 법과 이기는 사람, 고르는 판이면 고르기 */
  function ruleOf(round) {
    const shape = T.rules.shape[round.board.shape];
    return round.chose ? `${shape} ${T.rules.play} ${T.rules.choose}` : `${shape} ${T.rules.play}`;
  }

  /** 자리를 읽어 주는 이름 */
  function labelOf(board, now, chosen = []) {
    const gone = new Set(board.gone);
    const who = new Map();
    for (const move of now.placed) for (const at of move.take) who.set(at, move.by);
    return (at) => {
      const face = gone.has(at) ? T.labels.faces.empty : who.has(at) ? T.labels.faces[who.get(at)] : chosen.includes(at) ? T.labels.faces.picked : T.labels.faces.open;
      return fill(T.labels[board.shape], { no: ordinal(at + 1), face });
    };
  }

  /** 판과 뜯은 수들로 그릴 것(보기만 하는 그림) */
  function playView(board, trail, first, more = {}) {
    const now = replay(board, trail, first);
    return { shape: board.shape, n: board.n, gone: board.gone, pulled: now.placed, ...more };
  }

  /** 대본의 그림 하나(why) */
  function figureView(item) {
    const list = (text) => (text ? text.split(' ').map(Number) : []);
    const board = { shape: item.shape, n: item.n, gone: list(item.gone).sort((a, b) => a - b), first: item.first };
    const trail = item.trail ? item.trail.split('/').map(list) : [];
    return playView(board, trail, item.first, { marked: list(item.marked) });
  }

  /** 남은 줄의 길이를 적은 글("3장, 3장") */
  const rowsText = (lengths) => lengths.map((n) => fill(T.rows.item, { n })).join(', ');

  function clearTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function forget() {
    flash = null;
    picked = [];
    clearTimer();
  }

  // ---- 판 ----
  function playStatus(round, now) {
    if (!ready(round)) return T.status.choose;
    if (now.over) return T.status.over;
    if (now.next === 'teacher') return T.status['teacher-turn'];
    if (picked.length === 2) return T.status['picked-two'];
    // 고른 꽃잎에 붙어 있는 옆 꽃잎이 없으면 그 사실을 적는다(두 장을 고를 수 없다).
    if (picked.length === 1) return T.status[now.present.some((at) => besideOf(round.board, picked[0], at)) ? 'picked-one' : 'picked-lone'];
    const last = now.placed.at(-1);
    if (last?.by === 'teacher') return T.status[last.take.length === 1 ? 'teacher-one' : 'teacher-two'];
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
    if (!mine) picked = [];
    drawPetals($('petals-board'), { ...playView(board, trail, first), picked, label: labelOf(board, now, picked), onPetal: mine ? tapPetal : undefined });
    $('petals-status').textContent = flash ?? playStatus(round, now);
    $('petals-left').textContent = String(now.present.length);
    const { closed } = rowsOf(board, now.present);
    const lengths = lengthsOf(board, now.present);
    $('petals-rows-line').hidden = closed || now.present.length === 0;
    $('petals-rows').textContent = rowsText(lengths);

    // 줄 나누어 보기: 남은 줄을 곧게 펴서 위아래로. 한 바퀴 그대로인 꽃은 그 사실만 적는다.
    const toolOn = Boolean(round.toolOn && playing);
    $('petals-tool').textContent = T.tool[toolOn ? 'on' : 'off'];
    $('petals-tool').setAttribute('aria-pressed', String(toolOn));
    $('petals-tool').disabled = !playing || !ready(round);
    $('petals-split').hidden = !toolOn;
    if (toolOn) {
      if (closed) $('petals-split').replaceChildren(Object.assign(document.createElement('p'), { className: 'pe-split-note', textContent: T.tool.closed }));
      else drawRows($('petals-split'), lengths, (n) => fill(T.rows.chip, { n }));
    }

    $('undo').hidden = true;
    $('reset').hidden = true;
    $('petals-order').hidden = !(playing && round.first === null);
    $('petals-first-line').hidden = round.first === null;
    if (round.first !== null) $('petals-first-line').textContent = T.firsts[round.first];
    $('petals-turn-box').hidden = !live;
    if (live) $('petals-turn').textContent = T.turn[mine ? 'kid' : 'teacher'];
    $('petals-pull').hidden = !live;
    $('petals-pull').disabled = !mine || picked.length === 0;
    $('petals-pull').textContent = T.pull[picked.length === 2 ? 'two' : picked.length === 1 ? 'one' : 'none'];

    // 끝난 뒤 고르기에 형식만의 것을 더한다: 진 판 뒤에는 "자리를 바꿔서 다시 두기"를 맨 위에, 그리고 방금 판 다시 보기.
    // 작은 판을 끝낸 뒤에는 틀의 두 단추(원래 판으로 돌아가기, 작은 판 하나 더)만 나온다.
    const done = round.done && !round.side;
    const lost = done && round.winner === 'teacher';
    $('petals-swap').hidden = !(done && ready(round));
    $('petals-replay').hidden = !(done && round.trail.length > 0);
    $('petals-swap').classList.toggle('primary', lost);
    if (done) {
      $(lost ? 'after-same' : 'after-make').before($('petals-swap'), $('petals-replay'));
      // 어느 자리가 이기는 자리인지는 자리를 바꿔 해 보며 알아낸다. 풀이 단추를 두지 않는다.
      $('after-solution').hidden = true;
    }
    frame.showWhy();
    wait();
  }

  /** 선생님 차례면 잠깐 뜸을 들인 뒤에 뜯는다. 그사이 판이 바뀌었으면 뜯지 않는다. */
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
      const take = teacherMove(round.board, round.trail, { level: numbered ? round.level : null, seed: numbered ? round.seed : null, first, simple: !round.custom && simpleTeacher(round.level) });
      if (take !== null) play('teacher', take);
    }, THINK_MS);
  }

  /** 꽃잎을 한 번 뜯는다. 차례가 아닌 쪽의 수와 할 수 없는 수는 받지 않는다. */
  function play(who, take) {
    const { round } = frame;
    if (!ready(round) || round.done) return;
    const first = firstOf(round);
    const before = replay(round.board, round.trail, first);
    if (before.over || before.next !== who) return;
    const after = replay(round.board, [...round.trail, take], first);
    if (!after.ok) return;
    round.trail = [...round.trail, after.placed.at(-1).take];
    flash = null;
    picked = [];
    frame.note('pull', { by: who, turn: round.trail.length, take: after.placed.at(-1).take, rows: lengthsOf(round.board, after.present) });
    if (after.over) {
      // 마지막 꽃잎을 뜯었다. 이긴 판도 진 판도 "끝까지 둔 판"으로 끝낸다.
      round.winner = after.winner;
      frame.note('over', { winner: round.winner, turns: round.trail.length });
      frame.finish('solved');
      return;
    }
    // 선생님이 뜯은 것은 판 아래에만 적는다(말로 하면 판마다 여러 번 되풀이된다).
    draw();
    frame.persist();
  }

  /** 꽃잎을 눌렀다: 고르거나, 붙어 있는 두 번째 장을 더 고르거나, 고른 것을 놓는다. 빈 자리면 그 사실을 판 아래에 적는다. */
  function tapPetal(at) {
    const { round } = frame;
    if (round.done || !ready(round)) return;
    const now = replay(round.board, round.trail, firstOf(round));
    if (now.over || now.next !== 'kid') return;
    round.pickCount += 1;
    if (!now.present.includes(at)) {
      round.refuseCount += 1;
      frame.note('refuse', { at });
      flash = T.status.empty;
      draw();
      frame.persist();
      return;
    }
    flash = null;
    if (picked.includes(at)) picked = picked.filter((item) => item !== at);
    else if (picked.length === 1 && besideOf(round.board, picked[0], at)) picked = [picked[0], at];
    else {
      if (picked.length === 1) {
        // 붙어 있지 않은 꽃잎은 함께 뜯을 수 없다. 새로 누른 꽃잎만 고른다.
        round.apartCount += 1;
        flash = T.status.apart;
      }
      picked = [at];
    }
    frame.note('pick', { picked: [...picked] });
    draw();
    frame.persist();
  }

  /** "한 장 뜯기" / "두 장 뜯기" */
  function pull() {
    const { round } = frame;
    if (!round || round.done || picked.length === 0) return;
    play('kid', [...picked]);
  }

  /** "먼저 둘래요" / "나중에 둘래요". 이 고르기가 이 판의 답이다. */
  function chooseOrder(order) {
    const { round, solution } = frame;
    if (!round || round.done || round.first !== null) return;
    round.first = order === 'first' ? 'kid' : 'teacher';
    // correct: 잘 두면 이기는 자리를 골랐는가. 화면에서는 알리지 않는다(해 보면 알게 된다).
    const seat = seatOutcome(solution, round.first);
    round.answers.push({ t: frame.stamp(), answer: order, correct: seat === null ? null : seat === 'win' });
    frame.note('pick-order', { order, correct: seat === 'win' });
    draw();
    frame.persist();
    frame.say(T.play[`order-${order}`]);
  }

  /** 줄 나누어 보기: 켜고 끈다. 처음 켜면 힌트 하나로 센다 */
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('split-tool', { on: round.toolOn });
    draw();
    frame.persist();
  }

  // ---- 끝난 뒤: 자리를 바꿔서 다시 두기, 방금 판 다시 보기 ----
  function rematch() {
    const { round } = frame;
    if (!round || !round.done || !ready(round)) return;
    // 같은 판에서 먼저 뜯는 쪽을 바꾼다.
    const board = { ...copyBoard(round.board), first: round.board.first === null ? null : otherSide(round.first) };
    const start = { level: round.level, seed: round.seed, small: round.small, custom: round.custom, board };
    frame.chooseAfter('swap', () => {
      preset = { first: otherSide(round.first), rematchOf: round.id };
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

  /** 방금 둔 수들을 하나씩 넘겨 본다. 누가 뜯었는지를 그림과 말로 보인다. */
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
          return [rowOf([petalsCard(playView(round.board, trail, first), note, { big: true })])];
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

  /** 끝났을 때 하는 말: 누가 마지막 꽃잎을 뜯었는지와 몇 번 뜯었는지를 사실로 말한다. 덧붙이는 말은 하나만 한다. */
  function rightLine(round, solution) {
    const records = frame.records();
    const parts = [T.right[round.winner], fill(T.right.turns, { n: round.trail.length })];
    // 작은 판을 끝냈을 때는 덧붙이지 않는다(끝난 뒤에 고를 것이 다르다).
    if (round.side) return parts;
    const seat = seatOutcome(solution, firstOf(round));
    // 아이의 자리가 끝까지 잘 두면 이기는 자리였으면 그 사실을 말한다.
    if (seat === 'win' && round.winner !== 'kid') parts.push(T.right['could-win']);
    // 연달아 졌으면 자리를 바꿔 볼 수 있다고 알려 준다. 몇 번 졌는지는 말하지 않는다.
    else if (round.winner === 'teacher' && lostStreak(records) >= SWAP_INVITE_AFTER) parts.push(T.right['swap-invite']);
    // 이 판으로 "왜 그럴까?"가 처음 열렸으면 알려 준다.
    else if (round.mode !== 'flower' && whyOpen(records) && !whyOpen(records.filter((record) => record.id !== round.id))) parts.push(T.right['why-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----

  /**
   * "왜 그럴까?": 꽃은 한 번 뜯으면 한 줄 → 한가운데를 뜯으면 똑같은 두 줄 → 똑같이 따라 뜯기 → 줄기와 길이가 다른 줄 → 이름.
   * 똑같은 두 줄이 있는 판이나 그 위 단계의 판을 한 번 끝까지 둔 뒤에 열린다(임시).
   */
  function whyPages() {
    if (!whyOpen(frame.records())) return null;
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다(단추를 보일지 따질 때마다 그리지 않는다).
      get nodes() {
        return [rowOf(slide.figures.map((item) => petalsCard(figureView(item), item.note, { big: slide.figures.length === 1, mid: slide.figures.length === 2 })))];
      },
    }));
  }

  /** 풀이: 누가 이기는지와(먼저 뜯는 쪽이 이기면) 이기는 첫 수 하나에 점을 찍은 그림 */
  function solutionPages(round, solution) {
    const move = oneWinningMove(round.board, solution) ?? [];
    return [
      {
        say: T.solution[solution.winner],
        get nodes() {
          return [rowOf([petalsCard(playView(round.board, [], 'kid', { marked: move }), T.solution[`note-${solution.winner}`], { big: true })])];
        },
      },
    ];
  }

  // ---- 직접 만들기: 꽃이나 줄기, 꽃잎 자리의 수를 정하고, 꽃잎을 눌러 빈 자리로 만든다 ----
  function draftOk(saved) {
    if (!saved || !sizeOk(saved.shape, saved.n) || !Array.isArray(saved.gone)) return false;
    return saved.gone.every((at, index) => Number.isInteger(at) && at >= 0 && at < saved.n && (index === 0 || saved.gone[index - 1] < at));
  }

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? { shape: saved.shape, n: saved.n, gone: [...saved.gone] } : structuredClone(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  const draftBoard = () => ({ shape: draft.shape, n: draft.n, gone: [...draft.gone], first: null });

  function drawMake() {
    const board = draftBoard();
    $('petals-make-n').textContent = String(draft.n);
    $('petals-make-fewer').disabled = !sizeOk(draft.shape, draft.n - 1);
    $('petals-make-more').disabled = !sizeOk(draft.shape, draft.n + 1);
    for (const shape of ['ring', 'line']) $(`petals-make-${shape}`).setAttribute('aria-pressed', String(draft.shape === shape));
    $('petals-make-clear').disabled = draft.gone.length === 0;
    const now = replay(board, [], 'kid');
    drawPetals($('petals-make-board'), { ...playView(board, [], 'kid'), label: labelOf(board, now), onPetal: tapMake });
    $('petals-make-result').textContent = made ? made.line : '';
    $('petals-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('petals-make-play').disabled = madeBoard() === null;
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

  /** 꽃잎을 눌렀다: 빈 자리로 만들고, 빈 자리를 누르면 꽃잎을 돌려놓는다 */
  function tapMake(at) {
    const gone = draft.gone.includes(at) ? draft.gone.filter((item) => item !== at) : [...draft.gone, at].sort((a, b) => a - b);
    changeDraft({ ...draft, gone });
  }

  function chooseShape(shape) {
    if (draft.shape === shape) return;
    const n = Math.min(Math.max(draft.n, LIMITS[shape].min), LIMITS[shape].max);
    changeDraft({ shape, n, gone: draft.gone.filter((at) => at < n) });
  }

  /** 꽃잎 자리의 수를 바꾼다. 늘리면 새 자리는 꽃잎이 있는 자리다 */
  function resize(n) {
    if (!sizeOk(draft.shape, n)) return;
    changeDraft({ ...draft, n, gone: draft.gone.filter((at) => at < n) });
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판). 꽃잎이 한 장도 없으면 null */
  function madeBoard() {
    if (!draft) return null;
    const board = draftBoard();
    return checkBoard(board) === null ? board : null;
  }

  /** 아이가 만든 판을 풀이 프로그램으로 따져서, 둘 다 잘 두면 누가 이기는지와 이기는 첫 수 하나를 알려 준다(말은 madeAnswer가 정한다). */
  function solveDraft() {
    const board = draftBoard();
    const answer = madeAnswer(board);
    const line = answer.parts.map(([key, values]) => fill(T.make[key], values)).join(' ');
    const node = answer.ok && answer.move ? petalsCard(playView(board, [], 'kid', { marked: answer.move }), T.make.picture) : null;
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
      solution: { possible: true, winner: result.winner, rows: result.rows, closed: result.closed, wins: result.wins.length },
    });
    log.flush();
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
  $('petals-first').addEventListener('click', () => chooseOrder('first'));
  $('petals-second').addEventListener('click', () => chooseOrder('second'));
  $('petals-pull').addEventListener('click', pull);
  $('petals-tool').addEventListener('click', toggleTool);
  $('petals-swap').addEventListener('click', rematch);
  $('petals-replay').addEventListener('click', openReplay);
  $('petals-make-ring').addEventListener('click', () => chooseShape('ring'));
  $('petals-make-line').addEventListener('click', () => chooseShape('line'));
  $('petals-make-fewer').addEventListener('click', () => resize(draft.n - 1));
  $('petals-make-more').addEventListener('click', () => resize(draft.n + 1));
  $('petals-make-clear').addEventListener('click', () => changeDraft({ ...draft, gone: [] }));
  $('petals-make-solve').addEventListener('click', solveDraft);
  $('petals-make-play').addEventListener('click', playDraft);

  /** 적어 둔 단계가 판의 종류와 맞는가 */
  function levelOk(saved) {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  }

  function validSaved(saved) {
    if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
    if (![saved.toolOn, saved.toolShown, saved.chose, saved.assigned, saved.rematch].every((value) => typeof value === 'boolean')) return false;
    if (![saved.toolCount, saved.refuseCount, saved.pickCount, saved.apartCount, saved.replayCount].every(count)) return false;
    if (!(saved.first === null || SIDES.includes(saved.first))) return false;
    if (!Array.isArray(saved.trail)) return false;
    // 차례를 정하기 전에는 뜯은 수가 없다. 끝난 게임은 하던 판이 아니다.
    if (saved.first === null) {
      if (saved.trail.length > 0) return false;
    } else {
      const now = replay(saved.board, saved.trail, saved.first);
      if (!now.ok || now.over) return false;
    }
    return saved.winner === null;
  }

  /** 하던 판과 공책의 작은 그림: 지금까지 뜯은 모습 */
  function resumeView(saved) {
    const chosen = saved.first !== null;
    return playView(saved.board, chosen ? saved.trail : [], saved.first ?? 'kid');
  }

  return {
    id: FORMAT,
    T,
    padId: 'petals-pad',
    makeId: 'make-petals',
    homeIds: { sample: 'home-petals-sample', blank: 'home-petals-blank', ask: 'home-petals-ask', play: 'home-petals-play', pick: 'home-petals-pick', make: 'home-petals-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },
    // 판을 크게 그리도록 규칙 글은 왼쪽 칸 맨 위에 둔다.
    ruleAside: true,

    /** 새 판에서 이 형식이 맡는 값 */
    begin({ level, custom, board }) {
      const start = preset;
      preset = null;
      const first = start?.first ?? board.first ?? null;
      return {
        mode: custom ? 'made' : rungOf(level).mode,
        board: copyBoard(board), // 판: 꼴, 꽃잎 자리의 수, 처음부터 빈 자리, 판이 정한 먼저 뜯는 쪽
        first, // 먼저 뜯는 쪽('kid' | 'teacher'). 아직 고르지 않았으면 null
        chose: !start?.first && first === null, // 아이가 먼저 뜯을지 고르는 판인가
        assigned: !start?.first && first !== null, // 판이 아이의 차례를 정해 준 판인가
        trail: [], // 뜯은 수들(차례대로). 수마다 자리 한두 개
        winner: null, // 'kid' | 'teacher'. 끝나지 않았으면 null
        rematch: Boolean(start?.first), // 자리를 바꿔서 다시 두는 판인가
        rematchOf: start?.rematchOf ?? null, // 그렇다면 바로 앞 판의 번호
        replayCount: 0, // "방금 판 다시 보기"를 연 수
        toolOn: false, // 지금 "줄 나누어 보기"를 켜 두었는가
        toolShown: false, // 한 번이라도 켰는가
        toolCount: 0, // 켠 수
        pickCount: 0, // 꽃잎이나 빈 자리를 누른 수
        apartCount: 0, // 고른 꽃잎과 붙어 있지 않은 꽃잎을 누른 수
        refuseCount: 0, // 빈 자리를 누른 수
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
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 도구, 끝난 뒤의 단추들)을 보이거나 감춘다. 무르기와 처음으로는 없다. */
    showParts(on) {
      $('petals-board').hidden = !on;
      $('petals-count').hidden = !on;
      $('petals-tool').hidden = !on;
      if (on) {
        $('undo').hidden = true;
        $('reset').hidden = true;
      } else {
        for (const id of ['petals-swap', 'petals-replay', 'petals-split']) $(id).hidden = true;
        clearTimer();
      }
    },
    enter: forget,
    draw,
    ended: forget,
    ruleLine: ruleOf,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.trail.length > 0 || round.answers.length > 0 || round.toolCount > 0 || round.pickCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const now = replay(round.board, ready(round) ? round.trail : [], firstOf(round));
      return { mode: round.mode, first: round.first, turns: round.trail.length, left: now.present.length, rows: lengthsOf(round.board, now.present), toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 같은 단계, 같은 꼴의 꽃잎이 더 적은 판(직접 만든 판은 더 작은 빈 자리 없는 판) */
    smaller: (round, turn) => smallerPetals({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const chosen = ready(round);
      const first = firstOf(round);
      const now = replay(round.board, chosen ? round.trail : [], first);
      const seat = chosen ? seatOutcome(solution, first) : null;
      const moves = now.placed.map((item) => ({ by: item.by, take: [...item.take] }));
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        // 둘 다 잘 두면 이기는 쪽(먼저 뜯는 쪽 'first' | 나중 'second'), 처음 줄의 길이, 한 바퀴 그대로인 꽃인가, 이기는 첫 수의 가짓수
        solution: { possible: true, winner: solution.winner, rows: solution.rows, closed: solution.closed, wins: solution.wins.length },
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        pickCount: round.pickCount,
        apartCount: round.apartCount,
        refuseCount: round.refuseCount,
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
        // 아이가 이길 수 있는 모습에서 상대가 이길 수 있는 모습으로 넘긴 수(몇 번째 수인지)
        slips: chosen ? slipsOf(round.board, round.trail, first) : [],
        rematch: round.rematch,
        rematchOf: round.rematchOf,
        replayCount: round.replayCount,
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
      drawPetals(root, { ...playView(board, [], board.first ?? 'kid'), small: true });
    },
    drawBlank(root) {
      drawPetals(root, { ...playView(BLANK, [], 'kid'), small: true });
    },
    drawResume(root, saved) {
      drawPetals(root, { ...resumeView(saved), small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      const board = entry.picture.blank ? BLANK : generateBoard(entry.level, entry.picture.seed).board;
      drawPetals(root, { ...playView(board, [], 'kid'), small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다). 쓸 수 없는 판이면 null */
    madeBoard,
  };
}
