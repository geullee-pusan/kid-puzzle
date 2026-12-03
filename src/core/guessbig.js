// 어림 수수께끼의 수와 셈. 순수 함수만 둔다.
// 판에는 어림 수수께끼가 하나나 둘 있다. 아이는 서너 개 가운데 하나를 고르고, 고르면 컴퓨터가 실험(울타리 옮기기, 종이 접기, 단위 바꾸기,
// 칸마다 두 배, 날마다 두 배)을 그려 보인다. 계산은 모두 BigInt로 정확히 한다(소수나 로그로 어림하지 않는다).
// 실제 세상의 값(종이 두께, 높이와 거리, 1년)은 모두 어림한 값이다(아래 값과 "왜 그럴까?"의 끝 장).
//
// 수수께끼(item)의 종류:
//   { kind: 'fence', side, move, options }   한 변이 side미터인 정사각형 밭의 울타리를 모든 변에서 move미터씩 밖으로 옮기면 울타리가 몇 미터 더 들까
//   { kind: 'fold', folds, options }          종이(열 장이 1밀리미터)를 반으로 folds번 접으면 무엇만큼 두꺼울까
//   { kind: 'time', power, story, options }   10을 power번 곱한 만큼의 초(story가 'count'면 1초에 하나씩 세기)는 얼마쯤일까
//   { kind: 'grain', ask: 'cell', cell, options }  첫째 칸에 한 알, 다음 칸마다 두 배. cell번째 칸에는 몇 알쯤일까
//   { kind: 'grain', ask: 'row', over, options }   처음으로 (만, 억, 조, 경 가운데 over번째) 알을 넘는 칸은 몇째 줄에 있을까
//   { kind: 'lily', days, ask, options }      날마다 두 배로 퍼지는 연잎이 days일째에 연못을 다 덮는다. 반(ask 'half')이나 반의 반('quarter')이 덮인 날은
// options는 고를 것들이다(종류마다 차례가 있는 후보에서 고른다. 답이 꼭 하나 들어 있다).
// 판(board)은 { kind: 단계의 갈래, items: [수수께끼, …] }이다.

/** 수수께끼의 종류 */
export const KINDS = ['fence', 'fold', 'time', 'grain', 'lily'];
/** 판의 갈래: 1~5단계와 직접 만든 판 */
export const BOARD_KINDS = ['fence', 'fold', 'time', 'twice', 'mix', 'made'];
export const MAX_ITEMS = 2;

const big = (value) => BigInt(value);
const isInt = (value) => Number.isInteger(value);

// ---- 큰 수 읽기 ----

/**
 * 수를 뒤에서부터 네 자리씩 끊는다(만, 억, 조, 경으로 읽는 자리).
 * @returns {{text: string, at: number}[]} at: 0이면 일의 묶음, 1이면 만, 2면 억, 3이면 조, 4면 경
 */
export function groupsOf(value) {
  const text = big(value).toString();
  const head = text.length % 4 || 4;
  const out = [text.slice(0, head)];
  for (let i = head; i < text.length; i += 4) out.push(text.slice(i, i + 4));
  return out.map((part, index) => ({ text: part, at: out.length - 1 - index }));
}

/** 읽는 꼴: 0뿐인 묶음은 빼고 묶음 앞의 0을 뗀다. 400만 8 → [{400, 1}, {8, 0}] */
export function readOf(value) {
  const v = big(value);
  if (v === 0n) return [{ text: '0', at: 0 }];
  return groupsOf(v)
    .map((group) => ({ text: String(Number(group.text)), at: group.at }))
    .filter((group) => group.text !== '0');
}

/** 앞의 두 숫자만 남기고 나머지는 0으로(내림). 그래서 넘은 것과 못 넘은 것이 바뀌지 않는다 */
export function frontTwo(value) {
  const v = big(value);
  const digits = v.toString().length;
  if (digits <= 2) return v;
  const step = 10n ** big(digits - 2);
  return (v / step) * step;
}

