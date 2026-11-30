// 모자 퍼즐의 판과 풀이 프로그램. 순수 함수만 둔다.
//
// 친구 n명(2~5명)이 빨간 모자나 파란 모자를 하나씩 썼다. 친구는 자기 모자는 못 보고, 정해진 친구들의 모자만 본다.
// 선생님이 먼저 모두에게 한 가지를 알려 준다(알림: "빨간 모자가 적어도 하나 있어요", "빨간 모자는 꼭 k개예요",
// "상자에 빨간 모자 r개와 파란 모자 b개가 있었어요", 또는 아무 말도 하지 않기). 그다음 선생님이 "자기 모자 색을 알아요?"라고
// 묻고, 친구들이 "알아요"나 "몰라요"로 대답한다. 묻고 대답하기를 되풀이한다.
//   circle  둥글게 앉았다. 모두 다른 친구의 모자를 다 본다. 물을 때마다 모두 한꺼번에 대답한다
//   line    한 줄로 섰다. 0번이 맨 뒤, n−1번이 맨 앞이다. 모두 앞을 본다(자기보다 앞에 선 친구의 모자만 본다).
//           물을 때마다 한 명씩, 맨 뒤부터 차례로 대답한다(맨 앞 다음에는 다시 맨 뒤)
//
// 풀이 프로그램은 "남은 그림"을 따진다. 그림 하나는 모자 색의 한 가지 경우(비트 i가 1이면 i번 친구가 빨간 모자)이다.
// 처음 남은 그림은 알림에 맞는 그림 모두다. 친구 i가 그림 w에서 자기 모자 색을 아는 것은, 남은 그림 가운데
// i가 보는 모자가 w와 같은 그림이 모두 i의 모자 색이 같을 때다. 대답을 들으면 모두가 같은 대답을 했을 그림만 남긴다.
// 테스트는 이것과 다른 방법(친구마다 "이 친구가 아는 그림들"을 따로 들고 가며 늘어놓기, tests/helpers/brute-hats.js)으로 다시 따진다.

/** 친구 수의 범위 */
export const MIN_FRIENDS = 2;
export const MAX_FRIENDS = 5;
/** 판에 보여 줄 수 있는 그림의 수 위 끝(남은 그림 보기에 다 들어가야 한다) */
export const MAX_PICTURES = 16;
/** 묻는 횟수의 위 끝(그보다 먼저 대답이 되풀이되기 시작한다. 지킴이일 뿐이다) */
export const MAX_STEPS = 40;
export const SHAPES = ['circle', 'line'];
/** 묻는 것: who 누가 처음 알까, when 몇 번째 물음에서 알까, count 빨간 모자는 몇 개, color 이 친구의 모자 색, play 내가 한 친구가 되어 대답하기 */
export const ASKS = ['who', 'when', 'count', 'color', 'play'];
export const SAYS = ['least', 'exact', 'box', 'none'];

const whole = (value) => Number.isInteger(value);

/** 그림(수)의 빨간 모자 수 */
export function redCount(mask) {
  let count = 0;
  for (let m = mask; m; m &= m - 1) count += 1;
  return count;
}

/** i번 친구의 모자가 빨간가 */
export const isRed = (mask, i) => ((mask >> i) & 1) === 1;

/** 모자 색의 줄(1 빨강, 0 파랑)을 그림(수)으로 */
export const maskOf = (hats) => hats.reduce((mask, hat, i) => mask | (hat ? 1 << i : 0), 0);
/** 그림(수)을 모자 색의 줄로 */
export const hatsOf = (mask, n) => Array.from({ length: n }, (_, i) => (isRed(mask, i) ? 1 : 0));

/** 알림에 맞는 빨간 모자 수인가 */
export function sayAllows(say, n, count) {
  if (say.kind === 'least') return count >= say.k;
  if (say.kind === 'exact') return count === say.k;
  if (say.kind === 'box') return count <= say.red && n - count <= say.blue;
  return true;
}

/** 알림이 규격에 맞는가 */
function sayOk(say, n) {
  if (!say || typeof say !== 'object' || !SAYS.includes(say.kind)) return false;
  if (say.kind === 'least' || say.kind === 'exact') return whole(say.k) && say.k >= 1 && say.k <= n;
  if (say.kind === 'box') return whole(say.red) && whole(say.blue) && say.red >= 1 && say.blue >= 1 && say.red <= MAX_FRIENDS && say.blue <= MAX_FRIENDS && say.red + say.blue > n;
  return true;
}

/** 처음 남은 그림: 알림에 맞는 그림 모두(작은 수부터) */
export function picturesOf(n, say) {
  const list = [];
  for (let mask = 0; mask < 1 << n; mask++) if (sayAllows(say, n, redCount(mask))) list.push(mask);
  return list;
}

