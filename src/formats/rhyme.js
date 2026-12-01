// 세는 노래: 판 화면에서 이 형식이 맡는 부분(원과 노래, 친구 누르기와 노래 부르기, 오른쪽 칸, 바퀴 덜어 보기, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/rhyme.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판에는 원이 둘이나 셋 있고 하나씩 차례로 나온다(src/core/rhyme-ladder.js). 원마다 깃발 친구가 있다.
// 아이가 친구 하나를 누르면 그 친구부터 노래를 한 낱말씩(0.35초마다, 움직임을 줄이는 설정이면 한 번에) 시계 방향으로 짚는다.
// "빨리 보기"를 누르면 노래를 끝까지 건너뛴다. 노래가 끝나면 선생님이 누구부터 짚었고 누가 술래가 되었는지 사실만 말한다.
// 깃발 친구가 술래가 아니어도 틀렸다고 하지 않는다(기록에만 wrongCount로 남긴다). 몇 번이든 다시 짚어 볼 수 있다.
// 깃발 친구가 술래가 되면 "다음 원으로"가 나오고, 마지막 원이면 판이 끝난다. 되돌릴 것이 없어서 무르기와 처음으로는 감춘다.
// 왼쪽 칸의 "바퀴 덜어 보기"를 켜면 노래 낱말을 한 바퀴(친구 수)씩 줄로 끊고, 바퀴 수와 남는 낱말 수를 적는다(빼기 판에서는 감춘다).
// 누구부터 짚을지는 말하지 않는다. 처음 켤 때 힌트 하나로 센다.
import T from '../content/rhyme.json';
import { FIRST_MAKE, LADDER, MAKE_FRIENDS, MAKE_LEVEL, MAKE_WORDS, TOP_LEVEL, generateBoard, madeBoard as boardOfDraft, makeOk, nextSeed, rungOf, solveOnce } from '../core/rhyme-ladder.js';
import { checkBoard, copyBoard, playOf, roundsOf, solveItem, wordAt } from '../core/rhyme.js';
import { smallerRhyme } from '../core/smaller.js';
import { fill } from '../core/text.js';
import { drawPlay, drawRing, ringCard, songCard, tableCard } from '../ui/rhyme-board.js';

const FORMAT = 'rhyme';
const MODES = ['short', 'long', 'same', 'longsong', 'leave', 'made'];
/** 노래의 한 낱말을 짚는 데 걸리는 시간(밀리초). 0.4초를 넘지 않는다 */
const STEP_MS = 350;

const count = (value) => Number.isInteger(value) && value >= 0;
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const faces = (n) => T.animals.slice(0, n).map((animal) => animal.face);
const nameOf = (friend) => T.animals[friend].name;
const subjectOf = (friend) => T.animals[friend].subject;
const wordsOf = (item) => Array.from({ length: item.k }, (_, index) => T.words[wordAt(item.song, index)]);
const TEXTS = { flag: T.labels.flag, start: T.labels.start, chosen: T.labels.chosen, out: T.labels.out, clock: T.labels.clock };

/** 바퀴 덜어 보기의 사실 한 줄 */
function roundsLine(n, k) {
  const { rounds, rest } = roundsOf(n, k);
  if (rounds === 0) return fill(T.tool.short, { f: rest });
  if (rest === 0) return fill(T.tool.exact, { n, k: rounds });
  return fill(T.tool.full, { n, k: rounds, f: rest });
}

