// 한 줄 세우기의 판과 풀이. 순수 함수만 둔다.
// 모든 팀이 서로 한 번씩 겨뤘다(비긴 판은 없다). 팀을 한 줄로 세우는데, 줄에서 앞 팀이 바로 뒤 팀을 이겨야 한다.
// 어떤 결과가 나와도 이런 줄은 늘 있다(아래 insertionLine이 늘 하나를 만든다). 드물게 "늘 되는" 판이다.
//
// 판의 꼴: { kind, n, edges, faces, start }
//   kind   'build'(빈 줄에서 모두 세운다) | 'insert'(이미 바르게 선 줄이 있고 새 팀을 끼워 넣는다) | 'count'(세울 수 있는 줄을 모두 찾는다)
//   n      팀의 수(3~8)
//   edges  두 팀마다 누가 이겼는지. i < j인 두 팀 (i, j)를 (0,1), (0,2), …, (1,2), … 차례로 늘어놓고, '1'은 i가 이긴 것, '0'은 j가 이긴 것
//   faces  팀마다 쓰는 동물(대본의 teams 번호, 서로 다르다)
//   start  'insert'에서 이미 선 줄(팀 번호들, 그대로 둔다). 다른 판은 []
//
// 풀이 프로그램이 정확히 아는 것: 줄이 바른지, 바른 줄이 몇 가지인지(팀 묶음마다 끝 팀을 세는 표), 바른 줄 모두(가지치기한 되짚기),
// 하나씩 끼워 넣어 만든 줄, 새 팀을 끼울 수 있는 자리, 맨 앞에 설 수 있는 팀.
// 테스트는 모든 차례를 늘어놓는 다른 방법(tests/helpers/brute-lineup.js)으로 다시 센다.

export const MIN_TEAMS = 3;
export const MAX_TEAMS = 8;
/** 대본에 있는 동물 팀의 수 */
export const FACE_COUNT = 8;
export const KINDS = ['build', 'insert', 'count'];

const isInt = (value) => Number.isInteger(value);

/** 두 팀 i < j의 결과가 edges의 몇 번째 글자인가 */
export function pairAt(n, i, j) {
  return i * n - (i * (i + 1)) / 2 + (j - i - 1);
}

export const pairCount = (n) => (n * (n - 1)) / 2;

/** 판이 규격에 맞는가. 맞으면 null, 아니면 까닭(개발자용 글) */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return '판이 없어요';
  const { kind, n, edges, faces, start } = board;
  if (!KINDS.includes(kind)) return `판의 종류가 맞지 않아요: ${kind}`;
  if (!isInt(n) || n < MIN_TEAMS || n > MAX_TEAMS) return `팀의 수가 범위 밖이에요: ${n}`;
  if (typeof edges !== 'string' || edges.length !== pairCount(n) || !/^[01]*$/.test(edges)) return '결과가 맞지 않아요';
  if (!Array.isArray(faces) || faces.length !== n || new Set(faces).size !== n || !faces.every((face) => isInt(face) && face >= 0 && face < FACE_COUNT)) return '동물이 맞지 않아요';
  if (!Array.isArray(start) || new Set(start).size !== start.length || !start.every((team) => isInt(team) && team >= 0 && team < n)) return '이미 선 줄이 맞지 않아요';
  if (kind === 'insert') {
    if (start.length < 2 || start.length >= n) return '이미 선 줄의 길이가 맞지 않아요';
    if (!marksOf(board, start).every(Boolean)) return '이미 선 줄이 바르지 않아요';
  } else if (start.length > 0) return '이미 선 줄은 끼워 넣기 판에만 있어요';
  return null;
}

export const copyBoard = (board) => ({ kind: board.kind, n: board.n, edges: board.edges, faces: board.faces.slice(), start: board.start.slice() });
export const boardKey = (board) => `${board.kind}:${board.n}:${board.edges}:${board.faces.join('')}:${board.start.join('')}`;
export const sameBoard = (a, b) => a.kind === b.kind && a.n === b.n && a.edges === b.edges && a.start.join() === b.start.join();

/** a가 b를 이겼는가 */
export function beats(board, a, b) {
  if (a === b) return false;
  return a < b ? board.edges[pairAt(board.n, a, b)] === '1' : board.edges[pairAt(board.n, b, a)] === '0';
}

/** 결과 글: 팀마다 이긴 팀들(이긴 표)로 만든다. wins[a]에 b가 있으면 a가 b를 이겼다 */
export function edgesFrom(n, wins) {
  let edges = '';
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) edges += wins[i].includes(j) ? '1' : '0';
  return edges;
}

