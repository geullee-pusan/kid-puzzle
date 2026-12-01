// 아무렇게나 누르기: 판 화면에서 이 형식이 맡는 부분(누르기 판과 컴퓨터의 가려 둔 짐작, 진짜 동전 찾기, 같은 면이 몇 번 이어질까,
// "컴퓨터의 공책", 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/random.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판의 종류(mode)
//   press  아무렇게나 눌러 보기(1단계): 해와 달을 n번 누른다. 누를 때마다 컴퓨터가 미리 가려 둔 짐작을 보여 준다. 다 누르면 끝난다.
//          끝나면 같은 방법으로 진짜 동전 n번을 맞혀 본 줄을 판에 보이고, 동전 1,000번을 맞힌 수를 말한다. "컴퓨터의 공책"은 왼쪽 칸의 도구다.
//   fool   컴퓨터 속여 보기(4단계): 공책이 오른쪽 칸에 늘 보인다. 다 누르면 끝난다.
//   least  가장 적게 맞히게(5단계): 공책 없이 n번 누른다. 다 누르면 끝난다. 맞힌 수가 많다 적다 하지 않고 사실만 말한다.
//   pick   진짜 동전 찾기(2단계): 두 줄 가운데 하나를 고르면 끝나고, 두 줄이 무엇인지와 가장 길게 이어진 수, 바뀐 수를 보인다.
//          진짜 동전이 아닌 줄을 고른 것은 기록의 wrongCount에 센다(화면에서는 사실만 말한다).
//   made   직접 만든 줄과 진짜 동전 줄로 된 진짜 동전 찾기. pick과 같다.
//   runs   같은 면이 몇 번 이어질까(3단계): 가장 길게 이어질 수를 짐작하고(맞다 다르다 하지 않는다) 동전 n번을 던진 뒤,
//          컴퓨터가 n번 던지기를 1,000번 해 보면 끝난다. 정확한 확률(셈)과 1,000번 해 본 수를 나란히 말한다.
// 컴퓨터의 짐작은 지금까지 누른 것만 보고 정해진다(src/core/random.js의 guessNext). 누르기 전에는 화면에 그리지 않는다.
// 무르기와 처음으로는 쓰지 않는다(누른 뒤에 보인 짐작을 보고 다시 누를 수 있으면 실험이 되지 않는다).
// "왜 그럴까?"는 누르기 판 하나와 동전 판(진짜 동전 찾기나 던지기) 하나를 끝까지 한 뒤에 열린다. 수학의 이름(확률)은 그 마지막 장에서만 말한다.
import T from '../content/random.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeOk, madePick, modeOf, nextSeed, rungOf } from '../core/random-ladder.js';
import {
  LIMITS,
  MANY,
  bookOf,
  checkBoard,
  coinRow,
  copyBoard,
  exactlyCount,
  facesOf,
  guessNext,
  lengthOf,
  longRowCount,
  longestRun,
  longestTally,
  perThousand,
  playAgainst,
  runsOf,
  solve,
  switchesOf,
} from '../core/random.js';
import { smallerRandom } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { barsNode, bookNode, card, drawMini, drawPick, drawPress, drawRuns, faceIcon, rowNode } from '../ui/random-board.js';

const FORMAT = 'random';
const MODES = ['press', 'fool', 'least', 'pick', 'made', 'runs'];
const PRESS_MODES = ['press', 'fool', 'least'];
const COIN_MODES = ['pick', 'made', 'runs'];
/** 던지기 판에서 선생님이 말하는 "같은 면이 몇 번 이상" */
const LONG = 5;

const count = (value) => Number.isInteger(value) && value >= 0;
const isFace = (value) => value === 0 || value === 1;
/** 큰 수는 세 자리마다 쉼표를 찍는다(1,000번) */
const big = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** 끝까지 한 판의 기록인가(작은 판은 빼고) */
const finished = (item) => item.kind === 'round' && item.format === FORMAT && item.outcome === 'solved' && item.side !== true;

/** "왜 그럴까?"가 열렸는가: 누르기 판 하나와 동전 판 하나를 끝까지 했다 */
export function whyOpen(records) {
  const done = records.filter(finished);
  return done.some((item) => PRESS_MODES.includes(item.mode)) && done.some((item) => COIN_MODES.includes(item.mode));
}

