// 문지기와 문의 판과 풀이. 순수 함수만 둔다.
// 복도에 1번부터 n번까지 문이 한 줄로 있고, 처음에는 모두 닫혀 있다.
// 문지기 k는 k번, 2k번, 3k번, … 문을 차례로 만진다. 만질 때마다 열린 문은 닫히고 닫힌 문은 열린다.
// 그래서 문이 열려 있는지는 그 문을 만진 문지기의 수가 홀수인지로 정해진다.
//
// 판의 꼴: { kind, n, keep, upto, door, guess }
//   kind   'walk'(아이가 문지기가 되어 문을 누르거나 문지기를 보낸다)
//          | 'odd'(문지기가 모두 지나갔고 문은 가려져 있다. 문 아래 금을 보고 열린 문을 고른다)
//          | 'who'(문 하나를 만지는 문지기를 모두 고른다)
//          | 'lock'(문지기가 지나가기 전에 열린 문의 수를 자물쇠에 넣는다)
//   n      문의 수(2~100). 'who'에서는 고른 문의 번호와 같다(그 문까지만 본다)
//   keep   걷는 문지기: 'all'(모두) | 'upto'(1번부터 upto번까지) | 'odd'(홀수 번만) | 'even'(짝수 번만)
//   upto   keep이 'upto'일 때 마지막 문지기의 번호(1~n). 다른 때는 0
//   door   'who'에서 고른 문의 번호(= n). 다른 판은 0
//   guess  'walk'에서 문지기를 보내기 전에 열릴 문을 먼저 짐작하는가
//
// 풀이 프로그램이 정확히 아는 것: 문마다 만진 횟수(문지기를 하나씩 걸어 보게 해서 센다), 열린 문, 문 하나를 만지는 문지기와 그 짝,
// 아이가 한 일을 처음부터 다시 해 본 모습(replayWalk). 테스트는 나누어 보는 다른 방법(tests/helpers/brute-doors.js)으로 다시 센다.

export const MIN_DOORS = 2;
export const MAX_DOORS = 100;
/** 문 하나하나를 그리는 복도(문 아래에 금을 긋는다)의 문 수의 위 끝. 더 많으면 작은 문 칸으로 그린다 */
export const ROW_MAX = 30;
export const KINDS = ['walk', 'odd', 'who', 'lock'];
export const KEEPS = ['all', 'upto', 'odd', 'even'];

const isInt = (value) => Number.isInteger(value);

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭(개발자용 글) */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return '판이 없어요';
  const { kind, n, keep, upto, door, guess } = board;
  if (!KINDS.includes(kind)) return `판의 종류가 맞지 않아요: ${kind}`;
  if (!isInt(n) || n < MIN_DOORS || n > MAX_DOORS) return `문의 수가 범위 밖이에요: ${n}`;
  if (!KEEPS.includes(keep)) return `문지기가 맞지 않아요: ${keep}`;
  if (keep === 'upto' ? !(isInt(upto) && upto >= 1 && upto <= n) : upto !== 0) return '마지막 문지기가 맞지 않아요';
  if (kind === 'who' ? door !== n || keep !== 'all' : door !== 0) return '고른 문이 맞지 않아요';
  if (typeof guess !== 'boolean' || (guess && kind !== 'walk')) return '짐작이 맞지 않아요';
  if ((kind === 'walk' || kind === 'odd') && n > ROW_MAX) return '문 하나하나를 누르는 판은 문이 서른 개까지예요';
  if (kind === 'odd' && keep !== 'all') return '가린 판은 모든 문지기가 걸어요';
  return null;
}

export const copyBoard = (board) => ({ kind: board.kind, n: board.n, keep: board.keep, upto: board.upto, door: board.door, guess: board.guess });
export const sameBoard = (a, b) => a.kind === b.kind && a.n === b.n && a.keep === b.keep && a.upto === b.upto && a.door === b.door && a.guess === b.guess;
export const boardKey = (board) => `${board.kind}:${board.n}:${board.keep}:${board.upto}:${board.door}:${board.guess ? 1 : 0}`;

/** 문지기 k가 걷는가 */
export function walks(board, k) {
  if (!isInt(k) || k < 1 || k > board.n) return false;
  if (board.keep === 'upto') return k <= board.upto;
  if (board.keep === 'odd') return k % 2 === 1;
  if (board.keep === 'even') return k % 2 === 0;
  return true;
}

/** 걷는 문지기들(차례대로). 문지기 n보다 큰 문지기는 만질 문이 없어서 넣지 않는다 */
export function keepersOf(board) {
  return Array.from({ length: board.n }, (_, at) => at + 1).filter((k) => walks(board, k));
}

