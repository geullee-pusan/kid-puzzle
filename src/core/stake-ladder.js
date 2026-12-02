// 끊긴 내기 나누기의 사다리(단계)와 판 내기, 직접 만들기의 판과 선생님의 말, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 단계마다 판의 값(먼저 이기는 판 수, 그만둔 자리, 사탕 수, 동전이나 주사위)을 아래 모음에서 차례로 고르고,
// 시드는 시드 난수로 고른다(src/core/stake.js의 pickSeed). 컴퓨터의 첫 1,000번이 셈에 가까운 시드다(테스트가 본다).
// 사탕 수는 경우의 수대로 꼭 맞게 나누어지는 수만 쓴다(테스트가 본다).
import { DIE_MINES, LIMITS, MANY, byWinsOf, checkBoard, fairOf, layOf, nearestOf, needsOf, pickSeed, restOf, sameBoard, tally, waysOf } from './stake.js';
import { createRng, randInt, seedFrom } from './rng.js';

/** 판의 값: [먼저 이기는 판 수, 가온이 이긴 판, 나래가 이긴 판, 사탕 수] (동전) */
const coin = ([goal, a, b, prize]) => ({ goal, a, b, prize, sides: 2, mine: 1 });
/** 판의 값: [먼저 이기는 판 수, 가온이 이긴 판, 나래가 이긴 판, 사탕 수, 가온이 이기는 눈의 수] (주사위) */
const die = ([goal, a, b, prize, mine]) => ({ goal, a, b, prize, sides: 6, mine });

/** 1단계 한 판 더 이기면: 한 사람은 한 판만 더 이기면 되고, 다른 사람은 한두 판. 첫 판은 먼저 2판 이기기의 1 대 0(4가지 가운데 3가지) */
export const ONE_SETS = [
  [2, 1, 0, 12],
  [3, 1, 2, 8],
  [2, 1, 1, 12],
  [4, 3, 2, 12],
  [3, 2, 2, 16],
  [5, 3, 4, 16],
].map(coin);
/** 2단계 두세 판 남은 내기: 끝까지 다 던지면 2~4판(4~16줄) */
export const FEW_SETS = [
  [3, 2, 0, 16],
  [3, 1, 0, 16],
  [3, 1, 1, 12],
  [4, 2, 3, 16],
  [3, 0, 2, 24],
  [4, 3, 1, 24],
  [3, 0, 1, 16],
].map(coin);
/** 3단계 이긴 판 수대로?: 이긴 판 수대로 나눈 것과 경우의 수대로 나눈 것이 다르고, 둘 다 꼭 맞게 나누어지는 판 */
export const WINS_SETS = [
  [3, 2, 1, 12],
  [3, 1, 0, 16],
  [4, 3, 1, 24],
  [3, 1, 2, 12],
  [5, 4, 3, 28],
  [5, 3, 1, 16],
  [4, 3, 2, 20],
].map(coin);
/** 4단계 긴 내기: 먼저 5~7판. 첫 판은 먼저 7판 이기기의 6 대 4 */
export const LONG_SETS = [
  [7, 6, 4, 24],
  [5, 3, 2, 16],
  [5, 2, 1, 32],
  [6, 3, 4, 16],
  [7, 5, 3, 32],
  [6, 5, 2, 32],
  [7, 4, 4, 12],
].map(coin);
/** 5단계 주사위로 정하면: 1~4(또는 1~2)가 나오면 가온이 그 판을 이긴다. 남은 판이 2판까지라 36칸에 늘어놓을 수 있다 */
export const DIE_SETS = [
  [2, 1, 0, 18, 4],
  [2, 0, 1, 18, 4],
  [2, 1, 1, 12, 4],
  [3, 2, 1, 18, 2],
  [3, 1, 2, 18, 4],
  [3, 2, 2, 12, 2],
].map(die);
/** 수준 맞추기의 작은 판: 먼저 2판 이기기의 1 대 1(한 판만 하면 끝난다) */
export const SMALL_FIRST = coin([2, 1, 1, 12]);

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  'one'(한 판 더 이기면) | 'few'(두세 판 남은 내기) | 'wins'(이긴 판 수대로?) | 'long'(긴 내기) | 'die'(주사위로 정하면) | 'make'(직접 만들기)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'one' },
  { level: 2, tag: 'basic', mode: 'few' },
  { level: 3, tag: 'applied', mode: 'wins' },
  { level: 4, tag: 'applied', mode: 'long' },
  { level: 5, tag: 'challenge', mode: 'die' },
  { level: 6, tag: 'challenge', mode: 'make' },
];
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

