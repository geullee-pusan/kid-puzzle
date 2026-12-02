// 별까지 몇 년의 수와 셈. 순수 함수만 둔다.
// 판에는 "어디까지"(곳)와 "무엇으로"(탈것)가 나온다. 걸리는 시간 = 곳까지의 거리 ÷ 정한 때(1년, 하루, 1시간 …) 동안 가는 거리.
// 쉬지 않고, 늘 같은 빠르기로 간다고 친다. 거리와 빠르기는 모두 어림한 값이다(아래 값과 "왜 그럴까?"의 끝 장).
// 계산은 모두 BigInt로 정확히 한다(걸리는 시간은 분수 그대로 두고, 화면에는 정수 부분의 앞 두 숫자만 남긴다). 소수나 로그로 어림하지 않는다.
//   테스트는 이것을 다른 방법(글자로 적은 수의 세로 나눗셈, 숫자의 개수 세기)으로 다시 구한다.
//
// 칸(rung): 걸리는 시간의 정수 부분의 맨 앞 숫자가 있는 자리. 0이면 1~9, 1이면 10~99, 4면 1만~9만 9999 …(정수 부분의 숫자 개수 − 1).
//   아이는 0~11 칸(1부터 천억까지) 가운데 하나를 고른다. 같은 칸이면 'same', 한 칸 차이면 'near'(어림으로 가까운 것. 틀린 답으로 세지 않는다),
//   두 칸 이상 차이면 'far'다. 선생님은 판정하지 않고 몇 칸 차이인지만 말한다.
//
// 물음(item)은 둘 가운데 하나다.
//   { ask: 'trip', place, ride, unit }            그 곳까지 그 탈것으로 걸리는 시간(unit으로 센 것)의 칸을 고른다
//   { ask: 'ten', place, ride, unit, times }      처음 빠르기로 걸리는 시간은 보여 주고, 빠르기를 times배(10 또는 100)로 했을 때의 칸을 고른다
// 판(board)은 { items: [물음, …] }이다. 모든 판이 답이 있는 판이다.

/** 곳: 가까운 차례. 거리는 킬로미터(어림한 값) */
export const PLACES = ['town', 'busan', 'earth', 'moon', 'sun', 'nearest'];
export const DISTANCE = {
  town: 20n, // 옆 도시
  busan: 400n, // 서울에서 부산까지 길로(고속도로 416킬로미터)
  earth: 40000n, // 지구 한 바퀴(적도 4만 75킬로미터)
  moon: 380000n, // 달(평균 38만 4400킬로미터)
  sun: 150000000n, // 태양(평균 1억 4960만 킬로미터)
  nearest: 40000000000000n, // 태양 다음으로 가장 가까운 항성(4.25광년쯤 = 40조 2000억 킬로미터쯤)
};

/** 탈것: 느린 차례. 빠르기는 1시간에 가는 킬로미터(어림한 값). 빛은 1초에 30만 킬로미터(29만 9792) */
export const RIDES = ['walk', 'bike', 'car', 'train', 'plane', 'rocket', 'light'];
export const SPEED = {
  walk: 4n,
  bike: 20n,
  car: 100n,
  train: 300n,
  plane: 900n,
  rocket: 40000n, // 지구를 벗어나는 빠르기(1초에 11.2킬로미터 = 1시간에 4만 320킬로미터)
  light: 1080000000n, // 1초에 30만 킬로미터 × 3600초
};

/** 시간을 세는 단위: 짧은 차례. 단위 하나가 몇 시간인지 [분자, 분모]. 1년은 365일로 센다 */
export const UNITS = ['second', 'minute', 'hour', 'day', 'year'];
export const HOURS = { second: [1n, 3600n], minute: [1n, 60n], hour: [1n, 1n], day: [24n, 1n], year: [8760n, 1n] };

/** 빠르기를 바꿔 보는 배(1은 처음 빠르기). 물음 'ten'의 배는 10과 100 */
export const TIMES = [1, 10, 100, 1000];
export const TEN_TIMES = [10, 100];

/** 고를 수 있는 칸: 0(1) ~ 11(천억) */
export const RUNG_COUNT = 12;
export const ASKS = ['trip', 'ten'];
export const MAX_ITEMS = 4;

const big = (value) => BigInt(value);
const bgcd = (a, b) => {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y) [x, y] = [y, x % y];
  return x;
};

/** 탈것이 정한 단위 동안 가는 거리(킬로미터). 정수가 아니면 null(화면에 적지 않는다) */
export function perUnit(ride, unit, times = 1) {
  const [num, den] = HOURS[unit];
  const value = SPEED[ride] * big(times) * num;
  return value % den === 0n ? value / den : null;
}

/** 탈것의 카드 맨 위 줄: 빛은 1초에, 나머지는 1시간에 가는 거리 */
export const baseUnitOf = (ride) => (ride === 'light' ? 'second' : 'hour');
export const baseLineOf = (ride, times = 1) => ({ unit: baseUnitOf(ride), value: perUnit(ride, baseUnitOf(ride), times) });

/**
 * 걸리는 시간(분수, 약분한 것): 거리 ÷ (단위 동안 가는 거리).
 * @returns {{num: bigint, den: bigint}}
 */
export function timeOf(place, ride, unit, times = 1) {
  const [hn, hd] = HOURS[unit];
  const num = DISTANCE[place] * hd;
  const den = SPEED[ride] * big(times) * hn;
  const g = bgcd(num, den);
  return { num: num / g, den: den / g };
}

/** 분수의 정수 부분 */
export const wholeOf = (time) => time.num / time.den;

