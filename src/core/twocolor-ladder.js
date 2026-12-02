// 두 색 칠하기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 선의 끝, 동그라미의 자리, 멈춘 선은 시드 난수(rng.js)로 고른다.
//
// 모든 판은 가장 작은 조각에도 반지름 MIN_RADIUS(종이 단위, 화면에서 지름 44픽셀쯤) 동그라미가 들어간다(누를 자리가 넉넉하다).
// 끝에서 끝까지 그은 직선만 있는 판과 직선에 동그라미를 더한 판은 늘 두 색으로 된다(풀이 프로그램으로 확인한 것만 낸다).
// 안 되는 판의 까닭은 판에 보인다: 멈춘 선이 다른 선에 닿은 점에 조각이 셋(또는 다섯) 모인다. "점마다 조각 세기"를 켜면 그 수가 적힌다.
// 안 되는 판이 섞이는 단계(4, 5단계)에서는 여섯 판에 둘(판 번호를 6으로 나눈 나머지가 2와 5)이고, 연달아 나오지 않는다.
//   4단계에서 처음 만나는 안 되는 판(2번)은 가로 직선 하나에 위에서 내려온 선 하나가 멈춘 판(조각 셋)이다.
import { GRID, SHEET_H, SHEET_W, arrange, boardKey, checkBoard, copyBoard, freshInfo, isConvex, isFull, measure, roughRadius, sameBoard, solve } from './twocolor.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag    'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode   'paint'(두 색으로, 직선 2~3개) | 'more'(선이 많은 판, 직선 4~5개) | 'add'(선 하나 더, 기록 깨기)
 *          | 'stops'(멈춘 선, 안 되는 판이 섞인다) | 'big'(동그라미와 많은 선, 안 되는 판이 섞인다) | 'make'(직접 만든다)
 *   lines  끝에서 끝까지 그은 직선의 수 범위, pieces 조각 수 범위
 *   mixesNo 안 되는 판이 섞이는가
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'paint', lines: [2, 3], pieces: [4, 7], mixesNo: false },
  { level: 2, tag: 'basic', mode: 'more', lines: [4, 5], pieces: [8, 16], mixesNo: false },
  { level: 3, tag: 'applied', mode: 'add', lines: [3, 4], pieces: [8, 14], mixesNo: false },
  { level: 4, tag: 'applied', mode: 'stops', lines: [2, 3], pieces: [3, 12], mixesNo: true },
  { level: 5, tag: 'challenge', mode: 'big', lines: [3, 6], pieces: [10, 22], mixesNo: true },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 가장 작은 조각에 들어가야 하는 동그라미의 반지름(종이 단위). 판 그림의 1단위는 화면에서 1.83픽셀쯤이라 지름 44픽셀이 넘는다 */
export const MIN_RADIUS = 12;

/** 판 하나를 만들려고 다시 골라 보는 횟수의 위 끝. 실제로는 넘지 않는다(테스트로 확인한다) */
const MAX_TRIES = 4000;

/** 1단계의 첫 판(곧은 선 둘이 엇갈린 판, 조각 넷), 4단계에서 처음 만나는 안 되는 판 */
const FIRST = { lines: [[0, 60, 240, 120], [100, 0, 140, 180]], rings: [], fresh: null, flip: 0 };
const FIRST_NO = { lines: [[0, 100, 240, 100], [120, 0, 120, 100]], rings: [], fresh: null, flip: 0 };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 그 판 번호가 안 되는 판의 자리인가(안 되는 판이 섞이는 단계에서 여섯 판에 둘) */
export const impossibleAt = (rung, seed) => rung.mixesNo === true && [1, 4].includes((seed - 1) % 6);

/** 한 번 푼 판은 적어 둔다 */
const solved = new Map();
export function solveOnce(board) {
  const key = boardKey(board);
  if (!solved.has(key)) solved.set(key, solve(board));
  return solved.get(key);
}

// ---- 판 만들기 ----

