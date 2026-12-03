// 수수께끼 묶음의 답을 src/core/riddles.js와 다른 방법으로 다시 구한다(테스트에서만 쓴다).
// 상황을 글자와 표로 직접 흉내 내고, 경우를 모두 늘어놓아 결과를 모은다. 결과가 하나면 그것, 여럿이면 'unknown'.
// 풀이 프로그램과 다르게 하려고 일부러 다른 길을 쓴다:
//   손뼉은 "가-나" 같은 이름표를 모으고, 모자는 글자 줄을 이어 붙여 만들고, 도미노는 칸마다의 비트, 공은 공마다 누가 들었는지를 따라가고,
//   번갈아 바뀌는 것은 두 글자를 되풀이한 글자 줄의 n번째 글자, 합과 곱은 배열을 만들어 줄이고(곱은 큰 정수), 악수는 이웃 표(행렬)로,
//   수 더하기는 1~4의 수(풀이 프로그램은 1~3), 주머니는 이중 반복으로 본다.

const parityWord = (value) => (value % 2 === 0 ? 'even' : 'odd');
const verdict = (outcomes) => {
  const set = new Set(outcomes);
  if (set.size === 0) return null;
  return set.size === 1 ? [...set][0] : 'unknown';
};
const upto = (low, high) => Array.from({ length: high - low + 1 }, (_, index) => low + index);

/** n명이 서로 한 번씩 손뼉: 이름표 "a-b"를 모아 사람마다 자기가 든 이름표를 센다 */
export function clapBrute(n) {
  const tags = new Set();
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b) tags.add([a, b].sort((x, y) => x - y).join('-'));
  let sum = 0;
  for (let person = 0; person < n; person++) for (const tag of tags) if (tag.split('-').map(Number).includes(person)) sum += 1;
  return { lines: tags.size, sum };
}

/** 둥글게 n명, 모자 "R"/"T"의 모든 글자 줄 가운데 양옆이 다른 것의 수 */
export function hatBrute(n) {
  let lines = [''];
  for (let step = 0; step < n; step++) lines = lines.flatMap((line) => [`${line}R`, `${line}T`]);
  return lines.filter((line) => [...line].every((ch, at) => ch !== line[(at + 1) % n])).length;
}

/** 3×3 판에 도미노 k장: 칸을 비트로 적고 겹치지 않는 묶음마다 덮은 칸 수 */
export function dominoBrute(k) {
  const spots = [];
  for (let cell = 0; cell < 9; cell++) {
    if (cell % 3 < 2) spots.push((1 << cell) | (1 << (cell + 1)));
    if (cell < 6) spots.push((1 << cell) | (1 << (cell + 3)));
  }
  const counts = [];
  const walk = (from, used, left) => {
    if (left === 0) {
      counts.push(used.toString(2).split('').filter((bit) => bit === '1').length);
      return;
    }
    for (let at = from; at < spots.length; at++) if ((used & spots[at]) === 0) walk(at + 1, used | spots[at], left - 1);
  };
  walk(0, 0, k);
  return counts;
}

/** 공 건네기: 공마다 누가 들었는지를 옮겨 적고, 사람마다 든 공을 센다 */
export function passBrute(dirs) {
  const n = dirs.length;
  const holder = upto(0, n - 1);
  const moved = holder.map((person) => (dirs[person] === 1 ? (person + 1) % n : (person + n - 1) % n));
  const held = upto(0, n - 1).map((person) => moved.filter((who) => who === person).length);
  return { twos: held.filter((value) => value === 2).length, zeros: held.filter((value) => value === 0).length, balls: moved.length };
}

/** 번갈아 바뀌는 것: 두 글자를 되풀이한 글자 줄에서 n번째(스위치와 배는 처음 모습 다음부터 센다) */
export function flipBrute(kind, n) {
  const pairs = { switch: ['off', 'on'], beads: ['round', 'square'], ferry: ['near', 'far'], turns: ['first', 'second'] };
  const [a, b] = pairs[kind];
  const line = 'ab'.repeat(n + 2);
  const shift = kind === 'switch' || kind === 'ferry' ? 1 : 0;
  const run = upto(1, n).map((step) => (line[step - 1 + shift] === 'a' ? a : b));
  return run;
}

/** 될 수 있는 수: 보기마다 그렇게 나누는 방법을 이중, 삼중 반복으로 찾는다 */
export function totalBrute(kind, value) {
  if (kind === 'equal') return upto(1, value).some((x) => x + x === value);
  if (kind === 'more') return upto(1, value).some((x) => x + (x + 1) === value);
  if (kind === 'triple') return upto(1, value).some((x) => x + x + x === value);
  return upto(0, value).some((hens) => upto(0, value).some((dogs) => hens + dogs > 0 && hens * 2 + dogs * 4 === value));
}