// ---- 울타리 ----

/** 실험에서 바꿔 볼 밭의 한 변(미터): 10미터, 100미터, 1000미터, 1만 미터, 100만 미터 */
export const FIELDS = [10, 100, 1000, 10000, 1000000];
/** 옮기는 거리(미터) */
export const MOVES = [1, 2, 3, 4, 5];

/** 옮기기 전과 뒤의 울타리. 정사각형 둘레를 네 변의 길이로 더한다 */
export function fenceAt(side, move) {
  const s = big(side);
  const d = big(move);
  const before = s * 4n;
  const after = (s + d + d) * 4n;
  return { side: s, move: d, before, after, extra: after - before };
}

/** 울타리의 고를 것: 변마다 한 조각씩(4 × 옮긴 거리), 답, 그리고 밭이 클수록 커지는 값(둘레, 둘레의 10분의 1 …) 가운데 답의 두 배가 넘는 큰 둘 */
export function fenceChoices(side, move) {
  const { before, extra } = fenceAt(side, move);
  const small = big(move) * 4n;
  const large = [];
  for (let cut = 1n; cut <= 1000n; cut *= 10n) {
    if (before % cut === 0n && before / cut >= extra * 2n) large.push(before / cut);
  }
  const picked = large.slice(0, 2);
  if (picked.length === 0) picked.push(extra * 2n);
  return [small, extra, ...picked].map(Number).sort((a, b) => a - b);
}

// ---- 종이 접기 ----

/** 종이 한 장은 0.1밀리미터(열 장이 1밀리미터). 두께는 0.1밀리미터를 단위로 센다 */
export const MAX_FOLDS = 52;
/** 견주어 볼 높이와 거리: 낮은 차례. 값은 밀리미터(어림한 값) */
export const LANDMARKS = ['coin', 'book', 'person', 'apart', 'plane', 'station', 'moon', 'sun'];
export const LANDMARK_MM = {
  coin: 2n, // 동전 두께 2밀리미터
  book: 50n, // 두꺼운 책 5센티미터
  person: 1700n, // 어른 키 1미터 70센티미터
  apart: 90000n, // 30층 아파트 90미터
  plane: 10000000n, // 비행기가 나는 높이 10킬로미터
  station: 400000000n, // 우주 정거장 400킬로미터
  moon: 380000000000n, // 달 38만 킬로미터(평균 38만 4400)
  sun: 150000000000000n, // 태양 1억 5000만 킬로미터(평균 1억 4960만)
};

/** 접은 횟수 → 종이 장 수(2를 그만큼 곱한 수) */
export const sheetsOf = (folds) => 2n ** big(folds);
/** 접은 두께(0.1밀리미터 단위). 장 수와 같다 */
export const tenthsOf = (folds) => sheetsOf(folds);

/** 그 높이를 처음으로 넘거나 닿는 접은 횟수 */
export function foldsToPass(key) {
  const goal = LANDMARK_MM[key] * 10n;
  let folds = 0;
  while (tenthsOf(folds) < goal) folds += 1;
  return folds;
}

/**
 * 접은 두께에 가장 가까운 높이(몇 배 차이인지로 견준다). 이웃한 두 높이 A < B 사이에서는 두께의 제곱과 A × B를 견준다.
 * 같은 경우는 없다(2의 거듭제곱의 제곱은 A × B × 100과 같아질 수 없는 값들이다. 테스트가 0~52번을 모두 본다).
 */
export function nearestLandmark(folds) {
  const t = tenthsOf(folds);
  let at = 0;
  while (at < LANDMARKS.length - 1) {
    const a = LANDMARK_MM[LANDMARKS[at]] * 10n;
    const b = LANDMARK_MM[LANDMARKS[at + 1]] * 10n;
    if (t * t < a * b) break;
    at += 1;
  }
  return LANDMARKS[at];
}