/** 가장자리의 격자점(구석은 빼고) */
const EDGE = (() => {
  const list = [];
  for (let x = GRID; x < SHEET_W; x += GRID) list.push([x, 0], [x, SHEET_H]);
  for (let y = GRID; y < SHEET_H; y += GRID) list.push([0, y], [SHEET_W, y]);
  return list;
})();
const sideOf = ([x, y]) => (y === 0 ? 0 : x === SHEET_W ? 1 : y === SHEET_H ? 2 : 3);
const pick = (rng, list) => list[randInt(rng, 0, list.length - 1)];

/** 서로 다른 변의 두 점을 잇는 직선 */
function randomLine(rng) {
  for (;;) {
    const a = pick(rng, EDGE);
    const b = pick(rng, EDGE);
    if (sideOf(a) !== sideOf(b)) return [a[0], a[1], b[0], b[1]];
  }
}

const gcd = (a, b) => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** 선 위의 정수 자리 가운데 가운데 쪽(4분의 1에서 4분의 3 사이)에 있는 것 */
function innerPoints(line) {
  const [x1, y1, x2, y2] = line;
  const g = gcd(Math.abs(x2 - x1), Math.abs(y2 - y1));
  const list = [];
  for (let k = Math.ceil(g / 4); k <= Math.floor((3 * g) / 4); k++) list.push([x1 + ((x2 - x1) / g) * k, y1 + ((y2 - y1) / g) * k]);
  return list.filter(([x, y]) => x > 0 && y > 0 && x < SHEET_W && y < SHEET_H);
}

/** 판에 멈춘 선을 더하는 것들 */
const FEATURES = {
  /** 가장자리에서 와서 직선 위에서 멈추는 선 하나(멈춘 점에 조각 셋) */
  tee(rng, lines) {
    const host = pick(rng, lines);
    const spots = innerPoints(host);
    if (spots.length === 0) return null;
    const p = pick(rng, spots);
    const b = pick(rng, EDGE);
    return [[b[0], b[1], p[0], p[1]]];
  },
  /** 가장자리에서 와서 직선 위의 한 점에서 함께 멈추는 선 둘(그 점에 조각 넷) */
  vee(rng, lines) {
    const host = pick(rng, lines);
    const spots = innerPoints(host);
    if (spots.length === 0) return null;
    const p = pick(rng, spots);
    const a = pick(rng, EDGE);
    const b = pick(rng, EDGE);
    return [[a[0], a[1], p[0], p[1]], [b[0], b[1], p[0], p[1]]];
  },
  /** 두 직선 사이에 걸친 선(두 끝에 조각 셋씩) */
  bar(rng, lines) {
    if (lines.length < 2) return null;
    const first = pick(rng, lines);
    const second = pick(rng, lines.filter((line) => line !== first));
    const a = innerPoints(first);
    const b = innerPoints(second);
    if (a.length === 0 || b.length === 0) return null;
    const p = pick(rng, a);
    const q = pick(rng, b);
    return [[p[0], p[1], q[0], q[1]]];
  },
  /** 가운데의 작은 네모(네 변이 저마다 선이다. 구석에는 조각 둘) */
  square(rng) {
    const s = pick(rng, [40, 60]);
    const x = randInt(rng, 2, (SHEET_W - s) / GRID - 2) * GRID;
    const y = randInt(rng, 2, (SHEET_H - s) / GRID - 2) * GRID;
    return [
      [x, y, x + s, y],
      [x + s, y, x + s, y + s],
      [x + s, y + s, x, y + s],
      [x, y + s, x, y],
    ];
  },
};

/** 조각이 넉넉하고 조각 수가 범위 안인가 */
function roomy(board, range) {
  const { pieces } = arrange(board);
  if (pieces.length < range[0] || pieces.length > range[1]) return false;
  return roomyPieces(board);
}