/** 팀마다 이긴 수 */
export function winsOf(board) {
  return Array.from({ length: board.n }, (_, a) => Array.from({ length: board.n }, (__, b) => b).filter((b) => beats(board, a, b)).length);
}

/** 팀마다 이긴 팀들 */
export const beatenBy = (board, a) => Array.from({ length: board.n }, (_, b) => b).filter((b) => beats(board, a, b));

/** 줄의 이웃한 두 팀마다 앞 팀이 뒤 팀을 이겼는가 */
export function marksOf(board, line) {
  return line.slice(1).map((team, at) => beats(board, line[at], team));
}

/** 줄(팀 번호들)이 판의 팀을 겹치지 않게 담았는가 */
export const lineFits = (board, line) => Array.isArray(line) && line.length <= board.n && new Set(line).size === line.length && line.every((team) => isInt(team) && team >= 0 && team < board.n);

/** 모든 팀이 선 바른 줄인가 */
export const lineOk = (board, line) => lineFits(board, line) && line.length === board.n && marksOf(board, line).every(Boolean);

/** 거꾸로인(앞 팀이 뒤 팀에게 진) 이웃의 수 */
export const backwardCount = (board, line) => marksOf(board, line).filter((mark) => !mark).length;

/** 이 판의 팀 묶음 안에서 뽑은 판(팀 번호는 keep의 차례대로 0부터 다시 붙인다) */
export function subBoard(board, keep, kind = board.kind) {
  const wins = keep.map((a) => keep.map((b, at) => (beats(board, a, b) ? at : -1)).filter((at) => at >= 0));
  return { kind, n: keep.length, edges: edgesFrom(keep.length, wins), faces: keep.map((team) => board.faces[team]), start: [] };
}

/**
 * 바른 줄이 몇 가지인가. 팀 묶음(비트)마다 "이 팀들을 모두 한 번씩 지나 끝 팀 v에서 끝나는 바른 줄의 수"를 센다.
 * 줄은 차례가 있으므로 앞뒤를 바꾼 줄은 다른 줄이다.
 */
export function countLines(board) {
  const { n } = board;
  const full = (1 << n) - 1;
  const table = Array.from({ length: 1 << n }, () => new Array(n).fill(0));
  for (let v = 0; v < n; v++) table[1 << v][v] = 1;
  for (let mask = 1; mask <= full; mask++) {
    for (let v = 0; v < n; v++) {
      const ways = table[mask][v];
      if (ways === 0) continue;
      for (let w = 0; w < n; w++) if (!(mask & (1 << w)) && beats(board, v, w)) table[mask | (1 << w)][w] += ways;
    }
  }
  return table[full].reduce((sum, ways) => sum + ways, 0);
}

/**
 * 바른 줄 모두(맨 앞 팀 번호, 그다음 팀 번호의 차례로). 앞 팀이 이긴 팀만 뒤에 세우며 되짚는다.
 * 남은 팀 가운데 남은 어느 팀에게도 지지 않은 팀이 둘 이상이면 그 갈래는 끝까지 갈 수 없으므로 자른다.
 * @param {object} board
 * @param {number[]} keepOrder 이 팀들은 이 차례대로 서야 한다(끼워 넣기 판의 이미 선 줄). 없으면 []
 */
export function allLines(board, keepOrder = []) {
  const { n } = board;
  const found = [];
  const rank = new Array(n).fill(-1);
  keepOrder.forEach((team, at) => {
    rank[team] = at;
  });
  const line = [];
  const used = new Array(n).fill(false);
  let nextKept = 0;
  function walk() {
    if (line.length === n) {
      found.push(line.slice());
      return;
    }
    // 남은 팀 가운데 아무에게도 지지 않은 팀은 맨 앞이 아니면 설 수 없다
    let rest = [];
    for (let v = 0; v < n; v++) if (!used[v]) rest.push(v);
    if (line.length > 0) {
      const unbeaten = rest.filter((v) => !rest.some((w) => w !== v && beats(board, w, v)));
      // 그런 팀이 하나뿐이고 지금 끝 팀이 이긴 팀이면 바로 뒤에 세울 수밖에 없다. 둘 이상이거나 끝 팀이 진 팀이면 이 갈래는 막혔다
      if (unbeaten.length > 1 || (unbeaten.length === 1 && !beats(board, line.at(-1), unbeaten[0]))) return;
      if (unbeaten.length === 1) rest = unbeaten;
    }
    for (const v of rest) {
      if (line.length > 0 && !beats(board, line.at(-1), v)) continue;
      if (rank[v] >= 0 && rank[v] !== nextKept) continue;
      used[v] = true;
      line.push(v);
      if (rank[v] >= 0) nextKept += 1;
      walk();
      if (rank[v] >= 0) nextKept -= 1;
      line.pop();
      used[v] = false;
    }
  }
  walk();
  return found;
}

