// 격자 따라 똑같이 자르기: 판 화면에서 이 형식이 맡는 부분(도형, 칸을 조각에 넣기, 조각 고르기, 표, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/samecut.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 오른쪽 칸에서 조각(첫째, 둘째 …)을 고르고 칸을 누르거나 문지르면 그 칸들이 고른 조각에 들어간다.
// 고른 조각에 이미 든 칸을 누르면(문지르면) 빠진다. 조각이 다른 두 칸 사이에는 자르는 선이 그어진다.
// 오른쪽 칸의 표에 조각마다 든 칸과 그림의 수를 적고, 판 아래에 사실 한 줄을 적는다.
// 모든 칸을 넣으면 따진다: 조각마다 한 덩이이고, 모양이 모두 같고, 그림이 조각마다 종류마다 하나씩이면 끝난다.
// 아니면 처음 걸리는 사실 하나(떨어진 조각, 칸 수가 다른 두 조각, 모양이 다른 두 조각, 그림이 둘 든 조각)만 말한다.
// 안 되는 판이 섞이는 판(4, 5단계와 직접 만든 판)은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말하고 판은 이어진다.
//   "한 칸 건너 돌 놓기"를 켜면 칸에 바둑판처럼 한 칸 건너 작은 돌을 놓고, 판 아래에 돌 칸과 돌 없는 칸의 수, 표에 조각마다 돌 칸의 수를 적는다.
//   될지 안 될지는 말하지 않는다. 처음 켜면 힌트 하나로 센다.
//   안 되는 판을 "불가능해요"로 끝내면 까닭(칸 수, 또는 돌을 놓은 모습과 돌 칸의 수)을 보인다.
import T from '../content/samecut.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, cropBoard, generateBoard, madeAnswer, nextSeed, rungOf, solveOnce } from '../core/samecut-ladder.js';
import { KINDS, MAX_PIECES, MIN_PIECES, checkBoard, copyBoard, isJoined, judgeCut, kindsOf, looseCount, piecesOf, shapeCells, stoneAt, stonesOf } from '../core/samecut.js';
import { smallerSamecut } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { boardCard, drawBoard, drawTally, markSvg, pieceSwatch } from '../ui/samecut-board.js';

const FORMAT = 'samecut';
const MODES = ['two', 'more', 'marks', 'maybe', 'tight', 'made'];
/** 기록에 남기는 무르기 차례와 다 넣어 본 자르기의 수의 위 끝 */
const MAX_MOVES = 400;
const MAX_TRIES = 200;
/** 직접 만들기의 판 크기(늘 가로세로 6칸) */
const CANVAS = 6;
/** 처음 화면과 판 고르기에 그리는 빈 판 */
const BLANK = { w: 4, h: 3, k: 2, shape: [1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1], marks: new Array(12).fill(-1) };
/** 직접 만들기의 처음 판: 가로 4칸, 세로 3칸 네모, 두 조각 */
const FIRST_DRAFT = {
  w: CANVAS,
  h: CANVAS,
  k: 2,
  shape: Array.from({ length: CANVAS * CANVAS }, (_, cell) => (cell % CANVAS < 4 && Math.floor(cell / CANVAS) < 3 ? 1 : 0)),
  marks: new Array(CANVAS * CANVAS).fill(-1),
};

const count = (value) => Number.isInteger(value) && value >= 0;
const pieceChars = '0123';

/** 그림의 판(줄마다 글자)을 판으로 */
function figureBoard(item) {
  const shape = [];
  const marks = [];
  for (const row of item.rows) {
    for (const ch of row) {
      shape.push(ch === '.' ? 0 : 1);
      marks.push('abc'.indexOf(ch));
    }
  }
  const owner = item.cut ? item.cut.flatMap((row) => [...row].map((ch) => pieceChars.indexOf(ch))) : null;
  return { w: item.rows[0].length, h: item.rows.length, k: item.k, shape, marks, owner };
}

