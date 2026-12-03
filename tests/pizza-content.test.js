// 직선으로 피자 자르기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 센 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), "이보다 더 많이는 안 돼요"는 가장 많은 조각에 닿았을 때만, 힌트는 두 높이, 규칙은 세 문장 안,
// 색만으로 알리지 않는다, 수학의 이름(게으른 요리사 수열)과 식은 "왜 그럴까?"의 끝 장에만. 화면 코드와 틀에 이 형식이 이어져 있는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/pizza-ladder.js';
import { checkBoard, exampleOf, mostOf, readCuts } from '../src/core/pizza.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { createRng, randInt } from '../src/core/rng.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteMeetCount, eulerPieces } from './helpers/brute-pizza.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/pizza.json'));
const html = read('index.html');
const code = read('src/formats/pizza.js');
const board = read('src/ui/pizza-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 6, f: 7, n: 22, no: 3, face: '', total: 9 };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'cuts', 'shade', 'points', 'newest', 'table', 'column'];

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
const pad = part('id="pizza-pad"', 'id="tetra-pad"');
const count = part('id="pizza-count"', 'id="tetra-count"');
const own = [part('id="pizza-title"', 'id="tetra-title"'), part('id="pizza-meet"', 'id="tetra-colour"'), part('id="pizza-board"', 'id="tetra-board"'), count, pad, part('id="make-pizza"', 'id="make-tetra"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 마지막 "왜 그럴까?" 장과 그 표의 식(수학의 이름과 식을 붙이는 곳) */
const naming = (path) => path.startsWith(`why[${T.why.length - 1}]`) || path === 'whyTable.sum' || path === 'whyTable.formula';

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '직선으로 피자 자르기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['가장 많이 자르기', '표 만들기', '몇 조각일까요?', '꼭 맞게 자르기', '여섯 번 자르기', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['count', 'exact', 'most', 'six', 'table']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['count', 'exact', 'made', 'most', 'six', 'table']);
  assert.deepEqual(Object.keys(T.rules).sort(), ['count', 'exact', 'most', 'most-given', 'table']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 받지 않은 자르기와 열리지 않은 자물쇠에는 사실 하나만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  // 받지 않는 자르기: 벌써 그은 선, 정한 횟수를 넘는 자르기. 사실 하나와 할 수 있는 일 하나
  assert.equal(T.play.same, '그 선은 벌써 그었어요. 다른 두 점을 이어 볼 수 있어요.');
  assert.equal(fill(T.play.over, { k: 3 }), '벌써 3번 잘랐어요. 무르면 다시 자를 수 있어요.');
  assert.match(code, /if \(cutProblem\(allCuts\(round\), cut\) === 'same'\) \{\s*refuse\(round, 'same', cut\);/);
  assert.match(code, /if \(allCuts\(round\)\.length >= budgetOf\(round\)\) \{\s*refuse\(round, 'over', cut\);/);
  // 자물쇠: 넣은 수보다 많은지 적은지만
  assert.equal(fill(T.play['lock-more'], { n: 6 }), '조각은 6개보다 많아요.');
  assert.equal(fill(T.play['lock-fewer'], { n: 9 }), '조각은 9개보다 적어요.');
  assert.match(code, /frame\.say\(fill\(T\.play\[value < truth \? 'lock-more' : 'lock-fewer'\], \{ n: value \}\)\);/);
  // 꼭 맞게 자르기에서 다른 수가 되면 지금의 수와 할 수 있는 일만
  assert.equal(fill(T.play['exact-off'], { n: 7 }), '지금은 7조각이에요. 무르고 다시 잘라 볼 수 있어요.');
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 자른 수, 조각, 가장 많이 만든 조각, 도구의 수만 적는다. 무른 수나 해 본 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|moveCount|sameCount|overCount|tryCount|meetCount/, line.trim());
  assert.equal([...count.matchAll(/<strong/g)].length, 4);
  assert.match(visibleText(count), /자른 수\s+0\s+번/);
});

test('기록 깨기: 가장 많은 조각에 닿았을 때만 "이보다 더 많이는 안 돼요"라고 한다. 그 전에는 가장 많은 조각을 말하지 않는다', () => {
  assert.equal(T.right.top, '이보다 더 많이는 안 돼요.');
  assert.equal(fill(T.make.top, { k: 4 }), '4번으로는 이보다 더 많이는 안 돼요.');
  // 판에서는 셈한 조각 수가 그 횟수의 가장 많은 조각과 같아야 끝나고, 끝난 뒤의 말에만 붙는다
  assert.match(code, /const top = pieces === solution\.most;/);
  assert.match(code, /parts\.push\(fill\(T\.right\.most, \{ k: round\.board\.cuts, n: solution\.most \}\), T\.right\.top\);/);
  assert.equal([...code.matchAll(/T\.right\.top/g)].length, 1);
  assert.match(code, /if \(round\.stopped\) parts\.push\(fill\(T\.right\.stopped, \{ n: round\.best \}\)\);\s*else \{/);
  // 직접 만들기에서는 그은 선으로 센 수가 가장 많은 조각과 같을 때만
  assert.match(code, /if \(pieces === top\) parts\.push\(fill\(T\.make\.top, \{ k \}\)\);/);
  // 다 잘랐는데 가장 많은 조각이 아니면 틀렸다고 하지 않고 조각의 수와 지금까지의 가장 많은 수만 말한다
  for (const key of ['more', 'more-up', 'more-same', 'row-short']) assert.match(T.play[key], /더 많이 만들 수 있을까요\?$/, key);
  assert.equal(fill(T.play['more-less'], { n: 5, f: 6 }), '5조각이에요. 이 판에서 가장 많이 만든 것은 6조각이에요.');
  assert.match(code, /round\.wrongCount \+= 1;\s*draw\(\);\s*frame\.persist\(\);\s*if \(before === null\) frame\.say\(fill\(T\.play\.more, \{ n: pieces \}\)\);/);
  // 여기까지 할래요: 한 번이라도 다 잘랐으면 끝낼 수 있다
  assert.match(pad, /id="pizza-stop"[^>]*hidden>여기까지 할래요</);
  assert.match(code, /\$\('pizza-stop'\)\.hidden = !\(playing && isRecord\(round\) && round\.best !== null\);/);
});

test('짐작은 맞다 틀리다 하지 않고 적어 두기만 한다. 표가 다 차면 짐작과 가장 많은 조각을 나란히 말한다', () => {
  assert.equal(T.play.guessed, '짐작을 적어 두었어요. 이제 잘라 볼까요?');
  assert.match(code, /round\.guess = value;\n\s*frame\.note\('guess', \{ value \}\);/);
  assert.equal(fill(T.right['table-guess'], { k: 3, f: 8, n: 7 }), '3번은 짐작 8조각, 가장 많이 7조각이었어요.');
  // 다음 줄로는 아이가 누를 때만 간다
  assert.match(code, /\$\('pizza-next'\)\.addEventListener\('click', nextRow\);/);
  assert.match(pad, /id="pizza-next"[^>]*hidden>다음 줄로</);
  assert.deepEqual(T.table.head, ['자른 수', '짐작', '가장 많은 조각', '만나는 점']);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 판의 종류마다 있다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, text] of Object.entries(T.rules)) assert.ok(sentenceCount(fill(text, { k: 6, n: 13 })) <= 3, key);
  assert.equal(fill(T.rules.exact, { k: 3, n: 6 }), '3번 잘라서 꼭 6조각을 만들어요. 두 점을 끌거나 차례로 눌러 잘라요. 무르고 다시 잘라도 돼요.');
  // 첫 단계의 규칙은 가장 많이 자르기다. 몇 조각까지 되는지는 말하지 않는다
  assert.doesNotMatch(T.rules.most, /\d/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 102);
  const mine = guides[61];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^테두리의 두 점을 이어 피자를 일곱 번까지 잘라요\./);
  assert.match(mine, /네 번 잘라서 꼭 8조각을 만들 수 있을까요\?$/);
  assert.equal(eulerPieces(exampleOf(4, 8)), 8);
  assert.match(code, /const MAKE_CUTS = MAX_CUTS;|MAKE_CUTS/);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 규칙과 이름은 힌트에 없다', () => {
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|늘 |\d|수열|요리사|더하|[×+÷−]|식/, hint);
    }
  }
  // 2번 자르는 첫 판(더 작은 판이 없다)의 힌트 1은 "더 작은 판"이 아니다
  assert.doesNotMatch(T.hints.most[0], /더 작은 판/);
  assert.match(code, /if \(round\.mode === 'six'\) return T\.hints\.six;/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.labels.point, { no: 5 }), '테두리의 5번 점');
  assert.equal(fill(T.whyTable.sum, { k: 6, f: 7 }), '6 × 7 ÷ 2 + 1');
  assert.equal(fill(T.foot.budget, { k: 6 }), '(6번까지)');
  assert.equal(fill(T.tool.line, { n: 2 }), '금빛 선이 만난 곳 2곳');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), ...['most', 'table', 'count', 'exact'].map((key) => T.solution[key]), ...['intro', 'result', 'most', 'more', 'top', 'full', 'same', 'changed', 'keep-not-yet'].map((key) => T.make[key]), T.lock.opened, ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const text of [T.solution.note, T.solution['note-points'], T.lock.guess, T.lock.ask]) assert.match(text, /요[?]?$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(게으른 요리사 수열)과 식은 "왜 그럴까?"의 끝 장에서만 말한다. 규칙 글, 힌트, 판, 앞의 장에는 없다', () => {
  for (const [path, text] of strings) {
    if (naming(path)) continue;
    assert.doesNotMatch(text, /수열|요리사|공식|[×÷]/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /수열|요리사|공식|[×÷]/);
  assert.doesNotMatch(visibleText(html), /요리사/);
  const last = T.why.at(-1);
  assert.match(last.say, /1부터 자른 수까지 더한 수는 자른 수 × \(자른 수 \+ 1\) ÷ 2예요\./);
  assert.match(last.say, /2, 4, 7, 11, 16, 22를 게으른 요리사 수열이라고도 불러요\.$/);
  // 식의 표는 끝 장에만 있다. 화면 코드도 식은 그 표에서만 만든다
  assert.equal(T.why.filter((slide) => slide.figures.some((item) => item.column === 'formula')).length, 1);
  assert.ok(last.figures.some((item) => item.column === 'formula' && item.table));
  assert.deepEqual([...code.matchAll(/T\.whyTable\.sum/g)].length, 1);
});