const SETS = { one: ONE_SETS, few: FEW_SETS, wins: WINS_SETS, long: LONG_SETS, die: DIE_SETS };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 판 번호 → 판의 값: 첫 바퀴는 적힌 차례, 그다음 바퀴부터는 바퀴마다 섞는다 */
function valuesAt(rung, seed) {
  const list = SETS[rung.mode];
  const lap = Math.floor((seed - 1) / list.length);
  const at = (seed - 1) % list.length;
  if (lap === 0) return list[at];
  const items = list.slice();
  const rng = createRng(seedFrom('stake-lap', rung.level, lap));
  for (let index = items.length - 1; index > 0; index--) {
    const other = randInt(rng, 0, index);
    [items[index], items[other]] = [items[other], items[index]];
  }
  return items[at];
}

/** 판의 값과 시드를 고르는 글자로 판을 만든다 */
export function boardOf(kind, values, key) {
  const shape = { kind, ...values, seed: 0 };
  return { ...shape, seed: pickSeed(shape, key) };
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 한 판만 하면 끝나는 판을 낸다(수준 맞추기에서 쓴다)
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const values = shrink ? SMALL_FIRST : valuesAt(rung, seed);
  const board = boardOf(rung.mode, values, `${level}|${seed}|${shrink ? 'small' : ''}`);
  if (checkBoard(board) !== null) throw new Error(`쓸 수 없는 판이에요: ${level}단계 ${seed}번`);
  return { level, seed, small: shrink, board };
}

/** 다음 판 번호. 방금 한 판과 판의 값이 같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const key = (values) => JSON.stringify(values);
  const before = key(valuesAt(rung, seed));
  let next = seed + 1;
  while (key(valuesAt(rung, next)) === before) next += 1;
  return next;
}

// ---- 직접 만들기 ----

/** 판을 정하는 것: 동전, 주사위 1~4면 가온, 주사위 1~2면 가온 */
export const CHANCES = [
  { sides: 2, mine: 1 },
  { sides: 6, mine: DIE_MINES[0] },
  { sides: 6, mine: DIE_MINES[1] },
];
/** 직접 만들기의 처음 값: 먼저 3판 이기기의 2 대 1, 사탕 12개, 동전 */
export const MAKE_FIRST = { goal: 3, a: 2, b: 1, prize: 12, chance: 0 };

/** 직접 만들기: 값으로 판을 만든다. 범위 밖이면 null */
export function madeBoard({ goal, a, b, prize, chance }) {
  const pick = CHANCES[chance];
  if (!pick) return null;
  const board = { kind: 'made', goal, a, b, prize, sides: pick.sides, mine: pick.mine, seed: seedFrom('stake-made', goal, a, b, prize, chance) };
  return checkBoard(board) === null ? board : null;
}

/**
 * 직접 만든 판에 선생님이 하는 말. 말의 차례대로 대본의 열쇠(T.make의 이름)와 채울 값을 낸다. 화면(src/formats/stake.js)과 테스트가 같은 함수를 부른다.
 *   cases / cases-die  남은 판을 끝까지 다 던지는 경우의 수와 저마다 이기는 경우
 *   fair               경우의 수대로 나눈 것(꼭 맞게 나누어질 때)
 *   fair-not / fair-tie 꼭 맞게 나누어지지 않으면 그렇다는 것과 가장 가깝게 나눈 것(꼭 반 개가 남으면 fair-tie)
 *   unit               꼭 맞게 나누어지는 가장 적은 사탕 수와 그때의 나누기(고를 수 있는 사탕 수일 때만)
 *   many               컴퓨터가 끝까지 1,000번 해 본 결과(판의 시드로)
 * @returns {{parts: Array<{key: string, values: object}>, ways: object, fair: object, many: object}}
 */
