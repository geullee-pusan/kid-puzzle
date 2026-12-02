// 두 색 칠하기: 판 화면에서 이 형식이 맡는 부분(선으로 나뉜 종이, 조각 칠하기, 답하는 칸, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/twocolor.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 조각을 누를 때마다 색이 바뀐다(칠하지 않은 조각은 첫째 색, 그다음부터 두 색을 오간다). 무르기는 마지막으로 누른 것 하나를 무른다.
// 이웃한 두 조각이 같은 색이면 그 사이에 굵은 점이 줄지어 찍힌다(사실만 보인다). 모든 조각을 칠했고 이웃끼리 색이 다르면 끝난다.
// 선 하나 더(3단계)는 다 칠한 종이에 새 선을 그은 판이다. 처음 모습과 색이 다른 조각의 수를 센다. 가장 적은 수로 다시 맞추면 끝나고,
//   더 많이 바꿔 맞추면 틀렸다고 하지 않고 그 수를 말한 뒤 더 적게 바꿀 수 있을지 묻는다. "여기까지 할래요"로 끝낼 수 있다.
//   "새 선 한쪽 보기"를 누르면 새 선 한쪽 조각에 빗금을 치고, 다시 누르면 다른 쪽, 한 번 더 누르면 지운다. 처음 켜면 힌트 하나로 센다.
// 안 되는 판이 섞이는 판(4, 5단계와 직접 만든 판)은 "불가능해요"로 답한다. 되는 판에 누르면 틀렸다고 하지 않고 되는 판이라는 사실만 말하고 판은 이어진다.
//   "점마다 조각 세기"를 켜면 선끼리 만나는 점마다 모인 조각의 수를 적는다. 될지 안 될지는 말하지 않는다. 처음 켜면 힌트 하나로 센다.
//   안 되는 판을 "불가능해요"로 끝내면 조각 수를 적고 조각이 홀수 개 모인 점을 굵은 점선 동그라미로 짚는다.
import T from '../content/twocolor.json';
import { LADDER, MAKE_LEVEL, TOP_LEVEL, generateBoard, nextSeed, rungOf, solveOnce } from '../core/twocolor-ladder.js';
import { NONE, addLine, arrange, changedCount, checkBoard, clashes, copyBoard, crossCounts, freshInfo, isDone, paintAfter, twoColouring } from '../core/twocolor.js';
import { smallerTwocolor } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { drawSheet, sheetCard } from '../ui/twocolor-board.js';

const FORMAT = 'twocolor';
const MODES = ['paint', 'more', 'add', 'stops', 'big', 'made'];
/** 처음 화면과 판 고르기에 그리는 빈 종이 */
const BLANK = { lines: [], rings: [], fresh: null, flip: 0 };
/** 한 점에서만 닿는 보기: 곧은 선 둘이 엇갈린 종이를 두 색으로 칠한 것 */
const TOUCH = { lines: [[0, 90, 240, 90], [120, 0, 120, 180]], rings: [], fresh: null, flip: 0 };