/** 가장 가까운 높이와 몇 배 차이인지(작은 쪽으로 나눈 값의 분자와 분모) */
export function foldRatio(folds) {
  const t = tenthsOf(folds);
  const l = LANDMARK_MM[nearestLandmark(folds)] * 10n;
  return t >= l ? { num: t, den: l } : { num: l, den: t };
}

/** 가장 가까운 높이와 두 배 안쪽으로 가까운가(사다리와 직접 만든 판에서 맞혀 볼 수 있는 물음) */
export function foldClear(folds) {
  const { num, den } = foldRatio(folds);
  return num <= den * 2n;
}

/**
 * 두께를 읽기 좋은 단위로: 1밀리미터보다 얇으면 { unit: 'under' }, 10센티미터보다 얇으면 밀리미터, 1미터보다 얇으면 센티미터,
 * 1킬로미터보다 얇으면 미터, 그보다 두꺼우면 킬로미터로 센 정수에서 앞의 두 숫자만 남긴 값(내림).
 */
export function thicknessOf(folds) {
  const t = tenthsOf(folds); // 0.1밀리미터
  if (t < 10n) return { unit: 'under', value: 0n };
  const mm = t / 10n;
  if (mm < 100n) return { unit: 'mm', value: frontTwo(mm) };
  if (mm < 1000n) return { unit: 'cm', value: frontTwo(mm / 10n) };
  if (mm < 1000000n) return { unit: 'm', value: frontTwo(mm / 1000n) };
  return { unit: 'km', value: frontTwo(mm / 1000000n) };
}

/** 그 두께가 넘은(닿은) 높이들 */
export function passedOf(folds) {
  const t = tenthsOf(folds);
  return LANDMARKS.filter((key) => t >= LANDMARK_MM[key] * 10n);
}

// ---- 시간 ----

/** 10을 power번 곱한 초(power 1~12). 1년은 365일로 센다 */
export const POWERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const STORIES = ['sec', 'count'];
/** 칸: 몇 초, 몇 분, 몇 시간, 며칠, 몇 달, 몇 년, 몇십 년, 몇백 년, 몇천 년, 몇만 년. 아래 끝(초). 한 달은 30일로 센다 */
export const BINS = ['sec', 'min', 'hour', 'day', 'month', 'year', 'decade', 'century', 'millennium', 'myriad'];
const DAY = 86400n;
const YEAR = 365n * DAY;
export const BIN_FROM = { sec: 0n, min: 60n, hour: 3600n, day: DAY, month: 30n * DAY, year: YEAR, decade: 10n * YEAR, century: 100n * YEAR, millennium: 1000n * YEAR, myriad: 10000n * YEAR };
/** 실험의 단계: 초 → 분 → 시간 → 날 → 해. 앞 단계를 나누는 수 */
export const TIME_STEPS = ['second', 'minute', 'hour', 'day', 'year'];
export const TIME_DIVIDE = [1n, 60n, 60n, 24n, 365n];

export const secondsOf = (power) => 10n ** big(power);

export function binOf(seconds) {
  let found = BINS[0];
  for (const key of BINS) if (seconds >= BIN_FROM[key]) found = key;
  return found;
}

/** 단위를 차례로 바꾼 값들(나눌 때마다 몫만 남긴다)과 그 단계에서 나누어떨어졌는가 */
export function timeLadder(power) {
  const out = [];
  let value = secondsOf(power);
  let exact = true;
  TIME_STEPS.forEach((unit, at) => {
    if (at > 0) {
      if (value % TIME_DIVIDE[at] !== 0n) exact = false;
      value /= TIME_DIVIDE[at];
    }
    out.push({ unit, value, exact });
  });
  return out;
}

// ---- 칸마다 두 배(쌀알) ----

