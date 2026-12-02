// 가장 나쁜 주머니의 판과 풀이. 순수 함수만 둔다.
// 판: { counts: 색마다 구슬 수(색 2~5가지, 색마다 1~9개), hues: 색마다 물감 번호(0 빨강, 1 파랑, 2 노랑, 3 초록, 4 보라. 서로 다르다),
//       goal: { kind, k, color } }
//   주머니 속은 다 보인다. 눈을 감고 꺼내면 무슨 색이 나올지 모른다. 물음은 "적어도 몇 개를 꺼내면 반드시 …?"이다.
//   kind 'same'  같은 색이 k개(k는 2 이상)
//        'color' 정한 색(color: counts의 자리)이 k개(k는 1 이상)
//        'every' 모든 색이 하나씩
//        'mixed' 서로 다른 색이 둘
// 꺼낸 구슬은 색마다 몇 개인지(drawn: counts와 같은 길이)로 본다. 더 꺼내서 물음대로 되지 않던 것이 될 수는 있어도, 된 것이 안 될 수는 없다.
// 그래서 "반드시"가 되는 가장 적은 수는 "물음대로 되지 않게 꺼낼 수 있는 가장 많은 수" 더하기 1이다.
//   가장 나쁜 뽑기(물음대로 되지 않는 가장 많은 꺼내기)는 물음마다 정해진 꼴이다.
//   same:  색마다 k − 1개씩(그 색이 그만큼 없으면 그 색을 모두). 그다음 하나는 어느 색이든 k개를 채운다
//   color: 다른 색을 모두, 정한 색은 k − 1개. 그다음은 정한 색뿐이다
//   every: 구슬이 가장 적은 색 하나만 빼고 모두. 그다음은 그 색뿐이다
//   mixed: 구슬이 가장 많은 색을 모두. 그다음은 다른 색뿐이다
// 주머니를 다 꺼내도 물음대로 되지 않는 판(같은 색 k개가 될 만큼 있는 색이 없을 때, 정한 색이 k개보다 적을 때)은 "반드시"가 없다(null).
//   그런 판은 사다리에 내지 않는다. 직접 만들기에서 만나면 선생님이 다 꺼내도 안 된다고 말한다.

export const KINDS = ['same', 'color', 'every', 'mixed'];
/** 물감 수, 색 수, 색마다 구슬 수, 주머니의 구슬 수의 범위 */
export const HUES = 5;
export const MIN_COLORS = 2;
export const MAX_COLORS = 5;
export const MAX_PER = 9;
export const MAX_TOTAL = 30;
/** 물음의 k의 위 끝 */
export const MAX_K = 9;

const int = (value) => Number.isInteger(value);

export const totalOf = (counts) => counts.reduce((sum, value) => sum + value, 0);

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  const { counts, hues, goal } = board;
  if (!Array.isArray(counts) || counts.length < MIN_COLORS || counts.length > MAX_COLORS) return 'counts';
  if (!counts.every((value) => int(value) && value >= 1 && value <= MAX_PER)) return 'counts';
  if (totalOf(counts) > MAX_TOTAL) return 'total';
  if (!Array.isArray(hues) || hues.length !== counts.length || new Set(hues).size !== hues.length) return 'hues';
  if (!hues.every((hue) => int(hue) && hue >= 0 && hue < HUES)) return 'hues';
  if (!goal || typeof goal !== 'object' || !KINDS.includes(goal.kind)) return 'goal';
  if (goal.kind === 'same' && !(int(goal.k) && goal.k >= 2 && goal.k <= MAX_K && goal.color === null)) return 'goal';
  if (goal.kind === 'color' && !(int(goal.k) && goal.k >= 1 && goal.k <= MAX_K && int(goal.color) && goal.color >= 0 && goal.color < counts.length)) return 'goal';
  if ((goal.kind === 'every' || goal.kind === 'mixed') && !(goal.k === null && goal.color === null)) return 'goal';
  return null;
}

export function copyBoard(board) {
  return { counts: board.counts.slice(), hues: board.hues.slice(), goal: { kind: board.goal.kind, k: board.goal.k ?? null, color: board.goal.color ?? null } };
}

/** 판을 한 줄의 글로(같은 판인지 견주고, 적어 둘 때 쓴다) */
export function boardKey(board) {
  const { kind, k, color } = board.goal;
  return `${board.counts.join(',')}/${board.hues.join(',')}/${kind}${k === null ? '' : k}${color === null ? '' : `@${color}`}`;
}

// ---- 물음대로 되었는가 ----

/** 색마다 꺼낸 수(drawn)가 물음대로인가 */
export function isMet(goal, drawn) {
  if (goal.kind === 'same') return drawn.some((value) => value >= goal.k);
  if (goal.kind === 'color') return drawn[goal.color] >= goal.k;
  if (goal.kind === 'every') return drawn.every((value) => value >= 1);
  return drawn.filter((value) => value >= 1).length >= 2;
}

/** 꺼낸 차례(색의 자리들)를 색마다 꺼낸 수로 */
export function tally(colors, sequence) {
  const drawn = new Array(colors).fill(0);
  for (const slot of sequence) drawn[slot] += 1;
  return drawn;
}

