// 꽃잎 뜯기를 풀이 프로그램과 다른 방법으로 따진다(테스트에서만 쓴다).
// 남은 꽃잎을 자리마다 한 비트로 적고(남았으면 1), 그 모습마다 "차례가 온 쪽이 이길 수 있는가"를 끝까지 두어 보며 구한다.
// 줄의 값(그런디 수)이나 줄 나누기는 쓰지 않는다. 붙어 있는지는 자리 번호만 보고 따진다(꽃은 맨 끝과 0번도 옆).

/** 자리 a의 다음 자리(꽃은 한 바퀴 돈다). 줄기의 맨 끝이면 −1 */
const nextOf = (shape, n, a) => (shape === 'ring' ? (n >= 3 ? (a + 1) % n : -1) : a + 1 < n ? a + 1 : -1);

/** 그 모습에서 할 수 있는 수(뜯을 자리의 비트)들 */
export function bruteMoves(shape, n, mask) {
  const out = [];
  for (let a = 0; a < n; a++) {
    if (!((mask >> a) & 1)) continue;
    out.push(1 << a);
    const b = nextOf(shape, n, a);
    if (b >= 0 && b !== a && (mask >> b) & 1) out.push((1 << a) | (1 << b));
  }
  return out;
}

/**
 * 꼴과 자리 수 하나에 대해, 모습(비트)마다 차례가 온 쪽이 이길 수 있는지 적은 표를 만든다.
 * 꽃잎이 하나도 없으면 바로 앞에서 마지막 꽃잎을 뜯은 쪽이 이겼으므로 차례가 온 쪽은 진다.
 */
export function bruteTable(shape, n) {
  const size = 1 << n;
  const wins = new Uint8Array(size);
  // 꽃잎이 적은 모습부터: 뜯으면 비트가 줄어 늘 더 작은 수가 되므로 작은 수부터 채우면 된다.
  for (let mask = 1; mask < size; mask++) {
    for (const take of bruteMoves(shape, n, mask)) {
      if (!wins[mask & ~take]) {
        wins[mask] = 1;
        break;
      }
    }
  }
  return wins;
}

const tables = new Map();

/** 판의 처음 모습(또는 남은 자리 목록)에서 차례가 온 쪽이 이길 수 있는가 */
export function bruteFirstWins(board, present = null) {
  const key = `${board.shape}:${board.n}`;
  if (!tables.has(key)) tables.set(key, bruteTable(board.shape, board.n));
  let mask = 0;
  if (present) for (const at of present) mask |= 1 << at;
  else for (let at = 0; at < board.n; at++) if (!board.gone.includes(at)) mask |= 1 << at;
  return tables.get(key)[mask] === 1;
}

/** 남은 자리를 붙어 있는 덩이로 나눈 길이들(작은 것부터). 이웃한 자리를 하나씩 따라가며 센다 */
export function bruteRuns(board, present) {
  const left = new Set(present);
  const seen = new Set();
  const out = [];
  for (const at of present) {
    if (seen.has(at)) continue;
    let size = 0;
    const stack = [at];
    seen.add(at);
    while (stack.length > 0) {
      const now = stack.pop();
      size += 1;
      for (const other of [now - 1, now + 1, board.shape === 'ring' ? (now + board.n - 1) % board.n : -1, board.shape === 'ring' ? (now + 1) % board.n : -1]) {
        if (other >= 0 && other < board.n && left.has(other) && !seen.has(other)) {
          seen.add(other);
          stack.push(other);
        }
      }
    }
    out.push(size);
  }
  return out.sort((a, b) => a - b);
}