/** 가장 작은 조각에도 반지름 MIN_RADIUS 동그라미가 들어가는가 */
export function roomyPieces(board) {
  const { pieces } = arrange(board);
  // 빨리 걸러 낸다: 넓이가 그 동그라미보다 작은 조각, 볼록한 조각은 들어가는 동그라미의 위 끝(2 × 넓이 ÷ 둘레)
  if (pieces.some((piece) => piece.area < Math.PI * MIN_RADIUS * MIN_RADIUS || (isConvex(piece.poly) && roughRadius(piece) < MIN_RADIUS))) return false;
  // 성기게 훑어서 잰 값은 참값보다 많아야 간격의 0.71배 작다
  if (measure(board, 6).some((item) => item.radius + 4.3 < MIN_RADIUS)) return false;
  return measure(board).every((item) => item.radius >= MIN_RADIUS);
}

/** 판 하나를 고를 때까지 다시 뽑는다 */
function draw(make, fits, what) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const board = make();
    if (board === null || checkBoard(board) !== null) continue;
    if (fits(board)) return board;
  }
  throw new Error(`판을 만들지 못했어요: ${what}`);
}

const fullLines = (rng, count) => Array.from({ length: count }, () => randomLine(rng));

/**
 * 가로로 건너는 직선 across개와 세로로 건너는 직선 down개. 끝점을 띠마다 하나씩 골라서 선끼리 너무 붙지 않는다(선이 많아도 조각이 넉넉하다).
 */
function bandLines(rng, across, down) {
  const band = (length, count, at) => {
    const steps = length / GRID - 1;
    const lo = Math.floor((steps * at) / count) + 1;
    const hi = Math.max(lo, Math.floor((steps * (at + 1)) / count));
    return randInt(rng, lo, hi) * GRID;
  };
  const lines = [];
  for (let at = 0; at < across; at++) lines.push([0, band(SHEET_H, across, at), SHEET_W, band(SHEET_H, across, at)]);
  for (let at = 0; at < down; at++) lines.push([band(SHEET_W, down, at), 0, band(SHEET_W, down, at), SHEET_H]);
  return lines;
}
const plain = (lines, rings = []) => ({ lines, rings, fresh: null, flip: 0 });

/** 한 번 만든 판은 적어 둔다(같은 번호는 늘 같은 판이다) */
const made = new Map();
function boardAt(rung, seed) {
  const key = `${rung.level}|${seed}`;
  if (!made.has(key)) {
    if (made.size >= 600) made.clear();
    made.set(key, makeBoard(rung, seed));
  }
  return copyBoard(made.get(key));
}

/** 그 단계의 판 번호로 만드는 판 */
function makeBoard(rung, seed) {
  if (rung.level === 1 && seed === 1) return copyBoard(FIRST);
  if (rung.level === 4 && seed === 2) return copyBoard(FIRST_NO);
  const rng = createRng(seedFrom('twocolor', rung.level, seed));
  const no = impossibleAt(rung, seed);
  const count = () => randInt(rng, rung.lines[0], rung.lines[1]);
  switch (rung.mode) {
    case 'paint':
    case 'more':
      return draw(() => plain(fullLines(rng, count())), (board) => roomy(board, rung.pieces), rung.mode);
    case 'add':
      // 새 선은 맨 뒤에 둔다. 새 선이 조각 둘 이상을 나누고, 양쪽 조각 수가 달라서 어느 쪽을 뒤집느냐에 따라 바꾸는 수가 다르다
      return draw(
        () => {
          const lines = fullLines(rng, count() + 1);
          return { lines, rings: [], fresh: lines.length - 1, flip: randInt(rng, 0, 1) };
        },
        (board) => {
          if (!roomy(board, rung.pieces)) return false;
          const old = plain(board.lines.slice(0, -1));
          const info = freshInfo(board);
          return arrange(board).pieces.length - arrange(old).pieces.length >= 2 && info.counts[0] !== info.counts[1] && info.fewest >= 2;
        },
        'add',
      );
    case 'stops': {
      // 안 되는 판: 멈춘 선 하나나 두 직선 사이에 걸친 선(조각이 홀수 개 모이는 점이 있다). 되는 판: 함께 멈추는 선 둘이나 가운데 네모
      const kinds = no ? ['tee', 'tee', 'bar'] : ['vee', 'square'];
      return draw(
        () => {
          const lines = fullLines(rng, count());
          const extra = FEATURES[pick(rng, kinds)](rng, lines);
          return extra === null ? null : plain([...lines, ...extra]);
        },
        (board) => solveOnce(board).possible === !no && roomy(board, rung.pieces),
        `stops:${no}`,
      );
    }
    case 'big':
      // 홀수 번은 동그라미가 있는 판, 짝수 번은 직선이 많은 판. 안 되는 판에는 멈춘 선이 하나 있다
      return draw(
        () => {
          const ringy = seed % 2 === 1;
          const lines = ringy ? bandLines(rng, randInt(rng, 1, 2), 2) : bandLines(rng, 3, 3);
          const rings = ringy ? Array.from({ length: randInt(rng, 1, 2) }, () => randomRing(rng)) : [];
          const extra = no ? FEATURES.tee(rng, lines) : [];
          return extra === null ? null : plain([...lines, ...extra], rings);
        },
        (board) => solveOnce(board).possible === !no && roomy(board, rung.pieces),
        `big:${no}`,
      );
    default:
      throw new Error(`판을 내지 않는 단계예요: ${rung.level}`);
  }
}

