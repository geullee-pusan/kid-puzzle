// 거스름돈: 판의 규칙과 풀이 프로그램. 순수 함수만 둔다.
//
// 판(board)은 { kinds, kid, teacher, first, solo }다.
//   kinds    이 가게에 있는 동전의 가지(작은 것부터. COINS의 일부). 지갑의 동전과 거스름돈은 모두 이 가지다
//   kid      아이(나)의 지갑: 동전 값들(큰 것부터)
//   teacher  선생님의 지갑(같은 꼴). 혼자 하는 판은 빈 지갑이다
//   first    먼저 내는 쪽('kid' | 'teacher'). 아이가 내기 전에 고르는 판은 null이다. 혼자 하는 판은 'kid'다
//   solo     혼자 하는 판인가("한 닢으로 몇 번 버틸까?")
//
// 게임의 규칙(이 앱이 정한 것)
//   - 차례가 오면 내 지갑의 동전 하나를 가게에 낸다(꼭 하나를 내야 한다).
//   - 그리고 가게에서 거스름돈을 받는다. 거스름돈은 이 가게에 있는 동전들이고, 합이 낸 동전보다 적어야 한다(0원도 된다).
//     합이 낸 동전보다 적으니 거스름돈의 동전은 저절로 낸 동전보다 작은 가지다. 가게의 동전은 모자라지 않는다(얼마든지 있다).
//   - 동전을 내고 거스름돈을 받은 뒤 내 지갑이 비면 나는 진다(지갑이 먼저 빈 쪽이 진다). 그때 게임이 끝난다.
//   - 혼자 하는 판은 지갑이 빌 때까지 낸다. 몇 번 냈는지를 센다.
// 낼 때마다 그 사람 지갑의 금액이 줄어든다(낸 동전보다 적게 받는다). 그래서 게임은 꼭 끝난다.
// 거스름돈은 가게에서 받으니, 내가 무엇을 내고 받든 상대의 지갑은 바뀌지 않는다.
//
// 풀이 프로그램
//   lastOf     지갑 하나로 앞으로 많아야 몇 번 낼 수 있는지. 받을 수 있는 거스름돈을 모두 따지는 메모 탐색이다(어림이나 식이 아니다).
//   gameValue  두 지갑과 낼 차례로 둘 다 잘 내면 누가 이기는지와 끝까지 남은 낸 횟수. 두 사람의 모든 수를 따지는 메모 탐색이다.
//   solve      판의 풀이. 상대의 수가 내 지갑을 바꾸지 않으니, 둘 다 잘 내면 둘 다 자기 지갑으로 가장 오래 버틴다.
//              그래서 낼 차례인 쪽은 lastOf(내 지갑) > lastOf(상대 지갑)일 때만 이긴다(같으면 먼저 내는 쪽의 지갑이 먼저 빈다).
//              테스트는 작은 자리를 모두 gameValue와 메모 없는 다른 탐색으로 다시 풀어 이 셈과 견준다.
import { latestById } from './level.js';
import { createRng, randInt, seedFrom } from './rng.js';

export const SIDES = ['kid', 'teacher'];

/** 이 놀이의 동전(원). 가게마다 이 가운데 몇 가지가 있다 */
export const COINS = [1, 2, 5, 10];

/** 보통 가게: 네 가지가 다 있다 */
export const ALL_KINDS = [...COINS];

/** 1원이 없는 가게 */
export const BARE_KINDS = [2, 5, 10];

/** 처음 지갑에 넣을 수 있는 동전의 수(지갑마다, 직접 만들기)와 지갑 금액의 위 끝(판을 쓸 수 있는 값으로 보는 범위) */
export const LIMITS = { coins: 6, value: 60 };

/** 끝까지 한 판이 이만큼 쌓이면 "왜 그럴까?"가 열린다(임시) */
export const WHY_AFTER = 2;

const isSide = (side) => SIDES.includes(side);

/** 다른 쪽 */
export const otherSide = (side) => (side === 'kid' ? 'teacher' : 'kid');

/** 큰 것부터 늘어놓은 동전들 */
export const sorted = (coins) => [...coins].sort((a, b) => b - a);

/** 동전들의 합 */
export const sumOf = (coins) => coins.reduce((total, coin) => total + coin, 0);

