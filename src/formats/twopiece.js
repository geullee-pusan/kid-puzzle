// 두 조각으로 가르기: 판 화면에서 이 형식이 맡는 부분(그림이 든 모눈, 칸 칠하기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/twopiece.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 칸을 누르거나 문지르면 노란 칸은 파랗게, 파란 칸은 노랗게 바뀐다(문지르면 처음 누른 칸이 바뀌는 색으로 모두 바뀐다).
// 노란 칸과 파란 칸 사이에는 가르는 선이 그어진다. 같은 색끼리 이어진 덩이 하나가 한 조각이다.
// 오른쪽 칸에 노란 칸과 파란 칸마다 든 그림의 수를 적고, 판 아래에 조각이 몇 개인지 적는다.
// 두 조각이 되고 조각마다 그림이 종류마다 하나씩 들면 끝난다. 두 조각인데 그렇지 않으면 한 조각에 둘 든 그림 하나만 말한다.
// 안 되는 판이 섞이는 판(3~5단계와 직접 만든 판)은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말하고 판은 이어진다.
//   "가장자리 따라 읽기"를 켜면 가장자리 칸을 화살표 칸부터 한 바퀴 잇는 고리를 판에 긋고, 판 아래에 가장자리 칸을 한 줄로 펼친다.
//   될지 안 될지는 말하지 않는다. 처음 켜면 힌트 하나로 센다.
//   안 되는 판을 "불가능해요"로 끝내면 가장자리를 따라 읽은 모습을 보이고 까닭(나란히 붙은 짝의 수)을 말한다.
import T from '../content/twopiece.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, solveOnce } from '../core/twopiece-ladder.js';
import { KINDS, MAX_SIDE, MIN_SIDE, checkBoard, copyBoard, kindsOf, piecesOf, rimReading, tally } from '../core/twopiece.js';
import { smallerTwopiece } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { boardCard, drawBoard, drawStrip, drawTally, iconSvg } from '../ui/twopiece-board.js';

const FORMAT = 'twopiece';
const MODES = ['two', 'three', 'maybe', 'many', 'tight', 'made'];
/** 기록에 남기는 무르기 차례와 만들어 본 두 조각의 수의 위 끝 */
const MAX_MOVES = 400;
const MAX_TRIES = 200;
/** 처음 화면과 판 고르기에 그리는 빈 판 */
const BLANK = { w: 4, h: 3, pics: [0, -1, -1, 1, -1, 2, -1, -1, 1, -1, 2, 0] };
/** 직접 만들기의 처음 판 */
const FIRST_DRAFT = { w: 4, h: 4, pics: new Array(16).fill(-1) };

const count = (value) => Number.isInteger(value) && value >= 0;
const letters = 'abcdef';

/** 그림의 판(줄마다 글자)을 판으로 */
function figureBoard(rows) {
  const w = rows[0].length;
  const pics = [];
  for (const row of rows) for (const ch of row) pics.push(letters.indexOf(ch));
  return { w, h: rows.length, pics };
}

