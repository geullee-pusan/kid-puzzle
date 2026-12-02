// 백을 넘으면 끝: 판 화면에서 이 형식이 맡는 부분(손으로 하기의 굴리기와 그대로, 열 배, 규칙 견주기의 짐작과 컴퓨터에게 해 보게 하기,
// 내 규칙 만들기, 남은 횟수로 따져 보기, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/hundred.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판의 종류(mode)는 판이 정한다(src/core/hundred-ladder.js의 modeOf).
//   play    손으로 하기. 굴리기를 누르고, 다음을 굴리기 전에 그대로와 열 배 가운데 고른다. 정한 번을 다 굴리거나 넘으면 끝난다.
//           고른 것은 바꿀 수 없다. 끝나면 합과 목표까지 남은 수(또는 넘었다는 것)를 사실로만 말한다
//   simple, cap, keep  규칙 견주기. 가장 많이 모을 것 같은 규칙을 먼저 고르고(맞다 틀리다 하지 않는다), 컴퓨터가 1,000판씩 해 보면 끝난다
//   best    가장 좋은 규칙과 견주기. 내 규칙을 만들고, 컴퓨터가 그 규칙과 가장 좋은 규칙으로 같은 눈을 1,000판씩 해 보면 끝난다
// 실험은 끝난 뒤 "더 많이 해 보기"로 1,000판씩 더한다. 결과가 셈과 달라도 그대로 보여 준다.
// 왼쪽 칸의 "남은 횟수로 따져 보기"(손으로 하기, 남은 횟수를 보고, 가장 좋은 규칙과 견주기)는 처음 켤 때 힌트 하나로 센다.
// 무르기와 처음으로는 쓰지 않는다(굴린 눈과 고른 것은 바꿀 수 없다).
import T from '../content/hundred.json';
import { LADDER, MAKE_FIRST, MAKE_LEVEL, MAKE_ROLLS, MAKE_TARGETS, TOP_LEVEL, generateBoard, madeBoard, modeOf, nextSeed, rungOf } from '../core/hundred-ladder.js';
import { GAME, KINDS, LIMITS, MAX_MANY, bestKeep, bestSum, casesOf, checkBoard, copyBoard, gameOf, manyOf, perMany, reachOf, replay, rollsLeft, ruleOk, ruleValue, solve as solveBoard, tally, tenSafe, topRules } from '../core/hundred.js';
import { smallerHundred } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { whyUnlocked } from '../core/level.js';
import { barsNode, card, detached, drawMini, drawPlay, drawTrial, safeNode, tableCard } from '../ui/hundred-board.js';

const FORMAT = 'hundred';
/** 실험 결과를 기억해 두는 수(같은 판, 같은 규칙, 같은 누른 수는 다시 세지 않는다) */
const MEMO = 24;
/** 내 규칙 만들기: 종류마다 처음 수, 범위, 한 번에 바뀌는 수 */
const BUILD = {
  first: { start: 1, min: 1, step: 1 },
  cap: { start: 50, min: 10, step: 5 },
  keep: { start: 3, min: 1, max: 6, step: 1 },
};
const BUILD_KINDS = Object.keys(BUILD);
/** 손으로 하기에서 쓰는 누름 */
const MOVES = ['roll', 'one', 'ten'];

