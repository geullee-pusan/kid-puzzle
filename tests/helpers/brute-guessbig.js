// 어림 수수께끼를 풀이 프로그램(src/core/guessbig.js)과 다른 방법으로 다시 셈한다.
//   울타리: 네 꼭짓점의 좌표를 따라 걸으며 둘레를 잰다(옮기기 전과 뒤).
//   접기와 쌀알: 글자로 적은 수를 세로 덧셈으로 두 배씩 한다(2를 곱하는 셈을 쓰지 않는다). 묶음(만, 억, 조, 경)은 숫자 개수로 가린다.
//   가장 가까운 높이: 두께와 높이의 몫을 소수로 셈해 몇 배 차이인지 견준다.
//   시간: 보통 수(10을 12번 곱한 수까지는 정확하다)를 단위마다 나눈 몫. 칸은 날, 달, 해의 초와 견준다.
//   연잎: 다 덮인 날에서 하루씩 거꾸로 가며 넓이를 반씩 줄인다.

/** 글자로 적은 수를 두 배로(세로 덧셈) */
export function doubleText(text) {
  let carry = 0;
  let out = '';
  for (let i = text.length - 1; i >= 0; i--) {
    const sum = Number(text[i]) * 2 + carry;
    out = String(sum % 10) + out;
    carry = sum >= 10 ? 1 : 0;
  }
  return carry ? `1${out}` : out;
}

/** 1에서 시작해 n번 두 배 한 수(글자) */
export function doubledText(n) {
  let text = '1';
  for (let i = 0; i < n; i++) text = doubleText(text);
  return text;
}

/** 정사각형 둘레: 꼭짓점을 따라 걷는다 */
function walkAround(corners) {
  let length = 0;
  for (let i = 0; i < corners.length; i++) {
    const [x1, y1] = corners[i];
    const [x2, y2] = corners[(i + 1) % corners.length];
    length += Math.abs(x2 - x1) + Math.abs(y2 - y1);
  }
  return length;
}

export function bruteFence(side, move) {
  const before = walkAround([
    [0, 0],
    [side, 0],
    [side, side],
    [0, side],
  ]);
  const after = walkAround([
    [-move, -move],
    [side + move, -move],
    [side + move, side + move],
    [-move, side + move],
  ]);
  return { before, after, extra: after - before };
}

/** 높이(밀리미터, 어림한 값)를 테스트에 따로 적어 둔다 */
export const MARKS_MM = [
  ['coin', 2],
  ['book', 50],
  ['person', 1700],
  ['apart', 90000],
  ['plane', 1e7],
  ['station', 4e8],
  ['moon', 3.8e11],
  ['sun', 1.5e14],
];

/** 접은 종이의 두께(밀리미터, 소수) */
export const bruteThickMm = (folds) => Number(doubledText(folds)) / 10;

/** 가장 가까운 높이와 몇 배 차이인지(1 이상) */
export function bruteNearest(folds) {
  const t = bruteThickMm(folds);
  let best = null;
  for (const [key, mm] of MARKS_MM) {
    const ratio = Math.max(t / mm, mm / t);
    if (!best || ratio < best.ratio) best = { key, ratio };
  }
  return best;
}

/** 시간의 칸: 보통 수로 */
export function bruteBin(power) {
  const seconds = 10 ** power;
  const day = 24 * 60 * 60;
  const year = 365 * day;
  if (seconds < 60) return 'sec';
  if (seconds < 3600) return 'min';
  if (seconds < day) return 'hour';
  if (seconds < 30 * day) return 'day';
  if (seconds < year) return 'month';
  if (seconds < 10 * year) return 'year';
  if (seconds < 100 * year) return 'decade';
  if (seconds < 1000 * year) return 'century';
  if (seconds < 10000 * year) return 'millennium';
  return 'myriad';
}

/** 단위를 바꾼 몫들: 초, 분, 시간, 날, 해 */
export function bruteTimeSteps(power) {
  const seconds = 10 ** power;
  return [seconds, Math.floor(seconds / 60), Math.floor(seconds / 3600), Math.floor(seconds / 86400), Math.floor(seconds / (365 * 86400))];
}

/** 쌀알의 묶음: 숫자 개수로(1~4개 under, 5~8개 만, 9~12개 억, 13~16개 조, 17개 이상 경) */
export function bruteGroup(cell) {
  const digits = doubledText(cell - 1).length;
  return ['under', 'man', 'eok', 'jo', 'gyeong'][Math.min(4, Math.floor((digits - 1) / 4))];
}

/** 처음으로 그 묶음에 드는 칸(over 1 만, 2 억, 3 조, 4 경)과 그 줄 */
export function bruteFirstOver(over) {
  let cell = 1;
  let text = '1';
  while (text.length < 4 * over + 1) {
    text = doubleText(text);
    cell += 1;
  }
  return { cell, row: Math.ceil(cell / 8) };
}

/** 연잎: 다 덮인 날에서 거꾸로 가며 반씩. 그 넓이가 되는 날 */
export function bruteLily(days, want) {
  let area = 1;
  for (let day = days; day >= 1; day--) {
    if (area === want) return day;
    area /= 2;
  }
  return null;
}

/** 연잎: 그날 덮인 칸(64칸 가운데. 한 칸이 안 되면 0) */
export function bruteCells(days, day) {
  let area = 64;
  for (let d = days; d > day; d--) area /= 2;
  return area >= 1 ? area : 0;
}
