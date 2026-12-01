// 판 속 정사각형 세기: 판 화면에서 이 형식이 맡는 부분(판, 찾은 것의 칸, 자물쇠와 짐작, "한 크기씩 밀어 보기", 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/squares.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 정사각형은 마주 보는 두 꼭짓점을 차례로 누르거나(점 하나를 누르면 골라 두고, 다른 점을 누르면 찾는다) 한 점에서 다른 점으로 이어 그어 찾는다.
// 찾은 것은 판에 굵은 선으로 보이고 오른쪽 칸에 모양(크기)마다 모인다. 이미 찾은 것은 받지 않고 그 사실을 판 아래에 적고 그것을 짚는다.
// 정사각형이 아닌 것(가로와 세로가 다르다, 두 점이 같은 금 위에 있다, 나머지 꼭짓점이 점 위에 오지 않는다, 판 밖, 빠진 칸이나 점)도 받지 않고 사실만 적는다.
// 판의 종류
//   찾기 판(모두 찾기, 짐작하고 찾기, 직사각형 판, 비스듬한 정사각형, 작은 판, 직접 만든 판): 판 위의 정사각형을 모두 찾으면 끝난다.
//     짐작하고 찾기와 비스듬한 정사각형은 먼저 모두 몇 개일지 짐작을 적는다(맞다 다르다 하지 않는다).
//     "다 찾은 것 같아요"를 누르면 아직 찾지 않은 것이 몇 개인지 사실로 말한다(기록의 wrongCount에 센다).
//   큰 판 맞히기(lock): 모두 몇 개인지를 자물쇠에 넣는다. 맞으면 열리고 끝난다. 다르면 잠겨 있을 뿐이고 짐작만 말한다. 판에서 찾아 보아도 된다.
// "한 크기씩 밀어 보기"는 고른 크기의 반듯한 정사각형이 놓이는 자리를 판에 찍고 그 자리 수를 판 아래에 적는다. 모두 몇 개인지는 말하지 않는다.
//   처음 켜면 힌트 하나로 센다. 이름과 까닭은 "왜 그럴까?"에서만 말한다.
// "왜 그럴까?"는 크기가 다른 정사각형 금 판 셋을 끝까지 한 뒤에 열린다(1, 5, 14처럼 수가 이어지는 것을 아이가 먼저 본다). 수학의 이름과 식은 그 마지막 장에서만 말한다.
import T from '../content/squares.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, solveOnce } from '../core/squares-ladder.js';
import {
  LIMITS,
  TILTS,
  checkBoard,
  compareShapes,
  copyBoard,
  countByShape,
  foundOk,
  fromCorners,
  isUpright,
  keyOf,
  makeBoard,
  onBoard,
  parseKey,
  playable,
  sameBoard,
  shapeOf,
  shelfOf,
  sideOf,
  slideOf,
  slideSizes,
  squareTotals,
  squaresOf,
} from '../core/squares.js';
import { smallerSquares } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { drawBoard, figureCard, numbersNode, swatchNode, thumbGrid, thumbNode } from '../ui/squares-board.js';

const FORMAT = 'squares';
const MODES = ['find', 'guess', 'lock', 'rect', 'tilt', 'made'];
/** 처음 화면과 "만들기" 목록에 그리는 빈 판 */
const BLANK = makeBoard('grid', 3, 3);
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { kind: 'grid', w: 4, h: 4, holes: [] };
/** 숫자판으로 넣을 수 있는 자릿수 */
const TYPE_LIMIT = 3;
/** "왜 그럴까?"가 열리려면 끝까지 한 정사각형 금 판의 크기가 이만큼 달라야 한다(임시) */
const WHY_SIZES = 3;

const count = (value) => Number.isInteger(value) && value >= 0;
const same = (p, q) => Boolean(p && q && p[0] === q[0] && p[1] === q[1]);

/** 판의 이름("3×3 판", "점 4×4 판") */
const boardName = (board) => (board.kind === 'dots' ? fill(T.names.dots, { f: board.h + 1, n: board.w + 1 }) : fill(T.names.grid, { f: board.h, n: board.w }));
/** 모양의 이름표(반듯한 것은 칸 수, 비스듬한 것은 글자) */
const markOf = (shape) => (isUpright(shape) ? String(sideOf(shape)) : T.names.marks[TILTS.indexOf(shape)]);
/** 모양의 이름("2칸짜리", "비스듬한 가") */
const shapeName = (shape) => (isUpright(shape) ? fill(T.names.size, { n: sideOf(shape) }) : fill(T.names.tilt, { no: markOf(shape) }));

/** 끝까지 한 판의 기록인가(작은 판은 빼고) */
const finished = (item) => item.kind === 'round' && item.format === FORMAT && item.outcome === 'solved' && item.side !== true;