/** 1,000번 해 본 것은 한 번 센 것을 적어 둔다 */
const tallies = new Map();
function tallyOf(board) {
  const key = `${board.n}|${board.seed}`;
  if (!tallies.has(key)) tallies.set(key, longestTally(board.n, board.seed));
  return tallies.get(key);
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createRandom(frame) {
  const { $, log } = frame;
  let draft = null; // 직접 만들기에서 만드는 동전 줄
  let said = null; // 직접 만들기에서 선생님이 살펴본 말(줄을 고치면 지운다)

  const faceName = (kind, face) => T.faces[kind][face];
  const markLabel = (kind) => (index, face, hit) => fill(T.labels[hit ? 'mark-hit' : 'mark'], { no: index + 1, face: faceName(kind, face) });
  const runLabel = (kind) => (face, length) => fill(T.labels.run, { face: faceName(kind, face), k: length });
  const patternName = (pattern) => [(pattern >> 2) & 1, (pattern >> 1) & 1, pattern & 1].map((face) => faceName('press', face)).join(' ');

  /** 면의 줄 그림의 값 */
  function rowView(seq, kind, { hits = null, top = false, size = 'mid', label = '' } = {}) {
    return { seq, kind, hits, top, size, label, letters: T.faces.coin, markLabel: markLabel(kind), runLabel: runLabel(kind) };
  }

  /** 공책 그림의 값 */
  function bookView(seq, { now = true } = {}) {
    return {
      table: bookOf(seq),
      now: now && seq.length >= 3 ? seq.at(-3) * 4 + seq.at(-2) * 2 + seq.at(-1) : null,
      nowText: T.labels.now,
      count: (value) => fill(T.book.count, { k: value }),
      rowLabel: (pattern, [sun, moon]) => fill(T.labels.pattern, { face: patternName(pattern), k: sun, n: moon }),
      label: T.book.title,
    };
  }

  const showsBook = (round) => round.board.kind === 'press' && (round.board.goal === 'fool' || (round.board.goal === 'free' && round.bookOn));

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    if (board.kind === 'press') drawPressRound(round, playing);
    else if (board.kind === 'pick') drawPickRound(round, playing);
    else drawRunsRound(round, playing);
    $('random-status').textContent = statusOf(round);
    // 도구: 아무렇게나 눌러 보기에서만 왼쪽 칸에 있다
    const tool = board.kind === 'press' && board.goal === 'free';
    $('random-book').hidden = !tool;
    $('random-book').textContent = T.book[round.bookOn ? 'on' : 'off'];
    $('random-book').setAttribute('aria-pressed', String(round.bookOn));
    $('random-book').disabled = !playing;
    frame.showWhy();
  }

  function statusOf(round) {
    const { board } = round;
    if (board.kind === 'press') return T.status[round.done ? 'done' : 'press'];
    if (board.kind === 'pick') return T.status[round.done ? 'picked' : 'pick'];
    if (round.done) return T.status.many;
    if (!round.guessDone) return T.status.guess;
    if (!round.tossed) return T.status.toss;
    return fill(T.count.longest, { k: frame.solution.longest });
  }

  function drawPressRound(round, playing) {
    const { board } = round;
    const { presses } = round;
    const result = playAgainst(presses);
    const lastAt = presses.length - 1;
    const coin =
      round.done && board.goal === 'free' && presses.length === board.n
        ? {
            title: fill(T.press.coin, { n: board.n }),
            line: fill(T.press['coin-line'], { total: board.n, k: frame.solution.coinHits }),
            row: rowView(frame.solution.coin, 'coin', { hits: playAgainst(frame.solution.coin).hits, top: true, size: 'small' }),
          }
        : null;
    drawPress($('random-board'), {
      label: T.labels.board,
      guessTitle: { next: T.guess.next, last: T.guess.last },
      last: lastAt >= 0 ? { face: result.guesses[lastAt], hit: result.hits[lastAt], word: T.guess[result.hits[lastAt] ? 'hit' : 'miss'] } : null,
      empty: T.guess.none,
      next: playing && presses.length < board.n ? { text: T.guess.covered } : null,
      mine: { title: T.press.mine, row: rowView(presses, 'press', { hits: result.hits, top: round.done, size: board.n > 30 || coin ? 'mid' : 'big', label: T.press.mine }) },
      coin,
    });
    $('random-numbers').hidden = false;
    $('random-done').textContent = String(presses.length);
    $('random-of').textContent = String(board.n);
    $('random-hits').textContent = String(result.count);
    // 오른쪽 칸: 두 단추, 누른 수, 공책
    $('random-press-box').hidden = false;
    $('random-pick-box').hidden = true;
    $('random-runs-box').hidden = true;
    for (const face of [0, 1]) $(`random-press-${face}`).disabled = !playing;
    const [sun, moon] = facesOf(presses);
    $('random-faces').textContent = fill(T.press.faces, { k: sun, n: moon });
    const book = showsBook(round);
    $('random-book-box').hidden = !book;
    if (book) {
      $('random-book-table').replaceChildren(bookNode(bookView(presses)));
      $('random-book-empty').hidden = presses.length > 3;
    }
  }

  function drawPickRound(round, playing) {
    const { board } = round;
    const { solution } = frame;
    const shown = round.done;
    drawPick($('random-board'), {
      label: T.labels.coins,
      rows: board.rows.map((row, index) => ({
        title: fill(T.pick.row, { face: T.rows[index] }),
        tag: shown ? (index === board.coin ? T.pick.coin : T.pick[board.made ? 'mine' : 'person']) : '',
        facts: shown ? [fill(T.pick.longest, { k: solution.longest[index] }), fill(T.pick.switches, { k: solution.switches[index] })] : [],
        row: rowView(row, 'coin', { top: shown, size: row.length > 40 ? 'small' : 'mid', label: fill(T.pick.row, { face: T.rows[index] }) }),
        picked: round.pick === index,
        coin: shown && index === board.coin,
      })),
    });
    $('random-numbers').hidden = true;
    $('random-press-box').hidden = true;
    $('random-book-box').hidden = true;
    $('random-pick-box').hidden = false;
    $('random-runs-box').hidden = true;
    for (const index of [0, 1]) $(`random-pick-${index}`).disabled = !playing;
  }

  /** 1,000번 해 본 막대의 값 */
  function manyBars(round) {
    const { board } = round;
    const tally = tallyOf(board);
    const seen = tally.map((value, length) => (value > 0 ? length : null)).filter((length) => length !== null);
    const marks = [frame.solution.longest, ...(round.guess === null ? [] : [round.guess])];
    const from = Math.min(...seen, ...marks);
    const to = Math.max(...seen, ...marks);
    const rows = [];
    for (let length = from; length <= to; length++) {
      const tags = [];
      if (round.guess === length) tags.push(T.runs.mine);
      if (frame.solution.longest === length) tags.push(T.runs.own);
      rows.push({ label: fill(T.runs.bar, { k: length }), value: tally[length] ?? 0, valueLabel: fill(T.runs.count, { k: tally[length] ?? 0 }), tags });
    }
    return { rows, caption: fill(T.runs.caption, { n: board.n }), label: fill(T.runs.caption, { n: board.n }) };
  }

  function drawRunsRound(round, playing) {
    const { board } = round;
    const view = { label: T.labels.coins, title: T.labels.coins, letters: T.faces.coin, wait: T.runs.wait };
    if (round.done && round.many) view.bars = manyBars(round);
    else if (round.tossed) view.row = rowView(frame.solution.row, 'coin', { top: true, size: board.n > 50 ? 'small' : 'mid', label: T.labels.coins });
    drawRuns($('random-board'), view);
    $('random-numbers').hidden = true;
    $('random-press-box').hidden = true;
    $('random-book-box').hidden = true;
    $('random-pick-box').hidden = true;
    $('random-runs-box').hidden = false;
    const asking = playing && !round.guessDone;
    $('random-guesses').hidden = !asking;
    $('random-runs-ask').hidden = !asking;
    $('random-guess-line').hidden = !round.guessDone;
    if (round.guessDone) $('random-guess-line').textContent = round.guess === null ? T.runs['guess-none'] : fill(T.runs['guess-line'], { k: round.guess });
    $('random-toss').hidden = !(playing && round.guessDone && !round.tossed);
    $('random-toss').textContent = fill(T.runs.toss, { n: board.n });
    $('random-many').hidden = !(playing && round.tossed);
  }

  // ---- 누르기 ----
  function press(face) {
    const { round } = frame;
    if (!round || round.done || round.board.kind !== 'press' || !isFace(face) || round.presses.length >= round.board.n) return;
    // 컴퓨터의 짐작은 누르기 전까지 본 것으로 이미 정해져 있다
    const guess = guessNext(round.presses);
    round.presses = [...round.presses, face];
    round.moveCount += 1;
    frame.note('press', { face, guess, hit: guess === face });
    if (round.presses.length === round.board.n) {
      frame.finish('solved');
      return;
    }
    draw();
    frame.persist();
  }

  // ---- 도구: 컴퓨터의 공책 ----
  function toggleBook() {
    const { round } = frame;
    if (!round || round.done || round.board.kind !== 'press' || round.board.goal !== 'free') return;
    round.bookOn = !round.bookOn;
    const first = round.bookOn && !round.bookShown;
    if (round.bookOn) {
      round.bookShown = true;
      round.bookCount += 1;
    }
    frame.note('book', { on: round.bookOn });
    draw();
    frame.persist();
    if (first) frame.say(T.play.book);
  }

  // ---- 진짜 동전 찾기 ----
  function choose(index) {
    const { round } = frame;
    if (!round || round.done || round.board.kind !== 'pick' || !isFace(index)) return;
    const correct = index === round.board.coin;
    round.pick = index;
    round.moveCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `row:${index}`, correct });
    if (!correct) round.wrongCount += 1;
    frame.note('answer', { answer: index, correct });
    frame.finish('solved');
  }

  // ---- 같은 면이 몇 번 이어질까 ----
  /** 짐작을 적는다(모르겠어요는 null). 맞다 다르다 하지 않는다 */
  function noteGuess(value) {
    const { round } = frame;
    if (!round || round.done || round.board.kind !== 'runs' || round.guessDone) return;
    if (value !== null && !LIMITS.guesses.includes(value)) return;
    round.guessDone = true;
    round.guess = value;
    round.guessAt = frame.stamp();
    frame.note('guess', { guess: value });
    draw();
    frame.persist();
    frame.say(T.play[value === null ? 'skipped' : 'guessed']);
  }

  function toss() {
    const { round, solution } = frame;
    if (!round || round.done || round.board.kind !== 'runs' || !round.guessDone || round.tossed) return;
    round.tossed = true;
    round.moveCount += 1;
    frame.note('toss', { longest: solution.longest });
    draw();
    frame.persist();
    frame.say(fill(T.play.tossed, { k: solution.longest }));
  }

  function tossMany() {
    const { round } = frame;
    if (!round || round.done || round.board.kind !== 'runs' || !round.tossed) return;
    round.many = true;
    round.moveCount += 1;
    frame.note('many');
    frame.finish('solved');
  }

  // ---- 끝났을 때 하는 말: 한 일과 사실만 말한다 ----
  function rightLine(round, solution) {
    const { board } = round;
    const parts = [];
    if (board.kind === 'press') {
      parts.push(fill(T.right.hits, { total: board.n, k: playAgainst(round.presses).count }));
      if (board.goal === 'free') parts.push(fill(T.right['coin-many'], { k: solution.manyHits }));
      if (board.goal === 'least') parts.push(fill(T.right['coin-half'], { k: board.n / 2 }));
    } else if (board.kind === 'pick') {
      const coin = board.coin;
      const other = 1 - coin;
      parts.push(fill(T.right[round.pick === coin ? 'picked-coin' : 'picked-other'], { face: T.rows[coin] }));
      parts.push(fill(T.right[board.made ? 'made-runs' : 'pick-runs'], { k: solution.longest[coin], n: solution.longest[other] }));
      parts.push(fill(T.right[board.made ? 'made-switches' : 'pick-switches'], { k: solution.switches[coin], n: solution.switches[other] }));
    } else {
      const tally = tallyOf(board);
      parts.push(fill(T.right['runs-own'], { total: board.n, k: solution.longest }));
      parts.push(fill(T.right['runs-many'], { k: big(tally.slice(LONG).reduce((sum, value) => sum + value, 0)) }));
      parts.push(fill(T.right['runs-exact'], { k: perThousand(longRowCount(board.n, LONG)) }));
      if (round.guess !== null) parts.push(fill(T.right['guess-was'], { k: round.guess }));
    }
    // 이 판으로 "왜 그럴까?"가 열렸으면 알려 준다
    const records = frame.records();
    if (!round.side && whyOpen(records) && !whyOpen(records.filter((item) => item.id !== round.id))) parts.push(T.right['why-open']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row rd-figures';
    row.append(...cards);
    return row;
  }

  /** 동전을 n번 던질 때 가장 길게 이어지는 수마다 1,000번에 몇 번쯤인지(셈) */
  function exactBars(n, from, to) {
    const total = 2n ** BigInt(n);
    const rows = [];
    for (let length = from; length <= to; length++) {
      const value = perThousand({ count: exactlyCount(n, length), total });
      rows.push({ label: fill(T.runs.bar, { k: length }), value, valueLabel: fill(T.runs.count, { k: value }), tags: [] });
    }
    return { rows, caption: '', label: T.solution['note-exact'] };
  }

  function solutionPages(round, solution) {
    const { board } = round;
    if (board.kind === 'press') {
      const { presses } = round;
      if (presses.length === 0) return [{ say: T.solution['press-none'], nodes: [] }];
      const result = playAgainst(presses);
      return [
        {
          say: fill(T.solution.press, { total: presses.length, k: result.count }),
          get nodes() {
            return [rowOf([card(rowNode(rowView(presses, 'press', { hits: result.hits, top: true, size: 'big', label: T.press.mine })), T.press.under, { big: true })])];
          },
        },
        {
          say: T.solution.book,
          get nodes() {
            return [rowOf([card(bookNode(bookView(presses, { now: false })), T.solution['note-book'], { big: true })])];
          },
        },
      ];
    }
    if (board.kind === 'pick') {
      return [
        {
          say: fill(T.solution.pick, { face: T.rows[board.coin] }),
          get nodes() {
            const holder = document.createElement('div');
            drawPick(holder, {
              label: T.labels.coins,
              rows: board.rows.map((row, index) => ({
                title: fill(T.pick.row, { face: T.rows[index] }),
                tag: index === board.coin ? T.pick.coin : T.pick[board.made ? 'mine' : 'person'],
                facts: [fill(T.pick.longest, { k: solution.longest[index] }), fill(T.pick.switches, { k: solution.switches[index] })],
                row: rowView(row, 'coin', { top: true, size: 'mid' }),
                picked: round.pick === index,
                coin: index === board.coin,
              })),
            });
            return [rowOf([card(holder.firstChild, '', { big: true })])];
          },
        },
      ];
    }
    const total = 2n ** BigInt(board.n);
    const lengths = Array.from({ length: board.n }, (_, index) => index + 1).filter((length) => perThousand({ count: exactlyCount(board.n, length), total }) > 0);
    return [
      {
        say: fill(T.solution.runs, { n: board.n }),
        get nodes() {
          return [rowOf([card(barsNode(exactBars(board.n, lengths[0], lengths.at(-1))), T.solution['note-exact'], { big: true })])];
        },
      },
    ];
  }

  /** "왜 그럴까?"의 그림 하나. many는 한 장에 놓이는 그림의 수 */
  function figureOf(item, many) {
    const wide = many === 1;
    if (item.row) {
      const seq = [...item.row].map(Number);
      return card(rowNode(rowView(seq, item.kind, { hits: item.hits ? playAgainst(seq).hits : null, top: !item.hits, size: 'mid' })), item.note, { big: wide });
    }
    if (item.book) return card(bookNode(bookView([...item.book].map(Number), { now: false })), item.note, { big: wide });
    if (item.coin) {
      const seq = coinRow(item.coin.seed, item.coin.n);
      return card(rowNode(rowView(seq, 'coin', { hits: item.hits ? playAgainst(seq).hits : null, size: 'mid' })), item.note, { big: wide });
    }
    if (item.exact) return card(barsNode(exactBars(item.exact, item.from, item.to)), item.note, { big: wide });
    const pair = document.createElement('div');
    pair.className = 'rd-faces';
    pair.setAttribute('aria-label', T.labels.faces);
    pair.append(faceIcon('coin', 0, T.faces.coin[0]), faceIcon('coin', 1, T.faces.coin[1]));
    return card(pair, item.note, { big: wide });
  }

  /** "왜 그럴까?": 사람의 줄을 맞히는 컴퓨터 → 공책 → 사람은 자꾸 바꾼다 → 동전은 기억이 없다 → 동전은 길게 이어진다 → 그대로 통하지 않는 줄 → 이름(확률) */
  function whyPages() {
    if (!whyOpen(frame.records())) return null;
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map((item) => figureOf(item, slide.figures.length)))];
      },
    }));
  }

  // ---- 직접 만들기: 앞과 뒤를 눌러 동전 줄을 만든다. 선생님이 살펴본다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return Array.isArray(saved) && saved.length <= LIMITS.maxMade && saved.every(isFace) ? saved.slice() : [];
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판). 줄이 20개보다 짧으면 null */
  function madeBoard() {
    return draft && madeOk(draft) ? madePick(draft) : null;
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    said = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    $('random-make-board').replaceChildren(rowNode(rowView(draft, 'coin', { size: 'mid', label: T.labels.coins })));
    $('random-make-length').textContent = String(draft.length);
    for (const face of [0, 1]) $(`random-make-${face}`).disabled = draft.length >= LIMITS.maxMade;
    $('random-make-undo').disabled = draft.length === 0;
    $('random-make-clear').disabled = draft.length === 0;
    $('random-make-solve').disabled = !madeOk(draft);
    $('random-make-result').textContent = said ?? '';
  }

  function changeDraft(next) {
    // 선생님이 살펴본 뒤에 줄을 고치면, 앞의 줄에 한 말이 남지 않게 줄이 바뀌었다는 사실만 말한다
    const before = said !== null;
    draft = next;
    said = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (before) frame.talkers.make.say(T.make.changed);
  }

  /** 선생님이 살펴본다: 가장 길게 이어진 수, 묶음의 수, 진짜 동전이라면 그만큼 이어질 확률, 컴퓨터가 맞혔을 수 */
  function solveDraft() {
    if (!madeOk(draft)) return;
    const n = draft.length;
    const longest = longestRun(draft);
    const chance = perThousand(longRowCount(n, longest));
    const hits = playAgainst(draft).count;
    const lines = [fill(T.make.longest, { k: longest }), fill(T.make.runs, { k: runsOf(draft).length })];
    if (longest >= 2) lines.push(fill(T.make[chance >= 1000 ? 'always' : chance === 0 ? 'rare' : 'chance'], { total: n, k: longest, n: chance }));
    lines.push(fill(T.make.hits, { total: n, k: hits }));
    said = lines.join(' ');
    drawMake();
    const stamp = new Date().toISOString();
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: stamp,
      endedAt: stamp,
      board: madePick(draft),
      solution: { possible: true, n, longest, runs: runsOf(draft).length, switches: switchesOf(draft), chance, hits },
    });
    log.flush();
    frame.talkers.make.say(said);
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
  for (const face of [0, 1]) {
    $(`random-press-${face}`).querySelector('.rd-press-icon').replaceChildren(faceIcon('press', face));
    $(`random-press-${face}`).addEventListener('click', () => press(face));
    $(`random-pick-${face}`).addEventListener('click', () => choose(face));
    $(`random-make-${face}`).querySelector('.rd-press-icon').replaceChildren(faceIcon('coin', face, T.faces.coin[face]));
    $(`random-make-${face}`).addEventListener('click', () => {
      if (draft.length < LIMITS.maxMade) changeDraft([...draft, face]);
    });
  }
  $('random-book').addEventListener('click', toggleBook);
  $('random-guesses').addEventListener('click', (event) => {
    const value = event.target.closest('button')?.dataset.k;
    if (value === 'none') noteGuess(null);
    else if (value) noteGuess(Number(value));
  });
  $('random-toss').addEventListener('click', toss);
  $('random-many').addEventListener('click', tossMany);
  $('random-make-undo').addEventListener('click', () => {
    if (draft.length > 0) changeDraft(draft.slice(0, -1));
  });
  $('random-make-clear').addEventListener('click', () => {
    if (draft.length > 0) changeDraft([]);
  });
  $('random-make-solve').addEventListener('click', solveDraft);
  $('random-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 누르기, 진짜 동전 찾기, 던지기(src/core/random.js)
      presses: [], // 누른 것(0은 해, 1은 달), 누른 차례대로
      bookOn: false, // 지금 "컴퓨터의 공책"을 켜 두었는가(아무렇게나 눌러 보기)
      bookShown: false, // 한 번이라도 켰는가
      bookCount: 0, // 켠 수
      pick: null, // 진짜 동전이라고 고른 줄(0은 가, 1은 나)
      guessDone: false, // 짐작을 적었는가(던지기 판)
      guess: null, // 그 짐작(가장 길게 이어질 수. 모르겠어요는 null). 맞다 다르다 하지 않는다
      guessAt: null, // 짐작을 적은 때(초)
      tossed: false, // 동전을 던졌는가
      many: false, // 컴퓨터가 1,000번 해 보았는가
      moveCount: 0, // 누른 수, 고른 수, 던진 수
      wrongCount: 0, // 진짜 동전이 아닌 줄을 고른 수
    };
  }

  /** 적어 둔 판의 단계가 판과 맞는가 */
  function levelOk(saved) {
    const { board } = saved;
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && board.kind === 'pick' && board.made === true;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode && modeOf(board) === saved.mode;
  }

  function validSaved(saved) {
    if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
    const { board } = saved;
    if (!Array.isArray(saved.presses) || !saved.presses.every(isFace)) return false;
    // 다 누른 판, 고른 판, 1,000번 해 본 판은 끝나서 하던 판으로 남지 않는다
    if (board.kind === 'press' ? saved.presses.length >= board.n : saved.presses.length > 0) return false;
    if (saved.pick !== null || saved.many !== false) return false;
    if (typeof saved.guessDone !== 'boolean' || typeof saved.tossed !== 'boolean') return false;
    if (!(saved.guess === null || LIMITS.guesses.includes(saved.guess))) return false;
    if (board.kind !== 'runs' && (saved.guessDone || saved.tossed || saved.guess !== null)) return false;
    if (saved.tossed && !saved.guessDone) return false;
    if (typeof saved.bookOn !== 'boolean' || typeof saved.bookShown !== 'boolean') return false;
    if (saved.bookOn && !(board.kind === 'press' && board.goal === 'free')) return false;
    return [saved.bookCount, saved.moveCount, saved.wrongCount].every(count);
  }

  /** 작은 그림: 누르기 판은 해와 달, 동전 판은 두 줄의 앞부분이나 동전 두 면 */
  function drawSample(root, board) {
    if (board.kind === 'pick') drawMini(root, { kind: 'coin', rows: board.rows.map((row) => row.slice(0, 8)), letters: T.faces.coin });
    else drawMini(root, { kind: board.kind === 'press' ? 'press' : 'coin', rows: [], letters: T.faces.coin });
  }

  function drawBlank(root) {
    drawMini(root, { kind: 'coin', rows: [], letters: T.faces.coin });
  }

  return {
    id: FORMAT,
    T,
    padId: 'random-pad',
    makeId: 'make-random',
    // 규칙 글이 세 문장이라 길다. 왼쪽 칸 맨 위에 두고 판(짐작 카드와 줄)을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-random-sample', blank: 'home-random-blank', ask: 'home-random-ask', play: 'home-random-play', pick: 'home-random-pick', make: 'home-random-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solve(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      try {
        return validSaved(saved);
      } catch {
        return false;
      }
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 도구)을 보이거나 감춘다. 무르기와 처음으로는 쓰지 않는다 */
    showParts(on) {
      $('random-board').hidden = !on;
      $('random-count').hidden = !on;
      if (!on) $('random-book').hidden = true;
      if (on) {
        $('undo').hidden = true;
        $('reset').hidden = true;
      }
    },
    enter() {},
    draw,
    ended() {},
    ruleLine: (round) => fill(T.rules[round.mode], { n: lengthOf(round.board) }),
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.presses.length > 0 || round.pick !== null || round.guessDone || round.bookShown,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { presses: round.presses.length, hits: playAgainst(round.presses).count, bookOn: round.bookOn, pick: round.pick, guessDone: round.guessDone, guess: round.guess, tossed: round.tossed };
    },
    /** 이 판보다 작은 판: 같은 종류에서 누를 수(줄의 길이, 던질 수)가 적은 판 */
    smaller: (round, turn) => smallerRandom({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const { board } = round;
      const result = playAgainst(round.presses);
      const summary =
        board.kind === 'press'
          ? { possible: true, n: solution.n, coinHits: solution.coinHits, manyHits: solution.manyHits }
          : board.kind === 'pick'
            ? { possible: true, n: solution.n, coin: solution.coin, longest: solution.longest, switches: solution.switches, hits: solution.hits }
            : { possible: true, n: solution.n, longest: solution.longest, longChance: perThousand(longRowCount(solution.n, LONG)) };
      return {
        mode: round.mode,
        board: copyBoard(board),
        solution: summary,
        // 누르기 판: 누른 것, 컴퓨터의 짐작, 맞힌 수(실험의 기록이다. 화면에서는 사실로만 말한다)
        presses: [...round.presses],
        pressCount: round.presses.length,
        guesses: result.guesses,
        hitCount: result.count,
        longest: longestRun(round.presses),
        switches: switchesOf(round.presses),
        faces: facesOf(round.presses),
        // 도구를 처음 켠 것은 힌트 하나로 센다
        hintsOpened: round.hintsOpened + (round.bookShown ? 1 : 0),
        bookShown: round.bookShown,
        bookCount: round.bookCount,
        // 진짜 동전 찾기: 고른 줄과, 그것이 진짜 동전이었는가
        pick: round.pick,
        pickedCoin: round.pick === null ? null : round.pick === board.coin,
        // 던지기: 짐작(맞았는지는 기록에만 남긴다), 던졌는가, 1,000번 해 본 것
        guessDone: round.guessDone,
        guess: round.guess,
        guessAt: round.guessAt,
        guessMatched: board.kind === 'runs' && round.guess !== null && round.tossed ? round.guess === solution.longest : null,
        tossed: round.tossed,
        many: round.many,
        manyLong: board.kind === 'runs' && round.many ? tallyOf(board).slice(LONG).reduce((sum, value) => sum + value, 0) : null,
        manyTotal: board.kind === 'runs' && round.many ? MANY : null,
        moveCount: round.moveCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo() {},
    reset() {},
    /** 글자판이 있는 기기: 왼쪽 화살표는 해, 오른쪽 화살표는 달(누르기 판). 단추는 저마다 Enter와 빈칸 글쇠로 누른다 */
    onKey(event) {
      const { round } = frame;
      if (!round || $('random-pad').hidden || round.done || round.board.kind !== 'press') return;
      if (event.key === 'ArrowLeft') press(0);
      else if (event.key === 'ArrowRight') press(1);
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample,
    drawBlank,
    /** 하던 판과 공책의 그림: 누른 것의 끝부분, 두 줄, 던진 줄의 앞부분. 아무것도 없으면 판의 그림 */
    drawResume(root, saved) {
      const { board } = saved;
      if (board.kind === 'press' && Array.isArray(saved.presses) && saved.presses.length > 0) {
        drawMini(root, { kind: 'press', rows: [saved.presses.slice(-8)], letters: T.faces.coin });
        return;
      }
      if (board.kind === 'runs' && saved.tossed) {
        drawMini(root, { kind: 'coin', rows: [coinRow(board.seed, board.n).slice(0, 8)], letters: T.faces.coin });
        return;
      }
      drawSample(root, board);
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBlank(root);
        return;
      }
      drawSample(root, generateBoard(entry.level, entry.picture.seed).board);
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
