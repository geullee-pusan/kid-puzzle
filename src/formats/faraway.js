// 별까지 몇 년: 판 화면에서 이 형식이 맡는 부분(갈 곳, 탈것, 걸리는 시간의 카드, 칸을 고르는 단추, 빠르기 바꿔 보기, 숫자 개수 보기,
// 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/faraway.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판에는 물음이 셋 있고 하나씩 차례로 나온다(src/core/faraway-ladder.js).
//   걸리는 시간 물음: 갈 곳까지 그 탈것으로 쉬지 않고 가면 걸리는 시간이 어느 칸(1, 10, 백, 천, 만 …)의 수인지 고른다.
//   열 배 물음: 처음 빠르기로 걸리는 시간은 보여 주고, 빠르기를 열 배나 백 배로 했을 때의 칸을 고른다.
// 고르면 컴퓨터가 나눈 값(앞의 두 숫자만 남긴 값)을 보여 주고, 선생님은 고른 칸과 몇 칸 차이인지 사실로 말한다. 틀렸다고 하지 않는다.
// 기록에는 두 칸 이상 차이 난 물음만 wrongCount로 센다(한 칸 차이는 어림으로 가까운 것으로 본다).
// 고른 뒤에는 오른쪽 칸의 "빠르기 바꿔 보기"로 탈것(열 배 물음은 빠르기의 배)을 바꾸면 걸리는 시간을 바로 다시 보여 준다.
// "다음 물음으로"를 눌러야 다음 물음으로 간다. 마지막 물음을 고르면 판이 끝난다. 되돌릴 것이 없어서 무르기와 처음으로는 감춘다.
// 왼쪽 칸의 "숫자 개수 보기"를 켜면 거리와 탈것이 가는 거리의 숫자가 몇 개인지 적는다. 답은 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/faraway.json';
import { FIRST_MAKE, LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeBoard as boardOf, nextSeed, rungOf, solveOnce } from '../core/faraway-ladder.js';
import { DISTANCE, PLACES, RIDES, RUNG_COUNT, TIMES, askedTimes, baseLineOf, checkBoard, closeness, copyBoard, digitsOf, perUnit, readItem, readOf, rungOf as rungOfTime, shownOf, timeOf, trailingZeros, unitFor } from '../core/faraway.js';
import { smallerFaraway } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { cancelCard, drawMini, drawTrip, tableCard, tripsCard } from '../ui/faraway-board.js';

const FORMAT = 'faraway';
const MODES = ['near', 'moon', 'nearest', 'ten', 'light', 'made'];

