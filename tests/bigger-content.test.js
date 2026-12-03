// 어느 쪽이 클까 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 센 것과 맞는지 본다.
// 한 일과 사실만 말한다(고른 것과 달라도 틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 수학의 이름(거듭제곱, 지수, 이진법)과 짧은 적기(2¹⁰)는 "왜 그럴까?"의 끝 장에만. 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/bigger-ladder.js';
import { checkBoard, readItem } from '../src/core/bigger.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { endsClosed, fill, sentenceCount } from '../src/core/text.js';
import { bruteAnswer, powerDigits, primeKey, textOf } from './helpers/brute-bigger.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/bigger.json'));
const html = read('index.html');
const code = read('src/formats/bigger.js');
const board = read('src/ui/bigger-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 7, f: 4, n: 2, no: '2를 10번', face: '1024', total: 3 };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'pair', 'open', 'group', 'table', 'binary'];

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
const pad = part('id="bigger-pad"', 'id="rhyme-pad"');
const count = part('id="bigger-count"', 'id="rhyme-count"');
const own = [part('id="bigger-title"', 'id="rhyme-title"'), part('id="bigger-group"', 'id="rhyme-rounds"'), part('id="bigger-board"', 'id="rhyme-board"'), count, pad, part('id="make-bigger"', 'id="make-rhyme"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 마지막 "왜 그럴까?" 장과 그 그림의 글(이름을 붙이는 곳) */
const naming = (path) => path.startsWith(`why[${T.why.length - 1}]`) || path.startsWith('whyBinary.');

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '어느 쪽이 클까');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['세어 볼 수 있는 수', '하나만 다를 때', '묶어서 같은 수로', '천쯤으로 어림하기', '묶음으로 견주기', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['one', 'regroup', 'small', 'thousand', 'tough']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['made', 'one', 'regroup', 'small', 'thousand', 'tough']);
  assert.deepEqual(Object.keys(T.rules).sort(), ['made', 'one', 'regroup', 'small', 'thousand', 'tough']);
  // 판 고르기의 4단계 그림은 2를 30번과 10을 9번이다(첫 물음)
  assert.deepEqual(generateBoard(4, T.levels[3].picture.seed).board.items[0].sides, [[2, 30], [10, 9]]);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 고른 것과 펼친 수가 달라도 같은 말(고른 것과 사실)을 한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.equal(T.play['picked-left'], '왼쪽이 더 크다고 골랐어요.');
  assert.equal(fill(T.play['digits-apart'], { k: 31, f: 29 }), '왼쪽은 숫자가 31개, 오른쪽은 29개예요.');
  assert.equal(T.play['front-right'], '앞에서부터 견주면 오른쪽이 더 커요.');
  // 고른 뒤의 말은 고른 것이 맞든 다르든 같다(기록에만 wrongCount로 남긴다)
  assert.match(code, /if \(!correct\) round\.wrongCount \+= 1;\n\s*if \(isLast\(round\)\) \{/);
  assert.match(code, /frame\.say\(\[T\.play\[`picked-\$\{choice\}`\], \.\.\.factOf\(item, answer\)\]\.join\(' '\)\);/);
  // 자물쇠: 넣은 수보다 많은지 적은지만
  assert.equal(fill(T.play['lock-more'], { n: 6 }), '숫자는 6개보다 많아요.');
  assert.equal(fill(T.play['lock-fewer'], { n: 9 }), '숫자는 9개보다 적어요.');
  assert.match(code, /frame\.say\(fill\(T\.play\[value < truth \? 'lock-more' : 'lock-fewer'\], \{ n: value \}\)\);/);
  // 판 아래에는 몇째 물음인지와 펼친 수의 숫자 개수만 적는다. 다르게 고른 수나 넣어 본 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|tryCount|pickCount|groupCount|lockTries/, line.trim());
  assert.equal([...count.matchAll(/<strong/g)].length, 2);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame|Math\.random/);
});

test('무르기와 처음으로가 없다(펼친 물음은 되돌리지 않는다). 다음 물음으로는 아이가 누를 때만 간다', () => {
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
  assert.match(code, /undo\(\) \{\},\n\s*reset\(\) \{\},/);
  assert.match(code, /\$\('bigger-next'\)\.addEventListener\('click', next\);/);
  assert.match(pad, /id="bigger-next"[^>]*hidden>다음 물음으로</);
  assert.equal(T.play['next-pick'], '다음 두 수예요. 펼치기 전에 골라 보아요.');
});

