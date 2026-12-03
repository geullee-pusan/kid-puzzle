// 어림 수수께끼: 판 화면에서 이 형식이 맡는 부분(수수께끼를 차례로 내기, 고르기, 고르면 컴퓨터가 실험해 보이기, 실험 앞뒤로 더 해 보기,
// 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/guessbig.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판의 갈래(mode)는 판이 정한다(board.kind): fence(울타리 옮기기), fold(반으로 접기), time(백만 초), twice(두 배씩 늘면), mix(섞어서), made(직접 만든 판).
// 한 판은 수수께끼 둘을 차례로 푼다. 아이는 오른쪽 칸의 단추로 고른다. 고르면 판에 컴퓨터가 해 본 실험(그림과 사실)이 나온다.
// 고른 것이 답과 다르면 맞다 틀리다 하지 않고, 고른 것을 해 본 실험과 사실, "다른 것도 골라 볼 수 있어요"만 말한다. 다시 고를 수 있다.
// 답과 같으면 실험을 물은 곳까지 해 보이고 "다음 수수께끼" 단추가 나온다(스스로 넘어가지 않는다). 마지막 수수께끼의 답을 고르면 판이 끝난다.
// 실험은 한 번 펼친 뒤에는 오른쪽 칸의 단추(한 번 더 접기, 다음 칸 …)로 앞뒤로 더 해 볼 수 있다. 무르기와 처음으로는 쓰지 않는다. 도구 단추는 없다.
import T from '../content/guessbig.json';
import { LADDER, MAKE_FIRST, MAKE_KINDS, MAKE_LEVEL, MAKE_RANGES, TOP_LEVEL, factsAt, generateBoard, madeAnswer, madeBoard, madeRaw, nextSeed, rungOf } from '../core/guessbig-ladder.js';
import { BOARD_KINDS, FIELDS, GROUPS, LANDMARKS, TIME_STEPS, askedStep, cellsOf, checkBoard, copyBoard, fenceAt, passedOf, readOf, solve as solveBoard, stepFor, stepRange, thicknessOf } from '../core/guessbig.js';
import { whyUnlocked } from '../core/level.js';
import { smallerGuessbig } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { card, detached, drawBoard, drawMini, figureNode, tableNode } from '../ui/guessbig-board.js';

const FORMAT = 'guessbig';

const count = (value) => Number.isInteger(value) && value >= 0;
/** 실험 단추가 한 번에 가는 걸음: 접기는 다섯 번, 쌀알은 여덟 칸, 연잎은 닷새 */
const LEAP = { fold: 5, grain: 8, lily: 5 };

/** 큰 수를 읽는 꼴: 400만 8. 만, 억, 조, 경으로 끝나면 뒤에 오는 말과 띄운다 */
export function reading(value) {
  const parts = readOf(value);
  const text = parts.map((part) => `${part.text}${T.groupUnits[part.at]}`).join(' ');
  return parts.at(-1).at > 0 ? `${text} ` : text;
}

/** 대본의 다른 표에서 찾는 낱말 */
const wordOf = ([table, key]) => T[table][key];

/** 사실 한 줄: 수는 그대로, 큰 수는 네 자리씩 끊어 읽고, 낱말은 대본의 표에서 */
export function factText(part) {
  const values = { ...(part.values ?? {}) };
  for (const [name, value] of Object.entries(part.big ?? {})) values[name] = reading(value);
  for (const [name, word] of Object.entries(part.words ?? {})) values[name] = wordOf(word);
  return fill(T.facts[part.key], values);
}

/** 물음 글 */
export function questionText(item) {
  if (item.kind === 'fence') return fill(T.asks.fence, { no: reading(item.side), n: item.move });
  if (item.kind === 'fold') return fill(T.asks.fold, { n: item.folds });
  if (item.kind === 'time') return fill(T.asks[`time-${item.story}`], { face: T.powers[item.power] });
  if (item.kind === 'grain') return item.ask === 'cell' ? fill(T.asks['grain-cell'], { n: item.cell }) : fill(T.asks['grain-row'], { face: T.groupNames[GROUPS[item.over]] });
  return fill(T.asks[`lily-${item.ask}`], { n: item.days });
}

/** 고를 것의 글 */
export function choiceText(item, choice) {
  if (item.kind === 'fence') return fill(T.choices.fence, { face: reading(choice) });
  if (item.kind === 'fold') return T.landmarks[choice];
  if (item.kind === 'time') return T.bins[choice];
  if (item.kind === 'grain') return item.ask === 'cell' ? T.groups[choice] : T.rows[choice];
  return fill(T.choices.day, { n: choice });
}

