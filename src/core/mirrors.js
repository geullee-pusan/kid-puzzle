// 두 거울: 한 점(경첩)에서 만나는 거울 두 장과 그 사이의 종이 물고기, 그리고 거울 사이 한가운데 줄 위의 눈. 순수 함수만 둔다.
//
// 위에서 내려다본 판이다. 가 거울은 경첩에서 오른쪽으로 놓여 움직이지 않고, 나 거울은 경첩을 축으로 돌아 둘 사이의 각이 20~180도(5도씩)가 된다.
// 거울은 안쪽 면만 비추고 바깥쪽(등)은 막혀 있다. 물고기와 눈은 거울 길이보다 경첩에 가깝다.
// 눈은 늘 두 거울 사이 한가운데 줄(각을 반으로 나누는 줄) 위에 있다. 각을 바꾸면 눈도 그 줄을 따라간다.
// 물고기 자리는 셋이다: 가 거울 쪽(각의 5분의 1), 가운데(2분의 1), 나 거울 쪽(5분의 4). 각을 바꾸면 물고기도 그 비율의 자리로 간다.
//
// 보이는 물고기 세기(풀이). 거울 사이(진짜 칸)를 경첩 둘레로 거울에 비춰 펼친다(가 거울 쪽으로 -1, -2, …, 나 거울 쪽으로 1, 2, …번째 칸).
//   k번째 칸의 물고기는 경첩에서 본 자리가 kθ + φ(k가 짝수) 또는 kθ + θ − φ(k가 홀수)이다(φ는 진짜 물고기의 자리, θ는 각. 펼친 그대로라 360도를 넘을 수 있다).
//   눈에서 그 물고기까지 곧은 줄을 그으면 그 줄이 지나는 칸의 경계마다 한 번씩 거울에 비친 빛길이 된다. 곧은 줄은 경첩 둘레로 180도보다 적게 돈다.
//   그래서 k번째 칸의 물고기는 눈의 자리(θ/2)에서 펼친 자리까지가 180도보다 적을 때 보인다. 빛이 만나는 거울의 자리는 경첩에서 눈이나 물고기보다 멀지 않아
//   거울 길이 안이다. 줄이 경첩을 꼭 지나는 것(펼친 자리까지 꼭 180도)은 물고기가 가운데일 때 각이 180을 나누는 경우뿐이고,
//   그때는 양쪽 칸의 물고기가 경첩 바로 뒤의 같은 자리에서 반씩 이어 보이므로 한 마리로 센다.
//   물고기가 가운데 줄에서 각의 10분의 3만큼 떨어진 자리(가 거울 쪽, 나 거울 쪽)는 5도씩의 어느 각에서도 꼭 180도가 되지 않는다(테스트가 확인한다).
// 테스트는 이것을 다른 방법(빛을 눈에서 쏘아 거울에 튕기며 따라가는 광선 추적)으로 다시 센다.
//
// 각의 단위는 도. 거울이 비치는 자리(경첩에서 본 각)는 0 이상 360 미만으로 적는다.

export const MIN_ANGLE = 20;
export const MAX_ANGLE = 180;
export const STEP = 5;
/** 거울을 돌려 만들 수 있는 각 모두(작은 것부터) */
export const ANGLES = Array.from({ length: (MAX_ANGLE - MIN_ANGLE) / STEP + 1 }, (_, index) => MIN_ANGLE + index * STEP);
/** 물고기 자리: 가 거울 쪽, 가운데, 나 거울 쪽 */
export const SPOTS = ['low', 'mid', 'high'];
/** 자리마다 가운데 줄에서 떨어진 쪽(-1은 가 거울 쪽, 1은 나 거울 쪽). 떨어진 정도는 각의 10분의 3이다 */
const SIDE = { low: -1, mid: 0, high: 1 };
/** 경첩에서 본 물고기의 자리 비율(10분의 몇) */
const TENTHS = 3;

export const validAngle = (angle) => Number.isInteger(angle) && angle >= MIN_ANGLE && angle <= MAX_ANGLE && angle % STEP === 0;
export const validSpot = (spot) => SPOTS.includes(spot);

/** 진짜 물고기가 가 거울에서 떨어진 각(도) */
export function fishAngle(angle, spot) {
  return (angle * (5 + TENTHS * SIDE[spot])) / 10;
}

/** 0 이상 360 미만으로 */
const around = (degrees) => ((degrees % 360) + 360) % 360;

/**
 * 눈에 보이는 물고기 모두(진짜 물고기 포함).
 * @returns {{k: number, at: number, flip: boolean}[]} k는 펼친 칸(0이 진짜), at은 경첩에서 본 자리(도, 0~360), flip은 거울에 비쳐 뒤집힌 모습인가(k가 홀수)
 */
export function copiesOf(angle, spot) {
  if (!validAngle(angle) || !validSpot(spot)) throw new Error(`없는 판이에요: ${angle}, ${spot}`);
  const s = SIDE[spot];
  const phi = fishAngle(angle, spot);
  const reach = Math.ceil(180 / angle) + 1;
  const list = [];
  let seam = false;
  for (let k = -reach; k <= reach; k++) {
    // 눈에서 펼친 자리까지(×10): θ(10k ± 3s)
    const odd = Math.abs(k) % 2 === 1;
    const apart = Math.abs(angle * (10 * k + TENTHS * s * (odd ? -1 : 1)));
    if (apart > 1800) continue;
    if (apart === 1800) {
      // 경첩 바로 뒤의 같은 자리: 양쪽 칸에서 한 번씩 나오므로 한 마리로 센다
      if (seam) continue;
      seam = true;
    }
    const at = around(k * angle + (odd ? angle - phi : phi));
    list.push({ k, at, flip: odd });
  }
  return list.sort((a, b) => a.k - b.k);
}