/** 가게의 가지들이 쓸 수 있는 값인가: COINS의 일부이고 작은 것부터, 겹치지 않고, 적어도 하나 */
export function kindsOk(kinds) {
  if (!Array.isArray(kinds) || kinds.length === 0) return false;
  if (!kinds.every((coin) => COINS.includes(coin))) return false;
  return kinds.every((coin, index) => index === 0 || kinds[index - 1] < coin);
}

/** 지갑이 쓸 수 있는 값인가: 가게의 가지인 동전들, 큰 것부터 */
function purseOk(purse, kinds) {
  if (!Array.isArray(purse) || !purse.every((coin) => kinds.includes(coin))) return false;
  return purse.every((coin, index) => index === 0 || purse[index - 1] >= coin);
}

/** 판으로 쓸 수 있는 값인가. 쓸 수 있으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'board';
  if (!kindsOk(board.kinds)) return 'kinds';
  if (typeof board.solo !== 'boolean') return 'solo';
  for (const side of SIDES) {
    if (!purseOk(board[side], board.kinds)) return 'purse';
    if (board[side].length > LIMITS.coins || sumOf(board[side]) > LIMITS.value) return 'size';
  }
  if (board.kid.length === 0) return 'empty';
  if (board.solo) {
    if (board.teacher.length > 0 || board.first !== 'kid') return 'solo';
    return null;
  }
  if (board.teacher.length === 0) return 'empty';
  if (board.first !== null && !isSide(board.first)) return 'first';
  return null;
}

export const copyBoard = (board) => ({ kinds: [...board.kinds], kid: [...board.kid], teacher: [...board.teacher], first: board.first ?? null, solo: board.solo === true });

/** 판을 글자로 적는다(시드와 이름에 쓴다) */
export const boardKey = (board) => `${board.kinds.join('.')}|${board.kid.join('.')}|${board.teacher.join('.')}|${board.first ?? 'choose'}|${board.solo ? 's' : 'g'}`;

/** 1원이 있는 가게인가 */
export const hasOne = (kinds) => kinds.includes(1);

// ---- 내기 ----

/** 거스름돈이 될 수 있는가: 가게의 동전들이고, 합이 낸 동전보다 적다 */
export function backOk(kinds, pay, back) {
  return Array.isArray(back) && back.every((coin) => kinds.includes(coin)) && sumOf(back) < pay;
}

/** 한 번 낸 것이 쓸 수 있는 값인가({ pay, back }) */
export const moveShape = (move) => Boolean(move) && typeof move === 'object' && Number.isInteger(move.pay) && Array.isArray(move.back) && move.back.every((coin) => Number.isInteger(coin));

/** 지갑에서 동전 하나를 내고 거스름돈을 받은 지갑(큰 것부터). 낼 수 없으면 null */
export function payFrom(purse, kinds, move) {
  if (!moveShape(move)) return null;
  const at = purse.indexOf(move.pay);
  if (at < 0 || !backOk(kinds, move.pay, move.back)) return null;
  const left = purse.slice();
  left.splice(at, 1);
  return sorted([...left, ...move.back]);
}

/** 낸 동전보다 적게 받을 수 있는 거스름돈을 모두(가지마다 개수를 바꿔 가며). 큰 것부터 늘어놓은 동전들의 목록 */
const backsMemo = new Map();
export function backsFor(kinds, pay) {
  const key = `${kinds.join('.')}:${pay}`;
  if (backsMemo.has(key)) return backsMemo.get(key);
  const small = kinds.filter((coin) => coin < pay).sort((a, b) => b - a);
  const list = [];
  const walk = (at, room, picked) => {
    if (at === small.length) {
      list.push(picked.slice());
      return;
    }
    const coin = small[at];
    for (let count = 0; count * coin <= room; count++) {
      for (let i = 0; i < count; i++) picked.push(coin);
      walk(at + 1, room - count * coin, picked);
      for (let i = 0; i < count; i++) picked.pop();
    }
  };
  walk(0, pay - 1, []);
  backsMemo.set(key, list);
  return list;
}

/** 지갑에서 낼 수 있는 수를 모두: 동전 가지마다 하나씩, 받을 수 있는 거스름돈마다 */
export function movesFrom(purse, kinds) {
  const moves = [];
  for (const pay of new Set(purse)) for (const back of backsFor(kinds, pay)) moves.push({ pay, back });
  return moves;
}

