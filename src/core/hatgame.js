// 모자 게임: 판의 꼴, 작전 표, 모든 경우 따지기, 가장 많이 이기는 작전 찾기, 아무렇게나 여러 번 해 보기. 순수 함수만 둔다.
// 친구 n명(2~4)이 해 모자나 달 모자를 아무렇게나 하나씩 쓴다. 저마다 남의 모자만 보고 자기 모자는 못 본다.
// 모두 한꺼번에 자기 모자를 말하거나(해, 달) 가만히 있는다. 한 명이라도 맞게 말하고 잘못 말한 사람이 없으면 팀이 이긴다.
// 모자를 쓴 뒤에는 말을 주고받지 않고, 미리 정한 작전(표)대로만 한다.
//
// 모자: 0이 해, 1이 달. 경우(case)는 0 ~ 2^n - 1의 수이고, i번째 자리(비트)가 i번째 친구의 모자다.
// 할 것: 0 해라고 말하기, 1 달이라고 말하기, 2 가만히.
// 표는 두 가지다.
//   own     친구마다 저마다의 표. 줄은 2^(n-1)개이고, 줄 번호의 b번째 자리가 그 친구가 보는 b번째 친구(자기를 뺀 차례)의 모자다.
//   shared  모두 함께 쓰는 표 하나. 줄은 n개이고, 줄 번호는 보이는 달 모자의 수(0 ~ n-1)다.
// 판: { kind, n, table, rules, open, goal, must, name? }
//   kind   given(작전 보고 세기) | one(한 친구의 표) | shared(함께 쓰는 표) | own(저마다의 표) | size(둘이나 넷이면) | made(직접 만든 판)
//   rules  처음 작전. own은 표 n개, shared는 표 하나([[...]])
//   open   아이가 바꿀 수 있는 표의 번호들(given은 빈 목록)
//   goal   count(이기는 경우의 수를 고른다) | most(가장 많이 이기는 작전을 찾는다)
//   must   꼭 이겨야 하는 경우들(없으면 빈 목록)
//   name   given 판의 작전 이름(대본의 열쇠)
// 값은 모두 JSON으로 적을 수 있는 수와 글자다(공책과 하던 판에 그대로 적는다).
import { createRng, seedFrom } from './rng.js';

export const SUN = 0;
export const MOON = 1;
export const QUIET = 2;
export const ACTS = [SUN, MOON, QUIET];
export const SIZES = [2, 3, 4];
export const TABLES = ['own', 'shared'];
export const GOALS = ['count', 'most'];
export const BOARD_KINDS = ['given', 'one', 'shared', 'own', 'size', 'made'];
/** 아무렇게나 씌워 보는 횟수 */
export const RUNS = 1000;

/** 경우의 수 */
export const caseCount = (n) => 2 ** n;
/** 표 하나의 줄 수 */
export const rowCount = (n, table) => (table === 'shared' ? n : 2 ** (n - 1));
/** 표의 수 */
export const tableCount = (n, table) => (table === 'shared' ? 1 : n);
/** 경우 c에서 i번째 친구의 모자 */
export const hatOf = (c, i) => (c >> i) & 1;
/** 경우 c의 모자들 */
export const hatsOf = (n, c) => Array.from({ length: n }, (_, i) => hatOf(c, i));

/** 경우 c에서 i번째 친구가 보는 모자들의 줄 번호(저마다의 표) */
export function seenIndex(n, c, i) {
  let index = 0;
  let bit = 0;
  for (let j = 0; j < n; j++) {
    if (j === i) continue;
    if (hatOf(c, j) === MOON) index |= 1 << bit;
    bit += 1;
  }
  return index;
}

/** 경우 c에서 i번째 친구가 보는 달 모자의 수(함께 쓰는 표의 줄 번호) */
export function moonsSeen(n, c, i) {
  let count = 0;
  for (let j = 0; j < n; j++) if (j !== i && hatOf(c, j) === MOON) count += 1;
  return count;
}

/** 저마다의 표의 줄이 보는 모자들: 그 친구를 뺀 차례대로 [친구 번호, 모자] */
export function rowHats(n, i, row) {
  const out = [];
  let bit = 0;
  for (let j = 0; j < n; j++) {
    if (j === i) continue;
    out.push([j, (row >> bit) & 1]);
    bit += 1;
  }
  return out;
}

/** 경우 c에서 i번째 친구가 쓰는 표의 줄 [표 번호, 줄 번호] */
export function lineOf(board, c, i) {
  return board.table === 'shared' ? [0, moonsSeen(board.n, c, i)] : [i, seenIndex(board.n, c, i)];
}

/** 작전 rules로 경우 c에서 i번째 친구가 할 것 */
export function actOf(board, rules, c, i) {
  const [table, row] = lineOf(board, c, i);
  return rules[table][row];
}

