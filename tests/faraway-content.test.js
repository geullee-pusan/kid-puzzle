// 별까지 몇 년 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말의 수가 다른 방법으로 센 것과 맞는지 본다.
// 한 일과 사실만 말한다(고른 칸이 달라도 틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 10을 여러 번 곱한 수를 적는 기호와 이름(광년, 지수)은 "왜 그럴까?"의 끝 장에만. 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/faraway-ladder.js';
import { PLACES, RIDES, TIMES, UNITS, perUnit, readItem } from '../src/core/faraway.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteRung, bruteShown, bruteWhole, longDivide, parseKorean } from './helpers/brute-faraway.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/faraway.json'));
const html = read('index.html');
const code = read('src/formats/faraway.js');
const board = read('src/ui/faraway-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 10, f: 4, n: 2, no: '걸어서 가면', face: '11억 년', total: 3 };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'trips', 'speeds', 'times', 'cancel', 'place', 'ride', 'year', 'groupUnits'];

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
const pad = part('id="faraway-pad"', 'id="boxes-pad"');
const count = part('id="faraway-count"', 'id="boxes-count"');
const make = part('id="make-faraway"', 'id="make-boxes"');
const own = [part('id="faraway-title"', 'id="boxes-title"'), part('id="faraway-tool"', 'id="boxes-tool"'), part('id="faraway-board"', 'id="boxes-board"'), count, pad, make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 마지막 "왜 그럴까?" 장(이름을 붙이는 곳) */
const naming = (path) => path.startsWith(`why[${T.why.length - 1}]`);

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다. 곳, 탈것, 단위의 이름이 모두 있다', () => {
  assert.equal(T.title, '별까지 몇 년');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['가까운 곳', '달과 태양', '가장 가까운 별', '열 배 빠르면', '빛으로', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  const modes = LADDER.filter((rung) => rung.mode !== 'make').map((rung) => rung.mode);
  assert.deepEqual(Object.keys(T.home.ask), modes);
  assert.deepEqual(Object.keys(T.rules), [...modes, 'made']);
  assert.deepEqual(Object.keys(T.hints), [...modes, 'made']);
  for (const group of [T.places, T.placeTo]) assert.deepEqual(Object.keys(group), PLACES);
  for (const group of [T.rides, T.go]) assert.deepEqual(Object.keys(group), RIDES);
  for (const group of [T.units, T.one, T.per, T.ask]) assert.deepEqual(Object.keys(group), UNITS);
  assert.deepEqual(Object.keys(T.fast).map(Number), TIMES);
  assert.deepEqual(Object.keys(T.fastGo).map(Number), TIMES);
  assert.deepEqual(T.rungs, ['1', '10', '백', '천', '만', '십만', '백만', '천만', '억', '십억', '백억', '천억']);
  assert.deepEqual(T.groupUnits.slice(0, 4), ['', '만', '억', '조']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 고른 칸과 몇 칸 차이인지만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.equal(fill(T.play.picked, { face: '만' }), '만 칸을 골랐어요.');
  assert.equal(fill(T.play.result, { face: '4200년' }), '컴퓨터가 나누어 보니 4200년쯤이에요.');
  assert.equal(T.play.same, '고른 칸과 같은 칸이에요.');
  assert.equal(fill(T.play.bigger, { n: 2 }), '고른 칸보다 2칸 큰 칸이에요.');
  // 끝나는 곳은 마지막 물음을 고를 때 하나뿐이다. 두 칸 이상 차이 난 것만 기록에 센다
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 1);
  assert.match(code, /if \(near\.kind === 'far'\) round\.wrongCount \+= 1;/);
  // 판 아래에는 몇째 물음인지만 적는다. 몇 번 골랐는지, 차이는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /pickCount|switchCount|wrongCount|gap/, line.trim());
  assert.doesNotMatch(code + board, /Math\.random/);
});

test('무르기와 처음으로가 없다(고른 물음은 되돌리지 않는다). 다음 물음으로는 아이가 누를 때만 간다', () => {
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
  assert.match(code, /undo\(\) \{\},\n\s*reset\(\) \{\},/);
  assert.match(code, /\$\('faraway-next'\)\.addEventListener\('click', next\);/);
  assert.match(pad, /id="faraway-next"[^>]*hidden>다음 물음으로</);
  assert.equal(T.play.next, '다음 물음이에요. 나누기 전에 칸을 골라 보아요.');
});

test('규칙 설명은 세 문장 안이다. 판의 종류마다 있다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, text] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(text) <= 3, key);
    assert.match(text, /고르면 컴퓨터가 나누어 보여 줘요\.$/, key);
  }
  assert.match(T.rules.near, /^쉬지 않고 같은 빠르기로 가면/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 102);
  const mine = guides[91];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^갈 곳과 탈것을 골라요\./);
  assert.match(mine, /만 년이 넘게 걸리는 길을 찾을 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|광년|지수|칸이에요|[×^¹³]/, hint);
    }
  }
  // 1단계(더 작은 판이 대개 없다)의 힌트 1은 "더 작은 판"이 아니다
  assert.doesNotMatch(T.hints.near[0], /더 작은 판/);
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.status.shown, { no: T.go.walk, face: '11억 년' }), '걸어서 가면 11억 년쯤 걸려요');
  assert.equal(fill(T.play['switch-less'], { no: T.go.light, face: T.one.year }), '빛이 가면 1년도 안 걸려요.');
  assert.equal(fill(T.labels.km, { face: '40조 ' }), '40조 킬로미터쯤');
  assert.equal(fill(T.units.year, { face: '11억 ' }), '11억 년');
  assert.equal(fill(T.units.year, { face: '4200' }), '4200년');
  // 만, 억, 조로 끝나는 읽는 꼴은 뒤의 말과 띄운다
  assert.match(code, /return parts\.at\(-1\)\.at > 0 \? `\$\{text\} ` : text;/);
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다. 별은 "가장 가까운 별"과 제목의 "별까지"로만 쓴다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /점수|순위|레벨|연속|초 남|남은 시간/);
  for (const text of [...strings.map(([, item]) => item), own]) assert.doesNotMatch(text.replace(/가장 가까운 별|별까지 몇 년/g, ''), /별/, text.slice(0, 80));
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.say, ...Object.values(T.ask), ...Object.values(T.make), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(fill(text, VALUES), /요$/, text);
  for (const text of [T.solution.note, ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) assert.match(fill(text, VALUES), /요$/, text);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(광년, 지수)과 10을 여러 번 곱한 수의 짧은 적기(10¹³)는 "왜 그럴까?"의 끝 장에서만 말한다. 규칙 글, 힌트, 판, 앞의 장, 첫 화면에는 없다', () => {
  for (const [path, text] of strings) {
    if (naming(path)) continue;
    assert.doesNotMatch(text, /광년|지수|거듭제곱|[¹²³⁰⁴⁵⁶⁷⁸⁹^]/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /광년|지수|거듭제곱|[¹²³⁰⁴⁵⁶⁷⁸⁹^]/);
  const last = T.why.at(-1).say;
  assert.match(last, /^빛이 1년 동안 가는 거리를 1광년이라고 해요\./);
  assert.match(last, /10을 13번 곱한 수는 10¹³처럼 적고, 작게 적은 13을 지수라고 해요\.$/);
  // 40조는 1 뒤에 0이 13개인 수의 네 배다
  assert.equal(parseKorean('40조'), '4' + '0'.repeat(13));
  // 이진법은 이 형식에 없다
  assert.doesNotMatch(said + code, /이진법|toString\(2\)/);
});