/** 바퀴로 끊은 노래의 줄 이름들과 사실 */
function roundsView(n, k) {
  const { rounds } = roundsOf(n, k);
  return { n, names: Array.from({ length: rounds }, (_, index) => fill(T.labels.round, { k: index + 1 })), rest: T.labels.rest, fact: roundsLine(n, k) };
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createRhyme(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let sing = null; // 지금 부르는 노래 { start, steps, at }(기기에 적지 않는다. 끝나야 해 본 것으로 적는다)
  let timer = null; // 다음 낱말의 타이머
  let draft = null; // 직접 만들기에서 고른 원 { n, k, target, leave }
  let made = null; // 직접 만들기에서 선생님이 답한 것(판을 바꾸면 지운다)

  function stop() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  // ---- 판의 모습 ----
  const itemOf = (round) => round.board.items[round.at];
  const isLast = (round) => round.at === round.board.items.length - 1;
  /** 원 i에서 깃발 친구가 술래가 되었는가(그러면 마지막으로 짚은 것이 그 시작이다) */
  const solvedAt = (round, index) => {
    const tries = round.tries[index];
    const item = round.board.items[index];
    return tries.length > 0 && playOf(item, tries[tries.length - 1]).chosen === item.target;
  };

  /** 읽어 주는 친구 이름 */
  function labelFor(item, out) {
    return (friend) => {
      if (out.includes(friend)) return fill(T.labels['friend-out'], { f: nameOf(friend) });
      return fill(T.labels[friend === item.target ? 'friend-flag' : 'friend'], { f: nameOf(friend) });
    };
  }

  /** 노래 하나의 사실(선생님의 말과 판 아래의 글) */
  function factOf(item, start) {
    const { chosen } = playOf(item, start);
    const hit = chosen === item.target;
    const key = `${hit ? 'hit' : 'miss'}${item.leave ? '-leave' : ''}`;
    return { chosen, hit, say: fill(T.play[key], { f: nameOf(start), no: subjectOf(chosen) }), status: hit ? T.status[key] : fill(T.status[key], { f: nameOf(start), no: subjectOf(chosen) }) };
  }

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const playing = !round.done;
    const item = itemOf(round);
    const tries = round.tries[round.at];
    const last = tries.length > 0 ? tries[tries.length - 1] : null;
    const solved = solvedAt(round, round.at);
    const ring = { n: item.n, faces: faces(item.n), target: item.target, texts: TEXTS };
    let lit = -1;
    if (sing) {
      const step = sing.steps[sing.at - 1];
      ring.start = sing.start;
      ring.out = sing.steps.slice(0, Math.max(0, sing.at - 1)).filter((entry) => entry.out).map((entry) => entry.friend);
      if (step) {
        ring.pointer = step.friend;
        ring.word = wordsOf(item)[step.word - 1];
        lit = step.word - 1;
      }
    } else if (last !== null) {
      const play = playOf(item, last);
      ring.start = last;
      ring.chosen = play.chosen;
      ring.out = play.order;
      lit = item.k - 1;
    }
    ring.out = ring.out ?? [];
    ring.label = labelFor(item, ring.out);
    if (playing && !sing && !solved) ring.onFriend = tapFriend;
    const rounds = round.roundsOn && !item.leave ? roundsView(item.n, item.k) : null;
    drawPlay($('rhyme-board'), { ring, song: { words: wordsOf(item), lit, label: fill(T.labels.song, { k: item.k }), rounds } });
    $('rhyme-status').textContent = flash ?? statusOf(round, item, last);
    $('rhyme-at').textContent = String(round.at + 1);
    $('rhyme-total').textContent = String(round.board.items.length);
    // 오른쪽 칸: 빨리 보기(노래를 부르는 동안), 다음 원으로(깃발 친구가 술래가 되었을 때), 해 본 자리
    $('rhyme-skip').hidden = !(playing && sing);
    $('rhyme-next').hidden = !(playing && !sing && solved && !isLast(round));
    drawTries(item, tries);
    // 도구: 바퀴 덜어 보기. 빼기 판에서는 감추고, 끝난 판에서는 누를 수 없다
    $('rhyme-rounds').hidden = item.leave;
    $('rhyme-rounds').textContent = T.tool[round.roundsOn ? 'on' : 'off'];
    $('rhyme-rounds').setAttribute('aria-pressed', String(round.roundsOn));
    $('rhyme-rounds').disabled = !playing;
    frame.showWhy();
  }

  /** 판 아래의 한 줄: 할 일, 노래를 부르는 중, 방금 노래의 사실(깃발 친구가 술래가 되었으면 그 사실) */
  function statusOf(round, item, last) {
    if (round.done && round.outcome === 'solved' && round.board.items.length > 1) return T.status.done;
    if (sing) return T.status.singing;
    if (last === null) return T.status.pick;
    return factOf(item, last).status;
  }

  /** 해 본 자리: 시작마다 얼굴과 술래(마지막까지 남은 친구)의 얼굴 */
  function drawTries(item, tries) {
    const rows = tries.map((start) => {
      const { chosen } = playOf(item, start);
      const hit = chosen === item.target;
      const key = `try${hit ? '-hit' : ''}${item.leave ? '-leave' : ''}`;
      const row = document.createElement('li');
      row.className = hit ? 'ry-try hit' : 'ry-try';
      row.textContent = fill(T.labels[key], { f: T.animals[start].face, no: T.animals[chosen].face });
      return row;
    });
    $('rhyme-tries').replaceChildren(...rows);
    $('rhyme-tries-box').hidden = rows.length === 0;
  }

  // ---- 노래 부르기 ----
  /** 아이가 친구를 눌렀다: 그 친구부터 노래를 한 낱말씩 짚는다 */
  function tapFriend(friend) {
    const { round } = frame;
    if (!round || round.done || sing || solvedAt(round, round.at)) return;
    const item = itemOf(round);
    if (!Number.isInteger(friend) || friend < 0 || friend >= item.n) return;
    round.tapCount += 1;
    flash = null;
    frame.note('start', { item: round.at, friend });
    sing = { start: friend, steps: playOf(item, friend).steps, at: 0 };
    if (still()) {
      done();
      return;
    }
    const tick = () => {
      timer = null;
      if (frame.round !== round || round.done || !sing) return;
      if (sing.at >= sing.steps.length) {
        done();
        return;
      }
      sing.at += 1;
      timer = setTimeout(tick, STEP_MS);
      draw();
    };
    tick();
  }

  /** "빨리 보기": 노래를 끝까지 건너뛴다 */
  function skip() {
    const { round } = frame;
    if (!round || round.done || !sing) return;
    round.skipCount += 1;
    frame.note('skip', { at: sing.at });
    done();
  }

  /** 노래가 끝났다: 해 본 자리에 적고 사실을 말한다. 깃발 친구가 술래가 되었고 마지막 원이면 판이 끝난다 */
  function done() {
    const { round } = frame;
    stop();
    if (!sing) return;
    const { start } = sing;
    sing = null;
    const item = itemOf(round);
    const tries = round.tries[round.at];
    const again = tries.includes(start);
    const fact = factOf(item, start);
    round.tries = round.tries.map((list, index) => (index === round.at ? [...list, start] : list));
    if (again) round.repeatCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `start:${round.at}:${start}`, correct: fact.hit, guess: fact.hit ? null : String(fact.chosen) });
    frame.note('count', { item: round.at, start, chosen: fact.chosen, hit: fact.hit });
    // 깃발 친구가 아니어도 틀렸다고 하지 않는다. 누가 술래가 되었는지 사실만 말한다(기록에만 적는다)
    if (!fact.hit) round.wrongCount += 1;
    if (fact.hit && isLast(round)) {
      frame.finish('solved');
      return;
    }
    draw();
    frame.persist();
    frame.say([again ? fill(T.play.again, { f: nameOf(start) }) : null, fact.say].filter(Boolean).join(' '));
  }

  /** "다음 원으로" */
  function next() {
    const { round } = frame;
    if (!round || round.done || sing || !solvedAt(round, round.at) || isLast(round)) return;
    const before = itemOf(round);
    round.at += 1;
    flash = null;
    frame.note('next', { item: round.at });
    draw();
    frame.persist();
    const item = itemOf(round);
    if (item.leave) frame.say(fill(T.play['next-leave'], { n: item.n, k: item.k }));
    else if (item.k === before.k && item.song === before.song) frame.say(fill(T.play['next-same'], { n: item.n }));
    else frame.say(fill(T.play.next, { n: item.n, k: item.k }));
  }

  // ---- 바퀴 덜어 보기 ----
  function toggleRounds() {
    const { round } = frame;
    if (!round || round.done || itemOf(round).leave) return;
    round.roundsOn = !round.roundsOn;
    if (round.roundsOn) {
      round.roundsShown = true;
      round.roundsCount += 1;
    }
    flash = null;
    frame.note('rounds-tool', { on: round.roundsOn });
    draw();
    frame.keep();
  }

  // ---- 끝났을 때 하는 말: 마지막 원의 사실과 한 일 ----
  function rightLine(round) {
    const parts = [];
    const at = round.board.items.length - 1;
    const tries = round.tries[at];
    if (tries.length > 0) parts.push(factOf(round.board.items[at], tries[tries.length - 1]).say);
    if (round.board.items.length > 1) parts.push(fill(T.right.done, { k: round.board.items.length }));
    // 이 형식의 판을 처음 끝까지 했으면 "왜 그럴까?"가 열렸다고 알려 준다
    const finished = new Set(frame.records().filter((record) => record.kind === 'round' && record.format === FORMAT && record.outcome === 'solved').map((record) => record.id));
    if (!round.side && finished.size === 1 && finished.has(round.id)) parts.push(T.right['why-open']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row ry-row';
    row.append(...cards);
    return row;
  }

  /** 원 하나를 시작에서 끝까지 해 본 모습(시작, 술래, 빠진 친구) */
  function ringView(item, start) {
    const play = playOf(item, start);
    return { n: item.n, faces: faces(item.n), target: item.target, start, chosen: play.chosen, out: play.order, texts: TEXTS };
  }

  /** 풀이: 원마다 처음 짚을 친구와 술래가 되는 깃발 친구 */
  function solutionPages(round) {
    const cards = round.board.items.map((item) => {
      const { start } = solveItem(item);
      return ringCard(ringView(item, start), fill(T.solution.note, { f: nameOf(start) }), { big: round.board.items.length === 1 });
    });
    return [{ say: T.solution.say, nodes: [rowOf(cards)] }];
  }

  /** "왜 그럴까?"의 그림 하나 */
  function figureOf(figure, big) {
    if (figure.ring) {
      const { n, k, start, leave } = figure.ring;
      const item = { n, k, target: playOf({ n, k, leave }, start).chosen, leave, song: 0 };
      // 이야기 속의 원이라 깃발이 없다. 작은 그림에는 "시작"과 "술래"만 적는다(빠진 친구는 흐린 얼굴과 점선 테두리로 보인다)
      const view = { ...ringView(item, start), target: null, texts: big ? TEXTS : { start: TEXTS.start, chosen: TEXTS.chosen } };
      return ringCard(view, figure.note, { big });
    }
    if (figure.rounds) {
      const { n, k } = figure.rounds;
      return songCard({ words: wordsOf({ k, song: 0 }), lit: -1, label: fill(T.labels.song, { k }), rounds: roundsView(n, k) }, figure.note);
    }
    // 표: 친구 n명에서 맨 위 친구부터 짚을 때, 낱말 수마다의 술래. 처음 친구가 다시 술래가 되는 줄은 굵게
    const { n, upto } = figure.table;
    const rows = Array.from({ length: upto }, (_, index) => {
      const k = index + 1;
      const { chosen } = playOf({ n, k, leave: false }, 0);
      return { cells: [fill(T.whyTable.count, { k }), fill(T.whyTable.who, { f: T.animals[chosen].face, no: nameOf(chosen) })], mark: chosen === 0 };
    });
    return tableCard({ head: T.whyTable.head, rows }, figure.note);
  }

  /**
   * "왜 그럴까?": 23개나 되는 노래가 겨우 두 자리 옆에서 끝난다 → 다섯 낱말씩 끊으면 바퀴마다 같은 친구에게 돌아온다 → 낱말 수 1~10의 술래 표
   * → 빼기 판에서도 시작을 옮기면 남는 친구가 똑같이 옮겨 간다 → 이름(나머지)과 나눗셈 적기. 판을 한 번 끝까지 한 뒤에 열린다.
   */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return [rowOf(slide.figures.map((figure) => figureOf(figure, slide.figures.length === 1)))];
      },
    }));
  }

  // ---- 직접 만들기: 친구 수, 노래 낱말 수, 깃발 친구, 빼기 놀이인지를 고르면 선생님이 누구부터 짚을지 말한다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && typeof saved === 'object' && makeOk(saved)) return { n: saved.n, k: saved.k, target: saved.target, leave: saved.leave };
    return { ...FIRST_MAKE };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const { n, k, target, leave } = draft;
    $('rhyme-make-n').textContent = fill(T.make.friends, { n });
    $('rhyme-make-k').textContent = fill(T.make.words, { k });
    for (const button of $('make-rhyme').querySelectorAll('button[data-what]')) {
      const step = Number(button.dataset.step);
      const [low, high] = button.dataset.what === 'n' ? MAKE_FRIENDS : MAKE_WORDS;
      const value = button.dataset.what === 'n' ? n : k;
      button.disabled = step < 0 ? value <= low : value >= high;
    }
    for (const button of $('make-rhyme').querySelectorAll('button[data-leave]')) button.setAttribute('aria-pressed', String((button.dataset.leave === 'yes') === leave));
    const item = { n, k, target, leave, song: 0 };
    const ring = made ? ringView(item, made.start) : { n, faces: faces(n), target, texts: TEXTS };
    ring.label = labelFor(item, ring.out ?? []);
    ring.onFriend = pickTarget;
    drawPlay($('rhyme-make-board'), { ring, song: { words: wordsOf(item), lit: made ? k - 1 : -1, label: fill(T.labels.song, { k }), rounds: null } });
    $('rhyme-make-result').textContent = made ? made.line : '';
  }

  function changeDraft(next) {
    if (!makeOk(next)) return;
    const had = made !== null;
    draft = next;
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    // 앞의 대답은 바뀐 판에 맞지 않는다
    if (had) frame.talkers.make.say(T.make.changed);
  }

  /** 친구 수나 낱말 수를 바꾼다(끝을 넘으면 끝에 멈춘다). 친구가 줄어 깃발 친구가 없으면 마지막 친구로 한다 */
  function stepDraft(what, step) {
    const [low, high] = what === 'n' ? MAKE_FRIENDS : MAKE_WORDS;
    const value = Math.max(low, Math.min(high, draft[what] + step));
    if (value === draft[what]) return;
    const next = { ...draft, [what]: value };
    next.target = Math.min(next.target, next.n - 1);
    changeDraft(next);
  }

  function pickTarget(friend) {
    if (!draft || friend === draft.target) return;
    changeDraft({ ...draft, target: friend });
  }

  function setLeave(leave) {
    if (!draft || draft.leave === leave) return;
    changeDraft({ ...draft, leave });
  }

  /** 선생님이 답한다: 누구부터 짚으면 깃발 친구가 술래가 되는지(빼기 놀이면 마지막까지 남는지)와, 세는 놀이면 바퀴 수와 남는 낱말 수 */
  function solveDraft() {
    const board = boardOfDraft(draft);
    const item = board.items[0];
    const answer = solveItem(item);
    const lines = [fill(T.make[item.leave ? 'leave' : 'count'], { f: nameOf(answer.start), no: subjectOf(item.target) })];
    if (!item.leave) lines.push(roundsLine(item.n, item.k));
    made = { start: answer.start, line: lines.join(' ') };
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
      solution: { possible: true, items: [answer] },
    });
    log.flush();
    frame.talkers.make.say(made.line);
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판): 고른 원 하나 */
  function madeBoard() {
    if (!draft || !makeOk(draft)) return null;
    const board = boardOfDraft(draft);
    return checkBoard(board) === null ? board : null;
  }

  function playDraft() {
    const board = madeBoard();
    if (board) frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('rhyme-skip').addEventListener('click', skip);
  $('rhyme-next').addEventListener('click', next);
  $('rhyme-rounds').addEventListener('click', toggleRounds);
  $('make-rhyme').addEventListener('click', (event) => {
    const button = event.target.closest?.('button');
    if (button?.dataset.what) stepDraft(button.dataset.what, Number(button.dataset.step));
    else if (button?.dataset.leave) setLeave(button.dataset.leave === 'yes');
  });
  $('rhyme-make-solve').addEventListener('click', solveDraft);
  $('rhyme-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 원들(src/core/rhyme.js)
      at: 0, // 지금 원의 차례
      tries: board.items.map(() => []), // 원마다 처음 짚어 본 친구들(차례대로). 깃발 친구가 술래가 된 시작이 마지막이다
      roundsOn: false, // 지금 "바퀴 덜어 보기"를 켜 두었는가
      roundsShown: false, // 한 번이라도 켰는가
      roundsCount: 0, // 켠 수
      tapCount: 0, // 친구를 눌러 노래를 시작한 수
      skipCount: 0, // "빨리 보기"를 누른 수
      repeatCount: 0, // 해 본 친구부터 다시 짚은 수
      wrongCount: 0, // 깃발 친구가 아닌 친구가 술래가 된 시작의 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  function levelOk(saved) {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  }

  /** 적어 둔 해 본 자리가 판과 맞는가: 앞의 원들은 마지막 시작에서만 깃발 친구가 술래였고, 뒤의 원들은 아직 짚지 않았다 */
  function triesOk(saved) {
    const { items } = saved.board;
    if (!Array.isArray(saved.tries) || saved.tries.length !== items.length) return false;
    return saved.tries.every((list, index) => {
      if (!Array.isArray(list) || !list.every((start) => Number.isInteger(start) && start >= 0 && start < items[index].n)) return false;
      if (index > saved.at) return list.length === 0;
      const hits = list.map((start) => playOf(items[index], start).chosen === items[index].target);
      const early = hits.slice(0, -1).some(Boolean);
      if (early) return false;
      if (index < saved.at) return hits.at(-1) === true;
      // 지금 원: 마지막 원에서 깃발 친구가 술래가 되었으면 끝난 판이다(하던 판으로 적어 두지 않는다)
      return !(index === items.length - 1 && hits.at(-1) === true);
    });
  }

  function validSaved(saved) {
    if (!MODES.includes(saved.mode) || checkBoard(saved.board) !== null || !levelOk(saved)) return false;
    if (!Number.isInteger(saved.at) || saved.at < 0 || saved.at >= saved.board.items.length || !triesOk(saved)) return false;
    if (![saved.roundsOn, saved.roundsShown].every((value) => typeof value === 'boolean')) return false;
    return [saved.roundsCount, saved.tapCount, saved.skipCount, saved.repeatCount, saved.wrongCount].every(count);
  }

  /** 작은 그림: 원 하나와 깃발 친구 */
  function drawItem(root, item) {
    drawRing(root, { n: item.n, faces: faces(item.n), target: item.target, texts: { flag: T.labels.flag }, small: true });
  }

  const drawBlank = (root) => drawItem(root, { n: FIRST_MAKE.n, target: FIRST_MAKE.target });

  return {
    id: FORMAT,
    T,
    padId: 'rhyme-pad',
    makeId: 'make-rhyme',
    // 원과 노래 줄이 위아래로 길다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-rhyme-sample', blank: 'home-rhyme-blank', ask: 'home-rhyme-ask', play: 'home-rhyme-play', pick: 'home-rhyme-pick', make: 'home-rhyme-make' },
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
      $('rhyme-board').hidden = !on;
      $('rhyme-count').hidden = !on;
      $('rhyme-rounds').hidden = !on;
      if (on) {
        // 해 본 노래는 되돌리지 않는다. 무르기와 처음으로를 감춘다
        $('undo').hidden = true;
        $('reset').hidden = true;
      }
    },
    enter() {
      stop();
      sing = null;
      flash = null;
    },
    draw,
    ended() {
      stop();
      sing = null;
      flash = null;
    },
    ruleLine: (round) => (round.mode === 'made' ? T.rules[round.board.items[0].leave ? 'made-leave' : 'made-count'] : T.rules[round.mode]),
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.tapCount > 0 || round.roundsCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { at: round.at, tries: round.tries.map((list) => list.slice()), roundsOn: round.roundsOn };
    },
    /** 이 판보다 작은 판: 친구가 적거나 노래가 짧은 원(노래가 원보다 길면 바퀴를 덜어 낸 노래) */
    smaller: (round, turn) => smallerRhyme({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: true, items: solution.items.map((item) => ({ ...item })) },
        // 질문 힌트와 "바퀴 덜어 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.roundsShown ? 1 : 0),
        roundsShown: round.roundsShown,
        roundsCount: round.roundsCount,
        // 판을 떠날 때의 모습: 지금 원의 차례, 원마다 처음 짚어 본 친구들
        at: round.at,
        tries: round.tries,
        tapCount: round.tapCount,
        skipCount: round.skipCount,
        repeatCount: round.repeatCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo() {},
    reset() {},
    /** 글자판: 친구는 저마다 Enter와 빈칸 글쇠로 누른다(판이 맡는다). 노래를 부르는 동안 Escape는 "빨리 보기"다 */
    onKey(event) {
      if ($('rhyme-pad').hidden || !sing) return;
      if (event.key === 'Escape') skip();
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawItem(root, board.items[0]);
    },
    drawBlank,
    /** 하던 판과 공책의 그림: 지금 원 */
    drawResume(root, saved) {
      const items = saved.board?.items;
      if (!Array.isArray(items) || items.length === 0) {
        drawBlank(root);
        return;
      }
      const at = Number.isInteger(saved.at) && saved.at >= 0 && saved.at < items.length ? saved.at : 0;
      drawItem(root, items[at]);
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판의 첫 원 */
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