/** 꺼낸 차례에서 물음대로 된 때(1부터). 끝까지 안 되면 null */
export function metAt(board, sequence) {
  const drawn = new Array(board.counts.length).fill(0);
  for (let index = 0; index < sequence.length; index++) {
    drawn[sequence[index]] += 1;
    if (isMet(board.goal, drawn)) return index + 1;
  }
  return null;
}

/** 꺼낸 차례가 주머니에서 꺼낼 수 있는 것인가(색마다 있는 만큼만) */
export function canDraw(board, sequence) {
  if (!Array.isArray(sequence) || !sequence.every((slot) => int(slot) && slot >= 0 && slot < board.counts.length)) return false;
  const drawn = tally(board.counts.length, sequence);
  return drawn.every((value, slot) => value <= board.counts[slot]);
}

// ---- 가장 나쁜 뽑기 ----

/** 가장 적은 색의 자리(같으면 앞의 것), 가장 많은 색의 자리(같으면 앞의 것) */
const leastSlot = (counts) => counts.indexOf(Math.min(...counts));
const mostSlot = (counts) => counts.indexOf(Math.max(...counts));

/**
 * 물음대로 되지 않는 가장 많은 꺼내기(색마다 꺼낸 수).
 * 주머니를 다 꺼내도 되지 않으면 주머니 전부다.
 */
export function worstTally(board) {
  const { counts, goal } = board;
  if (goal.kind === 'same') return counts.map((value) => Math.min(value, goal.k - 1));
  if (goal.kind === 'color') return counts.map((value, slot) => (slot === goal.color ? Math.min(value, goal.k - 1) : value));
  if (goal.kind === 'every') {
    const skip = leastSlot(counts);
    return counts.map((value, slot) => (slot === skip ? 0 : value));
  }
  const keep = mostSlot(counts);
  return counts.map((value, slot) => (slot === keep ? value : 0));
}

/** 적어도 몇 개를 꺼내면 반드시 물음대로 되는가. 주머니를 다 꺼내도 물음대로가 아니면 null */
export function needOf(board) {
  const worst = worstTally(board);
  const size = totalOf(worst);
  return size >= totalOf(board.counts) ? null : size + 1;
}

/**
 * 가장 나쁜 뽑기를 꺼내는 차례(색의 자리들). 색을 번갈아 꺼내서 한 색이 몰리지 않게 늘어놓는다.
 * 정한 색이 있으면 그 색은 맨 뒤에 둔다(다른 색이 먼저 다 나온다).
 */
export function worstOrder(board) {
  const want = worstTally(board).slice();
  const order = [];
  const named = board.goal.kind === 'color' ? board.goal.color : null;
  const turnOf = (slots) => {
    while (slots.some((slot) => want[slot] > 0)) {
      for (const slot of slots) {
        if (want[slot] === 0) continue;
        order.push(slot);
        want[slot] -= 1;
      }
    }
  };
  const all = board.counts.map((_, slot) => slot);
  turnOf(all.filter((slot) => slot !== named));
  if (named !== null) turnOf([named]);
  return order;
}

/** 가장 나쁜 뽑기 뒤에 주머니에 남은 색들(그다음 하나로 나올 수 있는 색). 어느 것이 나와도 물음대로 된다 */
export function nextSlots(board) {
  const worst = worstTally(board);
  return board.counts.map((_, slot) => slot).filter((slot) => board.counts[slot] > worst[slot]);
}

/**
 * 선생님이 n개를 가장 운이 나쁘게 꺼내는 차례. 가장 나쁜 뽑기를 먼저 꺼내고,
 * 더 꺼내야 하면 남은 구슬이 많은 색부터 번갈아 꺼낸다(무엇을 꺼내도 이미 물음대로다).
 */
export function drawFor(board, n) {
  const order = worstOrder(board);
  if (n <= order.length) return order.slice(0, n);
  const taken = tally(board.counts.length, order);
  const left = board.counts.map((value, slot) => value - taken[slot]);
  const more = [];
  while (order.length + more.length < n && left.some((value) => value > 0)) {
    const slot = mostSlot(left);
    more.push(slot);
    left[slot] -= 1;
  }
  return [...order, ...more];
}

/**
 * 아이가 넣은 수 n을 선생님이 꺼내 본 결과.
 *   'over'  주머니에 그만큼 구슬이 없다
 *   'short' n개를 가장 나쁘게 꺼내면 물음대로 되지 않는다
 *   'exact' n개면 반드시 되고, n − 1개로는 안 될 수 있다
 *   'more'  n개면 반드시 되지만, 더 적어도 반드시 된다
 *   'never' 주머니를 다 꺼내도 물음대로가 아니다(n이 주머니 안의 수일 때)
 */
export function judge(board, n) {
  if (!int(n) || n < 1) return 'none';
  if (n > totalOf(board.counts)) return 'over';
  const need = needOf(board);
  if (need === null || n < need) return need === null ? 'never' : 'short';
  return n === need ? 'exact' : 'more';
}

/** 풀이: 가장 적은 수, 가장 나쁜 뽑기의 차례, 그다음에 나올 수 있는 색 */
export function solve(board) {
  const need = needOf(board);
  return {
    possible: need !== null,
    min: need,
    total: totalOf(board.counts),
    worst: worstOrder(board),
    next: need === null ? [] : nextSlots(board),
  };
}
