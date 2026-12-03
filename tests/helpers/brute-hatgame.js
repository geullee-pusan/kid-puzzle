// 모자 게임을 다른 방법으로 다시 센다(src/core/hatgame.js의 셈을 쓰지 않는다).
// 모자들을 '해', '달' 글자의 줄로 적고, 친구마다 "보이는 모자들의 글자"를 열쇠로 표에서 할 것을 찾는다.
// 저마다의 표의 열쇠는 그 친구를 뺀 차례대로 이은 글자('해달'), 함께 쓰는 표의 열쇠는 보이는 달의 수다.
// 할 것도 글자로 적는다: '해', '달', '가만히'.

const NAMES = ['해', '달', '가만히'];

/** 친구 n명의 모든 경우를 글자의 줄로(첫 친구부터. 앞 친구가 가장 빨리 바뀐다: 해해해, 달해해, 해달해, …) */
export function allCases(n) {
  return Array.from({ length: 2 ** n }, (_, code) => Array.from({ length: n }, (_, i) => ((code >> i) & 1 ? '달' : '해')));
}

/** 저마다의 표의 열쇠들(줄의 차례): 보는 친구들의 모자 글자를 이은 것. 앞 친구가 가장 빨리 바뀐다 */
export function ownKeys(n) {
  return Array.from({ length: 2 ** (n - 1) }, (_, row) => Array.from({ length: n - 1 }, (_, b) => ((row >> b) & 1 ? '달' : '해')).join(''));
}

/**
 * 작전(수로 적은 표들)을 글자 표로 바꾼다. own: 친구마다 { '해달': '해', … }, shared: { 0: '달', 1: '가만히', … }
 */
export function wordTables(n, table, rules) {
  if (table === 'shared') return Object.fromEntries(rules[0].map((act, moons) => [moons, NAMES[act]]));
  const keys = ownKeys(n);
  return rules.map((row) => Object.fromEntries(row.map((act, at) => [keys[at], NAMES[act]])));
}

/** 경우 하나(글자의 줄)에서 i번째 친구가 할 것 */
function actIn(n, table, tables, hats, i) {
  const seen = hats.filter((_, j) => j !== i);
  if (table === 'shared') return tables[seen.filter((hat) => hat === '달').length];
  return tables[i][seen.join('')];
}

/** 작전 하나로 모든 경우를 따진다: 이긴 경우의 수, 맞게 말한 것과 잘못 말한 것의 수, 진 경우들의 글자 줄 */
export function bruteCount(n, table, rules) {
  const tables = wordTables(n, table, rules);
  let wins = 0;
  let right = 0;
  let wrong = 0;
  const lost = [];
  for (const hats of allCases(n)) {
    let good = 0;
    let bad = 0;
    hats.forEach((hat, i) => {
      const act = actIn(n, table, tables, hats, i);
      if (act === '가만히') return;
      if (act === hat) good += 1;
      else bad += 1;
    });
    right += good;
    wrong += bad;
    if (good >= 1 && bad === 0) wins += 1;
    else lost.push(hats.join(''));
  }
  return { wins, right, wrong, lost };
}

/** 표 하나의 모든 꼴(칸마다 0, 1, 2) */
export function allRows(length) {
  const out = [];
  const walk = (head) => {
    if (head.length === length) {
      out.push(head);
      return;
    }
    for (const act of [0, 1, 2]) walk([...head, act]);
  };
  walk([]);
  return out;
}
