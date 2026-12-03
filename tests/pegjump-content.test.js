// 뛰어넘어 없애기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 무늬는 색만이 아니라 표시로도 다르다,
// 까닭(세 수가 함께 바뀐다, 짝수 홀수)은 "왜 그럴까?"에서만, 이름(바뀌지 않는 것, 나머지)은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { FIRST_NO, LADDER, generateBoard } from '../src/core/pegjump-ladder.js';
import { MAKE_COLS, MAKE_MAX, MAKE_ROWS, blockOf, checkBoard, solve, startState } from '../src/core/pegjump.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteCounts, bruteMoves, brutePath, bruteReach } from './helpers/brute-pegjump.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/pegjump.json'));
const html = read('index.html');
const code = read('src/formats/pegjump.js');
const board = read('src/ui/pegjump-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 4, f: 3, n: 5, no: 3, total: 10, face: '세모', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'rows', 'target', 'patterns', 'numbers', 'arrow', 'marks'];

function allStrings(value, path = '') {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, index) => allStrings(item, `${path}[${index}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .filter(([key]) => !key.startsWith('_') && !DATA_KEYS.includes(key))
      .flatMap(([key, item]) => allStrings(item, path ? `${path}.${key}` : key));
  }
  return [];
}
const strings = allStrings(T);

function visibleText(source) {
  const labels = [...source.matchAll(/aria-label="([^"]*)"/g)].map((match) => match[1]);
  const body = source
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  return [...labels, body].join(' ');
}
const part = (from, to) => {
  const at = html.lastIndexOf('<', html.indexOf(from));
  return html.slice(at, html.lastIndexOf('<', html.indexOf(to, html.indexOf(from))));
};
const pad = part('id="pegjump-pad"', 'id="orchard-pad"');
const foot = part('id="pegjump-count"', 'id="orchard-count"');
const own = [part('id="pegjump-title"', 'id="orchard-title"'), part('id="pegjump-tool"', 'id="orchard-tool"'), part('id="pegjump-board"', 'id="orchard-board"'), foot, pad, part('id="make-pegjump"', 'id="make-orchard"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const figures = T.why.flatMap((slide) => slide.figures);
/** 그림 하나를 판으로 */
const boardOf = (item) => ({ rows: item.rows, target: item.target ?? null, pick: false });
/** 그림의 글 "동그라미 2개, 세모 2개, 네모 3개예요" → [2, 2, 3] */
const countsIn = (note) => {
  const match = note.match(/^동그라미 (\d+)개, 세모 (\d+)개, 네모 (\d+)개예요$/);
  return match ? match.slice(1).map(Number) : null;
};

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '뛰어넘어 없애기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['한 줄과 세 줄', '작은 모양', '빈칸 고르기', '깃발 구멍', '큰 판', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  // 4단계의 그림은 처음 만나는 안 되는 판이다
  assert.equal(solve(generateBoard(4, T.levels[3].picture.seed).board).possible, false);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'line', 'shape', 'start', 'target']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'line', 'made', 'shape', 'start', 'target']);
  assert.deepEqual(T.patterns, ['동그라미', '세모', '네모']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"에는 되는 판이라는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요\.|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  for (const key of ['possible-press', 'possible-press-untried']) assert.match(T.play[key], /^이 판은 말 하나만 남길 수 있어요\./);
  for (const key of ['possible-press-flag', 'possible-press-flag-untried']) assert.match(T.play[key], /^이 판은 마지막 말을 깃발 구멍에 남길 수 있어요\./);
  // 되는 판은 실제로 하나만 남겨야 끝난다. "불가능해요"로는 안 되는 판만 끝난다
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.match(code, /if \(correct\) \{\s*frame\.finish\('solved'\);\s*return;\s*\}/);
  assert.match(code, /if \(isGoal\(round\.board, after\)\) \{[\s\S]{0,200}?frame\.finish\('solved'\);/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 더 뛸 수 없으면 사실과 할 수 있는 일을 말하고 판은 이어진다
  assert.equal(fill(T.play.stuck, { n: 4 }), '말이 4개 남았고 더 뛸 수 있는 말이 없어요. 무르거나 처음으로 돌아갈 수 있어요.');
  // 뛸 수 없는 곳을 누르면 까닭 한 줄(사실)을 판 아래에 적는다
  assert.deepEqual(Object.keys(T.refuse).sort(), ['no-over', 'not-empty', 'not-line', 'pick-first']);
  assert.match(code, /flash = T\.refuse\[result\.why\];/);
  // 판 아래에는 남은 말의 수(도구를 켜면 무늬마다의 수)만 적는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|jumpCount|impossibleCount|patternCount|refusedCount|stuckCount/, line.trim());
  assert.match(visibleText(foot), /남은 말\s+0\s*개/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(T.play['reset-pick'], /^처음 모습으로 돌아왔어요\./);
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(round\.board\.pick \? T\.play\['reset-pick'\] : T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 가로나 세로로 뛰고 넘긴 말이 빠진다고 말한다. 한 번 뛰는 것은 오른쪽 칸에 그림과 함께 보인다', () => {
  for (const rule of Object.values(T.rules)) for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${rule} ${ask}`) <= 3, `${rule} ${ask}`);
  for (const rule of Object.values(T.rules)) {
    assert.match(rule, /가로나 세로로|옆 말 너머/);
    assert.match(rule, /빠져요\.$/);
  }
  assert.match(T.rules.jump, /가로나 세로로만 뛰고/);
  assert.match(T.example, /뛰어넘으면 가운데 말이 빠져요\.$/);
  assert.match(code, /const EXAMPLE = \{ rows: \['oo_'\], target: null, pick: false \};/);
  assert.match(code, /drawBoard\(\$\('pegjump-example'\), \{ board: EXAMPLE, arrow: \[\[0, 0\], \[0, 2\]\], small: true \}\);/);
  // 보기 그림의 뛰기는 규칙에 맞는다
  assert.deepEqual(brutePath(['oo_'], [{ from: [0, 0], to: [0, 2] }]), ['__o']);
  // 1~3단계(모두 되는 판)에는 "불가능해요" 단추가 없다
  assert.match(code, /const hasImpossible = \(round\) => \['target', 'big', 'made'\]\.includes\(round\.mode\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 101);
  const mine = guides[82];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^칸을 눌러 구멍을 뚫고/);
  assert.match(mine, /말 하나만 남길 수 없는 판도 만들 수 있을까요\?$/);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 까닭은 힌트에 없다', () => {
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|늘 |\d|짝수|홀수|무늬|동그라미|세모|네모|나머지/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.labels.peg, { no: 2 }), '2번째 구멍, 말');
  assert.equal(fill(T.right['done-back'], { n: 6, k: 2 }), '말 6개에서 하나만 남겼어요. 2번 무르거나 되돌렸어요.');
  assert.equal(fill(T.right.reason, { n: 2, k: 2, f: 3 }), '처음 말은 동그라미 2개, 세모 2개, 네모 3개였어요.');
  assert.equal(fill(T.right['reason-flag'], { face: '동그라미' }), '깃발 구멍은 동그라미 무늬예요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.example, T['flag-note'], T.side.open, ...Object.values(T.rules), ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), ...Object.entries(T.solution).filter(([key]) => !key.endsWith('note')).map(([, text]) => text), ...Object.entries(T.make).filter(([key]) => typeof T.make[key] === 'string' && !key.startsWith('picture') && !['brush-title', 'clear'].includes(key)).map(([, text]) => text), ...Object.values(T.make['brush-notes']), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of [...Object.values(T.status), ...Object.values(T.refuse), T['pattern-note']]) assert.match(text, /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of [...Object.values(T.status), ...Object.values(T.refuse), T['pattern-note']]) assert.ok([...text].length <= 24, text);
  for (const [key, text] of Object.entries(T.solution).filter(([name]) => name.endsWith('note'))) assert.match(text, /요$/, key);
  for (const key of ['picture-step', 'picture-end', 'picture-pattern', 'picture-finals']) assert.match(fill(T.make[key], VALUES), /요$/, key);
  for (const item of figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭과 이름은 "왜 그럴까?"에서만 말하고, 이름(바뀌지 않는 것, 나머지)은 그 끝 장에서만 꺼낸다. 도구는 될지 안 될지 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /바뀌지 않는 것|나머지/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /짝수|홀수|함께 바뀌|하나씩 바뀌/, path);
  }
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다(무늬의 이름과 단추 글은 대본에서 채운다)
  assert.doesNotMatch(own, /짝수|홀수|두 색|세 색|같은 색|다른 색|색마다|한 색|나머지|바뀌지 않|동그라미|세모|네모|무늬/);
  assert.doesNotMatch(visibleText(html), /바뀌지 않는 것|3으로 나눈/);
  assert.match(T.why.at(-1).say, /바뀌지 않는 것이라고 불러요\./);
  assert.match(T.why.at(-1).say, /3으로 나눈 나머지예요\./);
  // 도구의 이름: 판에 입힌 것이 무엇인지만 말한다. 다른 형식의 도구 이름과 겹치지 않는다
  assert.deepEqual([T.tool.off, T.tool.on], ['세 가지 무늬', '세 가지 무늬 끄기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'pegjump.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    assert.ok(!JSON.stringify(other).includes('세 가지 무늬'), name);
  }
  assert.equal(T['pattern-note'], '수는 무늬마다 꽂힌 말의 수예요');
  // 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.patternShown \? 1 : 0\),/);
});