/** 악수: m명의 이웃 표(행렬)를 모두 만들어 홀수 번 한 사람의 수의 홀짝을 모은다 */
export function someclapBrute(m) {
  const pairs = [];
  for (let a = 0; a < m; a++) for (let b = a + 1; b < m; b++) pairs.push([a, b]);
  const outcomes = [];
  for (let mask = 0; mask < 2 ** pairs.length; mask++) {
    const table = upto(0, m - 1).map(() => Array(m).fill(0));
    pairs.forEach(([a, b], at) => {
      if (mask & (2 ** at)) {
        table[a][b] = 1;
        table[b][a] = 1;
      }
    });
    const odd = table.filter((row) => row.reduce((sum, value) => sum + value, 0) % 2 === 1).length;
    outcomes.push(odd % 2 === 0 ? 'even-people' : 'odd-people');
  }
  return outcomes;
}

/**
 * 수수께끼의 답을 다른 방법으로 구한다. 경우가 너무 많은 것은 작은 범위에서만(홀수 더하기는 10개까지, 수 더하기는 6개까지) 따지고, 그 밖이면 null.
 */
export function bruteAnswer(riddle) {
  const { kind } = riddle;
  if (kind === 'clap') return verdict((riddle.n ? [riddle.n] : upto(2, 8)).map((n) => parityWord(clapBrute(n).sum)));
  if (kind === 'circle') {
    if (riddle.n) return hatBrute(riddle.n) > 0 ? 'can' : 'cannot';
    return verdict(upto(3, 10).filter((n) => hatBrute(n) > 0).map(parityWord));
  }
  if (kind === 'domino') return verdict((riddle.n ? [riddle.n] : [1, 2, 3]).flatMap((k) => dominoBrute(k).map(parityWord)));
  if (kind === 'pass') {
    const outcomes = [];
    for (const n of riddle.n ? [riddle.n] : upto(3, 8)) {
      for (let mask = 0; mask < 2 ** n; mask++) {
        const { twos, zeros } = passBrute(upto(0, n - 1).map((at) => (mask & (2 ** at) ? 1 : 0)));
        outcomes.push(twos === zeros ? 'same' : twos > zeros ? 'more2' : 'more0');
      }
    }
    return verdict(outcomes);
  }
  if (kind === 'glove') {
    const outcomes = [];
    for (const p of riddle.n ? [riddle.n] : upto(1, 10)) {
      const gloves = upto(1, p).flatMap((pair) => [`L${pair}`, `R${pair}`]);
      for (const lost of gloves) outcomes.push(parityWord(gloves.filter((glove) => glove !== lost).length));
    }
    return verdict(outcomes);
  }
  if (['equal', 'more', 'triple', 'legs'].includes(kind)) {
    const hits = riddle.options.filter((value) => totalBrute(kind, value));
    return hits.length === 1 ? hits[0] : null;
  }
  if (['switch', 'beads', 'ferry', 'turns'].includes(kind)) return flipBrute(kind, riddle.n).at(-1);
  if (kind === 'sum1' || kind === 'range') {
    const from = kind === 'range' ? riddle.f : 1;
    return parityWord(upto(from, riddle.n).reduce((sum, value) => sum + value, 0));
  }
  if (kind === 'oddsum') {
    if (riddle.n > 10) return null;
    const outcomes = [];
    for (let mask = 0; mask < 2 ** riddle.n; mask++) outcomes.push(parityWord(upto(0, riddle.n - 1).reduce((sum, at) => sum + (mask & (2 ** at) ? 3 : 1), 0)));
    return verdict(outcomes);
  }
  if (kind === 'product') {
    const values = upto(1, riddle.n).filter((value) => riddle.variant === 'all' || value % 2 === 1);
    const product = values.reduce((total, value) => total * BigInt(value), 1n);
    return product % 2n === 0n ? 'even' : 'odd';
  }
  if (kind === 'someclap') return verdict((riddle.n ? [riddle.n] : upto(2, 5)).flatMap(someclapBrute));
  if (kind === 'sumsome') {
    if (riddle.n > 6) return null;
    let lists = [[]];
    for (let step = 0; step < riddle.n; step++) lists = lists.flatMap((list) => [1, 2, 3, 4].map((value) => [...list, value]));
    const outcomes = lists.filter((list) => list.reduce((sum, value) => sum + value, 0) % 2 === 0).map((list) => (list.some((value) => value % 2 === 0) ? 'some' : 'zero'));
    const set = new Set(outcomes);
    return set.size === 1 ? [...set][0] : 'unknown';
  }
  if (kind === 'lampwhen') {
    const outcomes = [];
    for (const start of ['on', 'off']) {
      for (const presses of riddle.presses ? [riddle.presses] : upto(1, riddle.upto)) {
        const line = start === 'on' ? 'XO'.repeat(presses + 1) : 'OX'.repeat(presses + 1);
        // X는 켜짐, O는 꺼짐. presses번 누른 뒤는 글자 줄의 presses번 자리
        if (line[presses] === 'X') outcomes.push(`was-${start}`);
      }
    }
    return verdict(outcomes);
  }
  if (kind === 'pocket') {
    const outcomes = [];
    for (let a = 1; a <= riddle.max; a++) {
      for (let b = 1; b <= riddle.max; b++) {
        if (parityWord(a + b) !== riddle.sum) continue;
        if (riddle.given !== null && parityWord(a) !== riddle.given) continue;
        outcomes.push(parityWord(riddle.given === null ? a : b));
      }
    }
    return verdict(outcomes);
  }
  throw new Error(`모르는 수수께끼: ${kind}`);
}
