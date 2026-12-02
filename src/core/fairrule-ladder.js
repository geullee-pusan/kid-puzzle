// 공평한 규칙 만들기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판은 아래의 판 모음에서 고른다(첫 바퀴는 적힌 차례, 그다음 바퀴부터는 바퀴마다 섞는다).
// 모든 판은 풀이 프로그램(src/core/fairrule.js의 solve)으로 되는지 안 되는지 확인한 것만 낸다(테스트가 판 모음을 하나하나 다시 따진다).
// 안 되는 판이 섞이는 단계(3, 4단계)에서는 셋에 하나다. 안 되는 판의 까닭은 판에 보이는 수다:
//   칸을 몫의 수만큼 돌아가며 놓으면 남는 칸이 있다("한 칸씩 돌아가며 놓기"를 켜면 보인다), 또는 한 값의 칸이 한 색이 받을 칸보다 많다.
//   모두 따져 봐야만 아는 판(pack)은 내지 않는다.
import { MAX_COLOURS, MIN_COLOURS, SPIN_MAX, SPIN_MIN, cellCount, checkBoard, copyBoard, isSpin, sameBoard, shareTotal, solve, spinCount } from './fairrule.js';
import { createRng, randInt, seedFrom } from './rng.js';

/** 판 하나: 던지는 것, 색의 수, 첫째 색의 몫, 값으로 나눠 주기, 다시 하기 */
const B = (device, k, { m = 1, sums = false, reroll = false } = {}) => ({ device, shares: [m, ...new Array(k - 1).fill(1)], sums, reroll });
const R = (device, k) => B(device, k, { reroll: true });
const S = (device, k) => B(device, k, { sums: true });

/**
 * 사다리.
 *   tag    'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode   'deal'(색에 나눠 주기) | 'table'(큰 표) | 'maybe'(될까요 안 될까요?) | 'twice'(두 배와 합) | 'reroll'(다시 굴리기) | 'make'(직접 만들기)
 *   yes    되는 판, no 안 되는 판(셋에 하나). twice는 홀수 번이 몫이 다른 판(twiceYes, twiceNo), 짝수 번이 값으로 나눠 주는 판(sumsYes, sumsNo)이다
 *
 * 1단계 색에 나눠 주기(주사위 하나, 동전 둘·셋, 돌림판. 첫 판은 주사위 하나를 두 색에), 2단계 큰 표(주사위 둘 36칸, 동전과 주사위 12칸. 첫 판은 36칸을 여섯 색에),
 * 3단계 될까요 안 될까요?(처음 만나는 안 되는 판은 2번, 주사위 하나를 네 색에), 4단계 두 배와 합(빨강이 두 배·세 배를 받는 판과, 합이나 앞면의 수로 나눠 주는 판이 번갈아),
 * 5단계 다시 굴리기(다시 하는 칸을 가장 적게 써서 공평하게. 기록 깨기. 첫 판은 주사위 하나를 네 색에), 6단계 직접 만들기.
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'deal', yes: [B('die', 2), B('coin2', 2), B('die', 3), B('coin3', 2), B('spin4', 2), B('spin6', 3), B('coin2', 4), B('coin3', 4), B('spin8', 2), B('spin9', 3), B('spin10', 5), B('spin6', 2)] },
  { level: 2, tag: 'basic', mode: 'table', yes: [B('dice', 6), B('coindie', 3), B('dice', 3), B('coindie', 4), B('dice', 4), B('coindie', 6), B('dice', 2), B('coindie', 2)] },
  {
    level: 3,
    tag: 'applied',
    mode: 'maybe',
    yes: [B('spin8', 4), B('die', 3), B('coindie', 4), B('dice', 4), B('spin10', 5), B('coin3', 4), B('coindie', 6), B('dice', 6), B('spin9', 3)],
    no: [B('die', 4), B('die', 5), B('coindie', 5), B('spin8', 3), B('coin3', 3), B('dice', 5), B('spin10', 4), B('spin9', 2), B('spin7', 2)],
  },
  {
    level: 4,
    tag: 'applied',
    mode: 'twice',
    twiceYes: [B('die', 2, { m: 2 }), B('coindie', 3, { m: 2 }), B('dice', 2, { m: 2 }), B('coin3', 2, { m: 3 }), B('spin8', 2, { m: 3 }), B('coindie', 2, { m: 3 }), B('spin10', 3, { m: 3 }), B('die', 5, { m: 2 }), B('dice', 5, { m: 2 })],
    twiceNo: [B('die', 3, { m: 2 }), B('coin2', 2, { m: 2 }), B('dice', 4, { m: 2 }), B('spin8', 2, { m: 2 }), B('coindie', 4, { m: 2 }), B('spin10', 2, { m: 3 })],
    sumsYes: [S('dice', 2), S('coin3', 2), S('dice', 3), S('coin2', 2), S('dice', 4), S('dice', 6)],
    sumsNo: [S('coin2', 4), S('dice', 5), S('coin3', 4), S('coin3', 3)],
  },
  { level: 5, tag: 'challenge', mode: 'reroll', yes: [R('die', 4), R('die', 5), R('coin3', 3), R('dice', 5), R('coindie', 5), R('spin10', 4), R('spin7', 3), R('spin8', 3), R('coin3', 5), R('spin9', 4), R('spin10', 3), R('spin5', 2)] },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 안 되는 판의 자리인가: 셋에 하나(번호를 3으로 나눈 나머지가 1인 차례) */
