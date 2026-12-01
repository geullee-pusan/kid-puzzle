// 한 줄 세우기: 판 화면에서 이 형식이 맡는 부분(팀과 화살표의 그림, 팀이 선 줄, 찾은 줄, "끼워 넣기 자리 보기",
// 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기(두 팀마다 누가 이겼는지 정하면 선생님이 줄을 세우고 몇 가지인지 센다).
// 판을 시작하고 끝내는 일, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/lineup.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 모든 팀이 서로 한 번씩 겨뤘다. 그림의 화살표는 이긴 팀에서 진 팀 쪽으로 간다.
// 그림의 팀(또는 줄의 카드)을 눌러 고르고, 줄 아래에 생기는 자리를 누르면 그 자리에 선다. 줄에 선 팀을 골라 다른 자리를 누르면 옮겨 간다.
// 이웃한 두 팀 사이에는 앞 팀이 이겼으면 체크 표시, 아니면 "거꾸로"를 적는다(틀렸다고 하지 않는다).
//   빈 줄에서 세우는 판: 모든 팀이 서고 거꾸로가 없으면 끝난다. 이런 줄은 어느 판에나 있어서 "불가능해요" 단추가 없다.
//   끼워 넣기 판(3단계): 받침이 있는 팀은 움직이지 않는다. 새 팀을 넣어 거꾸로가 없는 줄이 되면 끝난다.
//   모두 찾기 판(5단계): 거꾸로가 없는 줄이 될 때마다 찾은 줄에 모은다. 모두 찾으면 끝난다.
//     "다 찾은 것 같아요"를 누르면 아직 남은 줄이 몇 가지인지 사실만 말한다.
// "끼워 넣기 자리 보기"(왼쪽 칸): 고른 팀과 겨뤄서 줄에 선 팀마다 이겼는지 졌는지만 적는다. 어디에 세울지는 말하지 않는다. 처음 켜면 힌트 하나로 센다.
import T from '../content/lineup.json';
import { LADDER, MAKE_FIRST, MAKE_LEVEL, MAKE_MAX, MAKE_MIN, TOP_LEVEL, blankEdges, generateBoard, madeBoard as madeOf, nextSeed, rungOf } from '../core/lineup-ladder.js';
import { allLines, backwardCount, beats, checkBoard, copyBoard, countLines, firstTeams, insertSpots, insertionLine, lineFits, lineOk, marksOf, pairAt, pairCount, sameLine, solve, versusOf } from '../core/lineup.js';
import { smallerLineup } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { drawLine, drawPicture, faceRow, figureCard } from '../ui/lineup-board.js';

const FORMAT = 'lineup';
const MODES = ['small', 'cycle', 'insert', 'big', 'count', 'made'];
/** 무르기 기록을 간직하는 수의 위 끝 */
const MAX_HISTORY = 80;

