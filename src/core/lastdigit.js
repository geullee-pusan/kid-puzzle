// 끝자리의 되풀이: 판의 꼴, 칸에 적는 끝자리(또는 요일), 되풀이 찾기, 답과 사실. 순수 함수만 둔다.
// 같은 수를 자꾸 곱한 수의 끝자리를 묻는다. 아이는 곱하지 않는다. 컴퓨터가 곱해서 칸에 끝자리를 적고, 아이는 되풀이를 보고 먼 곳을 짐작한다.
// 물음은 셋이다.
//   digit  "a를 n번 곱한 수의 끝자리는?" (답 0~9)
//   week   "오늘은 월요일. a를 n번 곱한 수만큼 날이 지나면 무슨 요일?" (답 0~6, 0이 월요일)
//   sum    "a를 n번 곱한 수와 b를 n번 곱한 수를 더하면 끝자리는?" (답 0~9)
// 답은 두 길로 정한다. 되풀이(cycleOf)로 짐작한 칸의 값과, BigInt로 끝까지 곱한 수의 끝자리(factsOf). 둘이 다르면 판을 내지 않는다(checkBoard).
// 테스트는 이것과 따로, 끝자리만 남기며 한 번씩 곱해 가는 길과 숫자 배열의 세로 곱셈으로 다시 센다.
//
// 판: { kind(단계의 갈래 few, far, other, week, sum이나 직접 만든 판 made), ask('digit' | 'week' | 'sum'), bases: [곱하는 수 하나, sum은 둘], times: 곱한 횟수 }
// 값은 모두 JSON으로 적을 수 있는 수와 글자다(공책과 하던 판에 그대로 적는다).

/** 판의 갈래: 1~5단계와 직접 만든 판 */
export const BOARD_KINDS = ['few', 'far', 'other', 'week', 'sum', 'made'];
export const ASKS = ['digit', 'week', 'sum'];
/** 판의 갈래마다의 물음(직접 만든 판은 digit이나 week) */
export const ASK_OF = { few: 'digit', far: 'digit', other: 'digit', week: 'week', sum: 'sum' };
/** 곱하는 수와 횟수의 범위 */
export const LIMITS = { base: [2, 9999], times: [2, 1000] };
/** 칸의 줄에 적을 수 있는 가장 많은 칸. 물음의 횟수보다 하나 적게까지만 적는다(답 칸은 적지 않는다) */
export const STRIP_MAX = 12;
/** 곱한 수를 숫자 그대로 보여 주는 숫자 개수의 위 끝(네 자리씩 끊어 만, 억, 조까지). 이보다 길면 숫자의 개수만 적는다 */
export const SHOW_DIGITS = 16;

/** 물음마다 끝자리를 보는 수: 끝자리는 10으로, 요일은 7로 */
export const modOf = (ask) => (ask === 'week' ? 7 : 10);

const isInt = (value, [low, high]) => Number.isInteger(value) && value >= low && value <= high;

/** 판이 쓸 수 있는 꼴인가. 쓸 수 있으면 null, 아니면 까닭 한 마디 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  if (!BOARD_KINDS.includes(board.kind)) return 'kind';
  if (!ASKS.includes(board.ask)) return 'ask';
  if (board.kind !== 'made' && ASK_OF[board.kind] !== board.ask) return 'ask';
  if (board.kind === 'made' && board.ask === 'sum') return 'ask';
  if (!Array.isArray(board.bases) || board.bases.length !== (board.ask === 'sum' ? 2 : 1)) return 'bases';
  if (!board.bases.every((base) => isInt(base, LIMITS.base))) return 'bases';
  if (board.ask === 'sum' && board.bases[0] === board.bases[1]) return 'bases';
  if (!isInt(board.times, LIMITS.times)) return 'times';
  // 되풀이로 짐작한 답과 끝까지 곱한 수가 같아야 낸다
  if (answerOf(board) !== factsOf(board).answer) return 'mismatch';
  return null;
}

export const copyBoard = (board) => JSON.parse(JSON.stringify(board));

/** 칸의 줄에 적을 수 있는 칸의 수: 열두 칸, 그리고 물을 칸보다 앞까지 */
export const limitOf = (board) => Math.min(STRIP_MAX, board.times - 1);

/** base를 k번 곱한 수를 m으로 나눈 나머지(곱할 때마다 나머지만 남긴다. k는 1 이상) */
export function residue(base, k, m) {
  let value = base % m;
  const step = base % m;
  for (let at = 1; at < k; at++) value = (value * step) % m;
  return value;
}

/**
 * 되풀이: base를 1번, 2번, … 곱한 수를 m으로 나눈 나머지는 언젠가 앞에 나온 값으로 돌아온다(값이 m가지뿐이다).
 * 처음 같은 값이 다시 나오는 곳을 찾는다. 앞(lead)은 되풀이에 들기 전의 칸 수, values는 되풀이하는 칸의 값들.
 * 끝자리(10)와 요일(7)에서는 늘 첫 칸부터 되풀이한다(lead 0). 테스트가 2~9999 모두 확인한다.
 * @returns {{lead: number, values: number[]}}
 */
export function cycleOf(base, m) {
  const seen = new Map();
  const list = [];
  let value = base % m;
  for (let k = 1; !seen.has(value); k++) {
    seen.set(value, k);
    list.push(value);
    value = (value * (base % m)) % m;
  }
  const lead = seen.get(value) - 1;
  return { lead, values: list.slice(lead) };
}

