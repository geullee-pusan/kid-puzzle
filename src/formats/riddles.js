// 수수께끼 묶음: 판 화면에서 이 형식이 맡는 부분(수수께끼를 차례로 내기, 고르기, 고르면 그 일을 그림으로 해 보이기, 끝났을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/riddles.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 판의 종류(mode)는 판이 정한다(board.kind): situ(수가 없는 이야기), total(될 수 있는 수), flip(번갈아 바뀌는 것), sum(아주 큰 합), mix(알 수 없을 때도), made(직접 만든 판).
// 한 판은 수수께끼 서너 개를 차례로 푼다. 아이는 오른쪽 칸의 단추로 답을 고른다. 고르면 판에 선생님이 해 본 그림과 사실이 나온다.
// 고른 것이 답과 다르면 맞다 틀리다 하지 않고 사실과 "다른 것도 골라 볼 수 있어요"만 말하고, 다시 고를 수 있다.
// 답과 같으면 그 사실이 늘 그렇다는 말을 하고 "다음 수수께끼" 단추가 나온다(스스로 넘어가지 않는다). 마지막 수수께끼의 답을 고르면 판이 끝난다.
// 무르기와 처음으로는 쓰지 않는다(고르기는 몇 번이든 다시 할 수 있다). 도구 단추는 없다.
import T from '../content/riddles.json';
import { LADDER, MAKE_FIRST, MAKE_KINDS, MAKE_LEVEL, MAKE_RANGES, TOP_LEVEL, generateBoard, madeAnswer, madeBoard, nextSeed, rungOf } from '../core/riddles-ladder.js';
import { BOARD_KINDS, FAMILY, checkBoard, choicesOf, copyBoard, playOf, questionOf, rightKeyOf, sceneOf, solve as solveBoard } from '../core/riddles.js';
import { smallerRiddles } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { whyUnlocked } from '../core/level.js';
import { card, detached, drawBoard, drawMini, figureNode } from '../ui/riddles-board.js';

const FORMAT = 'riddles';

const count = (value) => Number.isInteger(value) && value >= 0;
/** 큰 수는 세 자리마다 쉼표를 찍는다(1,275) */
const big = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** 값들을 글에 넣을 모양으로(수는 쉼표를 찍는다) */
const shown = (values) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, typeof value === 'number' ? big(value) : value]));

/** 물음 글 */
export function questionText(riddle) {
  const { key, values, word } = questionOf(riddle);
  return fill(T.riddles[key], word ? { ...values, face: T.words[word] } : values);
}

/** 고를 것의 글: 수(될 수 있는 수 고르기)는 그 종류의 단위로, 아니면 대본의 choices */
export function choiceText(riddle, choice) {
  return typeof choice === 'number' ? fill(T.numbers[riddle.kind], { n: choice }) : T.choices[choice];
}

/** 해 본 사실 한 줄 */
const factText = (fact) => fill(T.facts[fact.key], shown(fact.values));

/** 답과 같은 것을 골랐을 때 덧붙이는 말 */
function rightText(riddle) {
  return fill(T.right[rightKeyOf(riddle)], questionOf(riddle).values);
}