const count = (value) => Number.isInteger(value) && value >= 0;
const isCount = (round) => round.board.kind === 'count';
const isInsert = (round) => round.board.kind === 'insert';
const faceOf = (board, team) => T.teams[board.faces[team]].face;
const nameOf = (board, team) => T.teams[board.faces[team]].name;
const facesOf = (board) => board.faces.map((face) => T.teams[face].face);
const lineKey = (line) => line.join(',');

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createLineup(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 하면 지운다
  let draft = null; // 직접 만들기에서 만들던 판 { n, edges }
  let made = null; // 직접 만들기에서 선생님이 세운 것(결과를 고치면 지운다)

  // ---- 판의 지금 모습 ----
  /** 새 팀(끼워 넣기 판에서 처음 줄에 없던 팀) */
  const freshOf = (board) => Array.from({ length: board.n }, (_, team) => team).filter((team) => !board.start.includes(team));
  const lockedOf = (round) => (isInsert(round) ? round.board.start : []);
  /** 모두 찾기 판의 바른 줄의 수(풀이 프로그램이 센다) */
  const totalOf = (round) => frame.solution?.count ?? solve(round.board).count;

  function pushHistory(round) {
    round.history = [...round.history, round.line.slice()].slice(-MAX_HISTORY);
  }

  /** 고른 팀을 세울 수 있는 자리: 줄의 모든 틈(제자리인 틈은 빼고) */
  function gapsOf(round) {
    if (round.picked === null || round.done) return null;
    const at = round.line.indexOf(round.picked);
    return Array.from({ length: round.line.length + 1 }, (_, spot) => spot).filter((spot) => at < 0 || (spot !== at && spot !== at + 1));
  }

  /** "끼워 넣기 자리 보기": 줄에 선 팀마다 고른 팀을 이겼는가(고른 팀 자신은 적지 않는다) */
  function versusNow(round) {
    if (!round.toolOn || round.picked === null || round.done) return null;
    const facts = versusOf(round.board, round.line, round.picked);
    return round.line.map((team, at) => (team === round.picked ? null : facts[at]));
  }

  // ---- 판 ----
  const gapLabel = (round, spot) => (spot === 0 ? T.labels['gap-front'] : spot === round.line.length ? T.labels['gap-back'] : fill(T.labels.gap, { no: spot, n: spot + 1 }));

  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const order = Array.from({ length: board.n }, (_, team) => round.line.indexOf(team) + 1);
    drawPicture($('lineup-picture'), {
      n: board.n,
      beats: (a, b) => beats(board, a, b),
      faces: facesOf(board),
      picked: playing ? round.picked : null,
      order,
      label: (team) => (order[team] > 0 ? fill(T.labels['dot-placed'], { f: nameOf(board, team), no: order[team] }) : fill(T.labels.dot, { f: nameOf(board, team) })),
      onTap: playing ? tapTeam : undefined,
    });
    $('lineup-picture').setAttribute('aria-label', T.labels.picture);
    const locked = lockedOf(round);
    drawLine($('lineup-line'), {
      n: board.n,
      line: round.line,
      faces: facesOf(board),
      marks: marksOf(board, round.line),
      back: T.back,
      picked: playing ? round.picked : null,
      locked,
      gaps: gapsOf(round),
      versus: versusNow(round),
      tags: T.tags,
      label: {
        card: (team, at) => fill(T.labels[locked.includes(team) ? 'card-locked' : 'card'], { f: nameOf(board, team), no: at + 1 }),
        gap: (spot) => gapLabel(round, spot),
      },
      onCard: playing ? tapTeam : undefined,
      onGap: playing ? tapGap : undefined,
    });
    $('lineup-line').setAttribute('aria-label', T.labels.line);

    // 판 아래: 할 일이나 사실 한 줄
    $('lineup-status').textContent = flash ?? statusOf(round);
    $('undo').disabled = !playing || round.history.length === 0;
    $('reset').disabled = !playing || sameLine(round.line, board.start);

    // 오른쪽 칸: 줄에서 빼기, 찾은 줄
    const removable = playing && round.picked !== null && round.line.includes(round.picked) && !locked.includes(round.picked);
    $('lineup-remove').disabled = !removable;
    $('lineup-shelf-box').hidden = !isCount(round);
    if (isCount(round)) {
      $('lineup-shelf-count').textContent = fill(T.shelf.count, { k: round.found.length });
      const rows = round.found.map((line, at) => faceRow(line.map((team) => faceOf(board, team)), fill(T.labels.found, { n: at + 1 })));
      $('lineup-shelf').replaceChildren(...(rows.length > 0 ? rows : [Object.assign(document.createElement('p'), { className: 'pad-note', textContent: T.shelf.empty })]));
      $('lineup-claim').disabled = !playing;
    }

    // 왼쪽 칸: 끼워 넣기 자리 보기
    $('lineup-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('lineup-tool').setAttribute('aria-pressed', String(round.toolOn && playing));
    $('lineup-tool').disabled = !playing;
    frame.showWhy();
  }

  function statusOf(round) {
    const { board, line } = round;
    if (round.done) return T.status.done;
    if (round.picked !== null) return fill(T.status[round.toolOn ? 'versus' : 'picked'], { f: nameOf(board, round.picked) });
    const back = backwardCount(board, line);
    if (line.length === board.n && back > 0) return fill(T.status.backward, { n: back });
    if (line.length === board.n && isCount(round)) return T.status.again;
    if (line.length === 0) return T.status.start;
    return back > 0 ? fill(T.status.backward, { n: back }) : fill(T.status.more, { n: board.n - line.length });
  }

  // ---- 고르고 세우기 ----
  function tapTeam(team) {
    const { round } = frame;
    if (!round || round.done || team < 0 || team >= round.board.n) return;
    if (lockedOf(round).includes(team)) {
      round.picked = null;
      flash = T.status.locked;
    } else {
      round.picked = round.picked === team ? null : team;
      flash = null;
    }
    draw();
    frame.keep();
  }

  /** 고른 팀을 자리(0이면 맨 앞)에 세운다. 줄에 선 팀이면 그 자리로 옮긴다 */
  function tapGap(spot) {
    const { round } = frame;
    if (!round || round.done || round.picked === null) return;
    const team = round.picked;
    const at = round.line.indexOf(team);
    if (!Number.isInteger(spot) || spot < 0 || spot > round.line.length || (at >= 0 && (spot === at || spot === at + 1))) return;
    const rest = round.line.filter((item) => item !== team);
    const place = at >= 0 && spot > at ? spot - 1 : spot;
    pushHistory(round);
    round.line = [...rest.slice(0, place), team, ...rest.slice(place)];
    round.picked = null;
    round.moveCount += 1;
    if (at >= 0) round.shiftCount += 1;
    flash = null;
    frame.note('place', { team, at: place, moved: at >= 0 });
    afterChange(round);
  }

  /** "줄에서 빼기": 고른 팀을 줄에서 뺀다 */
  function removePicked() {
    const { round } = frame;
    if (!round || round.done || round.picked === null || !round.line.includes(round.picked) || lockedOf(round).includes(round.picked)) return;
    pushHistory(round);
    const team = round.picked;
    round.line = round.line.filter((item) => item !== team);
    round.picked = null;
    round.moveCount += 1;
    round.removeCount += 1;
    flash = null;
    frame.note('remove', { team });
    draw();
    frame.persist();
  }

  /** 줄이 바뀐 뒤: 모든 팀이 섰으면 거꾸로가 있는지 보고, 없으면 끝내거나(모두 찾기 판은 찾은 줄에 모은다) 사실을 말한다 */
  function afterChange(round) {
    const { board, line } = round;
    if (line.length < board.n) {
      draw();
      frame.persist();
      return;
    }
    const back = backwardCount(board, line);
    round.fullCount += 1;
    if (back > 0) {
      round.wrongCount += 1;
      round.answers.push({ t: frame.stamp(), answer: lineKey(line), correct: false, guess: 'backward', back });
      frame.note('answer', { answer: lineKey(line), correct: false, back });
      draw();
      frame.persist();
      frame.say(fill(T.play['full-back'], { n: back }));
      return;
    }
    if (isCount(round)) {
      if (round.found.some((item) => sameLine(item, line))) {
        flash = T.status.again;
        draw();
        frame.persist();
        frame.say(T.play.again);
        return;
      }
      round.found = [...round.found, line.slice()];
      frame.note('found', { line: lineKey(line), k: round.found.length });
      if (round.found.length < totalOf(round)) {
        flash = T.status.found;
        draw();
        frame.persist();
        frame.say(fill(T.play.found, { k: round.found.length }));
        return;
      }
    }
    round.answers.push({ t: frame.stamp(), answer: lineKey(line), correct: true, guess: null });
    frame.note('answer', { answer: lineKey(line), correct: true });
    frame.finish('solved');
  }

  /** "다 찾은 것 같아요"(모두 찾기 판): 아직 남은 줄이 몇 가지인지 사실만 말한다 */
  function claimAll() {
    const { round } = frame;
    if (!round || round.done || !isCount(round)) return;
    const left = totalOf(round) - round.found.length;
    if (left <= 0) return;
    round.wrongCount += 1;
    round.claimCount += 1;
    round.answers.push({ t: frame.stamp(), answer: 'all', correct: false, guess: 'more', found: round.found.length, left });
    frame.note('answer', { answer: 'all', correct: false, found: round.found.length, left });
    flash = null;
    draw();
    frame.persist();
    frame.say(fill(T.play.more, { n: left }));
  }

  // ---- 끼워 넣기 자리 보기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
    }
    flash = null;
    frame.note('versus-tool', { on: round.toolOn });
    draw();
    frame.keep();
  }

  // ---- 무르기, 처음으로 ----
  function undo() {
    const { round } = frame;
    if (!round || round.done || round.history.length === 0) return;
    round.line = round.history.at(-1);
    round.history = round.history.slice(0, -1);
    round.picked = null;
    round.undoCount += 1;
    flash = null;
    frame.note('undo');
    draw();
    frame.persist();
    // 앞의 모습에 한 말(거꾸로인 곳의 수, 찾은 줄)은 이제 맞지 않을 수 있으니 덮는다
    frame.say(T.play.undo);
  }

  function reset() {
    const { round } = frame;
    if (!round || round.done || sameLine(round.line, round.board.start)) return;
    pushHistory(round);
    round.line = round.board.start.slice();
    round.picked = null;
    round.resetCount += 1;
    flash = null;
    frame.note('reset');
    draw();
    frame.persist();
    frame.say(T.play.reset);
  }

  // ---- 끝났을 때 하는 말: 한 일과 사실만 말한다 ----
  function rightLine(round, solution) {
    const { board } = round;
    const parts = [];
    if (isCount(round)) {
      parts.push(fill(T.right.count, { k: round.found.length }));
      parts.push(fill(T.right['count-first'], { f: firstTeams(board).map((team) => nameOf(board, team)).join(T.words.join) }));
    } else if (isInsert(round)) {
      const fresh = freshOf(board)[0];
      parts.push(fill(T.right.insert, { no: round.line.indexOf(fresh) + 1 }));
      parts.push(fill(T.right['insert-spots'], { k: insertSpots(board, board.start, fresh).length }));
    } else {
      parts.push(fill(T.right.build, { n: board.n }));
      parts.push(solution.count === 1 ? T.right['build-one'] : fill(T.right['build-many'], { k: solution.count }));
    }
    // 이 형식의 판을 처음으로 끝까지 했으면 "왜 그럴까?"가 생겼다고 알려 준다
    const finished = frame.records().filter((record) => record.kind === 'round' && record.format === FORMAT && (record.outcome === 'solved' || record.outcome === 'solution'));
    if (!round.side && finished.length === 1) parts.push(T.right['why-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 줄 여럿을 위아래로 */
  function listRows(root, rows) {
    root.className = 'lu-rows';
    root.replaceChildren(...rows);
  }

  /** 그림과 줄을 함께 그린 조각 */
  function boardFigure(board, line, note, { versus = null, wins = false, fresh = null } = {}) {
    const faces = facesOf(board);
    const draws = [(root) => drawPicture(root, { n: board.n, beats: (a, b) => beats(board, a, b), faces, wins: wins ? board.faces.map((_, team) => String(beatenCount(board, team))) : null, picked: fresh })];
    if (line) draws.push((root) => drawLine(root, { n: board.n, line, faces, marks: marksOf(board, line), back: T.back, versus, tags: T.tags, picked: null, small: true }));
    return figureCard(draws, note);
  }
  const beatenCount = (board, team) => Array.from({ length: board.n }, (_, other) => other).filter((other) => beats(board, team, other)).length;

  /** 풀이: 바른 줄 하나(모두 찾기 판은 바른 줄 모두) */
  function solutionPages(round, solution) {
    const { board } = round;
    if (isCount(round)) {
      const lines = allLines(board);
      const rows = lines.map((line) => faceRow(line.map((team) => faceOf(board, team))));
      const card = figureCard([(root) => drawPicture(root, { n: board.n, beats: (a, b) => beats(board, a, b), faces: facesOf(board) }), (root) => listRows(root, rows)], fill(T.solution['note-all'], { k: lines.length }));
      return [{ say: fill(T.solution.count, { k: lines.length }), nodes: [rowOf([card])] }];
    }
    if (isInsert(round)) {
      const fresh = freshOf(board)[0];
      return [{ say: fill(T.solution.insert, { k: insertSpots(board, board.start, fresh).length }), nodes: [rowOf([boardFigure(board, solution.line, T.solution.note)])] }];
    }
    return [{ say: fill(T.solution.build, { k: solution.count }), nodes: [rowOf([boardFigure(board, solution.line, T.solution.note)])] }];
  }

  /** "왜 그럴까?"의 그림 하나 */
  function figureNode(item) {
    const n = item.teams;
    const board = { kind: 'build', n, edges: item.edges, faces: item.faces ?? Array.from({ length: n }, (_, at) => at), start: [] };
    if (item.lines) {
      const rows = allLines(board).map((line) => faceRow(line.map((team) => faceOf(board, team))));
      return figureCard([(root) => drawPicture(root, { n, beats: (a, b) => beats(board, a, b), faces: facesOf(board) }), (root) => listRows(root, rows)], item.note);
    }
    const line = item.insert ? insertionLine(board) : (item.line ?? null);
    const versus = item.versus ? versusOf(board, line, item.fresh) : null;
    return boardFigure(board, line, item.note, { versus, wins: item.wins === true, fresh: item.fresh ?? null });
  }

  /** "왜 그럴까?": 이긴 수의 차례로는 막혔다 → 한 팀씩 넣기 → 이김 바로 뒤에 짐 → 돌아가며 이긴 세 팀 → 이름 */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map(figureNode))];
      },
    }));
  }

  // ---- 직접 만들기: 두 팀마다 누가 이겼는지 정한다 ----
  const draftOk = (saved) => saved && Number.isInteger(saved.n) && saved.n >= MAKE_MIN && saved.n <= MAKE_MAX && typeof saved.edges === 'string' && saved.edges.length === pairCount(saved.n) && /^[01]*$/.test(saved.edges);

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? { n: saved.n, edges: saved.edges } : { n: MAKE_FIRST, edges: blankEdges(MAKE_FIRST) };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const board = madeOf(draft.n, draft.edges);
    $('lineup-make-teams').textContent = fill(T.make.teams, { n: draft.n });
    $('lineup-make-fewer').disabled = draft.n <= MAKE_MIN;
    $('lineup-make-more').disabled = draft.n >= MAKE_MAX;
    drawPicture($('lineup-make-board'), { n: board.n, beats: (a, b) => beats(board, a, b), faces: facesOf(board) });
    const pairs = [];
    for (let a = 0; a < draft.n; a++) {
      for (let b = a + 1; b < draft.n; b++) {
        const first = beats(board, a, b);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn lu-pair';
        button.dataset.pair = String(pairAt(draft.n, a, b));
        const [winner, loser] = first ? [a, b] : [b, a];
        button.setAttribute('aria-label', fill(T.make.pair, { f: nameOf(board, winner), face: nameOf(board, loser) }));
        for (const [value, name] of [
          [faceOf(board, a), 'lu-pair-face'],
          [first ? '→' : '←', 'lu-pair-arrow'],
          [faceOf(board, b), 'lu-pair-face'],
        ]) {
          const span = document.createElement('span');
          span.className = name;
          span.textContent = value;
          button.append(span);
        }
        pairs.push(button);
      }
    }
    $('lineup-make-pairs').replaceChildren(...pairs);
    $('lineup-make-result').textContent = made ? made.line : '';
    $('lineup-make-line').replaceChildren(...(made?.node ? [made.node] : []));
  }

  function changeDraft(next) {
    // 선생님이 세워 준 뒤에 결과를 고치면, 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    const said = made !== null;
    draft = next;
    made = null;
    log.saveDraft({ n: draft.n, edges: draft.edges }, FORMAT);
    drawMake();
    if (said) frame.talkers.make.say(T.make.changed);
  }

  /** 팀의 수를 바꾼다. 남는 팀끼리의 결과는 그대로 두고, 새 팀은 앞의 팀들에게 진 것으로 시작한다 */
  function changeTeams(n) {
    if (n < MAKE_MIN || n > MAKE_MAX || n === draft.n) return;
    const old = madeOf(draft.n, draft.edges);
    let edges = '';
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) edges += b < draft.n ? (beats(old, a, b) ? '1' : '0') : '1';
    changeDraft({ n, edges });
  }

  function flipPair(at) {
    if (!Number.isInteger(at) || at < 0 || at >= draft.edges.length) return;
    changeDraft({ n: draft.n, edges: `${draft.edges.slice(0, at)}${draft.edges[at] === '1' ? '0' : '1'}${draft.edges.slice(at + 1)}` });
  }

  /** 아이가 만든 판을 풀이 프로그램으로 풀어서, 바른 줄 하나를 그리고 몇 가지인지 알려 준다 */
  function solveDraft() {
    const board = madeOf(draft.n, draft.edges);
    const total = countLines(board);
    const line = insertionLine(board);
    const firsts = firstTeams(board);
    const lines = [total === 1 ? T.make['solved-one'] : fill(T.make['solved-many'], { k: total }), fill(T.make.firsts, { f: firsts.map((team) => nameOf(board, team)).join(T.words.join) })];
    const node = boardFigure(board, line, T.make.picture);
    const said = lines.join(' ');
    made = { line: said, node, count: total };
    drawMake();
    const stamp = new Date().toISOString();
    log.saveRecord({ kind: 'made', v: 1, id: log.newId('m'), format: FORMAT, startedAt: stamp, endedAt: stamp, board, solution: { possible: true, count: total, line, firsts } });
    log.flush();
    frame.talkers.make.say(said);
  }

  /** 다 만든 판(공책에 남기거나 풀어 볼 판). 어느 판이나 세울 수 있다 */
  function madeBoard() {
    if (!draft) return null;
    return madeOf(draft.n, draft.edges);
  }

  function playDraft() {
    const board = madeBoard();
    if (!board) return;
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('lineup-remove').addEventListener('click', removePicked);
  $('lineup-claim').addEventListener('click', claimAll);
  $('lineup-tool').addEventListener('click', toggleTool);
  $('lineup-make-fewer').addEventListener('click', () => changeTeams(draft.n - 1));
  $('lineup-make-more').addEventListener('click', () => changeTeams(draft.n + 1));
  $('lineup-make-pairs').addEventListener('click', (event) => {
    const at = event.target.closest('button')?.dataset.pair;
    if (at !== undefined) flipPair(Number(at));
  });
  $('lineup-make-solve').addEventListener('click', solveDraft);
  $('lineup-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 종류, 팀의 수, 결과, 동물, 이미 선 줄
      line: board.start.slice(), // 지금 줄(맨 앞부터 팀 번호)
      picked: null, // 고른 팀
      found: [], // 모두 찾기 판에서 찾은 줄들
      history: [], // 무르기를 위한 앞의 줄들
      toolOn: false, // "끼워 넣기 자리 보기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
      moveCount: 0, // 세우거나 옮기거나 뺀 수
      shiftCount: 0, // 줄에 선 팀을 옮긴 수
      removeCount: 0,
      undoCount: 0,
      resetCount: 0,
      fullCount: 0, // 모든 팀이 선 수
      claimCount: 0, // "다 찾은 것 같아요"를 누른 수
      wrongCount: 0, // 모든 팀이 섰는데 거꾸로가 있던 수와, 줄이 남았는데 "다 찾은 것 같아요"를 누른 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  const kindOfMode = (mode) => (mode === 'insert' ? 'insert' : mode === 'count' ? 'count' : 'build');
  const levelOk = (saved) => {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made' && saved.board.kind === 'build';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    const { mode } = rungOf(saved.level);
    return mode === saved.mode && saved.board.kind === kindOfMode(mode);
  };

  /** 줄이 판에 맞고, 끼워 넣기 판이면 움직이지 않는 팀이 처음 차례대로 서 있는가 */
  const lineValid = (board, line) => lineFits(board, line) && board.start.every((team) => line.includes(team)) && board.start.every((team, at) => at === 0 || line.indexOf(board.start[at - 1]) < line.indexOf(team));

  return {
    id: FORMAT,
    T,
    padId: 'lineup-pad',
    makeId: 'make-lineup',
    // 그림과 줄을 위아래로 크게 그린다. 규칙 글은 왼쪽 칸 맨 위에 둔다
    ruleAside: true,
    homeIds: { sample: 'home-lineup-sample', blank: 'home-lineup-blank', ask: 'home-lineup-ask', play: 'home-lineup-play', pick: 'home-lineup-pick', make: 'home-lineup-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solve(round.board),
    /** 기기에 적어 둔 하던 판이 이 형식의 판으로 쓸 수 있는 값인가 */
    valid(saved) {
      if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
      const { board } = saved;
      if (!lineValid(board, saved.line)) return false;
      if (!Array.isArray(saved.history) || !saved.history.every((line) => lineValid(board, line))) return false;
      if (!(saved.picked === null || (Number.isInteger(saved.picked) && saved.picked >= 0 && saved.picked < board.n))) return false;
      if (!Array.isArray(saved.found) || (board.kind !== 'count' && saved.found.length > 0)) return false;
      if (!saved.found.every((line) => lineOk(board, line)) || new Set(saved.found.map(lineKey)).size !== saved.found.length) return false;
      if (![saved.toolCount, saved.moveCount, saved.shiftCount, saved.removeCount, saved.undoCount, saved.resetCount, saved.fullCount, saved.claimCount, saved.wrongCount].every(count)) return false;
      return [saved.toolOn, saved.toolShown].every((value) => typeof value === 'boolean');
    },
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('lineup-board').hidden = !on;
      $('lineup-count').hidden = !on;
      $('lineup-tool').hidden = !on;
      if (on) {
        // 앞의 형식이 감춰 둔 무르기와 되돌리기를 여기서 다시 보이게 한다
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
      if (frame.round) frame.round.picked = null;
    },
    ruleLine: (round) => T.rules[round.board.kind],
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.moveCount > 0 || round.toolCount > 0 || round.claimCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { line: lineKey(round.line), picked: round.picked, back: backwardCount(round.board, round.line), found: round.found.length, toolOn: round.toolOn };
    },
    /** 이 판보다 작은 판: 팀이 적은 같은 종류의 판 */
    smaller: (round, turn) => smallerLineup({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, count: solution.count, line: solution.line },
        // 질문 힌트와 "끼워 넣기 자리 보기"를 함께 센다
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        // 판을 떠날 때의 줄과 찾은 줄
        line: round.line.slice(),
        back: backwardCount(round.board, round.line),
        found: round.found.map((line) => line.slice()),
        moveCount: round.moveCount,
        shiftCount: round.shiftCount,
        removeCount: round.removeCount,
        undoCount: round.undoCount,
        resetCount: round.resetCount,
        fullCount: round.fullCount,
        claimCount: round.claimCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo,
    reset,
    /** 글자판: 점과 카드와 자리는 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다). Escape는 고른 팀을 내려놓는다 */
    onKey(event) {
      const { round } = frame;
      if ($('lineup-pad').hidden || !round || event.key !== 'Escape' || round.picked === null) return;
      round.picked = null;
      flash = null;
      draw();
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawMini(root, board, board.start);
    },
    drawBlank(root) {
      drawMini(root, madeOf(MAKE_FIRST, blankEdges(MAKE_FIRST)), []);
    },
    /** 하던 판과 공책의 그림: 줄에 선 팀이 있으면 줄, 없으면 그림 */
    drawResume(root, saved) {
      drawMini(root, saved.board, Array.isArray(saved.line) ? saved.line : saved.board.start);
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 첫 판 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawMini(root, madeOf(MAKE_FIRST, blankEdges(MAKE_FIRST)), []);
        return;
      }
      const { board } = generateBoard(entry.level, entry.picture.seed);
      drawMini(root, board, board.start);
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };

  /** 작은 그림: 줄에 선 팀이 있으면 그 줄(체크 표시와 거꾸로), 없으면 팀과 화살표 */
  function drawMini(root, board, line) {
    if (line.length > 0) drawLine(root, { n: board.n, line, faces: facesOf(board), marks: marksOf(board, line), back: T.back, locked: board.kind === 'insert' ? board.start : [], small: true });
    else drawPicture(root, { n: board.n, beats: (a, b) => beats(board, a, b), faces: facesOf(board), small: true });
  }
}