test('"왜 그럴까?": 걸어서 별까지 11억 년 → 열 배 빠르면 0이 하나 빠진다 → 두 수의 0을 함께 지우기와 0이 하나뿐인 수 → 빛 → 이름과 어림한 값. 그림과 말의 수는 세로 나눗셈으로 다시 센다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 걸어서 11억 년이 넘고(12억은 안 된다), 로켓으로도 11만 년이 넘는다
  const walk = bruteWhole('nearest', 'walk', 'year');
  assert.ok(walk.length === 10 && walk.startsWith('11'), walk);
  const rocket = bruteWhole('nearest', 'rocket', 'year');
  assert.ok(rocket.length === 6 && rocket.startsWith('11'), rocket);
  assert.deepEqual(first.figures[0].trips, ['nearest walk year', 'nearest rocket year']);
  assert.match(first.say, /11억 년이 넘었어요\./);
  assert.match(first.say, /로켓으로 가도 11만 년이 넘어요\.$/);
  // 둘째 장: 빠르기를 열 배씩 하면 칸이 하나씩 내려간다
  const item = readItem(second.figures[0].speeds);
  const rungs = second.figures[0].times.map((times) => bruteRung(bruteWhole(item.place, item.ride, item.unit, times)));
  assert.deepEqual(rungs, [3, 2, 1, 0]);
  assert.deepEqual(second.figures[0].times.map((times) => bruteShown(bruteWhole(item.place, item.ride, item.unit, times))), ['4200', '420', '42', '4']);
  // 셋째 장: 40조 ÷ 4만은 0을 네 개씩 지워 40억 ÷ 4 = 10억. 3만 5040은 0이 하나뿐이고, 4만쯤으로 어림해도 같은 십억 칸
  const [[a, b], [c, d]] = third.figures.map((figure) => figure.cancel);
  assert.equal(a, parseKorean('40조'));
  assert.equal(b, parseKorean('4만'));
  assert.equal(d, perUnit('walk', 'year').toString());
  assert.equal(longDivide(a.slice(0, -4), b.slice(0, -4)), parseKorean('10억'));
  assert.equal(longDivide(a, b), parseKorean('10억'));
  assert.equal(c, a);
  assert.equal(d.match(/0*$/)[0].length, 1);
  assert.equal(bruteRung(longDivide(a, b)), bruteRung(walk));
  assert.match(third.say, /두 수에서 0을 네 개씩 지우면 40억 ÷ 4라서 10억이에요\./);
  // 넷째 장: 빛은 달에서 1초쯤, 태양에서 8분쯤, 가장 가까운 별에서 4년쯤. 걸어서는 달까지만 가도 10년이 넘는다
  assert.deepEqual(fourth.figures[0].trips.map((text) => bruteWhole(...text.split(' '))), ['1', '8', '4', '10']);
  assert.equal(perUnit('light', 'second'), 300000n);
  assert.match(fourth.say, /달에서는 1초쯤, 태양에서는 8분쯤, 가장 가까운 별에서는 4년쯤 걸려요\./);
  // 걸어서 달까지 10년이 넘는다: 38만 ÷ 3만 5040 > 10
  assert.ok(Number(parseKorean('38만')) > 10 * 35040);
  // 다섯째 장: 이 판의 값과 더 자세한 값(수는 faraway.test.js에서 실제 값과 견준다)
  const rows = fifth.figures[0].values;
  assert.deepEqual(rows.filter((row) => row.place).map((row) => row.place), ['earth', 'moon', 'sun', 'nearest']);
  assert.deepEqual(rows.filter((row) => row.ride).map((row) => row.ride), ['rocket', 'light']);
  for (const row of rows.filter((item) => !item.year)) assert.match(row.closer, /^[\d만억조 ]+$/);
  assert.match(fifth.figures[0].note, /^거리와 빠르기는 킬로미터로 적은/);
  assert.match(fifth.figures[0].note, /어림한 값이에요\. 걸리는 시간은 앞의 두 숫자만 남겼어요$/);
  // 그림은 종이를 펼칠 때 그린다
  assert.match(code, /get nodes\(\) \{/);
});