/** i번 친구가 보는 친구들 */
export function seenBy(shape, n, i) {
  const list = [];
  for (let j = 0; j < n; j++) if (j !== i && (shape === 'circle' || j > i)) list.push(j);
  return list;
}

/** i번 친구가 보는 모자만 남긴 비트 가리개 */
const viewMask = (shape, n, i) => seenBy(shape, n, i).reduce((m, j) => m | (1 << j), 0);

/** step번째 물음(1부터)에 대답하는 친구들 */
export function speakersAt(shape, n, step) {
  if (shape === 'circle') return Array.from({ length: n }, (_, i) => i);
  return [(step - 1) % n];
}

/**
 * 친구 i가 그림 w에서, 남은 그림 left가 있을 때 자기 모자 색을 아는가
 * @param {string} shape
 * @param {number} n
 * @param {number} i
 * @param {number} w
 * @param {number[]} left
 */
export function knows(shape, n, i, w, left) {
  const view = viewMask(shape, n, i);
  let color = null;
  for (const v of left) {
    if ((v & view) !== (w & view)) continue;
    const c = isRed(v, i);
    if (color === null) color = c;
    else if (color !== c) return false;
  }
  return true;
}

/** 그림 w에서, 남은 그림 left가 있을 때 step번째 물음의 대답들(대답하지 않는 친구는 null, 알아요 true, 몰라요 false) */
export function repliesAt(shape, n, step, w, left) {
  const replies = Array.from({ length: n }, () => null);
  for (const i of speakersAt(shape, n, step)) replies[i] = knows(shape, n, i, w, left);
  return replies;
}

const sameReplies = (a, b) => a.every((value, index) => value === b[index]);

/**
 * 묻고 대답하기를 끝까지 해 본다(실제 그림 w). 남은 그림이 한 바퀴(둥글게는 한 번, 줄은 n번) 동안 그대로면
 * 대답이 그 뒤로 되풀이되므로 거기서 멈춘다.
 * @returns {{ steps: {replies: (boolean|null)[], left: number[], removed: number[]}[], start: number[] }}
 *   steps[s]는 s+1번째 물음: 대답들, 그 대답을 듣고 남은 그림, 그 대답으로 지워진 그림
 */
export function playOut(shape, n, say, w) {
  const start = picturesOf(n, say);
  const cycle = shape === 'circle' ? 1 : n;
  const steps = [];
  let left = start;
  let still = 0;
  for (let step = 1; step <= MAX_STEPS; step++) {
    const replies = repliesAt(shape, n, step, w, left);
    const next = left.filter((v) => sameReplies(repliesAt(shape, n, step, v, left), replies));
    const removed = left.filter((v) => !next.includes(v));
    steps.push({ replies, left: next, removed });
    still = removed.length === 0 ? still + 1 : 0;
    left = next;
    if (still >= cycle) break;
  }
  return { start, steps };
}

/**
 * 처음 남은 그림마다, 실제 그림 w의 대답을 들을 때 몇 번째 물음에서 지워지는지(끝까지 남으면 null)
 * @returns {Map<number, number|null>}
 */
export function removedAt(shape, n, say, w) {
  const { start, steps } = playOut(shape, n, say, w);
  const at = new Map(start.map((v) => [v, null]));
  steps.forEach((step, index) => {
    for (const v of step.removed) at.set(v, index + 1);
  });
  return at;
}

/** 친구마다 처음 "알아요"라고 한 물음의 차례(끝까지 모르면 null) */
export function firstKnows(steps, n) {
  const first = Array.from({ length: n }, () => null);
  steps.forEach((step, index) => {
    step.replies.forEach((reply, i) => {
      if (reply === true && first[i] === null) first[i] = index + 1;
    });
  });
  return first;
}

/** 처음 "알아요"가 나온 물음의 차례와 그때 "알아요"라고 한 친구들(아무도 없으면 { step: null, who: [] }) */
export function firstAnyone(steps) {
  const index = steps.findIndex((step) => step.replies.some((reply) => reply === true));
  if (index < 0) return { step: null, who: [] };
  return { step: index + 1, who: steps[index].replies.map((reply, i) => (reply === true ? i : null)).filter((i) => i !== null) };
}

/** 아이가 보는 모자: hidden에 든 친구의 모자는 가려져 있다 */
const visibleMask = (n, hidden) => Array.from({ length: n }, (_, i) => i).reduce((m, i) => (hidden.includes(i) ? m : m | (1 << i)), 0);

/**
 * 아이가 아는 것(알림, 보이는 모자, 처음 shown번까지의 대답)에 맞는 그림들. 묻는 값이 이 그림들에서 모두 같으면 답이 하나로 정해진다.
 */