/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createRiddles(frame) {
  const { $, log } = frame;
  let draft = null; // 직접 만들기에서 만들던 값 { kind, n }
  let asked = null; // 직접 만들기에서 선생님이 해 본 말(값을 고치면 지운다)

  function ruleLine(round) {
    const many = round.board.riddles.length;
    return many > 1 ? fill(T.rules.many, { n: many }) : T.rules.one;
  }

  /** 해 본 그림의 값(그림과 그 아래 한 줄, 사실들). pick은 고른 것 */
  function playedView(riddle, pick, { picked = true } = {}) {
    const play = playOf(riddle, pick);
    return {
      picked: picked && pick !== null ? fill(T.labels.picked, { face: choiceText(riddle, pick) }) : '',
      figures: play.figures.map((figure) => ({ figure, label: T.labels.played, note: figure.note ? factText(figure.note) : '' })),
      // 판에 적는 사실(그림 아래 한 줄로 적은 것은 빼고)과 선생님이 말하는 사실(모두)
      facts: play.facts.filter((fact) => !play.figures.some((figure) => figure.note === fact)).map(factText),
      spoken: play.facts.map(factText),
    };
  }

  /** 판의 그림 값 */
  function boardView(board, at, picks, solved, { small = false } = {}) {
    const riddle = board.riddles[at];
    const last = picks.at(-1);
    return {
      label: T.labels.board,
      small,
      dots: board.riddles.map((_, index) => {
        const state = solved[index] ? 'done' : index === at ? 'now' : 'todo';
        return { state: index === at ? `${state} here` : state, label: fill(T.labels[`dot-${solved[index] ? 'done' : index === at ? 'now' : 'todo'}`], { no: ordinal(index + 1) }) };
      }),
      title: board.riddles.length > 1 ? fill(T.labels.nth, { no: ordinal(at + 1) }) : '',
      question: questionText(riddle),
      scene: sceneOf(riddle) ? { figure: sceneOf(riddle), label: T.labels.scene } : null,
      played: last === undefined ? null : playedView(riddle, last),
    };
  }

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const riddle = board.riddles[round.at];
    const solvedNow = round.solved[round.at];
    const playing = !round.done;
    drawBoard($('riddles-board'), boardView(board, round.at, round.picks[round.at], round.solved));

    // 판 아래: 할 일 한 줄
    const status = round.done ? 'done' : solvedNow ? 'next' : round.picks[round.at].length > 0 ? 'again' : 'pick';
    $('riddles-status').textContent = T.status[status];

    // 오른쪽 칸: 고를 것(단추는 고를 것이 바뀌면 새로 만든다)
    const answer = frame.solution.answers[round.at];
    const buttons = choicesOf(riddle).map((choice, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn huge rq-choice';
      button.dataset.choice = String(index);
      button.textContent = choiceText(riddle, choice);
      const tried = round.picks[round.at].includes(choice);
      if (tried && !(solvedNow && choice === answer)) button.classList.add('tried');
      button.setAttribute('aria-pressed', String(solvedNow && choice === answer));
      button.disabled = !playing || solvedNow;
      button.addEventListener('click', () => choose(choice));
      return button;
    });
    $('riddles-choices').replaceChildren(...buttons);
    $('riddles-next').hidden = !(playing && solvedNow && round.at < board.riddles.length - 1);
    frame.showWhy();
  }

  /** 해 본 그림이 판 칸 밖에 있으면 보이게 판을 굴린다 */
  function showPlayed() {
    $('riddles-board').querySelector('.rq-played')?.scrollIntoView?.({ block: 'nearest' });
  }

  // ---- 고르기 ----
  function choose(choice) {
    const { round, solution } = frame;
    if (!round || round.done) return;
    const { at } = round;
    if (round.solved[at]) return;
    const riddle = round.board.riddles[at];
    if (!choicesOf(riddle).includes(choice)) return;
    const right = choice === solution.answers[at];
    round.picks[at].push(choice);
    round.moveCount += 1;
    round.answers.push({ t: frame.stamp(), answer: `${at}:${choice}`, correct: right, guess: null });
    frame.note('pick', { at, choice, right });
    if (!right) {
      round.wrongCount += 1;
      draw();
      frame.persist();
      showPlayed();
      frame.say([...playedView(riddle, choice).spoken, T.play.again].join(' '));
      return;
    }
    round.solved[at] = true;
    if (round.solved.every(Boolean)) {
      frame.finish('solved');
      showPlayed();
      return;
    }
    draw();
    frame.persist();
    showPlayed();
    frame.say([...playedView(riddle, choice).spoken, rightText(riddle)].join(' '));
    $('riddles-next').focus();
  }

  /** "다음 수수께끼" */
  function next() {
    const { round } = frame;
    if (!round || round.done || !round.solved[round.at] || round.at >= round.board.riddles.length - 1) return;
    round.at += 1;
    frame.note('next', { at: round.at });
    draw();
    frame.persist();
    frame.say(`${T.play.next} ${questionText(round.board.riddles[round.at])}`);
  }

  // ---- 끝났을 때 하는 말 ----
  function whyJustOpened(round) {
    const records = frame.records();
    return whyUnlocked(records, FORMAT) && !whyUnlocked(records.filter((record) => record.id !== round.id), FORMAT);
  }

  function rightLine(round) {
    const riddle = round.board.riddles[round.at];
    const choice = round.picks[round.at].at(-1);
    const parts = [...playedView(riddle, choice).spoken, rightText(riddle)];
    if (round.board.riddles.length > 1) parts.push(fill(T.right.done, { n: round.board.riddles.length }));
    if (!round.side && whyJustOpened(round)) parts.push(T.right['why-invite']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function solutionPages(round, solution) {
    const { riddles } = round.board;
    return riddles.map((riddle, at) => {
      const answer = solution.answers[at];
      const view = playedView(riddle, answer, { picked: false });
      const line = fill(T.solution.answer, { no: ordinal(at + 1), face: choiceText(riddle, answer) });
      const nodes = view.figures.map((item) => figureNode(item.figure, { label: item.label, note: item.note }));
      return { say: [T.solution.say, line, ...view.spoken].join(' '), nodes: [card([detached(drawQuestion, riddle)]), card(nodes, line)] };
    });
  }

  /** 풀이 종이의 물음 한 줄 */
  function drawQuestion(root, riddle) {
    root.className = 'rq-sheet-question';
    root.textContent = questionText(riddle);
  }

  /** "왜 그럴까?"의 그림: 대본의 값으로 수수께끼를 만들어 해 본 그림을 쓴다(src/core/riddles.js의 playOf) */
  function figureOf(item) {
    if (item.kind === 'clap') return playOf({ kind: 'clap', n: null, show: item.n }).figures;
    if (item.kind === 'switch') return playOf({ kind: 'switch', n: item.n }).figures;
    if (item.kind === 'sum') return playOf({ kind: 'sum1', n: item.n }).figures;
    return playOf({ kind: 'pocket', sum: item.sum, given: null, max: item.max }).figures;
  }

  /** "왜 그럴까?": 손뼉의 선 → 스위치 두 번 → 홀수만 세기 → 알 수 없는 두 경우 → 이름(끝 장) */
  function whyPages() {
    return T.why.map((slide) => ({
      say: slide.say,
      // 그림은 종이를 펼칠 때 그린다
      get nodes() {
        return slide.figures.map((item) => card(figureOf(item).map((figure) => figureNode(figure, { label: item.note, note: figure.note ? factText(figure.note) : '' })), item.note));
      },
    }));
  }

  // ---- 직접 만들기: 수수께끼의 틀과 수를 고른다. 선생님이 끝까지 해 보고 답을 말하거나, 아이가 풀어 본다 ----
  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    if (saved && madeBoard(saved)) return { kind: saved.kind, n: saved.n };
    return { ...MAKE_FIRST };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    asked = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const [low, high] = MAKE_RANGES[draft.kind];
    const at = MAKE_KINDS.indexOf(draft.kind);
    $('riddles-make-kind').textContent = T.make.kinds[draft.kind];
    $('riddles-make-n').textContent = fill(T.make.units[draft.kind], { n: draft.n });
    $('riddles-make-kind-less').disabled = at <= 0;
    $('riddles-make-kind-more').disabled = at >= MAKE_KINDS.length - 1;
    $('riddles-make-n-less').disabled = draft.n <= low;
    $('riddles-make-n-more').disabled = draft.n >= high;
    $('riddles-make-n-less10').disabled = draft.n <= low;
    $('riddles-make-n-more10').disabled = draft.n >= high;
    const board = madeNow();
    const riddle = board.riddles[0];
    // 선생님이 해 본 뒤에는 해 본 그림과 사실을 함께 그린다
    drawBoard($('riddles-make-board'), { ...boardView(board, 0, asked ? [asked.answer] : [], [false], { small: true }), played: asked ? playedView(riddle, asked.answer, { picked: false }) : null });
    $('riddles-make-result').textContent = asked ? asked.line : '';
  }

  function changeDraft(next) {
    const [low, high] = MAKE_RANGES[next.kind];
    const fixed = { kind: next.kind, n: Math.min(high, Math.max(low, next.n)) };
    if (!madeBoard(fixed) || (fixed.kind === draft.kind && fixed.n === draft.n)) return;
    const had = asked !== null;
    draft = fixed;
    asked = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    if (had) frame.talkers.make.say(T.make.changed);
  }

  /** 틀을 바꾸면 수는 그 틀의 처음 값 근처로(범위 안으로 맞춘다) */
  function changeKind(step) {
    const at = MAKE_KINDS.indexOf(draft.kind) + step;
    if (at < 0 || at >= MAKE_KINDS.length) return;
    changeDraft({ kind: MAKE_KINDS[at], n: draft.n });
  }

  /** 다 만든 판(해 보기와 공책에 남기기에 쓴다) */
  function madeNow() {
    return draft ? madeBoard(draft) : null;
  }

  /** 선생님이 끝까지 해 본다. 무엇을 말할지는 src/core/riddles-ladder.js의 madeAnswer가 정한다(테스트가 같은 함수를 부른다) */
  function solveDraft() {
    const board = madeNow();
    if (!board) return;
    const riddle = board.riddles[0];
    const result = madeAnswer(riddle);
    const line = result.parts.map((part) => (part.key === 'answer' ? fill(T.make.answer, { face: choiceText(riddle, part.choice) }) : factText(part))).join(' ');
    asked = { line, answer: result.answer };
    drawMake();
    const now = new Date().toISOString();
    log.saveRecord({ kind: 'made', v: 1, id: log.newId('m'), format: FORMAT, startedAt: now, endedAt: now, board, solution: { possible: true, answers: [result.answer] } });
    log.flush();
    frame.talkers.make.say(line);
  }

  function playDraft() {
    const board = madeNow();
    if (!board) return;
    frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('riddles-next').addEventListener('click', next);
  $('riddles-make-kind-less').addEventListener('click', () => changeKind(-1));
  $('riddles-make-kind-more').addEventListener('click', () => changeKind(1));
  $('riddles-make-n-less').addEventListener('click', () => changeDraft({ ...draft, n: draft.n - 1 }));
  $('riddles-make-n-more').addEventListener('click', () => changeDraft({ ...draft, n: draft.n + 1 }));
  $('riddles-make-n-less10').addEventListener('click', () => changeDraft({ ...draft, n: draft.n - 10 }));
  $('riddles-make-n-more10').addEventListener('click', () => changeDraft({ ...draft, n: draft.n + 10 }));
  $('riddles-make-solve').addEventListener('click', solveDraft);
  $('riddles-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ board }) {
    const start = copyBoard(board);
    return {
      mode: start.kind,
      board: start, // 판: 수수께끼들
      at: 0, // 지금 푸는 수수께끼(0부터)
      picks: start.riddles.map(() => []), // 수수께끼마다 고른 것의 차례
      solved: start.riddles.map(() => false), // 수수께끼마다 답과 같은 것을 골랐는가
      wrongCount: 0, // 답과 다른 것을 고른 수
      moveCount: 0, // 고른 수
    };
  }

  /** 기기에 적어 둔 하던 판이 쓸 수 있는 값인가 */
  function valid(saved) {
    const { board } = saved;
    if (checkBoard(board) !== null || !BOARD_KINDS.includes(board.kind) || saved.mode !== board.kind) return false;
    const many = board.riddles.length;
    if (!Number.isInteger(saved.at) || saved.at < 0 || saved.at >= many) return false;
    if (!Array.isArray(saved.picks) || saved.picks.length !== many || !Array.isArray(saved.solved) || saved.solved.length !== many) return false;
    const fair = board.riddles.every((riddle, index) => Array.isArray(saved.picks[index]) && saved.picks[index].every((choice) => choicesOf(riddle).includes(choice)));
    if (!fair || !saved.solved.every((value) => typeof value === 'boolean')) return false;
    // 앞의 수수께끼는 다 풀었고, 뒤의 것은 아직 고르지 않았다. 하던 판은 다 풀지 않았다
    if (!saved.solved.slice(0, saved.at).every(Boolean) || saved.picks.slice(saved.at + 1).some((list) => list.length > 0) || saved.solved.every(Boolean)) return false;
    return [saved.wrongCount, saved.moveCount].every(count);
  }

  /** 작은 그림의 값 */
  function miniOf(board, solved = null) {
    return { families: board.riddles.map((riddle) => FAMILY[riddle.kind]), done: solved ?? board.riddles.map(() => false) };
  }

  return {
    id: FORMAT,
    T,
    padId: 'riddles-pad',
    makeId: 'make-riddles',
    // 판이 위아래로 길다(물음, 이야기 그림, 해 본 그림, 사실들). 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-riddles-sample', blank: 'home-riddles-blank', ask: 'home-riddles-ask', play: 'home-riddles-play', pick: 'home-riddles-pick', make: 'home-riddles-make' },
    ladder: { LADDER, TOP_LEVEL, MAKE_LEVEL, rungOf, generateBoard, nextSeed },

    begin,
    solve: (round) => solveBoard(round.board),
    valid,
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글)을 보이거나 감춘다. 무르기와 처음으로는 쓰지 않는다 */
    showParts(on) {
      $('riddles-board').hidden = !on;
      $('riddles-count').hidden = !on;
      if (on) {
        $('undo').hidden = true;
        $('reset').hidden = true;
      }
    },
    enter() {},
    draw,
    ended() {},
    ruleLine,
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.moveCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view: (round) => ({ mode: round.mode, at: round.at, picks: round.picks[round.at].slice() }),
    /** 이 판보다 작은 판: 지금 푸는 수수께끼를 수를 줄인 것 */
    smaller: (round, turn) => smallerRiddles({ mode: round.mode, board: round.board, at: round.at }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution,
        moveCount: round.moveCount,
        wrongCount: round.wrongCount,
        hintsOpened: round.hintsOpened,
        // 수수께끼마다: 종류, 답, 처음 고른 것, 고른 횟수, 풀었는가
        riddles: round.board.riddles.map((riddle, at) => ({ kind: riddle.kind, answer: solution.answers[at], first: round.picks[at][0] ?? null, tries: round.picks[at].length, solved: round.solved[at] })),
        at: round.at,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo() {},
    reset() {},
    /** 글자판: 1, 2, 3, 4는 그 차례의 고를 것, Enter는 "다음 수수께끼" */
    onKey(event) {
      const { round } = frame;
      if (!round || round.done) return;
      const index = Number(event.key) - 1;
      const riddle = round.board.riddles[round.at];
      const list = choicesOf(riddle);
      if (Number.isInteger(index) && index >= 0 && index < list.length) {
        event.preventDefault();
        choose(list[index]);
      } else if (event.key === 'Enter' && !$('riddles-next').hidden && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        next();
      }
    },

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawMini(root, miniOf(board));
    },
    drawBlank(root) {
      drawMini(root, { blank: true });
    },
    /** 하던 판과 공책의 그림 */
    drawResume(root, saved) {
      drawMini(root, miniOf(saved.board, Array.isArray(saved.solved) ? saved.solved : null));
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 판 하나 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawMini(root, { blank: true });
        return;
      }
      drawMini(root, miniOf(generateBoard(entry.level, entry.picture.seed).board));
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard: madeNow,
  };
}
