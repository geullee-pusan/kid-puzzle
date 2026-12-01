// 한 줄 세우기의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 풀이 프로그램으로 확인한 판만 내보낸다.
// 판을 만드는 법: 두 팀마다 누가 이겼는지를 시드로 정하고, 동물을 시드로 섞어 고른다. 단계의 조건에 맞을 때까지 다시 뽑는다.
// 바른 줄은 어느 판에나 있다(src/core/lineup.js의 insertionLine). 그래서 사다리에 안 되는 판이 없다.
import { allLines, boardKey, checkBoard, countLines, cycleCount, extremesOf, FACE_COUNT, firstTeams, insertSpots, sameBoard, solve, subBoard } from './lineup.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag    'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode   'small'(세 팀, 네 팀) | 'cycle'(모두 이긴 팀이 없는 다섯 팀) | 'insert'(바르게 선 줄에 새 팀 끼워 넣기)
 *          | 'big'(여섯 팀, 일곱 팀) | 'count'(세울 수 있는 줄 모두 찾기) | 'make'(직접 만든다)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'small' },
  { level: 2, tag: 'basic', mode: 'cycle' },
  { level: 3, tag: 'applied', mode: 'insert' },
  { level: 4, tag: 'applied', mode: 'big' },
  { level: 5, tag: 'challenge', mode: 'count' },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;

/** 직접 만들기: 팀의 수의 범위와 처음 팀의 수 */
export const MAKE_MIN = 3;
export const MAKE_MAX = 7;
export const MAKE_FIRST = 4;

/**
 * 단계마다의 판의 꼴(모두 임시).
 *   teams  팀의 수의 범위
 *   count  모두 찾기의 바른 줄의 수의 범위
 */
export const SPECS = {
  small: { teams: [3, 4] },
  cycle: { teams: [5, 5] },
  insert: { teams: [6, 7] },
  big: { teams: [6, 7] },
  count: { teams: [4, 5], count: [3, 9] },
};
/** 끼워 넣기 판에서 새 팀을 끼울 수 있는 자리의 수의 위 끝(첫 판은 한 자리) */
export const INSERT_SPOTS = 2;

/** 한 판을 고르려고 다시 뽑아 보는 횟수의 위 끝(실제로는 넘지 않는다. 테스트로 확인한다) */
const MAX_TRIES = 2000;

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

/** 시드로 섞는다 */
function shuffle(rng, list) {
  const copy = list.slice();
  for (let at = copy.length - 1; at > 0; at--) {
    const other = randInt(rng, 0, at);
    [copy[at], copy[other]] = [copy[other], copy[at]];
  }
  return copy;
}

/** 시드로 정한 결과: 두 팀마다 반반 */
function randomEdges(rng, n) {
  let edges = '';
  for (let at = 0; at < (n * (n - 1)) / 2; at++) edges += rng() < 0.5 ? '1' : '0';
  return edges;
}

/** 동물 n마리를 시드로 고른다 */
const randomFaces = (rng, n) => shuffle(rng, Array.from({ length: FACE_COUNT }, (_, at) => at)).slice(0, n);

/** 모든 팀을 이긴 팀도, 모든 팀에게 진 팀도 없는가(누가 가장 센지 한눈에 보이지 않는 판) */
const noExtremes = (board) => {
  const { top, bottom } = extremesOf(board);
  return top === 0 && bottom === 0;
};

/** 앞 팀이 모두 이긴 판(바른 줄이 하나뿐): 0번 팀이 모두 이기고, 1번 팀이 나머지를 모두 이기고, … */
const orderedEdges = (n) => '1'.repeat((n * (n - 1)) / 2);

/** 빈 줄에서 세우는 판 */
function buildBoard(rng, spec, check) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const n = randInt(rng, spec.teams[0], spec.teams[1]);
    const board = { kind: 'build', n, edges: randomEdges(rng, n), faces: randomFaces(rng, n), start: [] };
    if (check(board)) return board;
  }
  throw new Error('판을 만들지 못했어요');
}