test('규칙 설명은 세 문장 안이다. 판의 종류마다 있다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, text] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(text) <= 3, key);
    assert.match(text, /펼쳐 보여 줘요\.$/, key);
  }
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 103);
  const mine = guides[63];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^두 수의 곱하는 수\(2~20\)와 곱하는 횟수\(2~100번\)를 골라요\./);
  assert.match(mine, /곱하는 수가 더 큰데도 더 작은 쪽이 되는 두 수를 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|거듭제곱|지수|이진법|1024|천|[×^]/, hint);
    }
  }
  // 1단계(더 작은 판이 대개 없다)의 힌트 1은 "더 작은 판"이 아니다
  assert.doesNotMatch(T.hints.small[0], /더 작은 판/);
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 받침에 따라 붙는 말을 고른다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  // 받침이 있는 수(3, 10, 1000)에는 -c, 없는 수(2, 4, 1024)에는 -o
  const pick = (group, key, value) => group[`${key}-${endsClosed(value % 10) ? 'c' : 'o'}`];
  assert.equal(fill(pick(T.labels, 'head', 2), { n: 2, k: 10 }), '2를 10번');
  assert.equal(fill(pick(T.labels, 'head', 10), { n: 10, k: 3 }), '10을 3번');
  assert.equal(fill(pick(T.labels, 'head', 27), { n: 27, k: 3 }), '27을 3번');
  assert.equal(fill(pick(T.tool, 'value', 1000), { face: '1000' }), '묶음 하나는 1000이에요.');
  assert.equal(fill(pick(T.tool, 'value', 1024), { face: '1024' }), '묶음 하나는 1024예요.');
  assert.equal(fill(pick(T.tool, 'as', 1024), { face: '1024', f: 2 }), '1024를 2번 곱한 수와 같아요.');
  assert.equal(fill(pick(T.lock, 'ask', 2), { n: 2, k: 30 }), '2를 30번 곱한 수는 숫자가 몇 개일까요?');
  assert.equal(fill(pick(T.make, 'groups', 27), { n: 20, k: 32, f: 27 }), '두 쪽을 똑같이 20묶음으로 나누면 묶음 하나가 왼쪽은 32, 오른쪽은 27이에요.');
  assert.match(code, /const endOf = \(value\) => \(endsClosed\(Number\(BigInt\(value\) % 10n\)\) \? 'c' : 'o'\);/);
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.say, ...Object.values(T.lock), ...['one', 'even', 'rest', 'all', 'value-c', 'value-o', 'value-long', 'as-c', 'as-o'].map((key) => T.tool[key]), ...Object.entries(T.make).filter(([key]) => !['base', 'times'].includes(key)).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const text of [T.solution['note-pick'], T.solution['note-digits'], ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) assert.match(fill(text, VALUES), /요$/, text);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(거듭제곱, 지수, 이진법)과 짧은 적기(2¹⁰)는 "왜 그럴까?"의 끝 장에서만 말한다. 규칙 글, 힌트, 판, 앞의 장, 첫 화면에는 없다', () => {
  for (const [path, text] of strings) {
    if (naming(path)) continue;
    assert.doesNotMatch(text, /거듭제곱|지수|이진법|[¹²³⁰⁴⁵⁶⁷⁸⁹^]/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /거듭제곱|지수|이진법|[¹²³⁰⁴⁵⁶⁷⁸⁹^]/);
  const last = T.why.at(-1).say;
  assert.match(last, /같은 수를 여러 번 곱한 수를 거듭제곱이라고 해요\./);
  assert.match(last, /2를 10번 곱한 수는 2¹⁰처럼 적고, 작게 적은 10을 지수라고 불러요\.$/);
  // 이진법은 가르치지 않는다: 아이가 아는 이진법으로 2를 여러 번 곱한 수를 적은 모습을 한 번 알아보기만 한다(바꾸기 연습이 없다)
  assert.match(last, /^2를 여러 번 곱한 수를 이진법으로 적으면 1 뒤에 0이 곱한 횟수만큼 붙어요\./);
  assert.equal(T.why.filter((slide) => slide.figures.some((item) => item.binary)).length, 1);
  assert.equal([...code.matchAll(/toString\(2\)/g)].length, 1);
});

