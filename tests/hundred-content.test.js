// 백을 넘으면 끝 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(넘은 것은 사실로만 말하고, 짐작을 맞다 틀리다 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안,
// 색만으로 알리지 않는다, 이름(기댓값, 동적 계획법)과 식은 "왜 그럴까?"의 끝 장에서만. 화면 코드와 틀에 이 형식이 이어져 있는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/hundred-ladder.js';
import { GAME, checkBoard } from '../src/core/hundred.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteTally } from './helpers/brute-hundred.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/hundred.json'));
const html = read('index.html');
const code = read('src/formats/hundred.js');
const board = read('src/ui/hundred-board.js');
const css = read('src/app.css');

const VALUES = { k: 3, f: 2, n: 15, no: 4, total: 100, face: '열 배' };
const MODES = ['play', 'simple', 'cap', 'keep', 'best'];
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'rules', 'rolls', 'lefts', 'n', 'kind'];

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
const pad = part('id="hundred-pad"', 'id="cardgap-pad"');
const foot = part('id="hundred-count"', 'id="cardgap-count"');
const own = [part('id="hundred-title"', 'id="cardgap-title"'), part('id="hundred-tool"', 'id="cardgap-tool"'), part('id="hundred-board"', 'id="cardgap-board"'), foot, pad, part('id="hundred-more"', '</div>'), part('id="make-hundred"', 'id="make-cardgap"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const lastWhy = `why[${T.why.length - 1}]`;
const big = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '백을 넘으면 끝');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['여섯 번 굴리기', '간단한 규칙', '어디까지 열 배?', '남은 횟수를 보고', '가장 좋은 규칙과 견주기', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.deepEqual(Object.keys(T.home.ask).sort(), [...MODES].sort());
  assert.deepEqual(Object.keys(T.hints).sort(), [...MODES].sort());
  assert.deepEqual(Object.keys(T.rules).sort(), [...MODES].sort());
  assert.equal(T.home.ask.play, '주사위를 여섯 번 굴려 백에 가깝게 해 볼까요?');
  assert.ok(visibleText(part('id="hundred-title"', '</section>')).includes(T.home.ask.play));
  assert.deepEqual(T.times, { 2: '두 배', 3: '세 배', 5: '다섯 배', 10: '열 배' });
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 넘은 것은 사실로만 말하고, 짐작은 맞다 틀리다 하지 않는다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔|못 맞|졌어요|이겼|이긴|상을|아깝/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋|이겼|졌어요/);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 끝나는 곳은 셋뿐이다: 손으로 하기에서 다 굴렸거나 넘었을 때, 규칙 견주기와 가장 좋은 규칙과 견주기에서 컴퓨터에게 해 보게 할 때
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.match(code, /if \(after\.done\) \{\s*frame\.finish\('solved'\);/);
  assert.match(code, /frame\.note\('many', \{ presses: round\.presses, rules: rulesOf\(round\) \}\);\s*frame\.finish\('solved'\);/);
  // 짐작을 고른 것은 적어 두기만 한다(맞았는지는 기록에만 남는다)
  assert.equal(T.play.picked, '짐작을 적어 두었어요. 컴퓨터에게 해 보게 할 수 있어요.');
  // 판 아래와 오른쪽 칸에는 할 일이나 사실 한 줄만 적는다. 누른 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|moveCount|moreCount|toolCount|buildCount/, line.trim());
  // 끝났을 때: 합과 목표까지 남은 수, 또는 넘은 굴림과 합
  assert.equal(fill(T.right.done, { k: 6, n: 94, total: 100, f: 6 }), '6번을 다 굴렸어요. 합은 94, 100까지 6 남았어요.');
  assert.equal(fill(T.right.over, { k: 5, n: 102, total: 100 }), '5번째 굴림에서 합 102, 100보다 커져서 넘었어요.');
  assert.equal(fill(T.right.exact, { k: 6, total: 100 }), '6번을 다 굴렸어요. 합이 꼭 100, 남은 수가 없어요.');
  // 고른 것은 바꿀 수 없다: 무르기와 처음으로를 쓰지 않는다
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
  assert.match(pad, /고른 것은 바꿀 수 없어요\./);
});