/**
 * 끼워 넣기 판: 새 팀 하나와 이미 바르게 선 나머지 팀들. 새 팀은 맨 앞 팀에게 지고 맨 뒤 팀을 이겨서 줄의 가운데에만 들어간다.
 * 끼울 수 있는 자리는 spots[0]~spots[1]개다.
 */
function insertBoard(rng, spec, spots) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const n = randInt(rng, spec.teams[0], spec.teams[1]);
    const edges = randomEdges(rng, n);
    const fresh = randInt(rng, 0, n - 1);
    const rest = Array.from({ length: n }, (_, at) => at).filter((team) => team !== fresh);
    const draft = { kind: 'build', n, edges, faces: randomFaces(rng, n), start: [] };
    const inner = subBoard(draft, rest);
    const lines = allLines(inner);
    const start = lines[randInt(rng, 0, lines.length - 1)].map((at) => rest[at]);
    const board = { ...draft, kind: 'insert', start };
    const places = insertSpots(board, start, fresh);
    if (places.includes(0) || places.includes(start.length)) continue;
    if (places.length < spots[0] || places.length > spots[1]) continue;
    return board;
  }
  throw new Error('판을 만들지 못했어요');
}

/** 첫 판(판 번호 1)의 조건 */
const FIRST = {
  // 세 팀이고 바른 줄이 하나뿐인 판(한 팀이 둘을 다 이기고, 남은 두 팀 가운데 한 팀이 다른 팀을 이겼다)
  small: (rng) => buildBoard(rng, { teams: [3, 3] }, (board) => countLines(board) === 1),
  // 다섯 팀이고 모두 이긴 팀도, 모두 진 팀도 없다. 어느 팀이든 맨 앞에 설 수 있다
  cycle: (rng) => buildBoard(rng, SPECS.cycle, (board) => noExtremes(board) && firstTeams(board).length === board.n),
  // 여섯 팀이고 새 팀을 끼울 수 있는 자리가 꼭 하나다
  insert: (rng) => insertBoard(rng, { teams: [6, 6] }, [1, 1]),
  // 여섯 팀
  big: (rng) => buildBoard(rng, { teams: [6, 6] }, (board) => noExtremes(board) && cycleCount(board) >= 4),
  // 네 팀이고 바른 줄이 세 가지
  count: (rng) => buildBoard(rng, { teams: [4, 4] }, (board) => countLines(board) === 3),
};

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed, small = false) {
  const rng = createRng(seedFrom('lineup', rung.level, seed, small ? 'small' : ''));
  if (small) return buildBoard(rng, { teams: [3, 3] }, (board) => countLines(board) === 3);
  const { mode } = rung;
  const spec = SPECS[mode];
  let board;
  if (seed === 1) board = FIRST[mode](rng);
  else if (mode === 'small') board = buildBoard(rng, spec, () => true);
  else if (mode === 'cycle') board = buildBoard(rng, spec, noExtremes);
  else if (mode === 'insert') board = insertBoard(rng, spec, [1, INSERT_SPOTS]);
  else if (mode === 'big') board = buildBoard(rng, spec, (item) => noExtremes(item) && cycleCount(item) >= 4);
  else board = buildBoard(rng, spec, (item) => {
    const count = countLines(item);
    return count >= spec.count[0] && count <= spec.count[1];
  });
  return mode === 'count' ? { ...board, kind: 'count' } : board;
}

/**
 * 판 하나를 낸다.
 * @param {number} level 1~5
 * @param {number} seed 판 번호(1부터)
 * @param {{small?: boolean}} options small: 맨 아래 단계에서 작은 판(바른 줄이 세 가지인 세 팀)을 낸다(수준 맞추기에서 쓴다)
 * @returns {{level: number, seed: number, small: boolean, board: object}}
 */
export function generateBoard(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') throw new Error('직접 만들기 단계는 판을 내지 않아요');
  if (!Number.isInteger(seed) || seed < 1) throw new Error(`판 번호는 1부터예요: ${seed}`);
  const shrink = small && level === LADDER[0].level;
  const board = boardAt(rung, seed, shrink);
  if (checkBoard(board) !== null) throw new Error(`규격에 맞지 않는 판이에요: ${checkBoard(board)}`);
  return { level, seed, small: shrink, board };
}