test('"왜 그럴까?": 2를 30번과 30을 2번 → 4를 5번은 2를 10번을 2개씩 묶은 것 → 2를 10번은 1024, 10번마다 숫자 3개 → 똑같은 묶음 수(그리고 그렇게 묶을 수 없는 판) → 이진법과 이름. 그림과 말의 수는 세로 곱셈으로 다시 센다', () => {
  assert.equal(T.why.length, 5);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 30이 크지만 2를 30번이 크다. 숫자 10개와 3개
  const [a, b] = readItem(first.figures[0].pair).sides;
  assert.equal(bruteAnswer(a, b), 'left');
  assert.deepEqual([powerDigits(...a).length, powerDigits(...b).length], [10, 3]);
  assert.match(first.say, /왼쪽은 숫자가 10개, 오른쪽은 3개였어요\./);
  assert.equal(first.figures[0].open, true);
  // 둘째 장: 4를 5번과 2를 10번은 같은 수다. 2개씩 묶으면 묶음 하나가 4이고 5묶음이다
  const [four, two] = readItem(second.figures[0].pair).sides;
  assert.equal(primeKey(four), primeKey(two));
  assert.deepEqual(second.figures[0].group, [1, 2]);
  assert.equal(textOf(powerDigits(2, 2)), '4');
  assert.equal(two[1] / 2, four[1]);
  assert.equal(bruteAnswer([2, 10], [2, 9]), 'left');
  // 셋째 장: 2를 10번은 1024, 20번은 숫자 7개, 30번은 10개. 표의 줄마다 숫자가 3개씩 는다
  assert.equal(textOf(powerDigits(2, 10)), '1024');
  assert.match(third.say, /2를 10번 곱하면 1024라서 천보다 조금 커요\./);
  assert.deepEqual(third.figures[0].table.map((times) => powerDigits(2, times).length), [4, 7, 10, 13]);
  assert.match(third.say, /숫자가 7개, 2를 30번은 10개예요\./);
  // 넷째 장: 2를 100번과 3을 60번은 20묶음, 묶음 하나는 32와 27. 3을 7번과 2를 11번은 함께 나누는 수가 없고 2187과 2048이다
  const [p, q] = readItem(fourth.figures[0].pair).sides;
  assert.equal(p[1] / fourth.figures[0].group[0], 20);
  assert.equal(q[1] / fourth.figures[0].group[1], 20);
  assert.deepEqual([textOf(powerDigits(2, 5)), textOf(powerDigits(3, 3))], ['32', '27']);
  assert.equal(bruteAnswer(p, q), 'left');
  const [r, s] = readItem(fourth.figures[1].pair).sides;
  assert.deepEqual([textOf(powerDigits(...r)), textOf(powerDigits(...s))], ['2187', '2048']);
  const gcd = (x, y) => (y === 0 ? x : gcd(y, x % y));
  assert.equal(gcd(r[1], s[1]), 1);
  assert.match(fourth.figures[1].note, /^2187과 2048이에요$/);
  // 다섯째 장: 2를 10번 곱한 수(1024)를 2로 거듭 나눈 나머지를 읽으면 1 뒤에 0이 10개, 10을 3번은 1000
  const [twoTimes, tenTimes] = fifth.figures[0].binary;
  let rest = Number(textOf(powerDigits(2, twoTimes)));
  const bits = [];
  while (rest > 0) {
    bits.unshift(rest % 2);
    rest = Math.floor(rest / 2);
  }
  assert.equal(bits.join(''), `1${'0'.repeat(twoTimes)}`);
  assert.equal(textOf(powerDigits(10, tenTimes)), '1000');
  // 그림은 종이를 펼칠 때 그린다. 묶음의 사실은 판과 같은 함수로 적는다
  assert.match(code, /get nodes\(\) \{/);
  assert.match(code, /groups\[index\] > 1 \? \{ lines: groupLines\(side, groups\[index\]\), step: null \} : null/);
});

test('묶어 보기: 무엇을 알려 주는지 말하지 않는다. 처음 켜면 힌트 하나로 센다. 펼친 물음과 끝난 판에서는 누를 수 없다', () => {
  assert.equal(T.tool.off, '묶어 보기');
  assert.equal(T.tool.on, '묶어 보기 끄기');
  for (const key of ['one', 'even', 'rest', 'all', 'value-c', 'value-o', 'value-long', 'as-c', 'as-o']) assert.doesNotMatch(T.tool[key], /커요|작아요|크다|작다|더 큰|왼쪽|오른쪽/, key);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.groupShown \? 1 : 0\),/);
  assert.match(code, /if \(round\.groupOn\) \{\s*round\.groupShown = true;/);
  assert.match(code, /\$\('bigger-group'\)\.disabled = !playing \|\| open;/);
  assert.match(part('id="bigger-group"', 'id="rhyme-rounds"'), /id="bigger-group" class="btn wide" type="button" aria-pressed="false" hidden>묶어 보기</);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['bigger-title', 'home-bigger-sample', 'home-bigger-ask', 'home-bigger-play', 'home-bigger-pick', 'home-bigger-make', 'home-bigger-blank', 'bigger-board', 'bigger-count', 'bigger-status', 'bigger-at', 'bigger-total', 'bigger-pad', 'bigger-pick-box', 'bigger-left', 'bigger-same', 'bigger-right', 'bigger-lock-box', 'bigger-ask', 'bigger-typed', 'bigger-keys', 'bigger-put', 'bigger-next', 'bigger-group', 'make-bigger', 'bigger-make-board', 'bigger-make-solve', 'bigger-make-result', 'bigger-make-play', 'bigger-make-base-0', 'bigger-make-times-1']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="bigger-title"', '</section>')).includes(T.home.ask.small));
  assert.ok(visibleText(part('id="bigger-title"', '</section>')).includes(T.title));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-bigger-make" class="menu-item"/);
  assert.deepEqual([...pad.matchAll(/data-pick="(\w+)">([^<]+)</g)].map((match) => [match[1], match[2]]), [['left', '왼쪽이 더 커요'], ['same', '둘이 같아요'], ['right', '오른쪽이 더 커요']]);
  // 사다리에 답이 없는 판이 없어서 "불가능해요" 단추가 없다
  assert.doesNotMatch(pad, /불가능해요/);
  // 카드는 네 칸 다섯 가지를 한 번씩 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="tetra-title"') < html.indexOf('id="bigger-title"'));
  assert.ok(html.indexOf('id="bigger-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(네 칸 다섯 가지를 한 번씩 다음)
  assert.match(read('src/main.js'), /tetra: createTetra\(frame\), bigger: createBigger\(frame\), /);
  assert.match(read('src/check-main.js'), /\['bigger', '어느 쪽이 클까'\]/);
  assert.match(read('src/core/smaller.js'), /tetra: smallerTetra, bigger: smallerBigger, /);
  assert.match(code, /smaller: \(round, turn\) => smallerBigger\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
});

test('화면: 고르는 단추, 묶는 개수 단추, 직접 만들기의 단추가 1180×820 화면에서 44픽셀을 넘는다. 펼친 수는 가로로 넘치지 않는다. 색만으로 알리지 않는다', () => {
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 묶는 개수 단추: 52×48
  assert.match(css, /\.btn\.bq-step-btn \{[^}]*min-width: 52px;[^}]*min-height: 48px;/);
  // 직접 만들기: 왼쪽 칸(안쪽 여백 14px씩)에 단추 넷이 한 줄(사이 6px)
  assert.match(css, /\.btn\.bq-make-btn \{[^}]*flex: 1;[^}]*min-height: 48px;/);
  assert.ok((Number(left) - 2 * 14 - 2 - 3 * 6) / 4 >= 44);
  // 카드 둘이 가운데 칸에 나란히: 카드 하나의 안쪽 폭에 가장 큰 글자(52px)의 세 자리 덩어리가 들어간다(숫자 하나는 글자 크기의 0.6배쯤)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  const card = (middle - 10) / 2 - 2 * 10 - 2 * 4;
  assert.ok(card >= 3 * 0.6 * 52 + 20, `카드 안쪽 ${card}px`);
  assert.match(css, /\.bq-size-1 \{\s*font-size: 52px;/);
  assert.match(css, /\.bq-size-7 \{\s*font-size: 18px;/);
  // 세 자리 덩어리 사이에서만 줄을 바꾸고, 판은 위아래로만 굴린다
  assert.match(css, /\.bq-digits \{[^}]*flex-wrap: wrap;/);
  assert.match(css, /\.bq-chunk \{[^}]*white-space: nowrap;/);
  assert.match(css, /\.board-area > #bigger-board \{[^}]*overflow-x: hidden;[^}]*overflow-y: auto;/);
  assert.match(css, /\.bq-card \{[^}]*min-width: 0;/);
  // 두 쪽의 펼친 수는 같은 글자 크기다(긴 수가 더 길게 보인다)
  assert.match(code, /const size = sizeFor\(Math\.max\(\.\.\.item\.sides\.map\(sideDigits\)\)\);/);
  // 더 큰 쪽은 굵은 테두리와 함께 "더 커요" 글, 남는 칩은 점선 상자
  assert.match(css, /\.bq-card\.marked \{[^}]*border: 4px solid/);
  assert.match(board, /if \(card\.tag\) node\.append\(el\('p', 'bq-tag', card\.tag\)\);/);
  assert.match(css, /\.bq-group\.rest \{[^}]*border-style: dashed;/);
  // 오른쪽 칸의 고르는 단추는 큰 단추다
  assert.equal([...pad.matchAll(/class="btn huge" type="button" data-pick=/g)].length, 3);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'bigger', level: 1, seed: 1, custom: false, mode: 'small', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'pick:0:left', correct: true, guess: null }], wrongCount: 0, pickCount: 3, seconds: 40, solution: { possible: true, items: [] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('bigger');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /어느 쪽이 클까\(모두 임시\)/);
  assert.deepEqual(recommend([], 'bigger'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'bigger'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([], 'bigger'), false);
  assert.equal(whyUnlocked([finished()], 'bigger'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'bigger'), false);
});
