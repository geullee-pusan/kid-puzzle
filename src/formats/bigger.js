// 어느 쪽이 클까: 판 화면에서 이 형식이 맡는 부분(두 수의 카드, 고르는 단추와 자물쇠, 묶어 보기, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/bigger.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판에는 물음이 셋 있고 하나씩 차례로 나온다(src/core/bigger-ladder.js).
//   고르기   "2를 10번 곱한 수"와 "10을 3번 곱한 수" 가운데 큰 쪽을 고른다(같으면 "둘이 같아요"). 고르면 두 수를 끝까지 펼쳐 보여 주고,
//            숫자의 개수와 더 큰 쪽을 사실로 말한다. 고른 것과 달라도 틀렸다고 하지 않는다(펼친 수가 판에서 보여 준다). 기록에는 wrongCount로 남긴다
//   숫자 세기 "2를 30번 곱한 수는 숫자가 몇 개일까요?"를 자물쇠에 넣는다. 다르면 더 많은지 적은지만 말한다. 열리면 수를 끝까지 펼친다
// 펼친 뒤 "다음 물음으로"를 눌러야 다음 물음으로 간다. 마지막 물음을 펼치면 판이 끝난다. 되돌릴 것이 없어서 무르기와 처음으로는 감춘다.
// 왼쪽 칸의 "묶어 보기"를 켜면 카드마다 곱하는 수를 몇 개씩 묶을지 고르는 단추가 생기고, 묶음 수와 남는 개수, 묶음 하나의 값을 적는다.
// 어느 쪽이 큰지는 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/bigger.json';
import { FIRST_MAKE, LADDER, MAKE_BASE, MAKE_LEVEL, MAKE_TIMES, TOP_LEVEL, generateBoard, madeBoard as boardOfSides, nextSeed, rungOf, solveOnce } from '../core/bigger-ladder.js';
import { MAX_DIGITS, checkBoard, copyBoard, digitsOf, explain, groupOf, readItem, sideDigits, valueOf } from '../core/bigger.js';
import { smallerBigger } from '../core/smaller.js';
import { endsClosed, fill } from '../core/text.js';
import { drawMini, drawPair, pairCard, sizeFor, tableCard } from '../ui/bigger-board.js';

const FORMAT = 'bigger';
const MODES = ['small', 'one', 'regroup', 'thousand', 'tough', 'made'];
const PICKS = ['left', 'right', 'same'];
/** 자물쇠에 넣을 수 있는 자릿수 */
const TYPE_LIMIT = 2;
/** 묶음 하나의 값을 수 그대로 적는 숫자 개수의 위 끝(이보다 길면 숫자의 개수만 적는다) */
const SHORT_VALUE = 12;

