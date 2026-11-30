// 모자 퍼즐의 사다리(단계)와 판 내기, 더 작은 판. 순수 함수만 둔다.
// (단계, 판 번호) → 판. 같은 번호는 늘 같은 판이다. 판은 단계마다 정한 꼴의 판을 모두 늘어놓은 목록에서 시드 난수(rng.js)로 고른다.
// 목록에는 풀이 프로그램이 답이 하나로 정해진다고 확인한 판만 들어간다.
//
// 단계마다 판의 종류(mode)
//   pair   마주 본 둘(둘이나 셋이 둥글게. 셋이면 빨간 모자는 하나). "누가 처음으로 '알아요'라고 할까요?"
//   line   줄 선 셋(맨 뒤부터 한 명씩 대답). 누가 처음 알까, 또는 맨 앞 친구의 모자 색(맨 앞 모자만 가려져 있고, 앞의 대답을 들려준다)
//   muddy  모두 몰라요(셋이나 넷이 둥글게, 빨간 모자가 적어도 하나). 몇 번째 물음에서 처음 "알아요"가 나올까, 또는 모자가 모두 가려진 채
//          대답만 듣고 빨간 모자는 몇 개일까
//   play   내가 맞혀 보기(셋이나 넷이 둥글게). 아이가 한 친구가 되어 물을 때마다 "몰라요"나 "빨간 모자예요", "파란 모자예요"라고 대답한다
//   big    넷과 다섯(줄이나 둥글게). 누가 처음 알까, 몇 번째에 알까, 모자 색, 빨간 모자 수
import { MAX_PICTURES, boardKey, checkBoard, copyBoard, hatsOf, picturesOf, sameBoard, solve } from './hats.js';
import { createRng, randInt, seedFrom } from './rng.js';

/**
 * 사다리.
 *   tag   'basic'(기본) | 'applied'(응용) | 'challenge'(도전). 난이도를 알려 주는 표시일 뿐이다
 *   mode  판의 종류(위의 설명)
 */
export const LADDER = [
  { level: 1, tag: 'basic', mode: 'pair' },
  { level: 2, tag: 'basic', mode: 'line' },
  { level: 3, tag: 'applied', mode: 'muddy' },
  { level: 4, tag: 'applied', mode: 'play' },
  { level: 5, tag: 'challenge', mode: 'big' },
  { level: 6, tag: 'challenge', mode: 'make' },
];

/** 판을 내는 맨 위 단계(그 위는 직접 만들기) */
export const TOP_LEVEL = 5;
export const MAKE_LEVEL = 6;
/** 동물 친구의 수(대본의 animals와 같다) */
export const ANIMALS = 8;
/** 직접 만들기의 친구 수(다섯은 그림이 열여섯 장을 넘을 수 있어 넣지 않았다) */
export const MAKE_MIN = 2;
export const MAKE_MAX = 4;
/** 직접 만들기의 처음 판 */
export const FIRST_MAKE = { shape: 'circle', hats: [1, 1, 0], say: 'least' };

export function rungOf(level) {
  const rung = LADDER.find((item) => item.level === level);
  if (!rung) throw new Error(`없는 단계예요: ${level}`);
  return rung;
}

const LEAST = { kind: 'least', k: 1 };
const allHats = (n) => Array.from({ length: 1 << n }, (_, mask) => hatsOf(mask, n));
const reds = (hats) => hats.reduce((sum, hat) => sum + hat, 0);
/** 사람은 판을 고른 뒤에 넣는다. 목록의 판에는 0부터 차례로 넣어 둔다 */
const plain = (n) => Array.from({ length: n }, (_, i) => i);

/** 아이가 알아야 하는 대답의 수가 가장 적은 shown(1부터): 그만큼 들으면 답이 하나로 정해진다. 없으면 null */
export function fewestShown(board) {
  const { length, steps } = solve({ ...board, ask: 'who', who: null, hidden: [], shown: 0 });
  for (let shown = 1; shown <= Math.max(length, 1) && shown <= steps.length; shown++) {
    if (solve({ ...board, shown }).possible) return shown;
  }
  return null;
}

/** 판 하나(사람은 0부터 차례로). 규격에 맞지 않으면 null */
function boardOf(shape, hats, say, ask, who = null, hidden = [], shown = 0) {
  const board = { shape, hats, say, ask, who, hidden, shown, people: plain(hats.length) };
  if (ask === 'count' || ask === 'color') {
    // 대답을 듣지 않고도(보이는 모자와 알림만으로) 답이 정해지는 판은 내지 않는다. 대답을 들어야 하는 판만 낸다
    if (solve(board).possible) return null;
    const fewest = fewestShown(board);
    if (fewest === null) return null;
    board.shown = fewest;
  }
  return checkBoard(board) === null ? board : null;
}