/** 문지기 k가 만지는 문들(n번까지) */
export function stopsOf(k, n) {
  const stops = [];
  for (let door = k; door <= n; door += k) stops.push(door);
  return stops;
}

/**
 * 문마다 만진 횟수: 문지기를 하나씩 걸어 보게 해서 센다. counts[d]가 d번 문의 횟수다(counts[0]은 쓰지 않는다).
 * @param {object} board
 * @param {number} upTo 앞에서부터 몇 명의 문지기까지 걷게 할지(없으면 모두)
 */
export function countsOf(board, upTo = Infinity) {
  const counts = new Array(board.n + 1).fill(0);
  keepersOf(board).slice(0, upTo).forEach((k) => {
    for (const door of stopsOf(k, board.n)) counts[door] += 1;
  });
  return counts;
}

/** 열린 문들(만진 횟수가 홀수인 문) */
export function openDoors(board) {
  const counts = countsOf(board);
  return Array.from({ length: board.n }, (_, at) => at + 1).filter((door) => counts[door] % 2 === 1);
}

/** 문 하나를 만지는 문지기들(차례대로). 이 판에서 걷는 문지기만 */
export function touchersOf(board, door) {
  return keepersOf(board).filter((k) => door % k === 0);
}

/**
 * "짝 지어 보기": 문 하나를 만지는 문지기를 짝으로 묶는다. a번과 b번은 a × b가 문 번호일 때 짝이다.
 *   pairs   [a, b](a < b, 둘 다 들어 있다)
 *   alone   a × a가 문 번호인 문지기(들어 있으면). 없으면 null
 *   waiting 들어 있지만 짝이 아직 들어 있지 않은 문지기와 그 짝 [a, b]
 * @param {number} door 문 번호
 * @param {number[]} keepers 넣을 문지기들(그 문을 만지는 문지기여야 한다)
 */
export function pairsOf(door, keepers) {
  const set = new Set(keepers);
  const pairs = [];
  const waiting = [];
  let alone = null;
  for (const a of [...set].sort((x, y) => x - y)) {
    if (door % a !== 0) continue;
    const b = door / a;
    if (a === b) alone = a;
    else if (set.has(b)) {
      if (a < b) pairs.push([a, b]);
    } else waiting.push([a, b]);
  }
  return { pairs, alone, waiting };
}

// ---- 문지기가 되어 걷는 판(walk)의 다시 해 보기 ----
// 한 일(trail)의 꼴:
//   { mark: d }  짐작하는 동안 d번 문에 "열릴 것 같아요" 표시를 하거나 지운다(guess 판)
//   'start'      짐작을 마치고 문지기를 보낼 차례로 넘어간다(guess 판)
//   { tap: d }   지금 문지기가 되어 d번 문을 만진다(그 문지기가 만지는 문이고 아직 만지지 않은 문이어야 한다)
//   'walk'       지금 문지기를 보낸다(남은 문을 모두 만지고 지나간다)
//   'all'        남은 문지기를 모두 보낸다

/**
 * 아이가 한 일을 처음부터 다시 해 본다.
 * @returns {{ ok: boolean, phase: 'guess'|'walk'|'done', marks: number[], at: number, keeper: number|null, tapped: number[], counts: number[], last: object|null }}
 *   at      지금 걷는 문지기가 몇 번째인가(0부터). 모두 지나갔으면 문지기의 수
 *   keeper  지금 걷는 문지기의 번호(없으면 null)
 *   tapped  지금 문지기가 이미 만진 문들
 *   counts  문마다 지금까지 만진 횟수
 *   last    마지막 일이 바꾼 것 { kind: 'tap'|'walk'|'all', before: counts, keepers: [문지기], doors: [[문지기, 문], …] }(그리기에 쓴다)
 */