test('"왜 그럴까?": 막혔다 → 무늬마다 세어 본다 → 한 번 뛸 때마다 셋 다 하나씩 바뀐다 → 짝수 홀수가 함께 바뀐다 → 무늬로는 될 것 같은데 안 되는 판 → 이름. 그림 속의 수는 다른 방법으로 센 것과 같다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  for (const item of figures) {
    const b = boardOf(item);
    // 말이 다 빠진 그림(이름 장의 빈 판)은 규격 밖이어도 그림으로만 쓴다
    if (item.rows.join('').includes('o')) assert.equal(checkBoard(b), null, item.note);
    const counts = countsIn(item.note);
    if (counts) assert.deepEqual(bruteCounts(item.rows), counts, item.note);
    if (item.arrow) {
      const [from, to] = item.arrow;
      assert.ok(bruteMoves(item.rows).some((move) => move.from.join() === from.join() && move.to.join() === to.join()), item.note);
    }
  }
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 처음 만나는 안 되는 판(문 모양). 깃발이 아닌 곳에 하나가 남은 모습은 정말 닿을 수 있다
  assert.deepEqual(first.figures[1].rows, FIRST_NO.rows);
  assert.deepEqual(first.figures[1].target, FIRST_NO.target);
  assert.match(first.say, /^선생님도 /);
  const reach = bruteReach(FIRST_NO.rows);
  const left = first.figures[0].rows;
  assert.equal(left.join('').split('o').length - 1, 1);
  const leftAt = left.findIndex((row) => row.includes('o'));
  assert.ok(reach.finals.includes(`${leftAt},${left[leftAt].indexOf('o')}`));
  assert.ok(!reach.finals.includes(FIRST_NO.target.join(',')));
  assert.equal(blockOf(FIRST_NO, startState(FIRST_NO)), 'target');
  // 둘째 장: 한 번 뛴 앞뒤. 뒤 그림은 앞 그림에서 화살표대로 뛴 모습이고, 세 수가 모두 하나씩 바뀌었다
  const [before, after] = second.figures;
  assert.deepEqual(brutePath(before.rows, [{ from: before.arrow[0], to: before.arrow[1] }]), after.rows);
  const a = countsIn(before.note);
  const b = countsIn(after.note);
  for (let k = 0; k < 3; k++) assert.equal(Math.abs(a[k] - b[k]), 1);
  assert.match(second.say, /^어, /);
  // 셋째 장: 처음에는 네모만 홀수, 끝에는 네모만 1. 깃발 구멍은 동그라미다
  assert.deepEqual(bruteCounts(third.figures[0].rows).map((value) => value % 2), [0, 0, 1]);
  assert.deepEqual(bruteCounts(third.figures[1].rows), [0, 0, 1]);
  assert.ok(reach.finals.every((cell) => (Number(cell[0]) + Number(cell[2])) % 3 === 2));
  assert.equal((FIRST_NO.target[0] + FIRST_NO.target[1]) % 3, 0);
  // 넷째 장: 한 줄 다섯 구멍. 무늬로는 막히지 않는데(세모만 짝수) 모든 경우가 세 모습뿐이고 말 둘이 남는다
  const line = fourth.figures.map((item) => item.rows);
  assert.deepEqual(bruteCounts(line[0]).map((value) => value % 2), [1, 0, 1]);
  assert.equal(blockOf(boardOf(fourth.figures[0]), startState(boardOf(fourth.figures[0]))), null);
  assert.deepEqual(bruteReach(line[0]), { states: 3, finals: [], fewest: 2 });
  assert.equal(bruteMoves(line[0]).length, 1);
  assert.equal(bruteMoves(line[1]).length, 1);
  assert.deepEqual(brutePath(line[0], [{ from: fourth.figures[0].arrow[0], to: fourth.figures[0].arrow[1] }]), line[1]);
  assert.deepEqual(brutePath(line[1], [{ from: fourth.figures[1].arrow[0], to: fourth.figures[1].arrow[1] }]), line[2]);
  assert.equal(bruteMoves(line[2]).length, 0);
  // 끝 장: 구멍마다 줄 번호와 칸 번호를 더한 수를 적은 판
  assert.equal(fifth.figures[0].numbers, true);
  assert.equal(fifth.figures[0].patterns, true);
});