test('숫자 개수 보기: 어느 칸인지 말하지 않는다. 처음 켜면 힌트 하나로 센다. 끝난 판에서는 누를 수 없다. 다른 형식의 도구 이름과 겹치지 않는다', () => {
  assert.deepEqual([T.tool.off, T.tool.on], ['숫자 개수 보기', '숫자 개수 감추기']);
  assert.equal(fill(T.tool.count, { k: 14 }), '숫자 14개');
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /if \(round\.toolOn\) \{\s*round\.toolShown = true;/);
  assert.match(code, /\$\('faraway-tool'\)\.disabled = !playing;/);
  assert.match(part('id="faraway-tool"', 'id="boxes-tool"'), /id="faraway-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'faraway.json')) {
    const other = read(`src/content/${name}`);
    assert.ok(!other.includes('숫자 개수 보기'), name);
  }
});

test('빠르기 바꿔 보기: 고른 뒤에만 나오고, 바꾸면 걸리는 시간을 바로 다시 그린다', () => {
  assert.match(code, /const switching = playing && open;/);
  assert.match(code, /round\.look = look;\s*round\.switchCount \+= 1;/);
  assert.match(pad, /id="faraway-speed-box" class="choices" hidden>\s*<h2>빠르기 바꿔 보기<\/h2>/);
  assert.equal(T.speed.title, '빠르기 바꿔 보기');
  // 직접 만들기도 한 번 나눈 뒤에는 바꿀 때마다 다시 나눈다
  assert.match(code, /if \(made\) \{\s*made = \{ line: madeLines\(\)\.join\(' '\) \};/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['faraway-title', 'home-faraway-sample', 'home-faraway-ask', 'home-faraway-play', 'home-faraway-pick', 'home-faraway-make', 'home-faraway-blank', 'faraway-board', 'faraway-count', 'faraway-status', 'faraway-at', 'faraway-total', 'faraway-pad', 'faraway-ask', 'faraway-rungs', 'faraway-speed-box', 'faraway-speeds', 'faraway-next', 'faraway-tool', 'make-faraway', 'faraway-make-board', 'faraway-make-solve', 'faraway-make-result', 'faraway-make-play']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  const card = visibleText(part('id="faraway-title"', '</section>'));
  assert.ok(card.includes(T.home.ask.near));
  assert.ok(card.includes(T.title));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-faraway-make" class="menu-item"/);
  // 칸 단추: 이름은 대본과 같고, 밑에 0이 몇 개인지
  const rungs = [...pad.matchAll(/data-rung="(\d+)"><span class="fw-rung-name">([^<]+)<\/span><span class="fw-rung-zeros">([^<]+)</g)];
  assert.deepEqual(rungs.map((match) => Number(match[1])), [...T.rungs.keys()]);
  assert.deepEqual(rungs.map((match) => match[2]), T.rungs);
  assert.deepEqual(rungs.map((match) => match[3]), T.rungs.map((name, index) => `0이 ${index}개`));
  // 직접 만들기의 단추 이름은 대본과 같다
  assert.deepEqual([...make.matchAll(/data-place="(\w+)" aria-pressed="false">([^<]+)</g)].map((match) => [match[1], match[2]]), Object.entries(T.places));
  assert.deepEqual([...make.matchAll(/data-ride="(\w+)" aria-pressed="false">([^<]+)</g)].map((match) => [match[1], match[2]]), Object.entries(T.rides));
  // 사다리에 답이 없는 판이 없어서 "불가능해요" 단추가 없다
  assert.doesNotMatch(pad, /불가능해요/);
  // 카드는 같은 모양 다시 만들기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="remake-title"') < html.indexOf('id="faraway-title"'));
  assert.ok(html.indexOf('id="faraway-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(같은 모양 다시 만들기 다음)
  assert.match(read('src/main.js'), /remake: createRemake\(frame\), faraway: createFaraway\(frame\), /);
  assert.match(read('src/check-main.js'), /\['faraway', '별까지 몇 년'\]/);
  assert.match(read('src/core/smaller.js'), /remake: smallerRemake, faraway: smallerFaraway, /);
  assert.match(code, /smaller: \(round, turn\) => smallerFaraway\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
});

test('화면: 칸 단추, 빠르기 단추, 직접 만들기의 단추가 1180×820 화면에서 44픽셀을 넘는다. 큰 수는 가로로 넘치지 않는다. 색만으로 알리지 않는다', () => {
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 칸 단추: 오른쪽 칸(안쪽 여백 14px씩)에 세 개씩, 사이 6px. 높이 52px
  assert.match(css, /\.btn\.fw-rung \{[^}]*min-height: 52px;/);
  assert.match(css, /\.fw-rungs \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);[^}]*gap: 6px;/);
  assert.ok((Number(right) - 2 * 14 - 2 - 2 * 6) / 3 >= 44);
  // 빠르기 단추는 세 개씩 높이 48px, 직접 만들기의 탈것 단추는 두 개씩 높이 52px
  assert.match(css, /\.fw-speeds \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
  assert.match(css, /\.btn\.fw-speed \{[^}]*min-height: 48px;/);
  assert.match(css, /\.btn\.fw-make-btn \{[^}]*min-height: 52px;/);
  assert.ok((Number(right) - 2 * 14 - 2 - 6) / 2 >= 44);
  assert.ok(Number(left) - 2 * 14 - 2 >= 44);
  // 가운데 칸에 가장 긴 수(40조, 숫자 14개, 덩어리 넷)가 한 줄에 들어간다(숫자 하나는 글자 크기의 0.6배쯤, 덩어리 사이 0.45배)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 12 - 2 * 2;
  assert.ok(middle >= 14 * 0.6 * 28 + 3 * 0.45 * 28, `가운데 ${middle}px`);
  assert.match(css, /\.fw-size-3 \.fw-digits \{\s*font-size: 28px;/);
  // 네 자리 덩어리 사이에서만 줄을 바꾸고, 판은 위아래로만 굴린다
  assert.match(css, /\.fw-number \{[^}]*flex-wrap: wrap;/);
  assert.match(css, /\.fw-chunk \{[^}]*white-space: nowrap;/);
  assert.match(css, /\.board-area > #faraway-board,\n#make-faraway \.board-area > #faraway-make-board \{[^}]*overflow-x: hidden;[^}]*overflow-y: auto;/);
  // 고른 칸은 점선, 센 칸은 실선 테두리이고 둘 다 글("고른 칸", "센 칸", "같은 칸")로도 적는다. 지운 0은 가로줄
  assert.match(css, /\.btn\.fw-rung\.picked \{[^}]*border: 4px dashed/);
  assert.match(css, /\.btn\.fw-rung\.found \{[^}]*border: 4px solid/);
  assert.deepEqual([T.labels.picked, T.labels.found, T.labels.both], ['고른 칸', '센 칸', '같은 칸']);
  assert.match(css, /\.fw-gone \{[^}]*text-decoration: line-through;/);
  // 그림 이름은 fw-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(fw-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('fw-'));
  const before = read('src/app.css').replace(/\/\* ---- 별까지 몇 년[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.fw-|#faraway-|#make-faraway/);
  assert.doesNotMatch(read('src/app.css').match(/\/\* ---- 별까지 몇 년[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'faraway', level: 1, seed: 1, custom: false, mode: 'near', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'rung:0:0', correct: true, guess: null }], wrongCount: 0, pickCount: 3, seconds: 40, solution: { possible: true, items: [] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('faraway');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /별까지 몇 년\(모두 임시\)/);
  assert.deepEqual(recommend([], 'faraway'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'faraway'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([], 'faraway'), false);
  assert.equal(whyUnlocked([finished()], 'faraway'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'faraway'), false);
});