/** 줄에 쓰는 알림: 적어도 하나, 상자의 모자(빨강 r, 파랑 b) */
const lineSays = (n) => [LEAST, { kind: 'box', red: 2, blue: n }, { kind: 'box', red: 2, blue: n - 1 }, { kind: 'box', red: 1, blue: n }].filter((say) => picturesOf(n, say).length <= MAX_PICTURES);

/** 단계마다 낼 수 있는 판의 목록(사람은 아직 넣지 않았다). 같은 목록을 되풀이해 만들지 않게 적어 둔다 */
const pools = new Map();
export function poolOf(mode) {
  if (pools.has(mode)) return pools.get(mode);
  const list = [];
  const add = (board) => board && list.push(board);
  if (mode === 'pair') {
    for (const hats of allHats(2)) if (reds(hats) >= 1) add(boardOf('circle', hats, LEAST, 'who'));
    for (const hats of allHats(3)) if (reds(hats) === 1) add(boardOf('circle', hats, LEAST, 'who'));
  } else if (mode === 'line') {
    for (const say of lineSays(3)) {
      for (const hats of allHats(3)) {
        add(boardOf('line', hats, say, 'who'));
        add(boardOf('line', hats, say, 'color', 2, [2]));
      }
    }
  } else if (mode === 'muddy') {
    for (const n of [3, 4]) {
      for (const hats of allHats(n)) {
        if (reds(hats) === 0) continue;
        add(boardOf('circle', hats, LEAST, 'when'));
        add(boardOf('circle', hats, LEAST, 'count', null, plain(n)));
      }
    }
  } else if (mode === 'play') {
    for (const n of [3, 4]) for (const hats of allHats(n)) for (let who = 0; who < n; who++) if (reds(hats) >= 1) add(boardOf('circle', hats, LEAST, 'play', who, [who]));
  } else if (mode === 'big') {
    for (const n of [4, 5]) {
      for (const say of [...lineSays(n), { kind: 'exact', k: 2 }]) {
        if (picturesOf(n, say).length > MAX_PICTURES) continue;
        for (const hats of allHats(n)) {
          add(boardOf('line', hats, say, 'who'));
          add(boardOf('line', hats, say, 'color', n - 1, [n - 1]));
        }
      }
    }
    for (const hats of allHats(4)) {
      if (reds(hats) === 0) continue;
      for (let who = 0; who < 4; who++) add(boardOf('circle', hats, LEAST, 'when', who));
      add(boardOf('circle', hats, LEAST, 'count', null, plain(4)));
    }
  }
  pools.set(mode, list);
  return list;
}

/**
 * 정해 둔 첫 판(판 번호 1)
 *   1단계: 둘이 마주 본다. 토끼는 빨간 모자, 곰은 파란 모자. 토끼가 곰의 파란 모자를 보고 바로 안다
 *   2단계: 줄 선 셋, 상자에 빨간 모자 2개와 파란 모자 3개. 맨 뒤 친구가 앞의 빨간 모자 둘을 보고 바로 안다
 *   3단계: 셋이 둥글게, 모자가 모두 가려져 있다. 첫 번째 물음에 모두 "몰라요", 두 번째 물음에 둘이 "알아요". 빨간 모자는 2개
 *   4단계: 셋이 둥글게, 나는 빨간 모자이고 다른 둘은 파란 모자. 첫 번째 물음에서 바로 안다
 *   5단계: 넷이 한 줄, 빨간 모자가 적어도 하나. 뒤의 셋이 모두 "몰라요"라고 했다. 맨 앞 친구의 모자 색(빨간 모자)
 */
const FIRST = {
  pair: { shape: 'circle', hats: [1, 0], say: LEAST, ask: 'who', who: null, hidden: [], shown: 0 },
  line: { shape: 'line', hats: [0, 1, 1], say: { kind: 'box', red: 2, blue: 3 }, ask: 'who', who: null, hidden: [], shown: 0 },
  muddy: { shape: 'circle', hats: [1, 1, 0], say: LEAST, ask: 'count', who: null, hidden: [0, 1, 2], shown: 2 },
  play: { shape: 'circle', hats: [1, 0, 0], say: LEAST, ask: 'play', who: 0, hidden: [0], shown: 0 },
  big: { shape: 'line', hats: [0, 0, 1, 1], say: LEAST, ask: 'color', who: 3, hidden: [3], shown: 3 },
};

