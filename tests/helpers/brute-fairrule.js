// 공평한 규칙 만들기의 풀이 프로그램(src/core/fairrule.js)과 다른 방법으로 다시 따지는 도구들.
// - 칸 늘어놓기: 던지는 것의 이름만 보고 칸을 새로 늘어놓는다
// - 정의대로 찾기: 다시 하는 칸의 수와 다른 색 하나가 받는 칸 수를 하나하나 넣어 보아 "빨강은 m배, 다른 색은 모두 같게"가 되는지 본다(나눗셈을 쓰지 않는다)
// - 모두 해 보기: 작은 판은 칸마다 색(과 다시 하는 칸)을 정하는 모든 경우를 하나하나 센다
// - 값으로 나눠 주는 판: 덩어리를 차례로 색에 담아 가며 생길 수 있는 모든 채운 모습을 모은다(앞에서부터 쌓는 셈)
// - 뽑아 보기: 시드 난수를 따로 만들어 같은 차례로 굴려 본다

/** 칸 늘어놓기: 칸마다 면이나 눈(앞 부분이 바깥 차례) */
export function bruteOutcomes(device) {
  const parts = [];
  if (device === 'die') parts.push([1, 2, 3, 4, 5, 6]);
  else if (device === 'coin2') parts.push([1, 0], [1, 0]);
  else if (device === 'coin3') parts.push([1, 0], [1, 0], [1, 0]);
  else if (device === 'coindie') parts.push([1, 0], [1, 2, 3, 4, 5, 6]);
  else if (device === 'dice') parts.push([1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6]);
  else if (device.startsWith('spin')) parts.push(Array.from({ length: Number(device.slice(4)) }, (_, i) => i + 1));
  const out = [];
  const walk = (at, faces) => {
    if (at === parts.length) {
      out.push(faces);
      return;
    }
    for (const side of parts[at]) walk(at + 1, [...faces, side]);
  };
  walk(0, []);
  return out;
}

/** 칸의 값: 주사위 둘은 합, 동전은 앞면(1)의 수 */
export const bruteValue = (device, faces) => (device === 'dice' ? faces[0] + faces[1] : faces.reduce((n, face) => n + (face === 1 ? 1 : 0), 0));

/**
 * 정의대로 찾기(칸마다 나눠 주는 판): 다시 하는 칸 a개와 다른 색 하나의 칸 c개를 모두 넣어 본다.
 * @returns {{possible: boolean, fewest: number | null}} reroll이 아니면 a는 0만 본다
 */
export function bruteCells(total, shares, reroll) {
  const k = shares.length;
  const m = shares[0];
  for (let a = 0; a <= (reroll ? total : 0); a++) {
    const kept = total - a;
    for (let c = 1; c * (k - 1) <= kept; c++) {
      if (kept - c * (k - 1) === m * c) return { possible: true, fewest: a };
    }
  }
  return { possible: false, fewest: null };
}

/**
 * 모두 해 보기: 칸마다 색 0..k-1(과 다시 하는 칸 -2)을 정하는 모든 경우에서 공평한 것을 찾는다.
 * @returns {{possible: boolean, fewest: number | null, multisets: Set<string>}} multisets: 모든 색이 한 칸 이상 받은 나눔에서 색마다 칸 수(큰 것부터)
 */
export function bruteAll(total, shares, reroll) {
  const k = shares.length;
  const options = reroll ? k + 1 : k;
  const counts = new Array(k + 1).fill(0);
  let fewest = null;
  const multisets = new Set();
  const walk = (at) => {
    if (at === total) {
      const again = counts[k];
      const kept = total - again;
      const per = counts.slice(0, k);
      if (per.every((value) => value > 0)) multisets.add(per.slice().sort((x, y) => y - x).join(','));
      const ok = kept > 0 && per.every((value, index) => value * shares[0] === per[0] * shares[index]) && per.every((value) => value > 0);
      if (ok && (fewest === null || again < fewest)) fewest = again;
      return;
    }
    for (let option = 0; option < options; option++) {
      counts[option] += 1;
      walk(at + 1);
      counts[option] -= 1;
    }
  };
  walk(0);
  return { possible: fewest !== null, fewest, multisets };
}

/**
 * 값으로 나눠 주는 판: 덩어리 크기들을 앞에서부터 색에 하나씩 담으며 생길 수 있는 모든 채운 모습(색마다 칸 수)을 모은다.
 * 끝에 정한 칸 수(targets)와 꼭 같은 모습이 있으면 된다.
 */
export function brutePack(sizes, targets) {
  let states = new Set([targets.map(() => 0).join(',')]);
  for (const size of sizes) {
    const next = new Set();
    for (const key of states) {
      const filled = key.split(',').map(Number);
      filled.forEach((value, colour) => {
        if (value + size > targets[colour]) return;
        const copy = filled.slice();
        copy[colour] += size;
        next.add(copy.join(','));
      });
    }
    states = next;
  }
  return states.has(targets.join(','));
}

/** 시드 난수(mulberry32)를 따로 만든다 */
function rngOf(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 뽑아 보기: 칸마다의 주인(-2는 다시 한다)으로 n번 뽑는다. 주사위는 1~6, 동전은 0이나 1(1이 앞면), 돌림판은 1~n을 차례로 굴린다 */
export function bruteExperiment(device, owners, k, n, seed) {
  const rng = rngOf(seed);
  const between = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const outcomes = bruteOutcomes(device);
  const kinds = device === 'die' ? ['d'] : device === 'dice' ? ['d', 'd'] : device === 'coin2' ? ['c', 'c'] : device === 'coin3' ? ['c', 'c', 'c'] : device === 'coindie' ? ['c', 'd'] : ['s'];
  const spin = device.startsWith('spin') ? Number(device.slice(4)) : 0;
  const counts = new Array(k).fill(0);
  let again = 0;
  for (let pick = 0; pick < n; pick++) {
    for (;;) {
      const faces = kinds.map((kind) => (kind === 'd' ? between(1, 6) : kind === 'c' ? between(0, 1) : between(1, spin)));
      const cell = outcomes.findIndex((item) => item.every((face, at) => face === faces[at]));
      if (owners[cell] === -2) {
        again += 1;
        continue;
      }
      counts[owners[cell]] += 1;
      break;
    }
  }
  return { counts, again };
}