test('풀이와 직접 만들기: 되는 판은 뛰는 차례, 고르는 판은 되는 빈칸, 안 되는 판은 무늬마다의 수나 모든 경우를 해 본 수', () => {
  assert.equal(fill(T.make.pattern, { n: 2, k: 2, f: 3 }), '말 하나만 남길 수 없어요. 처음 말은 동그라미 2개, 세모 2개, 네모 3개예요.');
  assert.equal(fill(T.make.searched, { n: 3, k: 9 }), '말 하나만 남길 수 없어요. 놓일 수 있는 모습 3가지를 모두 해 봤는데, 가장 적게 남는 것이 9개예요.');
  // 직접 만든 판의 처음 모습: 3×4에 가운데 줄 구멍 하나를 비운 판(안 되는 판이고 무늬로는 막히지 않는다)
  assert.match(code, /const FIRST_DRAFT = \{ rows: \['\.\.\.\.\.\.', '\.oooo\.', '\.o_oo\.', '\.oooo\.', '\.\.\.\.\.\.', '\.\.\.\.\.\.'\], target: null \};/);
  const first = { rows: ['oooo', 'o_oo', 'oooo'], target: null, pick: false };
  assert.equal(solve(first).possible, false);
  assert.equal(solve(first).block, null);
  assert.deepEqual(bruteReach(first.rows), { states: 3, finals: [], fewest: 9 });
  assert.equal(MAKE_ROWS, 6);
  assert.equal(MAKE_COLS, 6);
  assert.equal(MAKE_MAX, 20);
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-pegjump"', 'id="make-orchard"');
  for (const id of ['pegjump-make-hole', 'pegjump-make-empty', 'pegjump-make-flag', 'pegjump-make-clear', 'pegjump-make-board', 'pegjump-make-solve', 'pegjump-make-result', 'pegjump-make-play', 'pegjump-make-picture', 'pegjump-make-count']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /id="pegjump-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="pegjump-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /if \(checkBoard\(board\) !== null \|\| holeCount\(board\) > MAKE_MAX\) return null;/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['pegjump-title', 'home-pegjump-sample', 'home-pegjump-ask', 'home-pegjump-play', 'home-pegjump-pick', 'home-pegjump-make', 'home-pegjump-blank', 'pegjump-board', 'pegjump-count', 'pegjump-status', 'pegjump-left', 'pegjump-pattern-line', 'pegjump-pat-0', 'pegjump-pat-1', 'pegjump-pat-2', 'pegjump-name-0', 'pegjump-note', 'pegjump-pad', 'pegjump-example', 'pegjump-example-note', 'pegjump-flag-note', 'pegjump-maybe', 'pegjump-impossible', 'pegjump-tool', 'make-pegjump']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="pegjump-title"', '</section>'), /<h2 id="pegjump-title">뛰어넘어 없애기<\/h2>/);
  assert.ok(visibleText(part('id="pegjump-title"', '</section>')).includes(T.home.ask.line));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-pegjump-make" class="menu-item"/);
  assert.match(pad, /id="pegjump-impossible"[^>]*>불가능해요</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="pegjump-tool"', 'id="why"'), /id="pegjump-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 공평한 규칙 만들기 다음이다
  assert.ok(html.indexOf('id="fairrule-title"') < html.indexOf('id="pegjump-title"'));
  assert.ok(html.indexOf('id="pegjump-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(공평한 규칙 만들기 다음)
  assert.match(read('src/main.js'), /fairrule: createFairrule\(frame\), pegjump: createPegjump\(frame\), /);
  assert.match(read('src/check-main.js'), /\['pegjump', '뛰어넘어 없애기'\]/);
  assert.match(read('src/core/smaller.js'), /fairrule: smallerFairrule, pegjump: smallerPegjump, /);
  assert.match(code, /smaller: \(round, turn\) => smallerPegjump\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 pj-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(pj-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('pj-'));
  const before = read('src/app.css').replace(/\/\* ---- 뛰어넘어 없애기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.pj-|#pegjump-|#make-pegjump/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 몇 줄에 몇 개씩/, ''), /\.pj-|#pegjump-|#make-pegjump/);
});

test('화면: 누르는 칸이 가장 큰 사다리 판(7줄, 8칸)과 직접 만들기의 모눈에서도 1180×820 화면에서 44픽셀을 넘는다. 무늬는 표시로도 다르다', async () => {
  const { SIZES } = await import('../src/ui/pegjump-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이: 화면에서 잰 값은 396px(판 아래가 넉 줄)이었다. 넉넉하게 370px로 잡는다. 칸 안의 바탕은 칸의 0.92다
  const cell = (rows, cols) => Math.min(middle / (cols * SIZES.CELL + 2 * SIZES.PAD), 370 / (rows * SIZES.CELL + 2 * SIZES.PAD)) * SIZES.CELL * 0.92;
  let rows = 0;
  let cols = 0;
  for (let level = 1; level <= 5; level++) {
    for (let seed = 1; seed <= 40; seed++) {
      const { board: b } = generateBoard(level, seed);
      rows = Math.max(rows, b.rows.length);
      cols = Math.max(cols, b.rows[0].length);
    }
  }
  assert.ok(rows <= 7 && cols <= 8, `${rows}줄 ${cols}칸`);
  assert.ok(cell(7, 3) >= 44, `7줄 ${cell(7, 3)}`);
  assert.ok(cell(1, 8) >= 44, `8칸 ${cell(1, 8)}`);
  assert.ok(cell(4, 6) >= 44, `4×6 ${cell(4, 6)}`);
  assert.ok(cell(MAKE_ROWS, MAKE_COLS) >= 44, `직접 만들기 ${cell(MAKE_ROWS, MAKE_COLS)}`);
  // 누르는 자리는 칸 전체다
  assert.match(board, /const group = make\('g', \{ 'data-hole': at \}/);
  // 색만으로 알리지 않는다: 동그라미, 세모, 네모 표시. 판 아래의 열쇠에도 같은 표시가 있다
  assert.match(board, /if \(pattern === 0\) return make\('circle'/);
  assert.match(board, /if \(pattern === 1\) \{[\s\S]*?return make\('path'/);
  assert.match(board, /return make\('rect', \{ x: x - s, y: y - s/);
  assert.match(foot, /class="pj-key p0"[^>]*><svg[^>]*><circle/);
  assert.match(foot, /class="pj-key p1"[^>]*><svg[^>]*><path/);
  assert.match(foot, /class="pj-key p2"[^>]*><svg[^>]*><rect/);
  // 깃발 구멍은 굵은 점선 네모와 깃발, 고른 말은 굵은 테두리
  assert.match(css, /\.pj-flag-ring \{[^}]*stroke-dasharray/);
  assert.match(css, /\.pj-peg\.picked \{[^}]*stroke-width: 1\.2/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'pegjump', level: 1, seed: 1, custom: false, mode: 'line', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done', correct: true, guess: null }], wrongCount: 0, jumpCount: 2, seconds: 20, solution: { possible: true, block: null, starts: null }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('pegjump');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /뛰어넘어 없애기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'pegjump'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'pegjump'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'pegjump').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'pegjump'), false);
  const met = finished({ id: 3, level: 4, seed: 2, mode: 'target', answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, block: 'target', starts: null } });
  assert.equal(whyUnlocked([met], 'pegjump'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'pegjump'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, block: solution\.block, starts: solution\.starts \},/);
});
