// 삼각형 네 개 놓기: 판 화면에서 이 형식이 맡는 부분(삼각형 끌기와 돌리기, 빈 곳의 모양 알아보기, 빈 곳의 칸 수 답하기와 짐작,
// 빈 칸 세어 주기, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/fourtri.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판의 종류(mode)는 판이 정한다(board.kind): tilt(비스듬한 정사각형), two(정사각형 둘), both(두 가지로 놓기), guess(먼저 짐작하기), big(큰 삼각형), made(직접 만든 판).
// 아이는 쟁반의 삼각형을 끌어다 판에 놓는다. 누르면 시계 방향으로 돌아간다. 판의 삼각형을 판 밖으로 끌어내면 쟁반으로 돌아간다.
// 겹치는 자리에는 놓이지 않고 그 사실만 판 아래에 적는다. 넷을 다 놓아 빈 곳이 정한 모양(board.goals의 차례)이 되면 빈 곳에 바탕이 깔리고
// 숫자판으로 빈 곳의 칸 수를 답한다. 맞으면 다음 모양으로 가고(삼각형은 쟁반으로 돌아온다), 마지막이면 판이 끝난다. 다르면 짐작만 말한다.
// 짐작하기 판은 놓기 전에 짐작을 적는다(맞다 틀리다 하지 않는다). 왼쪽 칸의 "빈 칸 세어 주기"는 처음 켤 때 힌트 하나로 센다.
import T from '../content/fourtri.json';
import { LADDER, MAKE_FIRST, MAKE_LEVEL, TOP_LEVEL, generateBoard, madeAnswer, madeBoard, nextSeed, rungOf } from '../core/fourtri-ladder.js';
import {
  KINDS,
  LIMITS,
  allPlaced,
  arrangementOf,
  boxOf,
  cellsOf,
  checkBoard,
  copyBoard,
  copyPieces,
  cornersOf,
  emptyOf,
  fitOf,
  piecesOk,
  shapeOf,
  sideOf,
  solve as solveBoard,
  totalOf,
  trayPieces,
  turnedAt,
} from '../core/fourtri.js';
import { smallerFourtri } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { whyUnlocked } from '../core/level.js';
import { card, drawFrames, drawMini, drawPlay, frameSvg, pairsSvg, squareSvg, tableCard, trayAt, unitsAt } from '../ui/fourtri-board.js';

const FORMAT = 'fourtri';
/** 손가락이 이만큼(px) 움직여야 끄는 것으로 본다. 덜 움직이면 누른 것(돌리기)이다 */
const DRAG_PX = 8;
/** 숫자판으로 넣는 수의 자리 수 */
const TYPE_LIMIT = 3;