/** 실험 그림의 값: 그 단계에서 */
export function figureOf(item, step) {
  if (item.kind === 'fence') {
    return { kind: 'fence', aria: factsAt(item, step).map(factText).join(' '), old: T.labels['fence-old'], new: T.labels['fence-new'], piece: T.labels['fence-piece'] };
  }
  if (item.kind === 'fold') {
    const passed = passedOf(step);
    return {
      kind: 'fold',
      aria: factsAt(item, step).map(factText).join(' '),
      marks: LANDMARKS.map((key) => ({ name: T.marks[key], passed: passed.includes(key) })),
      passedCount: passed.length,
      passedLabel: T.labels.passed,
      stack: fill(T.labels.stack, { n: step }),
      here: T.labels.here,
    };
  }
  if (item.kind === 'time') return { kind: 'time', aria: factsAt(item, step).map(factText).join(' '), units: TIME_STEPS.map((unit) => T.timeUnits[unit]), at: step };
  if (item.kind === 'grain') return { kind: 'grain', aria: fill(T.labels.cell, { n: step }), filled: step, here: step, tiny: false };
  const cells = Number(cellsOf(item.days, step));
  return { kind: 'lily', aria: fill(T.labels.pond, { n: step }), filled: cells, here: 0, tiny: cells === 0 };
}