/** 그림 아래 글에서 조각 수를 읽는다 */
const piecesIn = (note) => Number(note.match(/(\d+)조각이에요/)[1]);

test('"왜 그럴까?": 두 배씩일 줄 알았는데 7조각 → 새 선은 만나는 곳 + 1도막 → 세 선이 한 점에서 → 늘어나는 수의 표 → 이름과 식(다른 방법으로 다시 센다)', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 1번에 2조각, 2번에 4조각, 3번에 7조각(8조각이 아니다). 그림은 앞의 선에 하나씩 더한 것이다
  assert.deepEqual(first.figures.map((item) => readCuts(item.cuts).length), [1, 2, 3]);
  assert.deepEqual(first.figures.map((item) => eulerPieces(readCuts(item.cuts))), [2, 4, 7]);
  for (const item of first.figures) assert.equal(eulerPieces(readCuts(item.cuts)), piecesIn(item.note));
  assert.ok(first.figures[2].cuts.startsWith(first.figures[1].cuts) && first.figures[1].cuts.startsWith(first.figures[0].cuts));
  assert.match(first.say, /그래서 3번이면 8조각일 줄 알았어요\./);
  assert.match(first.say, /아무리 잘라도 7조각보다 많아지지 않았어요\.$/);
  // 3번 자르면 7조각보다 많아지지 않는다: 시드로 고른 세 선 2000벌
  const rng = createRng(3);
  for (let round = 0; round < 2000; round++) {
    const cuts = [];
    const keys = new Set();
    while (cuts.length < 3) {
      const a = randInt(rng, 0, 15);
      const b = randInt(rng, 0, 15);
      if (a === b || keys.has(`${Math.min(a, b)}-${Math.max(a, b)}`)) continue;
      keys.add(`${Math.min(a, b)}-${Math.max(a, b)}`);
      cuts.push([Math.min(a, b), Math.max(a, b)]);
    }
    assert.ok(eulerPieces(cuts) <= 7, JSON.stringify(cuts));
  }
  // 둘째 장: 셋째 선은 앞의 두 선과 두 곳에서 만나 세 도막이 되고, 4조각에 3조각이 늘어 7조각
  const [before, after] = second.figures.map((item) => readCuts(item.cuts));
  assert.equal(eulerPieces(before), 4);
  assert.equal(eulerPieces(after), 7);
  assert.equal(bruteMeetCount(after) - bruteMeetCount(before), 2);
  assert.equal(second.figures[1].newest, true);
  assert.match(second.say, /^셋째 선은 앞의 두 선과 두 곳에서 만나서 세 도막이 돼요\./);
  assert.match(second.say, /그래서 4조각에 3조각이 늘어 7조각이에요\.$/);
  // 셋째 장: 두 선이 만난 점을 지나면 한 곳(6조각), 비켜 가면 두 곳(7조각)
  const [crowd, apart] = third.figures.map((item) => readCuts(item.cuts));
  assert.deepEqual([bruteMeetCount(crowd), eulerPieces(crowd), piecesIn(third.figures[0].note)], [1, 6, 6]);
  assert.deepEqual([bruteMeetCount(apart), eulerPieces(apart), piecesIn(third.figures[1].note)], [3, 7, 7]);
  assert.deepEqual(crowd.slice(0, 2), apart.slice(0, 2));
  assert.match(third.say, /그러면 두 도막이라 2조각만 늘어요\./);
  // 넷째 장: k번째 선은 많아야 k조각을 늘린다(늘어난 조각 1, 2, …, 6). 규칙이 깨지는 판(규칙 기계)의 1, 2, 4, 8, 16과 견준다
  assert.deepEqual(fourth.figures[0].table, [1, 2, 3, 4, 5, 6]);
  for (const k of fourth.figures[0].table) {
    assert.equal(eulerPieces(exampleOf(k, mostOf(k))), mostOf(k));
    if (k > 1) assert.equal(mostOf(k) - mostOf(k - 1), k);
  }
  assert.match(fourth.say, /그래서 넷째 선은 많아야 3곳에서 만나 4조각을 늘려요\./);
  const machine = JSON.parse(read('src/content/machine.json'));
  assert.ok(machine.levels.some((item) => item.name === '규칙이 깨지는 판'));
  assert.match(machine.home.ask.circle, /1, 2, 4, 8, 16/);
  assert.match(fourth.say, /규칙이 깨지는 판의 1, 2, 4, 8, 16처럼 두 배씩 늘지 않아요\.$/);
  // 끝 장: 식으로 구한 수와 다른 방법으로 센 가장 많은 조각이 같다
  for (const k of fifth.figures[0].table) assert.equal((k * (k + 1)) / 2 + 1, eulerPieces(exampleOf(k, mostOf(k))));
  assert.deepEqual(T.whyTable.head, ['자른 수', '가장 많은 조각']);
});