const noAt = (index) => index % 3 === 1;

/** 목록의 index번째(첫 바퀴는 적힌 차례, 그다음 바퀴부터는 바퀴마다 섞는다) */
function nth(list, index, tag) {
  const count = list.length;
  const lap = Math.floor(index / count);
  const at = index % count;
  if (lap === 0) return list[at];
  const items = list.slice();
  const rng = createRng(seedFrom('fairrule-lap', tag, lap));
  for (let i = items.length - 1; i > 0; i--) {
    const other = randInt(rng, 0, i);
    [items[i], items[other]] = [items[other], items[i]];
  }
  return items[at];
}

/** 그 판 번호의 판이 안 되는 판의 자리인가 */
export function impossibleAt(rung, seed) {
  if (rung.mode === 'maybe') return noAt(seed - 1);
  // 몫이 다른 판은 3, 9, 15 …번, 값으로 나눠 주는 판은 6, 12, 18 …번(연달아 나오지 않게 비켜 둔다)
  if (rung.mode === 'twice') return seed % 2 === 1 ? noAt((seed - 1) / 2) : (seed / 2 - 1) % 3 === 2;
  return false;
}

/** 판 번호 → 판 */
function boardAt(rung, seed) {
  const pickOf = () => {
    if (rung.mode === 'maybe') {
      // 안 되는 판은 2, 5, 8 …번. 되는 판은 그 사이의 번호를 차례로 센다
      if (impossibleAt(rung, seed)) return nth(rung.no, (seed - 2) / 3, `${rung.level}|no`);
      return nth(rung.yes, seed - 1 - Math.floor(seed / 3), `${rung.level}|yes`);
    }
    if (rung.mode === 'twice') {
      const ratio = seed % 2 === 1;
      const index = ratio ? (seed - 1) / 2 : seed / 2 - 1;
      const [yes, no, name] = ratio ? [rung.twiceYes, rung.twiceNo, 'twice'] : [rung.sumsYes, rung.sumsNo, 'sums'];
      const shift = ratio ? 1 : 2;
      if (index % 3 === shift) return nth(no, (index - shift) / 3, `${rung.level}|${name}|no`);
      return nth(yes, index - Math.floor((index + 3 - shift) / 3), `${rung.level}|${name}|yes`);
    }
    return nth(rung.yes, seed - 1, `${rung.level}`);
  };
  const board = copyBoard(pickOf());
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${rung.level}단계 ${seed}번`);
  return board;
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 1번 판(주사위 하나를 두 색에)을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level: number, seed: number, small: boolean, board: object}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  return { level, seed, small: shrink, board: boardAt(rung, shrink ? 1 : seed) };
}

/** 다음 판 번호. 방금 한 판과 같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const before = boardAt(rung, seed);
  let next = seed + 1;
  while (sameBoard(boardAt(rung, next), before)) next += 1;
  return next;
}

/** 모든 판 모음(테스트가 하나하나 따진다) */
export function allBoards(rung) {
  return ['yes', 'no', 'twiceYes', 'twiceNo', 'sumsYes', 'sumsNo'].flatMap((key) => (rung[key] ?? []).map((board) => ({ board: copyBoard(board), expect: key.toLowerCase().endsWith('no') ? 'no' : 'yes' })));
}

// ---- 더 작은 판: 색을 하나 줄이거나, 칸이 더 적은 것으로 ----

/** 칸이 더 적은 것들(앞의 것부터) */
export function smallerDevices(device) {
  if (isSpin(device)) {
    const n = spinCount(device);
    return [n - 1, n - 2].filter((m) => m >= SPIN_MIN && m <= SPIN_MAX).map((m) => `spin${m}`);
  }
  return { dice: ['coindie', 'die'], coindie: ['die', 'coin3'], coin3: ['coin2'], die: ['coin2'], coin2: [] }[device];
}

/**
 * 더 작은 판들: 같은 것에서 색을 하나 줄인 판(빨강의 몫은 그대로), 칸이 더 적은 것에 같은 색과 몫.
 *   yes: 되는 판, no: 안 되는 판(원래 판이 안 되는 판일 때만 쓴다)
 * 값으로 나눠 주는 판은 값으로 나눠 줄 수 있는 것만, 다시 하기를 쓰는 판은 다시 하는 칸이 하나 이상 있어야 하는 판만 낸다.
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const total = cellCount(board.device);
  const candidates = [];
  if (board.shares.length > MIN_COLOURS) candidates.push({ ...copyBoard(board), shares: board.shares.slice(0, -1) });
  for (const device of smallerDevices(board.device)) candidates.push({ ...copyBoard(board), device });
  const yes = [];
  const no = [];
  const seen = new Set();
  for (const small of candidates) {
    if (checkBoard(small) !== null || small.shares.length > MAX_COLOURS) continue;
    if (cellCount(small.device) > total || (cellCount(small.device) === total && small.shares.length === board.shares.length)) continue;
    // 한 몫에 한 칸도 안 돌아가는 판은 작은 판으로 내지 않는다
    if (cellCount(small.device) < shareTotal(small.shares)) continue;
    const key = JSON.stringify(small);
    if (seen.has(key)) continue;
    seen.add(key);
    const found = solve(small);
    if (small.reroll && found.fewest < 1) continue;
    (found.possible ? yes : no).push(small);
  }
  return { yes, no };
}