/** 종이 안에 들어가는 동그라미 하나 */
function randomRing(rng) {
  const r = pick(rng, [50, 65]);
  const cx = randInt(rng, Math.ceil((r + 10) / 5), Math.floor((SHEET_W - r - 10) / 5)) * 5;
  const cy = randInt(rng, Math.ceil((r + 10) / 5), Math.floor((SHEET_H - r - 10) / 5)) * 5;
  return [cx, cy, r];
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(1번 판)을 낸다(수준 맞추기에서 쓴다)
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

// ---- 더 작은 판 ----

/**
 * 더 작은 판들: 선(또는 동그라미) 하나를 뺀 판. 같은 판에는 늘 같은 판들이 나온다.
 *   yes: 두 색으로 되는 판, no: 안 되는 판(원래 판이 안 되는 판일 때만)
 * "선 하나 더" 판에서는 새 선을 그대로 두고 옛 직선 하나를 뺀다(새 선이 조각 둘 이상을 나누고, 바꿀 조각이 하나 이상인 판).
 * 빼고 나서 끝이 떠 버리는 선이 있는 판, 누를 자리가 좁아지는 판은 내지 않는다. 더 줄일 수 없으면 둘 다 비어 있다.
 * @param {object} origin { board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const from = solveOnce(board);
  const yes = [];
  const no = [];
  const fresh = board.fresh ?? null;
  const candidates = [];
  board.lines.forEach((_, index) => {
    if (index === fresh) return;
    const lines = board.lines.filter((__, at) => at !== index).map((line) => [...line]);
    candidates.push({ lines, rings: (board.rings ?? []).map((ring) => [...ring]), fresh: fresh === null ? null : fresh - (index < fresh ? 1 : 0), flip: board.flip ?? 0 });
  });
  (board.rings ?? []).forEach((_, index) => {
    candidates.push({ lines: board.lines.map((line) => [...line]), rings: board.rings.filter((__, at) => at !== index).map((ring) => [...ring]), fresh, flip: board.flip ?? 0 });
  });
  const seen = new Set();
  for (const small of candidates) {
    if (small.lines.length === 0 || checkBoard(small) !== null) continue;
    const key = boardKey(small);
    if (seen.has(key)) continue;
    seen.add(key);
    if (!roomyPieces(small)) continue;
    if (fresh !== null) {
      const old = { ...small, lines: small.lines.filter((_, at) => at !== small.fresh), fresh: null };
      if (arrange(small).pieces.length - arrange(old).pieces.length < 2 || freshInfo(small).fewest < 1) continue;
    }
    const found = solveOnce(small);
    if (found.possible) {
      if (yes.length < 3) yes.push(small);
    } else if (!from.possible && no.length < 3) no.push(small);
  }
  return { yes, no };
}

/** 끝에서 끝까지 그은 직선의 수(그림과 테스트에서 쓴다) */
export const fullCount = (board) => board.lines.filter(isFull).length;
