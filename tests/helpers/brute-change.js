// 거스름돈을 풀이 프로그램과 다른 방법으로 다시 푼다(테스트 전용).
// 지갑을 동전 값의 목록이 아니라 가지마다의 개수 [1원, 2원, 5원, 10원]으로 적고, 거스름돈은 가지마다 개수를 겹친 반복으로 늘어놓는다.
// 메모를 쓰지 않는 그대로의 되부름(두 사람이 번갈아 모든 수를 따지는 탐색)이라 작은 지갑에서만 쓴다.
// 동전 한 닢의 횟수는 금액마다 표를 채우는 셈(작은 금액부터)으로 따로 구한다.

export const BRUTE_COINS = [1, 2, 5, 10];

/** 동전 값의 목록 → 가지마다의 개수 */
export function toCounts(purse) {
  return BRUTE_COINS.map((coin) => purse.filter((item) => item === coin).length);
}

const total = (counts) => counts.reduce((sum, count) => sum + count, 0);

/** 낸 동전(가지 번호)에 대해 받을 수 있는 거스름돈(가지마다의 개수)을 모두 */
export function bruteChanges(kinds, payAt) {
  const pay = BRUTE_COINS[payAt];
  const limit = (at) => (kinds.includes(BRUTE_COINS[at]) && BRUTE_COINS[at] < pay ? Math.floor((pay - 1) / BRUTE_COINS[at]) : 0);
  const list = [];
  for (let a = 0; a <= limit(0); a++) {
    for (let b = 0; b <= limit(1); b++) {
      for (let c = 0; c <= limit(2); c++) {
        for (let d = 0; d <= limit(3); d++) {
          if (a * 1 + b * 2 + c * 5 + d * 10 < pay) list.push([a, b, c, d]);
        }
      }
    }
  }
  return list;
}

/** 지갑에서 낼 수 있는 모든 것을 낸 뒤의 지갑들 */
function afters(counts, kinds) {
  const list = [];
  counts.forEach((count, at) => {
    if (count === 0) return;
    for (const back of bruteChanges(kinds, at)) list.push(counts.map((value, index) => value - (index === at ? 1 : 0) + back[index]));
  });
  return list;
}

/** 지갑이 빌 때까지 많아야 몇 번 낼 수 있는가(메모 없는 되부름) */
export function bruteLast(counts, kinds) {
  if (total(counts) === 0) return 0;
  let best = 0;
  for (const after of afters(counts, kinds)) best = Math.max(best, 1 + bruteLast(after, kinds));
  return best;
}

/** 낼 차례인 쪽(mover)이 둘 다 잘 내면 이기는가와 끝까지 남은 낸 횟수(메모 없는 되부름. 낸 뒤 내 지갑이 비면 내가 진다) */
export function bruteGame(mover, other, kinds) {
  let win = null;
  let lose = null;
  for (const after of afters(mover, kinds)) {
    let value;
    if (total(after) === 0) value = { win: false, plies: 1 };
    else {
      const next = bruteGame(other, after, kinds);
      value = { win: !next.win, plies: next.plies + 1 };
    }
    if (value.win) win = win === null ? value.plies : Math.min(win, value.plies);
    else lose = lose === null ? value.plies : Math.max(lose, value.plies);
  }
  return win !== null ? { win: true, plies: win } : { win: false, plies: lose };
}

/** 동전 한 닢의 횟수: 작은 동전부터, 금액마다 "그 금액 안에서 받을 수 있는 가장 많은 횟수"의 표를 채운다 */
export function tableStamina(kinds) {
  const stamina = {};
  for (const coin of [...kinds].sort((a, b) => a - b)) {
    const best = new Array(coin).fill(0);
    for (let value = 1; value < coin; value++) {
      for (const small of kinds) if (small < coin && small <= value) best[value] = Math.max(best[value], best[value - small] + stamina[small]);
    }
    stamina[coin] = 1 + best[coin - 1];
  }
  return stamina;
}