/** 되풀이로 k번째 칸의 값을 짐작한다(끝까지 곱하지 않는다) */
export function valueAt(cycle, k) {
  const { lead, values } = cycle;
  if (k <= lead) return null;
  return values[(k - lead - 1) % values.length];
}

/** 판의 줄마다의 되풀이(sum은 두 줄) */
export const cyclesOf = (board) => board.bases.map((base) => cycleOf(base, modOf(board.ask)));

/** 칸 하나의 값: 줄마다의 끝자리(또는 요일). 요일은 월요일에서 그만큼 지난 날(0이 월요일) */
export function cellOf(board, k) {
  return board.bases.map((base) => residue(base, k, modOf(board.ask)));
}

/** 되풀이로 짐작한 답. sum은 두 줄의 끝자리를 더한 수의 끝자리 */
export function answerOf(board) {
  const values = cyclesOf(board).map((cycle) => valueAt(cycle, board.times));
  if (board.ask === 'sum') return (values[0] + values[1]) % 10;
  return values[0];
}

/** 고를 수 있는 답 */
export const choicesOf = (board) => (board.ask === 'week' ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

/** base를 times번 곱한 수(BigInt) */
export const powerOf = (base, times) => BigInt(base) ** BigInt(times);

/**
 * 컴퓨터가 끝까지 곱한 사실: 줄마다 곱한 수의 숫자 개수와 끝자리(요일은 지난 날로 본 요일), sum은 더한 수의 숫자 개수와 끝자리.
 * answer는 끝까지 곱한 수로 본 답이다.
 */
export function factsOf(board) {
  const m = BigInt(modOf(board.ask));
  const rows = board.bases.map((base) => {
    const value = powerOf(base, board.times);
    return { base, digits: value.toString().length, value: Number(value % m) };
  });
  if (board.ask === 'sum') {
    const total = powerOf(board.bases[0], board.times) + powerOf(board.bases[1], board.times);
    return { rows, total: { digits: total.toString().length, value: Number(total % 10n) }, answer: Number(total % 10n) };
  }
  return { rows, total: null, answer: rows[0].value };
}

/**
 * 되풀이의 마디로 늘어놓기: 한 줄의 되풀이 칸 수(period), 다 찬 마디의 수(full), 그 뒤에 더 가는 칸 수(rest).
 * blocks는 그림에 그릴 마디들(첫 두 마디, 건너뛴 마디의 수, 마지막 다 찬 마디, 남은 칸들)이다. 물음의 칸은 맨 마지막 값이다.
 */
export function layoutOf(base, ask, times) {
  const cycle = cycleOf(base, modOf(ask));
  const period = cycle.values.length;
  const full = Math.floor((times - cycle.lead) / period);
  const rest = (times - cycle.lead) % period;
  const block = (index) => ({ from: cycle.lead + index * period + 1, to: cycle.lead + (index + 1) * period, values: cycle.values.slice() });
  const blocks = [];
  let skipped = 0;
  if (full <= 4) {
    for (let index = 0; index < full; index++) blocks.push(block(index));
  } else {
    blocks.push(block(0), block(1));
    skipped = full - 3;
    blocks.push(block(full - 1));
  }
  if (rest > 0) blocks.push({ from: cycle.lead + full * period + 1, to: times, values: cycle.values.slice(0, rest) });
  return { period, full, rest, lead: cycle.lead, blocks, skipped, last: valueAt(cycle, times) };
}

/**
 * 마디 보기(도구): 칸을 shown칸까지 적었을 때, 처음 값이 다시 나왔으면 마디로 나눈다. 아직이면 null.
 * 다 찬 마디의 수(full)와 덜 찬 마디의 칸 수(part)를 낸다.
 */
export function marksOf(base, ask, shown) {
  const cycle = cycleOf(base, modOf(ask));
  const period = cycle.values.length;
  if (shown < cycle.lead + period + 1) return null;
  return { period, lead: cycle.lead, full: Math.floor((shown - cycle.lead) / period), part: (shown - cycle.lead) % period };
}

/** 풀이: 답과 끝까지 곱한 사실 */
export function solve(board) {
  const facts = factsOf(board);
  return { possible: true, answer: answerOf(board), digits: facts.total ? facts.total.digits : facts.rows[0].digits };
}

/**
 * 큰 수를 뒤에서부터 네 자리씩 끊는다(맨 앞 묶음은 짧을 수 있다). at은 묶음의 자리(0은 일, 1은 만, 2는 억, 3은 조).
 * @param {bigint} value
 */
export function groupsOf(value) {
  const text = value.toString();
  const head = text.length % 4 || 4;
  const out = [text.slice(0, head)];
  for (let at = head; at < text.length; at += 4) out.push(text.slice(at, at + 4));
  return out.map((part, index) => ({ text: part, at: out.length - 1 - index }));
}

/** 곱한 수를 보여 줄 꼴: 숫자가 열여섯 개까지면 수 그대로(네 자리 묶음), 넘으면 숫자의 개수만 */
export function shownNumber(base, k) {
  const value = powerOf(base, k);
  const digits = value.toString().length;
  return digits <= SHOW_DIGITS ? { groups: groupsOf(value), digits } : { groups: null, digits };
}
