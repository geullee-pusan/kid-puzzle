// 백을 넘으면 끝을 다른 방법으로 다시 따진다(테스트 전용).
// - 가장 좋은 규칙: 끝에서부터 거꾸로 채운 표 대신, 지금 자리에서 앞으로 갈래를 모두 펼쳐 가는 되부름(같은 자리는 기억해 둔다)
// - 규칙의 값: 눈의 줄(6을 굴리는 수만큼 곱한 가짓수)을 하나하나 모두 늘어놓고 규칙대로 해 본다
// - 컴퓨터가 해 본 수: 같은 시드 난수로 판마다 눈을 다시 뽑고 규칙을 다시 적은 코드로 해 본다
import { createRng, randInt, seedFrom } from '../../src/core/rng.js';

/** 넘으면 0, 아니면 합. 지금 합 sum에서 left번을 더 굴려 가장 좋게 고를 때, 앞으로 나올 눈의 줄 모두에서 얻는 끝 합을 다 더한 것 */
export function bruteBest(game) {
  const memo = new Map();
  const worth = (left, sum) => {
    if (sum > game.target) return 0;
    if (left === 0) return sum;
    const key = `${left}|${sum}`;
    if (memo.has(key)) return memo.get(key);
    let all = 0;
    for (let face = 1; face <= 6; face++) {
      const plain = worth(left - 1, sum + face);
      const ten = worth(left - 1, sum + game.mult * face);
      all += plain >= ten ? plain : ten;
    }
    memo.set(key, all);
    return all;
  };
  return { sum: worth(game.rolls, 0), worth };
}

/** 규칙 글자대로 이번 굴림을 열 배로 할지(다시 적은 것). best는 bruteBest의 worth로 고른다(같으면 그대로) */
export function bruteChoose(rule, game, at, sum, face, worth) {
  const left = game.rolls - at - 1;
  const [kind, raw] = rule.split(':');
  const n = Number(raw);
  const ten = sum + game.mult * face;
  switch (kind) {
    case 'plain':
      return false;
    case 'ten':
      return true;
    case 'first':
      return at + 1 <= n;
    case 'cap':
      return !(ten > n);
    case 'keep':
      return !(ten + n * left > game.target);
    default:
      return worth(left, ten) > worth(left, sum + face);
  }
}

/** 눈의 줄 하나로 규칙대로 한 끝 합. 넘으면 null */
export function bruteRun(rule, game, faces, worth) {
  let sum = 0;
  for (let at = 0; at < faces.length; at++) {
    sum += bruteChoose(rule, game, at, sum, faces[at], worth) ? game.mult * faces[at] : faces[at];
    if (sum > game.target) return null;
  }
  return sum;
}

/** 눈의 줄을 모두 늘어놓는다(굴리는 수가 작을 때만) */
export function allFaces(rolls) {
  let list = [[]];
  for (let at = 0; at < rolls; at++) list = list.flatMap((faces) => [1, 2, 3, 4, 5, 6].map((face) => [...faces, face]));
  return list;
}

/** 규칙의 값: 모든 눈의 줄에서 넘지 않은 끝 합을 다 더한 것, 넘은 줄의 수, 끝 합마다 줄의 수 */
export function bruteValue(rule, game) {
  const { worth } = bruteBest(game);
  let sum = 0;
  let overs = 0;
  const counts = new Array(game.target + 1).fill(0);
  for (const faces of allFaces(game.rolls)) {
    const end = bruteRun(rule, game, faces, worth);
    if (end === null) overs += 1;
    else {
      sum += end;
      counts[end] += 1;
    }
  }
  return { sum, overs, counts, cases: 6 ** game.rolls };
}

/** 컴퓨터가 n판씩 해 본 것(같은 시드 난수, 다시 적은 코드). 판마다 눈을 굴리는 수만큼 뽑고 모든 규칙이 그 눈으로 한다 */
export function bruteTally(rules, game, n, seed) {
  const rng = createRng(seedFrom('hundred-many', seed));
  const { worth } = bruteBest(game);
  const out = rules.map((rule) => ({ rule, total: 0, overs: 0, bins: new Array(11).fill(0) }));
  for (let round = 0; round < n; round++) {
    const faces = Array.from({ length: game.rolls }, () => randInt(rng, 1, 6));
    rules.forEach((rule, index) => {
      const end = bruteRun(rule, game, faces, worth);
      if (end === null) {
        out[index].overs += 1;
        out[index].bins[10] += 1;
      } else {
        out[index].total += end;
        // 목표를 열로 나눈 칸. 목표는 끝 칸에 든다
        let bin = 0;
        while (bin < 9 && end >= ((bin + 1) * game.target) / 10) bin += 1;
        out[index].bins[bin] += 1;
      }
    });
  }
  return out;
}
