// 도미노 창문: 판 화면에서 이 형식이 맡는 부분(창틀, 도미노 놓기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/dframe.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 오른쪽 칸의 쟁반에서 도미노를 끌어 창틀의 도미노 자리에 놓는다(자리에 다른 도미노가 있으면 그 도미노는 쟁반으로 돌아간다).
//   놓인 도미노를 다른 자리로 끌면 두 자리가 바뀌고, 창틀 밖으로 끌면 쟁반으로 돌아간다. 놓인 도미노를 누르면 양쪽 끝이 바뀐다.
//   끌지 않고 쟁반의 도미노를 누르면 골라 두고, 창틀의 자리를 누르면 골라 둔 도미노가 그 자리에 놓인다.
// 판이 변마다 놓인 점의 합을 변 바깥에 적는다(아이가 셈하지 않는다). 네 변의 합이 모두 같으면(정한 수가 있으면 그 수로) 끝난다.
//   가장 큰 합, 가장 작은 합(4단계)은 기록 깨기다. 네 변이 같은 창문을 만들 때마다 합을 적고, 가장 큰(작은) 합이면 끝난다.
//   아니면 틀렸다고 하지 않고 합을 말한 뒤 더 크게(작게) 만들 수 있을지 묻는다. "여기까지 할래요"로 끝낼 수 있다.
// 안 되는 판은 "불가능해요"로 답한다(2단계, 5단계, 직접 만든 판). 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말하고 판은 이어진다.
//   안 되는 판을 "불가능해요"로 끝내면 큰 쪽(작은 쪽) 점을 모두 모서리에 놓은 창틀과 판 아래의 세 수를 보인다(4단의 수가 안 되는 직접 만든 판은 큰 쪽).
// 왼쪽 칸의 "네 변 모두 더하기"를 켜면 모서리 칸을 굵은 점선으로 짚고 판 아래에 창틀의 점 모두, 모서리 네 칸의 점, 네 변을 모두 더한 수를 적는다.
//   될지 안 될지, 세 수 사이의 관계는 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/dframe.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, dominoesUpTo, generateBoard, madeBoard as madeOf, nextSeed, rungOf, solveOnce, startOf } from '../core/dframe-ladder.js';
import {
  MAX_EXTRA,
  MAX_PIP,
  SIZES,
  checkBoard,
  copyBoard,
  copyPlaced,
  cornerPlacement,
  cornerRange,
  countOf,
  countsOf,
  emptyPlaced,
  equalSum,
  isDone,
  placedOk,
  sameDomino,
  trayPips,
} from '../core/dframe.js';
import { smallerDframe } from '../core/smaller.js';
import { endsClosed, fill } from '../core/text.js';
import { dominoPicture, drawFrame, drawTray, floatDomino, frameCard } from '../ui/dframe-board.js';

const FORMAT = 'dframe';
const MODES = ['equal', 'target', 'choose', 'record', 'big', 'made'];
/** 직접 만들기의 처음 판: 3×3 창틀에 1단계 첫 판의 도미노 네 장 */
const FIRST_DRAFT = {
  n: 3,
  picks: [
    [1, 2],
    [1, 3],
    [1, 4],
    [2, 3],
  ],
};
/** 끌기로 치는 움직임(픽셀) */
const DRAG_PX = 8;
/** 손가락으로 끌 때 도미노를 손가락 위로 띄우는 만큼(픽셀) */
const LIFT_PX = 44;

const count = (value) => Number.isInteger(value) && value >= 0;

/** 받침에 맞는 문장: 받침이 없는 수면 '-open' 문장 */
const ending = (table, key, number) => table[endsClosed(number) ? key : `${key}-open`];

