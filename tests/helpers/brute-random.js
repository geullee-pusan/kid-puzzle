// 아무렇게나 누르기를 다른 방법으로 다시 셈한다(테스트용). 풀이 프로그램(src/core/random.js)의 코드를 쓰지 않는다.
//   - 면이 둘인 줄 n개짜리를 모두(2의 n제곱 개) 늘어놓고 같은 면이 가장 길게 이어진 수마다 센다
//   - 컴퓨터의 짐작을 규칙 글 그대로 다시 짠다: 마지막 세 번과 똑같은 세 번이 앞에서 나온 자리를 하나하나 찾아 그다음 면을 센다

/** 정수 mask의 아래 n자리를 면의 줄로(맨 앞이 가장 낮은 자리) */
export const rowOf = (mask, n) => Array.from({ length: n }, (_, index) => (mask >> index) & 1);

/** 같은 면이 가장 길게 이어진 수(앞에서부터 하나씩 견준다) */
export function bruteLongest(row) {
  let most = 0;
  let now = 0;
  for (let index = 0; index < row.length; index++) {
    now = index > 0 && row[index] === row[index - 1] ? now + 1 : 1;
    most = Math.max(most, now);
  }
  return most;
}

/** 줄 n개짜리를 모두 늘어놓아, 가장 길게 이어진 수마다 줄이 몇 개인지 */
export function longestHistogram(n) {
  const counts = Array.from({ length: n + 1 }, () => 0);
  for (let mask = 0; mask < 2 ** n; mask++) {
    let most = 0;
    let now = 0;
    let before = -1;
    for (let index = 0; index < n; index++) {
      const face = (mask >> index) & 1;
      now = face === before ? now + 1 : 1;
      before = face;
      if (now > most) most = now;
    }
    counts[most] += 1;
  }
  return counts;
}

/** 규칙 글 그대로의 짐작: 처음은 해(0), 세 번이 안 되면 바로 앞과 다른 쪽, 그다음은 똑같은 세 번 뒤에 더 많았던 쪽(같으면 바로 앞과 다른 쪽) */
export function bruteGuess(history) {
  const length = history.length;
  if (length === 0) return 0;
  const last = history[length - 1];
  if (length < 3) return 1 - last;
  const tail = history.slice(length - 3).join('');
  const seen = [0, 0];
  for (let end = 3; end < length; end++) {
    if (history.slice(end - 3, end).join('') === tail) seen[history[end]] += 1;
  }
  if (seen[0] === seen[1]) return 1 - last;
  return seen[0] > seen[1] ? 0 : 1;
}

/** 줄을 처음부터 맞혀 본 수 */
export function bruteHits(row) {
  let hits = 0;
  for (let index = 0; index < row.length; index++) if (bruteGuess(row.slice(0, index)) === row[index]) hits += 1;
  return hits;
}