/**
 * 줄에 팀 하나를 끼울 수 있는 자리들(0이면 맨 앞, line.length면 맨 뒤). 새로 이웃하는 두 쌍이 모두 바른 자리다.
 */
export function insertSpots(board, line, team) {
  const spots = [];
  for (let at = 0; at <= line.length; at++) {
    const front = at === 0 || beats(board, line[at - 1], team);
    const back = at === line.length || beats(board, team, line[at]);
    if (front && back) spots.push(at);
  }
  return spots;
}

/**
 * 하나씩 끼워 넣기: 팀을 order의 차례로 줄에 넣는다. 새 팀이 맨 앞 팀을 이기면 맨 앞에, 맨 뒤 팀이 새 팀을 이기면 맨 뒤에,
 * 아니면 줄을 앞에서부터 보며 "새 팀을 이긴 팀" 바로 뒤가 "새 팀에게 진 팀"인 첫 곳에 넣는다.
 * 맨 앞 팀은 새 팀을 이겼고 맨 뒤 팀은 새 팀에게 졌으니 그런 곳은 꼭 있다. 그래서 줄은 늘 바르다.
 * @param {object} board
 * @param {number[]} order 넣을 팀들의 차례(없으면 0번 팀부터)
 * @param {number[]} begin 처음 줄(바른 줄이어야 한다)
 */
export function insertionLine(board, order = null, begin = []) {
  const line = begin.slice();
  for (const team of order ?? Array.from({ length: board.n }, (_, at) => at)) {
    if (line.includes(team)) continue;
    line.splice(insertionSpot(board, line, team), 0, team);
  }
  return line;
}

/** 하나씩 끼워 넣기가 고르는 자리 */
export function insertionSpot(board, line, team) {
  if (line.length === 0 || beats(board, team, line[0])) return 0;
  if (beats(board, line.at(-1), team)) return line.length;
  for (let at = 0; at + 1 < line.length; at++) if (beats(board, line[at], team) && beats(board, team, line[at + 1])) return at + 1;
  // 맨 앞 팀이 이기고 맨 뒤 팀이 진 줄에는 "이김" 바로 뒤 "짐"인 곳이 꼭 있어서 여기에 오지 않는다
  throw new Error('끼울 자리가 없어요');
}

/** 줄에 선 팀마다 새 팀(team)을 이겼는가("끼워 넣기 자리 보기"가 보이는 사실) */
export const versusOf = (board, line, team) => line.map((other) => beats(board, other, team));

/** 바른 줄의 맨 앞에 설 수 있는 팀들 */
export function firstTeams(board) {
  return [...new Set(allLines(board).map((line) => line[0]))].sort((a, b) => a - b);
}

/** 모든 팀을 이긴 팀과 모든 팀에게 진 팀 */
export function extremesOf(board) {
  const wins = winsOf(board);
  return { top: wins.filter((count) => count === board.n - 1).length, bottom: wins.filter((count) => count === 0).length };
}

/** 세 팀이 서로 돌아가며 이긴 묶음(a가 b를, b가 c를, c가 a를 이겼다)의 수 */
export function cycleCount(board) {
  let count = 0;
  for (let a = 0; a < board.n; a++) {
    for (let b = a + 1; b < board.n; b++) {
      for (let c = b + 1; c < board.n; c++) {
        if ((beats(board, a, b) && beats(board, b, c) && beats(board, c, a)) || (beats(board, a, c) && beats(board, c, b) && beats(board, b, a))) count += 1;
      }
    }
  }
  return count;
}

/**
 * 판의 풀이(틀이 쓴다). 바른 줄은 늘 있다.
 *   possible  늘 true
 *   count     바른 줄의 수(끼워 넣기 판은 이미 선 팀들의 차례를 지키는 바른 줄의 수)
 *   line      하나씩 끼워 넣어 만든 바른 줄(끼워 넣기 판은 이미 선 줄에서 시작한다)
 */
export function solve(board) {
  if (board.kind === 'insert') {
    const lines = allLines(board, board.start);
    return { possible: true, count: lines.length, line: insertionLine(board, null, board.start) };
  }
  return { possible: true, count: countLines(board), line: insertionLine(board) };
}

/** 줄 둘이 같은가 */
export const sameLine = (a, b) => a.length === b.length && a.every((team, at) => team === b[at]);