const count = (value) => Number.isInteger(value) && value >= 0;
/** 수(또는 BigInt) 뒤에 붙는 말: 받침이 있으면 c, 없으면 o */
const endOf = (value) => (endsClosed(Number(BigInt(value) % 10n)) ? 'c' : 'o');
const byEnd = (group, key, value) => group[`${key}-${endOf(value)}`];

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createBigger(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 고른 두 쪽
  let made = null; // 직접 만들기에서 선생님이 견준 것(수를 바꾸면 지운다)

  // ---- 판의 모습 ----
  const itemOf = (round) => round.board.items[round.at];
  /** 지금 물음을 펼쳤는가(답했는가) */
  const revealed = (round) => round.results.length > round.at;
  const isLast = (round) => round.at === round.board.items.length - 1;
  const headOf = ([base, times]) => fill(byEnd(T.labels, 'head', base), { n: base, k: times });
  /** 작은 그림의 두 줄: "2를"과 "10번" */
  const linesOf = ([base, times]) => [fill(byEnd(T.labels, 'base', base), { n: base }), fill(T.labels.times, { k: times })];

  /** 고른 뒤 선생님이 하는 말: 숫자의 개수와 더 큰 쪽 */
  function factOf(item, answer) {
    const [a, b] = item.sides.map(sideDigits);
    if (answer === 'same') return [T.play.same, fill(T.play['digits-even'], { k: a })];
    if (a !== b) return [fill(T.play['digits-apart'], { k: a, f: b }), T.play[`bigger-${answer}`]];
    return [fill(T.play['digits-even'], { k: a }), T.play[`front-${answer}`]];
  }

  /** 묶어 보기의 사실: 묶음 수와 남는 개수, 묶음 하나의 값, (나누어떨어지면) 무엇을 몇 번 곱한 수와 같은지 */
  function groupLines(side, size) {
    const [, times] = side;
    const { size: g, count: q, rest: r, value } = groupOf(side, size);
    if (g === 1) return [T.tool.one];
    const short = digitsOf(value) <= SHORT_VALUE;
    const lines = [];
    if (q === 1 && r === 0) lines.push(fill(T.tool.all, { k: times }));
    else if (r === 0) lines.push(fill(T.tool.even, { k: g, f: q }));
    else lines.push(fill(T.tool.rest, { k: g, f: q, n: r }));
    lines.push(short ? fill(byEnd(T.tool, 'value', value), { face: value.toString() }) : fill(T.tool['value-long'], { k: digitsOf(value) }));
    if (short && r === 0 && q >= 2) lines.push(fill(byEnd(T.tool, 'as', value), { face: value.toString(), f: q }));
    return lines;
  }

  /**
   * 카드 하나의 모습.
   * @param {number[]} side [곱하는 수, 횟수]
   * @param {object} more { side: 쪽 이름, open: 펼쳐 보일까, tag, group: 묶는 개수, tool: 묶어 보기의 단추(없으면 null), lines: 묶음의 사실 }
   */
  function cardView(side, more) {
    const [base, times] = side;
    const head = headOf(side);
    return {
      side: more.side ?? null,
      head,
      tail: T.labels.tail,
      label: fill(T.labels.card, { face: more.side ?? '', no: head }),
      base,
      times,
      chipsLabel: fill(T.labels.chips, { k: times }),
      group: more.group && more.group > 1 ? more.group : 0,
      tool: more.tool ?? (more.lines ? { lines: more.lines, step: null } : null),
      digits: more.open ? { text: valueOf(side).toString(), count: fill(T.labels.count, { k: sideDigits(side) }) } : null,
      tag: more.tag ?? null,
    };
  }

  /** 펼친 고르기 물음의 표시: 더 큰 쪽에 "더 커요", 같으면 둘 다 "같아요" */
  const tagsOf = (answer) => (answer === 'same' ? [T.labels.same, T.labels.same] : answer === 'left' ? [T.labels.bigger, null] : [null, T.labels.bigger]);

  /** 물음 하나의 카드들(판, 풀이, 그림이 같이 쓴다) */
  function itemView(item, { open, groups = [1, 1], tool = null }) {
    const size = sizeFor(Math.max(...item.sides.map(sideDigits)));
    if (item.ask === 'digits') {
      return { size, cards: [cardView(item.sides[0], { open, group: groups[0], tool: tool?.[0] })] };
    }
    const answer = open ? solveOnce({ items: [item] }).items[0].answer : null;
    const tags = open ? tagsOf(answer) : [null, null];
    const names = [T.labels.left, T.labels.right];
    return { size, cards: item.sides.map((side, index) => cardView(side, { side: names[index], open, tag: tags[index], group: groups[index], tool: tool?.[index] })) };
  }

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const playing = !round.done;
    const item = itemOf(round);
    const open = revealed(round);
    const looking = playing && round.groupOn && !open;
    const tool = looking ? item.sides.map((side, index) => stepOf(round, side, index)) : null;
    drawPair($('bigger-board'), itemView(item, { open, groups: looking ? round.groups : [1, 1], tool }));
    $('bigger-status').textContent = flash ?? statusOf(round, item, open);
    $('bigger-at').textContent = String(round.at + 1);
    $('bigger-total').textContent = String(round.board.items.length);
    drawPad(round, item, playing, open);
    // 도구: 묶어 보기. 펼친 물음과 끝난 판에서는 누를 수 없다
    $('bigger-group').textContent = T.tool[looking ? 'on' : 'off'];
    $('bigger-group').setAttribute('aria-pressed', String(looking));
    $('bigger-group').disabled = !playing || open;
    frame.showWhy();
  }

  /** 카드 안의 묶는 개수 단추와 묶음의 사실 */
  function stepOf(round, side, index) {
    const size = round.groups[index];
    return {
      lines: groupLines(side, size),
      step: {
        sizeText: fill(T.labels.size, { k: size }),
        lessText: '−',
        moreText: '+',
        lessLabel: T.labels.less,
        moreLabel: T.labels.more,
        lessOk: size > 1,
        moreOk: size < side[1],
        onLess: () => regroup(index, -1),
        onMore: () => regroup(index, 1),
      },
    };
  }

  function statusOf(round, item, open) {
    if (round.done && round.outcome === 'solved') return T.status.done;
    if (!open) return item.ask === 'digits' ? T.status.lock : T.status.pick;
    if (item.ask === 'digits') return fill(T.status['shown-one'], { k: sideDigits(item.sides[0]) });
    const [k, f] = item.sides.map(sideDigits);
    return fill(T.status.shown, { k, f });
  }

  /** 오른쪽 칸: 고르는 단추, 자물쇠와 숫자판, 다음 물음으로 */
  function drawPad(round, item, playing, open) {
    $('bigger-pick-box').hidden = !(playing && item.ask === 'pick' && !open);
    const lock = playing && item.ask === 'digits' && !open;
    $('bigger-lock-box').hidden = !lock;
    if (lock) {
      const [base, times] = item.sides[0];
      $('bigger-ask').textContent = fill(byEnd(T.lock, 'ask', base), { n: base, k: times });
      $('bigger-typed').textContent = round.typed;
      $('bigger-put').disabled = round.typed === '';
      for (const key of $('bigger-keys').querySelectorAll('button')) {
        if (key.dataset.n === 'erase') key.disabled = round.typed === '';
        else key.disabled = round.typed.length >= TYPE_LIMIT || (key.dataset.n === '0' && round.typed === '');
      }
    }
    $('bigger-next').hidden = !(playing && open && !isLast(round));
  }

  // ---- 고르기 ----
  function pick(choice) {
    const { round, solution } = frame;
    if (!round || round.done || !PICKS.includes(choice)) return;
    const item = itemOf(round);
    if (item.ask !== 'pick' || revealed(round)) return;
    const answer = solution.items[round.at].answer;
    const correct = choice === answer;
    round.results = [...round.results, { ask: 'pick', pick: choice, correct }];
    round.pickCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `pick:${round.at}:${choice}`, correct, guess: correct ? null : choice });
    frame.note('answer', { answer: choice, correct, item: round.at });
    flash = null;
    // 고른 것과 달라도 틀렸다고 하지 않는다. 펼친 수와 사실을 보여 준다(기록에만 적는다)
    if (!correct) round.wrongCount += 1;
    if (isLast(round)) {
      frame.finish('solved');
      return;
    }
    draw();
    frame.persist();
    frame.say([T.play[`picked-${choice}`], ...factOf(item, answer)].join(' '));
  }

  // ---- 자물쇠: 숫자가 몇 개일까요? ----
  function press(key) {
    const { round } = frame;
    if (!round || round.done || itemOf(round).ask !== 'digits' || revealed(round)) return;
    if (key === 'erase') round.typed = round.typed.slice(0, -1);
    else if (/^\d$/.test(key) && round.typed.length < TYPE_LIMIT && !(key === '0' && round.typed === '')) round.typed += key;
    else return;
    flash = null;
    draw();
    frame.persist();
  }

  function put() {
    const { round, solution } = frame;
    if (!round || round.done || itemOf(round).ask !== 'digits' || revealed(round) || round.typed === '') return;
    const value = Number(round.typed);
    const truth = solution.items[round.at].digits;
    round.typed = '';
    round.tryCount += 1;
    round.lockTries += 1;
    flash = null;
    const correct = value === truth;
    round.answers.push({ t: frame.stamp(), answer: `lock:${round.at}:${value}`, correct, guess: correct ? null : value < truth ? 'fewer' : 'more' });
    frame.note('answer', { answer: value, correct, item: round.at });
    if (!correct) {
      round.wrongCount += 1;
      draw();
      frame.persist();
      frame.say(fill(T.play[value < truth ? 'lock-more' : 'lock-fewer'], { n: value }));
      return;
    }
    round.results = [...round.results, { ask: 'digits', value, tries: round.lockTries }];
    round.lockTries = 0;
    if (isLast(round)) {
      frame.finish('solved');
      return;
    }
    draw();
    frame.persist();
    frame.say(fill(T.play['lock-open'], { k: truth }));
  }

  /** "다음 물음으로" */
  function next() {
    const { round } = frame;
    if (!round || round.done || !revealed(round) || isLast(round)) return;
    round.at += 1;
    round.groups = [1, 1];
    round.typed = '';
    flash = null;
    frame.note('next', { item: round.at });
    draw();
    frame.persist();
    frame.say(itemOf(round).ask === 'digits' ? T.play['next-lock'] : T.play['next-pick']);
  }

  // ---- 묶어 보기 ----
  function toggleGroup() {
    const { round } = frame;
    if (!round || round.done || revealed(round)) return;
    round.groupOn = !round.groupOn;
    if (round.groupOn) {
      round.groupShown = true;
      round.groupCount += 1;
    }
    flash = null;
    frame.note('group-tool', { on: round.groupOn });
    draw();
    frame.keep();
  }

  /** 카드 하나의 묶는 개수를 하나 늘리거나 줄인다 */
  function regroup(index, step) {
    const { round } = frame;
    if (!round || round.done || !round.groupOn || revealed(round)) return;
    const side = itemOf(round).sides[index];
    if (!side) return;
    const size = Math.max(1, Math.min(side[1], round.groups[index] + step));
    if (size === round.groups[index]) return;
    round.groups = round.groups.map((value, at) => (at === index ? size : value));
    round.groupMoveCount += 1;
    flash = null;
    frame.note('group', { side: index, size });
    draw();
    frame.persist();
  }

  // ---- 끝났을 때 하는 말: 마지막 물음의 사실과 한 일 ----
  function rightLine(round, solution) {
    const parts = [];
    const at = round.board.items.length - 1;
    const item = round.board.items[at];
    const result = round.results[at];
    if (result && item.ask === 'pick') parts.push(T.play[`picked-${result.pick}`], ...factOf(item, solution.items[at].answer));
    if (result && item.ask === 'digits') parts.push(fill(T.play['lock-open'], { k: solution.items[at].digits }));
    parts.push(round.board.items.length === 1 ? T.right['done-one'] : fill(T.right.done, { k: round.board.items.length }));
    // 이 형식의 판을 처음 끝까지 했으면 "왜 그럴까?"가 열렸다고 알려 준다
    const finished = new Set(frame.records().filter((record) => record.kind === 'round' && record.format === FORMAT && record.outcome === 'solved').map((record) => record.id));
    if (!round.side && finished.size === 1 && finished.has(round.id)) parts.push(T.right['why-open']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row bq-row';
    row.append(...cards);
    return row;
  }

  /** 풀이: 물음마다 끝까지 펼친 수 */
  function solutionPages(round) {
    const cards = round.board.items.map((item) => {
      const [k, f] = item.sides.map(sideDigits);
      const note = item.ask === 'digits' ? fill(T.solution['note-digits'], { k }) : fill(T.solution['note-pick'], { k, f });
      return pairCard(itemView(item, { open: true }), note);
    });
    return [{ say: T.solution.say, nodes: [rowOf(cards)] }];
  }

  /** "왜 그럴까?"의 그림 하나 */
  function figureOf(figure) {
    if (figure.pair) {
      const item = readItem(figure.pair);
      const groups = figure.group ?? [1, 1];
      const tool = figure.group ? item.sides.map((side, index) => (groups[index] > 1 ? { lines: groupLines(side, groups[index]), step: null } : null)) : null;
      return pairCard(itemView(item, { open: figure.open === true, groups, tool }), figure.note);
    }
    if (figure.table) {
      const rows = figure.table.map((times) => {
        const value = valueOf([2, times]);
        return [fill(T.whyTable.times, { k: times }), value.toString(), fill(T.whyTable.count, { k: digitsOf(value) })];
      });
      return tableCard({ head: T.whyTable.head, rows, wide: 1 }, figure.note);
    }
    // 이진법: 10을 여러 번 곱한 수를 우리가 적는 모습과, 2를 여러 번 곱한 수를 이진법으로 적은 모습(1 뒤에 0이 곱한 횟수만큼)
    const [two, ten] = figure.binary;
    const B = T.whyBinary;
    const rows = [
      [B.ten, B.decimal, valueOf([10, ten]).toString()],
      [B.two, B.binary, valueOf([2, two]).toString(2)],
    ];
    return tableCard({ head: null, rows, wide: -1 }, figure.note);
  }

  /**
   * "왜 그럴까?": 2를 30번과 30을 2번(곱하는 횟수가 늘면 빨리 커진다) → 4를 5번은 2를 10번을 2개씩 묶은 것 → 2를 10번은 1024, 10번마다 숫자 3개쯤
   * → 똑같은 묶음 수로 나누어 묶음끼리 견주기(그리고 그렇게 묶을 수 없는 판) → 이진법으로 적은 모습과 이름(거듭제곱, 지수). 판을 한 번 끝까지 한 뒤에 열린다.
   */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map(figureOf))];
      },
    }));
  }

  // ---- 직접 만들기: 두 쪽의 곱하는 수와 횟수를 고르면 선생님이 견준다 ----
  const sideOk = ([base, times]) => Number.isInteger(base) && Number.isInteger(times) && base >= MAKE_BASE[0] && base <= MAKE_BASE[1] && times >= MAKE_TIMES[0] && times <= MAKE_TIMES[1];

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (Array.isArray(saved) && saved.length === 2 && saved.every((side) => Array.isArray(side) && side.length === 2 && sideOk(side))) return saved.map((side) => side.slice());
    return FIRST_MAKE.map((side) => side.slice());
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    for (const [index, [base, times]] of draft.entries()) {
      $(`bigger-make-base-${index}`).textContent = fill(T.make.base, { n: base });
      $(`bigger-make-times-${index}`).textContent = fill(T.make.times, { k: times });
    }
    for (const button of $('make-bigger').querySelectorAll('button[data-side]')) {
      const side = draft[Number(button.dataset.side)];
      const at = button.dataset.what === 'base' ? 0 : 1;
      const range = at === 0 ? MAKE_BASE : MAKE_TIMES;
      const step = Number(button.dataset.step);
      button.disabled = step < 0 ? side[at] <= range[0] : side[at] >= range[1];
    }
    const item = { ask: 'pick', sides: draft };
    drawPair($('bigger-make-board'), itemView(item, { open: made !== null }));
    $('bigger-make-result').textContent = made ? made.line : '';
  }

  /** 단추 하나: 한 쪽의 곱하는 수나 횟수를 바꾼다(끝을 넘으면 끝에 멈춘다) */
  function changeDraft(index, what, step) {
    const at = what === 'base' ? 0 : 1;
    const range = at === 0 ? MAKE_BASE : MAKE_TIMES;
    const side = draft[index];
    if (!side) return;
    const value = Math.max(range[0], Math.min(range[1], side[at] + step));
    if (value === side[at]) return;
    const had = made !== null;
    draft = draft.map((item, i) => (i === index ? item.map((number, j) => (j === at ? value : number)) : item.slice()));
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (had) frame.talkers.make.say(T.make.changed);
  }

  /** 선생님이 견준다: 더 큰 쪽, 숫자의 개수, 계산하지 않고 볼 수 있는 길(같은 곱하는 수로 바꾸기, 똑같은 묶음 수, 둘 다 큰 쪽) */
  function solveDraft() {
    const [a, b] = draft;
    const told = explain(a, b);
    const [k, f] = told.digits;
    const lines = [told.answer === 'same' ? T.make.same : T.make[`bigger-${told.answer}`]];
    lines.push(k === f ? fill(T.make.even, { k }) : fill(T.make.apart, { k, f, n: Math.abs(k - f) }));
    if (a[0] === b[0]) lines.push(T.make['one-base']);
    else if (a[1] === b[1]) lines.push(T.make['one-times']);
    else if (told.root) lines.push(fill(byEnd(T.make, 'root', told.root.root), { n: told.root.root, k: told.root.times[0], f: told.root.times[1] }));
    else if (told.groups) {
      const [v1, v2] = told.groups.values;
      const short = digitsOf(v1) <= SHORT_VALUE && digitsOf(v2) <= SHORT_VALUE;
      lines.push(short ? fill(byEnd(T.make, 'groups', v2), { n: told.groups.count, k: v1.toString(), f: v2.toString() }) : fill(T.make['groups-long'], { n: told.groups.count }));
    } else if (told.both) lines.push(T.make.both);
    else lines.push(T.make.none);
    const line = lines.join(' ');
    made = { line };
    drawMake();
    const now = new Date().toISOString();
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: now,
      endedAt: now,
      board: boardOfSides(a, b),
      solution: { answer: told.answer, digits: told.digits, root: told.root, groups: told.groups ? { count: told.groups.count, values: told.groups.values.map(String) } : null, both: told.both },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판): 고른 두 수를 견주는 물음 하나 */
  function madeBoard() {
    if (!draft) return null;
    const board = boardOfSides(draft[0], draft[1]);
    return checkBoard(board) === null ? board : null;
  }

  function playDraft() {
    const board = madeBoard();
    if (board) frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('bigger-pick-box').addEventListener('click', (event) => {
    const choice = event.target.closest?.('button')?.dataset.pick;
    if (choice) pick(choice);
  });
  $('bigger-put').addEventListener('click', put);
  $('bigger-next').addEventListener('click', next);
  $('bigger-group').addEventListener('click', toggleGroup);
  $('bigger-keys').addEventListener('click', (event) => {
    const key = event.target.closest?.('button')?.dataset.n;
    if (key) press(key);
  });
  $('make-bigger').addEventListener('click', (event) => {
    const button = event.target.closest?.('button[data-side]');
    if (button) changeDraft(Number(button.dataset.side), button.dataset.what, Number(button.dataset.step));
  });
  $('bigger-make-solve').addEventListener('click', solveDraft);
  $('bigger-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 물음들(src/core/bigger.js)
      at: 0, // 지금 물음의 차례
      results: [], // 펼친 물음마다 { ask: 'pick', pick, correct } 또는 { ask: 'digits', value, tries }
      typed: '', // 자물쇠에 넣는 중인 수
      lockTries: 0, // 지금 자물쇠에 넣어 본 수
      groups: [1, 1], // 카드마다 묶는 개수(묶어 보기)
      groupOn: false, // 지금 "묶어 보기"를 켜 두었는가
      groupShown: false, // 한 번이라도 켰는가
      groupCount: 0, // 켠 수
      groupMoveCount: 0, // 묶는 개수를 바꾼 수
      pickCount: 0, // 고른 수
      tryCount: 0, // 자물쇠를 열어 본 수
      wrongCount: 0, // 사실과 다른 답의 수(펼친 수와 다르게 고른 것, 열리지 않은 자물쇠)
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  function levelOk(saved) {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  }

  /** 적어 둔 펼친 물음들이 판과 맞는가 */
  function resultsOk(saved) {
    const { items } = saved.board;
    if (!Array.isArray(saved.results) || saved.results.length < saved.at || saved.results.length > saved.at + 1) return false;
    return saved.results.every((result, index) => {
      if (!result || result.ask !== items[index].ask) return false;
      if (result.ask === 'pick') return PICKS.includes(result.pick) && typeof result.correct === 'boolean';
      return count(result.value) && count(result.tries) && result.value === sideDigits(items[index].sides[0]);
    });
  }

  function validSaved(saved) {
    if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
    if (!Number.isInteger(saved.at) || saved.at < 0 || saved.at >= saved.board.items.length || !resultsOk(saved)) return false;
    // 마지막 물음을 펼친 판은 끝난 판이다(하던 판으로 적어 두지 않는다)
    if (saved.results.length === saved.board.items.length) return false;
    if (typeof saved.typed !== 'string' || !/^([1-9]\d?)?$/.test(saved.typed)) return false;
    if (!Array.isArray(saved.groups) || saved.groups.length !== 2 || !saved.groups.every((value) => Number.isInteger(value) && value >= 1 && value <= MAX_DIGITS)) return false;
    if (![saved.groupOn, saved.groupShown].every((value) => typeof value === 'boolean')) return false;
    return [saved.lockTries, saved.groupCount, saved.groupMoveCount, saved.pickCount, saved.tryCount, saved.wrongCount].every(count);
  }

  /** 작은 그림: 물음 하나(고르기는 두 쪽의 이름, 숫자 세기는 한 쪽과 "숫자 ?개") */
  function drawItem(root, item) {
    if (item.ask === 'digits') {
      drawMini(root, { lines: [[headOf(item.sides[0]), T.labels.unknown]] });
      return;
    }
    drawMini(root, { lines: item.sides.map(linesOf) });
  }

  const drawBlank = (root) => drawMini(root, { lines: FIRST_MAKE.map(linesOf) });

  return {
    id: FORMAT,
    T,
    padId: 'bigger-pad',
    makeId: 'make-bigger',
    // 두 카드와 펼친 수가 위아래로 길어진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-bigger-sample', blank: 'home-bigger-blank', ask: 'home-bigger-ask', play: 'home-bigger-play', pick: 'home-bigger-pick', make: 'home-bigger-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      try {
        return validSaved(saved);
      } catch {
        return false;
      }
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('bigger-board').hidden = !on;
      $('bigger-count').hidden = !on;
      $('bigger-group').hidden = !on;
      if (on) {
        // 펼친 물음은 되돌리지 않는다. 무르기와 처음으로를 감춘다
        $('undo').hidden = true;
        $('reset').hidden = true;
      }
    },
    enter() {
      flash = null;
    },
    draw,
    ended() {
      flash = null;
    },
    ruleLine: (round) => T.rules[round.mode],
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.results.length > 0 || round.groupCount > 0 || round.tryCount > 0 || round.typed !== '',
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { at: round.at, results: round.results.map((result) => ({ ...result })), groups: round.groups.slice(), groupOn: round.groupOn, typed: round.typed };
    },
    /** 이 판보다 작은 판: 곱하는 수는 그대로 두고 횟수를 줄인, 같은 답의 물음들 */
    smaller: (round, turn) => smallerBigger({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: true, items: solution.items.map((item) => ({ ...item })) },
        // 질문 힌트와 "묶어 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.groupShown ? 1 : 0),
        groupShown: round.groupShown,
        groupCount: round.groupCount,
        groupMoveCount: round.groupMoveCount,
        // 판을 떠날 때의 모습: 지금 물음의 차례, 펼친 물음마다 고른 것(또는 자물쇠에 넣은 수와 넣어 본 수)
        at: round.at,
        results: round.results,
        pickCount: round.pickCount,
        tryCount: round.tryCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo() {},
    reset() {},
    /** 글자판이 있는 기기: 자물쇠의 숫자와 지우기, 넣기. 고르는 단추는 저마다 Enter와 빈칸 글쇠로 누른다 */
    onKey(event) {
      const { round } = frame;
      if (!round || $('bigger-pad').hidden || round.done || itemOf(round).ask !== 'digits' || revealed(round)) return;
      if (/^\d$/.test(event.key)) press(event.key);
      else if (event.key === 'Backspace') press('erase');
      else if (event.key === 'Enter' && !event.target.closest?.('button')) put();
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawItem(root, board.items[0]);
    },
    drawBlank,
    /** 하던 판과 공책의 그림: 지금 물음 */
    drawResume(root, saved) {
      const items = saved.board?.items;
      if (!Array.isArray(items) || items.length === 0) {
        drawBlank(root);
        return;
      }
      const at = Number.isInteger(saved.at) && saved.at >= 0 && saved.at < items.length ? saved.at : 0;
      drawItem(root, items[at]);
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판의 첫 물음 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBlank(root);
        return;
      }
      drawItem(root, generateBoard(entry.level, entry.picture.seed).board.items[0]);
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