test('풀이와 직접 만들기: 한 가지 자르기를 조각과 만나는 점과 함께 그린다. 직접 만든 판은 조각, 만나는 점, 같은 횟수의 가장 많은 조각을 말한다', () => {
  assert.equal(fill(T.solution.most, { k: 6, n: 22 }), '6번 잘라서 22조각을 만드는 한 가지예요.');
  assert.equal(fill(T.solution['note-points'], { k: 3, n: 7, f: 3 }), '3번, 7조각, 만나는 점 3곳이에요');
  assert.equal(fill(T.make.result, { n: 9, f: 3 }), '9조각이에요. 만나는 점은 3곳이에요.');
  assert.equal(fill(T.make.most, { k: 4, n: 11 }), '같은 4번으로 가장 많이 자르면 11조각이에요.');
  assert.equal(fill(T.make.more, { n: 2 }), '지금보다 2조각 더 많아요.');
  // 직접 만든 판의 그림: 그은 선, 조각, 만나는 점(선생님이 센 뒤에 조각을 칠한다)
  const cuts = readCuts('0-8 4-12 2-10 1-6');
  assert.deepEqual([eulerPieces(cuts), bruteMeetCount(cuts), mostOf(4)], [9, 3, 11]);
  const make = part('id="make-pizza"', 'id="make-tetra"');
  for (const id of ['pizza-make-count', 'pizza-make-undo', 'pizza-make-clear', 'pizza-make-board', 'pizza-make-solve', 'pizza-make-result', 'pizza-make-play']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /id="pizza-make-solve"[^>]*>선생님, 세어 보세요</);
  assert.match(make, /id="pizza-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /bestOf: \(round\) =>/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['pizza-title', 'home-pizza-sample', 'home-pizza-ask', 'home-pizza-play', 'home-pizza-pick', 'home-pizza-make', 'home-pizza-blank', 'pizza-board', 'pizza-count', 'pizza-status', 'pizza-cut-line', 'pizza-cut', 'pizza-budget', 'pizza-given-line', 'pizza-given', 'pizza-pieces-line', 'pizza-pieces', 'pizza-best-line', 'pizza-best', 'pizza-meet-line', 'pizza-pad', 'pizza-how', 'pizza-lock-box', 'pizza-lock', 'pizza-ask', 'pizza-typed', 'pizza-keys', 'pizza-put', 'pizza-guess-line', 'pizza-table-box', 'pizza-table', 'pizza-next', 'pizza-stop', 'pizza-meet', 'make-pizza']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="pizza-title"', '</section>')).includes(T.home.ask.most));
  assert.ok(visibleText(part('id="pizza-title"', '</section>')).includes(T.title));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-pizza-make" class="menu-item"/);
  assert.match(part('id="pizza-meet"', 'id="tetra-colour"'), /aria-pressed="false" hidden>만나는 점 세기</);
  assert.equal(T.tool.off, '만나는 점 세기');
  // 사다리에 안 되는 판이 없어서 "불가능해요" 단추가 없다
  assert.doesNotMatch(pad, /불가능/);
  // 카드는 기차 비켜 가기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="train-title"') < html.indexOf('id="pizza-title"'));
  assert.ok(html.indexOf('id="pizza-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(기차 비켜 가기 다음)
  assert.match(read('src/main.js'), /train: createTrain\(frame\), pizza: createPizza\(frame\), /);
  assert.match(read('src/check-main.js'), /\['pizza', '직선으로 피자 자르기'\]/);
  assert.match(read('src/core/smaller.js'), /train: smallerTrain, pizza: smallerPizza, /);
  assert.match(code, /smaller: \(round, turn\) => smallerPizza\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.match(code, /ruleAside: true,/);
  // 타이머가 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 도구를 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.meetShown \? 1 : 0\),/);
});

test('화면: 조각, 선, 만나는 점, 도구는 색만이 아니라 모양으로도 보인다. 테두리 점은 누르기 넉넉하다', () => {
  // 이웃한 조각은 빗금의 방향이 다르다(45°와 −45°). 조각마다 번호를 적는다
  assert.match(board, /patternTransform: `rotate\(\$\{index === 0 \? 45 : -45\}\)`/);
  assert.match(board, /fill: `url\(#\$\{ids\[shape\.odd \? 1 : 0\]\}\)`/);
  assert.match(board, /'pz-piece-label'/);
  // 선생님이 미리 자른 선은 흰 띠 위의 점선
  assert.match(css, /\.pz-cut\.given \{[^}]*stroke-dasharray/);
  assert.match(board, /'pz-given-band'/);
  // 세 선 이상이 만나는 점은 큰 동그라미에 가운데 점, 도구의 만나는 점은 네모
  assert.match(board, /spot\.cuts\.length > 2 \? 'pz-meet crowd' : 'pz-meet'/);
  assert.match(board, /'pz-meet-dot'/);
  assert.match(board, /make\('rect', \{ x: x - r, y: y - r, width: 2 \* r, height: 2 \* r, 'stroke-width': 4 \* k \}, 'pz-newest-meet'\)/);
  assert.match(css, /\.pz-refused \{[^}]*stroke-dasharray/);
  // 누르는 자리: 반지름 30(이웃한 점 사이 62쯤). 1180×820 화면의 판(400픽셀쯤)에서 지름 60픽셀쯤이다
  assert.match(board, /const REACH = 30;/);
  // 판 아래는 두 줄 자리를 늘 잡아 둔다(도구를 켜도 판의 크기가 바뀌지 않는다)
  assert.match(css, /#pizza-count \.block-numbers \{[^}]*min-height: 48px;/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'pizza', level: 1, seed: 1, custom: false, mode: 'most', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'cut:4', correct: true, guess: null }], wrongCount: 0, moveCount: 2, seconds: 30, solution: { possible: true, most: 4, pieces: null, points: null, target: null }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('pizza');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /직선으로 피자 자르기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'pizza'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'pizza'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([], 'pizza'), false);
  assert.equal(whyUnlocked([finished()], 'pizza'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'pizza'), false);
});