/** 도미노의 두 점을 이은 말(예: 1점과 3점) */
const pairText = (ends) => fill(T.labels.pair, { n: ends[0], k: ends[1] });

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createDframe(frame) {
  const { $, log } = frame;
  let selected = null; // 골라 둔 쟁반의 도미노(쟁반 번호)
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 하면 지운다
  let last = null; // 방금 한 일('put', 'flipped', 'back', 'swapped'). 판 아래의 한 줄을 고른다
  let drag = null; // 끌고 있는 도미노
  let draft = null; // 직접 만들기에서 만들던 판 { n, picks }
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const hasImpossible = (round) => ['target', 'big', 'made'].includes(round.mode);
  /** 기록 깨기 판(가장 큰 합, 가장 작은 합) */
  const isRecord = (round) => round.mode === 'record';
  const live = () => Boolean(frame.round) && !frame.round.done && !$('dframe-pad').hidden;

  /** "불가능해요"로 끝낸 안 되는 판(까닭을 창틀에 보인다): 'over' | 'under' | 'mod' | null */
  const shownReason = (round, solution) => {
    if (!round.done || !solution || solution.possible || round.answers.at(-1)?.answer !== 'impossible') return null;
    return ['over', 'under', 'mod'].includes(solution.reason) ? solution.reason : null;
  };

  /** 읽어 주는 이름 */
  const labelsFor = (board) => ({
    board: fill(T.labels.board, { n: board.n }),
    slot: (slot, ends) => (ends ? fill(T.labels['slot-full'], { no: slot + 1, face: pairText(ends) }) : fill(T.labels.slot, { no: slot + 1 })),
    tray: (domino) => fill(T.labels.domino, { face: pairText(domino) }),
  });

  const usedOf = (placed) => new Set(placed.filter((item) => item !== null).map((item) => item[0]));

  // ---- 판 ----
  function draw() {
    const { round, solution } = frame;
    const { board } = round;
    const playing = !round.done;
    if (!playing) selected = null;
    const reason = shownReason(round, solution);
    const placed = reason ? cornerPlacement(board, reason !== 'under') : round.placed;
    const corners = reason !== null || (round.toolOn && playing);
    drawFrame($('dframe-board'), {
      n: board.n,
      tray: board.tray,
      placed,
      corners,
      over: drag?.over ?? null,
      lifted: drag?.moved && drag.from === 'slot' ? drag.index : null,
      labels: labelsFor(board),
      onPress: playing ? pressSlot : undefined,
      onKey: playing ? tapSlot : undefined,
    });
    drawTray($('dframe-tray'), {
      tray: board.tray,
      used: usedOf(placed),
      selected,
      lifted: drag?.moved && drag.from === 'tray' ? drag.index : null,
      labels: labelsFor(board),
      onPress: playing ? pressTray : undefined,
      onKey: playing ? tapTray : undefined,
    });
    const counts = countsOf(board, placed);
    $('dframe-placed').textContent = String(placed.filter((item) => item !== null).length);
    $('dframe-need').textContent = String(countOf(board.n));
    $('dframe-target-line').hidden = board.target === null;
    $('dframe-target').textContent = board.target === null ? '' : String(board.target);
    $('dframe-best-line').hidden = !(isRecord(round) && round.best !== null);
    $('dframe-best-max').hidden = board.goal !== 'max';
    $('dframe-best-min').hidden = board.goal !== 'min';
    $('dframe-best').textContent = round.best === null ? '' : String(round.best);
    // 판 아래의 높이가 늘 같게(판이 줄었다 늘었다 하지 않게) 자리는 두고 글만 감춘다
    $('dframe-sum-line').classList.toggle('df-off', !corners);
    $('dframe-four-line').classList.toggle('df-off', !corners);
    $('dframe-all').textContent = String(counts.all);
    $('dframe-corner').textContent = String(counts.corner);
    $('dframe-four').textContent = String(counts.four);
    $('dframe-status').textContent = flash ?? statusOf(round, solution, reason);
    $('undo').disabled = !playing || round.past.length === 0;
    $('reset').disabled = !playing || round.past.length === 0;
    $('dframe-maybe').hidden = !hasImpossible(round);
    $('dframe-impossible').disabled = !playing;
    $('dframe-stop').hidden = !(playing && isRecord(round) && round.best !== null);
    // 도구: 모서리를 짚고 세 수를 적는다. 끝난 판에서는 누를 수 없다.
    $('dframe-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('dframe-tool').setAttribute('aria-pressed', String(round.toolOn && playing));
    $('dframe-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, solution, reason) {
    if (reason) return T.solution[`${reason}-note`];
    const { board, placed } = round;
    if (round.done) return solution?.possible ? T.status.done : T.status.end;
    const sum = equalSum(board, placed);
    if (sum !== null) return isDone(board, placed) ? T.status.done : fill(T.status.other, { k: sum });
    if (placed.every((item) => item !== null)) return T.status.full;
    if (selected !== null) return T.status.picked;
    if (last) return T.status[last];
    return T.status.start;
  }

  // ---- 도미노 놓기 ----
  /** 놓은 모습을 바꾼다. 앞 모습을 무르기에 적어 두고, 다 되었는지 본다 */
  function act(next, type, data) {
    const { round } = frame;
    round.past = [...round.past, copyPlaced(round.placed)];
    round.placed = next;
    round.moveCount += 1;
    if (type === 'flip') round.flipCount += 1;
    selected = null;
    flash = null;
    last = { put: 'put', flip: 'flipped', take: 'back', swap: 'swapped' }[type];
    frame.note(type, data);
    if (isDone(round.board, round.placed)) {
      arrive();
      return;
    }
    draw();
    frame.persist();
  }

  /** 쟁반의 도미노를 그 자리에 놓는다(다른 자리에 있었으면 옮기고, 그 자리의 도미노는 쟁반으로) */
  function put(index, slot) {
    const next = frame.round.placed.map((item) => (item !== null && item[0] === index ? null : item));
    next[slot] = [index, 0];
    act(next, 'put', { tray: index, slot });
  }

  function flip(slot) {
    const item = frame.round.placed[slot];
    if (item === null) return;
    const next = copyPlaced(frame.round.placed);
    next[slot] = [item[0], 1 - item[1]];
    act(next, 'flip', { slot });
  }

  function take(slot) {
    if (frame.round.placed[slot] === null) return;
    const next = copyPlaced(frame.round.placed);
    next[slot] = null;
    act(next, 'take', { slot });
  }

  function swap(from, to) {
    const next = copyPlaced(frame.round.placed);
    [next[from], next[to]] = [next[to], next[from]];
    act(next, 'swap', { from, to });
  }

  /** 쟁반의 도미노를 눌렀다: 골라 두거나 고른 것을 내려놓는다 */
  function tapTray(index) {
    if (!live()) return;
    selected = selected === index ? null : index;
    flash = null;
    draw();
  }

  /** 창틀의 자리를 눌렀다: 골라 둔 도미노를 놓거나, 놓인 도미노의 양쪽 끝을 바꾼다 */
  function tapSlot(slot) {
    if (!live()) return;
    if (selected !== null) {
      put(selected, slot);
      return;
    }
    if (frame.round.placed[slot] !== null) {
      flip(slot);
      return;
    }
    flash = T.status['need-pick'];
    draw();
  }

  // ---- 끌기 ----
  function slotAt(x, y) {
    const node = document.elementFromPoint(x, y)?.closest?.('[data-slot]');
    return node && $('dframe-board').contains(node) ? Number(node.getAttribute('data-slot')) : null;
  }

  function onMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_PX || !drag.domino) return;
      drag.moved = true;
      selected = null;
      drag.float = floatDomino(drag.domino);
      draw();
    }
    event.preventDefault();
    const y = event.clientY - drag.lift;
    drag.float.move(event.clientX, y);
    const over = slotAt(event.clientX, y);
    if (over !== drag.over) {
      drag.over = over;
      draw();
    }
  }

  function stopListening() {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
  }

  function onUp(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const done = drag;
    drag = null;
    stopListening();
    done.float?.drop();
    if (!live()) return;
    if (!done.moved) {
      if (done.from === 'tray') tapTray(done.index);
      else tapSlot(done.index);
      return;
    }
    const to = done.over;
    if (done.from === 'tray') {
      if (to === null) draw();
      else put(done.index, to);
      return;
    }
    if (to === null) take(done.index);
    else if (to === done.index) draw();
    else swap(done.index, to);
  }

  function onCancel(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const done = drag;
    drag = null;
    stopListening();
    done.float?.drop();
    if (frame.round) draw();
  }

  function grab(event, item) {
    if (!live() || drag) return;
    drag = { ...item, id: event.pointerId, x: event.clientX, y: event.clientY, lift: event.pointerType === 'touch' ? LIFT_PX : 0, moved: false, float: null, over: null };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  function pressTray(event, index) {
    grab(event, { from: 'tray', index, domino: frame.round.board.tray[index] });
  }

  function pressSlot(event, slot) {
    const item = frame.round.placed[slot];
    const domino = item === null ? null : item[1] === 0 ? frame.round.board.tray[item[0]] : [...frame.round.board.tray[item[0]]].reverse();
    grab(event, { from: 'slot', index: slot, domino });
  }

  function dropDrag() {
    if (!drag) return;
    drag.float?.drop();
    drag = null;
    stopListening();
  }

  /** 네 변이 같아졌다. 기록 깨기 판이 아니면 끝난다. 그 판은 가장 큰(작은) 합이면 끝나고, 아니면 더 크게(작게) 만들 수 있을지 묻는다 */
  function arrive() {
    const { round, solution } = frame;
    const sum = equalSum(round.board, round.placed);
    if (!isRecord(round)) {
      round.answers.push({ t: frame.stamp(), answer: `done:${sum}`, correct: true, guess: null });
      frame.note('answer', { answer: `done:${sum}`, correct: true });
      frame.finish('solved');
      return;
    }
    const max = round.board.goal === 'max';
    const before = round.best;
    round.completions.push(sum);
    const better = before === null || (max ? sum > before : sum < before);
    if (better) round.best = sum;
    const top = sum === solution.best;
    const guess = top ? null : 'not-best';
    round.answers.push({ t: frame.stamp(), answer: `done:${sum}`, correct: top, guess });
    frame.note('answer', { answer: `done:${sum}`, correct: top, guess });
    if (top) {
      frame.finish('solved');
      return;
    }
    // 틀렸다고 하지 않는다. 합을 말하고 더 크게(작게) 만들 수 있을지 묻는다. 가장 큰(작은) 합은 말하지 않는다.
    round.wrongCount += 1;
    draw();
    frame.persist();
    if (before !== null && sum === before) frame.say(fill(T.play.same, { k: sum }));
    else if (before !== null && better) frame.say(fill(T.play[max ? 'bigger-up' : 'smaller-up'], { k: sum }));
    else frame.say(fill(T.play[max ? 'bigger' : 'smaller'], { k: sum }));
  }

  /** 무르기: 마지막 한 번을 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.past.length === 0) return;
    round.placed = round.past.at(-1);
    round.past = round.past.slice(0, -1);
    round.undoCount += 1;
    selected = null;
    flash = null;
    last = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(되는 판이라는 말, 몇인 창문을 만들었다는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.past.length === 0) return;
    round.placed = startOf(round.board);
    round.past = [];
    round.resetCount += 1;
    selected = null;
    flash = null;
    last = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  /** "불가능해요". 되는 판이면 틀렸다고 하지 않고 되는 판이라는 사실만 말한다. 판은 그대로 이어진다. */
  function sayImpossible() {
    const { round, solution } = frame;
    if (!round || round.done || !hasImpossible(round)) return;
    dropDrag();
    selected = null;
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
    const key = round.moveCount === 0 ? 'possible-press-untried' : 'possible-press';
    frame.say(round.board.target === null ? T.play[key] : fill(T.play[`${key}-target`], { k: round.board.target }));
  }

  /** 기록 깨기 판에서 "여기까지 할래요": 지금까지 만든 것으로 판을 끝낸다. 이것도 끝까지 한 판이다 */
  function stop() {
    const { round } = frame;
    if (!round || round.done || !isRecord(round) || round.best === null) return;
    dropDrag();
    round.stopped = true;
    frame.note('stop-here', { best: round.best });
    frame.finish('solved');
  }

  // ---- 네 변 모두 더하기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = round.toolOn ? T.status.tool : null;
    frame.note('sum-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  /** 안 되는 판의 까닭: 변마다 정한 수이면 네 변을 더한 수, 모서리로 맞출 수 있는 끝 */
  function reasonLines(board, solution) {
    if (solution.reason === 'over' || solution.reason === 'under') {
      const total = trayPips(board);
      const need = 4 * board.target - total;
      const { low, high } = cornerRange(board);
      const edge = total + (solution.reason === 'over' ? high : low);
      return [fill(ending(T.right, 'reason-need', 4 * board.target), { k: board.target, n: 4 * board.target }), fill(T.right[`reason-${solution.reason}`], { total: edge, n: need })];
    }
    return [T.right[solution.reason === 'mod' ? 'reason-mod' : 'reason-tried']];
  }

  function rightLine(round, solution) {
    if (round.answers.at(-1)?.answer === 'impossible') {
      return [round.moveCount > 0 ? fill(T.right['impossible-tried'], { n: round.moveCount }) : T.right['impossible-untried'], ...reasonLines(round.board, solution)];
    }
    const max = round.board.goal === 'max';
    if (isRecord(round)) {
      if (round.stopped) return [fill(T.right[max ? 'stopped-max' : 'stopped-min'], { k: round.best })];
      const parts = [fill(T.right[max ? 'best-max' : 'best-min'], { k: solution.best })];
      if (round.completions.length > 1) parts.push(fill(T.right['first-was'], { n: round.completions[0] }));
      return parts;
    }
    const back = round.undoCount + round.resetCount;
    const k = equalSum(round.board, round.placed);
    const parts = [fill(T.right[back === 0 ? 'done-clean' : 'done-back'], { k, n: back })];
    if (['equal', 'made'].includes(round.mode)) parts.push(solution.sums.length === 1 ? fill(T.right.only, { k }) : T.right.others);
    if (round.impossibleCount > 0) parts.push(round.board.target === null ? T.right['after-press'] : fill(T.right['after-press-target'], { k: round.board.target }));
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 풀이: 되는 판은 한 가지 방법(합이 여럿이면 합마다 하나), 안 되는 판은 큰 쪽(작은 쪽)을 모두 모서리에 놓은 창틀 */
  function solutionPages(round, solution) {
    const { board } = round;
    const view = (placed, corners = false) => ({ n: board.n, tray: board.tray, placed, corners });
    if (!solution.possible) {
      const lines = reasonLines(board, solution);
      if (solution.reason === 'over' || solution.reason === 'under') {
        const card = frameCard(view(cornerPlacement(board, solution.reason === 'over'), true), T.solution[`${solution.reason}-note`], { big: true });
        return [{ say: [fill(T.solution.impossible, { k: board.target }), ...lines].join(' '), nodes: [rowOf([card])] }];
      }
      const nodes = solution.reason === 'mod' ? [rowOf([frameCard(view(cornerPlacement(board, true), true), T.solution['mod-note'], { big: true })])] : [];
      return [{ say: [T.solution['impossible-any'], ...lines].join(' '), nodes }];
    }
    if (isRecord(round)) {
      const k = solution.best;
      const say = fill(ending(T.solution, board.goal, k), { k });
      return [{ say, nodes: [rowOf([frameCard(view(solution.examples[k]), fill(T.solution.note, { k }), { big: true })])] }];
    }
    if (board.target === null && solution.sums.length > 1) {
      const cards = solution.sums.slice(0, 4).map((k) => frameCard(view(solution.examples[k]), fill(T.solution.note, { k })));
      return [{ say: T.solution.many, nodes: [rowOf(cards)] }];
    }
    const k = board.target ?? solution.sums[0];
    return [{ say: fill(T.solution.possible, { k }), nodes: [rowOf([frameCard(view(solution.examples[k]), fill(T.solution.note, { k }), { big: true })])] }];
  }

  /** "왜 그럴까?": 변마다 8을 만들려다 막힌다 → 네 변을 더하면 점 모두보다 크다 → 모서리를 두 번 센다 → 모서리를 맞춰도 늘 되지는 않는다 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const many = slide.figures.length >= 2;
        return [rowOf(slide.figures.map((item) => frameCard({ n: item.n, tray: item.tray, placed: item.placed, corners: item.tool === true }, item.note, many ? {} : { mid: true })))];
      },
    }));
  }

  // ---- 직접 만들기: 창틀의 크기를 고르고 도미노를 골라 담는다 ----
  const picksOk = (n, picks) => {
    if (!Array.isArray(picks) || picks.length > countOf(n) + MAX_EXTRA) return false;
    if (!picks.every((domino) => Array.isArray(domino) && domino.length === 2 && domino.every((pip) => count(pip) && pip <= MAX_PIP) && domino[0] <= domino[1])) return false;
    return picks.every((domino, index) => picks.findIndex((other) => sameDomino(other, domino)) === index);
  };

  function draftOk(saved) {
    return Boolean(saved) && typeof saved === 'object' && SIZES.includes(saved.n) && picksOk(saved.n, saved.picks);
  }

  const copyDraft = (from) => ({ n: from.n, picks: from.picks.map((domino) => [...domino]) });

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? copyDraft(saved) : copyDraft(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { n, picks } = draft;
    for (const button of $('dframe-make-size').querySelectorAll('[data-size]')) button.setAttribute('aria-pressed', String(Number(button.dataset.size) === n));
    $('dframe-make-need').textContent = fill(T.make.picked, { n: countOf(n) });
    $('dframe-make-count').textContent = fill(T.make.picked, { n: picks.length });
    $('dframe-make-clear').disabled = picks.length === 0;
    const buttons = dominoesUpTo(MAX_PIP).map((domino) => {
      const picked = picks.some((item) => sameDomino(item, domino));
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `df-piece pick${picked ? ' selected' : ''}`;
      button.setAttribute('aria-pressed', String(picked));
      button.setAttribute('aria-label', fill(T.labels.domino, { face: pairText(domino) }));
      button.append(dominoPicture(domino, 40));
      button.addEventListener('click', () => tapPick(domino));
      return button;
    });
    $('dframe-make-picker').replaceChildren(...buttons);
    $('dframe-make-result').textContent = made ? made.line : '';
    $('dframe-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('dframe-make-play').disabled = madeBoard() === null;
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

  /** 도미노를 눌렀다: 골라 담거나 뺀다 */
  function tapPick(domino) {
    const picked = draft.picks.some((item) => sameDomino(item, domino));
    if (!picked && draft.picks.length >= countOf(draft.n) + MAX_EXTRA) {
      frame.talkers.make.say(fill(T.make.many, { n: countOf(draft.n) + MAX_EXTRA }));
      return;
    }
    const picks = picked ? draft.picks.filter((item) => !sameDomino(item, domino)) : [...draft.picks, [...domino]];
    changeDraft({ n: draft.n, picks });
  }

  /** 창틀의 크기를 바꾼다. 고른 도미노가 넘치면 나중에 고른 것부터 뺀다 */
  function setSize(n) {
    if (!SIZES.includes(n) || n === draft.n) return;
    changeDraft({ n, picks: draft.picks.slice(0, countOf(n) + MAX_EXTRA) });
  }

  /** 아이가 만든 판을 풀이 프로그램으로 따져서 알려 준다. 되면 만들 수 있는 합과 한 가지 방법, 안 되면 까닭이 보이는지 말한다 */
  function solveDraft() {
    const board = madeBoard();
    if (!board) {
      made = { line: fill(T.make.few, { n: countOf(draft.n) }), node: null };
      drawMake();
      frame.talkers.make.say(made.line);
      return;
    }
    const result = solveOnce(board);
    const view = (placed, corners = false) => ({ n: board.n, tray: board.tray, placed, corners });
    if (result.possible) {
      const k = result.sums[0];
      made = { line: fill(T.make.possible, { face: result.sums.join(', ') }), node: frameCard(view(result.examples[k]), fill(T.make['picture-possible'], { k })) };
    } else if (result.reason === 'mod') {
      made = { line: T.make.mod, node: frameCard(view(cornerPlacement(board, true), true), T.make['picture-none']) };
    } else {
      made = { line: T.make.tried, node: null };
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
      solution: { possible: result.possible, sums: result.sums, best: result.best, reason: result.reason },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 도미노가 창틀에 모자라면 null */
  function madeBoard() {
    if (!draft || draft.picks.length < countOf(draft.n) || !picksOk(draft.n, draft.picks)) return null;
    return madeOf(draft);
  }

  function playDraft() {
    const board = madeBoard();
    if (!board) {
      frame.talkers.make.say(fill(T.make.few, { n: countOf(draft.n) }));
      return;
    }
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('dframe-impossible').addEventListener('click', sayImpossible);
  $('dframe-stop').addEventListener('click', stop);
  $('dframe-tool').addEventListener('click', toggleTool);
  for (const button of $('dframe-make-size').querySelectorAll('[data-size]')) button.addEventListener('click', () => setSize(Number(button.dataset.size)));
  $('dframe-make-clear').addEventListener('click', () => changeDraft({ n: draft.n, picks: [] }));
  $('dframe-make-solve').addEventListener('click', solveDraft);
  $('dframe-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 창틀의 크기, 쟁반의 도미노, 정한 수, 무엇을 찾는가, 미리 놓은 모습
      placed: startOf(board), // 도미노 자리마다 놓인 것([쟁반 번호, 뒤집음] 또는 null)
      past: [], // 무르기로 돌아갈 앞의 모습들
      moveCount: 0, // 놓고 옮기고 뒤집고 뺀 수(무르기 전의 것까지 모두)
      flipCount: 0,
      undoCount: 0,
      resetCount: 0,
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요", 기록 깨기 판에서 가장 큰(작은) 합이 아닌 창문)
      toolOn: false, // 지금 "네 변 모두 더하기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
      best: null, // 기록 깨기 판에서 지금까지 만든 가장 큰(작은) 합
      completions: [], // 기록 깨기 판에서 네 변이 같은 창문을 만들 때마다의 합
      stopped: false, // "여기까지 할래요"로 끝냈는가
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
    padId: 'dframe-pad',
    makeId: 'make-dframe',
    // 규칙 글이 두 줄이라 판 위에 두면 창틀이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 창틀을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-dframe-sample', blank: 'home-dframe-blank', ask: 'home-dframe-ask', play: 'home-dframe-play', pick: 'home-dframe-pick', make: 'home-dframe-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      if (!placedOk(saved.board, saved.placed) || !Array.isArray(saved.past) || !saved.past.every((item) => placedOk(saved.board, item))) return false;
      if (![saved.moveCount, saved.flipCount, saved.undoCount, saved.resetCount, saved.impossibleCount, saved.wrongCount, saved.toolCount].every(count)) return false;
      if (!(saved.best === null || count(saved.best)) || !Array.isArray(saved.completions) || !saved.completions.every(count)) return false;
      return [saved.toolOn, saved.toolShown, saved.stopped].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('dframe-board').hidden = !on;
      $('dframe-count').hidden = !on;
      $('dframe-tool').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      dropDrag();
      selected = null;
      flash = null;
      last = null;
    },
    draw,
    ended() {
      dropDrag();
      selected = null;
      flash = null;
    },
    ruleLine(round) {
      const { board } = round;
      if (round.mode === 'equal') return `${T.rules.move} ${T.asks.equal}`;
      if (round.mode === 'record') return `${T.rules.move} ${T.asks[board.goal]}`;
      if (round.mode === 'made') return `${T.rules.move} ${T.asks.made}`;
      if (round.mode === 'choose') return `${T.rules.move} ${fill(T.asks.choose, { n: board.tray.length, k: board.target })}`;
      return `${T.rules.move} ${fill(T.asks.target, { k: board.target })}`;
    },
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.moveCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { placed: copyPlaced(round.placed), selected, toolOn: round.toolOn, best: round.best, sum: equalSum(round.board, round.placed) };
    },
    /** 이 판보다 작은 판: 점이 작은 도미노, 고를 도미노가 적은 판, 한 칸 작은 창틀(안 되는 판에서는 같은 까닭으로 안 되는 작은 판도) */
    smaller: (round, turn) => smallerDframe({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, sums: solution.sums, best: solution.best, reason: solution.reason },
        // 질문 힌트와 "네 변 모두 더하기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 모습
        placed: copyPlaced(round.placed),
        sum: equalSum(round.board, round.placed),
        completions: round.completions,
        best: round.best,
        reachedBest: isRecord(round) && round.best !== null && round.stopped !== true && round.best === solution.best,
        stopped: round.stopped === true,
        moveCount: round.moveCount,
        flipCount: round.flipCount,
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
    /** 글자판: 도미노 자리와 쟁반의 도미노는 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다). Escape는 골라 둔 도미노를 내려놓는다 */
    onKey(event) {
      if ($('dframe-pad').hidden || event.key !== 'Escape' || selected === null) return;
      selected = null;
      draw();
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      const placed = startOf(board);
      drawFrame(root, { n: board.n, tray: board.tray, placed, sums: false, small: true });
    },
    drawBlank(root) {
      drawFrame(root, { n: 3, tray: [], placed: emptyPlaced({ n: 3 }), sums: false, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 모습 */
    drawResume(root, saved) {
      const { board } = saved;
      const placed = placedOk(board, saved.placed) ? saved.placed : startOf(board);
      drawFrame(root, { n: board.n, tray: board.tray, placed, sums: false, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawFrame(root, { n: 3, tray: [], placed: emptyPlaced({ n: 3 }), sums: false, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      const placed = startOf(board);
      drawFrame(root, { n: board.n, tray: board.tray, placed, sums: false, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
    /** 가장 좋은 기록(공책에 저절로 남는다). 기록 깨기 판에서 한 번도 네 변이 같은 창문을 만들지 않았으면 null. 가장 큰 합 판은 클수록, 가장 작은 합 판은 작을수록 좋은 기록이다 */
    bestOf: (round) => (!isRecord(round) || round.best === null ? null : { value: round.board.goal === 'max' ? round.best : -round.best, name: fill(T.notebook.best, { k: round.best }) }),
  };
}