export const CELLS = 64;
export const ROW = 8;
/** 만, 억, 조, 경의 묶음: 아래 끝 */
export const GROUPS = ['under', 'man', 'eok', 'jo', 'gyeong'];
export const GROUP_FROM = { under: 0n, man: 10n ** 4n, eok: 10n ** 8n, jo: 10n ** 12n, gyeong: 10n ** 16n };
/** 넘는 칸을 묻는 수: 1 만, 2 억, 3 조, 4 경 */
export const OVERS = [1, 2, 3, 4];

export const grainsOf = (cell) => 2n ** big(cell - 1);

export function groupOf(value) {
  let found = GROUPS[0];
  for (const key of GROUPS) if (value >= GROUP_FROM[key]) found = key;
  return found;
}

/** 처음으로 그 묶음(만, 억, 조, 경)에 닿는 칸 */
export function firstCellOver(over) {
  const goal = GROUP_FROM[GROUPS[over]];
  let cell = 1;
  while (grainsOf(cell) < goal) cell += 1;
  return cell;
}

/** 그 묶음에 처음 드는 칸('under'는 첫째 칸). 64칸 안에 없으면 null */
export function firstCellIn(group) {
  if (group === 'under') return 1;
  const cell = firstCellOver(GROUPS.indexOf(group));
  return cell <= CELLS ? cell : null;
}

export const rowOf = (cell) => Math.ceil(cell / ROW);

// ---- 날마다 두 배(연잎) ----

/** 연못은 8 × 8 = 64칸. 다 덮이는 날은 6~60일째 */
export const POND = 64;
export const LILY_DAYS = [6, 60];
export const LILY_ASKS = ['half', 'quarter'];

/** 그날 덮인 넓이: 연못을 1로 볼 때의 분수(분자 1, 분모 2의 거듭제곱) */
export function coveredOf(days, day) {
  return { num: 1n, den: 2n ** big(days - day) };
}

/** 그날 덮인 칸의 수(64칸 가운데). 한 칸이 안 되면 0 */
export function cellsOf(days, day) {
  const { num, den } = coveredOf(days, day);
  return (big(POND) * num) % den === 0n ? (big(POND) * num) / den : 0n;
}

/** 덮인 넓이가 꼭 그만큼(반, 반의 반)인 날 */
export function lilyDay(days, ask) {
  const want = ask === 'half' ? 2n : 4n;
  for (let day = 1; day <= days; day++) {
    const { num, den } = coveredOf(days, day);
    if (num * want === den) return day;
  }
  return null;
}

// ---- 답, 고를 것, 실험 ----

/** 수수께끼의 답(고를 것 가운데 하나와 같은 값) */
export function answerOf(item) {
  if (item.kind === 'fence') return Number(fenceAt(item.side, item.move).extra);
  if (item.kind === 'fold') return nearestLandmark(item.folds);
  if (item.kind === 'time') return binOf(secondsOf(item.power));
  if (item.kind === 'grain') return item.ask === 'cell' ? groupOf(grainsOf(item.cell)) : rowOf(firstCellOver(item.over));
  return lilyDay(item.days, item.ask);
}

/** 고를 것의 후보(차례대로). 울타리는 정해진 꼴(fenceChoices)이다 */
export function candidatesOf(item) {
  if (item.kind === 'fence') return fenceChoices(item.side, item.move);
  if (item.kind === 'fold') return LANDMARKS.slice();
  if (item.kind === 'time') return BINS.slice();
  if (item.kind === 'grain') return item.ask === 'cell' ? GROUPS.slice() : Array.from({ length: ROW }, (_, i) => i + 1);
  return Array.from({ length: item.days }, (_, i) => i + 1);
}

/**
 * 고를 것을 정한다.
 *   울타리는 늘 fenceChoices.
 *   연잎: 'wide'는 [다 덮인 날의 반, 4분의 3쯤 되는 날, 답](반의 반을 물으면 [반, 답, 하루 전]), 'close'는 [다 덮인 날의 반, 끝의 사흘 전, 이틀 전, 하루 전]
 *   나머지: 'wide'는 답과 후보에서 두 칸 넘게 떨어진 것 둘(가까운 것부터), 'close'는 답이 든 이웃한 넷(pos는 답이 몇째에 오는지)
 */