/**
 * 모든 경우를 따진다. 경우마다 모자들, 친구마다 할 것, 맞게(right) 잘못(wrong) 말했는지, 팀이 이겼는지.
 * wins는 이긴 경우의 수, right와 wrong은 모든 경우에서 맞게, 잘못 말한 것의 수다.
 */
export function evaluate(board, rules) {
  const { n } = board;
  const cases = [];
  let wins = 0;
  let right = 0;
  let wrong = 0;
  for (let c = 0; c < caseCount(n); c++) {
    const hats = hatsOf(n, c);
    const acts = hats.map((_, i) => actOf(board, rules, c, i));
    const marks = acts.map((act, i) => (act === QUIET ? null : act === hats[i] ? 'right' : 'wrong'));
    const good = marks.filter((mark) => mark === 'right').length;
    const bad = marks.filter((mark) => mark === 'wrong').length;
    const win = good > 0 && bad === 0;
    if (win) wins += 1;
    right += good;
    wrong += bad;
    cases.push({ c, hats, acts, marks, right: good, wrong: bad, win });
  }
  return { cases, wins, right, wrong, total: caseCount(n) };
}

/** 꼭 이겨야 하는 경우를 모두 이겼는가 */
export const mustKept = (board, result) => (board.must ?? []).every((c) => result.cases[c].win);
/** 진 경우들 */
export const lostCases = (result) => result.cases.filter((item) => !item.win).map((item) => item.c);

const isActs = (row) => Array.isArray(row) && row.every((act) => ACTS.includes(act));

/** 작전이 판의 꼴에 맞는가 */
export function rulesFit(board, rules) {
  if (!Array.isArray(rules) || rules.length !== tableCount(board.n, board.table)) return false;
  return rules.every((row) => isActs(row) && row.length === rowCount(board.n, board.table));
}

export const copyRules = (rules) => rules.map((row) => row.slice());
export const copyBoard = (board) => JSON.parse(JSON.stringify(board));
/** 모두 가만히인 작전 */
export const quietRules = (n, table) => Array.from({ length: tableCount(n, table) }, () => Array(rowCount(n, table)).fill(QUIET));

/** 판이 쓸 수 있는 꼴인가. 쓸 수 있으면 null, 아니면 까닭 한 마디 */
export function checkBoard(board) {
  if (!board || typeof board !== 'object') return 'no-board';
  if (!BOARD_KINDS.includes(board.kind)) return 'kind';
  if (!SIZES.includes(board.n)) return 'n';
  if (!TABLES.includes(board.table)) return 'table';
  if (!GOALS.includes(board.goal)) return 'goal';
  if (!rulesFit(board, board.rules)) return 'rules';
  const tables = tableCount(board.n, board.table);
  if (!Array.isArray(board.open) || board.open.some((at) => !Number.isInteger(at) || at < 0 || at >= tables) || new Set(board.open).size !== board.open.length) return 'open';
  if (board.goal === 'count' && board.open.length > 0) return 'open';
  if (board.goal === 'most' && board.open.length === 0) return 'open';
  if (!Array.isArray(board.must) || board.must.some((c) => !Number.isInteger(c) || c < 0 || c >= caseCount(board.n))) return 'must';
  // 바꿀 표가 많아 모두 따지기 어려운 판은 내지 않는다(저마다의 표는 셋까지)
  if (board.goal === 'most' && spaceOf(board) > SEARCH_MAX) return 'space';
  return null;
}

// ---- 가장 많이 이기는 작전 찾기 ----

/** 모두 따져 볼 작전의 수: 바꿀 수 있는 칸마다 세 가지 */
export const spaceOf = (board) => 3 ** (board.open.length * rowCount(board.n, board.table));
/** 모두 따질 수 있는 작전의 수의 위 끝(저마다의 표 셋, 81 × 81 × 81) */
export const SEARCH_MAX = 531441;

const searched = new Map();

/**
 * 바꿀 수 있는 표만 바꾸어 모든 작전을 따진다. 꼭 이겨야 하는 경우를 지키는 작전 가운데 가장 많이 이기는 수(best)와
 * 그만큼 이기는 작전의 수(count), 그 가운데 처음 찾은 작전(rules), 따진 작전의 수(space)를 낸다.
 * 바꿀 수 없는 표는 판의 rules 그대로다. 같은 판은 한 번만 따진다.
 */