/** 칸마다의 조각 번호를 하나의 이름으로(다 넣어 본 자르기를 견줄 때). 조각의 번호만 바꾼 것도 같은 이름이다 */
function cutKey(owner, cells) {
  const rename = new Map();
  return cells
    .map((cell) => {
      if (!rename.has(owner[cell])) rename.set(owner[cell], rename.size);
      return rename.get(owner[cell]);
    })
    .join('');
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createSamecut(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판(늘 가로세로 6칸)
  let brush = -1; // 직접 만들기에서 누르면 놓이는 것(-1 칸, 0부터 그림의 종류)
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const hasImpossible = (round) => ['maybe', 'tight', 'made'].includes(round.mode);
  /** 규칙 글 끝의 물음: 안 되는 판이 섞이는지, 그림이 있는지 */
  const askKey = (round) => {
    const marked = kindsOf(round.board).length > 0;
    if (hasImpossible(round)) return marked ? 'maybe-marks' : 'maybe';
    return marked ? 'marks' : 'free';
  };
  /** 끝난 안 되는 판은 까닭을 보인다 */
  const reasonShown = (round, solution) => round.done && solution && !solution.possible;

  /** 칸의 이름(읽어 줄 것): 든 조각과 그림 */
  function cellFace(board, owner, cell) {
    const parts = [owner && owner[cell] >= 0 ? T.pieces[owner[cell]] : T.loose];
    if (board.marks[cell] >= 0) parts.push(T.kinds[board.marks[cell]]);
    return parts.join(', ');
  }

  const labelsFor = (board, owner) => ({
    board: fill(T.labels.board, { n: shapeCells(board).length }),
    cell: (cell) => fill(T.labels.cell, { no: cell + 1, face: cellFace(board, owner, cell) }),
  });

  // ---- 판 ----
  function draw() {
    const { round, solution } = frame;
    const { board } = round;
    const playing = !round.done;
    const reason = reasonShown(round, solution);
    const stonesOn = (reason && solution.reason === 'stones') || (round.toolOn && playing);
    drawBoard($('samecut-board'), {
      w: board.w,
      h: board.h,
      shape: board.shape,
      marks: board.marks,
      owner: round.owner,
      stones: stonesOn,
      brush: round.brush,
      labels: labelsFor(board, round.owner),
      onPaint: playing ? paint : undefined,
    });
    // 판 아래: 사실 한 줄, 돌을 놓았으면 돌 칸과 돌 없는 칸의 수
    $('samecut-status').textContent = flash ?? statusOf(round, solution);
    const stones = stonesOf(board.w, shapeCells(board));
    $('samecut-stones-line').hidden = !stonesOn;
    $('samecut-stones-line').textContent = stonesOn ? fill(T['stones-line'], { n: stones.stones, k: stones.plain }) : '';
    // 오른쪽 칸: 조각 고르기와 표
    drawBrushes(round, playing);
    const kinds = kindsOf(board);
    const pieces = piecesOf(board, round.owner);
    drawTally($('samecut-tally'), {
      heads: { cells: T.tally.cells, stones: T.tally.stones },
      kinds,
      stones: stonesOn,
      rows: pieces.map((piece, at) => ({ name: T.pieces[at], cells: piece.cells.length, counts: piece.counts, stones: piece.cells.filter((cell) => stoneAt(board.w, cell)).length })),
    });
    $('undo').disabled = !playing || round.moves.length === 0;
    $('reset').disabled = !playing || round.owner.every((value) => value < 0);
    $('samecut-maybe').hidden = !hasImpossible(round);
    $('samecut-impossible').disabled = !playing;
    // 도구: 한 칸 건너 돌 놓기(안 되는 판이 섞이는 판). 끝난 판에서는 누를 수 없다.
    $('samecut-tool').hidden = !hasImpossible(round);
    $('samecut-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('samecut-tool').setAttribute('aria-pressed', String(round.toolOn && playing));
    $('samecut-tool').disabled = round.done;
    frame.showWhy();
  }

  /** 조각 고르기 단추(무늬 네모와 이름) */
  function drawBrushes(round, playing) {
    const root = $('samecut-brushes');
    root.replaceChildren(
      ...Array.from({ length: round.board.k }, (_, piece) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn sc-brush';
        button.dataset.piece = String(piece);
        button.setAttribute('aria-pressed', String(piece === round.brush));
        button.disabled = !playing;
        const name = document.createElement('span');
        name.textContent = T.pieces[piece];
        button.append(pieceSwatch(piece), name);
        return button;
      }),
    );
  }

  function statusOf(round, solution) {
    const { board } = round;
    if (reasonShown(round, solution)) {
      if (solution.reason === 'count') return fill(T.status.count, { n: shapeCells(board).length });
      return T.status[solution.reason === 'stones' ? 'stones' : 'search'];
    }
    if (round.done) return T.status.done;
    const loose = looseCount(board, round.owner);
    if (loose === shapeCells(board).length) return T.status.start;
    if (loose > 0) return fill(T.status.loose, { n: loose });
    const verdict = judgeCut(board, round.owner);
    return T.status[verdict.kind === 'missing' ? 'double' : verdict.kind] ?? T.status.done;
  }

  // ---- 칸 넣기 ----
  /** 칸을 누르거나 문질렀다: 그 칸들을 value(조각 번호, -1이면 뺀다)로 바꾼다 */
  function paint(cells, value) {
    const { round } = frame;
    if (!round || round.done) return;
    flash = null;
    const { board } = round;
    const target = Number.isInteger(value) && value >= 0 && value < board.k ? value : -1;
    const next = round.owner.slice();
    for (const cell of cells) if (Number.isInteger(cell) && cell >= 0 && cell < next.length && board.shape[cell] === 1) next[cell] = target;
    if (next.join(',') === round.owner.join(',')) {
      draw();
      return;
    }
    round.moves = [...round.moves, { owner: round.owner.slice() }].slice(-MAX_MOVES);
    round.owner = next;
    round.strokeCount += 1;
    round.paintCount += cells.length;
    frame.note('paint', { cells: cells.length, value: target, loose: looseCount(board, next) });
    if (looseCount(board, next) === 0) {
      judge();
      return;
    }
    draw();
    frame.persist();
  }

  /** 모든 칸을 넣었다: 맞게 잘랐으면 끝, 아니면 처음 걸리는 사실 하나를 말한다 */
  function judge() {
    const { round } = frame;
    const { board } = round;
    const key = cutKey(round.owner, shapeCells(board));
    const fresh = !round.tries.includes(key);
    if (fresh) round.tries = [...round.tries, key].slice(-MAX_TRIES);
    const verdict = judgeCut(board, round.owner);
    if (verdict.kind === 'ok') {
      round.answers.push({ t: frame.stamp(), answer: `cut:${key}`, correct: true, guess: null });
      frame.note('answer', { answer: key, correct: true });
      frame.finish('solved');
      return;
    }
    round.answers.push({ t: frame.stamp(), answer: `cut:${key}`, correct: false, guess: verdict.kind });
    frame.note('answer', { answer: key, correct: false, guess: verdict.kind });
    draw();
    frame.persist();
    if (!fresh) {
      frame.say(T.play.again);
      return;
    }
    frame.say(factLine(round, verdict));
  }

  /** 걸린 사실 하나를 말로 */
  function factLine(round, verdict) {
    const pieces = piecesOf(round.board, round.owner);
    const pair = () => T.pairs[`${verdict.piece}-${verdict.other}`];
    if (verdict.kind === 'empty') return fill(T.play.empty, { face: T.pieces[verdict.piece] });
    if (verdict.kind === 'apart') return fill(T.play.apart, { face: T.pieces[verdict.piece] });
    if (verdict.kind === 'size') return fill(T.play.size, { face: pair(), n: pieces[verdict.piece].cells.length, k: pieces[verdict.other].cells.length });
    if (verdict.kind === 'shape') return fill(T.play.shape, { face: pair() });
    // 그림이 둘 든 조각(그림이 빠진 조각이 있으면 다른 조각에 둘 든 것이 있다)
    const kinds = kindsOf(round.board);
    for (let piece = 0; piece < pieces.length; piece++) {
      for (const kind of kinds) if (pieces[piece].counts[kind] > 1) return fill(T.play.double[kind], { face: T.pieces[piece] });
    }
    return T.play.again;
  }

  function undo() {
    const { round } = frame;
    if (round.done || round.moves.length === 0) return;
    const last = round.moves.at(-1);
    round.moves = round.moves.slice(0, -1);
    round.owner = last.owner.slice();
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(걸린 사실, 되는 판이라는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  /** 처음으로: 모든 칸을 조각에서 뺀다. 되돌린 것도 무르기로 돌아올 수 있다 */
  function reset() {
    const { round } = frame;
    if (round.done || round.owner.every((value) => value < 0)) return;
    round.moves = [...round.moves, { owner: round.owner.slice() }].slice(-MAX_MOVES);
    round.owner = new Array(round.owner.length).fill(-1);
    round.resetCount += 1;
    flash = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  /** "불가능해요". 되는 판이면 틀렸다고 하지 않고 되는 판이라는 사실만 말한다. 판은 그대로 이어진다. */
  function sayImpossible() {
    const { round, solution } = frame;
    if (!round || round.done || !hasImpossible(round)) return;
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
    frame.say(T.play[round.strokeCount === 0 ? 'possible-press-untried' : 'possible-press']);
  }

  // ---- 도구 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done || !hasImpossible(round)) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('stone-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  /** 조각 고르기 */
  function pickBrush(piece) {
    const { round } = frame;
    if (!round || round.done || !Number.isInteger(piece) || piece < 0 || piece >= round.board.k) return;
    round.brush = piece;
    flash = null;
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  /** 안 되는 까닭: 칸 수, 돌 칸의 수, 또는 모든 경우를 해 봤다는 것 */
  function reasonLine(board, solution, keys) {
    if (solution.reason === 'count') return fill(keys.count, { n: shapeCells(board).length, k: board.k });
    if (solution.reason === 'stones') return fill(keys.stones, { n: solution.stones, k: solution.plain });
    return keys.search;
  }

  const rightReasons = { count: T.right['reason-count'], stones: T.right['reason-stones'], search: T.right['reason-search'] };

  function rightLine(round, solution) {
    const tries = round.tries.length;
    if (round.answers.at(-1)?.answer === 'impossible') {
      return [tries > 0 ? fill(T.right['impossible-tried'], { k: tries }) : T.right['impossible-untried'], reasonLine(round.board, solution, rightReasons)];
    }
    const parts = [fill(T.right.done, { n: round.board.k })];
    if (kindsOf(round.board).length > 0) parts.push(T.right['done-marks']);
    if (tries > 1) parts.push(fill(T.right['done-tries'], { k: tries }));
    parts.push(solution.count === 1 ? T.right['count-one'] : fill(T.right.count, { n: solution.count }));
    if (round.impossibleCount > 0) parts.push(T.right['after-press']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 안 되는 판의 그림: 돌로 안 되는 판은 돌을 놓은 모습, 아니면 판 그대로 */
  function reasonCard(board, solution, notes, size) {
    const stones = solution.reason === 'stones';
    return boardCard({ ...board, stones }, stones ? notes.stones : notes.plain, size);
  }

  /** 풀이: 되는 판은 똑같이 자른 한 가지, 안 되는 판은 까닭 */
  function solutionPages(round, solution) {
    const { board } = round;
    if (!solution.possible) {
      const say = [T.solution.impossible, reasonLine(board, solution, rightReasons)].join(' ');
      return [{ say, nodes: [rowOf([reasonCard(board, solution, { stones: T.solution['stones-note'], plain: T.solution['plain-note'] }, { big: true })])] }];
    }
    const say = [T.solution.possible, solution.count === 1 ? T.right['count-one'] : fill(T.right.count, { n: solution.count })].join(' ');
    return [{ say, nodes: [rowOf([boardCard({ ...board, owner: solution.owner }, T.solution.note, { big: true })])] }];
  }

  /** "왜 그럴까?": 칸 9개 → 컵 모양에서 막혔다 → 한 칸 건너 돌 → 돌로는 안 보이는 판 → 이름과 식 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const size = slide.figures.length >= 3 ? {} : slide.figures.length === 1 ? { big: true } : { mid: true };
        return [rowOf(slide.figures.map((item) => boardCard({ ...figureBoard(item), stones: item.stones === true }, item.note, size)))];
      },
    }));
  }

  // ---- 직접 만들기: 가로세로 6칸에 칸을 눌러 도형을 그리고, 그림을 놓고, 조각 수를 고른다 ----
  const draftOk = (saved) => saved && typeof saved === 'object' && saved.w === CANVAS && saved.h === CANVAS && checkBoard(saved, { open: true }) === null;

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? copyBoard(saved) : copyBoard(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMakeBrushes();
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  /** 누르면 놓이는 것을 고르는 단추: 칸, 그림 셋(그림과 이름. 이름은 대본에서 받는다) */
  function drawMakeBrushes() {
    const cellButton = document.createElement('button');
    cellButton.type = 'button';
    cellButton.className = 'btn sc-make-brush';
    cellButton.dataset.kind = '-1';
    const cellBox = document.createElement('span');
    cellBox.className = 'sc-cell-icon';
    const cellName = document.createElement('span');
    cellName.textContent = T.make['cell-brush'];
    cellButton.append(cellBox, cellName);
    $('samecut-make-brushes').replaceChildren(
      cellButton,
      ...Array.from({ length: KINDS }, (_, kind) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn sc-make-brush';
        button.dataset.kind = String(kind);
        const name = document.createElement('span');
        name.textContent = T.kinds[kind];
        button.append(markSvg(kind), name);
        return button;
      }),
    );
  }

  function drawMake() {
    for (const button of $('samecut-make-brushes').querySelectorAll('button')) button.setAttribute('aria-pressed', String(Number(button.dataset.kind) === brush));
    $('samecut-make-k').textContent = fill(T.make.pieces, { n: draft.k });
    $('samecut-make-k-fewer').disabled = draft.k <= MIN_PIECES;
    $('samecut-make-k-more').disabled = draft.k >= MAX_PIECES;
    const cells = shapeCells(draft).length;
    const placed = draft.marks.filter((kind) => kind >= 0).length;
    $('samecut-make-count').textContent = fill(T.make.count, { n: cells, k: placed });
    $('samecut-make-clear').disabled = cells === 0;
    drawBoard($('samecut-make-board'), {
      w: draft.w,
      h: draft.h,
      shape: draft.shape,
      marks: draft.marks,
      canvas: true,
      labels: {
        board: T.labels['make-board'],
        cell: (cell) => fill(T.labels['make-cell'], { no: cell + 1, face: draft.shape[cell] === 1 ? cellFace(draft, null, cell) : T.labels.hole }),
      },
      onTap: tapCell,
    });
    $('samecut-make-result').textContent = made ? made.line : '';
    $('samecut-make-picture').replaceChildren(...(made?.nodes ?? []));
    $('samecut-make-play').disabled = madeBoard() === null;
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

  /** 자리를 눌렀다: 칸 붓이면 칸을 그리거나 지우고(지운 칸의 그림도 빠진다), 그림 붓이면 그림을 놓거나 뺀다 */
  function tapCell(cell) {
    const shape = draft.shape.slice();
    const marks = draft.marks.slice();
    if (brush < 0) {
      shape[cell] = shape[cell] === 1 ? 0 : 1;
      if (shape[cell] === 0) marks[cell] = -1;
    } else if (shape[cell] !== 1) {
      frame.talkers.make.say(T.make['not-cell']);
      return;
    } else if (marks[cell] === brush) marks[cell] = -1;
    else {
      if (marks.filter((kind) => kind === brush).length >= draft.k) {
        frame.talkers.make.say(fill(T.make.full, { face: T.kinds[brush] }));
        return;
      }
      marks[cell] = brush;
    }
    changeDraft({ ...draft, shape, marks });
  }

  /** 조각 수를 바꾼다. 조각 수보다 많이 놓인 그림은 뒤의 것부터 뺀다 */
  function changePieces(k) {
    if (k < MIN_PIECES || k > MAX_PIECES) return;
    const marks = draft.marks.slice();
    for (let kind = 0; kind < KINDS; kind++) {
      let seen = 0;
      marks.forEach((value, cell) => {
        if (value !== kind) return;
        seen += 1;
        if (seen > k) marks[cell] = -1;
      });
    }
    changeDraft({ ...draft, k, marks });
  }

  /** 다 만든 판이 아닌 까닭(대본의 글). 다 만들었으면 null */
  function draftProblem() {
    const cells = shapeCells(draft).length;
    if (cells < 2 * draft.k) return fill(T.make['need-cells'], { n: 2 * draft.k - 1 });
    const board = cropBoard(draft);
    if (!isJoined(board.w, board.h, shapeCells(board))) return T.make['need-joined'];
    if (checkBoard(board) !== null) return T.make['need-marks'];
    return null;
  }

  /** 직접 만든 판에 선생님이 하는 말과 그림. 무엇을 말할지는 src/core/samecut-ladder.js의 madeAnswer가 정한다(테스트가 같은 함수를 부른다) */
  function answerFor(board) {
    const answer = madeAnswer(board);
    const picture = answer.owner ? T.make.picture : answer.stones ? T.make['picture-stones'] : null;
    return { line: fill(T.make[answer.key], answer.values), picture, owner: answer.owner, stones: answer.stones, result: answer.result };
  }

  /** 아이가 만든 판을 따져서 알려 준다. 되면 자르는 방법의 수와 한 가지, 안 되면 까닭 */
  function solveDraft() {
    const problem = draftProblem();
    const board = madeBoard();
    if (problem !== null || !board) {
      made = { line: problem ?? T.make['need-marks'], nodes: [] };
      drawMake();
      frame.talkers.make.say(made.line);
      return;
    }
    const answer = answerFor(board);
    const nodes = answer.picture ? [boardCard({ ...board, owner: answer.owner, stones: answer.stones }, answer.picture, { mid: true })] : [];
    made = { line: answer.line, nodes };
    drawMake();
    const stamp = new Date().toISOString();
    const { result } = answer;
    log.saveRecord({
      kind: 'made',
      v: 1,
      id: log.newId('m'),
      format: FORMAT,
      startedAt: stamp,
      endedAt: stamp,
      board,
      solution: { possible: result.possible, count: result.count, done: result.done, reason: result.reason },
    });
    log.flush();
    frame.talkers.make.say(answer.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판): 도형에 꼭 맞게 줄인 판. 규격에 맞지 않으면 null */
  function madeBoard() {
    if (!draft || shapeCells(draft).length === 0) return null;
    const board = cropBoard(draft);
    return checkBoard(board) === null ? board : null;
  }

  function playDraft() {
    const board = madeBoard();
    if (!board) {
      frame.talkers.make.say(draftProblem() ?? T.make['need-marks']);
      return;
    }
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('samecut-impossible').addEventListener('click', sayImpossible);
  $('samecut-tool').addEventListener('click', toggleTool);
  $('samecut-brushes').addEventListener('click', (event) => pickBrush(Number(event.target.closest('button')?.dataset.piece)));
  $('samecut-make-k-fewer').addEventListener('click', () => changePieces(draft.k - 1));
  $('samecut-make-k-more').addEventListener('click', () => changePieces(draft.k + 1));
  $('samecut-make-brushes').addEventListener('click', (event) => {
    const kind = Number(event.target.closest('button')?.dataset.kind);
    if (!Number.isInteger(kind) || kind < -1 || kind >= KINDS) return;
    brush = kind;
    drawMake();
  });
  $('samecut-make-clear').addEventListener('click', () => changeDraft({ ...draft, shape: new Array(CANVAS * CANVAS).fill(0), marks: new Array(CANVAS * CANVAS).fill(-1) }));
  $('samecut-make-solve').addEventListener('click', solveDraft);
  $('samecut-make-play').addEventListener('click', playDraft);
  // 직접 만들기의 글(처음 화면 파일에 적지 않는다)
  $('samecut-make-brush-title').textContent = T.make['brush-title'];
  $('samecut-make-brush-note').textContent = T.make['brush-note'];
  $('samecut-make-pieces-title').textContent = T.make['pieces-title'];
  $('samecut-make-clear').textContent = T.make.clear;

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    const start = copyBoard(board);
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: start, // 판: 크기, 조각 수, 도형, 칸마다의 그림
      owner: new Array(start.w * start.h).fill(-1), // 칸마다 조각 번호(-1은 아직 넣지 않음)
      brush: 0, // 고른 조각
      moves: [], // 무르기에 쓰는 차례: { owner: 그 전의 모습 }
      tries: [], // 모든 칸을 넣어 본 자르기(같은 자르기는 한 번)
      strokeCount: 0, // 칸을 바꾼 수(누르거나 문지른 것 하나가 한 번)
      paintCount: 0, // 바꾸려고 누르거나 문지른 칸의 수
      undoCount: 0,
      resetCount: 0,
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요")
      toolOn: false, // 지금 "한 칸 건너 돌 놓기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  };

  const ownerOk = (list, board) => Array.isArray(list) && list.length === board.w * board.h && list.every((value) => Number.isInteger(value) && value >= -1 && value < board.k);

  /** 기록이나 하던 판에 적힌 조각 번호(글자나 수의 목록)를 수의 목록으로 */
  const ownerList = (value) => (typeof value === 'string' ? value.split(',').map(Number) : value);

  return {
    id: FORMAT,
    T,
    padId: 'samecut-pad',
    makeId: 'make-samecut',
    // 규칙 글이 세 문장이라 판 위에 두면 판이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-samecut-sample', blank: 'home-samecut-blank', ask: 'home-samecut-ask', play: 'home-samecut-play', pick: 'home-samecut-pick', make: 'home-samecut-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      const { board } = saved;
      if (!ownerOk(saved.owner, board) || !Array.isArray(saved.moves) || !saved.moves.every((move) => ownerOk(move?.owner, board))) return false;
      if (!Number.isInteger(saved.brush) || saved.brush < 0 || saved.brush >= board.k) return false;
      if (!Array.isArray(saved.tries) || !saved.tries.every((key) => typeof key === 'string' && /^[0-3]+$/.test(key))) return false;
      if (![saved.strokeCount, saved.paintCount, saved.undoCount, saved.resetCount, saved.impossibleCount, saved.wrongCount, saved.toolCount].every(count)) return false;
      return [saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('samecut-board').hidden = !on;
      $('samecut-count').hidden = !on;
      if (!on) $('samecut-tool').hidden = true;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다.
        $('undo').hidden = false;
        $('reset').hidden = false;
      }
    },
    enter() {
      flash = null;
    },
    draw,
    ended() {
      flash = null;
    },
    ruleLine: (round) => `${fill(T.rules.cut, { n: round.board.k })} ${T.asks[askKey(round)]}`,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.strokeCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { owner: round.owner.join(','), loose: looseCount(round.board, round.owner), tries: round.tries.length, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 칸이나 조각이나 그림이 더 적은 판. 안 되는 판에서는 같은 까닭으로 안 되는 작은 판도 */
    smaller: (round, turn) => smallerSamecut({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, count: solution.count, reason: solution.reason },
        // 질문 힌트와 도구를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 모습, 넣지 않은 칸, 다 넣어 본 자르기
        owner: round.owner.join(','),
        loose: looseCount(round.board, round.owner),
        tries: round.tries,
        strokeCount: round.strokeCount,
        paintCount: round.paintCount,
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
    /** 글자판: 칸은 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다) */
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawBoard(root, { ...board, small: true });
    },
    drawBlank(root) {
      drawBoard(root, { ...BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 넣은 모습 */
    drawResume(root, saved) {
      const { board } = saved;
      const list = ownerList(saved.owner);
      const owner = Array.isArray(list) && list.length === board.w * board.h && list.every((value) => Number.isInteger(value)) ? list : null;
      drawBoard(root, { ...board, owner, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBoard(root, { ...BLANK, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawBoard(root, { ...board, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