export function candidatesOf(board) {
  const n = board.hats.length;
  const w = maskOf(board.hats);
  const seen = visibleMask(n, board.hidden);
  const at = removedAt(board.shape, n, board.say, w);
  return [...at.entries()].filter(([v, step]) => (v & seen) === (w & seen) && (step === null || step > board.shown)).map(([v]) => v);
}

/** 판의 꼴(묻는 것마다 가리는 모자와 처음 보여 주는 대답의 수가 맞는가) */
function askShapeOk(board) {
  const n = board.hats.length;
  const { ask, who, hidden, shown } = board;
  if (!ASKS.includes(ask) || !Array.isArray(hidden) || !whole(shown) || shown < 0) return false;
  if (!hidden.every((i) => whole(i) && i >= 0 && i < n) || new Set(hidden).size !== hidden.length) return false;
  if (!(who === null || (whole(who) && who >= 0 && who < n))) return false;
  if (ask === 'who') return who === null && hidden.length === 0 && shown === 0;
  if (ask === 'when') return hidden.length === 0 && shown === 0;
  if (ask === 'count') return who === null && hidden.length > 0 && shown >= 1;
  if (ask === 'color') return who !== null && hidden.includes(who) && shown >= 1;
  // play: 아이가 who번 친구가 된다. 자기 모자만 가려져 있다. 둥글게 앉은 판만 있다(모두 한꺼번에 대답한다)
  return board.shape === 'circle' && who !== null && hidden.length === 1 && hidden[0] === who && shown === 0;
}

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { hats } = board;
  if (!Array.isArray(hats) || hats.length < MIN_FRIENDS || hats.length > MAX_FRIENDS || !hats.every((hat) => hat === 0 || hat === 1)) return 'hats';
  const n = hats.length;
  if (!SHAPES.includes(board.shape)) return 'shape';
  if (!Array.isArray(board.people) || board.people.length !== n || !board.people.every((p) => whole(p) && p >= 0) || new Set(board.people).size !== n) return 'people';
  if (!sayOk(board.say, n)) return 'say';
  if (!sayAllows(board.say, n, redCount(maskOf(hats)))) return 'say-hats';
  if (picturesOf(n, board.say).length > MAX_PICTURES) return 'pictures';
  if (!askShapeOk(board)) return 'ask';
  const result = solve(board);
  if (!result.possible) return 'answer';
  return null;
}

/**
 * 판을 푼다.
 * @returns {{possible: boolean, answer: *, steps: object[], start: number[], first: (number|null)[], anyone: {step: number|null, who: number[]}, length: number}}
 *   answer: who는 처음 "알아요"라고 한 친구들, when은 그 친구가(who가 null이면 누구든) 처음 "알아요"라고 한 물음의 차례,
 *           count는 빨간 모자 수, color는 그 친구의 모자(1 빨강, 0 파랑), play는 그 친구가 처음 아는 물음의 차례
 *   possible: 묻는 것의 답이 하나로 정해지는가(아무도 모르는 판, 보이는 것과 대답만으로 정해지지 않는 판은 false)
 *   length: 판이 끝난 뒤 보여 줄 물음의 수(모두 알게 되었거나 대답이 되풀이되기 시작하기 전까지)
 */
export function solve(board) {
  const n = board.hats.length;
  const w = maskOf(board.hats);
  const { start, steps } = playOut(board.shape, n, board.say, w);
  const first = firstKnows(steps, n);
  const anyone = firstAnyone(steps);
  const length = lengthOf(steps, n, board.shape === 'line' ? n : 1);
  const base = { start, steps, first, anyone, length };
  if (board.ask === 'who') return { ...base, possible: anyone.step !== null, answer: anyone.who };
  if (board.ask === 'when') {
    const step = board.who === null ? anyone.step : first[board.who];
    return { ...base, possible: step !== null, answer: step };
  }
  if (board.ask === 'play') {
    const step = first[board.who];
    return { ...base, possible: step !== null, answer: step };
  }
  const candidates = candidatesOf(board);
  const values = new Set(candidates.map((v) => (board.ask === 'count' ? redCount(v) : isRed(v, board.who) ? 1 : 0)));
  const answer = board.ask === 'count' ? redCount(w) : board.hats[board.who];
  return { ...base, possible: values.size === 1, answer, candidates };
}

/**
 * 끝난 뒤 보여 줄 물음의 수: 모두 처음 "알아요"라고 한 물음까지. 끝까지 모르는 친구가 있으면 남은 그림이 마지막으로 줄어든 뒤
 * 한 바퀴(둥글게는 한 번, 줄은 n번)까지 보여 준다(그 뒤로는 같은 대답이 되풀이된다).
 * @param {number} cycle 한 바퀴의 물음 수
 */