export function choicesFor(item, spread, pos = 0) {
  if (item.kind === 'fence') return fenceChoices(item.side, item.move);
  const answer = answerOf(item);
  if (item.kind === 'lily') {
    const half = Math.floor(item.days / 2);
    let list = [half, item.days - 3, item.days - 2, item.days - 1];
    if (spread === 'wide') list = item.ask === 'half' ? [half, Math.floor((item.days * 3) / 4), answer] : [half, answer, item.days - 1];
    return [...new Set(list)].filter((day) => day >= 1).sort((a, b) => a - b);
  }
  const list = candidatesOf(item);
  const at = list.indexOf(answer);
  if (spread === 'wide') {
    const others = list
      .map((value, index) => ({ value, index }))
      .filter(({ index }) => Math.abs(index - at) >= 2)
      .sort((a, b) => Math.abs(a.index - at) - Math.abs(b.index - at) || a.index - b.index)
      .slice(0, 2)
      .map(({ index }) => index);
    return [at, ...others].sort((a, b) => a - b).map((index) => list[index]);
  }
  const size = Math.min(4, list.length);
  const start = Math.max(0, Math.min(list.length - size, at - pos));
  return list.slice(start, start + size);
}

/** 고를 것의 차례가 후보의 차례와 같은가 */
function inOrder(item, options) {
  if (item.kind === 'fence' || item.kind === 'lily') return options.every((value, i) => i === 0 || value > options[i - 1]);
  const list = candidatesOf(item);
  return options.every((value, i) => list.includes(value) && (i === 0 || list.indexOf(value) > list.indexOf(options[i - 1])));
}

/** 수수께끼가 규격에 맞는가. 맞으면 null, 아니면 까닭 */
export function checkItem(item) {
  if (!item || typeof item !== 'object' || !KINDS.includes(item.kind)) return '수수께끼의 종류가 없어요';
  if (item.kind === 'fence') {
    if (!FIELDS.includes(item.side) || !MOVES.includes(item.move)) return '밭이나 옮기는 거리가 범위 밖이에요';
  } else if (item.kind === 'fold') {
    if (!isInt(item.folds) || item.folds < 1 || item.folds > MAX_FOLDS || !foldClear(item.folds)) return '접는 횟수가 맞혀 볼 수 없는 수예요';
  } else if (item.kind === 'time') {
    if (!POWERS.includes(item.power) || !STORIES.includes(item.story)) return '초의 수가 범위 밖이에요';
  } else if (item.kind === 'grain') {
    if (item.ask === 'cell') {
      if (!isInt(item.cell) || item.cell < 1 || item.cell > CELLS) return '칸이 판 밖이에요';
    } else if (item.ask === 'row') {
      if (!OVERS.includes(item.over)) return '넘는 수가 범위 밖이에요';
    } else return '쌀알 물음의 종류가 없어요';
  } else {
    if (!isInt(item.days) || item.days < LILY_DAYS[0] || item.days > LILY_DAYS[1] || !LILY_ASKS.includes(item.ask)) return '연못의 날이 범위 밖이에요';
  }
  const options = item.options;
  if (!Array.isArray(options) || options.length < 3 || options.length > 4) return '고를 것은 서너 개예요';
  if (new Set(options).size !== options.length) return '같은 고를 것이 있어요';
  if (!inOrder(item, options)) return '고를 것의 차례가 맞지 않아요';
  if (item.kind === 'lily' && options.some((day) => !isInt(day) || day < 1 || day >= item.days)) return '고를 날이 범위 밖이에요';
  if (item.kind === 'fence' && options.some((value) => !isInt(value) || value < 1)) return '고를 길이가 범위 밖이에요';
  if (options.filter((value) => value === answerOf(item)).length !== 1) return '고를 것에 답이 없어요';
  return null;
}