/**
 * 처음 모습에서 낸 것들을 처음부터 다시 낸다.
 * @param {object} board
 * @param {{pay: number, back: number[]}[]} trail 낸 것들(먼저 내는 쪽부터 번갈아. 혼자 하는 판은 모두 아이)
 * @param {'kid'|'teacher'} first 먼저 내는 쪽
 * @returns {{ok, kid, teacher, next, over, winner, moves, count}}
 *   ok      모두 낼 수 있는 것이었는가(낼 수 없는 것을 만나면 그 앞까지의 모습이다)
 *   kid, teacher 지금 두 지갑. next 낼 차례인 쪽(끝났으면 null)
 *   over    끝났는가(누군가의 지갑이 비었다). winner 'kid' | 'teacher'(혼자 하는 판과 끝나지 않은 판은 null)
 *   moves   낸 것들 { side, pay, back, left }(left는 낸 뒤 그 사람 지갑의 금액)
 *   count   혼자 하는 판에서 낸 횟수(게임에서는 아이가 낸 횟수)
 */
export function replay(board, trail, first = board.first) {
  const purses = { kid: [...board.kid], teacher: [...board.teacher] };
  const moves = [];
  let side = board.solo ? 'kid' : first;
  let ok = Array.isArray(trail) && isSide(side);
  let over = false;
  let winner = null;
  if (ok) {
    for (const move of trail) {
      if (over) {
        ok = false;
        break;
      }
      const after = payFrom(purses[side], board.kinds, move);
      if (after === null) {
        ok = false;
        break;
      }
      purses[side] = after;
      moves.push({ side, pay: move.pay, back: sorted(move.back), left: sumOf(after) });
      if (after.length === 0) {
        over = true;
        winner = board.solo ? null : otherSide(side);
        continue;
      }
      if (!board.solo) side = otherSide(side);
    }
  }
  const count = moves.filter((move) => move.side === 'kid').length;
  return { ok, kid: purses.kid, teacher: purses.teacher, next: over ? null : side, over, winner, moves, count };
}

// ---- 풀이 프로그램 ----

/** 지갑의 이름(가지마다 개수). 같은 동전들이면 늘어놓은 차례와 상관없이 같다 */
const purseKey = (purse) => sorted(purse).join('.');

const lastMemo = new Map();

/**
 * 지갑 하나로 앞으로 많아야 몇 번 낼 수 있는가(지갑이 빌 때까지). 받을 수 있는 거스름돈을 모두 따진다.
 * @param {number[]} purse
 * @param {number[]} kinds
 */
export function lastOf(purse, kinds) {
  if (purse.length === 0) return 0;
  const key = `${kinds.join('.')}|${purseKey(purse)}`;
  if (lastMemo.has(key)) return lastMemo.get(key);
  let best = 0;
  for (const move of movesFrom(purse, kinds)) best = Math.max(best, 1 + lastOf(payFrom(purse, kinds, move), kinds));
  lastMemo.set(key, best);
  return best;
}

/** 동전 한 닢으로 많아야 몇 번 낼 수 있는가 */
export const staminaOf = (coin, kinds) => lastOf([coin], kinds);

/** 가게의 가지마다 한 닢으로 많아야 몇 번 낼 수 있는가({ 동전: 횟수 }) */
export function staminaTable(kinds) {
  return Object.fromEntries(kinds.map((coin) => [coin, staminaOf(coin, kinds)]));
}

/** 한쪽에서 본 끝을 다른 쪽에서 본 끝으로 */
export const flip = (outcome) => (outcome === 'win' ? 'lose' : 'win');

const gameMemo = new Map();

/**
 * 두 지갑과 낼 차례로, 둘 다 잘 내면 낼 차례인 쪽(mover)이 이기는지와 끝까지 남은 낸 횟수(이기는 쪽은 가장 빨리, 지는 쪽은 가장 오래).
 * 두 사람의 모든 수를 따지는 메모 탐색이다. 지갑이 크면 자리가 많아서 판의 풀이(solve)에는 쓰지 않고, 테스트가 작은 자리에서 solve와 견준다.
 * @returns {{outcome: 'win'|'lose', plies: number}}
 */