test('규칙 설명은 세 문장 안이고, 그대로와 열 배, 넘지 않게 가깝게를 말한다. 규칙 견주기는 넘은 판을 0으로 친다고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, rule] of Object.entries(T.rules)) assert.ok(sentenceCount(fill(rule, VALUES)) <= 3, key);
  assert.equal(fill(T.rules.play, { k: 6, face: '열 배', total: 100 }), '주사위를 6번 굴려요. 굴릴 때마다 눈을 그대로 더할지 열 배로 더할지 골라요. 합이 100보다 커지지 않게 하면서 100에 가깝게 해 봐요.');
  for (const key of ['simple', 'cap', 'keep', 'best']) assert.match(T.rules[key], /넘은 판은 0으로 치고/, key);
  assert.match(T.rules.cap, /^‘열 배 한 합이 ○ 이하면 열 배’는 열 배를 해도 합이 ○ 이하일 때만 열 배를 하는 규칙이에요\./);
  assert.match(T.rules.keep, /^‘남은 번마다 ○씩 남겨 두기’는 열 배 한 합에 남은 번마다 ○씩 더해도 100 이하일 때만 열 배를 해요\./);
  assert.match(code, /if \(round\.mode === 'play'\) return fill\(T\.rules\.play, \{ k: board\.rolls, face: timesOf\(board\.mult\), total: board\.target \}\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 104);
  const mine = guides[85];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^주사위를 몇 번 굴릴지, 목표와 몇 배로 할지 정해요\./);
  assert.match(mine, /늘 몇 배를 해도 넘지 않는 판은 어떤 판일까요\?$/);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 까닭과 이름은 힌트에 없다', () => {
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /기댓값|평균|동적|88|94|5씩/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 수 뒤에는 받침과 상관없는 말만 붙인다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
    assert.doesNotMatch(text, /\{(k|n|f|total|no)\}(이|가(?!지)|은|는|을|를|과|와|으로|로|예요|이에요)/, path);
  }
  // 판 아래의 한 줄은 한 줄에 들어간다(스무 자 안쪽)
  for (const [key, text] of Object.entries(T.status)) assert.ok([...text].length <= 20, key);
  // 규칙의 이름
  assert.equal(fill(T.ruleNames.cap, { n: 80 }), '열 배 한 합이 80 이하면 열 배');
  assert.equal(fill(T.ruleNames.keep, { n: 5 }), '남은 번마다 5씩 남겨 두기');
  assert.equal(fill(T.reach.left, { k: 2, f: 2, n: 12 }), '아직 굴리지 않은 2번을 모두 그대로 하면 적어도 2, 많아야 12만큼 더해져요.');
});