const count = (value) => Number.isInteger(value) && value >= 0;

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createTwocolor(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만들던 판
  let picked = null; // 직접 만들기에서 고른 첫 점
  let made = null; // 직접 만들기에서 선생님이 따진 것(판을 고치면 지운다)

  const isAdd = (round) => round.board.fresh !== null;
  const hasImpossible = (round) => ['stops', 'big', 'made'].includes(round.mode);
  /** 기록 깨기 판(선 하나 더) */
  const isRecord = (round) => round.mode === 'add';
  /** 처음 색: 선 하나 더 판은 새 선을 긋기 전에 다 칠해 둔 모습, 다른 판은 모두 칠하지 않음 */
  const startOf = (board) => (board.fresh !== null ? freshInfo(board).start : arrange(board).pieces.map(() => NONE));
  const coloursOf = (round) => paintAfter(startOf(round.board), round.taps);
  /** 끝난 안 되는 판은 까닭(조각 수와 홀수 개 모인 점)을 보인다 */
  const reasonShown = (round, solution) => round.done && solution && !solution.possible;

  const colourName = (colour) => (colour === NONE ? T.labels.none : T.colours[colour]);
  /** 읽어 주는 이름 */
  const labelsFor = (board) => ({
    board: fill(T.labels.board, { n: arrange(board).pieces.length }),
    piece: (piece, colour) => fill(T.labels.piece, { no: piece + 1, face: colourName(colour) }),
  });

  // ---- 판 ----
  function draw() {
    const { round, solution } = frame;
    const { board } = round;
    const playing = !round.done;
    const colours = coloursOf(round);
    const reason = reasonShown(round, solution);
    const counts = reason || (round.countOn && playing);
    const half = isAdd(round) && round.half !== null && playing ? { side: round.half, sides: freshInfo(board).sides } : null;
    drawSheet($('twocolor-board'), {
      board,
      colours,
      clash: true,
      counts,
      rings: reason ? solution.odd : [],
      half,
      labels: labelsFor(board),
      onPiece: playing ? tapPiece : undefined,
    });
    const total = arrange(board).pieces.length;
    $('twocolor-painted').textContent = String(colours.filter((colour) => colour !== NONE).length);
    $('twocolor-total').textContent = String(total);
    $('twocolor-paint-line').hidden = isAdd(round);
    $('twocolor-changed-line').hidden = !isAdd(round);
    $('twocolor-changed').textContent = String(changedCount(startOf(board), colours));
    $('twocolor-best-line').hidden = !(isRecord(round) && round.best !== null);
    $('twocolor-best').textContent = round.best === null ? '' : String(round.best);
    $('twocolor-note').textContent = counts ? T['count-note'] : half ? T['half-note'] : '';
    $('twocolor-note').hidden = !(counts || half);
    $('twocolor-status').textContent = flash ?? statusOf(round, solution, colours);
    $('undo').disabled = !playing || round.taps.length === 0;
    $('reset').disabled = !playing || round.taps.length === 0;
    $('twocolor-maybe').hidden = !hasImpossible(round);
    $('twocolor-impossible').disabled = !playing;
    $('twocolor-stop').hidden = !(playing && isRecord(round) && round.best !== null);
    // 도구: 점마다 조각 세기(안 되는 판이 섞이는 판), 새 선 한쪽 보기(선 하나 더). 끝난 판에서는 누를 수 없다.
    $('twocolor-tool').hidden = !hasImpossible(round);
    $('twocolor-tool').textContent = T.tool[round.countOn && playing ? 'on' : 'off'];
    $('twocolor-tool').setAttribute('aria-pressed', String(round.countOn && playing));
    $('twocolor-tool').disabled = round.done;
    $('twocolor-half').hidden = !isAdd(round);
    $('twocolor-half').textContent = T.half[round.half === null || !playing ? 'off' : round.half === 0 ? 'one' : 'other'];
    $('twocolor-half').setAttribute('aria-pressed', String(round.half !== null && playing));
    $('twocolor-half').disabled = round.done;
    frame.showWhy();
  }

  function statusOf(round, solution, colours) {
    if (reasonShown(round, solution)) return fill(T.status.reason, { n: arrange(round.board).meets[solution.odd[0]].count });
    if (isDone(round.board, colours)) return T.status.done;
    const left = colours.filter((colour) => colour === NONE).length;
    if (clashes(round.board, colours).length > 0) return T.status.clash;
    if (round.taps.length === 0) return isAdd(round) ? T.status.fresh : T.status.start;
    if (left > 0) return fill(T.status.left, { n: left });
    return T.status.start;
  }

  // ---- 칠하기 ----
  function tapPiece(piece) {
    const { round } = frame;
    if (!round || round.done) return;
    flash = null;
    round.taps = [...round.taps, piece];
    round.tapCount += 1;
    frame.note('paint', { piece, colour: coloursOf(round)[piece] });
    const colours = coloursOf(round);
    if (isDone(round.board, colours)) {
      arrive(colours);
      return;
    }
    draw();
    frame.persist();
  }

  /** 다 칠했다. 기록 깨기 판이 아니면 끝난다. 그 판은 가장 적게 바꿨으면 끝나고, 아니면 더 적게 바꿔 볼지 묻는다 */
  function arrive(colours) {
    const { round, solution } = frame;
    if (!isRecord(round)) {
      round.answers.push({ t: frame.stamp(), answer: 'done', correct: true, guess: null });
      frame.note('answer', { answer: 'done', correct: true });
      frame.finish('solved');
      return;
    }
    const k = changedCount(startOf(round.board), colours);
    const before = round.best;
    round.completions.push(k);
    if (before === null || k < before) round.best = k;
    const fewest = k === solution.fewest;
    const guess = fewest ? null : 'more-than-fewest';
    round.answers.push({ t: frame.stamp(), answer: `done:${k}`, correct: fewest, guess });
    frame.note('answer', { answer: `done:${k}`, correct: fewest, guess });
    if (fewest) {
      frame.finish('solved');
      return;
    }
    // 틀렸다고 하지 않는다. 바꾼 수를 말하고 더 적게 바꿀 수 있을지 묻는다. 가장 적은 수는 말하지 않는다.
    round.wrongCount += 1;
    draw();
    frame.persist();
    if (before !== null && k === before) frame.say(fill(T.play.same, { k }));
    else frame.say(fill(before !== null && k < before ? T.play['fewer-up'] : T.play.fewer, { k }));
  }

  /** 무르기: 마지막으로 누른 것 하나를 무른다 */
  function undo() {
    const { round } = frame;
    if (round.done || round.taps.length === 0) return;
    round.taps = round.taps.slice(0, -1);
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(되는 판이라는 말, 몇 조각을 바꿨다는 말)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (round.done || round.taps.length === 0) return;
    round.taps = [];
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
    frame.say(round.tapCount === 0 ? T.play['possible-press-untried'] : T.play['possible-press']);
  }

  /** 기록 깨기 판에서 "여기까지 할래요": 지금까지 가장 적게 바꾼 것으로 판을 끝낸다. 이것도 끝까지 한 판이다 */
  function stop() {
    const { round } = frame;
    if (!round || round.done || !isRecord(round) || round.best === null) return;
    round.stopped = true;
    frame.note('stop-here', { best: round.best });
    frame.finish('solved');
  }

  // ---- 도구 ----
  function toggleCount() {
    const { round } = frame;
    if (!round || round.done || !hasImpossible(round)) return;
    round.countOn = !round.countOn;
    if (round.countOn) {
      round.countShown = true;
      round.countCount += 1;
    }
    flash = null;
    frame.note('count-tool', { on: round.countOn });
    draw();
    frame.keep();
  }

  /** 새 선 한쪽 보기: 지우기 → 한쪽 → 다른 쪽 → 지우기 */
  function cycleHalf() {
    const { round } = frame;
    if (!round || round.done || !isAdd(round)) return;
    round.half = round.half === null ? 0 : round.half === 0 ? 1 : null;
    if (round.half !== null) {
      round.halfShown = true;
      round.halfCount += 1;
    }
    flash = null;
    frame.note('half-tool', { side: round.half });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 한 일을 그대로 말한다 ----
  function rightLine(round, solution) {
    const total = arrange(round.board).pieces.length;
    if (round.answers.at(-1)?.answer === 'impossible') {
      const odd = arrange(round.board).meets[solution.odd[0]];
      return [round.tapCount > 0 ? fill(T.right['impossible-tried'], { k: round.tapCount }) : T.right['impossible-untried'], fill(T.right.reason, { n: odd.count })];
    }
    if (isRecord(round)) {
      if (round.stopped) return [fill(T.right.stopped, { k: round.best })];
      const parts = [fill(T.right.fewest, { k: solution.fewest })];
      if (round.completions.length > 1) parts.push(fill(T.right['fewest-after'], { n: round.completions[0] }));
      return parts;
    }
    const back = round.undoCount + round.resetCount;
    const parts = [fill(T.right[back === 0 ? 'done-clean' : 'done-back'], { n: total, k: back })];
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

  /** 안 되는 판의 그림: 만나는 점마다 조각 수, 홀수 개 모인 점에 굵은 점선 동그라미 */
  const oddCard = (board, solution, note, size = { big: true }) => sheetCard({ board, counts: true, rings: solution.odd }, note, size);

  /** 풀이: 되는 판은 두 색으로 다 칠한 모습, 선 하나 더는 처음 모습과 가장 적게 바꾼 모습, 안 되는 판은 조각 수와 짚은 점 */
  function solutionPages(round, solution) {
    const { board } = round;
    if (!solution.possible) {
      const odd = arrange(board).meets[solution.odd[0]];
      return [{ say: `${T.solution.impossible} ${fill(T.right.reason, { n: odd.count })}`, nodes: [rowOf([oddCard(board, solution, T.solution['odd-note'])])] }];
    }
    if (isAdd(round)) {
      const info = freshInfo(board);
      return [
        {
          say: fill(T.solution.fewest, { k: info.fewest }),
          nodes: [rowOf([sheetCard({ board, colours: info.start, clash: true }, T.solution['before-note'], { mid: true }), sheetCard({ board, colours: info.best }, fill(T.solution['after-note'], { k: info.fewest }), { mid: true })])],
        },
      ];
    }
    return [{ say: T.solution.possible, nodes: [rowOf([sheetCard({ board, colours: solution.colours }, T.solution['colour-note'], { big: true })])] }];
  }

  /** 그림 하나의 칠하기 */
  function figureColours(item, board) {
    if (Array.isArray(item.paint)) return item.paint;
    if (item.paint === 'parity') return crossCounts(board).map((value) => value % 2);
    if (item.paint === 'start') return freshInfo(board).start;
    if (item.paint === 'best') return freshInfo(board).best;
    if (item.paint === 'solve') return twoColouring(board);
    return null;
  }

  /** "왜 그럴까?": 막혔다 → 건넌 선의 수 → 짝수와 홀수로 칠한다 → 새 선은 한쪽을 뒤집는다 → 멈춘 점은 셋이 모인다 → 짝수 개 모이면 된다, 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        const many = slide.figures.length >= 3;
        return [
          rowOf(
            slide.figures.map((item) => {
              const board = { lines: item.lines, rings: item.rings ?? [], fresh: item.fresh ?? null, flip: 0 };
              const colours = figureColours(item, board);
              return sheetCard({ board, colours, clash: Boolean(colours), counts: item.counts === true, rings: item.pins ?? [], numbers: item.numbers ?? null }, item.note, many ? {} : slide.figures.length === 1 ? { big: true } : { mid: true });
            }),
          ),
        ];
      },
    }));
  }

  // ---- 직접 만들기: 가장자리의 점 두 개(또는 선 위의 점)를 눌러 선을 긋는다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && typeof saved === 'object' && checkBoard(saved) === null && (saved.rings ?? []).length === 0 && (saved.fresh ?? null) === null) return copyBoard(saved);
    return copyBoard(BLANK);
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    picked = null;
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  const dotLabels = {
    edge: (x, y) => fill(T.labels['edge-dot'], { n: x / 30, k: y / 30 }),
    line: (x, y) => fill(T.labels['line-dot'], { n: x / 30, k: y / 30 }),
  };

  function drawMake() {
    drawSheet($('twocolor-make-board'), {
      board: draft,
      colours: made?.colours ?? null,
      counts: made?.counts ?? false,
      rings: made?.rings ?? [],
      labels: { board: fill(T.labels['make-board'], { n: draft.lines.length }) },
      make: { picked, onDot: tapDot, labels: dotLabels },
    });
    $('twocolor-make-undo').disabled = draft.lines.length === 0;
    $('twocolor-make-clear').disabled = draft.lines.length === 0;
    $('twocolor-make-result').textContent = made ? made.line : '';
    $('twocolor-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('twocolor-make-play').disabled = madeBoard() === null;
  }

  function changeDraft(next) {
    // 선생님이 따져 준 뒤에 판을 고치면, 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    const said = made !== null;
    draft = next;
    made = null;
    picked = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 점을 눌렀다: 첫 점이면 고르고, 고른 점을 다시 누르면 내려놓고, 다른 점이면 두 점을 잇는 선을 긋는다 */
  function tapDot(p) {
    if (picked === null) {
      picked = p;
      drawMake();
      frame.talkers.make.say(T.make.picked);
      return;
    }
    if (picked[0] === p[0] && picked[1] === p[1]) {
      picked = null;
      drawMake();
      frame.talkers.make.say(T.make.unpicked);
      return;
    }
    const result = addLine(draft, picked, p);
    if (result.board === null) {
      picked = null;
      drawMake();
      frame.talkers.make.say(T.make[result.why]);
      return;
    }
    changeDraft(result.board);
  }

  /** 아이가 만든 판을 따져서 알려 준다. 되면 칠한 한 가지 모습, 안 되면 조각이 홀수 개 모인 점을 짚는다 */
  function solveDraft() {
    const board = copyBoard(draft);
    if (board.lines.length === 0) {
      frame.talkers.make.say(T.make.empty);
      return;
    }
    const result = solveOnce(board);
    if (result.possible) {
      made = { line: T.make.possible, colours: result.colours, node: sheetCard({ board, colours: result.colours }, T.make['picture-possible']) };
    } else {
      const odd = arrange(board).meets[result.odd[0]];
      made = { line: fill(T.make.impossible, { n: odd.count }), counts: true, rings: result.odd, node: sheetCard({ board, counts: true, rings: result.odd }, T.make['picture-impossible']) };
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
      solution: { possible: result.possible, odd: result.odd, pieces: result.pieces },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 선이 하나도 없으면 null */
  function madeBoard() {
    if (!draft || draft.lines.length === 0 || checkBoard(draft) !== null) return null;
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
  $('twocolor-impossible').addEventListener('click', sayImpossible);
  $('twocolor-stop').addEventListener('click', stop);
  $('twocolor-tool').addEventListener('click', toggleCount);
  $('twocolor-half').addEventListener('click', cycleHalf);
  $('twocolor-make-undo').addEventListener('click', () => changeDraft({ ...copyBoard(draft), lines: draft.lines.slice(0, -1).map((line) => [...line]) }));
  $('twocolor-make-clear').addEventListener('click', () => changeDraft(copyBoard(BLANK)));
  $('twocolor-make-solve').addEventListener('click', solveDraft);
  $('twocolor-make-play').addEventListener('click', playDraft);

  /** 오른쪽 칸의 보기 그림(한 점에서만 닿는 두 조각)과 두 색의 이름. 글은 대본에서 받는다 */
  function drawLegend() {
    drawSheet($('twocolor-touch'), { board: TOUCH, colours: [0, 1, 1, 0], rings: [0], small: true });
    $('twocolor-touch-note').textContent = T.touch;
    $('twocolor-colour-a').textContent = T.colours[0];
    $('twocolor-colour-b').textContent = T.colours[1];
  }

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 선, 동그라미, 새 선의 번호, 처음 칠한 모습
      taps: [], // 처음 모습에서 지금까지 누른 조각
      tapCount: 0, // 이 판에서 누른 수(무르고 되돌리기 전의 것까지 모두)
      undoCount: 0,
      resetCount: 0,
      impossibleCount: 0, // 되는 판에 "불가능해요"를 누른 수
      wrongCount: 0, // 사실과 다른 답의 수(되는 판의 "불가능해요", 선 하나 더에서 가장 적은 수보다 많이 바꿔 맞춘 수)
      countOn: false, // 지금 "점마다 조각 세기"를 켜 두었는가
      countShown: false, // 한 번이라도 켰는가
      countCount: 0, // 켠 수
      half: null, // "새 선 한쪽 보기"로 빗금 친 쪽(0 또는 1). 없으면 null
      halfShown: false,
      halfCount: 0,
      best: null, // 선 하나 더에서 지금까지 가장 적게 바꿔 맞춘 조각 수
      completions: [], // 선 하나 더에서 다 맞출 때마다 바꾼 조각 수
      stopped: false, // "여기까지 할래요"로 끝냈는가
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && saved.board.fresh === null;
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode && (saved.mode === 'add') === (saved.board.fresh !== null);
  };

  return {
    id: FORMAT,
    T,
    padId: 'twocolor-pad',
    makeId: 'make-twocolor',
    // 규칙 글이 두 줄이라 판 위에 두면 종이가 작아진다. 규칙 글은 왼쪽 칸 맨 위에 두고 종이를 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-twocolor-sample', blank: 'home-twocolor-blank', ask: 'home-twocolor-ask', play: 'home-twocolor-play', pick: 'home-twocolor-pick', make: 'home-twocolor-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve(round) {
      const found = solveOnce(round.board);
      return isAdd(round) ? { ...found, fewest: freshInfo(round.board).fewest } : { ...found, fewest: null };
    },
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      const total = arrange(saved.board).pieces.length;
      if (!Array.isArray(saved.taps) || !saved.taps.every((piece) => Number.isInteger(piece) && piece >= 0 && piece < total)) return false;
      if (![saved.tapCount, saved.undoCount, saved.resetCount, saved.impossibleCount, saved.wrongCount, saved.countCount, saved.halfCount].every(count)) return false;
      if (!(saved.best === null || count(saved.best)) || !Array.isArray(saved.completions) || !saved.completions.every(count)) return false;
      if (![null, 0, 1].includes(saved.half)) return false;
      return [saved.countOn, saved.countShown, saved.halfShown, saved.stopped].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('twocolor-board').hidden = !on;
      $('twocolor-count').hidden = !on;
      if (!on) {
        $('twocolor-tool').hidden = true;
        $('twocolor-half').hidden = true;
      }
      if (on) {
        drawLegend();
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
    ruleLine(round) {
      if (isAdd(round)) return `${T.rules.add} ${T.asks.add}`;
      return `${T.rules.paint} ${T.asks[hasImpossible(round) ? 'maybe' : 'paint']}`;
    },
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.taps.length > 0 || round.tapCount > 0 || round.countCount > 0 || round.halfCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      const colours = coloursOf(round);
      return { colours, taps: round.taps.length, clashes: clashes(round.board, colours).length, countOn: round.countOn, half: round.half, best: round.best };
    },
    /** 이 판보다 작은 판: 선(또는 동그라미) 하나를 뺀 판. 안 되는 판에서는 같은 까닭으로 안 되는 작은 판도 */
    smaller: (round, turn) => smallerTwocolor({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      const colours = coloursOf(round);
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, odd: solution.odd, pieces: solution.pieces, fewest: solution.fewest },
        // 질문 힌트와 두 도구를 함께 센다.
        hintsOpened: round.hintsOpened + (round.countShown ? 1 : 0) + (round.halfShown ? 1 : 0),
        countShown: round.countShown,
        countCount: round.countCount,
        halfShown: round.halfShown,
        halfCount: round.halfCount,
        // 판을 떠날 때 누른 차례와 칠한 모습
        taps: round.taps,
        colours,
        changed: isAdd(round) ? changedCount(startOf(round.board), colours) : null,
        completions: round.completions,
        best: round.best,
        fewest: isRecord(round) && round.best !== null && round.stopped !== true && round.best === solution.fewest,
        stopped: round.stopped === true,
        tapCount: round.tapCount,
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
    /** 글자판: 조각은 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다) */
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawSheet(root, { board, colours: board.fresh !== null ? freshInfo(board).start : null, clash: board.fresh !== null, small: true });
    },
    drawBlank(root) {
      drawSheet(root, { board: TOUCH, colours: [0, 1, 1, 0], small: true });
    },
    /** 하던 판과 공책의 그림: 지금 칠한 모습 */
    drawResume(root, saved) {
      const { board } = saved;
      drawSheet(root, { board, colours: paintAfter(startOf(board), saved.taps ?? []), clash: true, small: true });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawSheet(root, { board: TOUCH, colours: [0, 1, 1, 0], small: true });
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawSheet(root, { board, colours: board.fresh !== null ? freshInfo(board).start : null, clash: board.fresh !== null, small: true });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
    /** 가장 좋은 기록(공책에 저절로 남는다). 선 하나 더에서 한 번도 다 맞추지 않았으면 null. 적을수록 좋은 기록이다 */
    bestOf: (round) => (!isRecord(round) || round.best === null ? null : { value: -round.best, name: fill(T.notebook.best, { k: round.best }) }),
  };
}

