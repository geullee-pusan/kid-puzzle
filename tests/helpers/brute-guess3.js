// 세 자리 맞히기를 풀이 프로그램과 다른 방법으로 센다(테스트에서만 쓴다).
// 숨은 줄은 0부터 (숫자 수)^(자리 수) − 1까지의 번호를 그 숫자 수의 자리값으로 풀어 만든다(풀이 프로그램은 글을 이어 붙여 늘린다).
// 같은 자리에 같은 숫자인 곳은 두 줄의 자리마다 숫자의 차례(번호)를 견줘 센다.

/** 번호 하나를 숨은 줄로 푼다(맨 앞 자리가 가장 큰 자리값) */
function rowAt(index, places, digits) {
  const base = digits.length;
  const picks = [];
  let rest = index;
  for (let at = 0; at < places; at++) {
    picks.unshift(digits[rest % base]);
    rest = Math.floor(rest / base);
  }
  return picks.join('');
}

/** 될 수 있는 숨은 줄 모두 */
export function bruteRows(places, digits) {
  const total = digits.length ** places;
  return Array.from({ length: total }, (_, index) => rowAt(index, places, digits));
}

/** 같은 자리에 같은 숫자인 곳의 수(자리마다 숫자의 차례를 견준다) */
export function bruteMatch(a, b, digits = '0123456789') {
  let same = 0;
  for (let at = a.length - 1; at >= 0; at--) same += digits.indexOf(a[at]) === digits.indexOf(b[at]) ? 1 : 0;
  return same;
}

/** 적힌 줄과 모두 맞는 숨은 줄들 */
export function bruteSolve(places, digits, clues) {
  return bruteRows(places, digits).filter((row) => {
    for (const clue of clues) if (bruteMatch(row, clue.guess, digits) !== clue.count) return false;
    return true;
  });
}

/** 모든 줄이 꼭 필요한가: 숨은 줄이 하나이고, 어느 한 줄을 빼도 둘 이상 남는다 */
export function bruteAllNeeded(places, digits, clues) {
  if (bruteSolve(places, digits, clues).length !== 1) return false;
  return clues.every((_, skip) => bruteSolve(places, digits, clues.filter((__, at) => at !== skip)).length > 1);
}

/** 물을 줄 하나로 가장 많이 남을 수 있는 숨은 줄의 수(대답마다 센 표에서 가장 큰 값) */
export function bruteWorst(alive, guess) {
  const tally = new Map();
  for (const row of alive) {
    const key = bruteMatch(row, guess);
    tally.set(key, (tally.get(key) ?? 0) + 1);
  }
  return Math.max(...tally.values());
}

/** 자리마다, 남은 숨은 줄에 나오는 숫자들 */
export function bruteOpen(places, digits, clues) {
  const alive = bruteSolve(places, digits, clues);
  return Array.from({ length: places }, (_, at) => [...digits].filter((digit) => alive.some((row) => row[at] === digit)).join(''));
}
