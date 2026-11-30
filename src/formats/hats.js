// 모자 퍼즐: 판 화면에서 이 형식이 맡는 부분(알림, 친구들과 모자, 들은 대답, 남은 그림, 답하는 칸, 맞혔을 때 하는 말, 풀이와 설명)과 직접 만들기.
// 판을 시작하고 끝내는 일, 시계, "막혔어요"와 힌트, "더 작은 판으로", 나가기, 끝난 뒤 고르기는 틀(src/main.js)이 맡는다.
// 화면에 나오는 글은 대본(src/content/hats.json)과 index.html에 있다. 이 파일에는 글을 적지 않는다.
//
// 친구들이 빨간 모자나 파란 모자를 쓰고, 자기 모자는 못 보고 다른 친구의 모자만 본다. 선생님이 먼저 한 가지를 알려 주고,
// 물을 때마다 친구들이 "알아요"나 "몰라요"라고 대답한다(둥글게 앉으면 모두 함께, 한 줄로 서면 맨 뒤부터 한 명씩). src/core/hats.js가 끝까지 따진다.
// 묻는 것(board.ask)
//   who    누가 처음으로 "알아요"라고 할까(모자가 모두 보인다. 친구들을 고른다)
//   when   몇 번째 물음에서 처음 "알아요"가 나올까, 또는 한 친구가 몇 번째에 알까(모자가 모두 보인다)
//   count  빨간 모자는 몇 개일까(모자가 가려져 있고 처음 몇 번의 대답이 판에 있다)
//   color  가려진 한 친구의 모자 색(다른 모자와 처음 몇 번의 대답이 판에 있다)
//   play   아이가 한 친구가 된다(자기 모자만 가려져 있다). 물을 때마다 "몰라요"나 자기 모자 색을 말한다. 맞는 색을 말하면 끝난다
// 틀린 답: who·when은 다음 물음의 대답을 하나 더 들려준다(판에서 깬다). count·color는 고른 값이라면 몇 번째 물음까지의 대답이 달랐을 것 같다고 말한다.
// play에서 아직 모르는데 색을 말하면 "빨간 모자일 수도, 파란 모자일 수도 있는 그림이 남아 있어요", 알 수 있는데 "몰라요"라고 하면 맞는 남은 그림의 수를 말한다.
// 무르기와 처음으로는 없다(고르기는 단추를 다시 누르면 바뀐다).
// 도구 "남은 그림 보기": 알림에 맞는 그림을 모두 늘어놓는다. who·when·play는 들은 대답으로 지워진 그림에 줄을 긋는다. count·color는 그림을 누르면
// 그 그림일 때의 대답과 판의 대답을 견주어 지워지는지 알려 준다(답을 바로 보이지 않게). 친구를 누르면 그 친구가 보는 모자와 같은 그림을 짚는다
// (가려진 모자가 있는 판에서는 내 친구만 짚을 수 있다). 처음 켜면 힌트 하나로 센다.
import T from '../content/hats.json';
import { FIRST_MAKE, LADDER, MAKE_LEVEL, MAKE_MAX, MAKE_MIN, TOP_LEVEL, generateBoard, nextSeed, rungOf } from '../core/hats-ladder.js';
import { checkBoard, copyBoard, firstAnyone, hatsOf, maskOf, playOut, playerView, removedAt, seenBy, solve, speakersAt, whyNotColor, whyNotValue } from '../core/hats.js';
import { smallerHats } from '../core/smaller.js';
import { fill, ordinal } from '../core/text.js';
import { box, card, drawChoices, drawFriends, drawMini, drawPictures, drawTalk, tableNode } from '../ui/hats-board.js';

const FORMAT = 'hats';
const MODES = ['pair', 'line', 'muddy', 'play', 'big', 'made'];
/** "몇 번째 물음" 답하는 칸의 단추 수(둥글게 앉은 친구가 다섯까지라 처음 아는 물음은 다섯째를 넘지 않는다. 하나 더 둔다) */
export const WHEN_CHOICES = 6;

const count = (value) => Number.isInteger(value) && value >= 0;
const sayOf = (kind, hats) => (kind === 'least' ? { kind: 'least', k: 1 } : kind === 'exact' ? { kind: 'exact', k: hats.reduce((a, b) => a + b, 0) } : { kind: 'none' });


/**
 * @param {object} frame 틀이 건네주는 것. 지금 하는 판(frame.round)과 풀이(frame.solution), 기록하고 말하는 함수들
 */