export function bestOf(board) {
  const key = JSON.stringify([board.n, board.table, board.open, board.must, board.open.length === tableCount(board.n, board.table) ? null : board.rules]);
  if (searched.has(key)) return searched.get(key);
  const { n } = board;
  const rows = rowCount(n, board.table);
  const cells = board.open.length * rows;
  const space = 3 ** cells;
  const rules = copyRules(board.rules);
  // 경우마다 친구들이 쓰는 줄을 미리 적어 둔다(줄 번호를 칸 하나의 번호로)
  const lines = [];
  for (let c = 0; c < caseCount(n); c++) lines.push(hatsOf(n, c).map((_, i) => lineOf(board, c, i)));
  const must = new Set(board.must);
  let best = -1;
  let count = 0;
  let found = null;
  const digits = new Array(cells).fill(0);
  for (let code = 0; code < space; code++) {
    // 셋으로 세는 수를 칸에 나눠 적는다(앞 칸부터)
    if (code > 0) {
      let at = 0;
      while (digits[at] === 2) {
        digits[at] = 0;
        at += 1;
      }
      digits[at] += 1;
    }
    for (let k = 0; k < cells; k++) rules[board.open[Math.floor(k / rows)]][k % rows] = digits[k];
    let wins = 0;
    let kept = true;
    for (let c = 0; c < lines.length; c++) {
      let good = 0;
      let bad = 0;
      for (let i = 0; i < n; i++) {
        const act = rules[lines[c][i][0]][lines[c][i][1]];
        if (act === QUIET) continue;
        if (act === hatOf(c, i)) good += 1;
        else bad += 1;
      }
      const win = good > 0 && bad === 0;
      if (win) wins += 1;
      else if (must.has(c)) kept = false;
    }
    if (!kept) continue;
    if (wins > best) {
      best = wins;
      count = 1;
      found = copyRules(rules);
    } else if (wins === best) count += 1;
  }
  const result = { best, count, rules: found, space };
  searched.set(key, result);
  return result;
}

/** 판의 목표: count 판은 처음 작전이 이기는 경우의 수, most 판은 가장 많이 이기는 수 */
export const targetOf = (board) => (board.goal === 'count' ? evaluate(board, board.rules).wins : bestOf(board).best);

/** 풀이: 목표와 그 작전 */
export function solve(board) {
  if (board.goal === 'count') return { possible: true, answer: evaluate(board, board.rules).wins, rules: copyRules(board.rules) };
  const found = bestOf(board);
  return { possible: true, answer: found.best, rules: found.rules, count: found.count, space: found.space };
}

/** 이 작전으로 판이 끝나는가: count 판은 고른 수가 맞을 때(여기서는 보지 않는다), most 판은 목표만큼 이기고 꼭 이겨야 하는 경우를 지켰을 때 */
export function reached(board, rules) {
  if (board.goal !== 'most') return false;
  const result = evaluate(board, rules);
  return result.wins === targetOf(board) && mustKept(board, result);
}

// ---- 아무렇게나 여러 번 ----

/** 모자를 아무렇게나 times번 씌워 보고 이긴 횟수를 센다(시드 난수. 같은 작전, 같은 시드는 늘 같다) */
export function runMany(board, rules, seed, times = RUNS) {
  const rng = createRng(seedFrom('hatgame-run', board.n, board.table, JSON.stringify(rules), seed));
  const result = evaluate(board, rules);
  let wins = 0;
  for (let k = 0; k < times; k++) {
    let c = 0;
    for (let i = 0; i < board.n; i++) if (rng() < 0.5) c |= 1 << i;
    if (result.cases[c].win) wins += 1;
  }
  return wins;
}

// ---- 정해 둔 작전 ----

/** 저마다의 표로 펼친 작전(함께 쓰는 표는 친구마다 같은 줄을 보도록 늘어놓는다) */
export function ownRules(board, rules) {
  if (board.table === 'own') return copyRules(rules);
  const n = board.n;
  return Array.from({ length: n }, (_, i) => Array.from({ length: rowCount(n, 'own') }, (_, row) => rules[0][rowHats(n, i, row).filter(([, hat]) => hat === MOON).length]));
}

/**
 * 셋이 6가지에서 이기는 작전: 지는 두 경우가 lose와 그 반대(모자가 모두 바뀐 경우)가 되게 한다.
 * 친구마다, 보이는 두 모자가 lose의 그 두 모자와 같으면 lose의 자기 모자와 반대를, 반대 경우의 두 모자와 같으면 그 경우의 자기 모자와 반대를 말하고, 아니면 가만히.
 */
export function pairRules(lose) {
  const n = 3;
  const other = (caseCount(n) - 1) ^ lose;
  return Array.from({ length: n }, (_, i) => Array.from({ length: rowCount(n, 'own') }, (_, row) => {
    if (row === seenIndex(n, lose, i)) return 1 - hatOf(lose, i);
    if (row === seenIndex(n, other, i)) return 1 - hatOf(other, i);
    return QUIET;
  }));
}