export function madeAnswer(board) {
  const ways = waysOf(board);
  const fair = fairOf(board);
  const many = tally(board, MANY, board.seed);
  const parts = [];
  parts.push({ key: board.sides === 2 ? 'cases' : 'cases-die', values: { total: ways.cases, k: ways.first, n: ways.second, no: restOf(board) } });
  if (fair.whole) parts.push({ key: 'fair', values: { total: board.prize, k: fair.first, n: fair.second } });
  else {
    const nearest = nearestOf(board);
    parts.push({ key: nearest.tie ? 'fair-tie' : 'fair-not', values: { total: board.prize, k: nearest.first, n: nearest.second } });
    // 꼭 맞게 나누어지는 가장 적은 사탕 수가 직접 만들기에서 고를 수 있는 수면 알려 준다
    if (fair.unit <= LIMITS.maxPrize) parts.push({ key: 'unit', values: { n: fair.unit, k: fair.unitFirst, f: fair.unit - fair.unitFirst } });
  }
  parts.push({ key: 'many', values: { total: MANY, k: many.first, n: many.second } });
  return { parts, ways, fair, many };
}

// ---- 더 작은 판 ----

/** 작은 판의 사탕 수: 줄이나 칸으로 늘어놓는 판은 줄마다 같은 수가 놓이게(경우의 수의 몇 배), 아니면 꼭 맞게 나누어지는 수. 8개 이상에서 가장 적은 것 */
function prizeFor(values) {
  const probe = { ...values, prize: LIMITS.minPrize };
  const base = layOf(probe) === 'table' ? fairOf(probe).unit : waysOf(probe).cases;
  const prize = base * Math.ceil(8 / base);
  return prize <= LIMITS.maxPrize ? prize : fairOf(probe).unit;
}

/** 더 이겨야 하는 판 수로 판의 값을 만든다: 더 많이 남은 사람이 한 판은 이겨 둔 자리 */
function valuesFor(first, second, chance) {
  const goal = Math.max(first, second) + 1;
  const values = { goal, a: goal - first, b: goal - second, ...chance };
  return { ...values, prize: prizeFor(values) };
}

/**
 * 더 작은 판들(남은 판이 더 적은 판). 차례대로 낸다: 더 많이 남은 사람의 판을 하나 줄인 판, 두 사람 모두 하나씩 줄인 판.
 * 동전 판은 같은 종류(직접 만든 판과 긴 내기는 두세 판 남은 내기, 이긴 판 수대로는 이긴 판 수대로 나누어지는 판만), 주사위 판은 같은 주사위로 낸다.
 */
export function smallBoards(board) {
  const { first, second } = needsOf(board);
  const chance = { sides: board.sides, mine: board.mine };
  const pairs = [];
  if (first >= second && first > 1) pairs.push([first - 1, second]);
  if (second > first && second > 1) pairs.push([first, second - 1]);
  if (first > 1 && second > 1) pairs.push([first - 1, second - 1]);
  const kind = board.sides === 6 ? 'die' : board.kind === 'made' || board.kind === 'long' ? 'few' : board.kind;
  const out = [];
  pairs.forEach(([p, q], index) => {
    const values = valuesFor(p, q, chance);
    // 이긴 판 수대로 나누는 판은 그 나누기도 꼭 맞아야 한다. 아니면 두세 판 남은 내기로 낸다
    const use = kind === 'wins' && !byWinsOf({ ...values }).whole ? 'few' : kind;
    const made = boardOf(use, values, `small|${board.seed}|${index}`);
    if (checkBoard(made) === null && !out.some((item) => sameBoard({ ...item, seed: 0 }, { ...made, seed: 0 }))) out.push(made);
  });
  return out;
}