export function createHats(frame) {
  const { $, log } = frame;
  let flash = null; // 판 아래에 잠깐 적는 한 줄. 다음에 무엇을 누르면 지운다
  let draft = null; // 직접 만들기에서 만드는 판 { shape, hats, say }
  let made = null; // 직접 만들기에서 선생님이 해 본 것(판을 바꾸면 지운다)

  // ---- 친구의 이름 ----
  const animal = (board, i) => T.animals[board.people[i]];
  /** 친구들의 이름을 이어 쓴다: "토끼예요", "토끼와 곰이에요", "토끼, 곰과 펭귄이에요" */
  function nameList(board, list) {
    const names = list.map((i) => animal(board, i));
    if (names.length === 1) return names[0].is;
    const head = names.slice(0, -2).map((item) => item.name);
    return [...head, `${names.at(-2).and} ${names.at(-1).is}`].join(', ');
  }

  // ---- 판의 글 ----
  function sayText(say) {
    if (say.kind === 'least') return say.k === 1 ? T.say.least : fill(T.say['least-k'], { k: say.k });
    if (say.kind === 'exact') return fill(T.say.exact, { k: say.k });
    if (say.kind === 'box') return fill(T.say.box, { k: say.red, n: say.blue });
    return T.say.none;
  }

  /** 묻는 말 */
  function askText(board) {
    if (board.ask === 'when') return board.who === null ? T.asks['when-any'] : fill(T.asks.when, { f: animal(board, board.who).topic });
    if (board.ask === 'color') return fill(T.asks.color, { f: animal(board, board.who).name });
    return T.asks[board.ask];
  }

  /** 규칙 글: 보는 법과 대답하는 법 두 문장, 그리고 묻는 말(세 문장 안) */
  function ruleOf(board) {
    if (board.ask === 'play') return fill(T.rules.play, { f: animal(board, board.who).is });
    if (board.ask === 'count') return `${T.rules.hidden} ${askText(board)}`;
    return `${T.rules[board.shape]} ${askText(board)}`;
  }

  // ---- 풀이에서 꺼내 쓰는 것 ----
  const solved = () => frame.solution;
  /** 판에 보여 줄 물음의 수: 끝난 판은 끝까지, 아니면 들은 만큼 */
  const visibleSteps = (round) => (round.done ? Math.max(solved().length, round.heard) : round.heard);
  /** 그림마다 몇 번째 물음에서 지워지는지 */
  const removedOf = (board) => removedAt(board.shape, board.hats.length, board.say, maskOf(board.hats));
  /** 남은 그림에 줄을 저절로 긋는 판인가(대답을 들은 만큼) */
  const autoCross = (round) => round.done || ['who', 'when', 'play'].includes(round.board.ask);
  /** 친구를 눌러 보는 모자를 짚을 수 있는가: 가려진 모자가 없는 판은 누구나, 내가 맞혀 보기는 나만 */
  const lookable = (round, i) => {
    const { board } = round;
    if (board.ask === 'play') return i === board.who;
    return board.hidden.length === 0;
  };
  /** 아이가 볼 수 있는 모자 */
  const shownHat = (round, i) => (!round.done && round.board.hidden.includes(i) ? null : round.board.hats[i]);

  // ---- 판 ----
  function draw() {
    const { round } = frame;
    const { board } = round;
    const playing = !round.done;
    const n = board.hats.length;
    $('hats-say-text').textContent = sayText(board.say);
    $('hats-say-note').hidden = board.say.kind !== 'least';
    $('hats-say-note').textContent = T.say['least-note'];

    // 친구들
    const toolLive = playing && round.toolOn;
    drawFriends($('hats-friends'), {
      shape: board.shape,
      labels: { group: T.labels[`friends-${board.shape}`], back: T.labels.back, front: T.labels.front, facing: T.labels.facing, circle: T.labels['circle-note'], me: T.labels.me, look: T.labels.look },
      friends: board.hats.map((_, i) => {
        const hat = shownHat(round, i);
        const who = animal(board, i);
        const tap = toolLive && lookable(round, i);
        return {
          face: who.face,
          name: who.name,
          hat,
          me: board.ask === 'play' && i === board.who,
          look: toolLive && round.look === i,
          pressed: tap ? round.look === i : undefined,
          label: tap ? fill(T.labels['look-label'], { f: who.subject }) : fill(T.labels[hat === 1 ? 'friend-red' : hat === 0 ? 'friend-blue' : 'friend-hidden'], { f: hat === null ? who.topic : who.name }),
          onTap: tap ? tapFriend : undefined,
        };
      }),
    });

    // 들은 대답
    const steps = solved().steps.slice(0, visibleSteps(round));
    drawTalk($('hats-talk'), {
      label: T.labels.talk,
      rows: steps.map((step, index) => ({
        title: fill(T.labels['talk-step'], { no: ordinal(index + 1) }),
        cells: speakersAt(board.shape, n, index + 1).map((i) => ({
          face: animal(board, i).face,
          name: animal(board, i).name,
          reply: step.replies[i],
          text: T.labels[step.replies[i] ? 'know' : 'dunno'],
          label: fill(T.labels[step.replies[i] ? 'reply-know' : 'reply-dunno'], { f: animal(board, i).name }),
        })),
      })),
    });

    // 남은 그림(도구)
    $('hats-pictures').hidden = !round.toolOn || round.done;
    const pictures = picturesOf(round);
    if (round.toolOn && !round.done) drawPictures($('hats-pictures'), { label: T.labels.pictures, pictures, faces: board.people.map((p) => T.animals[p].face) });
    $('hats-left-line').classList.toggle('ht-off', !(round.toolOn && playing));
    $('hats-left').textContent = String(pictures.filter((item) => !item.gone && !item.differ).length);

    $('hats-status').textContent = flash ?? statusOf(round);
    drawPad(round);
    $('hats-tool').textContent = T.tool[round.toolOn && playing ? 'on' : 'off'];
    $('hats-tool').setAttribute('aria-pressed', String(round.toolOn && playing));
    $('hats-tool').disabled = round.done;
    frame.showWhy();
  }

  /** 남은 그림의 줄: 알림에 맞는 그림마다 모자, 지워진 차례, 남는지, 짚은 친구에게 같게 보이는지 */
  function picturesOf(round) {
    const { board } = round;
    const n = board.hats.length;
    const w = maskOf(board.hats);
    const at = removedOf(board);
    const heard = visibleSteps(round);
    const auto = autoCross(round);
    const lookMask = round.look === null ? null : seenBy(board.shape, n, round.look).reduce((m, j) => m | (1 << j), 0);
    // 가려진 모자가 있는 판(count, color)에서 보이는 모자와 다른 그림
    const seen = board.ask === 'count' || board.ask === 'color' ? Array.from({ length: n }, (_, i) => i).filter((i) => !board.hidden.includes(i)).reduce((m, i) => m | (1 << i), 0) : 0;
    return [...at.entries()].map(([v, step], index) => {
      const tested = round.tested.includes(v);
      const gone = step !== null && step <= heard && (auto || tested);
      const differ = seen !== 0 && (v & seen) !== (w & seen);
      const stay = !auto && tested && !gone;
      const look = lookMask !== null && (v & lookMask) === (w & lookMask);
      const note = gone ? fill(T.labels['picture-gone'], { no: ordinal(step) }) : stay ? T.labels['picture-stay'] : null;
      return {
        mask: v,
        hats: hatsOf(v, n),
        gone: gone ? note : null,
        stay: stay ? note : null,
        differ: differ ? T.labels['picture-differ'] : null,
        look: look ? T.labels['picture-look'] : null,
        label: [fill(T.labels['picture-label'], { k: index + 1 }), ...hatsOf(v, n).map((hat, i) => fill(T.labels[hat ? 'friend-red' : 'friend-blue'], { f: animal(board, i).name })), ...(gone ? [fill(T.labels['picture-gone-label'], { no: ordinal(step) })] : stay ? [note] : []), ...(differ ? [T.labels['picture-differ']] : [])].join(', '),
        onTap: !round.done && !auto ? () => testPicture(v) : undefined,
      };
    });
  }

  function statusOf(round) {
    const { board } = round;
    if (round.done) return T.status.done;
    if (board.ask === 'play') return fill(T.status.turn, { no: ordinal(round.heard + 1) });
    if (board.ask === 'count' || board.ask === 'color') return round.toolOn ? T.status.test : fill(T.status.given, { no: ordinal(board.shown) });
    if (round.toolOn) return T.status.look;
    return round.heard === 0 ? T.status.start : fill(T.status.heard, { no: ordinal(round.heard) });
  }

  // ---- 답하는 칸 ----
  /** 고를 수 있는 것 */
  function itemsOf(board) {
    const n = board.hats.length;
    if (board.ask === 'who') return board.hats.map((_, i) => ({ value: String(i), text: `${animal(board, i).face} ${animal(board, i).name}`, label: animal(board, i).name }));
    if (board.ask === 'when') return Array.from({ length: WHEN_CHOICES }, (_, k) => ({ value: String(k + 1), text: fill(T.labels['pick-when'], { no: ordinal(k + 1) }) }));
    if (board.ask === 'count') return Array.from({ length: n + 1 }, (_, k) => ({ value: String(k), text: fill(T.labels['pick-count'], { k }) }));
    if (board.ask === 'color') return [{ value: '1', text: T.pad.red, className: 'ht-say-red' }, { value: '0', text: T.pad.blue, className: 'ht-say-blue' }];
    return [];
  }

  function drawPad(round) {
    const { board } = round;
    const off = round.done;
    const play = board.ask === 'play';
    $('hats-question').textContent = askText(board);
    $('hats-answer').hidden = play;
    $('hats-play').hidden = !play;
    if (!play) {
      const items = itemsOf(board);
      const picks = $('hats-picks');
      // 색은 한 줄에 하나(모자 모양 표시와 글이 다 들어가게), 많으면 한 줄에 셋
      picks.className = `segment ht-picks${board.ask === 'color' ? ' column' : items.length > 4 ? ' three' : ''}`;
      drawChoices(picks, { items, picked: round.picks, disabled: off, onPick: pick });
      $('hats-submit').disabled = off || answerOf(round) === null;
    }
    for (const id of ['hats-dunno', 'hats-red', 'hats-blue']) $(id).disabled = off;
    $('hats-pad-note').textContent = play ? T.pad['note-play'] : board.ask === 'who' ? T.pad['note-who'] : T.status.pick;
  }

  /** 답을 고른다(아직 내지 않는다). 누가는 여럿을 고를 수 있고, 다시 누르면 빠진다 */
  function pick(value) {
    const { round } = frame;
    if (round.done) return;
    if (round.board.ask === 'who') round.picks = round.picks.includes(value) ? round.picks.filter((item) => item !== value) : [...round.picks, value].sort();
    else round.picks = round.picks[0] === value ? [] : [value];
    round.pickCount += 1;
    flash = null;
    draw();
    frame.persist();
  }

  /** 고른 답. 다 고르지 않았으면 null */
  function answerOf(round) {
    if (round.picks.length === 0) return null;
    if (round.board.ask === 'who') return round.picks.map(Number).sort((a, b) => a - b);
    return Number(round.picks[0]);
  }

  const answerText = (board, answer) => `${board.ask}:${Array.isArray(answer) ? answer.join(',') : answer}`;

  function isRight(board, answer) {
    const want = solved().answer;
    if (board.ask === 'who') return Array.isArray(answer) && answer.length === want.length && answer.every((value, index) => value === want[index]);
    return answer === want;
  }

  /** 답을 낸다 */
  function submit() {
    const { round } = frame;
    if (round.done) return;
    const { board } = round;
    const answer = answerOf(round);
    if (answer === null) return;
    const correct = isRight(board, answer);
    const text = answerText(board, answer);
    round.answers.push({ t: frame.stamp(), answer: text, correct, guess: correct ? null : board.ask });
    frame.note('answer', { answer: text, correct });
    if (correct) {
      flash = null;
      frame.finish('solved');
      return;
    }
    // 틀린 답: 깎이는 것도, 채점 표시도 없다
    round.wrongCount += 1;
    flash = null;
    const line = wrongLine(round, answer);
    draw();
    frame.persist();
    frame.say(line);
  }

  /** 틀린 답에 하는 말. who·when은 다음 물음의 대답을 하나 더 들려준다 */
  function wrongLine(round, answer) {
    const { board } = round;
    if (board.ask === 'who' || board.ask === 'when') {
      const limit = revealLimit(board);
      if (round.heard < limit) {
        round.heard += 1;
        round.revealCount += 1;
        frame.note('reveal', { step: round.heard });
        return fill(T.play.heard, { no: ordinal(round.heard) });
      }
      return fill(T.play.again, { no: ordinal(round.heard) });
    }
    const why = whyNotValue(board, answer);
    if (board.ask === 'count') {
      if (why.reason === 'see') return fill(T.wrong['count-see'], { k: answer });
      if (why.reason === 'say' || why.step === null) return fill(T.wrong['count-say'], { k: answer });
      return fill(T.wrong['count-step'], { k: answer, no: ordinal(why.step) });
    }
    const color = answer === 1 ? 'red' : 'blue';
    const f = animal(board, board.who).subject;
    if (why.reason !== 'step' || why.step === null) return fill(T.wrong[`color-say-${color}`], { f });
    return fill(T.wrong[`color-step-${color}`], { f, no: ordinal(why.step) });
  }

  /** 틀린 답에 들려줄 물음의 끝: 답이 판에 드러나는 물음까지 */
  function revealLimit(board) {
    const result = solved();
    if (board.ask === 'who') return result.anyone.step;
    return result.answer;
  }

  // ---- 내가 맞혀 보기 ----
  /** 아이가 대답한다: 'dunno' | 1(빨간 모자) | 0(파란 모자) */
  function playSay(choice) {
    const { round } = frame;
    if (round.done || round.board.ask !== 'play') return;
    const { board } = round;
    const view = playerView(board, round.heard);
    const text = `play:${round.heard + 1}:${choice}`;
    flash = null;
    if (choice === 'dunno' && !view.knows) {
      // 그 친구도 몰라요라고 했을 것이다. 모두의 대답을 듣고 다음 물음으로 간다
      round.answers.push({ t: frame.stamp(), answer: text, correct: true, guess: null });
      round.heard += 1;
      frame.note('answer', { answer: text, correct: true });
      draw();
      frame.persist();
      frame.say(fill(T.play['my-turn'], { no: ordinal(round.heard) }));
      return;
    }
    if (choice !== 'dunno' && view.knows && choice === view.color) {
      round.answers.push({ t: frame.stamp(), answer: text, correct: true, guess: null });
      frame.note('answer', { answer: text, correct: true });
      frame.finish('solved');
      return;
    }
    const guess = choice === 'dunno' ? 'missed' : view.knows ? 'color' : 'early';
    round.answers.push({ t: frame.stamp(), answer: text, correct: false, guess });
    frame.note('answer', { answer: text, correct: false, guess });
    round.wrongCount += 1;
    let line;
    if (guess === 'missed') line = fill(T.wrong.missed, { k: view.matching.length });
    else if (guess === 'early') line = round.toolOn ? T.wrong.early : `${T.wrong.early} ${T.wrong['early-tool']}`;
    else {
      const step = whyNotColor(board, choice);
      const color = choice === 1 ? 'red' : 'blue';
      line = step === 0 || !Number.isFinite(step) ? T.wrong[`mine-say-${color}`] : fill(T.wrong[`mine-step-${color}`], { no: ordinal(step) });
    }
    draw();
    frame.persist();
    frame.say(line);
  }

  // ---- 남은 그림 보기 ----
  function toggleTool() {
    const { round } = frame;
    if (!round || round.done) return;
    round.toolOn = !round.toolOn;
    if (round.toolOn) {
      round.toolShown = true;
      round.toolCount += 1;
      // 내가 맞혀 보기는 처음 켤 때 내가 보는 모자를 짚어 둔다
      if (round.board.ask === 'play' && round.look === null) round.look = round.board.who;
    }
    flash = null;
    frame.note('picture-tool', { on: round.toolOn });
    draw();
    frame.persist();
    // 판 칸 아래쪽의 그림이 보이게 굴린다
    if (round.toolOn) $('hats-pictures').scrollIntoView?.({ block: 'nearest' });
  }

  /** 친구를 눌렀다: 그 친구가 보는 모자와 같은 그림을 짚는다(다시 누르면 놓는다) */
  function tapFriend(i) {
    const { round } = frame;
    if (!round || round.done || !round.toolOn || !lookable(round, i)) return;
    round.look = round.look === i ? null : i;
    round.lookCount += 1;
    flash = null;
    frame.note('look', { friend: round.look });
    draw();
    frame.persist();
    frame.say(round.look === null ? T.play['look-off'] : fill(T.play['look-on'], { f: animal(round.board, i).subject }));
  }

  /** 그림을 눌렀다(count, color): 그 그림이라면 판의 대답이 어디서 달라지는지 */
  function testPicture(v) {
    const { round } = frame;
    if (!round || round.done || autoCross(round)) return;
    if (!round.tested.includes(v)) round.tested = [...round.tested, v];
    round.testCount += 1;
    const step = removedOf(round.board).get(v);
    const gone = step !== null && step !== undefined && step <= round.board.shown;
    flash = null;
    frame.note('test', { picture: v, gone });
    draw();
    frame.persist();
    frame.say(gone ? fill(T.play['test-gone'], { no: ordinal(step) }) : T.play['test-stay']);
  }

  // ---- 끝났을 때 하는 말: 답과 사실만 말한다 ----
  function rightLine(round, solution) {
    const { board } = round;
    const parts = [];
    if (board.ask === 'who') {
      parts.push(fill(T.right.who, { no: ordinal(solution.anyone.step), f: nameList(board, solution.answer) }));
      parts.push(solution.first.every((step) => step !== null) ? fill(T.right.all, { no: ordinal(Math.max(...solution.first)) }) : T.right.some);
    } else if (board.ask === 'when') {
      parts.push(board.who === null ? fill(T.right['when-any'], { no: ordinal(solution.answer) }) : fill(T.right.when, { f: animal(board, board.who).topic, no: ordinal(solution.answer) }));
    } else if (board.ask === 'count') parts.push(fill(T.right.count, { k: solution.answer }));
    else if (board.ask === 'color') parts.push(fill(T.right[`color-${solution.answer === 1 ? 'red' : 'blue'}`], { f: animal(board, board.who).name }));
    else parts.push(fill(T.right[`play-${board.hats[board.who] === 1 ? 'red' : 'blue'}`], { no: ordinal(solution.answer) }));
    if (round.revealCount > 0) parts.push(T.right['after-heard']);
    return parts;
  }

  // ---- 판 위에 겹쳐 보여 주는 것: 풀이, "왜 그럴까?" ----
  function rowOf(cards) {
    const row = document.createElement('div');
    row.className = 'figure-row';
    row.append(...cards);
    return row;
  }

  /** 물음마다의 대답 그림 */
  function talkNode(board, steps) {
    const root = box('ht-talk still');
    drawTalk(root, {
      rows: steps.map((step, index) => ({
        title: fill(T.labels['talk-step'], { no: ordinal(index + 1) }),
        cells: speakersAt(board.shape, board.hats.length, index + 1).map((i) => ({ face: animal(board, i).face, name: animal(board, i).name, reply: step.replies[i], text: T.labels[step.replies[i] ? 'know' : 'dunno'], label: '' })),
      })),
    });
    return root;
  }

  /** 남은 그림 그림: steps번까지 들은 대답으로 지워진 그림에 줄을 긋고, look번 친구가 보는 모자와 같은 그림을 짚는다 */
  function picturesNode(board, steps, look = null) {
    const n = board.hats.length;
    const w = maskOf(board.hats);
    const lookMask = look === null ? null : seenBy(board.shape, n, look).reduce((m, j) => m | (1 << j), 0);
    const root = box('ht-pictures still');
    drawPictures(root, {
      faces: board.people.map((p) => T.animals[p].face),
      pictures: [...removedOf(board).entries()].map(([v, step]) => {
        const gone = step !== null && step <= steps;
        return { hats: hatsOf(v, n), gone: gone ? fill(T.labels['picture-gone'], { no: ordinal(step) }) : null, stay: null, look: lookMask !== null && (v & lookMask) === (w & lookMask) ? T.labels['picture-look'] : null, label: '' };
      }),
    });
    return root;
  }

  /** 친구들 그림(모자가 다 보인다) */
  function friendsNode(board) {
    const root = box('ht-friends');
    drawFriends(root, { shape: board.shape, big: false, friends: board.hats.map((hat, i) => ({ face: animal(board, i).face, name: animal(board, i).name, hat })), labels: {} });
    return root;
  }

  /** 풀이: 모자를 모두 보이고, 물음마다 들은 대답과 그 대답으로 지워지는 그림 */
  function solutionPages(round, solution) {
    const { board } = round;
    const steps = solution.steps.slice(0, solution.length);
    const say = [T.solution.say, ...rightLine({ ...round, revealCount: 0 }, solution)].join(' ');
    return [{ say, nodes: [rowOf([card(friendsNode(board), ''), card(talkNode(board, steps), T.solution.talk, { big: true })]), rowOf([card(picturesNode(board, steps.length), T.solution.pictures, { big: true })])] }];
  }

  /** "왜 그럴까?"의 그림 하나 */
  function figureOf(item) {
    const W = T.whyNotes;
    if (item.table) {
      // 둥글게 앉은 친구 item.table명, 빨간 모자 수마다 처음 "알아요"가 나오는 물음
      const n = item.table;
      const rows = Array.from({ length: n }, (_, index) => {
        const k = index + 1;
        const hats = Array.from({ length: n }, (__, i) => (i < k ? 1 : 0));
        const { steps } = playOut('circle', n, { kind: 'least', k: 1 }, maskOf(hats));
        return [fill(W.red, { k }), fill(W.step, { no: ordinal(firstAnyone(steps).step) })];
      });
      return card(tableNode([W['head-red'], W['head-step']], rows), '', { big: true });
    }
    const hats = item.pictures;
    const board = { shape: 'circle', hats, say: item.say === 'least' ? { kind: 'least', k: 1 } : { kind: 'none' }, ask: 'who', who: null, hidden: [], shown: 0, people: hats.map((_, i) => i) };
    const { steps } = playOut('circle', hats.length, board.say, maskOf(hats));
    const nodes = [friendsNode(board)];
    if (item.steps > 0) nodes.push(talkNode(board, steps.slice(0, item.steps)));
    nodes.push(picturesNode(board, item.steps, item.look));
    const holder = box('ht-why');
    holder.append(...nodes);
    return card(holder, W[item.note], { big: true });
  }

  /**
   * "왜 그럴까?": 파란 모자를 본 토끼 → 둘 다 빨간 모자면 "몰라요"가 그림을 지운다 → 셋이 모두 빨간 모자면 세 번째에
   * → 빨간 모자 수와 처음 "알아요"의 표, 그리고 선생님이 아무 말도 안 하면 아무도 모른다. 이 형식의 판을 한 번 끝까지 한 뒤에 열린다.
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

  // ---- 직접 만들기: 친구 수, 앉는 모양, 모자, 알려 줄 말 ----
  const draftOk = (value) =>
    Boolean(value) &&
    ['circle', 'line'].includes(value.shape) &&
    Array.isArray(value.hats) &&
    value.hats.length >= MAKE_MIN &&
    value.hats.length <= MAKE_MAX &&
    value.hats.every((hat) => hat === 0 || hat === 1) &&
    ['least', 'exact', 'none'].includes(value.say);

  function readDraft() {
    const saved = log.loadDraft(FORMAT);
    return draftOk(saved) ? { shape: saved.shape, hats: saved.hats.slice(), say: saved.say } : { ...FIRST_MAKE, hats: FIRST_MAKE.hats.slice() };
  }

  /** 만든 판(알림에 빨간 모자가 맞지 않으면 null) */
  function draftBoard() {
    const reds = draft.hats.reduce((a, b) => a + b, 0);
    if (draft.say !== 'none' && reds === 0) return null;
    return { shape: draft.shape, hats: draft.hats.slice(), say: sayOf(draft.say, draft.hats), ask: 'who', who: null, hidden: [], shown: 0, people: draft.hats.map((_, i) => i) };
  }

  function showMake() {
    frame.openMake(FORMAT);
    draft = readDraft();
    made = null;
    drawMake();
    frame.talkers.make.say(T.make.intro);
  }

  function drawMake() {
    const n = draft.hats.length;
    const reds = draft.hats.reduce((a, b) => a + b, 0);
    $('hats-make-n').textContent = fill(T.make.people, { n });
    $('hats-make-fewer').disabled = n <= MAKE_MIN;
    $('hats-make-more').disabled = n >= MAKE_MAX;
    for (const button of $('hats-make-shapes').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.shape === draft.shape));
    $('hats-make-least').textContent = T.make['say-least'];
    $('hats-make-exact').textContent = fill(T.make['say-exact'], { k: reds });
    $('hats-make-none').textContent = T.make['say-none'];
    for (const button of $('hats-make-says').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.say === draft.say));
    const board = { shape: draft.shape, people: draft.hats.map((_, i) => i) };
    drawFriends($('hats-make-board'), {
      shape: draft.shape,
      labels: { group: T.labels[`friends-${draft.shape}`], back: T.labels.back, front: T.labels.front, facing: T.labels.facing, circle: T.labels['circle-note'] },
      friends: draft.hats.map((hat, i) => ({ face: animal(board, i).face, name: animal(board, i).name, hat, label: fill(T.labels[hat ? 'friend-red' : 'friend-blue'], { f: animal(board, i).name }), onTap: flipHat })),
    });
    const ready = draftBoard() !== null;
    $('hats-make-solve').disabled = !ready;
    $('hats-make-result').textContent = made ? made.line : ready ? '' : T.make['need-red'];
    $('hats-make-picture').replaceChildren(...(made?.node ? [made.node] : []));
    $('hats-make-play').disabled = madeBoard() === null;
  }

  function changeDraft(next) {
    if (!draftOk(next)) return;
    const said = made !== null;
    draft = next;
    made = null;
    log.saveDraft(draft, FORMAT);
    drawMake();
    // 선생님이 해 본 뒤에 판을 바꾸면 앞의 판에 한 말이 남지 않게 판이 바뀌었다는 사실만 말한다
    if (said) frame.talkers.make.say(T.make.changed);
  }

  function flipHat(i) {
    changeDraft({ ...draft, hats: draft.hats.map((hat, at) => (at === i ? 1 - hat : hat)) });
  }

  function setPeople(n) {
    if (n < MAKE_MIN || n > MAKE_MAX) return;
    const hats = Array.from({ length: n }, (_, i) => draft.hats[i] ?? 0);
    changeDraft({ ...draft, hats });
  }

  /** 선생님이 끝까지 묻고 대답하기를 해 본다: 친구마다 몇 번째 물음에서 아는지, 끝까지 모르는지 */
  function solveDraft() {
    const board = draftBoard();
    if (!board) return;
    const result = solve(board);
    const lines = result.first.every((step) => step === null)
      ? [T.make.nobody]
      : result.first.map((step, i) => (step === null ? fill(T.make.never, { f: animal(board, i).topic }) : fill(T.make.knows, { f: animal(board, i).topic, no: ordinal(step) })));
    if (result.first.every((step) => step === null)) lines.push(T.make['no-play']);
    const line = lines.join(' ');
    made = { line, node: card(talkNode(board, result.steps.slice(0, result.length)), T.make.picture, { big: true }) };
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
      solution: { possible: result.possible, first: result.first, length: result.length },
    });
    log.flush();
    frame.talkers.make.say(line);
  }

  /** 다 만든 판(공책에 남기거나 해 볼 판). 누군가 알게 되는 판이어야 한다 */
  function madeBoard() {
    if (!draft) return null;
    const board = draftBoard();
    return board && checkBoard(board) === null ? board : null;
  }

  function playDraft() {
    const board = madeBoard();
    if (board) frame.startRound(FORMAT, { level: MAKE_LEVEL, seed: null, small: false, custom: true, board });
  }

  // ---- 단추 잇기 ----
  $('hats-tool').addEventListener('click', toggleTool);
  $('hats-submit').addEventListener('click', submit);
  $('hats-dunno').addEventListener('click', () => playSay('dunno'));
  $('hats-red').addEventListener('click', () => playSay(1));
  $('hats-blue').addEventListener('click', () => playSay(0));
  $('hats-make-fewer').addEventListener('click', () => setPeople(draft.hats.length - 1));
  $('hats-make-more').addEventListener('click', () => setPeople(draft.hats.length + 1));
  $('hats-make-shapes').addEventListener('click', (event) => {
    const shape = event.target.closest('button')?.dataset.shape;
    if (shape && shape !== draft.shape) changeDraft({ ...draft, shape });
  });
  $('hats-make-says').addEventListener('click', (event) => {
    const say = event.target.closest('button')?.dataset.say;
    if (say && say !== draft.say) changeDraft({ ...draft, say });
  });
  $('hats-make-solve').addEventListener('click', solveDraft);
  $('hats-make-play').addEventListener('click', playDraft);

  /** 판의 처음 값(새 판, 공책의 그림) */
  function begin({ level, custom, board }) {
    return {
      mode: custom ? 'made' : rungOf(level).mode,
      board: copyBoard(board), // 판: 앉는 모양, 모자, 알림, 묻는 것, 가린 모자, 처음 들려주는 대답의 수, 동물 친구들(src/core/hats.js)
      heard: board.shown, // 판에 보이는 대답의 수(물음의 차례)
      picks: [], // 답하는 칸에서 고른 것
      pickCount: 0, // 고르는 단추를 누른 수
      toolOn: false, // 지금 "남은 그림 보기"를 켜 두었는가
      toolShown: false, // 한 번이라도 켰는가
      toolCount: 0, // 켠 수
      look: null, // 남은 그림에서 짚은 친구(그 친구가 보는 모자와 같은 그림)
      lookCount: 0,
      tested: [], // 견주어 본 그림들(count, color)
      testCount: 0,
      revealCount: 0, // 틀린 답에 대답을 하나 더 들려준 수
      wrongCount: 0, // 수준 맞추기가 보는 값: 틀린 답의 수
    };
  }

  /** 적어 둔 판의 단계가 판의 종류와 맞는가 */
  function levelOk(saved) {
    if (saved.custom === true) return saved.level === MAKE_LEVEL && saved.mode === 'made';
    if (!Number.isInteger(saved.level) || saved.level < LADDER[0].level || saved.level > TOP_LEVEL) return false;
    return rungOf(saved.level).mode === saved.mode;
  }

  function validSaved(saved) {
    const { board } = saved;
    if (!MODES.includes(saved.mode) || checkBoard(board) !== null || !levelOk(saved)) return false;
    const n = board.hats.length;
    if (!count(saved.heard) || saved.heard < board.shown || saved.heard > 50) return false;
    if (!Array.isArray(saved.picks) || !saved.picks.every((value) => typeof value === 'string')) return false;
    if (!Array.isArray(saved.tested) || !saved.tested.every((v) => count(v) && v < 1 << n)) return false;
    if (!(saved.look === null || (count(saved.look) && saved.look < n))) return false;
    if (typeof saved.toolOn !== 'boolean' || typeof saved.toolShown !== 'boolean') return false;
    return [saved.pickCount, saved.toolCount, saved.lookCount, saved.testCount, saved.revealCount, saved.wrongCount].every(count);
  }

  /** 작은 그림: 친구들과 아이가 볼 수 있는 모자 */
  function miniOf(board) {
    return { shape: board.shape, hats: board.hats.map((hat, i) => (board.hidden.includes(i) ? null : hat)), faces: board.hats.map((_, i) => animal(board, i).face) };
  }

  return {
    id: FORMAT,
    T,
    padId: 'hats-pad',
    makeId: 'make-hats',
    // 알림, 친구들, 들은 대답, 남은 그림이 위아래로 놓인다. 규칙 글은 왼쪽 칸 맨 위에 두고 판을 크게 그린다
    ruleAside: true,
    homeIds: { sample: 'home-hats-sample', blank: 'home-hats-blank', ask: 'home-hats-ask', play: 'home-hats-play', pick: 'home-hats-pick', make: 'home-hats-make' },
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
    /** 판 화면에서 이 형식의 것(판, 판 아래의 글, 왼쪽 칸의 도구)을 보이거나 감춘다 */
    showParts(on) {
      $('hats-board').hidden = !on;
      $('hats-count').hidden = !on;
      $('hats-tool').hidden = !on;
      if (on) {
        // 무르고 되돌릴 것이 없다(고르기는 단추를 다시 누르면 바뀐다)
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
    ruleLine: (round) => ruleOf(round.board),
    hints: (round) => T.hints[round.mode],
    touched: (round) => round.pickCount > 0 || round.toolCount > 0 || round.testCount > 0,
    /** 지금 판의 모습("막혔어요"를 골랐을 때 기록에 남긴다) */
    view(round) {
      return { heard: round.heard, picks: round.picks.slice(), toolOn: round.toolOn, look: round.look, tested: round.tested.slice(), wrong: round.wrongCount };
    },
    /** 이 판보다 작은 판: 친구가 하나 적은 같은 꼴, 같은 물음의 판 */
    smaller: (round, turn) => smallerHats({ mode: round.mode, board: round.board }, turn),
    record(round, solution) {
      return {
        mode: round.mode,
        board: copyBoard(round.board),
        solution: { possible: solution.possible, answer: solution.answer, first: solution.first, length: solution.length, pictures: solution.start.length },
        // 질문 힌트와 "남은 그림 보기"를 함께 센다.
        hintsOpened: round.hintsOpened + (round.toolShown ? 1 : 0),
        toolShown: round.toolShown,
        toolCount: round.toolCount,
        heard: round.heard,
        picks: round.picks.slice(),
        pickCount: round.pickCount,
        lookCount: round.lookCount,
        tested: round.tested.slice(),
        testCount: round.testCount,
        revealCount: round.revealCount,
        // 수준 맞추기가 보는 "틀린 답"의 수
        wrongCount: round.wrongCount,
      };
    },
    rightLine,
    whyPages,
    solutionPages,
    undo() {},
    reset() {},
    onKey() {},

    // ---- 처음 화면에 그리는 그림 ----
    homeAsk: (level) => T.home.ask[rungOf(level).mode],
    pickLine: () => T.home.pick,
    drawSample(root, board) {
      drawMini(root, miniOf(board));
    },
    drawBlank(root) {
      drawMini(root, { shape: 'circle', hats: [null, null, null], faces: T.animals.slice(0, 3).map((item) => item.face) });
    },
    /** 하던 판과 공책의 그림: 친구들과 보이는 모자 */
    drawResume(root, saved) {
      drawMini(root, miniOf(saved.board));
    },
    /** 판 고르기의 그림: 단계마다 그 단계의 첫 판 */
    drawLevelPicture(root, entry) {
      if (entry.picture.blank) {
        drawMini(root, { shape: 'circle', hats: [null, null, null], faces: T.animals.slice(0, 3).map((item) => item.face) });
        return;
      }
      drawMini(root, miniOf(generateBoard(entry.level, entry.picture.seed).board));
    },
    showMake,
    /** 직접 만들기에서 다 만든 판(공책에 남기기가 쓴다) */
    madeBoard,
  };
}