export function gameValue(mover, other, kinds) {
  const key = `${kinds.join('.')}|${purseKey(mover)}|${purseKey(other)}`;
  if (gameMemo.has(key)) return gameMemo.get(key);
  let win = null;
  let lose = null;
  for (const move of movesFrom(mover, kinds)) {
    const after = payFrom(mover, kinds, move);
    // 내 지갑이 비면 내가 진다(이 수로 끝난다)
    const value = after.length === 0 ? { outcome: 'lose', plies: 1 } : (({ outcome, plies }) => ({ outcome: flip(outcome), plies: plies + 1 }))(gameValue(other, after, kinds));
    if (value.outcome === 'win') win = win === null ? value.plies : Math.min(win, value.plies);
    else lose = lose === null ? value.plies : Math.max(lose, value.plies);
  }
  const result = win !== null ? { outcome: 'win', plies: win } : { outcome: 'lose', plies: lose };
  gameMemo.set(key, result);
  return result;
}

/**
 * 낼 차례인 쪽(지갑 mover)이 둘 다 잘 내면 어떻게 되는가: 앞으로 낼 수 있는 횟수를 견준다.
 * 이기면 상대가 가장 오래 버틴 뒤에 끝나고(2 × 상대의 횟수), 지면 내가 가장 오래 버틴 뒤에 끝난다(2 × 나의 횟수 − 1).
 */
export function raceValue(mover, other, kinds) {
  const mine = lastOf(mover, kinds);
  const theirs = lastOf(other, kinds);
  return mine > theirs ? { outcome: 'win', plies: 2 * theirs } : { outcome: 'lose', plies: 2 * mine - 1 };
}

/** 낼 차례인 쪽에서 본 끝을 아이 쪽에서 본 끝으로 */
export const kidView = (side, outcome) => (side === 'kid' ? outcome : flip(outcome));

/**
 * 판을 푼다.
 *   혼자 하는 판: { possible, solo: true, most }(most는 지갑이 빌 때까지 많아야 몇 번 낼 수 있는가)
 *   게임: { possible, solo: false, kid, teacher, plies: {kid, teacher}, last: {kid, teacher}, value }
 *     kid      아이가 먼저 낼 때 둘 다 잘 내면 아이는 어떻게 되는가('win' | 'lose'). teacher 선생님이 먼저 낼 때
 *     plies    그때 끝까지 내는 횟수(두 사람 것을 합해)
 *     last     두 지갑이 앞으로 많아야 몇 번 낼 수 있는가
 *     value    판에 먼저 낼 쪽이 정해져 있으면 그때의 끝(고르는 판이면 null)
 */
export function solve(board) {
  if (board.solo) return { possible: true, solo: true, most: lastOf(board.kid, board.kinds) };
  const when = (first) => {
    const mover = first === 'kid' ? board.kid : board.teacher;
    const other = first === 'kid' ? board.teacher : board.kid;
    const value = raceValue(mover, other, board.kinds);
    return { outcome: kidView(first, value.outcome), plies: value.plies };
  };
  const kid = when('kid');
  const teacher = when('teacher');
  const first = board.first ?? null;
  return {
    possible: true,
    solo: false,
    kid: kid.outcome,
    teacher: teacher.outcome,
    plies: { kid: kid.plies, teacher: teacher.plies },
    last: { kid: lastOf(board.kid, board.kinds), teacher: lastOf(board.teacher, board.kinds) },
    value: first === null ? null : first === 'kid' ? kid.outcome : teacher.outcome,
  };
}

/** 아이가 먼저 내면(first가 'kid') 또는 나중에 내면, 둘 다 잘 내면 아이는 어떻게 되는가 */
export const seatOutcome = (solution, first) => solution?.[first] ?? null;

// ---- 선생님(컴퓨터)과 하기 ----

/**
 * 컴퓨터가 낼 것. 앞으로 낼 수 있는 횟수가 가장 많이 남는 것(가장 오래 버티는 것) 가운데 시드 난수로 고른다.
 * 상대의 수가 내 지갑을 바꾸지 않으니, 이렇게 내면 이길 수 있을 때는 꼭 이기고, 질 때는 가장 오래 버틴다.
 */
export function pickMove(purse, kinds, rng) {
  const moves = movesFrom(purse, kinds);
  if (moves.length === 0) return null;
  const left = moves.map((move) => lastOf(payFrom(purse, kinds, move), kinds));
  const top = Math.max(...left);
  const best = moves.filter((_, index) => left[index] === top);
  return best[randInt(rng, 0, best.length - 1)];
}