export function checkBoard(board) {
  if (!board || typeof board !== 'object' || !BOARD_KINDS.includes(board.kind)) return '판의 갈래가 없어요';
  if (!Array.isArray(board.items) || board.items.length < 1 || board.items.length > MAX_ITEMS) return '수수께끼는 하나나 둘이에요';
  for (const item of board.items) {
    const problem = checkItem(item);
    if (problem) return problem;
  }
  return null;
}

export function copyItem(item) {
  const base = { kind: item.kind };
  if (item.kind === 'fence') Object.assign(base, { side: item.side, move: item.move });
  if (item.kind === 'fold') Object.assign(base, { folds: item.folds });
  if (item.kind === 'time') Object.assign(base, { power: item.power, story: item.story });
  if (item.kind === 'grain') Object.assign(base, item.ask === 'cell' ? { ask: 'cell', cell: item.cell } : { ask: 'row', over: item.over });
  if (item.kind === 'lily') Object.assign(base, { days: item.days, ask: item.ask });
  return { ...base, options: item.options.slice() };
}
export const copyBoard = (board) => ({ kind: board.kind, items: board.items.map(copyItem) });

/** 판의 답: 수수께끼마다 답 */
export function solve(board) {
  return { possible: true, answers: board.items.map(answerOf) };
}

// ---- 실험 ----

/** 실험의 단계 범위 [처음, 끝] */
export function stepRange(item) {
  if (item.kind === 'fence') return [0, FIELDS.length - 1];
  if (item.kind === 'fold') return [0, MAX_FOLDS];
  if (item.kind === 'time') return [0, TIME_STEPS.length - 1];
  if (item.kind === 'grain') return [1, CELLS];
  return [1, item.days];
}

/** 물은 것이 보이는 단계 */
export function askedStep(item) {
  if (item.kind === 'fence') return FIELDS.indexOf(item.side);
  if (item.kind === 'fold') return item.folds;
  if (item.kind === 'time') return TIME_STEPS.length - 1;
  if (item.kind === 'grain') return item.ask === 'cell' ? item.cell : firstCellOver(item.over);
  return lilyDay(item.days, item.ask);
}

/**
 * 고른 뒤 실험을 펼칠 단계. 답과 같은 것을 고르면 물은 것이 보이는 단계, 다르면 고른 것을 해 보는 단계
 * (접기는 고른 높이를 처음 넘는 횟수, 단위는 분까지, 쌀알은 고른 묶음에 처음 드는 칸이나 고른 줄의 끝 칸, 연잎은 고른 날).
 * 울타리는 늘 물은 밭이다.
 */
export function stepFor(item, choice) {
  const [low, high] = stepRange(item);
  const clamp = (value) => Math.max(low, Math.min(high, value));
  if (choice === answerOf(item) || item.kind === 'fence') return askedStep(item);
  if (item.kind === 'fold') return clamp(foldsToPass(choice));
  if (item.kind === 'time') return 1;
  if (item.kind === 'grain') return item.ask === 'cell' ? clamp(firstCellIn(choice) ?? CELLS) : clamp(choice * ROW);
  return clamp(choice);
}

/** 글로 적은 수수께끼(사다리와 테스트가 쓴다): 'fence 10 1', 'fold 42', 'time 6 sec', 'grain cell 64', 'grain row 2', 'lily 30 half' */
export function readItem(text, spread = 'wide', pos = 0) {
  const [kind, a, b] = text.split(' ');
  let item;
  if (kind === 'fence') item = { kind, side: Number(a), move: Number(b) };
  else if (kind === 'fold') item = { kind, folds: Number(a) };
  else if (kind === 'time') item = { kind, power: Number(a), story: b };
  else if (kind === 'grain') item = a === 'cell' ? { kind, ask: 'cell', cell: Number(b) } : { kind, ask: 'row', over: Number(b) };
  else item = { kind: 'lily', days: Number(a), ask: b };
  return { ...item, options: choicesFor(item, spread, pos) };
}