export function lengthOf(steps, n, cycle = 1) {
  const first = firstKnows(steps, n);
  if (first.every((step) => step !== null)) return Math.max(...first);
  const known = first.filter((step) => step !== null);
  // 대답이 되풀이되기 시작한 물음까지는 보여 준다(그 뒤로는 같은 대답이다)
  const lastChange = steps.reduce((last, step, index) => (step.removed.length > 0 ? index + 1 : last), 0);
  return Math.max(1, ...known, Math.min(steps.length, lastChange + cycle));
}

export function copyBoard(board) {
  return {
    shape: board.shape,
    hats: board.hats.slice(),
    say: { ...board.say },
    ask: board.ask,
    who: board.who,
    hidden: board.hidden.slice(),
    shown: board.shown,
    people: board.people.slice(),
  };
}

const sayKey = (say) => (say.kind === 'box' ? `box${say.red}-${say.blue}` : say.kind === 'none' ? 'none' : `${say.kind}${say.k}`);
/** 판을 한 줄의 글로(같은 판인지 견줄 때) */
export const boardKey = (board) => [board.shape, board.hats.join(''), sayKey(board.say), board.ask, board.who ?? '-', board.hidden.join(','), board.shown, board.people.join(',')].join(':');
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/**
 * 아이가 한 친구가 되어 대답하는 판(play): 지금까지 shown번 물었을 때 그 친구가 아는가, 안다면 어느 색인가.
 * 아이의 대답이 그 친구가 할 대답과 같을 때만 다음 물음으로 간다(그래서 남은 그림은 실제 그림의 대답으로 따진다).
 * @returns {{knows: boolean, color: number|null, matching: number[]}} matching: 그 친구가 보는 모자가 실제와 같은 남은 그림들
 */
export function playerView(board, shown) {
  const n = board.hats.length;
  const w = maskOf(board.hats);
  const { start, steps } = playOut(board.shape, n, board.say, w);
  const left = shown === 0 ? start : steps[Math.min(shown, steps.length) - 1].left;
  const view = viewMask(board.shape, n, board.who);
  const matching = left.filter((v) => (v & view) === (w & view));
  const colors = new Set(matching.map((v) => (isRed(v, board.who) ? 1 : 0)));
  return { knows: colors.size === 1, color: colors.size === 1 ? [...colors][0] : null, matching };
}

/**
 * 틀린 수나 색을 골랐을 때 하는 말의 재료: 그 값인 그림이 아이가 보는 모자와 처음 알림에 맞는지, 맞는다면 처음 shown번까지의
 * 대답 가운데 몇 번째 물음까지 들으면 그 값인 그림이 모두 지워지는지.
 * @param {object} board
 * @param {number} value count는 빨간 모자 수, color는 1(빨강)이나 0(파랑)
 * @returns {{reason: 'see'|'say'|'step', step: number|null}} see: 보이는 모자와 맞는 그림이 없다(알림과도), step: 그 물음까지 들으면 남지 않는다
 */
export function whyNotValue(board, value) {
  const n = board.hats.length;
  const w = maskOf(board.hats);
  const seen = visibleMask(n, board.hidden);
  const valueOf = (v) => (board.ask === 'count' ? redCount(v) : isRed(v, board.who) ? 1 : 0);
  // 보이는 모자와 맞는 그림(알림을 따지기 전)
  let any = false;
  for (let v = 0; v < 1 << n; v++) if ((v & seen) === (w & seen) && valueOf(v) === value) any = true;
  if (!any) return { reason: 'see', step: null };
  const at = removedAt(board.shape, n, board.say, w);
  const fits = [...at.entries()].filter(([v]) => (v & seen) === (w & seen) && valueOf(v) === value);
  if (fits.length === 0) return { reason: 'say', step: null };
  // 그 값인 그림이 모두 지워지는 물음(그림마다 지워지는 물음 가운데 가장 늦은 것)
  const step = Math.max(...fits.map(([, s]) => (s === null ? Infinity : s)));
  return { reason: 'step', step: Number.isFinite(step) && step <= board.shown ? step : null };
}

/**
 * 아이가 한 친구가 되어 색을 말했는데 그 색이 아닐 때: 그 친구가 보는 모자와 맞으면서 말한 색인 그림이 몇 번째 물음에서 모두 지워졌는지
 * (처음 알림에서 이미 없으면 0)
 */
export function whyNotColor(board, color) {
  const n = board.hats.length;
  const w = maskOf(board.hats);
  const view = viewMask(board.shape, n, board.who);
  const at = removedAt(board.shape, n, board.say, w);
  const fits = [...at.entries()].filter(([v]) => (v & view) === (w & view) && (isRed(v, board.who) ? 1 : 0) === color);
  if (fits.length === 0) return 0;
  return Math.max(...fits.map(([, s]) => (s === null ? Infinity : s)));
}