test('화면 글에 영어 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|시간|초 /);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.reach), ...Object.values(T.hints).flat(), ...Object.values(T.right), ...['play', 'trial', 'best'].map((key) => T.solution[key]), ...['intro', 'best', 'all-safe', 'keep', 'keep-safe', 'changed'].map((key) => T.make[key]), ...T.why.map((slide) => slide.say), T.side.open, T.labels.spread];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(기댓값, 동적 계획법)과 식은 "왜 그럴까?"의 끝 장에서만 말한다. 규칙 글, 힌트, 판, 앞의 장에는 없다', () => {
  for (const [path, text] of strings) {
    if (path.startsWith(lastWhy)) continue;
    assert.doesNotMatch(text, /기댓값|평균|동적 계획|확률|공식|[×÷]|100 −/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /기댓값|평균|동적 계획|확률|[×÷]/);
  assert.doesNotMatch(code + board, /기댓값|평균/);
  assert.match(T.why.at(-1).say, /기댓값이라고 해요\./);
  assert.match(T.why.at(-1).say, /동적 계획법이라고 불러요\./);
  assert.match(T.why.at(-1).say, /100 − 6 × 남은 횟수예요\.$/);
  assert.deepEqual(T.why.at(-1).heads, ['남은 횟수', '100 − 6 × 남은 횟수']);
});

test('"왜 그럴까?": 그림의 수가 말과 맞고, 다른 방법으로 따져도 같다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) {
    assert.ok(sentenceCount(slide.say) <= 3, slide.say);
    assert.equal(slide.figures.length, 1);
  }
  const tallyOf = (item) => bruteTally(item.rules, GAME, item.n, item.seed);
  const find = (result, rule) => result.find((entry) => entry.rule === rule);
  // 첫 장: 처음 두 번만 열 배는 1,000판에 넘은 판이 몇 판, 늘 그대로는 넘지 않지만 많아야 36
  const first = tallyOf(T.why[0].figures[0]);
  assert.deepEqual(T.why[0].figures[0].rules, ['plain', 'first:2', 'ten']);
  assert.match(T.why[0].say, new RegExp(`1,000판 해 보니 ${find(first, 'first:2').overs}판이 넘었어요\\.`));
  assert.equal(find(first, 'plain').overs, 0);
  assert.match(T.why[0].say, /한 판에 많아야 36이었어요\.$/);
  // 둘째 장: 남은 굴림이 둘이면 88까지는 그대로만 해서 넘을 수 없다(88 + 6 + 6 = 100)
  assert.match(T.why[1].say, /남은 굴림이 둘이면 합이 88까지일 때는 그대로만 해서 넘을 수 없어요\./);
  assert.equal(T.why[1].figures[0].kind, 'safe');
  // 셋째 장: 6씩 남겨 두기는 한 판도 넘지 않고, 모은 수는 다른 코드로 다시 해 본 것과 같다
  const third = tallyOf(T.why[2].figures[0]);
  assert.equal(find(third, 'keep:6').overs, 0);
  assert.match(T.why[2].say, new RegExp(`한 판도 넘지 않고 ${big(find(third, 'keep:6').total)}만큼 모았어요\\.$`));
  // 넷째 장: 5씩 남겨 두기는 몇 판 넘었는데도 더 많이 모았다
  const fourth = tallyOf(T.why[3].figures[0]);
  assert.match(T.why[3].say, new RegExp(`5씩만 남겨 두니 ${find(fourth, 'keep:5').overs}판이 넘었는데도 ${big(find(fourth, 'keep:5').total)}만큼 모아서 더 많았어요\\.`));
  assert.ok(find(fourth, 'keep:5').total > find(fourth, 'keep:6').total);
  assert.ok(find(fourth, 'keep:5').overs > 0);
  // 끝 장의 표: 남은 횟수마다 100 − 6 × 남은 횟수
  assert.deepEqual(T.why[4].figures[0].lefts, [1, 2, 3, 4, 5]);
  assert.match(code, /fill\(slide\.cells\.safe, \{ n: GAME\.target - 6 \* left \}\)/);
  assert.match(code, /const safe = board\.target - 6 \* left;/);
  // "왜 그럴까?"는 이 형식의 판을 한 번 끝까지 한 뒤에 열린다
  assert.equal(tuningFor('hundred').whyAfter, 'finished');
});