/** 실험 칸의 값: 이름, 그림, 사실 줄 */
export function panelOf(item, step) {
  return { label: T.labels.try, figure: figureOf(item, step), lines: factsAt(item, step).map(factText) };
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createGuessbig(frame) {
  const { $, log } = frame;
  let draft = null; // 직접 만들기에서 만들던 값 { kind, n }
  let asked = null; // 직접 만들기에서 선생님이 실험한 것(값을 고치면 지운다)

  function ruleLine(round) {
    const many = round.board.items.length;
    return many > 1 ? fill(T.rules.many, { n: many }) : T.rules.one;
  }

  /** 판의 그림 값 */
  function boardView(round) {
    const { board, at } = round;
    const item = board.items[at];
    const last = round.picks[at].at(-1);
    const step = round.steps[at];
    return {
      dots: board.items.map((_, index) => ({
        state: `${round.solved[index] ? 'done' : 'todo'}${index === at ? ' here' : ''}`,
        label: fill(T.labels.nth, { no: T.ordinals[index] }),
      })),
      title: board.items.length > 1 ? fill(T.labels.nth, { no: T.ordinals[at] }) : '',
      question: questionText(item),
      picked: last === undefined ? '' : fill(T.labels.picked, { face: choiceText(item, last) }),
      options: null,
      panel: step === null ? null : panelOf(item, step),
    };
  }

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const item = board.items[round.at];
    const solvedNow = round.solved[round.at];
    const playing = !round.done;
    drawBoard($('guessbig-board'), boardView(round));

    // 판 아래: 할 일 한 줄과 몇째 수수께끼인지
    const status = round.done ? 'done' : solvedNow ? 'next' : round.picks[round.at].length > 0 ? 'again' : 'pick';
    $('guessbig-status').textContent = T.status[status];
    $('guessbig-at').textContent = String(round.at + 1);
    $('guessbig-total').textContent = String(board.items.length);

    // 오른쪽 칸: 고를 것(단추는 고를 것이 바뀌면 새로 만든다)
    const answer = frame.solution.answers[round.at];
    const buttons = item.options.map((choice, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn huge gb-choice';
      button.dataset.choice = String(index);
      const text = choiceText(item, choice);
      button.textContent = text;
      const tried = round.picks[round.at].includes(choice);
      const chosen = solvedNow && choice === answer;
      if (tried && !chosen) {
        button.classList.add('tried');
        button.setAttribute('aria-label', `${text}, ${T.labels.tried}`);
      }
      button.setAttribute('aria-pressed', String(chosen));
      button.disabled = !playing || solvedNow;
      return button;
    });
    $('guessbig-choices').replaceChildren(...buttons);

    // 실험 단추: 실험을 펼친 뒤에만. 끝난 판에서는 누를 수 없다
    const step = round.steps[round.at];
    $('guessbig-try').hidden = step === null;
    if (step !== null) {
      const [low, high] = stepRange(item);
      const labels = T.steps[item.kind];
      $('guessbig-back').textContent = labels.back;
      $('guessbig-step').textContent = labels.step;
      $('guessbig-leap').textContent = labels.leap ?? '';
      $('guessbig-leap').hidden = !labels.leap;
      $('guessbig-back').disabled = !playing || step <= low;
      $('guessbig-step').disabled = !playing || step >= high;
      $('guessbig-leap').disabled = !playing || step >= high;
    }
    $('guessbig-next').hidden = !(playing && solvedNow && round.at < board.items.length - 1);
    frame.showWhy();
  }

  /** 실험이 판 칸 밖에 있으면 보이게 판을 굴린다 */
  function showPanel() {
    $('guessbig-board').querySelector('.gb-panel')?.scrollIntoView?.({ block: 'nearest' });
  }

  // ---- 고르기 ----
  function choose(index) {
    const { round, solution } = frame;
    if (!round || round.done) return;
    const { at } = round;
    if (round.solved[at]) return;
    const item = round.board.items[at];
    const choice = item.options[index];
    if (choice === undefined) return;
    const right = choice === solution.answers[at];
    round.picks[at].push(choice);
    round.steps[at] = stepFor(item, choice);
    round.moveCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `${at}:${choice}`, correct: right, guess: null });
    frame.note('pick', { at, choice, right, step: round.steps[at] });
    const facts = factsAt(item, round.steps[at]).map(factText);
    if (!right) {
      round.wrongCount += 1;
      draw();
      frame.persist();
      showPanel();
      frame.say([...facts, T.play.again].join(' '));
      return;
    }
    round.solved[at] = true;
    if (round.solved.every(Boolean)) {
      frame.finish('solved');
      showPanel();
      return;
    }
    draw();
    frame.persist();
    showPanel();
    frame.say([...facts, T.right[item.kind]].join(' '));
    $('guessbig-next').focus();
  }

  /** 실험 단추: 앞뒤로 한 걸음(또는 여러 걸음). 말은 하지 않고 판의 사실 줄만 바뀐다 */
  function move(delta) {
    const { round } = frame;
    if (!round || round.done) return;
    const step = round.steps[round.at];
    if (step === null) return;
    const [low, high] = stepRange(round.board.items[round.at]);
    const next = Math.max(low, Math.min(high, step + delta));
    if (next === step) return;
    round.steps[round.at] = next;
    round.stepCount += 1;
    frame.note('step', { at: round.at, step: next });
    draw();
    frame.persist();
    showPanel();
  }

  /** "다음 수수께끼" */
  function next() {
    const { round } = frame;
    if (!round || round.done || !round.solved[round.at] || round.at >= round.board.items.length - 1) return;
    round.at += 1;
    frame.note('next', { at: round.at });
    draw();
    frame.persist();
    frame.say(`${T.play.next} ${questionText(round.board.items[round.at])}`);
  }

  // ---- 끝났을 때 하는 말 ----
  function whyJustOpened(round) {
    const records = frame.records();
    return whyUnlocked(records, FORMAT) && !whyUnlocked(records.filter((record) => record.id !== round.id), FORMAT);
  }

  function rightLine(round) {
    const item = round.board.items[round.at];
    const step = round.steps[round.at] ?? askedStep(item);
    const parts = factsAt(item, step).map(factText);
    if (round.board.items.length > 1) parts.push(fill(T.right.done, { n: round.board.items.length }));
    if (!round.side && whyJustOpened(round)) parts.push(T.right['why-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  /** 물음과 고를 것(답에 표시)을 그린 것 */
  function sheetBoard(root, { item, mark }) {
    drawBoard(root, {
      dots: [],
      title: '',
      question: questionText(item),
      picked: '',
      options: { label: T.labels.options, chips: item.options.map((choice) => ({ text: choiceText(item, choice), mark: choice === mark ? T.labels.teacher : '' })) },
      panel: null,
    });
    root.classList.add('card');
  }

  function solutionPages(round, solution) {
    return round.board.items.map((item, at) => {
      const step = askedStep(item);
      const answer = solution.answers[at];
      const line = fill(T.solution.answer, { no: T.ordinals[at], face: choiceText(item, answer) });
      const facts = factsAt(item, step).map(factText);
      return { say: [T.solution.say, ...facts].join(' '), nodes: [card([detached(sheetBoard, { item, mark: answer })], line), card([figureNode(figureOf(item, step))], facts.join(' '))] };
    });
  }

  /** "왜 그럴까?"의 그림 하나 */
  function whyFigure(figure) {
    if (figure.folds) {
      const rows = figure.folds.map((folds) => {
        const thick = thicknessOf(folds);
        return [fill(T.whyTable.folds, { n: folds }), fill(T.whyTable.sheets, { face: reading(2n ** BigInt(folds)) }), fill(T.whyTable.thick, { face: reading(thick.value), no: T.units[thick.unit] })];
      });
      return card([tableNode(T.whyTable.foldHead, rows)], figure.note);
    }
    if (figure.cells) {
      const rows = figure.cells.map((cell) => [fill(T.whyTable.cells, { n: cell }), fill(T.whyTable.grains, { face: reading(2n ** BigInt(cell - 1)) })]);
      return card([tableNode(T.whyTable.grainHead, rows)], figure.note);
    }
    if (figure.pond) {
      const item = { kind: 'lily', days: figure.pond, ask: 'half' };
      const nodes = figure.days.map((day) => {
        const box = document.createElement('div');
        box.className = 'gb-pond-day';
        box.append(figureNode(figureOf(item, day)));
        const note = document.createElement('p');
        note.className = 'gb-pond-note';
        note.textContent = fill(T.whyTable.pond, { n: day, k: Number(cellsOf(figure.pond, day)) });
        box.append(note);
        return box;
      });
      return card(nodes, figure.note);
    }
    if (figure.fences) {
      // 그림 하나(모서리의 조각)와, 밭마다 옮기기 전과 뒤의 울타리를 적은 표
      const rows = figure.fences.map((side) => {
        const fence = fenceAt(side, figure.move);
        return [fence.side, fence.before, fence.after, fence.extra].map((value) => fill(T.choices.fence, { face: reading(value) }));
      });
      const picture = figureNode(figureOf({ kind: 'fence', side: figure.fences[0], move: figure.move }, FIELDS.indexOf(figure.fences[0])));
      return card([picture, tableNode(T.whyTable.fenceHead, rows)], figure.note);
    }
    return card([tableNode(T.whyTable.roundHead, figure.rounding.map((row) => [row.what, row.ours, row.closer]))], figure.note);
  }

  /** "왜 그럴까?": 접을 때마다 두 배 → 칸마다 두 배 → 연잎은 거꾸로 → 울타리는 모서리만 → 이름(끝 장) */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return slide.figures.map(whyFigure);
      },
    }));
  }

  // ---- 직접 만들기: 수수께끼의 종류와 수를 고른다. 선생님이 실험해서 말하거나, 아이가 맞혀 본다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && madeRaw(saved)) return { kind: saved.kind, n: saved.n };
    return { ...MAKE_FIRST };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    asked = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  /** 고른 수를 글로 */
  function draftValue() {
    const { kind, n } = draft;
    if (kind === 'fence') return fill(T.make.values.fence, { face: reading(FIELDS[n]) });
    if (kind === 'time') return fill(T.make.values.time, { face: T.powers[n] });
    return fill(T.make.values[kind], { n });
  }

  function drawMake() {
    const [low, high] = MAKE_RANGES[draft.kind];
    const at = MAKE_KINDS.indexOf(draft.kind);
    $('guessbig-make-kind').textContent = T.kinds[draft.kind];
    $('guessbig-make-n').textContent = draftValue();
    $('guessbig-make-kind-less').disabled = at <= 0;
    $('guessbig-make-kind-more').disabled = at >= MAKE_KINDS.length - 1;
    $('guessbig-make-n-less').disabled = draft.n <= low;
    $('guessbig-make-n-more').disabled = draft.n >= high;
    $('guessbig-make-n-less10').disabled = draft.n <= low;
    $('guessbig-make-n-more10').disabled = draft.n >= high;
    const raw = madeRaw(draft);
    const board = madeBoard(draft);
    const item = board ? board.items[0] : { ...raw, options: [] };
    // 선생님이 실험한 뒤에는 고른 것의 표시와 실험을 함께 그린다
    drawBoard($('guessbig-make-board'), {
      dots: [],
      title: '',
      question: questionText(raw),
      picked: '',
      options: board ? { label: T.labels.options, chips: item.options.map((choice) => ({ text: choiceText(item, choice), mark: asked && choice === asked.answer ? T.labels.teacher : '' })) } : null,
      panel: asked ? panelOf(raw, asked.step) : null,
    });
    $('guessbig-make-board').classList.add('card');
    $('guessbig-make-result').textContent = asked ? asked.line : '';
    $('guessbig-make-play').disabled = board === null;
  }

  function changeDraft(next) {
    const [low, high] = MAKE_RANGES[next.kind];
    const fixed = { kind: next.kind, n: Math.min(high, Math.max(low, next.n)) };
    if (!madeRaw(fixed) || (fixed.kind === draft.kind && fixed.n === draft.n)) return;
    const had = asked !== null;
    draft = fixed;
    asked = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (had) frame.talkers.make.say(T.make.changed);
  }

  /** 종류를 바꾸면 수는 그 종류의 범위 안으로 맞춘다 */
  function changeKind(step) {
    const at = MAKE_KINDS.indexOf(draft.kind) + step;
    if (at < 0 || at >= MAKE_KINDS.length) return;
    changeDraft({ kind: MAKE_KINDS[at], n: draft.n });
  }

  /** 다 만든 판(해 보기와 공책에 남기기에 쓴다). 맞혀 볼 수 없는 수면 null */
  function madeNow() {
    return draft ? madeBoard(draft) : null;
  }

  /** 선생님이 실험한다. 무엇을 말할지는 src/core/guessbig-ladder.js의 madeAnswer가 정한다(테스트가 같은 함수를 부른다) */
  function solveDraft() {
    const result = madeAnswer(draft);
    if (!result) return;
    const line = result.parts.map(factText).join(' ');
    asked = { line, answer: result.answer, step: result.step };
    drawMake();
    const board = madeNow();
    const now = new Date().toISOString();
    log.saveRecord({ kind: 'made', v: 1, id: log.newId('m'), format: FORMAT, startedAt: now, endedAt: now, board: board ?? { kind: 'made', items: [] }, solution: { possible: result.answer !== null, answers: [result.answer], draft: { ...draft } } });
    log.flush();
    frame.talkers.make.say(line);
  }

  function playDraft() {
    const board = madeNow();
    if (!board) return;
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('guessbig-choices').addEventListener('click', (event) => {
    const button = event.target.closest?.('button[data-choice]');
    if (button) choose(Number(button.dataset.choice));
  });
  $('guessbig-back').addEventListener('click', () => move(-1));
  $('guessbig-step').addEventListener('click', () => move(1));
  $('guessbig-leap').addEventListener('click', () => move(LEAP[frame.round?.board.items[frame.round.at].kind] ?? 1));
  $('guessbig-next').addEventListener('click', next);
  $('guessbig-make-kind-less').addEventListener('click', () => changeKind(-1));
  $('guessbig-make-kind-more').addEventListener('click', () => changeKind(1));
  $('guessbig-make-n-less').addEventListener('click', () => changeDraft({ ...draft, n: draft.n - 1 }));
  $('guessbig-make-n-more').addEventListener('click', () => changeDraft({ ...draft, n: draft.n + 1 }));
  $('guessbig-make-n-less10').addEventListener('click', () => changeDraft({ ...draft, n: draft.n - 10 }));
  $('guessbig-make-n-more10').addEventListener('click', () => changeDraft({ ...draft, n: draft.n + 10 }));
  $('guessbig-make-solve').addEventListener('click', solveDraft);
  $('guessbig-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ board }) {
    const start = copyBoard(board);
    return {
      mode: start.kind,
      board: start, // 판: 수수께끼들
      at: 0, // 지금 푸는 수수께끼(0부터)
      picks: start.items.map(() => []), // 수수께끼마다 고른 것의 차례
      solved: start.items.map(() => false), // 수수께끼마다 답과 같은 것을 골랐는가
      steps: start.items.map(() => null), // 수수께끼마다 실험의 지금 단계(고르기 전에는 null)
      wrongCount: 0, // 답과 다른 것을 고른 수
      moveCount: 0, // 고른 수
      stepCount: 0, // 실험 단추를 누른 수
    };
  }

  /** 기기에 적어 둔 하던 판이 쓸 수 있는 값인가 */
  function validSaved(saved) {
    const { board } = saved;
    if (checkBoard(board) !== null || !BOARD_KINDS.includes(board.kind) || saved.mode !== board.kind) return false;
    const many = board.items.length;
    if (!Number.isInteger(saved.at) || saved.at < 0 || saved.at >= many) return false;
    for (const key of ['picks', 'solved', 'steps']) if (!Array.isArray(saved[key]) || saved[key].length !== many) return false;
    const fair = board.items.every((item, index) => {
      const picks = saved.picks[index];
      if (!Array.isArray(picks) || !picks.every((choice) => item.options.includes(choice))) return false;
      const step = saved.steps[index];
      if (step === null) return picks.length === 0;
      const [low, high] = stepRange(item);
      return Number.isInteger(step) && step >= low && step <= high && picks.length > 0;
    });
    if (!fair || !saved.solved.every((value) => typeof value === 'boolean')) return false;
    // 앞의 수수께끼는 다 풀었고, 뒤의 것은 아직 고르지 않았다. 하던 판은 다 풀지 않았다
    if (!saved.solved.slice(0, saved.at).every(Boolean) || saved.picks.slice(saved.at + 1).some((list) => list.length > 0) || saved.solved.every(Boolean)) return false;
    const answers = solveBoard(board).answers;
    if (!saved.solved.every((value, index) => value === saved.picks[index].includes(answers[index]))) return false;
    return [saved.wrongCount, saved.moveCount, saved.stepCount].every(count);
  }

  /** 작은 그림의 값: 수수께끼마다 종류와 수 */
  function miniOf(board, solved = null) {
    return { cards: board.items.map(miniLines), done: solved ?? board.items.map(() => false) };
  }

  function miniLines(item) {
    let line;
    if (item.kind === 'fence') line = fill(T.mini.fence, { face: reading(item.side) });
    else if (item.kind === 'fold') line = fill(T.mini.fold, { n: item.folds });
    else if (item.kind === 'time') line = fill(T.mini.time, { face: T.powers[item.power] });
    else if (item.kind === 'grain') line = item.ask === 'cell' ? fill(T.mini['grain-cell'], { n: item.cell }) : fill(T.mini['grain-row'], { face: T.groupNames[GROUPS[item.over]] });
    else line = fill(T.mini.lily, { n: item.days });
    return [T.kinds[item.kind], line.trim()];
  }

  const drawBlank = (root) => drawMini(root, { cards: [[T.kinds[MAKE_FIRST.kind], T.mini.ask]] });

  return {
    id: FORMAT,
    T,
    padId: 'guessbig-pad',
    makeId: 'make-guessbig',
    // 판이 위아래로 길다(물음, 고른 것, 실험 그림과 사실). 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-guessbig-sample', blank: 'home-guessbig-blank', ask: 'home-guessbig-ask', play: 'home-guessbig-play', pick: 'home-guessbig-pick', make: 'home-guessbig-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveBoard(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      try {
        return validSaved(saved);
      } catch {
        return false;
      }
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글)을 보이거나 감춘다. 무르기와 처음으로는 쓰지 않는다 */
    showParts(on) {
      $('guessbig-board').hidden = !on;
      $('guessbig-count').hidden = !on;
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
    touched: (round) => round.moveCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view: (round) => ({ mode: round.mode, at: round.at, picks: round.picks[round.at].slice(), step: round.steps[round.at] }),
    /** 이 판보다 작은 판: 지금 푸는 수수께끼를 수를 줄인 것 */
    smaller: (round, turn) => smallerGuessbig({ mode: round.mode, board: round.board, at: round.at }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution,
        moveCount: round.moveCount,
        wrongCount: round.wrongCount,
        stepCount: round.stepCount,
        hintsOpened: round.hintsOpened,
        // 수수께끼마다: 종류, 답, 처음 고른 것, 고른 횟수, 풀었는가, 떠날 때의 실험 단계
        items: round.board.items.map((item, at) => ({ kind: item.kind, answer: solution.answers[at], first: round.picks[at][0] ?? null, tries: round.picks[at].length, solved: round.solved[at], step: round.steps[at] })),
        at: round.at,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo() {},
    reset() {},
    /** 글자판: 1, 2, 3, 4는 그 차례의 고를 것, 왼쪽과 오른쪽 화살표는 실험 한 걸음, Enter는 "다음 수수께끼" */
    onKey(event) {
      const { round } = frame;
      if (!round || round.done) return;
      const index = Number(event.key) - 1;
      const item = round.board.items[round.at];
      if (Number.isInteger(index) && index >= 0 && index < item.options.length) {
        event.preventDefault();
        choose(index);
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
      } else if (event.key === 'Enter' && !$('guessbig-next').hidden && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        next();
      }
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawMini(root, miniOf(board));
    },
    drawBlank,
    /** 하던 판과 공책의 그림 */
    drawResume(root, saved) {
      if (!saved.board || !Array.isArray(saved.board.items) || saved.board.items.length === 0) {
        drawBlank(root);
        return;
      }
      drawMini(root, miniOf(saved.board, Array.isArray(saved.solved) ? saved.solved : null));
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBlank(root);
        return;
      }
      drawMini(root, miniOf(generateBoard(entry.level, entry.picture.seed).board));
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard: madeNow,
  };
}