/** 다음 판 번호. 방금 한 판과 같은 판이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed, { small = false } = {}) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const shrink = small && level === LADDER[0].level;
  const before = boardAt(rung, seed, shrink);
  let next = seed + 1;
  while (sameBoard(boardAt(rung, next, shrink), before)) next += 1;
  return next;
}

/** 직접 만든 판: 팀의 수와 결과. 동물은 대본의 차례대로 */
export const madeBoard = (n, edges) => ({ kind: 'build', n, edges, faces: Array.from({ length: n }, (_, at) => at), start: [] });

/** 직접 만들기의 처음 판: 앞 팀이 뒤의 팀을 모두 이긴 결과 */
export const blankEdges = (n) => orderedEdges(n);

// ---- 더 작은 판 ----

/** 팀 묶음 하나를 시드로 고른다 */
const pickTeams = (rng, n, m) => shuffle(rng, Array.from({ length: n }, (_, at) => at)).slice(0, m).sort((a, b) => a - b);

/**
 * 더 작은 판들. 모두 되는 판이라 yes에만 넣는다. 같은 판에는 늘 같은 판들이 나온다.
 *   빈 줄에서 세우는 판: 같은 결과에서 두 팀을 뺀 판(세 팀까지). 모두 이긴 팀이 없는 판에서 왔으면 될 수 있는 대로 그런 판
 *   끼워 넣기 판: 이 판의 팀 넷으로 만든 끼워 넣기 판(이미 선 세 팀과 가운데에만 들어가는 새 팀)
 *   모두 찾기 판: 같은 결과에서 한 팀을 뺀 판(세 팀까지). 될 수 있는 대로 바른 줄이 셋 이상인 판
 * 세 팀 판은 더 줄일 수 없어서 없다.
 * @param {object} origin { mode, board }
 * @returns {{ yes: object[], no: object[] }}
 */
export function smallBoards(origin) {
  const { board, mode } = origin;
  const empty = { yes: [], no: [] };
  if (!board || checkBoard(board) !== null || board.n <= 3) return empty;
  const rng = createRng(seedFrom('lineup-small', boardKey(board)));
  const yes = [];
  // 결과와 이미 선 줄이 같은 판은 하나만 낸다
  const add = (item) => {
    if (item && !yes.some((other) => sameBoard(other, item))) yes.push(item);
  };
  if (board.kind === 'insert') {
    for (let attempt = 0; attempt < MAX_TRIES && yes.length < 2; attempt++) {
      const keep = pickTeams(rng, board.n, 4);
      const inner = subBoard(board, keep);
      const fresh = randInt(rng, 0, 3);
      const rest = [0, 1, 2, 3].filter((team) => team !== fresh);
      const lines = allLines(subBoard(inner, rest));
      const start = lines[randInt(rng, 0, lines.length - 1)].map((at) => rest[at]);
      const item = { ...inner, kind: 'insert', start };
      const places = insertSpots(item, start, fresh);
      if (places.length > 0 && !places.includes(0) && !places.includes(start.length)) add(item);
    }
    return { yes, no: [] };
  }
  const m = board.kind === 'count' ? board.n - 1 : Math.max(3, board.n - 2);
  // 세 팀만 남으면 모두 이긴 팀이 없는 판은 서로 돌아가며 이긴 세 팀이다
  const want = (item) => (board.kind === 'count' ? countLines(item) >= 3 : mode === 'small' || mode === 'made' || noExtremes(item));
  const tries = [];
  for (let attempt = 0; attempt < 60; attempt++) tries.push(subBoard(board, pickTeams(rng, board.n, m)));
  for (const item of tries) if (yes.length < 2 && want(item)) add(item);
  for (const item of tries) if (yes.length < 2) add(item);
  return { yes, no: [] };
}

/** 판의 풀이(틀과 더 작은 판이 쓴다) */
export const solveOnce = (board) => solve(board);