/** 눈에 보이는 물고기는 모두 몇 마리인가(진짜 물고기 포함) */
export const countOf = (angle, spot) => copiesOf(angle, spot).length;

/** 그 자리에서 모두 n마리로 보이는 각 모두(작은 것부터) */
export const anglesFor = (target, spot) => ANGLES.filter((angle) => countOf(angle, spot) === target);

/** 세 자리 어디에 두어도 같은 수로 보이면 그 수, 자리마다 다르면 null */
export function sameEverywhere(angle) {
  const counts = SPOTS.map((spot) => countOf(angle, spot));
  return counts.every((count) => count === counts[0]) ? counts[0] : null;
}

/** 물고기를 어디에 두어도 모두 n마리로 보이는 각 모두 */
export const everyAngles = (target) => ANGLES.filter((angle) => sameEverywhere(angle) === target);

/** 그 자리에서 만들 수 있는 수 모두(작은 것부터) */
export const countsAt = (spot) => [...new Set(ANGLES.map((angle) => countOf(angle, spot)))].sort((a, b) => a - b);

/**
 * 눈에 보이는 거울의 비친 모습(진짜 거울 둘은 빼고): 펼친 칸의 경계 가운데 눈에서 180도 안쪽에 있는 것. 경첩에서 본 자리(도)로 적는다.
 * 각이 360을 똑같이 나누면 양쪽에서 펼친 경계가 뒤쪽에서 꼭 만나 한 바퀴가 같은 칸으로 나뉜다. 아니면 뒤쪽에 넓이가 다른 칸이 하나 남는다(100도는 60도, 25도는 35도).
 */
export function mirrorImages(angle) {
  if (!validAngle(angle)) throw new Error(`없는 각이에요: ${angle}`);
  const reach = Math.ceil(180 / angle) + 1;
  const seen = new Set([0, angle]);
  const list = [];
  for (let k = -reach; k <= reach + 1; k++) {
    // 경계 kθ와 눈(θ/2) 사이(×2): |2kθ − θ|
    if (Math.abs(2 * k * angle - angle) > 360) continue;
    const at = around(k * angle);
    if (seen.has(at)) continue;
    seen.add(at);
    list.push(at);
  }
  return list.sort((a, b) => a - b);
}

/** 한 바퀴를 경첩에서 나눈 칸들(진짜 거울과 비친 거울로). 칸마다 넓이(도)를 경첩에서 본 차례로 적는다 */
export function slicesOf(angle) {
  const lines = [...new Set([0, angle, ...mirrorImages(angle)])].sort((a, b) => a - b);
  return lines.map((at, index) => (index + 1 < lines.length ? lines[index + 1] : lines[0] + 360) - at);
}

// ---- 판 ----
// 판: { goal, targets, spot, move, start }
//   goal     'count'(모두 n마리로 보이게) | 'table'(표의 수마다 그렇게 보이는 각 하나씩) | 'every'(어디에 두어도 n마리인 각) | 'all'(n마리가 되는 각 모두)
//   targets  맞출 수(표는 둘에서 넷, 작은 것부터. 나머지는 하나)
//   spot     처음 물고기 자리
//   move     물고기를 옮길 수 있는가('every'는 늘 옮길 수 있다)
//   start    처음 각
export const GOALS = ['count', 'table', 'every', 'all'];

/** 판을 고쳐도 원래 판이 바뀌지 않게 베낀다 */
export const copyBoard = (board) => ({ goal: board.goal, targets: [...board.targets], spot: board.spot, move: board.move, start: board.start });

export const boardKey = (board) => `${board.goal}:${board.targets.join('-')}:${board.spot}:${board.move ? 1 : 0}:${board.start}`;
export const sameBoard = (a, b) => boardKey(a) === boardKey(b);

/** 판의 규격. 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'board';
  const { goal, targets, spot, move, start } = board;
  if (!GOALS.includes(goal)) return 'goal';
  if (!Array.isArray(targets) || !targets.every((value) => Number.isInteger(value) && value >= 1)) return 'targets';
  if (goal === 'table') {
    if (targets.length < 2 || targets.length > 4) return 'targets';
    if (!targets.every((value, index) => index === 0 || targets[index - 1] < value)) return 'targets';
  } else if (targets.length !== 1) return 'targets';
  if (!validSpot(spot)) return 'spot';
  if (typeof move !== 'boolean' || (goal === 'every' && !move)) return 'move';
  if (!validAngle(start)) return 'start';
  // 맞출 수마다 그렇게 보이는 각이 있다
  const answers = goal === 'every' ? [everyAngles(targets[0])] : targets.map((target) => anglesFor(target, spot));
  if (answers.some((list) => list.length === 0)) return 'none';
  // 처음 모습으로 이미 끝나거나 표가 채워지지 않는다
  if (goal !== 'every' && targets.includes(countOf(start, spot))) return 'start';
  return null;
}

/**
 * 풀이: 맞출 수가 되는 각들. 모든 판이 되는 판이다(되지 않는 판은 규격에서 막는다).
 * @returns {{possible: true, angles: number[], rows: number[][]}} rows는 맞출 수마다의 각들, angles는 그 모두(작은 것부터)
 */
export function solve(board) {
  const { goal, targets, spot } = board;
  const rows = goal === 'every' ? [everyAngles(targets[0])] : targets.map((target) => anglesFor(target, spot));
  const angles = [...new Set(rows.flat())].sort((a, b) => a - b);
  return { possible: true, angles, rows };
}