const count = (value) => Number.isInteger(value) && value >= 0;
/** 큰 수는 세 자리마다 쉼표를 찍는다(1,000판) */
const big = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** 규칙 견주기 판인가 */
const isTrial = (mode) => mode === 'simple' || mode === 'cap' || mode === 'keep';
/** 컴퓨터에게 해 보게 하는 판인가(끝난 뒤 "더 많이 해 보기"가 있다) */
const isRun = (mode) => isTrial(mode) || mode === 'best';
/** 남은 횟수로 따져 보기를 쓰는 판인가 */
const hasTool = (mode) => mode === 'play' || mode === 'keep' || mode === 'best';

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createHundred(frame) {
  const { $, log } = frame;
  let rolling = false; // 방금 굴렸는가(그때만 방금 나온 주사위가 흔들린다)
  let draft = null; // 직접 만들기에서 만들던 값 { rolls, target, mult }
  let asked = null; // 직접 만들기에서 선생님이 따져 본 말(값을 고치면 지운다)
  const memo = new Map(); // 실험 결과

  // ---- 읽는 법 ----
  const timesOf = (mult) => T.times[String(mult)];
  function ruleName(text) {
    const [kind, n] = text.split(':');
    return fill(T.ruleNames[kind], { n: n ?? '' });
  }
  const mineOf = (round) => `${round.draft.kind}:${round.draft.n}`;
  /** 실험에서 견주는 규칙들 */
  const rulesOf = (round) => (round.mode === 'best' ? [mineOf(round), 'best'] : round.board.rules);

  function ruleLine(round) {
    const { board } = round;
    if (round.mode === 'play') return fill(T.rules.play, { k: board.rolls, face: timesOf(board.mult), total: board.target });
    if (round.mode === 'best') return fill(T.rules.best, { k: board.rolls });
    return T.rules[round.mode];
  }

  /** 컴퓨터에게 presses번 시킨 결과(기억해 둔다) */
  function many(board, rules, presses) {
    const key = `${JSON.stringify(board)}|${rules.join(',')}|${presses}`;
    if (!memo.has(key)) {
      if (memo.size >= MEMO) memo.delete(memo.keys().next().value);
      memo.set(key, manyOf(board, rules, presses));
    }
    return memo.get(key);
  }

  // ---- 판의 값 ----
  /** 손으로 하기의 그림 값 */
  function playView(board, state, { small = false, tool = false } = {}) {
    const word = timesOf(board.mult);
    const face = state.pending ?? state.steps.at(-1)?.face ?? null;
    const slots = Array.from({ length: board.rolls }, (_, index) => {
      const step = state.steps[index];
      const no = index + 1;
      const now = index === state.steps.length && state.pending !== null;
      if (step) {
        return {
          no: fill(T.labels.slot, { no }),
          face: step.face,
          add: fill(T.labels.plus, { n: step.add }),
          ten: step.ten,
          tenWord: word,
          label: step.ten ? fill(T.labels['slot-ten'], { no, n: step.face, k: step.add, face: word }) : fill(T.labels['slot-one'], { no, n: step.face, k: step.add }),
        };
      }
      return { no: fill(T.labels.slot, { no }), face: now ? state.pending : null, add: '', ten: false, now, label: fill(T.labels['slot-wait'], { no }) };
    });
    const reach = tool && !state.done
      ? reachOf(board, state).map((band) => ({ ...band, label: band.ten === null ? '' : band.ten ? fill(T.labels['reach-ten'], { face: word }) : T.labels['reach-one'] }))
      : null;
    const toGo = board.target - state.total;
    return {
      label: T.labels.board,
      small,
      line: {
        target: board.target,
        total: state.total,
        over: state.over,
        label: fill(T.labels.line, { total: board.target }),
        overLabel: T.labels['over-zone'],
        totalLabel: String(state.total),
        reach,
      },
      die: face === null ? null : { face, label: fill(T.labels.die, { n: face }) },
      dieWait: T.labels['die-wait'],
      sumLabel: fill(T.labels.sum, { n: state.total }),
      toGoLabel: state.over ? T.labels.over : toGo === 0 ? fill(T.labels.exact, { total: board.target }) : fill(T.labels['to-go'], { total: board.target, n: toGo }),
      over: state.over,
      rollsLabel: fill(T.labels['rolls-left'], { n: rollsLeft(board, state) }),
      slots,
    };
  }

  /** 실험의 막대 값. presses가 0이면 아직 해 보지 않은 막대 */
  function barsView(round, presses) {
    const rules = rulesOf(round);
    const result = presses > 0 ? many(round.board, rules, presses) : null;
    const top = result && round.mode !== 'best' ? topRules(result) : [];
    return {
      caption: result ? fill(T.labels.caption, { total: big(result[0].rounds) }) : '',
      wait: result ? '' : T.labels.wait,
      note: result ? T.labels.spread : '',
      rows: rules.map((rule, index) => ({
        label: round.mode === 'best' && index === 0 ? `${T.labels.made}: ${ruleName(rule)}` : ruleName(rule),
        value: result ? result[index].total : null,
        valueLabel: result ? big(result[index].total) : '',
        sub: result ? fill(T.labels.overs, { n: big(result[index].overs) }) : '',
        kind: round.mode === 'best' ? (index === 0 ? 'mine' : 'best') : top.includes(rule) ? 'top' : 'plain',
        mine: isTrial(round.mode) && round.pick === rule,
        mineLabel: T.labels.mine,
        bins: result ? result[index].bins : null,
        binsLabel: fill(T.labels['spread-label'], { total: round.board.target }),
      })),
    };
  }

  /** 남은 횟수마다 그대로만 해도 넘지 않는 합의 그림 값(열 배 한 뒤 남은 굴림 0번부터 굴리는 수보다 하나 적게까지) */
  function safeView(board) {
    const rows = [];
    for (let left = board.rolls - 1; left >= 0; left--) {
      const safe = board.target - 6 * left;
      rows.push({ label: fill(T.labels['safe-row'], { n: left }), safe, safeLabel: fill(T.labels['safe-to'], { n: safe }), aria: fill(T.labels['safe-label'], { k: left, n: safe }) });
    }
    return { title: T.labels['safe-title'], rows, target: board.target };
  }

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const root = $('hundred-board');
    const state = round.mode === 'play' ? replay(board, round.moves) : null;
    if (round.mode === 'play') {
      drawPlay(root, { ...playView(board, state, { tool: round.toolOn }), rolling });
      $('hundred-roll').disabled = !playing || state.done || state.pending !== null;
      $('hundred-one').disabled = !playing || state.pending === null;
      $('hundred-ten').disabled = !playing || state.pending === null;
      $('hundred-ten-name').textContent = fill(T.buttons.ten, { face: timesOf(board.mult) });
      $('hundred-one-add').textContent = state.pending === null ? '' : fill(T.labels.plus, { n: state.pending });
      $('hundred-ten-add').textContent = state.pending === null ? '' : fill(T.labels.plus, { n: board.mult * state.pending });
    } else {
      drawTrial(root, { kind: round.mode, label: T.labels.board, safe: round.toolOn ? safeView(board) : null, bars: barsView(round, round.presses) });
    }
    rolling = false;

    // 판 아래: 할 일 한 줄, 따져 보기를 켜면 갈 수 있는 곳의 사실 한 줄
    $('hundred-status').textContent = playing ? statusOf(round, state) : '';
    const reach = round.mode === 'play' && round.toolOn && playing ? reachLine(board, state) : '';
    $('hundred-reach').hidden = reach === '';
    $('hundred-reach').textContent = reach;

    // 오른쪽 칸
    const trial = isTrial(round.mode);
    $('hundred-play-box').hidden = round.mode !== 'play';
    $('hundred-pick-box').hidden = !(trial && round.pick === null);
    if (trial && round.pick === null) drawPicks(round);
    $('hundred-picked').hidden = !(trial && round.pick !== null);
    if (trial && round.pick !== null) $('hundred-picked').textContent = fill(T.guessed, { face: ruleName(round.pick) });
    $('hundred-build-box').hidden = round.mode !== 'best';
    if (round.mode === 'best') drawBuild(round);
    $('hundred-run-box').hidden = !((trial && round.pick !== null) || round.mode === 'best');
    $('hundred-run').textContent = T.buttons.run;
    $('hundred-run').disabled = !playing;

    // 왼쪽 칸의 도구
    $('hundred-tool').hidden = !hasTool(round.mode);
    $('hundred-tool').textContent = T.tool[round.toolOn ? 'on' : 'off'];
    $('hundred-tool').setAttribute('aria-pressed', String(round.toolOn));

    // 끝난 뒤: 실험 판은 "더 많이 해 보기"를 "같은 단계 새 판" 앞에 둔다
    const more = round.done && isRun(round.mode) && !round.side && round.presses > 0;
    $('hundred-more').hidden = !more;
    $('hundred-more').disabled = round.presses >= MAX_MANY;
    if (more) $('after-same').before($('hundred-more'));
    frame.showWhy();
  }

  function statusOf(round, state) {
    if (round.mode === 'play') {
      if (state.pending !== null) return T.status.choose;
      return state.rolled === 0 ? T.status.first : T.status.roll;
    }
    if (round.mode === 'best') return T.status.build;
    return round.pick === null ? T.status.pick : T.status.run;
  }

  /** 따져 보기의 한 줄: 아직 굴리지 않은 수를 모두 그대로 하면 적어도, 많아야 얼마나 더해지는지 */
  function reachLine(board, state) {
    const left = rollsLeft(board, state);
    if (left === 0) return T.reach.none;
    return fill(T.reach.left, { k: left, f: left, n: 6 * left });
  }

  /** 짐작 단추: 견줄 규칙마다 */
  function drawPicks(round) {
    const root = $('hundred-picks');
    root.replaceChildren(
      ...round.board.rules.map((rule) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn big';
        button.dataset.pick = rule;
        button.textContent = ruleName(rule);
        return button;
      }),
    );
  }

  /** 내 규칙 만들기: 종류 단추 셋과 수 */
  function drawBuild(round) {
    const { kind, n } = round.draft;
    const playing = !round.done;
    for (const button of $('hundred-build-kinds').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.kind === kind));
      button.disabled = !playing;
    }
    $('hundred-build-value').textContent = fill(T.build[`${kind}-value`], { n });
    $('hundred-build-less').disabled = !playing || !ruleOk(`${kind}:${n - BUILD[kind].step}`, round.board);
    $('hundred-build-more').disabled = !playing || !ruleOk(`${kind}:${n + BUILD[kind].step}`, round.board) || (BUILD[kind].max !== undefined && n + BUILD[kind].step > BUILD[kind].max);
    $('hundred-build-rule').textContent = ruleName(mineOf(round));
  }

  // ---- 손으로 하기 ----
  function roll() {
    const { round } = frame;
    if (!round || round.done || round.mode !== 'play') return;
    const before = replay(round.board, round.moves);
    if (before.done || before.pending !== null) return;
    round.moves = [...round.moves, 'roll'];
    round.moveCount += 1;
    rolling = true;
    const after = replay(round.board, round.moves);
    frame.note('roll', { face: after.pending });
    draw();
    frame.persist();
  }

  /** 그대로(ten이 false)나 열 배로 더한다. 고른 것은 바꿀 수 없다. 다 굴렸거나 넘으면 끝난다 */
  function choose(ten) {
    const { round } = frame;
    if (!round || round.done || round.mode !== 'play') return;
    const before = replay(round.board, round.moves);
    if (before.pending === null) return;
    round.moves = [...round.moves, ten ? 'ten' : 'one'];
    round.moveCount += 1;
    const after = replay(round.board, round.moves);
    frame.note(ten ? 'ten' : 'one', { face: before.pending, total: after.total });
    if (after.done) {
      frame.finish('solved');
      return;
    }
    draw();
    frame.persist();
    $('hundred-roll').focus();
  }

  // ---- 실험 ----
  /** 처음 짐작: 적어 두기만 한다(맞다 틀리다 하지 않는다) */
  function pick(rule) {
    const { round, solution } = frame;
    if (!round || round.done || !isTrial(round.mode) || round.pick !== null || !round.board.rules.includes(rule)) return;
    round.pick = rule;
    round.pickAt = frame.stamp();
    // correct: 셈으로 가장 많이 모으는 규칙을 골랐는가. 화면에서는 알리지 않는다
    const correct = solution.top.includes(rule);
    round.answers.push({ t: frame.stamp(), answer: `pick:${rule}`, correct, guess: null });
    frame.note('pick', { rule, correct });
    draw();
    frame.persist();
    frame.say(T.play.picked);
    $('hundred-run').focus();
  }

  /** 내 규칙의 종류나 수를 바꾼다 */
  function build(kind, step = 0) {
    const { round } = frame;
    if (!round || round.done || round.mode !== 'best' || !BUILD_KINDS.includes(kind)) return;
    const n = kind === round.draft.kind ? round.draft.n + step * BUILD[kind].step : BUILD[kind].start;
    if (!ruleOk(`${kind}:${n}`, round.board) || (BUILD[kind].max !== undefined && n > BUILD[kind].max)) return;
    if (kind === round.draft.kind && n === round.draft.n) return;
    round.draft = { kind, n };
    round.buildCount += 1;
    frame.note('build', { rule: mineOf(round) });
    draw();
    frame.persist();
  }

  /** 컴퓨터에게 1,000판씩 해 보게 하면 판이 끝난다 */
  function run() {
    const { round } = frame;
    if (!round || round.done || !isRun(round.mode) || (isTrial(round.mode) && round.pick === null)) return;
    round.presses = 1;
    round.moveCount += 1;
    frame.note('many', { presses: round.presses, rules: rulesOf(round) });
    frame.finish('solved');
  }

  /** 끝난 실험 판의 "더 많이 해 보기": 1,000판씩 더하고 사실을 다시 말한다 */
  function more() {
    const { round } = frame;
    if (!round || !round.done || !isRun(round.mode) || round.presses < 1 || round.presses >= MAX_MANY) return;
    round.presses += 1;
    round.moreCount += 1;
    frame.note('more', { presses: round.presses });
    frame.keep();
    draw();
    frame.say(runFacts(round).join(' '));
  }

  /** 남은 횟수로 따져 보기(처음 켜면 힌트 하나로 센다) */
  function toggleTool() {
    const { round } = frame;
    if (!round || !hasTool(round.mode)) return;
    round.toolOn = !round.toolOn;
    const first = round.toolOn && !round.toolShown;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    frame.note('tool', { on: round.toolOn });
    draw();
    frame.keep();
    if (first && !round.done) frame.say(T.play[round.mode === 'play' ? 'tool-play' : 'tool-safe']);
  }

  // ---- 끝났을 때 하는 말 ----
  function whyJustOpened(round) {
    const records = frame.records();
    return whyUnlocked(records, FORMAT) && !whyUnlocked(records.filter((record) => record.id !== round.id), FORMAT);
  }

  /** 따져 본 두 값의 차이를 말하는 한 문장 */
  function gapLine(bestSumValue, otherSum, game) {
    if (bestSumValue === otherSum) return T.right['gap-none'];
    const gap = perMany(bestSumValue - otherSum, game);
    return gap === 0 ? T.right['gap-tiny'] : fill(T.right.gap, { n: big(gap) });
  }

  /** 실험의 사실: 가장 많이 모은 규칙과 고른 것의 결과(규칙 견주기), 두 규칙의 결과와 따져 본 값(가장 좋은 규칙과 견주기) */
  function runFacts(round) {
    const { board } = round;
    const game = gameOf(board);
    const rules = rulesOf(round);
    const result = many(board, rules, round.presses);
    const rounds = big(result[0].rounds);
    if (round.mode === 'best') {
      const mine = ruleValue(rules[0], game).sum;
      const best = bestSum(game);
      return [
        fill(T.right['best-many'], { total: rounds, k: big(result[0].total), n: big(result[1].total) }),
        fill(T.right['best-exact'], { k: big(perMany(mine, game)), n: big(perMany(best, game)) }),
        gapLine(best, mine, game),
      ];
    }
    const top = topRules(result);
    const most = result.find((item) => item.rule === top[0]);
    const parts = [top.length === 1 ? fill(T.right.top, { total: rounds, face: ruleName(top[0]), k: big(most.total) }) : fill(T.right.tie, { total: rounds, n: top.length, k: big(most.total) })];
    if (round.pick !== null) {
      const mine = result.find((item) => item.rule === round.pick);
      parts.push(top.length === 1 && top[0] === round.pick ? T.right['mine-top'] : fill(T.right.mine, { face: ruleName(round.pick), k: big(mine.total) }));
    }
    // 늘 그대로, 늘 열 배, 6씩 남겨 두기가 있으면 그 사실 하나씩
    if (rules.includes('plain')) parts.push(fill(T.right.plain, { n: 6 * board.rolls }));
    if (rules.includes('ten')) parts.push(fill(T.right.ten, { total: rounds, n: big(result[rules.indexOf('ten')].overs) }));
    if (rules.includes('keep:6')) parts.push(T.right.safe);
    return parts;
  }

  function rightLine(round) {
    const { board } = round;
    let parts;
    if (round.mode === 'play') {
      const state = replay(board, round.moves);
      const word = timesOf(board.mult);
      if (state.over) parts = [fill(T.right.over, { k: state.steps.length, n: state.total, total: board.target })];
      else if (state.total === board.target) parts = [fill(T.right.exact, { k: board.rolls, total: board.target })];
      else parts = [fill(T.right.done, { k: board.rolls, n: state.total, total: board.target, f: board.target - state.total })];
      const tens = state.steps.filter((step) => step.ten).length;
      parts.push(tens > 0 ? fill(T.right.tens, { face: word, k: tens }) : fill(T.right['no-tens'], { face: word }));
    } else {
      parts = runFacts(round);
      if (!round.side && !whyJustOpened(round)) parts.push(T.right.more);
    }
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

  function solutionPages(round, solution) {
    const { board } = round;
    const game = gameOf(board);
    if (round.mode === 'play') {
      const node = detached(drawPlay, playView(board, replay(board, round.moves), { small: true }));
      return [{ say: fill(T.solution.play, { n: big(perMany(solution.best, game)) }), nodes: [rowOf([card(node, T.solution['note-play'], { big: true })])] }];
    }
    const presses = Math.max(1, round.presses);
    if (round.mode === 'best') {
      const say = fill(T.solution.best, { n: big(perMany(solution.best, game)), k: solution.keep.split(':')[1], f: big(perMany(solution.keepSum, game)) });
      return [{ say, nodes: [rowOf([card(barsNode(barsView(round, presses)), T.solution['note-trial'], { big: true }), card(safeNode(safeView(board)), T.solution['note-safe'])])] }];
    }
    return [{ say: fill(T.solution.trial, { face: ruleName(solution.top[0]) }), nodes: [rowOf([card(barsNode(barsView(round, presses)), T.solution['note-trial'], { big: true })])] }];
  }

  /** "왜 그럴까?"의 그림 하나 */
  function figureNode(item, slide) {
    if (item.kind === 'rules') {
      const result = tally(item.rules, GAME, item.n, item.seed);
      const most = Math.max(...result.map((entry) => entry.total));
      const view = {
        rows: result.map((entry) => ({
          label: ruleName(entry.rule),
          value: entry.total,
          valueLabel: big(entry.total),
          sub: fill(T.labels.overs, { n: big(entry.overs) }),
          kind: entry.total === most ? 'top' : 'plain',
          bins: entry.bins,
          binsLabel: fill(T.labels['spread-label'], { total: GAME.target }),
        })),
      };
      return card(barsNode(view), item.note, { big: true });
    }
    if (item.kind === 'safe') return card(safeNode(safeView({ rolls: item.rolls, target: GAME.target })), item.note, { big: true });
    // 끝 장의 표: 남은 횟수마다 그대로만 해도 넘지 않는 합
    const rows = item.lefts.map((left) => [fill(slide.cells.left, { n: left }), fill(slide.cells.safe, { n: GAME.target - 6 * left })]);
    return tableCard(slide.heads, rows, item.note);
  }

  /** "왜 그럴까?": 처음 두 번만 열 배 → 남은 횟수 → 6씩 남겨 두면 넘지 않는다 → 5씩이 더 많다 → 이름(끝 장) */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map((item) => figureNode(item, slide)))];
      },
    }));
  }

  // ---- 직접 만들기: 굴리는 수, 목표, 몇 배를 정한다. 선생님이 가장 좋은 규칙을 따져 보거나, 아이가 해 본다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && madeBoard(saved.rolls, saved.target, saved.mult)) return { rolls: saved.rolls, target: saved.target, mult: saved.mult };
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
    const targets = MAKE_TARGETS;
    const mults = LIMITS.mults;
    $('hundred-make-rolls').textContent = fill(T.make.rolls, { n: draft.rolls });
    $('hundred-make-target').textContent = fill(T.make.target, { n: draft.target });
    $('hundred-make-mult').textContent = timesOf(draft.mult);
    $('hundred-make-rolls-less').disabled = draft.rolls <= MAKE_ROLLS.min;
    $('hundred-make-rolls-more').disabled = draft.rolls >= MAKE_ROLLS.max;
    $('hundred-make-target-less').disabled = targets.indexOf(draft.target) <= 0;
    $('hundred-make-target-more').disabled = targets.indexOf(draft.target) >= targets.length - 1;
    $('hundred-make-mult-less').disabled = mults.indexOf(draft.mult) <= 0;
    $('hundred-make-mult-more').disabled = mults.indexOf(draft.mult) >= mults.length - 1;
    const board = madeNow();
    drawPlay($('hundred-make-board'), playView(board, replay(board, []), { small: true }));
    $('hundred-make-result').textContent = asked ?? '';
  }

  function changeDraft(next) {
    if (!madeBoard(next.rolls, next.target, next.mult)) return;
    const had = asked !== null;
    draft = next;
    asked = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (had) frame.talkers.make.say(T.make.changed);
  }

  /** 목록 안에서 한 칸 옮긴 값(끝이면 그대로) */
  const stepIn = (list, value, step) => list[Math.max(0, Math.min(list.length - 1, list.indexOf(value) + step))];

  /** 다 만든 판(해 보기와 공책에 남기기에 쓴다) */
  function madeNow() {
    return draft ? madeBoard(draft.rolls, draft.target, draft.mult) : null;
  }

  /** 선생님이 가장 좋은 규칙을 따져 본다. 늘 몇 배를 해도 넘지 않는 판이면 그렇다고 말하고, 아니면 남겨 두는 규칙 가운데 가장 좋은 것과 견준다 */
  function solveDraft() {
    const board = madeNow();
    if (!board) return;
    const game = gameOf(board);
    const best = bestSum(game);
    const word = timesOf(game.mult);
    let parts;
    let keep = null;
    if (tenSafe(game)) parts = [fill(T.make['all-safe'], { face: word, total: game.target, n: big(perMany(best, game)) })];
    else {
      keep = bestKeep(game);
      parts = [fill(T.make.best, { n: big(perMany(best, game)) }), fill(T.make.keep, { k: keep.c, n: big(perMany(keep.sum, game)) }), gapLine(best, keep.sum, game)];
      if (keep.c === 6) parts.push(T.make['keep-safe']);
    }
    const line = parts.join(' ');
    asked = line;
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
      solution: { possible: true, cases: casesOf(game), best, allSafe: tenSafe(game), keep: keep ? keep.rule : null, keepSum: keep ? keep.sum : null },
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
  $('hundred-roll').addEventListener('click', roll);
  $('hundred-one').addEventListener('click', () => choose(false));
  $('hundred-ten').addEventListener('click', () => choose(true));
  $('hundred-picks').addEventListener('click', (event) => {
    const value = event.target.closest('button')?.dataset.pick;
    if (value !== undefined) pick(value);
  });
  $('hundred-build-kinds').addEventListener('click', (event) => {
    const kind = event.target.closest('button')?.dataset.kind;
    if (kind) build(kind);
  });
  $('hundred-build-less').addEventListener('click', () => build(frame.round?.draft?.kind, -1));
  $('hundred-build-more').addEventListener('click', () => build(frame.round?.draft?.kind, 1));
  $('hundred-run').addEventListener('click', run);
  $('hundred-more').addEventListener('click', more);
  $('hundred-tool').addEventListener('click', toggleTool);
  $('hundred-make-rolls-less').addEventListener('click', () => changeDraft({ ...draft, rolls: draft.rolls - 1 }));
  $('hundred-make-rolls-more').addEventListener('click', () => changeDraft({ ...draft, rolls: draft.rolls + 1 }));
  $('hundred-make-target-less').addEventListener('click', () => changeDraft({ ...draft, target: stepIn(MAKE_TARGETS, draft.target, -1) }));
  $('hundred-make-target-more').addEventListener('click', () => changeDraft({ ...draft, target: stepIn(MAKE_TARGETS, draft.target, 1) }));
  $('hundred-make-mult-less').addEventListener('click', () => changeDraft({ ...draft, mult: stepIn(LIMITS.mults, draft.mult, -1) }));
  $('hundred-make-mult-more').addEventListener('click', () => changeDraft({ ...draft, mult: stepIn(LIMITS.mults, draft.mult, 1) }));
  $('hundred-make-solve').addEventListener('click', solveDraft);
  $('hundred-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ board }) {
    const start = copyBoard(board);
    const mode = modeOf(start);
    return {
      mode,
      board: start, // 판: 종류와 값(굴리는 수, 목표, 배, 견줄 규칙)과 시드
      moves: [], // 손으로 하기에서 누른 것('roll' | 'one' | 'ten'). 눈은 판의 시드와 몇 번째 굴림으로 정해진다
      pick: null, // 규칙 견주기의 처음 짐작(규칙 글자). 맞다 틀리다 하지 않는다
      pickAt: null, // 짐작을 고른 때(초)
      draft: mode === 'best' ? { kind: 'first', n: BUILD.first.start } : null, // 가장 좋은 규칙과 견주기에서 만드는 내 규칙
      buildCount: 0, // 내 규칙을 바꾼 수
      presses: 0, // 컴퓨터에게 1,000판씩 해 보게 한 수(끝난 뒤 "더 많이 해 보기"까지)
      moreCount: 0, // 끝난 뒤 "더 많이 해 보기"를 누른 수
      toolOn: false, // 지금 남은 횟수로 따져 보기를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가(처음 켜면 힌트 하나로 센다)
      toolCount: 0, // 켠 수
      wrongCount: 0, // 늘 0이다(짐작과 손으로 하기에는 틀린 답이 없다). 수준 맞추기가 "한 번에"를 본다
      moveCount: 0, // 굴리기, 고르기, 컴퓨터에게 해 보게 하기의 수
    };
  }

  /** 기기에 적어 둔 하던 판이 쓸 수 있는 값인가 */
  function valid(saved) {
    if (checkBoard(saved.board) !== null || !KINDS.includes(saved.board.kind) || saved.mode !== modeOf(saved.board)) return false;
    if (!Array.isArray(saved.moves) || !saved.moves.every((move) => MOVES.includes(move))) return false;
    if (saved.mode === 'play') {
      const state = replay(saved.board, saved.moves);
      if (!state.ok || state.done) return false;
    } else if (saved.moves.length > 0) return false;
    if (saved.pick !== null && !(isTrial(saved.mode) && saved.board.rules.includes(saved.pick))) return false;
    if (saved.mode === 'best') {
      const item = saved.draft;
      if (!item || !BUILD_KINDS.includes(item.kind) || !ruleOk(`${item.kind}:${item.n}`, saved.board) || (BUILD[item.kind].max !== undefined && item.n > BUILD[item.kind].max)) return false;
    } else if (saved.draft !== null) return false;
    // 실험 판은 컴퓨터가 해 보면 끝나므로 하던 판에는 해 본 수가 없다
    if (saved.presses !== 0) return false;
    if (typeof saved.toolOn !== 'boolean' || typeof saved.toolShown !== 'boolean') return false;
    return [saved.buildCount, saved.moreCount, saved.toolCount, saved.wrongCount, saved.moveCount].every(count);
  }

  /** 작은 그림의 값 */
  function miniOf(board, moves = []) {
    if (board.kind === 'play') {
      const state = replay(board, moves);
      return { kind: 'play', part: state.total / board.target, over: state.over, face: state.pending ?? state.steps.at(-1)?.face ?? 6 };
    }
    // 막대는 모두 같은 길이다(어느 규칙이 가장 많이 모으는지 미리 보이지 않게)
    if (board.kind === 'trial') return { kind: 'trial', bars: board.rules.map(() => 0.6) };
    return { kind: 'best', bars: [0.6, 0.6] };
  }

  return {
    id: FORMAT,
    T,
    padId: 'hundred-pad',
    makeId: 'make-hundred',
    // 판이 위아래로 길다(합의 자리, 주사위와 합, 굴림 칸, 막대와 퍼짐). 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-hundred-sample', blank: 'home-hundred-blank', ask: 'home-hundred-ask', play: 'home-hundred-play', pick: 'home-hundred-pick', make: 'home-hundred-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveBoard(round.board),
    valid,
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 따져 보기, 끝난 뒤의 "더 많이 해 보기")을 보이거나 감춘다. 무르기와 처음으로는 쓰지 않는다 */
    showParts(on) {
      $('hundred-board').hidden = !on;
      $('hundred-count').hidden = !on;
      if (on) {
        $('undo').hidden = true;
        $('reset').hidden = true;
      } else {
        $('hundred-tool').hidden = true;
        $('hundred-more').hidden = true;
      }
    },
    enter() {
      rolling = false;
    },
    draw,
    ended() {
      rolling = false;
    },
    ruleLine,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.moveCount > 0 || round.pick !== null || round.toolShown || round.buildCount > 0 || round.answers.length > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      if (round.mode === 'play') {
        const state = replay(round.board, round.moves);
        return { mode: round.mode, total: state.total, rolled: state.rolled, pending: state.pending, tool: round.toolOn };
      }
      return { mode: round.mode, pick: round.pick, rule: round.mode === 'best' ? mineOf(round) : null, tool: round.toolOn };
    },
    /** 이 판보다 작은 판: 굴리는 수와 목표가 작은 판, 견줄 규칙이 적은 판 */
    smaller: (round, turn) => smallerHundred({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const base = {
        mode: round.mode,
        board: copyBoard(round.board),
        solution,
        moveCount: round.moveCount,
        wrongCount: round.wrongCount,
        // 남은 횟수로 따져 보기는 처음 켤 때 힌트 하나로 센다
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
      };
      if (round.mode === 'play') {
        const state = replay(round.board, round.moves);
        return {
          ...base,
          moves: round.moves,
          // 굴림마다 눈과 열 배를 했는지(고른 것만)
          steps: state.steps.map((step) => ({ face: step.face, ten: step.ten })),
          total: state.total,
          over: state.over,
        };
      }
      const rules = rulesOf(round);
      const result = round.presses > 0 ? many(round.board, rules, round.presses).map((item) => ({ rule: item.rule, total: item.total, overs: item.overs, rounds: item.rounds })) : null;
      const trial = { presses: round.presses, moreCount: round.moreCount, tally: result };
      if (round.mode === 'best') return { ...base, ...trial, mine: mineOf(round), buildCount: round.buildCount, mineSum: ruleValue(mineOf(round), gameOf(round.board)).sum };
      return { ...base, ...trial, pick: round.pick, pickAt: round.pickAt, pickBest: round.pick === null ? null : solution.top.includes(round.pick), top: result ? topRules(result) : null };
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
      drawMini(root, { kind: 'blank' });
    },
    /** 하던 판과 공책의 그림 */
    drawResume(root, saved) {
      const moves = saved.board?.kind === 'play' && Array.isArray(saved.moves) ? saved.moves : [];
      drawMini(root, miniOf(saved.board, moves));
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawMini(root, { kind: 'blank' });
        return;
      }
      drawMini(root, miniOf(generateBoard(entry.level, entry.picture.seed).board));
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard: madeNow,
  };
}