const moveKey = (move) => `${move.pay}:${move.back.join('.')}`;

/**
 * 선생님의 다음 수. 같은 (단계, 판 번호, 먼저 내는 쪽, 지금까지 낸 것들)이면 늘 같은 것을 낸다.
 * 직접 만든 판과 작은 판은 판 번호가 없으므로 판의 모습을 시드로 쓴다.
 */
export function teacherMove(board, trail, { level = null, seed = null, first = 'kid' } = {}) {
  if (board.solo) return null;
  const now = replay(board, trail, first);
  if (!now.ok || now.over || now.next !== 'teacher') return null;
  const rng = createRng(seedFrom('change-move', level ?? 'make', seed ?? boardKey(board), first, trail.map(moveKey).join(',')));
  return pickMove(now.teacher, board.kinds, rng);
}

/**
 * 아이가 낸 것마다 앞으로 낼 수 있는 횟수를 몇 번 잃었는가(가장 오래 버티는 것을 냈으면 0).
 * 몇 번째로 낸 것인지(아이가 낸 것만 1부터 센다)와 잃은 횟수의 목록이다.
 */
export function lossesOf(board, trail, first) {
  const losses = [];
  const purses = { kid: [...board.kid], teacher: [...board.teacher] };
  let side = board.solo ? 'kid' : first;
  let mine = 0;
  for (const move of trail) {
    const after = payFrom(purses[side], board.kinds, move);
    if (after === null) break;
    if (side === 'kid') {
      mine += 1;
      const lost = lastOf(purses.kid, board.kinds) - 1 - lastOf(after, board.kinds);
      if (lost > 0) losses.push({ turn: mine, lost });
    }
    purses[side] = after;
    if (after.length === 0) break;
    if (!board.solo) side = otherSide(side);
  }
  return losses;
}

/** 아이가 이기는 자리에서 지는 자리로 보낸 수(아이가 낸 것만 1부터 센 차례) */
export function slipsOf(board, trail, first) {
  if (board.solo) return [];
  const slips = [];
  const purses = { kid: [...board.kid], teacher: [...board.teacher] };
  let side = first;
  let mine = 0;
  for (const move of trail) {
    const after = payFrom(purses[side], board.kinds, move);
    if (after === null) break;
    if (side === 'kid') {
      mine += 1;
      const was = raceValue(purses.kid, purses.teacher, board.kinds).outcome;
      // 낸 뒤에는 선생님 차례다. 내 지갑이 비었으면 진 것이다
      const now = after.length === 0 ? 'lose' : flip(raceValue(purses.teacher, after, board.kinds).outcome);
      if (was === 'win' && now === 'lose') slips.push(mine);
    }
    purses[side] = after;
    if (after.length === 0) break;
    side = otherSide(side);
  }
  return slips;
}

// ---- 지난 기록: "왜 그럴까?"가 열리는 때, 연달아 진 판 ----

/** 끝까지 한 판들(오래된 것부터): 끝까지 둔 게임과 가장 오래 버틴 혼자 하는 판. 작은 판(곁판)은 세지 않는다 */
function finishedRounds(records) {
  if (!Array.isArray(records)) return [];
  return latestById(records).filter((record) => record.kind === 'round' && record.format === 'change' && record.side !== true && record.outcome === 'solved');
}

/** 끝까지 한 판의 수 */
export function finishedCount(records) {
  return finishedRounds(records).length;
}

/** "왜 그럴까?"를 열어도 되는가: 판을 WHY_AFTER판 끝까지 한 뒤에 열린다(임시) */
export function whyOpen(records) {
  return finishedCount(records) >= WHY_AFTER;
}

/** 1원이 없는 가게의 판을 한 판이라도 끝까지 했는가("왜 그럴까?"의 그 장이 이때만 열린다) */
export function bareSeen(records) {
  return finishedRounds(records).some((record) => Array.isArray(record.board?.kinds) && !record.board.kinds.includes(1));
}

/** 맨 뒤에서부터 연달아 진 게임의 수. 화면에 보여 주지 않는다. 자리를 바꿔 보기를 권할 때만 쓴다 */
export function lostStreak(records) {
  const games = finishedRounds(records).filter((record) => isSide(record.winner));
  let streak = 0;
  while (streak < games.length && games[games.length - 1 - streak].winner === 'teacher') streak += 1;
  return streak;
}