/** "왜 그럴까?"가 열렸는가: 빠진 칸이 없는 정사각형 금 판을 크기가 다르게 셋 이상 끝까지 했다 */
export function whyOpen(records) {
  const sizes = new Set(
    records
      .filter(finished)
      .filter((item) => item.board?.kind === 'grid' && item.board.w === item.board.h && Array.isArray(item.board.holes) && item.board.holes.length === 0)
      .map((item) => item.board.w),
  );
  return sizes.size >= WHY_SIZES;
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createSquares(frame) {
  const { $, log } = frame;
  let pending = null; // 눌러서 골라 둔 꼭짓점 [x, y]
  let flash = null; // 판 아래에 잠깐 적는 사실. 다음에 무엇을 누르면 지운다
  let mark = null; // 판과 찾은 것의 칸에서 짚는 정사각형 { key, kind: 'fresh' | 'same' }
  let refused = null; // 받지 않은 시도의 두 점(판에 빨간 점선으로 보인다)
  let counted = false; // 선생님이 방금 "아직 몇 개 있어요"라고 말했는가(더 찾으면 그 말은 맞지 않게 되니 덮는다)
  let draft = null; // 직접 만들기에서 만드는 판 { kind, w, h, holes }
  let made = null; // 직접 만들기에서 선생님이 센 말(판을 고치면 지운다)

  const needGuess = (round) => round.board.guess && !round.guessDone && !round.done;
  const canPlay = (round) => Boolean(round) && !round.done && !needGuess(round);

  /** 규칙 글과 힌트를 고르는 판의 종류. 작은 판은 짐작도 자물쇠도 없는 판이다 */
  function kindOf(round) {
    const { board } = round;
    if (round.custom) return 'made';
    if (board.lock) return 'lock';
    if (board.kind === 'dots') return 'tilt';
    if (board.guess) return 'guess';
    return round.mode === 'rect' ? 'rect' : 'find';
  }
  function ruleKey(round) {
    const kind = kindOf(round);
    if (kind === 'made') return `made-${round.board.kind}`;
    return kind === 'lock' || kind === 'tilt' ? kind : 'find';
  }

  function forget() {
    counted = false;
    pending = null;
    flash = null;
    mark = null;
    refused = null;
  }

  const pointLabel = (x, y) => fill(T.labels.point, { no: ordinal(y + 1), n: ordinal(x + 1) });

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const asking = needGuess(round);
    const live = playing && !asking;
    const shown = mark ? [{ key: mark.key, state: mark.kind, mark: markOf(shapeOf(parseKey(mark.key))) }] : [];
    const slide = round.slideOn && live && round.slideSize !== null ? slideOf(board, round.slideSize) : null;
    drawBoard($('squares-board'), {
      kind: board.kind,
      w: board.w,
      h: board.h,
      holes: board.holes,
      shown,
      slide,
      pending: live ? pending : null,
      refused: live ? refused : null,
      preview: (p, q) => fromCorners(board, p, q).square ?? null,
      labels: { board: T.labels.board, point: pointLabel },
      onPair: live ? pair : undefined,
      onTap: live ? tapPoint : undefined,
    });
    $('squares-status').textContent = flash ?? statusOf(round);
    $('squares-found').textContent = String(round.found.length);
    drawSlide(round, live, slide);
    drawPad(round, playing, asking);
    drawShelf(round);
    $('undo').disabled = !live || round.found.length === 0;
    $('reset').disabled = !live || round.found.length === 0;
    frame.showWhy();
  }

  function statusOf(round) {
    if (round.done) return T.status[round.board.lock ? 'opened' : 'done'];
    if (needGuess(round)) return T.status.guess;
    // 판 아래 줄이 비지 않게 늘 할 일을 적는다(줄이 비었다 찼다 하면 판이 위아래로 움직인다)
    return T.status[pending ? 'one' : 'start'];
  }

  /** 도구 단추, 크기 고르기, 판 아래의 자리 수 한 줄 */
  function drawSlide(round, live, slide) {
    const on = round.slideOn && live;
    $('squares-slide').textContent = T.slide[on ? 'on' : 'off'];
    $('squares-slide').setAttribute('aria-pressed', String(on));
    $('squares-slide').disabled = !live;
    $('squares-sizes').hidden = !on;
    if (on) {
      const buttons = slideSizes(round.board).map((k) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `btn sq-size sq-c${k - 1}`;
        button.dataset.size = String(k);
        button.textContent = fill(T.slide.size, { n: k });
        button.setAttribute('aria-label', fill(T.labels.size, { n: k }));
        button.setAttribute('aria-pressed', String(round.slideSize === k));
        return button;
      });
      $('squares-sizes').replaceChildren(...buttons);
    }
    $('squares-slide-line').hidden = !on;
    if (on) $('squares-slide-line').textContent = slide ? slideLine(slide) : T.slide.pick;
  }

  /** 밀어 보기의 사실 한 줄: 빠진 것이 없는 판은 가로와 세로의 자리 수, 빠진 것이 있는 판은 찍은 자리 */
  function slideLine(slide) {
    const face = shapeName(`${slide.k}-0`);
    if (slide.positions.length === 0) return fill(T.slide.none, { face });
    if (slide.across === null) return fill(T.slide.holes, { face });
    return fill(T.slide.plain, { face, k: slide.across, n: slide.down });
  }

  /** 오른쪽 칸: 짐작과 자물쇠(숫자판 하나를 함께 쓴다), 처음 짐작, "다 찾은 것 같아요" */
  function drawPad(round, playing, asking) {
    const { board } = round;
    const locking = board.lock;
    $('squares-lock-box').hidden = !(locking || asking);
    $('squares-lock').hidden = asking;
    $('squares-lock').classList.toggle('open', round.done);
    $('squares-ask').textContent = asking ? fill(T.guess.ask, { face: boardName(board) }) : round.done ? T.lock.opened : T.lock.ask;
    $('squares-lock-note').hidden = !(locking && playing && !asking);
    $('squares-guess-note').hidden = !asking;
    $('squares-typed').textContent = round.typed;
    for (const key of $('squares-keys').querySelectorAll('button')) {
      key.disabled = !playing || (key.dataset.n === 'erase' ? round.typed === '' : round.typed.length >= TYPE_LIMIT);
    }
    $('squares-open').hidden = asking;
    $('squares-open').disabled = !playing || round.typed === '';
    $('squares-guess-go').hidden = !asking;
    $('squares-guess-go').disabled = round.typed === '';
    $('squares-guess-skip').hidden = !asking;
    const guessed = board.guess && round.guessDone;
    $('squares-guess-line').hidden = !guessed;
    if (guessed) $('squares-guess-line').textContent = round.guess === null ? T.guess.unknown : fill(T.guess.line, { n: round.guess });
    $('squares-claim').hidden = locking || !playing || asking;
  }

  /** 찾은 것의 칸: 모양마다 한 줄(견본, 이름, 찾은 수, 찾은 것의 작은 그림). 반듯한 크기는 1칸부터 판의 짧은 쪽까지 늘 줄이 있다 */
  function drawShelf(round) {
    const { board } = round;
    const groups = shelfOf(round.found);
    const shapes = slideSizes(board).map((k) => `${k}-0`);
    for (const group of groups) if (!shapes.includes(group.shape)) shapes.push(group.shape);
    shapes.sort(compareShapes);
    const rows = shapes.map((shape) => {
      const keys = groups.find((group) => group.shape === shape)?.keys ?? [];
      const row = document.createElement('div');
      row.className = 'sq-shelf-row';
      const head = document.createElement('div');
      head.className = 'sq-shelf-head';
      const name = document.createElement('span');
      name.className = 'sq-shelf-name';
      name.textContent = shapeName(shape);
      const number = document.createElement('strong');
      number.className = 'sq-shelf-count';
      number.textContent = fill(T.shelf.count, { k: keys.length });
      head.append(swatchNode(shape, markOf(shape)), name, number);
      head.setAttribute('aria-label', fill(T.shelf.row, { face: shapeName(shape), k: keys.length }));
      row.append(head);
      if (keys.length > 0) row.append(thumbGrid(keys.map((key) => thumbNode(board, key, { mark: mark && mark.key === key ? mark.kind : null }))));
      return row;
    });
    $('squares-shelf').replaceChildren(...rows);
    $('squares-shelf-empty').hidden = round.found.length > 0;
    $('squares-shelf').querySelector('.sq-thumb.fresh, .sq-thumb.same')?.scrollIntoView?.({ block: 'nearest' });
  }

  // ---- 꼭짓점 고르기 ----
  /** 점 하나를 눌렀다: 골라 두거나(다시 누르면 그만둔다), 골라 둔 점과 함께 정사각형을 찾는다 */
  function tapPoint(point) {
    const { round } = frame;
    if (!canPlay(round)) return;
    flash = null;
    refused = null;
    if (same(pending, point)) {
      pending = null;
      draw();
      return;
    }
    if (!pending) {
      pending = point;
      mark = null;
      draw();
      return;
    }
    const from = pending;
    pending = null;
    attempt(from, point);
  }

  /** 한 점에서 다른 점으로 이어 그었다 */
  function pair(p, q) {
    const { round } = frame;
    if (!canPlay(round)) return;
    pending = null;
    attempt(p, q);
  }

  /** 두 점을 마주 보는 꼭짓점으로 하는 정사각형을 찾는다. 받지 않으면 왜 안 되는지 판 아래에 적는다 */
  function attempt(p, q) {
    const { round, solution } = frame;
    const { board } = round;
    const result = fromCorners(board, p, q);
    if (result.problem) {
      round.refuseCount += 1;
      frame.note('refuse', { from: p, to: q, reason: result.problem });
      flash = T.status[result.problem === 'hole' ? `hole-${board.kind}` : result.problem === 'same' ? 'one' : result.problem];
      refused = [p, q];
      mark = null;
      draw();
      frame.persist();
      return;
    }
    const key = keyOf(result.square);
    refused = null;
    if (round.found.includes(key)) {
      round.sameCount += 1;
      mark = { key, kind: 'same' };
      flash = T.status.same;
      frame.note('same', { key });
      draw();
      frame.persist();
      return;
    }
    round.found = [...round.found, key];
    round.pickCount += 1;
    mark = { key, kind: 'fresh' };
    flash = fill(T.status.found, { face: shapeName(shapeOf(result.square)) });
    const recount = counted;
    counted = false;
    frame.note('find', { key, count: round.found.length });
    // 찾기 판은 다 찾으면 끝난다. 큰 판 맞히기는 자물쇠로만 끝난다
    if (!board.lock && round.found.length === solution.total) {
      frame.finish('solved');
      return;
    }
    draw();
    frame.persist();
    if (recount) frame.say(fill(T.play.found, { face: shapeName(shapeOf(result.square)) }));
  }

  function undo() {
    const { round } = frame;
    if (!canPlay(round) || round.found.length === 0) return;
    round.found = round.found.slice(0, -1);
    round.undoCount += 1;
    forget();
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(아직 몇 개 남았어요)은 이제 맞지 않을 수 있으니 덮는다
    counted = false;
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (!canPlay(round) || round.found.length === 0) return;
    round.found = [];
    round.resetCount += 1;
    forget();
    frame.note('reset');
    draw();
    frame.persist();
    counted = false;
    frame.say(T.play.reset);
  }

  /** "다 찾은 것 같아요": 아직 찾지 않은 것이 몇 개인지 사실로 말한다(다 찾았으면 판이 이미 끝났다) */
  function claim() {
    const { round, solution } = frame;
    if (!canPlay(round) || round.board.lock) return;
    const left = solution.total - round.found.length;
    if (left <= 0) return;
    round.claimCount += 1;
    round.wrongCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `claim:${round.found.length}`, correct: false });
    frame.note('claim', { found: round.found.length, left });
    forget();
    draw();
    frame.persist();
    frame.say(fill(T.play.more, { k: left }));
    counted = true;
  }

  // ---- 도구: 한 크기씩 밀어 보기 ----
  function toggleSlide() {
    const { round } = frame;
    if (!canPlay(round)) return;
    round.slideOn = !round.slideOn;
    if (round.slideOn) {
      round.slideShown = true;
      round.slideCount += 1;
    }
    frame.note('slide-tool', { on: round.slideOn });
    draw();
    frame.persist();
  }

  function pickSize(k) {
    const { round } = frame;
    if (!canPlay(round) || !round.slideOn || !slideSizes(round.board).includes(k)) return;
    round.slideSize = round.slideSize === k ? null : k;
    frame.note('slide-size', { size: round.slideSize });
    draw();
    frame.persist();
  }

  // ---- 숫자판: 자물쇠와 짐작 ----
  function press(key) {
    const { round } = frame;
    if (!round || round.done || !(round.board.lock || needGuess(round))) return;
    if (key === 'erase') round.typed = round.typed.slice(0, -1);
    else if (/^\d$/.test(key) && round.typed.length < TYPE_LIMIT) round.typed = round.typed === '0' ? key : round.typed + key;
    else return;
    draw();
    frame.persist();
  }

  /** "열어 보기": 넣은 수가 판 위의 정사각형 수와 같으면 자물쇠가 열린다. 다르면 짐작만 말하고 그대로 잠겨 있다 */
  function openLock() {
    const { round, solution } = frame;
    if (!round || round.done || !round.board.lock || round.typed === '') return;
    const value = Number(round.typed);
    const correct = value === solution.total;
    const why = correct ? null : value < solution.total ? 'missed' : 'double';
    round.typed = '';
    round.tryCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `count:${value}`, correct, guess: why });
    frame.note('answer', { answer: value, correct, guess: why });
    forget();
    if (correct) {
      frame.finish('solved');
      return;
    }
    round.wrongCount += 1;
    draw();
    frame.persist();
    frame.say(T.play[why]);
  }

  /** 짐작을 적는다(모르겠어요는 null). 맞다 다르다 하지 않는다 */
  function noteGuess(value) {
    const { round } = frame;
    if (!round || !needGuess(round)) return;
    round.typed = '';
    round.guessDone = true;
    round.guess = value;
    round.guessAt = frame.stamp();
    frame.note('guess', { guess: value });
    draw();
    frame.persist();
    frame.say(T.play[value === null ? 'skipped' : 'guessed']);
  }

  // ---- 끝났을 때 하는 말: 한 일과 사실만 말한다 ----
  function rightLine(round, solution) {
    const { board } = round;
    const face = boardName(board);
    const parts = [fill(T.right[board.lock ? 'lock' : 'found'], { face, k: solution.total })];
    parts.push(fill(T.right.sizes, { face: solution.shapes.map((item) => fill(T.right.part, { face: shapeName(item.shape), k: item.count })).join(', ') }));
    if (solution.tilted > 0) parts.push(fill(T.right.tilted, { k: solution.upright, n: solution.tilted }));
    if (board.guess && round.guessDone && round.guess !== null) parts.push(fill(T.right['guess-was'], { n: round.guess }));
    // 이 판으로 "왜 그럴까?"가 열렸으면 알려 준다
    const records = frame.records();
    if (!round.side && whyOpen(records) && !whyOpen(records.filter((item) => item.id !== round.id))) parts.push(T.right['why-open']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row sq-row';
    row.append(...cards);
    return row;
  }

  /** 풀이: 모양마다 한 장. 그 모양의 정사각형을 모두 작은 그림으로 늘어놓는다. 찾은 것은 실선, 찾지 않은 것은 점선 테두리다 */
  function solutionPages(round, solution) {
    const { board } = round;
    const all = squaresOf(board);
    const mine = new Set(round.found);
    const marked = round.found.length > 0;
    return solution.shapes.map(({ shape, count: total }) => {
      const keys = all.filter((square) => shapeOf(square) === shape).map(keyOf);
      const say = [fill(T.solution.shape, { face: shapeName(shape), k: total })];
      if (marked) say.push(T.solution.marks);
      return {
        say: say.join(' '),
        // 그림은 종이를 넘길 때 그린다
        get nodes() {
          return [thumbGrid(keys.map((key) => thumbNode(board, key, { mark: marked ? (mine.has(key) ? 'found' : 'missed') : null })))];
        },
      };
    });
  }

  /** "왜 그럴까?"의 그림 하나. many는 한 장에 놓이는 그림의 수 */
  function figureOf(item, many) {
    if (item.sizes) {
      const values = countByShape(makeBoard('grid', item.sizes, item.sizes)).map(({ shape, count: total }) => ({ name: shapeName(shape), value: fill(T.whyNotes.number, { k: total }) }));
      return numbersNode(values, item.note);
    }
    if (item.numbers) {
      const values = squareTotals(item.numbers).map((value, index) => ({ name: fill(T.names.grid, { f: index + 1, n: index + 1 }), value: fill(T.whyNotes.number, { k: value }) }));
      return numbersNode(values, item.note);
    }
    const board = makeBoard(item.board.kind, item.board.w, item.board.h, { holes: item.board.holes });
    const shown = (item.squares ?? []).map((key) => ({ key, state: 'plain', mark: markOf(shapeOf(parseKey(key))) }));
    return figureCard({ ...board, shown, slide: item.slide ? slideOf(board, item.slide) : null, frame: item.frame ?? null }, item.note, { big: many === 1, mid: many === 2 });
  }

  /**
   * "왜 그럴까?": 3×3 판에서 1칸짜리 밀기 → 2칸짜리, 3칸짜리 → 판이 커지면 새 1칸짜리 수만큼 는다 → (직사각형 판을 끝까지 했으면) 직사각형
   * → 칸이 빠진 판에서는 그대로 통하지 않는다 → (점 판을 끝까지 했으면) 비스듬한 것과 반듯한 틀 → 이름(제곱수)과 식.
   */
  function whyPages() {
    const records = frame.records();
    if (!whyOpen(records)) return null;
    const rect = records.some((item) => finished(item) && item.mode === 'rect');
    const tilt = records.some((item) => finished(item) && item.board?.kind === 'dots');
    return T.why
      .filter((slide) => (!slide.rect || rect) && (!slide.tilt || tilt))
      .map((slide) => ({
        say: slide.say,
        // 그림은 종이를 펼칠 때 그린다
        get nodes() {
          return [rowOf(slide.figures.map((item) => figureOf(item, slide.figures.length)))];
        },
      }));
  }

  // ---- 직접 만들기: 판의 종류와 크기를 정하고, 칸(점)을 눌러 빼거나 되살린다 ----
  const draftBoard = () => makeBoard(draft.kind, draft.w, draft.h, { holes: draft.holes });
  const draftOk = (saved) => saved && typeof saved === 'object' && checkBoard(makeBoard(saved.kind, saved.w, saved.h, { holes: Array.isArray(saved.holes) ? saved.holes : [null] })) === null;

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    const from = draftOk(saved) ? saved : FIRST_DRAFT;
    return { kind: from.kind, w: from.w, h: from.h, holes: [...from.holes].sort((a, b) => a - b) };
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판). 정사각형이 하나도 없으면 null */
  function madeBoard() {
    if (!draft) return null;
    const board = draftBoard();
    return playable(board) ? board : null;
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { kind, w, h, holes } = draft;
    const dots = kind === 'dots';
    const { min, max } = LIMITS[kind];
    $('squares-make-grid').setAttribute('aria-pressed', String(!dots));
    $('squares-make-dots').setAttribute('aria-pressed', String(dots));
    $('squares-make-w').textContent = dots ? fill(T.make['w-dots'], { n: w + 1 }) : fill(T.make.w, { n: w });
    $('squares-make-h').textContent = dots ? fill(T.make['h-dots'], { n: h + 1 }) : fill(T.make.h, { n: h });
    $('squares-make-w-fewer').disabled = w <= min;
    $('squares-make-w-more').disabled = w >= max;
    $('squares-make-h-fewer').disabled = h <= min;
    $('squares-make-h-more').disabled = h >= max;
    $('squares-make-clear').disabled = holes.length === 0;
    const gone = new Set(holes);
    const labels = {
      board: T.labels.board,
      cell: (cell) => fill(T.labels.cell, { no: ordinal(Math.floor(cell / w) + 1), n: ordinal((cell % w) + 1), face: T.labels[gone.has(cell) ? 'gone' : 'here'] }),
      dot: (dot) => fill(T.labels.dot, { no: ordinal(Math.floor(dot / (w + 1)) + 1), n: ordinal((dot % (w + 1)) + 1), face: T.labels[gone.has(dot) ? 'gone-dot' : 'here-dot'] }),
    };
    drawBoard($('squares-make-board'), { kind, w, h, holes, labels, ...(dots ? { onDot: toggleHole } : { onCell: toggleHole }) });
    $('squares-make-result').textContent = made ?? '';
    $('squares-make-play').disabled = madeBoard() === null;
  }

  function changeDraft(next) {
    // 선생님이 센 뒤에 판을 고치면, 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    const said = made !== null;
    draft = next;
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 칸(점)을 눌렀다: 빼거나 되살린다 */
  function toggleHole(spot) {
    const holes = draft.holes.includes(spot) ? draft.holes.filter((item) => item !== spot) : [...draft.holes, spot].sort((a, b) => a - b);
    changeDraft({ ...draft, holes });
  }

  /** 크기를 바꾼다. 남는 자리의 빠진 칸(점)은 그대로 둔다 */
  function resize(w, h) {
    const { min, max } = LIMITS[draft.kind];
    if (w < min || h < min || w > max || h > max) return;
    const dots = draft.kind === 'dots';
    const fromW = dots ? draft.w + 1 : draft.w;
    const toW = dots ? w + 1 : w;
    const toH = dots ? h + 1 : h;
    const holes = draft.holes
      .map((spot) => [spot % fromW, Math.floor(spot / fromW)])
      .filter(([x, y]) => x < toW && y < toH)
      .map(([x, y]) => y * toW + x)
      .sort((a, b) => a - b);
    changeDraft({ ...draft, w, h, holes });
  }

  /** 금 판과 점 판을 바꾼다. 빠진 칸(점)은 모두 되살린다 */
  function changeKind(kind) {
    if (kind === draft.kind) return;
    const { min, max } = LIMITS[kind];
    const fit = (value) => Math.min(max, Math.max(min, value));
    changeDraft({ kind, w: fit(draft.w), h: fit(draft.h), holes: [] });
  }

  /** 선생님이 센다: 모두 몇 개인지와 모양마다 몇 개인지 */
  function solveDraft() {
    const board = draftBoard();
    if (checkBoard(board) !== null) return;
    const result = solveOnce(board);
    const lines = [];
    if (result.total === 0) lines.push(T.make.none);
    else {
      lines.push(fill(T.make.count, { k: result.total }));
      lines.push(fill(T.right.sizes, { face: result.shapes.map((item) => fill(T.right.part, { face: shapeName(item.shape), k: item.count })).join(', ') }));
      if (result.tilted > 0) lines.push(fill(T.right.tilted, { k: result.upright, n: result.tilted }));
    }
    made = lines.join(' ');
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
      solution: { possible: true, total: result.total, shapes: result.shapes, upright: result.upright, tilted: result.tilted },
    });
    log.flush();
    frame.talkers.make.say(made);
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
  $('squares-slide').addEventListener('click', toggleSlide);
  $('squares-sizes').addEventListener('click', (event) => {
    const size = Number(event.target.closest('button')?.dataset.size);
    if (Number.isInteger(size)) pickSize(size);
  });
  $('squares-keys').addEventListener('click', (event) => {
    const key = event.target.closest('button')?.dataset.n;
    if (key) press(key);
  });
  $('squares-open').addEventListener('click', openLock);
  $('squares-guess-go').addEventListener('click', () => {
    const { round } = frame;
    if (round && round.typed !== '') noteGuess(Number(round.typed));
  });
  $('squares-guess-skip').addEventListener('click', () => noteGuess(null));
  $('squares-claim').addEventListener('click', claim);
  $('squares-make-grid').addEventListener('click', () => changeKind('grid'));
  $('squares-make-dots').addEventListener('click', () => changeKind('dots'));
  $('squares-make-w-fewer').addEventListener('click', () => resize(draft.w - 1, draft.h));
  $('squares-make-w-more').addEventListener('click', () => resize(draft.w + 1, draft.h));
  $('squares-make-h-fewer').addEventListener('click', () => resize(draft.w, draft.h - 1));
  $('squares-make-h-more').addEventListener('click', () => resize(draft.w, draft.h + 1));
  $('squares-make-clear').addEventListener('click', () => changeDraft({ ...draft, holes: [] }));
  $('squares-make-solve').addEventListener('click', solveDraft);
  $('squares-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 금 판이나 점 판(src/core/squares.js)
      found: [], // 찾은 정사각형의 이름('x,y,a,b'), 찾은 차례대로
      guessDone: false, // 짐작을 적었는가(짐작하는 판만)
      guess: null, // 그 짐작(모르겠어요는 null). 맞다 다르다 하지 않는다
      guessAt: null, // 짐작을 적은 때(초)
      typed: '', // 숫자판으로 넣는 중인 수
      slideOn: false, // 지금 "한 크기씩 밀어 보기"를 켜 두었는가
      slideShown: false, // 한 번이라도 켰는가
      slideCount: 0, // 켠 수
      slideSize: null, // 밀어 보는 크기(칸 수)
      pickCount: 0, // 새로 찾은 수
      refuseCount: 0, // 정사각형이 아닌 것을 고른 수
      sameCount: 0, // 이미 찾은 것을 또 고른 수
      undoCount: 0,
      resetCount: 0,
      claimCount: 0, // 다 찾기 전에 "다 찾은 것 같아요"를 누른 수
      tryCount: 0, // 자물쇠에 수를 넣어 본 수
      wrongCount: 0, // 다 찾기 전의 "다 찾은 것 같아요"와 자물쇠에 넣은 수가 실제와 달랐던 수
    };
  }

  /** 적어 둔 판의 단계가 판과 맞는가 */
  function levelOk(saved) {
    const { board } = saved;
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && !board.guess && !board.lock;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    const rung = rungOf(saved.level);
    if (rung.mode !== saved.mode) return false;
    return rung.boards.some(([kind, w, h]) => sameBoard(board, makeBoard(kind, w, h, { guess: rung.mode === 'guess' || rung.mode === 'tilt', lock: rung.mode === 'lock' })));
  }

  function validSaved(saved) {
    if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
    const { board } = saved;
    const total = solveOnce(board).total;
    if (total === 0 || !foundOk(board, saved.found)) return false;
    // 찾기 판은 다 찾으면 끝나서 하던 판으로 남지 않는다
    if (!board.lock && saved.found.length >= total) return false;
    if (typeof saved.guessDone !== 'boolean' || !(saved.guess === null || count(saved.guess))) return false;
    if (!board.guess && (saved.guessDone || saved.guess !== null)) return false;
    if (board.guess && !saved.guessDone && saved.found.length > 0) return false;
    if (typeof saved.typed !== 'string' || !/^\d{0,3}$/.test(saved.typed)) return false;
    if (typeof saved.slideOn !== 'boolean' || typeof saved.slideShown !== 'boolean') return false;
    if (!(saved.slideSize === null || slideSizes(board).includes(saved.slideSize))) return false;
    return [saved.slideCount, saved.pickCount, saved.refuseCount, saved.sameCount, saved.undoCount, saved.resetCount, saved.claimCount, saved.tryCount, saved.wrongCount].every(count);
  }

  /** 작은 그림: 가장 큰 반듯한 정사각형과 가장 작은 것 하나(점 판은 비스듬한 것 하나도) */
  function sampleKeys(board) {
    const side = Math.min(board.w, board.h);
    const wanted = [{ x: 0, y: 0, a: side, b: 0 }, { x: board.w - 1, y: board.h - 1, a: 1, b: 0 }];
    if (board.kind === 'dots') wanted.push({ x: 1, y: 0, a: 1, b: 1 });
    const keys = wanted.filter((square) => onBoard(board, square)).map(keyOf);
    return [...new Set(keys)];
  }

  function drawSample(root, board) {
    const shown = sampleKeys(board).map((key) => ({ key, state: 'plain', mark: markOf(shapeOf(parseKey(key))) }));
    drawBoard(root, { kind: board.kind, w: board.w, h: board.h, holes: board.holes, shown, small: true });
  }

  function drawBlank(root) {
    drawBoard(root, { kind: BLANK.kind, w: BLANK.w, h: BLANK.h, holes: [], small: true });
  }

  return {
    id: FORMAT,
    T,
    padId: 'squares-pad',
    makeId: 'make-squares',
    // 규칙 글이 세 문장이라 길다. 왼쪽 칸 맨 위에 두고 판을 크게 그린다(6×6 판의 점 49개를 누를 수 있게)
    ruleAside: true,
    homeIds: { sample: 'home-squares-sample', blank: 'home-squares-blank', ask: 'home-squares-ask', play: 'home-squares-play', pick: 'home-squares-pick', make: 'home-squares-make' },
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
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('squares-board').hidden = !on;
      $('squares-count').hidden = !on;
      $('squares-slide').hidden = !on;
      if (!on) $('squares-sizes').hidden = true;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter: forget,
    draw,
    ended: forget,
    ruleLine: (round) => T.rules[ruleKey(round)],
    hints: (round) => T.hints[kindOf(round)],
    touched: (round) => round.found.length > 0 || round.pickCount > 0 || round.refuseCount > 0 || round.guessDone || round.tryCount > 0 || round.claimCount > 0 || round.slideCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { found: round.found.length, shapes: shelfOf(round.found).map((group) => [group.shape, group.keys.length]), guessDone: round.guessDone, typed: round.typed, slideOn: round.slideOn, slideSize: round.slideSize, pending };
    },
    /** 이 판보다 작은 판: 같은 종류에서 한두 칸 작은 판(직사각형은 한쪽을 한 칸 줄인 판) */
    smaller: (round, turn) => smallerSquares({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: true, total: solution.total, shapes: solution.shapes, upright: solution.upright, tilted: solution.tilted },
        // 판을 떠날 때의 모습: 찾은 것(찾은 차례대로), 짐작
        found: [...round.found],
        foundCount: round.found.length,
        foundAll: round.found.length === solution.total,
        guessDone: round.guessDone,
        guess: round.guess,
        guessAt: round.guessAt,
        // 짐작이 실제와 같았는가(기록에만 남긴다. 화면에는 알리지 않는다)
        guessMatched: round.guess === null ? null : round.guess === solution.total,
        // 도구를 처음 켠 것은 힌트 하나로 센다
        hintsOpened: round.hintsOpened + (round.slideShown ? 1 : 0),
        slideShown: round.slideShown,
        slideCount: round.slideCount,
        pickCount: round.pickCount,
        refuseCount: round.refuseCount,
        sameCount: round.sameCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        claimCount: round.claimCount,
        tryCount: round.tryCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    /** 글자판이 있는 기기: 숫자와 지우기, 들이기(자물쇠를 열거나 짐작을 적는다), Esc(골라 둔 꼭짓점을 놓는다). 점은 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다) */
    onKey(event) {
      const { round } = frame;
      if (!round || $('squares-pad').hidden || round.done) return;
      if (/^\d$/.test(event.key)) press(event.key);
      else if (event.key === 'Backspace') press('erase');
      else if (event.key === 'Enter' && !event.target.closest?.('button, [data-point]')) {
        if (needGuess(round)) {
          if (round.typed !== '') noteGuess(Number(round.typed));
        } else openLock();
      } else if (event.key === 'Escape' && pending) {
        pending = null;
        draw();
      }
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample,
    drawBlank,
    /** 하던 판과 공책의 그림: 마지막에 찾은 정사각형. 아무것도 없으면 판의 그림 */
    drawResume(root, saved) {
      const { board } = saved;
      const last = Array.isArray(saved.found) ? saved.found.at(-1) : undefined;
      const square = last ? parseKey(last) : null;
      if (!square || !onBoard(board, square)) {
        drawSample(root, board);
        return;
      }
      drawBoard(root, { kind: board.kind, w: board.w, h: board.h, holes: board.holes, shown: [{ key: last, state: 'plain', mark: markOf(shapeOf(square)) }], small: true });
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