/** 판에 앉힐 동물 친구들: 판 번호마다 섞어서 앞에서부터 n명 */
function peopleFor(rng, n) {
  const order = Array.from({ length: ANIMALS }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = randInt(rng, 0, i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.slice(0, n);
}

/** 그 단계의 판 번호로 만드는 판 */
function boardAt(rung, seed) {
  if (seed === 1) return { ...copyBoard({ ...FIRST[rung.mode], people: plain(FIRST[rung.mode].hats.length) }) };
  const rng = createRng(seedFrom('hats', rung.level, seed));
  const pool = poolOf(rung.mode);
  // 내가 맞혀 보기는 셋이 둥글게 앉은 판을 셋에 둘쯤 낸다(넷은 그림이 많다)
  let list = pool;
  if (rung.mode === 'play') list = pool.filter((board) => board.hats.length === (randInt(rng, 0, 2) < 2 ? 3 : 4));
  // 묻는 것을 먼저 고르게 고른다(목록에 판이 많은 물음만 자꾸 나오지 않게)
  const asks = [...new Set(list.map((board) => board.ask))];
  const ask = asks[randInt(rng, 0, asks.length - 1)];
  list = list.filter((board) => board.ask === ask);
  const board = copyBoard(list[randInt(rng, 0, list.length - 1)]);
  board.people = peopleFor(rng, board.hats.length);
  return board;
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

/** 사람을 뺀 판의 이름(같은 판인지 가릴 때. 동물만 바뀐 판은 같은 판으로 본다) */
const coreKey = (board) => boardKey({ ...board, people: plain(board.hats.length) });

/** 다음 판 번호. 방금 한 판과 같은 판(동물만 다른 판도)이 나오는 번호는 건너뛴다 */
export function nextSeed(level, seed) {
  const rung = rungOf(level);
  if (rung.mode === 'make') return seed + 1;
  const before = coreKey(boardAt(rung, seed));
  let next = seed + 1;
  while (coreKey(boardAt(rung, next)) === before) next += 1;
  return next;
}

// ---- 더 작은 판 ----

/**
 * 친구 하나를 뺀 판에 쓸 알림들(앞의 것부터 해 본다): 꼭 k개는 뺀 친구의 모자만큼 줄이고, 상자는 뺀 친구의 모자를 상자에서도 뺀다.
 * 그래도 판이 서지 않으면 "빨간 모자가 적어도 하나", 상자에 빨간 모자 하나뿐인 것을 해 본다.
 */
function saysWithout(say, hat) {
  if (say.kind === 'exact') return [{ kind: 'exact', k: say.k - hat }];
  if (say.kind === 'box') return [{ kind: 'box', red: say.red - hat, blue: say.blue - (1 - hat) }, { ...say }, LEAST, { kind: 'box', red: 1, blue: say.blue }];
  return [{ ...say }];
}

/** 판이 서면 그 판(가려진 모자가 있는 판은 들려줄 대답의 수를 다시 따진다), 아니면 null */
function tryBoard(candidate) {
  try {
    if (candidate.say.kind === 'box' && (candidate.say.red < 1 || candidate.say.blue < 1)) return null;
    if (candidate.ask === 'count' || candidate.ask === 'color') {
      if (solve({ ...candidate, shown: 0 }).possible) return null;
      const shown = fewestShown(candidate);
      if (shown === null) return null;
      candidate.shown = shown;
    }
    return checkBoard(candidate) === null ? candidate : null;
  } catch {
    return null;
  }
}

/**
 * 더 작은 판들: 친구를 하나 뺀 같은 꼴, 같은 물음의 판. 맨 앞(줄)이나 묻는 친구는 빼지 않는다.
 * 뺀 판도 답이 하나로 정해져야 한다(가려진 모자와 들려주는 대답의 수는 다시 따진다). 셋까지 낸다. 모두 답이 있는 판이라 yes만 있다.
 * 친구가 둘인 판에는 더 작은 판이 없다.
 * @param {object} origin { mode, board }
 * @returns {{yes: object[], no: object[]}}
 */
export function smallBoards(origin) {
  const { board } = origin;
  const n = board.hats.length;
  const yes = [];
  if (n <= 2) return { yes, no: [] };
  const seen = new Set();
  for (let out = 0; out < n && yes.length < 3; out++) {
    if (out === board.who) continue;
    if (board.shape === 'line' && out === n - 1 && board.ask === 'color') continue;
    const keep = (i) => (i < out ? i : i - 1);
    const hats = board.hats.filter((_, i) => i !== out);
    const who = board.who === null ? null : keep(board.who);
    const hidden = board.hidden.filter((i) => i !== out).map(keep);
    if (board.ask === 'count' && hidden.length === 0) continue;
    for (const say of saysWithout(board.say, board.hats[out])) {
      const candidate = tryBoard({ shape: board.shape, hats, say, ask: board.ask, who, hidden, shown: board.shown, people: board.people.filter((_, i) => i !== out) });
      if (!candidate) continue;
      if (!seen.has(coreKey(candidate))) {
        seen.add(coreKey(candidate));
        yes.push(candidate);
      }
      break;
    }
  }
  return { yes, no: [] };
}

/** 판 고르기와 처음 화면에 그릴 판의 이름(같은 판인지 가릴 때) */
export const keyOf = boardKey;
export { sameBoard };