const count = (value) => Number.isInteger(value) && value >= 0;
/** 큰 수는 세 자리마다 쉼표를 찍는다(1,254가지) */
const big = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const shown = (values) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, typeof value === 'number' ? big(value) : value]));
/** 빈 곳의 두 정사각형(작은 것, 큰 것) */
const squaresOf = (board) => [Math.min(board.a, board.b) ** 2, Math.max(board.a, board.b) ** 2];

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createFourtri(frame) {
  const { $, log } = frame;
  let drag = null; // 끌고 있는 삼각형
  let flash = null; // 판 아래에 잠깐 적는 사실(겹쳐요 같은 것). 다음에 무엇을 하면 지운다
  let layout = null; // 지금 그린 판과 쟁반의 자리
  let draft = null; // 직접 만들기에서 만들던 값 { a, b }
  let asked = false; // 직접 만들기에서 선생님이 놓아 보았는가(값을 고치면 지운다)
  const shapes = new Map(); // 놓은 모습마다 빈 곳의 모양(기억해 둔다)

  /** 빈 곳의 모양(다 놓지 않았으면 null) */
  function shapeNow(board, pieces) {
    if (!allPlaced(pieces)) return null;
    const key = `${board.a},${board.b}|${JSON.stringify(pieces)}`;
    if (!shapes.has(key)) {
      if (shapes.size > 64) shapes.clear();
      shapes.set(key, shapeOf(board, pieces));
    }
    return shapes.get(key);
  }

  const goalOf = (round) => round.board.goals[Math.min(round.goalAt, round.board.goals.length - 1)];

  /** 지금 할 일: guess(짐작 적기) | place(놓기) | count(칸 수 답하기) | done */
  function stageOf(round) {
    if (round.done) return 'done';
    if (!round.guessDone) return 'guess';
    const found = shapeNow(round.board, round.pieces);
    return found && found.shape === goalOf(round) ? 'count' : 'place';
  }

  function ruleLine(round) {
    return T.rules[round.mode] ?? T.rules.both;
  }

  // ---- 판 ----
  function pieceLabels(round) {
    return round.pieces.map((piece, slot) => fill(T.labels[piece.at ? 'placed' : 'tray'], { no: ordinal(slot + 1) }));
  }

  /** 끝난 판의 그림: 내가 놓은 것들과, 정사각형 둘만 만든 판이면 선생님이 네 귀퉁이에 놓은 것 */
  function doneFrames(round) {
    const { board } = round;
    const [small, large] = squaresOf(board);
    const empty = emptyOf(board);
    const items = round.made.map((item) => ({
      board,
      pieces: item.pieces,
      note: item.goal === 'tilt' ? fill(T.labels['mine-tilt'], { n: empty }) : fill(T.labels['mine-two'], { k: small, f: large }),
    }));
    const left = board.goals.filter((goal) => !round.made.some((item) => item.goal === goal));
    // 풀이를 보고 끝낸 판은 남은 모양을, 정사각형 둘만 만드는 판은 네 귀퉁이에 놓은 것을 함께 그린다
    const extra = round.outcome === 'solved' ? (board.goals.length === 1 && board.goals[0] === 'two' ? ['tilt'] : []) : left;
    for (const goal of extra) items.push(teacherItem(board, goal));
    return items;
  }

  function teacherItem(board, goal) {
    const [small, large] = squaresOf(board);
    return {
      board,
      pieces: arrangementOf(board, goal),
      note: goal === 'tilt' ? fill(T.labels['teacher-tilt'], { n: emptyOf(board) }) : fill(T.labels['teacher-two'], { k: small, f: large }),
    };
  }

  function draw() {
    const { round } = frame;
    const { board } = round;
    const stage = stageOf(round);
    const root = $('fourtri-board');
    if (stage === 'done') {
      layout = null;
      drawFrames(root, doneFrames(round));
    } else {
      let ghost = null;
      if (drag && drag.moved && drag.target) ghost = { corners: cornersOf(board, round.pieces[drag.slot].turn, drag.target.at), ok: drag.target.fit === 'ok' };
      layout = drawPlay(root, {
        board,
        pieces: round.pieces,
        labels: pieceLabels(round),
        label: T.labels.board,
        live: stage !== 'guess',
        shade: stage === 'count',
        marks: round.toolOn ? cellsOf(board, round.pieces).cells : null,
        drag: drag && drag.moved ? { slot: drag.slot, at: drag.at } : null,
        ghost,
      });
    }

    // 판 아래: 할 일이나 사실 한 줄, 도구를 켜면 칸 표시의 수
    $('fourtri-status').textContent = statusLine(round, stage);
    const line = $('fourtri-cells-line');
    line.hidden = !(round.toolOn && stage !== 'done');
    if (!line.hidden) {
      const cells = cellsOf(board, round.pieces);
      line.replaceChildren(
        ...['whole', 'half', 'part'].map((kind) => {
          const item = document.createElement('span');
          item.className = `ft-legend ${kind}`;
          item.textContent = fill(T.labels[kind], { n: cells[kind] });
          return item;
        }),
      );
    }

    // 오른쪽 칸
    const goal = goalOf(round);
    $('fourtri-goal-box').hidden = stage === 'guess' || stage === 'done';
    $('fourtri-goal').textContent = T.goals[goal];
    const asking = stage === 'guess' || stage === 'count';
    $('fourtri-ask-box').hidden = !asking;
    $('fourtri-guess-note').hidden = stage !== 'guess';
    $('fourtri-typed').textContent = round.typed;
    for (const key of $('fourtri-keys').querySelectorAll('button')) {
      key.disabled = !asking || (key.dataset.n === 'erase' ? round.typed === '' : round.typed.length >= TYPE_LIMIT);
    }
    $('fourtri-answer').hidden = stage !== 'count';
    $('fourtri-answer').disabled = stage !== 'count' || round.typed === '';
    $('fourtri-guess-go').hidden = stage !== 'guess';
    $('fourtri-guess-go').disabled = round.typed === '';
    $('fourtri-guess-skip').hidden = stage !== 'guess';
    const guessLine = $('fourtri-guess-line');
    guessLine.hidden = !(round.board.guess && round.guessDone);
    guessLine.textContent = round.guess === null ? T.guess.unknown : fill(T.guess.line, { n: round.guess });
    const done = $('fourtri-done');
    done.replaceChildren(
      ...round.made.map((item) => {
        const row = document.createElement('li');
        const [small, large] = squaresOf(board);
        row.textContent = item.goal === 'tilt' ? fill(T.labels['done-tilt'], { n: emptyOf(board) }) : fill(T.labels['done-two'], { k: small, f: large });
        return row;
      }),
    );
    done.hidden = round.made.length === 0 || stage === 'done';

    // 무르기와 처음으로
    const playing = stage === 'place' || stage === 'count';
    $('undo').disabled = !playing || round.past.length === 0;
    $('reset').disabled = !playing || (round.past.length === 0 && round.pieces.every((piece) => !piece.at && piece.turn === 0));

    // 왼쪽 칸의 도구
    $('fourtri-tool').hidden = stage === 'done';
    $('fourtri-tool').textContent = T.tool[round.toolOn ? 'on' : 'off'];
    $('fourtri-tool').setAttribute('aria-pressed', String(round.toolOn));
    frame.showWhy();
  }

  function statusLine(round, stage) {
    if (stage === 'done') return '';
    if (flash) return T.status[flash];
    if (stage === 'guess') return T.status.guess;
    if (stage === 'count') return T.status.count;
    const left = round.pieces.filter((piece) => !piece.at).length;
    if (left === round.pieces.length) return T.status.place;
    if (left > 0) return fill(T.status.left, { n: left });
    return T.status.move;
  }

  // ---- 놓기, 옮기기, 돌리기 ----
  /** 바꾸기 전 모습을 무르기에 남기고 바꾼다 */
  function change(round, pieces, kind, detail) {
    const before = shapeNow(round.board, round.pieces);
    round.past.push(copyPieces(round.pieces));
    round.pieces = pieces;
    flash = null;
    frame.note(kind, detail);
    draw();
    frame.persist();
    // 넷을 다 놓았을 때만 빈 곳의 모양을 말한다(모양이 그대로면 다시 말하지 않는다)
    const found = shapeNow(round.board, round.pieces);
    if (!found || (before && before.shape === found.shape && kind === 'turn')) return;
    const goal = goalOf(round);
    if (found.shape === goal) frame.say(T.play[`made-${goal}`]);
    else if (found.shape !== 'other') frame.say(T.play[`swap-${goal}`]);
    else frame.say(T.play[`other-${goal}`]);
  }

  function refuse(kind) {
    const { round } = frame;
    round.refuseCount += 1;
    flash = kind;
    frame.note('refuse', { why: kind });
    draw();
    frame.persist();
  }

  /** 누르면 돌린다. 판 위의 삼각형은 판의 테두리에 붙은 쪽은 붙은 채로, 아니면 가운데를 두고 돌린다(src/core/fourtri.js의 turnedAt). 겹치면 돌리지 않는다 */
  function turnPiece(slot) {
    const { round } = frame;
    const stage = stageOf(round);
    if (stage !== 'place' && stage !== 'count') return;
    const piece = round.pieces[slot];
    const turn = (piece.turn + 1) % 4;
    if (piece.at) {
      const at = turnedAt(round.board, piece);
      if (fitOf(round.board, round.pieces, slot, turn, at) !== 'ok') {
        refuse('turn-over');
        return;
      }
      round.turnCount += 1;
      change(round, round.pieces.map((item, index) => (index === slot ? { turn, at } : item)), 'turn', { slot });
      return;
    }
    round.turnCount += 1;
    change(round, round.pieces.map((item, index) => (index === slot ? { turn, at: null } : item)), 'turn', { slot });
  }

  /** 끌고 있는 삼각형이 놓일 자리: 네모의 가운데가 판 위(반 칸 바깥까지)면 가장 가까운 점에 맞추고 판 안으로 민다 */
  function targetOf(round, slot, at) {
    const { board } = round;
    const piece = round.pieces[slot];
    const { w, h } = boxOf(board, piece.turn);
    const n = sideOf(board);
    const x = at[0] - layout.frame[0];
    const y = at[1] - layout.frame[1];
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (cx < -0.5 || cy < -0.5 || cx > n + 0.5 || cy > n + 0.5) return null;
    const clamp = (value, high) => Math.max(0, Math.min(high, value));
    const spot = [clamp(Math.round(x), n - w), clamp(Math.round(y), n - h)];
    return { at: spot, fit: fitOf(board, round.pieces, slot, piece.turn, spot) };
  }

  function onDown(event) {
    const { round } = frame;
    if (!round || round.done || drag || !layout) return;
    const stage = stageOf(round);
    if (stage !== 'place' && stage !== 'count') return;
    const target = event.target instanceof Element ? event.target.closest('[data-slot]') : null;
    if (!target) return;
    const slot = Number(target.dataset.slot);
    const piece = round.pieces[slot];
    const start = unitsAt($('fourtri-board'), event.clientX, event.clientY);
    if (!piece || !start) return;
    event.preventDefault();
    // 끌기 시작한 자리의 네모 왼쪽 위(판의 크기로). 쟁반의 삼각형은 작게 그렸으니, 잡은 곳이 삼각형의 같은 자리에 오게 판의 크기로 늘린다
    let origin;
    if (piece.at) origin = [layout.frame[0] + piece.at[0], layout.frame[1] + piece.at[1]];
    else {
      const small = trayAt(round.board, layout, slot, piece.turn);
      origin = [start[0] - (start[0] - small[0]) / layout.scale, start[1] - (start[1] - small[1]) / layout.scale];
    }
    drag = { slot, id: event.pointerId, x: event.clientX, y: event.clientY, start, origin, at: origin, moved: false, target: null };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  function stopListening() {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
  }

  function onMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const { round } = frame;
    if (!round || round.done) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_PX) return;
      drag.moved = true;
      flash = null;
    }
    event.preventDefault();
    const now = unitsAt($('fourtri-board'), event.clientX, event.clientY);
    if (!now) return;
    drag.at = [drag.origin[0] + now[0] - drag.start[0], drag.origin[1] + now[1] - drag.start[1]];
    drag.target = targetOf(round, drag.slot, drag.at);
    draw();
  }

  function onUp(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const done = drag;
    drag = null;
    stopListening();
    const { round } = frame;
    if (!round || round.done) return;
    if (!done.moved) {
      turnPiece(done.slot);
      return;
    }
    const piece = round.pieces[done.slot];
    if (done.target && done.target.fit === 'ok') {
      if (piece.at && piece.at[0] === done.target.at[0] && piece.at[1] === done.target.at[1]) {
        draw();
        return;
      }
      round.moveCount += 1;
      change(round, round.pieces.map((item, index) => (index === done.slot ? { turn: item.turn, at: done.target.at } : item)), piece.at ? 'move' : 'put', { slot: done.slot, at: done.target.at });
      return;
    }
    if (done.target) {
      refuse(done.target.fit);
      return;
    }
    // 판 밖에 내려놓으면 판의 삼각형은 쟁반으로 돌아오고, 쟁반의 삼각형은 그대로다
    if (piece.at) {
      round.takeCount += 1;
      change(round, round.pieces.map((item, index) => (index === done.slot ? { turn: item.turn, at: null } : item)), 'take', { slot: done.slot });
      return;
    }
    draw();
  }

  function onCancel(event) {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    stopListening();
    if (frame.round) draw();
  }

  /** 하던 끌기를 멈춘다(판을 떠날 때) */
  function dropDrag() {
    if (!drag) return;
    drag = null;
    stopListening();
  }

  // ---- 숫자판: 짐작과 빈 곳의 칸 수 ----
  function press(key) {
    const { round } = frame;
    if (!round) return;
    const stage = stageOf(round);
    if (stage !== 'guess' && stage !== 'count') return;
    if (key === 'erase') round.typed = round.typed.slice(0, -1);
    else if (/^\d$/.test(key) && round.typed.length < TYPE_LIMIT) round.typed = round.typed === '0' ? key : round.typed + key;
    draw();
    frame.persist();
  }

  function writeGuess(skip) {
    const { round } = frame;
    if (!round || stageOf(round) !== 'guess' || (!skip && round.typed === '')) return;
    round.guess = skip ? null : Number(round.typed);
    round.guessDone = true;
    round.typed = '';
    frame.note('guess', { guess: round.guess });
    draw();
    frame.persist();
    frame.say(T.play[skip ? 'skipped' : 'guessed']);
  }

  /** 다르게 센 수를 보고 짐작하는 말 */
  function wrongLine(round, value) {
    const { board } = round;
    const cells = cellsOf(board, round.pieces);
    const broken = cells.half + cells.part;
    if (value > totalOf(board)) return fill(T.play['over-total'], { n: totalOf(board) });
    if (broken > 0 && value === cells.whole) return fill(T.play['whole-only'], { n: broken });
    if (broken > 0 && value === cells.whole + broken) return T.play.touched;
    if (value === totalOf(board) - 4 * board.a * board.b) return T.play.rects;
    return T.play[value < emptyOf(board) ? 'less' : 'more'];
  }

  function answer() {
    const { round } = frame;
    if (!round || stageOf(round) !== 'count' || round.typed === '') return;
    const value = Number(round.typed);
    const { board } = round;
    const goal = goalOf(round);
    const empty = emptyOf(board);
    const correct = value === empty;
    round.typed = '';
    round.answers.push({ t: frame.stamp(), answer: `count:${goal}:${value}`, correct, guess: null });
    if (!correct) {
      round.wrongCount += 1;
      frame.note('count', { value, correct });
      draw();
      frame.persist();
      frame.say(wrongLine(round, value));
      return;
    }
    const [small, large] = squaresOf(board);
    round.made.push({ goal, pieces: copyPieces(round.pieces) });
    frame.note('count', { value, correct });
    const said = goal === 'tilt' ? fill(T.play['counted-tilt'], { n: empty }) : fill(T.play['counted-two'], { k: small, f: large, n: empty });
    if (round.made.length >= board.goals.length) {
      frame.finish('solved');
      return;
    }
    round.goalAt += 1;
    round.pieces = trayPieces();
    round.past = [];
    flash = null;
    draw();
    frame.persist();
    frame.say(`${said} ${T.play[`next-${goalOf(round)}`]}`);
  }

  /** 빈 칸 세어 주기(처음 켜면 힌트 하나로 센다) */
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    const first = round.toolOn && !round.toolShown;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    frame.note('tool', { on: round.toolOn });
    draw();
    frame.persist();
    if (first) frame.say(T.play.tool);
  }

  // ---- 끝났을 때 하는 말 ----
  function whyJustOpened(round) {
    const records = frame.records();
    return whyUnlocked(records, FORMAT) && !whyUnlocked(records.filter((record) => record.id !== round.id), FORMAT);
  }

  function rightLine(round) {
    const { board } = round;
    const empty = emptyOf(board);
    const [small, large] = squaresOf(board);
    const parts = [];
    for (const item of round.made) parts.push(item.goal === 'tilt' ? fill(T.right.tilt, { n: empty }) : fill(T.right.two, { k: small, f: large, n: empty }));
    if (round.made.length === 2) parts.push(fill(T.right.same, { n: empty }));
    const only = board.goals.length === 1 ? board.goals[0] : null;
    if (only === 'tilt') parts.push(T.right['ask-two']);
    if (only === 'two') parts.push(fill(T.right['show-tilt'], { n: empty }));
    const side = Math.round(Math.sqrt(empty));
    if (side * side === empty && round.made.some((item) => item.goal === 'tilt')) parts.push(fill(T.right.square, { n: empty, k: side }));
    if (board.guess) parts.push(round.guess === null ? T.right['guess-none'] : fill(T.right['guess-was'], { n: round.guess }));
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

  function solutionPages(round) {
    const { board } = round;
    const say = fill(T.solution.say, { n: emptyOf(board) });
    return [{ say, nodes: [rowOf(['tilt', 'two'].map((goal) => teacherItem(board, goal)).map((item) => card(frameSvg({ ...item, label: item.note }), item.note)))] }];
  }

  /** "왜 그럴까?"의 그림 속 판 */
  const figureBoard = ([a, b]) => ({ kind: 'made', a, b, goals: ['tilt', 'two'], guess: false });

  function figureNode(item, slide) {
    if (item.kind === 'arrange') {
      const board = figureBoard(item.size);
      const pieces = item.goal ? arrangementOf(board, item.goal) : item.pieces.map(([turn, x, y]) => ({ turn, at: [x, y] }));
      return card(frameSvg({ board, pieces, label: item.note }), item.note);
    }
    if (item.kind === 'pairs') return card(pairsSvg(figureBoard(item.size), item.note), item.note);
    if (item.kind === 'square') return card(squareSvg(item.side, item.note), item.note);
    // 끝 장의 표: 짧은 두 변, 정사각형 둘, 네 귀퉁이에 놓았을 때의 빈 곳
    const rows = item.sizes.map(([a, b]) => {
      const board = figureBoard([a, b]);
      const tilted = shapeOf(board, arrangementOf(board, 'tilt')).squares[0].area;
      return [fill(slide.cells.sizes, { k: a, f: b }), fill(slide.cells.two, { k: a * a, f: b * b, n: a * a + b * b }), fill(slide.cells.tilt, { n: tilted })];
    });
    return tableCard(slide.heads, rows, item.note);
  }

  /** "왜 그럴까?": 둘 다 5칸 → 삼각형 둘이 직사각형 하나 → 어떻게 놓아도 → 판 속 정사각형 세기와 25칸 → 이름(끝 장) */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map((item) => figureNode(item, slide)))];
      },
    }));
  }

  // ---- 직접 만들기: 삼각형의 짧은 두 변을 정한다. 선생님이 두 가지로 놓아 보거나, 아이가 놓아 본다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && madeBoard(saved)) return { a: saved.a, b: saved.b };
    return { ...MAKE_FIRST };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    asked = false;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    $('fourtri-make-a').textContent = fill(T.make.side, { n: draft.a });
    $('fourtri-make-b').textContent = fill(T.make.side, { n: draft.b });
    $('fourtri-make-a-less').disabled = draft.a <= LIMITS.min;
    $('fourtri-make-a-more').disabled = draft.a >= LIMITS.max;
    $('fourtri-make-b-less').disabled = draft.b <= LIMITS.min;
    $('fourtri-make-b-more').disabled = draft.b >= LIMITS.max;
    const board = madeNow();
    // 선생님이 놓아 본 뒤에는 두 가지 놓기를 나란히 그린다
    if (asked) drawFrames($('fourtri-make-board'), ['tilt', 'two'].map((goal) => teacherItem(board, goal)));
    else drawMini($('fourtri-make-board'), { board });
    $('fourtri-make-board').classList.add('make');
    $('fourtri-make-result').textContent = asked ? madeLine(board) : '';
  }

  /** 선생님이 하는 말. 무엇을 말할지는 src/core/fourtri-ladder.js의 madeAnswer가 정한다(테스트가 같은 함수를 부른다) */
  function madeLine(board) {
    return madeAnswer(board)
      .parts.map((part) => fill(T.make[part.key], shown(part.values)))
      .join(' ');
  }

  function changeDraft(next) {
    if (!madeBoard(next)) return;
    const had = asked;
    draft = next;
    asked = false;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (had) frame.talkers.make.say(T.make.changed);
  }

  /** 다 만든 판(해 보기와 공책에 남기기에 쓴다) */
  function madeNow() {
    return draft ? madeBoard(draft) : null;
  }

  function solveDraft() {
    const board = madeNow();
    if (!board) return;
    const answerOf = madeAnswer(board);
    const line = madeLine(board);
    asked = true;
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
      solution: { possible: true, empty: answerOf.empty, ways: answerOf.ways },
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
  $('fourtri-board').addEventListener('pointerdown', onDown);
  $('fourtri-keys').addEventListener('click', (event) => {
    const key = event.target.closest('button')?.dataset.n;
    if (key) press(key);
  });
  $('fourtri-answer').addEventListener('click', answer);
  $('fourtri-guess-go').addEventListener('click', () => writeGuess(false));
  $('fourtri-guess-skip').addEventListener('click', () => writeGuess(true));
  $('fourtri-tool').addEventListener('click', toggleTool);
  $('fourtri-make-a-less').addEventListener('click', () => changeDraft({ ...draft, a: draft.a - 1 }));
  $('fourtri-make-a-more').addEventListener('click', () => changeDraft({ ...draft, a: draft.a + 1 }));
  $('fourtri-make-b-less').addEventListener('click', () => changeDraft({ ...draft, b: draft.b - 1 }));
  $('fourtri-make-b-more').addEventListener('click', () => changeDraft({ ...draft, b: draft.b + 1 }));
  $('fourtri-make-solve').addEventListener('click', solveDraft);
  $('fourtri-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림). 삼각형 넷은 쟁반에 있다 */
  function begin({ board }) {
    const start = copyBoard(board);
    return {
      mode: start.kind,
      board: start, // 판: 삼각형의 짧은 두 변, 만들 빈 곳의 모양, 짐작하는가
      pieces: trayPieces(), // 삼각형 넷: 돌린 수와 판 위의 자리(쟁반이면 null)
      past: [], // 무르기에 쓰는 앞의 모습들(지금 만드는 모양 안에서만)
      goalAt: 0, // 지금 만드는 모양의 차례
      made: [], // 다 만들고 칸 수를 답한 모양 [{ goal, pieces }]
      typed: '', // 숫자판으로 넣는 중인 수
      guessDone: !start.guess, // 짐작을 적었는가(짐작하지 않는 판은 처음부터 참)
      guess: null, // 처음 짐작(모르겠어요면 null)
      toolOn: false, // 지금 빈 칸 세어 주기를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가(처음 켜면 힌트 하나로 센다)
      toolCount: 0, // 켠 수
      moveCount: 0, // 판에 놓거나 판 위에서 옮긴 수
      turnCount: 0, // 돌린 수
      takeCount: 0, // 판에서 쟁반으로 돌려보낸 수
      refuseCount: 0, // 겹치는 자리라 놓이지 않은 수
      undoCount: 0,
      resetCount: 0,
      wrongCount: 0, // 빈 곳의 칸 수를 다르게 넣은 수
    };
  }

  /** 기기에 적어 둔 하던 판이 쓸 수 있는 값인가 */
  function valid(saved) {
    const { board } = saved;
    if (checkBoard(board) !== null || !KINDS.includes(board.kind) || saved.mode !== board.kind) return false;
    if (saved.custom === true ? saved.level !== MAKE_LEVEL || board.kind !== 'made' : board.kind === 'made') return false;
    if (!piecesOk(board, saved.pieces) || !Array.isArray(saved.past) || !saved.past.every((pieces) => piecesOk(board, pieces))) return false;
    if (!Number.isInteger(saved.goalAt) || saved.goalAt < 0 || saved.goalAt >= board.goals.length) return false;
    if (!Array.isArray(saved.made) || saved.made.length !== saved.goalAt) return false;
    if (!saved.made.every((item, index) => item.goal === board.goals[index] && piecesOk(board, item.pieces) && allPlaced(item.pieces))) return false;
    if (typeof saved.typed !== 'string' || !/^\d{0,3}$/.test(saved.typed)) return false;
    if (typeof saved.guessDone !== 'boolean' || (!board.guess && !saved.guessDone)) return false;
    if (!(saved.guess === null || count(saved.guess))) return false;
    if (typeof saved.toolOn !== 'boolean' || typeof saved.toolShown !== 'boolean') return false;
    return [saved.toolCount, saved.moveCount, saved.turnCount, saved.takeCount, saved.refuseCount, saved.undoCount, saved.resetCount, saved.wrongCount].every(count);
  }

  return {
    id: FORMAT,
    T,
    padId: 'fourtri-pad',
    makeId: 'make-fourtri',
    // 판과 오른쪽의 쟁반이 판 칸을 넓게 쓴다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-fourtri-sample', blank: 'home-fourtri-blank', ask: 'home-fourtri-ask', play: 'home-fourtri-play', pick: 'home-fourtri-pick', make: 'home-fourtri-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveBoard(round.board),
    valid,
    /** 판 화면에서 이 형식의 것(판과 쟁반, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('fourtri-board').hidden = !on;
      $('fourtri-count').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 처음으로를 여기서 다시 보이게 한다
        $('undo').hidden = false;
        $('reset').hidden = false;
      } else {
        $('fourtri-tool').hidden = true;
        dropDrag();
      }
    },
    enter() {
      flash = null;
      dropDrag();
    },
    draw,
    ended() {
      flash = null;
      dropDrag();
    },
    ruleLine,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.moveCount > 0 || round.turnCount > 0 || round.toolShown || round.answers.length > 0 || (round.board.guess && round.guessDone),
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view: (round) => ({ goalAt: round.goalAt, pieces: copyPieces(round.pieces), tool: round.toolOn }),
    /** 이 판보다 작은 판: 삼각형이 더 작은 판 */
    smaller: (round, turn) => smallerFourtri({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution,
        made: round.made.map((item) => ({ goal: item.goal, pieces: copyPieces(item.pieces) })),
        guess: round.guess,
        moveCount: round.moveCount,
        turnCount: round.turnCount,
        takeCount: round.takeCount,
        refuseCount: round.refuseCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        wrongCount: round.wrongCount,
        // 빈 칸 세어 주기는 처음 켤 때 힌트 하나로 센다
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo() {
      const { round } = frame;
      if (!round || round.done || round.past.length === 0) return;
      dropDrag();
      round.pieces = round.past.pop();
      round.undoCount += 1;
      flash = null;
      frame.note('undo');
      draw();
      frame.persist();
      // 앞의 모습에 한 말은 이제 맞지 않을 수 있으니 덮는다
      frame.say(T.play.undo);
    },
    reset() {
      const { round } = frame;
      if (!round || round.done || (round.past.length === 0 && round.pieces.every((piece) => !piece.at && piece.turn === 0))) return;
      dropDrag();
      round.pieces = trayPieces();
      round.past = [];
      round.resetCount += 1;
      flash = null;
      frame.note('reset');
      draw();
      frame.persist();
      frame.say(T.play.reset);
    },
    /** 글자판: 숫자와 지우기, Enter로 답하거나 짐작을 적는다 */
    onKey(event) {
      const { round } = frame;
      const stage = stageOf(round);
      if (stage !== 'guess' && stage !== 'count') return;
      if (/^\d$/.test(event.key)) press(event.key);
      else if (event.key === 'Backspace') press('erase');
      else if (event.key === 'Enter') {
        if (stage === 'guess') writeGuess(false);
        else answer();
      } else return;
      event.preventDefault();
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawMini(root, { board });
    },
    drawBlank(root) {
      drawMini(root, { board: { a: 1, b: 2 }, blank: true });
    },
    /** 하던 판과 공책의 그림 */
    drawResume(root, saved) {
      drawMini(root, { board: saved.board, pieces: piecesOk(saved.board, saved.pieces) ? saved.pieces : null });
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawMini(root, { board: { a: 1, b: 2 }, blank: true });
        return;
      }
      drawMini(root, { board: generateBoard(entry.level, entry.picture.seed).board });
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard: madeNow,
  };
}