export function replayWalk(board, trail) {
  const keepers = keepersOf(board);
  const counts = new Array(board.n + 1).fill(0);
  const marks = new Set();
  let phase = board.guess ? 'guess' : 'walk';
  let at = 0;
  let tapped = new Set();
  let last = null;
  const fail = () => ({ ok: false, phase, marks: [...marks], at, keeper: keepers[at] ?? null, tapped: [...tapped], counts, last });
  const touch = (k, door, moves) => {
    counts[door] += 1;
    moves.push([k, door]);
  };
  const finishKeeper = () => {
    at += 1;
    tapped = new Set();
    if (at >= keepers.length) phase = 'done';
  };
  if (keepers.length === 0) phase = board.guess ? 'guess' : 'done';
  if (!Array.isArray(trail)) return fail();
  for (const step of trail) {
    if (phase === 'guess') {
      if (step === 'start') {
        phase = keepers.length === 0 ? 'done' : 'walk';
        last = null;
        continue;
      }
      if (!step || typeof step !== 'object' || !isInt(step.mark) || step.mark < 1 || step.mark > board.n) return fail();
      if (marks.has(step.mark)) marks.delete(step.mark);
      else marks.add(step.mark);
      last = null;
      continue;
    }
    if (phase !== 'walk') return fail();
    const k = keepers[at];
    const before = counts.slice();
    const moves = [];
    if (step === 'walk' || step === 'all') {
      const until = step === 'all' ? keepers.length : at + 1;
      const walked = [];
      while (at < until) {
        const keeper = keepers[at];
        walked.push(keeper);
        for (const door of stopsOf(keeper, board.n)) if (!tapped.has(door)) touch(keeper, door, moves);
        finishKeeper();
      }
      last = { kind: step, before, keepers: walked, doors: moves };
      continue;
    }
    if (!step || typeof step !== 'object' || !isInt(step.tap)) return fail();
    const door = step.tap;
    if (door < 1 || door > board.n || door % k !== 0 || tapped.has(door)) return fail();
    tapped.add(door);
    touch(k, door, moves);
    last = { kind: 'tap', before, keepers: [k], doors: moves };
    if (tapped.size === stopsOf(k, board.n).length) finishKeeper();
  }
  return { ok: true, phase, marks: [...marks].sort((a, b) => a - b), at, keeper: phase === 'walk' ? keepers[at] : null, tapped: [...tapped].sort((a, b) => a - b), counts, last };
}

/**
 * 가린 판(odd)의 다시 해 보기: { mark: d }마다 d번 문에 깃발을 꽂거나 뺀다.
 * @returns {{ ok: boolean, marks: number[] }}
 */
export function replayMarks(board, trail) {
  const marks = new Set();
  if (!Array.isArray(trail)) return { ok: false, marks: [] };
  for (const step of trail) {
    if (!step || typeof step !== 'object' || !isInt(step.mark) || step.mark < 1 || step.mark > board.n) return { ok: false, marks: [...marks] };
    if (marks.has(step.mark)) marks.delete(step.mark);
    else marks.add(step.mark);
  }
  return { ok: true, marks: [...marks].sort((a, b) => a - b) };
}

/**
 * 이 문은 누가 만질까요?(who)의 다시 해 보기: { keeper: k }마다 찾은 문지기에 넣는다. 그 문을 만지는 문지기이고 처음 찾은 것이어야 한다.
 * @returns {{ ok: boolean, found: number[] }}
 */
export function replayFound(board, trail) {
  const found = [];
  if (!Array.isArray(trail)) return { ok: false, found };
  for (const step of trail) {
    if (!step || typeof step !== 'object' || !isInt(step.keeper) || step.keeper < 1 || step.keeper > board.door || board.door % step.keeper !== 0 || found.includes(step.keeper)) return { ok: false, found };
    found.push(step.keeper);
  }
  return { ok: true, found };
}

/** 문지기 k가 만지는 문을 door번 문에 닿거나 넘을 때까지(이 문을 만지는지 보여 줄 때 쓴다) */
export function stopsUntil(k, door) {
  const stops = [];
  for (let at = k; ; at += k) {
    stops.push(at);
    if (at >= door) return stops;
  }
}

/**
 * 문 하나를 문지기가 되어 눌렀을 때 받지 않는 까닭. 받으면 null.
 *   'other'   지금 문지기가 만지는 문이 아니다
 *   'again'   지금 문지기가 이미 만졌다
 */
export function tapFact(board, state, door) {
  if (state.phase !== 'walk' || state.keeper === null) return 'other';
  if (door % state.keeper !== 0) return 'other';
  if (state.tapped.includes(door)) return 'again';
  return null;
}

/**
 * 판의 풀이.
 *   open    열린 문들(문지기가 모두 지나간 뒤)
 *   count   열린 문의 수
 *   touchers 'who' 판에서 그 문을 만지는 문지기들
 */
export function solve(board) {
  const open = openDoors(board);
  const solution = { possible: true, open, count: open.length };
  if (board.kind === 'who') solution.touchers = touchersOf(board, board.door);
  return solution;
}

/** 수를 쉼표로 이은 글(화면에 쓴다): "1, 4, 9" */
export const listText = (numbers) => numbers.join(', ');