/** 칸마다의 색을 하나의 이름으로(만들어 본 두 조각을 견줄 때). 노란 칸과 파란 칸을 바꾼 것도 같은 이름이다 */
function divisionKey(colors) {
  const flip = colors[0] === 1;
  return colors.map((color) => (flip ? 1 - color : color)).join('');
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createTwopiece(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판
  let brush = 0; // 직접 만들기에서 놓을 그림의 종류
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const hasImpossible = (round) => ['maybe', 'many', 'tight', 'made'].includes(round.mode);
  /** 끝난 안 되는 판은 까닭(가장자리를 따라 읽은 모습)을 보인다 */
  const reasonShown = (round, solution) => round.done && solution && !solution.possible;

  /** 칸의 이름(읽어 줄 것): 색과 그림 */
  function cellFace(board, colors, cell) {
    const parts = [];
    if (colors) parts.push(T.colors[colors[cell]]);
    parts.push(board.pics[cell] >= 0 ? T.kinds[board.pics[cell]] : T.empty);
    return parts.join(', ');
  }

  const labelsFor = (board, colors, key = 'board') => ({
    board: fill(T.labels[key], { n: board.w, k: board.h }),
    cell: (cell) => fill(T.labels.cell, { no: cell + 1, face: cellFace(board, colors, cell) }),
  });

  /** 가장자리 따라 읽기의 고리와 펼친 줄 */
  const rimOf = (board) => rimReading(board);

  // ---- 판 ----
  function draw() {
    const { round, solution } = frame;
    const { board } = round;
    const playing = !round.done;
    const reason = reasonShown(round, solution);
    const rimOn = reason || (round.toolOn && playing);
    const reading = rimOf(board);
    drawBoard($('twopiece-board'), {
      w: board.w,
      h: board.h,
      pics: board.pics,
      colors: round.colors,
      rim: rimOn ? reading : null,
      labels: labelsFor(board, round.colors),
      onPaint: playing ? paint : undefined,
    });
    // 판 아래: 조각이 몇 개인지, 가장자리를 펼친 줄
    $('twopiece-status').textContent = flash ?? statusOf(round, solution);
    $('twopiece-rim').hidden = !rimOn;
    if (rimOn) drawStrip($('twopiece-rim'), { pics: board.pics, cells: reading.cells, label: T.labels.strip });
    else $('twopiece-rim').replaceChildren();
    $('twopiece-rim-note').hidden = !rimOn;
    // 오른쪽 칸: 노란 칸과 파란 칸마다 든 그림의 수
    const kinds = kindsOf(board);
    const rows = [0, 1].map((color) => {
      const counts = tally(board, round.colors.flatMap((value, cell) => (value === color ? [cell] : [])));
      return { name: T.colors[color], counts: kinds.map((kind) => ({ kind, n: counts[kind] })) };
    });
    drawTally($('twopiece-tally'), rows);
    $('undo').disabled = !playing || round.moves.length === 0;
    $('reset').disabled = !playing || round.colors.every((color) => color === 0);
    $('twopiece-maybe').hidden = !hasImpossible(round);
    $('twopiece-impossible').disabled = !playing;
    // 도구: 가장자리 따라 읽기(안 되는 판이 섞이는 판). 끝난 판에서는 누를 수 없다.
    $('twopiece-tool').hidden = !hasImpossible(round);
    $('twopiece-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('twopiece-tool').setAttribute('aria-pressed', String(round.toolOn && playing));
    $('twopiece-tool').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, solution) {
    if (reasonShown(round, solution)) return T.status.reason;
    const pieces = piecesOf(round.board, round.colors);
    if (round.done) return T.status.done;
    if (pieces.length === 1) return round.strokeCount === 0 ? T.status.start : T.status.one;
    if (pieces.length === 2) return T.status.two;
    return fill(T.status.many, { n: pieces.length });
  }

  // ---- 칠하기 ----
  /** 칸을 누르거나 문질렀다: 그 칸들을 value(0 노랑, 1 파랑)로 바꾼다 */
  function paint(cells, value) {
    const { round } = frame;
    if (!round || round.done) return;
    flash = null;
    const next = round.colors.slice();
    for (const cell of cells) if (Number.isInteger(cell) && cell >= 0 && cell < next.length) next[cell] = value === 1 ? 1 : 0;
    if (next.join('') === round.colors.join('')) {
      draw();
      return;
    }
    round.moves = [...round.moves, { colors: round.colors.slice() }].slice(-MAX_MOVES);
    round.colors = next;
    round.strokeCount += 1;
    round.paintCount += cells.length;
    const pieces = piecesOf(round.board, next);
    frame.note('paint', { cells: cells.length, value, pieces: pieces.length });
    if (pieces.length === 2) {
      judge(pieces);
      return;
    }
    draw();
    frame.persist();
  }

  /** 두 조각이 되었다: 조각마다 종류마다 하나씩이면 끝, 아니면 한 조각에 둘 든 그림 하나를 말한다 */
  function judge(pieces) {
    const { round } = frame;
    const { board } = round;
    const kinds = kindsOf(board);
    const key = divisionKey(round.colors);
    const fresh = !round.tries.includes(key);
    if (fresh) round.tries = [...round.tries, key].slice(-MAX_TRIES);
    const doubled = [];
    for (const piece of pieces) {
      const counts = tally(board, piece.cells);
      for (const kind of kinds) if (counts[kind] === 2) doubled.push({ color: piece.color, kind });
    }
    if (doubled.length === 0) {
      round.answers.push({ t: frame.stamp(), answer: `cut:${key}`, correct: true, guess: null });
      frame.note('answer', { answer: key, correct: true });
      frame.finish('solved');
      return;
    }
    round.answers.push({ t: frame.stamp(), answer: `cut:${key}`, correct: false, guess: 'pair-together' });
    frame.note('answer', { answer: key, correct: false, guess: 'pair-together' });
    draw();
    frame.persist();
    if (!fresh) {
      frame.say(T.play.again);
      return;
    }
    // 노란 조각부터 본다
    doubled.sort((a, b) => a.color - b.color || a.kind - b.kind);
    const [first] = doubled;
    frame.say(fill(T.play[`two-${first.color}`], { face: T.kinds[first.kind] }));
  }

  function undo() {
    const { round } = frame;
    if (round.done || round.moves.length === 0) return;
    const last = round.moves.at(-1);
    round.moves = round.moves.slice(0, -1);
    round.colors = last.colors.slice();
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(한 조각에 둘 든 그림, 되는 판이라는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  /** 처음으로: 모든 칸을 노랗게 되돌린다. 되돌린 것도 무르기로 돌아올 수 있다 */
  function reset() {
    const { round } = frame;
    if (round.done || round.colors.every((color) => color === 0)) return;
    round.moves = [...round.moves, { colors: round.colors.slice() }].slice(-MAX_MOVES);
    round.colors = new Array(round.colors.length).fill(0);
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
    frame.note('rim-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  /** 안 되는 까닭: 나란히 붙은 짝의 수, 가장자리를 두 곳에서 끊는 방법의 수, 또는 모든 경우를 해 봤다는 것 */
  function reasonLine(solution, keys) {
    if (solution.side.length >= 3) return fill(keys.side, { n: solution.side.length });
    if (solution.reason === 'rim') return fill(keys.rim, { n: solution.rimCuts });
    return keys.search;
  }

  function rightLine(round, solution) {
    const tries = round.tries.length;
    if (round.answers.at(-1)?.answer === 'impossible') {
      return [tries > 0 ? fill(T.right['impossible-tried'], { k: tries }) : T.right['impossible-untried'], reasonLine(solution, { side: T.right['reason-side'], rim: T.right['reason-rim'], search: T.right['reason-search'] })];
    }
    const parts = [T.right.done];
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

  /** 가장자리를 따라 읽은 줄에서 그 종류의 나란한 짝 사이의 곳(i면 i번째 칸과 다음 칸 사이) */
  function gapsOf(board, cells, kinds) {
    const gaps = [];
    for (const kind of kinds) {
      const spots = cells.map((cell, index) => (board.pics[cell] === kind ? index : -1)).filter((index) => index >= 0);
      if (spots.length !== 2) continue;
      const [one, two] = spots;
      // 사이에 다른 그림이 없는 쪽(가운데의 곳)
      const between = cells.slice(one + 1, two).some((cell) => board.pics[cell] >= 0);
      if (!between) gaps.push(Math.floor((one + two - 1) / 2));
      else gaps.push(cells.length - 1);
    }
    return gaps;
  }

  /** 안 되는 판의 그림: 가장자리를 따라 읽은 판과 펼친 줄 */
  function reasonCard(board, note, size) {
    const reading = rimOf(board);
    return boardCard({ w: board.w, h: board.h, pics: board.pics, rim: reading }, note, { ...size, strip: { pics: board.pics, cells: reading.cells } });
  }

  /** 풀이: 되는 판은 맞게 가르는 한 가지, 안 되는 판은 가장자리를 따라 읽은 모습과 까닭 */
  function solutionPages(round, solution) {
    const { board } = round;
    if (!solution.possible) {
      const say = [T.solution.impossible, reasonLine(solution, { side: T.right['reason-side'], rim: T.right['reason-rim'], search: T.right['reason-search'] })].join(' ');
      return [{ say, nodes: [rowOf([reasonCard(board, T.solution['rim-note'], { big: true })])] }];
    }
    const say = [T.solution.possible, solution.count === 1 ? T.right['count-one'] : fill(T.right.count, { n: solution.count })].join(' ');
    return [{ say, nodes: [rowOf([boardCard({ w: board.w, h: board.h, pics: board.pics, colors: solution.colors }, T.solution.note, { big: true })])] }];
  }

  /** "왜 그럴까?": 막혔다 → 가르는 선은 가장자리의 두 곳에 닿는다 → 나란한 짝 셋이면 세 곳이 필요하다 → 나란한 짝이 둘뿐인데 안 되는 판 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const size = slide.figures.length >= 3 ? {} : slide.figures.length === 1 ? { big: true } : { mid: true };
        return [
          rowOf(
            slide.figures.map((item) => {
              const board = figureBoard(item.rows);
              const colors = board.pics.map((_, cell) => ((item.blue ?? []).includes(cell) ? 1 : 0));
              const reading = item.rim ? rimOf(board) : null;
              // 짚을 곳: 그 종류의 붙은 짝 사이(cutsAt), 또는 칸 사이 모두(allGaps)
              const gaps = item.allGaps ? reading.cells.map((_, index) => index) : gapsOf(board, reading.cells, (item.cutsAt ?? []).map((ch) => letters.indexOf(ch)));
              const strip = reading ? { pics: board.pics, cells: reading.cells, gaps } : null;
              return boardCard({ w: board.w, h: board.h, pics: board.pics, colors, rim: reading, touch: item.touch === true }, item.note, { ...size, strip });
            }),
          ),
        ];
      },
    }));
  }

  // ---- 직접 만들기: 판의 크기를 정하고, 그림을 골라 칸을 눌러 놓는다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return saved && typeof saved === 'object' && checkBoard(saved, { open: true }) === null ? copyBoard(saved) : copyBoard(FIRST_DRAFT);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawBrushes();
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  /** 그림 고르기 단추(그림과 이름. 이름은 대본에서 받는다) */
  function drawBrushes() {
    $('twopiece-make-brushes').replaceChildren(
      ...Array.from({ length: KINDS }, (_, kind) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn tp-brush';
        button.dataset.kind = String(kind);
        const name = document.createElement('span');
        name.textContent = T.kinds[kind];
        button.append(iconSvg(kind), name);
        return button;
      }),
    );
  }

  function drawMake() {
    const { w, h } = draft;
    $('twopiece-make-w').textContent = fill(T.make.size, { n: w });
    $('twopiece-make-h').textContent = fill(T.make.size, { n: h });
    $('twopiece-make-w-fewer').disabled = w <= MIN_SIDE;
    $('twopiece-make-w-more').disabled = w >= MAX_SIDE;
    $('twopiece-make-h-fewer').disabled = h <= MIN_SIDE;
    $('twopiece-make-h-more').disabled = h >= MAX_SIDE;
    for (const button of $('twopiece-make-brushes').querySelectorAll('button')) button.setAttribute('aria-pressed', String(Number(button.dataset.kind) === brush));
    const placed = draft.pics.filter((kind) => kind >= 0).length;
    $('twopiece-make-count').textContent = fill(T.make.count, { n: placed });
    $('twopiece-make-clear').disabled = placed === 0;
    drawBoard($('twopiece-make-board'), { w, h, pics: draft.pics, labels: labelsFor(draft, null, 'make-board'), onTap: tapCell });
    $('twopiece-make-result').textContent = made ? made.line : '';
    $('twopiece-make-picture').replaceChildren(...(made?.nodes ?? []));
    $('twopiece-make-play').disabled = madeBoard() === null;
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

  /** 칸을 눌렀다: 고른 그림을 놓는다. 같은 그림이면 뺀다. 그 그림이 이미 둘이면 놓지 않는다 */
  function tapCell(cell) {
    const pics = draft.pics.slice();
    if (pics[cell] === brush) pics[cell] = -1;
    else {
      if (pics.filter((kind) => kind === brush).length >= 2) {
        frame.talkers.make.say(fill(T.make.full, { face: T.kinds[brush] }));
        return;
      }
      pics[cell] = brush;
    }
    changeDraft({ ...draft, pics });
  }

  /** 크기를 바꾼다. 그림은 같은 자리(가로, 세로)에 그대로 두고, 판 밖으로 나간 것은 버린다(짝이 하나만 남은 것은 그대로 둔다) */
  function resize(w, h) {
    if (w < MIN_SIDE || h < MIN_SIDE || w > MAX_SIDE || h > MAX_SIDE) return;
    const pics = new Array(w * h).fill(-1);
    draft.pics.forEach((kind, cell) => {
      const x = cell % draft.w;
      const y = Math.floor(cell / draft.w);
      if (x < w && y < h) pics[y * w + x] = kind;
    });
    changeDraft({ w, h, pics });
  }

  /** 아이가 만든 판을 풀이 프로그램으로 따져서 알려 준다. 되면 맞게 가르는 방법의 수와 한 가지, 안 되면 까닭 */
  function solveDraft() {
    const board = madeBoard();
    if (!board) {
      made = { line: T.make.need, nodes: [] };
      drawMake();
      frame.talkers.make.say(T.make.need);
      return;
    }
    const result = solveOnce(board);
    let line;
    let nodes;
    if (result.possible) {
      line = result.count === 1 ? T.make['possible-one'] : fill(T.make.possible, { n: result.count });
      nodes = [boardCard({ w: board.w, h: board.h, pics: board.pics, colors: result.colors }, T.make.picture, { mid: true })];
    } else {
      line = reasonLine(result, { side: T.make['impossible-side'], rim: T.make['impossible-rim'], search: T.make['impossible-search'] });
      nodes = [reasonCard(board, T.make['picture-rim'], { mid: true })];
    }
    made = { line, nodes };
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
      solution: { possible: result.possible, count: result.count, reason: result.reason, side: result.side },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 규격에 맞지 않으면 null */
  function madeBoard() {
    if (!draft || checkBoard(draft) !== null) return null;
    return copyBoard(draft);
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
  $('twopiece-impossible').addEventListener('click', sayImpossible);
  $('twopiece-tool').addEventListener('click', toggleTool);
  $('twopiece-make-w-fewer').addEventListener('click', () => resize(draft.w - 1, draft.h));
  $('twopiece-make-w-more').addEventListener('click', () => resize(draft.w + 1, draft.h));
  $('twopiece-make-h-fewer').addEventListener('click', () => resize(draft.w, draft.h - 1));
  $('twopiece-make-h-more').addEventListener('click', () => resize(draft.w, draft.h + 1));
  $('twopiece-make-brushes').addEventListener('click', (event) => {
    const kind = Number(event.target.closest('button')?.dataset.kind);
    if (!Number.isInteger(kind) || kind < 0 || kind >= KINDS) return;
    brush = kind;
    drawMake();
  });
  $('twopiece-make-clear').addEventListener('click', () => changeDraft({ ...draft, pics: new Array(draft.w * draft.h).fill(-1) }));
  $('twopiece-make-solve').addEventListener('click', solveDraft);
  $('twopiece-make-play').addEventListener('click', playDraft);
  // 직접 만들기의 글(처음 화면 파일에 적지 않는다)
  $('twopiece-make-brush-title').textContent = T.make['brush-title'];
  $('twopiece-make-brush-note').textContent = T.make['brush-note'];
  $('twopiece-make-clear').textContent = T.make.clear;
  $('twopiece-rim-note').textContent = T['rim-note'];
  $('twopiece-tally-note').textContent = T['tally-note'];

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    const start = copyBoard(board);
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: start, // 판: 크기와 칸마다의 그림
      colors: new Array(start.w * start.h).fill(0), // 칸마다 0(노랑) 또는 1(파랑)
      moves: [], // 무르기에 쓰는 차례: { colors: 그 전의 색 }
      tries: [], // 만들어 본 두 조각(같은 가르기는 한 번)
      strokeCount: 0, // 칸을 바꾼 수(누르거나 문지른 것 하나가 한 번)
      paintCount: 0, // 바꾸려고 누르거나 문지른 칸의 수
      undoCount: 0,
      resetCount: 0,
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요")
      toolOn: false, // 지금 "가장자리 따라 읽기"를 켜 두었는가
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

  const colorsOk = (list, size) => Array.isArray(list) && list.length === size && list.every((color) => color === 0 || color === 1);

  return {
    id: FORMAT,
    T,
    padId: 'twopiece-pad',
    makeId: 'make-twopiece',
    // 규칙 글이 세 문장이라 판 위에 두면 판이 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-twopiece-sample', blank: 'home-twopiece-blank', ask: 'home-twopiece-ask', play: 'home-twopiece-play', pick: 'home-twopiece-pick', make: 'home-twopiece-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveOnce(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      const size = saved.board.w * saved.board.h;
      if (!colorsOk(saved.colors, size) || !Array.isArray(saved.moves) || !saved.moves.every((move) => colorsOk(move?.colors, size))) return false;
      if (!Array.isArray(saved.tries) || !saved.tries.every((key) => typeof key === 'string' && /^[01]+$/.test(key) && key.length === size)) return false;
      if (![saved.strokeCount, saved.paintCount, saved.undoCount, saved.resetCount, saved.impossibleCount, saved.wrongCount, saved.toolCount].every(count)) return false;
      return [saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('twopiece-board').hidden = !on;
      $('twopiece-count').hidden = !on;
      if (!on) $('twopiece-tool').hidden = true;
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
    ruleLine: (round) => `${T.rules.paint} ${T.asks[hasImpossible(round) ? 'maybe' : 'free']}`,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.strokeCount > 0 || round.toolCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { colors: round.colors.join(''), pieces: piecesOf(round.board, round.colors).length, tries: round.tries.length, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 그림의 종류나 칸이 더 적은 판. 안 되는 판에서는 같은 까닭(나란히 붙은 짝 셋)으로 안 되는 작은 판도 */
    smaller: (round, turn) => smallerTwopiece({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, count: solution.count, reason: solution.reason, side: solution.side },
        // 질문 힌트와 도구를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 색, 조각 수, 만들어 본 두 조각
        colors: round.colors.join(''),
        pieces: piecesOf(round.board, round.colors).length,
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
      drawBoard(root, { w: board.w, h: board.h, pics: board.pics, small: true });
    },
    drawBlank(root) {
      drawBoard(root, { ...BLANK, small: true });
    },
    /** 하던 판과 공책의 그림: 지금 칠한 모습 */
    drawResume(root, saved) {
      const { board } = saved;
      // 하던 판은 칸마다의 수, 기록은 이어 붙인 글자로 적혀 있다
      const list = typeof saved.colors === 'string' ? [...saved.colors].map(Number) : saved.colors;
      const colors = Array.isArray(list) && list.length === board.w * board.h ? list : null;
      drawBoard(root, { w: board.w, h: board.h, pics: board.pics, colors, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawBoard(root, { ...BLANK, small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawBoard(root, { w: board.w, h: board.h, pics: board.pics, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}