const count = (value) => Number.isInteger(value) && value >= 0;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createFaraway(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 고른 곳과 탈것
  let made = null; // 직접 만들기에서 선생님이 나눈 것(한 번 나눈 뒤에는 바꿀 때마다 다시 나눈다)

  // 칸 단추에 처음 적혀 있는 "0이 몇 개"(펼친 뒤 표시를 지울 때 되돌린다)
  const rungButtons = [...$('faraway-rungs').querySelectorAll('button[data-rung]')];
  const zerosText = rungButtons.map((button) => button.querySelector('.fw-rung-zeros').textContent);

  // ---- 수를 글로 ----
  /** 읽는 꼴: 11억 4000만. 만, 억, 조로 끝나면 뒤에 오는 말과 띄운다 */
  function reading(value) {
    const parts = readOf(value);
    const text = parts.map((part) => `${part.text}${T.groupUnits[part.at]}`).join(' ');
    return parts.at(-1).at > 0 ? `${text} ` : text;
  }
  const kmOf = (value) => fill(T.labels.km, { face: reading(value) });
  /** 탈것이 가는 거리(정한 빠르기에서 정확히 셈한 값이라 "쯤"을 붙이지 않는다) */
  const speedOf = (value) => fill(T.labels.speed, { face: reading(value) });
  /** 걸린 시간의 양: 11억 4000만 년 */
  const amountOf = (time, unit) => fill(T.units[unit], { face: reading(shownOf(time)) });
  const countOf = (value) => fill(T.tool.count, { k: digitsOf(value) });

  // ---- 판의 모습 ----
  const itemOf = (round) => round.board.items[round.at];
  /** 지금 물음을 펼쳤는가(골랐는가) */
  const revealed = (round) => round.results.length > round.at;
  const isLast = (round) => round.at === round.board.items.length - 1;

  /** 지금 보는 탈것과 빠르기의 배(빠르기 바꿔 보기로 바꾼 것) */
  function lookOf(item, look) {
    if (item.ask === 'ten') return { ride: item.ride, times: look?.times ?? item.times };
    return { ride: look?.ride ?? item.ride, times: 1 };
  }
  /** 바꿔 본 것을 말할 때의 앞말: "걸어서 가면", "열 배 빠르게 가면" */
  const goOf = (item, seen) => (item.ask === 'ten' ? T.fastGo[seen.times] : T.go[seen.ride]);

  /**
   * 물음 하나의 카드들(판, 풀이, 그림이 같이 쓴다).
   * @param {object} item 물음
   * @param {object} more { open: 걸린 시간을 보일까, look: 바꿔 본 것, tool: 숫자 개수를 적을까 }
   */
  function itemView(item, { open, look = null, tool = false }) {
    const seen = lookOf(item, look);
    const distance = DISTANCE[item.place];
    const place = {
      kind: 'place',
      label: T.labels.where,
      head: T.placeTo[item.place],
      aria: fill(T.labels.card, { face: T.labels.where, no: T.placeTo[item.place] }),
      number: { value: distance, reading: kmOf(distance), count: tool ? countOf(distance) : null },
    };
    // 탈것: 맨 위 줄(1시간 동안, 빛은 1초 동안), 단위가 다르고 단위 동안 가는 거리가 정수면 그 거리를 큰 수로
    const base = baseLineOf(seen.ride);
    const per = perUnit(seen.ride, item.unit);
    const long = item.unit !== base.unit && per !== null;
    const shown = long ? per : base.value;
    const ride = {
      kind: 'ride',
      label: T.labels.how,
      head: T.rides[seen.ride],
      tag: seen.times > 1 ? fill(T.labels.faster, { face: T.fast[seen.times] }) : null,
      aria: fill(T.labels.card, { face: T.labels.how, no: T.rides[seen.ride] }),
      lines: long ? [fill(T.labels.base, { no: T.per[base.unit], face: reading(base.value) })] : [],
      number: { head: fill(T.labels.nonstop, { no: T.per[long ? item.unit : base.unit] }), value: shown, reading: speedOf(shown), count: tool ? countOf(shown) : null },
    };
    const time = { kind: 'time', label: T.labels.took, head: '', aria: T.labels.took, lines: [] };
    const asked = timeOf(item.place, seen.ride, item.unit, seen.times);
    // 열 배 물음: 처음 빠르기로 걸리는 시간을 먼저 적고, 바꾼 빠르기로 걸리는 시간을 묻는다
    const then = item.ask === 'ten' ? T.fastGo[seen.times] : null;
    if (then) time.lines.push(`${T.labels.first} ${fill(T.labels.amount, { face: amountOf(timeOf(item.place, item.ride, item.unit), item.unit) })}`);
    if (!open) {
      time.ask = { head: then ? `${then} ${T.ask[item.unit]}` : T.ask[item.unit], mark: T.labels.unknown };
    } else {
      const rung = rungOfTime(asked);
      if (rung < 0) {
        time.lines.push(fill(T.status.less, { no: goOf(item, seen), face: T.one[item.unit] }));
      } else {
        const value = shownOf(asked);
        time.number = { head: then, value, reading: fill(T.labels.amount, { face: amountOf(asked, item.unit) }), count: null };
        // 칸은 천억까지다. 바꿔 본 탈것으로 그보다 길면 숫자 개수만 적는다
        const digits = digitsOf(asked.num / asked.den);
        time.rung = rung < RUNG_COUNT ? fill(T.labels.rung, { k: digits, face: T.rungs[rung] }) : fill(T.tool.count, { k: digits });
      }
    }
    return { units: T.groupUnits, cards: [place, ride, time] };
  }

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const playing = !round.done;
    const item = itemOf(round);
    const open = revealed(round);
    drawTrip($('faraway-board'), itemView(item, { open, look: open ? round.look : null, tool: round.toolOn && playing }));
    // 고른 뒤에는 걸리는 시간의 카드가 보이게 판을 맨 아래까지 굴린다
    if (open) $('faraway-board').scrollTop = $('faraway-board').scrollHeight;
    $('faraway-status').textContent = flash ?? statusOf(round, item, open);
    $('faraway-at').textContent = String(round.at + 1);
    $('faraway-total').textContent = String(round.board.items.length);
    drawPad(round, item, playing, open);
    // 도구: 숫자 개수 보기. 끝난 판에서는 누를 수 없다
    $('faraway-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('faraway-tool').setAttribute('aria-pressed', String(round.toolOn && playing));
    $('faraway-tool').disabled = !playing;
    frame.showWhy();
  }

  function statusOf(round, item, open) {
    if (round.done && round.outcome === 'solved') return T.status.done;
    if (!open) return T.status.pick;
    const seen = lookOf(item, round.look);
    const time = timeOf(item.place, seen.ride, item.unit, seen.times);
    if (rungOfTime(time) < 0) return fill(T.status.less, { no: goOf(item, seen), face: T.one[item.unit] });
    return fill(T.status.shown, { no: goOf(item, seen), face: amountOf(time, item.unit) });
  }

  /** 오른쪽 칸: 묻는 말, 칸 단추(펼친 뒤에는 고른 칸과 센 칸의 표시), 빠르기 바꿔 보기, 다음 물음으로 */
  function drawPad(round, item, playing, open) {
    $('faraway-ask').textContent = item.ask === 'ten' ? `${T.fastGo[item.times]} ${T.ask[item.unit]}` : T.ask[item.unit];
    const result = open ? round.results[round.at] : null;
    const truth = open ? frame.solution.items[round.at].rung : null;
    rungButtons.forEach((button, index) => {
      const picked = result?.rung === index;
      const found = truth === index;
      button.disabled = !playing || open;
      button.classList.toggle('picked', picked);
      button.classList.toggle('found', found);
      const mark = picked && found ? T.labels.both : found ? T.labels.found : picked ? T.labels.picked : null;
      button.querySelector('.fw-rung-zeros').textContent = mark ?? zerosText[index];
      button.setAttribute('aria-label', mark ? `${fill(T.labels.boxLabel, { face: T.rungs[index] })}, ${mark}` : fill(T.labels.boxLabel, { face: T.rungs[index] }));
    });
    // 빠르기 바꿔 보기: 펼친 물음에서만. 걸리는 시간 물음은 탈것, 열 배 물음은 빠르기의 배
    const switching = playing && open;
    $('faraway-rung-note').hidden = open;
    $('faraway-speed-box').hidden = !switching;
    if (switching) {
      const seen = lookOf(item, round.look);
      const choices = item.ask === 'ten' ? TIMES.map((times) => ({ key: String(times), text: T.fast[times], on: times === seen.times })) : RIDES.map((ride) => ({ key: ride, text: T.rides[ride], on: ride === seen.ride }));
      const box = $('faraway-speeds');
      box.replaceChildren(
        ...choices.map((choice) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'btn fw-speed';
          button.dataset.speed = choice.key;
          button.textContent = choice.text;
          button.setAttribute('aria-pressed', String(choice.on));
          return button;
        }),
      );
    }
    $('faraway-next').hidden = !(playing && open && !isLast(round));
  }

  // ---- 칸 고르기 ----
  /** 고른 뒤 선생님이 하는 말: 고른 칸, 나눈 값, 몇 칸 차이인지 */
  function factOf(item, chosen, answer) {
    const time = timeOf(item.place, item.ride, item.unit, askedTimes(item));
    const near = closeness(chosen, answer.rung);
    const relation = near.gap === 0 ? T.play.same : fill(T.play[answer.rung > chosen ? 'bigger' : 'smaller'], { n: near.gap });
    return [fill(T.play.picked, { face: T.rungs[chosen] }), fill(T.play.result, { face: amountOf(time, item.unit) }), relation];
  }

  function pick(chosen) {
    const { round, solution } = frame;
    if (!round || round.done || !Number.isInteger(chosen) || chosen < 0 || chosen >= RUNG_COUNT) return;
    if (revealed(round)) return;
    const item = itemOf(round);
    const answer = solution.items[round.at];
    const near = closeness(chosen, answer.rung);
    round.results = [...round.results, { rung: chosen, kind: near.kind, gap: near.gap }];
    round.pickCount += 1;
    round.look = null;
    round.answers.push({ t: frame.stamp(), answer: `rung:${round.at}:${chosen}`, correct: near.kind !== 'far', guess: near.kind === 'same' ? null : chosen });
    frame.note('answer', { answer: chosen, kind: near.kind, item: round.at });
    flash = null;
    // 고른 칸과 달라도 틀렸다고 하지 않는다. 두 칸 이상 차이 난 것만 기록에 적는다
    if (near.kind === 'far') round.wrongCount += 1;
    if (isLast(round)) {
      frame.finish('solved');
      return;
    }
    draw();
    frame.persist();
    frame.say(factOf(item, chosen, answer).join(' '));
  }

  /** 빠르기 바꿔 보기: 탈것(또는 빠르기의 배)을 바꾸면 걸리는 시간을 바로 다시 보여 준다 */
  function switchSpeed(key) {
    const { round } = frame;
    if (!round || round.done || !revealed(round)) return;
    const item = itemOf(round);
    let look;
    if (item.ask === 'ten') {
      const times = Number(key);
      if (!TIMES.includes(times)) return;
      look = { times };
    } else {
      if (!RIDES.includes(key)) return;
      look = { ride: key };
    }
    round.look = look;
    round.switchCount += 1;
    flash = null;
    frame.note('speed', look);
    draw();
    frame.persist();
    const seen = lookOf(item, look);
    const time = timeOf(item.place, seen.ride, item.unit, seen.times);
    if (rungOfTime(time) < 0) frame.say(fill(T.play['switch-less'], { no: goOf(item, seen), face: T.one[item.unit] }));
    else frame.say(fill(T.play.switch, { no: goOf(item, seen), face: amountOf(time, item.unit) }));
  }

  /** "다음 물음으로" */
  function next() {
    const { round } = frame;
    if (!round || round.done || !revealed(round) || isLast(round)) return;
    round.at += 1;
    round.look = null;
    flash = null;
    frame.note('next', { item: round.at });
    draw();
    frame.persist();
    frame.say(T.play.next);
  }

  // ---- 숫자 개수 보기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('digits-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 마지막 물음의 사실과 한 일 ----
  function rightLine(round, solution) {
    const parts = [];
    const at = round.board.items.length - 1;
    const result = round.results[at];
    if (result) parts.push(...factOf(round.board.items[at], result.rung, solution.items[at]));
    parts.push(round.board.items.length === 1 ? T.right['done-one'] : fill(T.right.done, { k: round.board.items.length }));
    // 이 형식의 판을 처음 끝까지 했으면 "왜 그럴까?"가 열렸다고 알려 준다
    const finished = new Set(frame.records().filter((record) => record.kind === 'round' && record.format === FORMAT && record.outcome === 'solved').map((record) => record.id));
    if (!round.side && finished.size === 1 && finished.has(round.id)) parts.push(T.right['why-open']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row fw-row-list';
    row.append(...cards);
    return row;
  }

  /** 물음 하나를 그림의 한 줄로: "가장 가까운 별까지, 걷기"와 걸린 시간 */
  function tripRow(item, times = askedTimes(item)) {
    const time = timeOf(item.place, item.ride, item.unit, times);
    const head = fill(T.labels.card, { face: T.placeTo[item.place], no: item.ask === 'ten' ? `${T.rides[item.ride]} ${fill(T.labels.faster, { face: T.fast[times] })}` : T.rides[item.ride] });
    const reading = fill(T.labels.amount, { face: amountOf(time, item.unit) });
    return { head, value: shownOf(time), reading, aria: `${head}, ${reading}` };
  }

  /** 풀이: 물음마다 걸린 시간과 칸(줄마다 "17년쯤, 10 칸이에요") */
  function solutionPages(round) {
    const rows = round.board.items.map((item) => {
      const time = timeOf(item.place, item.ride, item.unit, askedTimes(item));
      return { ...tripRow(item), reading: fill(T.solution.note, { face: amountOf(time, item.unit), no: T.rungs[rungOfTime(time)] }) };
    });
    return [{ say: T.solution.say, nodes: [rowOf([tripsCard({ units: T.groupUnits, rows }, null)])] }];
  }

  /** "왜 그럴까?"의 그림 하나 */
  function figureOf(figure) {
    if (figure.trips) return tripsCard({ units: T.groupUnits, rows: figure.trips.map((text) => tripRow(readItem(text), 1)) }, figure.note);
    if (figure.speeds) {
      const item = readItem(figure.speeds);
      const rows = figure.times.map((times) => {
        const time = timeOf(item.place, item.ride, item.unit, times);
        return [speedOf(baseLineOf(item.ride, times).value), fill(T.labels.amount, { face: amountOf(time, item.unit) }), T.rungs[rungOfTime(time)]];
      });
      return tableCard({ head: T.whyTable.speedHead, rows }, figure.note);
    }
    if (figure.cancel) {
      const [a, b] = figure.cancel.map((text) => BigInt(text));
      const gone = Math.min(trailingZeros(a), trailingZeros(b));
      const step = 10n ** BigInt(gone);
      const after = [a / step, b / step];
      const result = after[0] % after[1] === 0n ? after[0] / after[1] : null;
      return cancelCard({ units: T.groupUnits, a, b, gone, after, result, divide: T.whyTable.divide, equals: T.whyTable.equals }, figure.note);
    }
    // 이 판의 값과 더 자세한 값
    const rows = figure.values.map((row) => {
      if (row.place) return [T.placeTo[row.place], reading(DISTANCE[row.place]).trim(), row.closer];
      if (row.ride) {
        const base = baseLineOf(row.ride);
        return [row.ride === 'light' ? T.whyTable.lightRide : fill(T.whyTable.ride, { face: T.rides[row.ride] }), reading(base.value).trim(), row.closer];
      }
      return [T.whyTable.year, T.whyTable.yearOurs, row.closer];
    });
    return tableCard({ head: T.whyTable.valueHead, rows }, figure.note);
  }

  /**
   * "왜 그럴까?": 걸어서 별까지 11억 년(로켓으로도 11만 년) → 빠르기를 열 배로 하면 0이 하나 빠진다 → 두 수의 0을 함께 지우기(그리고 0이 하나뿐인 수)
   * → 빛은 1초쯤, 8분쯤, 4년쯤 → 광년과 10¹³, 지수, 이 판의 어림한 값. 판을 한 번 끝까지 한 뒤에 열린다.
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

  // ---- 직접 만들기: 갈 곳과 탈것을 고르면 선생님이 나눈다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && PLACES.includes(saved.place) && RIDES.includes(saved.ride)) return { place: saved.place, ride: saved.ride };
    return { ...FIRST_MAKE };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  /** 선생님이 나눈 말: 걸리는 시간, 숫자 개수와 칸 */
  function madeLines() {
    const { place, ride } = draft;
    const unit = unitFor(place, ride);
    if (!unit) return [fill(T.make.less, { no: T.go[ride] })];
    const time = timeOf(place, ride, unit);
    const rung = rungOfTime(time);
    const digits = digitsOf(time.num / time.den);
    const lines = [fill(T.make.result, { no: T.go[ride], face: amountOf(time, unit) })];
    // 직접 만들기의 단위는 시간이 1 이상인 가장 긴 단위라서 칸이 늘 천억 안쪽이다(가장 긴 것이 걸어서 가장 가까운 별까지 십억 칸)
    lines.push(fill(T.make.rung, { k: digits, face: T.rungs[rung] }));
    if (unit !== 'year') lines.push(T.make.unit);
    return lines;
  }

  function drawMake() {
    for (const button of $('make-faraway').querySelectorAll('button[data-place]')) button.setAttribute('aria-pressed', String(button.dataset.place === draft.place));
    for (const button of $('make-faraway').querySelectorAll('button[data-ride]')) button.setAttribute('aria-pressed', String(button.dataset.ride === draft.ride));
    const unit = unitFor(draft.place, draft.ride) ?? 'second';
    const item = { ask: 'trip', place: draft.place, ride: draft.ride, unit };
    drawTrip($('faraway-make-board'), itemView(item, { open: made !== null }));
    if (made) $('faraway-make-board').scrollTop = $('faraway-make-board').scrollHeight;
    $('faraway-make-result').textContent = made ? made.line : '';
    $('faraway-make-play').disabled = madeBoard() === null;
  }

  /** 단추 하나: 갈 곳이나 탈것을 바꾼다. 한 번 나눈 뒤에는 바로 다시 나눈다(빠르기를 바꾸면 햇수를 다시 보여 준다) */
  function changeDraft(what, key) {
    if (what === 'place' ? !PLACES.includes(key) : !RIDES.includes(key)) return;
    if (draft[what] === key) return;
    draft = { ...draft, [what]: key };
    log.saveDraft(draft, FORMAT);
    if (made) {
      made = { line: madeLines().join(' ') };
      drawMake();
      frame.talkers.make.say(made.line);
      return;
    }
    drawMake();
  }

  /** 선생님이 나눈다 */
  function solveDraft() {
    const line = madeLines().join(' ');
    made = { line };
    drawMake();
    const { place, ride } = draft;
    const unit = unitFor(place, ride);
    const time = unit ? timeOf(place, ride, unit) : null;
    const now = new Date().toISOString();
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: now,
      endedAt: now,
      board: madeBoard() ?? { items: [] },
      solution: { place, ride, unit, rung: time ? rungOfTime(time) : -1, shown: time ? shownOf(time).toString() : '0' },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판): 고른 곳과 탈것의 걸리는 시간 물음 하나 */
  function madeBoard() {
    if (!draft) return null;
    return boardOf(draft.place, draft.ride);
  }

  function playDraft() {
    const board = madeBoard();
    if (board) frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('faraway-rungs').addEventListener('click', (event) => {
    const button = event.target.closest?.('button[data-rung]');
    if (button) pick(Number(button.dataset.rung));
  });
  $('faraway-speeds').addEventListener('click', (event) => {
    const button = event.target.closest?.('button[data-speed]');
    if (button) switchSpeed(button.dataset.speed);
  });
  $('faraway-next').addEventListener('click', next);
  $('faraway-tool').addEventListener('click', toggleTool);
  $('make-faraway').addEventListener('click', (event) => {
    const place = event.target.closest?.('button[data-place]');
    if (place) changeDraft('place', place.dataset.place);
    const ride = event.target.closest?.('button[data-ride]');
    if (ride) changeDraft('ride', ride.dataset.ride);
  });
  $('faraway-make-solve').addEventListener('click', solveDraft);
  $('faraway-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 물음들(src/core/faraway.js)
      at: 0, // 지금 물음의 차례
      results: [], // 고른 물음마다 { rung: 고른 칸, kind: 'same'|'near'|'far', gap: 몇 칸 차이 }
      look: null, // 빠르기 바꿔 보기로 바꾼 것({ ride } 또는 { times }, 없으면 null)
      toolOn: false, // 지금 "숫자 개수 보기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
      pickCount: 0, // 칸을 고른 수
      switchCount: 0, // 빠르기를 바꿔 본 수
      wrongCount: 0, // 두 칸 이상 차이 나게 고른 물음의 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  function levelOk(saved) {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  }

  /** 적어 둔 고른 칸들이 판과 맞는가 */
  function resultsOk(saved) {
    if (!Array.isArray(saved.results) || saved.results.length < saved.at || saved.results.length > saved.at + 1) return false;
    const answers = solveOnce(saved.board).items;
    return saved.results.every((result, index) => {
      if (!result || !Number.isInteger(result.rung) || result.rung < 0 || result.rung >= RUNG_COUNT) return false;
      const near = closeness(result.rung, answers[index].rung);
      return result.kind === near.kind && result.gap === near.gap;
    });
  }

  function lookOk(saved) {
    if (saved.look === null) return true;
    if (!saved.look || typeof saved.look !== 'object' || saved.results.length <= saved.at) return false;
    const item = saved.board.items[saved.at];
    if (item.ask === 'ten') return TIMES.includes(saved.look.times) && saved.look.ride === undefined;
    return RIDES.includes(saved.look.ride) && saved.look.times === undefined;
  }

  function validSaved(saved) {
    if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
    if (!Number.isInteger(saved.at) || saved.at < 0 || saved.at >= saved.board.items.length || !resultsOk(saved)) return false;
    // 마지막 물음을 고른 판은 끝난 판이다(하던 판으로 적어 두지 않는다)
    if (saved.results.length === saved.board.items.length) return false;
    if (!lookOk(saved)) return false;
    if (![saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean')) return false;
    return [saved.toolCount, saved.pickCount, saved.switchCount, saved.wrongCount].every(count);
  }

  /** 작은 그림: 물음 하나(갈 곳, 탈것, 묻는 말) */
  function drawItem(root, item) {
    const ask = item.ask === 'ten' ? fill(T.mini.ten, { face: T.fast[item.times] }) : T.mini[item.unit];
    drawMini(root, { lines: [T.places[item.place], T.rides[item.ride], ask] });
  }

  const drawBlank = (root) => drawMini(root, { lines: [T.places[FIRST_MAKE.place], T.rides[FIRST_MAKE.ride], T.mini.year] });

  return {
    id: FORMAT,
    T,
    padId: 'faraway-pad',
    makeId: 'make-faraway',
    // 카드 셋이 위아래로 길다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-faraway-sample', blank: 'home-faraway-blank', ask: 'home-faraway-ask', play: 'home-faraway-play', pick: 'home-faraway-pick', make: 'home-faraway-make' },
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
      $('faraway-board').hidden = !on;
      $('faraway-count').hidden = !on;
      $('faraway-tool').hidden = !on;
      if (on) {
        // 고른 물음은 되돌리지 않는다. 무르기와 처음으로를 감춘다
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
    touched: (round) => round.results.length > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { at: round.at, results: round.results.map((result) => ({ ...result })), look: round.look ? { ...round.look } : null, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 탈것과 단위는 그대로 두고 더 가까운 곳으로 바꾼 물음들 */
    smaller: (round, turn) => smallerFaraway({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: true, items: solution.items.map((item) => ({ ...item, base: item.base ? { ...item.base } : null })) },
        // 질문 힌트와 "숫자 개수 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 모습: 지금 물음의 차례, 고른 물음마다 고른 칸과 차이
        at: round.at,
        results: round.results,
        pickCount: round.pickCount,
        switchCount: round.switchCount,
        // 수준 맞추기가 보는 "틀린 답"의 수(두 칸 이상 차이 난 물음)
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo() {},
    reset() {},
    /** 글자판이 있는 기기: 단추는 저마다 Enter와 빈칸 글쇠로 누른다 */
    onKey() {},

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