test('끝났을 때와 풀이, 직접 만들기의 말은 셈으로 구한 사실이다', () => {
  // 가장 좋은 규칙과 견주기: 해 본 수, 모든 경우를 따진 수, 그 차이
  assert.match(code, /fill\(T\.right\['best-exact'\], \{ k: big\(perMany\(mine, game\)\), n: big\(perMany\(best, game\)\) \}\)/);
  assert.match(code, /if \(bestSumValue === otherSum\) return T\.right\['gap-none'\];/);
  assert.equal(fill(T.right.gap, { n: 208 }), '따져 보면 208쯤 차이 나요.');
  // 늘 그대로의 위 끝은 굴리는 수의 여섯 배다
  assert.match(code, /fill\(T\.right\.plain, \{ n: 6 \* board\.rolls \}\)/);
  // 6씩 남겨 두기가 한 판도 넘지 않았다는 말은 그 규칙이 있을 때만 한다(그 규칙은 늘 넘지 않는다)
  assert.match(code, /if \(rules\.includes\('keep:6'\)\) parts\.push\(T\.right\.safe\);/);
  // 직접 만들기: 늘 몇 배를 해도 넘지 않는 놀이인지, 가장 좋은 규칙, 남겨 두는 규칙 가운데 가장 좋은 것
  assert.match(code, /if \(tenSafe\(game\)\) parts = \[fill\(T\.make\['all-safe'\]/);
  assert.match(code, /keep = bestKeep\(game\);/);
  const make = part('id="make-hundred"', 'id="make-cardgap"');
  for (const id of ['hundred-make-rolls-less', 'hundred-make-rolls', 'hundred-make-rolls-more', 'hundred-make-target-less', 'hundred-make-target', 'hundred-make-target-more', 'hundred-make-mult-less', 'hundred-make-mult', 'hundred-make-mult-more', 'hundred-make-board', 'hundred-make-solve', 'hundred-make-result', 'hundred-make-play']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /id="hundred-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="hundred-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /\n {4}madeBoard: madeNow,\n/);
  // 풀이 종이: 가장 많이 모으는 규칙, 가장 좋은 규칙의 값
  assert.match(code, /fill\(T\.solution\.trial, \{ face: ruleName\(solution\.top\[0\]\) \}\)/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 끝난 뒤의 단추, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['hundred-title', 'home-hundred-sample', 'home-hundred-ask', 'home-hundred-play', 'home-hundred-pick', 'home-hundred-make', 'home-hundred-blank', 'hundred-board', 'hundred-count', 'hundred-status', 'hundred-reach', 'hundred-pad', 'hundred-play-box', 'hundred-roll', 'hundred-one', 'hundred-ten', 'hundred-ten-name', 'hundred-one-add', 'hundred-ten-add', 'hundred-pick-box', 'hundred-picks', 'hundred-picked', 'hundred-build-box', 'hundred-build-kinds', 'hundred-build-less', 'hundred-build-value', 'hundred-build-more', 'hundred-build-rule', 'hundred-run-box', 'hundred-run', 'hundred-tool', 'hundred-more', 'make-hundred']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="hundred-title"', '</section>'), /<h2 id="hundred-title">백을 넘으면 끝<\/h2>/);
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-hundred-make" class="menu-item"/);
  assert.match(pad, /id="hundred-roll"[^>]*>굴리기</);
  assert.match(pad, /id="hundred-one"[^>]*><span>그대로<\/span>/);
  assert.deepEqual([...pad.matchAll(/data-kind="(\w+)"/g)].map((match) => match[1]), ['first', 'cap', 'keep']);
  assert.match(html, /id="hundred-more"[^>]*>더 많이 해 보기</);
  // 도구는 왼쪽 칸의 "왜 그럴까?" 바로 위에 있고, 단추 글은 대본에서 받는다
  const side = part('<section class="side" aria-label="힌트">', '</section>');
  assert.ok(side.indexOf('id="twopiece-tool"') < side.indexOf('id="hundred-tool"'));
  assert.ok(side.indexOf('id="hundred-tool"') < side.indexOf('id="why"'));
  assert.match(side, /id="hundred-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 두 조각으로 가르기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="twopiece-title"') < html.indexOf('id="hundred-title"'));
  assert.ok(html.indexOf('id="hundred-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 두 조각으로 가르기 다음)
  assert.match(read('src/main.js'), /twopiece: createTwopiece\(frame\), hundred: createHundred\(frame\), /);
  assert.match(read('src/check-main.js'), /\['hundred', '백을 넘으면 끝'\]/);
  assert.match(read('src/core/smaller.js'), /twopiece: smallerTwopiece, hundred: smallerHundred, /);
  assert.match(code, /smaller: \(round, turn\) => smallerHundred\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  // 시계와 스스로 넘어가는 것이 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 도구는 처음 켤 때 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /ruleAside: true,/);
  // 도구의 이름은 다른 형식의 도구나 단계 이름과 겹치지 않는다
  assert.equal(T.tool.off, '남은 횟수로 따져 보기');
  for (const name of ['coins', 'pig', 'fair', 'fairrule', 'random', 'sim', 'twopiece', 'orchard', 'degree', 'tetra']) assert.doesNotMatch(read(`src/content/${name}.json`), /남은 횟수로 따져 보기/, name);
});

test('화면: 판에는 누르는 것이 없다. 흔들림은 짧고 줄일 수 있다. 열 배, 넘은 것, 내 짐작은 색만이 아니라 모양과 글로도 보인다. 이름은 hu-로 시작한다', () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const block = (selector) => plain.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))[1];
  assert.doesNotMatch(board, /createElement\('button'\)|el\('button'/);
  // 짐작 단추는 큰 단추, 굴리기는 아주 큰 단추, 그대로와 열 배는 큰 단추
  assert.match(code, /button\.className = 'btn big';/);
  assert.match(pad, /id="hundred-roll" class="btn primary huge"/);
  assert.match(pad, /id="hundred-one" class="btn big hu-choice"/);
  assert.match(pad, /id="hundred-ten" class="btn big hu-choice ten"/);
  // 굴릴 때의 흔들림은 0.35초이고, 움직임을 줄이는 설정이면 없다
  assert.match(block('.hu-die.rolling'), /animation: hu-roll 0\.35s/);
  assert.match(plain, /@media \(prefers-reduced-motion: reduce\) \{\s*\.hu-die\.rolling \{\s*animation: none;/);
  // 열 배로 더한 칸은 겹 테두리와 줄무늬, 그 말이 적힌다. 넘은 곳은 점선 테두리와 "넘음" 글
  assert.match(block('.hu-slot.ten'), /double/);
  assert.match(block('.hu-slot.ten'), /repeating-linear-gradient/);
  assert.match(board, /el\('span', 'hu-slot-ten', slot\.tenWord\)/);
  assert.match(block('.hu-over-zone'), /stroke-dasharray/);
  assert.match(block('.hu-sum.over'), /dashed/);
  assert.match(block('.hu-band.ten'), /stroke-dasharray/);
  assert.match(block('.hu-bar-line.mine'), /dashed/);
  assert.match(board, /el\('span', 'hu-mine', row\.mineLabel\)/);
  // 이름은 hu-로 시작하고, 앞의 형식들의 칸에는 hu- 이름이 없다
  for (const name of new Set([...board.matchAll(/'(hu-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('hu-'));
  const before = css.replace(/\/\* ---- 백을 넘으면 끝[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.hu-|#hundred-|#make-hundred/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'hundred', level: 1, seed: 1, custom: false, mode: 'play', outcome: 'solved', hintsOpened: 0, answers: [], wrongCount: 0, moveCount: 12, seconds: 60, solution: { possible: true, kind: 'play' }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. 손으로 하기에서 넘었는지는 보지 않는다', () => {
  const tuning = tuningFor('hundred');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /백을 넘으면 끝\(모두 임시\)/);
  assert.deepEqual(recommend([], 'hundred'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  // 넘은 판도 끝까지 한 판이다
  assert.deepEqual(recommend([finished({ id: 1, over: true }), finished({ id: 2 })], 'hundred'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, seconds: 400 })], 'hundred').offerHarder, false);
  assert.equal(whyUnlocked([], 'hundred'), false);
  assert.equal(whyUnlocked([finished()], 'hundred'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'hundred'), false);
});