/** 수(BigInt)의 숫자 개수 */
export const digitsOf = (value) => value.toString().length;

/** 칸: 정수 부분의 숫자 개수 − 1. 1보다 작으면 −1 */
export function rungOf(time) {
  const whole = wholeOf(time);
  return whole >= 1n ? digitsOf(whole) - 1 : -1;
}

/** 화면에 적는 값: 정수 부분의 앞 두 숫자만 남기고 나머지는 0으로(내림). 그래서 칸이 바뀌지 않는다 */
export function shownOf(time) {
  const whole = wholeOf(time);
  const d = digitsOf(whole);
  if (d <= 2) return whole;
  const step = 10n ** big(d - 2);
  return (whole / step) * step;
}

/** 고른 칸과 컴퓨터가 센 칸: 'same' | 'near' | 'far'와 몇 칸 차이인지 */
export function closeness(chosen, truth) {
  const gap = Math.abs(chosen - truth);
  return { gap, kind: gap === 0 ? 'same' : gap === 1 ? 'near' : 'far' };
}

/**
 * 수를 뒤에서부터 네 자리씩 끊는다(만, 억, 조로 읽는 자리). 맨 앞 묶음은 앞의 0을 붙이지 않는다.
 * @returns {{text: string, at: number}[]} at: 0이면 일의 묶음, 1이면 만, 2면 억, 3이면 조
 */
export function groupsOf(value) {
  const text = value.toString();
  const head = text.length % 4 || 4;
  const out = [{ text: text.slice(0, head), at: 0 }];
  for (let i = head; i < text.length; i += 4) out.push({ text: text.slice(i, i + 4), at: 0 });
  return out.map((group, index) => ({ text: group.text, at: out.length - 1 - index }));
}

/** 읽는 꼴: 0뿐인 묶음은 빼고, 묶음 앞의 0을 뗀다. 40조 → [{text: '40', at: 3}], 3만 5040 → [{3, 1}, {5040, 0}] */
export function readOf(value) {
  if (value === 0n) return [{ text: '0', at: 0 }];
  return groupsOf(value)
    .map((group) => ({ text: String(Number(group.text)), at: group.at }))
    .filter((group) => group.text !== '0');
}

/** 끝에 붙은 0의 개수 */
export function trailingZeros(value) {
  let count = 0;
  let rest = value;
  while (rest > 0n && rest % 10n === 0n) {
    rest /= 10n;
    count += 1;
  }
  return count;
}

/** 걸리는 시간을 셀 단위를 고른다(직접 만들기): 시간이 1 이상인 가장 긴 단위. 1초도 안 걸리면 null */
export function unitFor(place, ride) {
  return [...UNITS].reverse().find((unit) => rungOf(timeOf(place, ride, unit)) >= 0) ?? null;
}

const timesOk = (item) => (item.ask === 'ten' ? TEN_TIMES.includes(item.times) : item.times === undefined);

/** 물음 하나가 규격에 맞는가: 이름이 맞고, 묻는 시간의 칸이 0~11이다(단위 동안 가는 거리가 정수가 아니면 그 줄은 화면에 적지 않는다) */
export function itemOk(item) {
  if (!item || typeof item !== 'object' || !ASKS.includes(item.ask)) return false;
  if (!PLACES.includes(item.place) || !RIDES.includes(item.ride) || !UNITS.includes(item.unit) || !timesOk(item)) return false;
  const rung = rungOf(timeOf(item.place, item.ride, item.unit, askedTimes(item)));
  return rung >= 0 && rung < RUNG_COUNT;
}

/** 물음이 묻는 빠르기의 배 */
export const askedTimes = (item) => (item.ask === 'ten' ? item.times : 1);

/** 판이 규격에 맞으면 null, 아니면 까닭 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object' || !Array.isArray(board.items)) return 'no-board';
  if (board.items.length < 1 || board.items.length > MAX_ITEMS) return 'items';
  if (!board.items.every(itemOk)) return 'item';
  return null;
}

export const copyItem = (item) => (item.ask === 'ten' ? { ask: 'ten', place: item.place, ride: item.ride, unit: item.unit, times: item.times } : { ask: 'trip', place: item.place, ride: item.ride, unit: item.unit });
export const copyBoard = (board) => ({ items: board.items.map(copyItem) });

/**
 * 물음 하나의 답. 수는 기록에 남길 수 있게 글자로 둔다.
 * @returns {{rung: number, whole: string, shown: string, base: null|{rung: number, shown: string}}} base: 'ten'에서 처음 빠르기로 걸리는 시간
 */
export function solveItem(item) {
  const time = timeOf(item.place, item.ride, item.unit, askedTimes(item));
  const out = { rung: rungOf(time), whole: wholeOf(time).toString(), shown: shownOf(time).toString(), base: null };
  if (item.ask === 'ten') {
    const first = timeOf(item.place, item.ride, item.unit);
    out.base = { rung: rungOf(first), shown: shownOf(first).toString() };
  }
  return out;
}

/** 판을 푼다. 모든 판이 답이 있는 판이다 */
export function solve(board) {
  return { possible: true, items: board.items.map(solveItem) };
}

/** 글로 적은 물음을 읽는다: 'nearest walk year'는 걸리는 시간, 'sun car year x10'은 빠르기를 열 배로 */
export function readItem(text) {
  const [place, ride, unit, times] = text.trim().split(/\s+/);
  if (times) return { ask: 'ten', place, ride, unit, times: Number(times.slice(1)) };
  return { ask: 'trip', place, ride, unit };
}
