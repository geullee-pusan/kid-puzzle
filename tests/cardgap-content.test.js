// 같은 수 카드 사이에 끼워 넣기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(같은 무늬를 차지하는 쌍이 해 자리를 둘씩 나눠 가져야 한다)은 "왜 그럴까?"에서만, 이름(랭퍼드 수열)과 4로 나눈 나머지는 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/cardgap-ladder.js';
import { MAX_N, emptyByPattern, patternOk } from '../src/core/cardgap.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteRows, needBetween, rowOk, sameStripe } from './helpers/brute-cardgap.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/cardgap.json'));
const html = read('index.html');
const code = read('src/formats/cardgap.js');
const board = read('src/ui/cardgap-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 7, f: 3, n: 5, no: 3, total: 10, face: '1, 3, 5', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'n', 'seats', 'given', 'patterns', 'stuck'];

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
const pad = part('id="cardgap-pad"', 'id="jugs-pad"');
const foot = part('id="cardgap-count"', 'id="jugs-count"');
const own = [part('id="cardgap-title"', 'id="jugs-title"'), part('id="cardgap-tool"', 'id="jugs-tool"'), part('id="cardgap-board"', 'id="jugs-board"'), foot, pad, part('id="make-cardgap"', 'id="make-jugs"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '같은 수 카드 사이에 끼워 넣기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['작은 판', '네 쌍', '될까요 안 될까요?', '미리 놓인 카드', '큰 판', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'four', 'given', 'maybe', 'small']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'four', 'given', 'made', 'maybe', 'small']);
  assert.deepEqual(T.patterns, ['해 자리', '달 자리']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"에는 되는 판이라는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  // 카드를 다 놓고 모든 쌍이 맞으면 끝나고, "불가능해요"는 안 되는 판에서만 끝낸다
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.match(code, /if \(wrong\.length === 0\) \{\s*round\.answers\.push\(\{ t: frame\.stamp\(\), answer: `row:\$\{key\}`, correct: true, guess: null \}\);/);
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.equal(T.play['possible-press'], '이 판은 놓을 수 있어요. 다른 자리에 놓아 볼 수 있어요.');
  // 다 놓았는데 맞지 않으면 사이가 맞지 않는 쌍 하나의 사실만 말한다
  assert.equal(fill(T.play.gap, { n: 3, k: 2 }), '두 3 사이에 카드가 2장 있어요.');
  assert.equal(fill(T.play.touch, { n: 2 }), '두 2 사이에 카드가 없어요.');
  assert.match(code, /frame\.say\(first\.between === 0 \? fill\(T\.play\.touch, \{ n: first\.k \}\) : fill\(T\.play\.gap, \{ n: first\.k, k: first\.between \}\)\);/);
  // 판 아래에는 남은 카드와 빈 해 자리, 빈 달 자리의 수만 적는다. 맞게 놓는 방법의 수는 판이 끝나기 전에 말하지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|placeCount|solution\.count/, line.trim());
  for (const text of [...Object.values(T.play), ...Object.values(T.status)]) assert.doesNotMatch(text, /가지예요|하나뿐/);
  assert.doesNotMatch(code + board, /Math\.random/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 같은 수 두 장 사이에 그 수만큼(또는 하나 적게) 카드가 있다고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const rule of Object.values(T.rules)) for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${rule} ${ask}`) <= 3);
  assert.equal(`${T.rules.gap} ${T.asks.maybe}`, '카드를 고르고 자리를 눌러 한 줄로 놓아요. 같은 수 두 장 사이에는 그 수만큼 카드가 있어야 해요. 카드를 모두 이렇게 놓을 수 있을까요?');
  assert.match(T.rules.near, /그 수보다 하나 적게/);
  assert.match(code, /ruleLine: \(round\) => `\$\{T\.rules\[round\.board\.rule\]\} \$\{T\.asks\[hasImpossible\(round\) \? 'maybe' : 'free'\]\}`,/);
  // 2단계(모두 되는 판)에는 "불가능해요" 단추와 도구가 없다
  assert.match(code, /const hasImpossible = \(round\) => round\.mode === 'made' \|\| rungOf\(round\.level\)\.mixesNo === true;/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 102);
  const mine = guides[86];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^쌍의 수와 규칙을 정하면/);
  assert.match(mine, /놓을 수 없는 쌍의 수에는 어떤 것이 있을까요\?$/);
  // 직접 만들기의 규칙 설명(두 1 사이)이 규칙과 맞다
  assert.equal(needBetween('gap', 1), 1);
  assert.equal(needBetween('near', 1), 0);
  assert.equal(needBetween('near', 2), 1);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 까닭과 수는 힌트에 없다', () => {
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|해 자리|달 자리|무늬|짝지어|나머지|랭퍼드/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 수 뒤에 붙는 말이 수에 따라 바뀌지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
    // "3을", "4를"처럼 수에 따라 바뀌는 말을 수 바로 뒤에 붙이지 않는다
    assert.doesNotMatch(text, /\{(k|n|face)\}(이|가|은|는|을|를|과|와|으로|로)[ .,]/, path);
  }
  assert.equal(fill(T.labels.board, { n: 16 }), '자리 16개의 줄');
  assert.equal(fill(T.status.pattern, { n: 3, k: 4 }), '빈자리는 해 3개, 달 4개예요');
  assert.equal(fill(T.right['reason-same'], { face: '1, 3, 5' }), '같은 무늬 두 자리에 놓이는 것은 1, 3, 5의 쌍이에요.');
  assert.equal(fill(T.right['reason-stuck'], { n: 4, k: 5 }), '카드 4의 짝이 갈 자리가 없어요. 5칸 떨어진 자리가 판 밖이거나 다른 카드로 막혀 있어요.');
  assert.equal(fill(T.right['reason-edge'], { n: 4, k: 5 }), '카드 4의 짝이 갈 자리가 없어요. 5칸 떨어진 자리가 양쪽 모두 판 밖이에요.');
  assert.match(code, /const key = blockedOf\(board, solution\.stuck\)\.length === 0 \? 'reason-edge' : 'reason-stuck';/);
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요|별/);
  const spoken = [T.side.open, ...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.possible, T.solution.impossible, T['hand-note'], T.labels.hand, ...Object.entries(T.make).filter(([key]) => !['size', 'rule-gap', 'rule-near', 'picture', 'picture-pattern'].includes(key)).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]?$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of Object.values(T.status)) assert.ok([...fill(text, { n: 20, k: 10 })].length <= 22, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, { ...VALUES, face: '1, 3, 5, 7, 9' }))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭은 "왜 그럴까?"에서만, 이름(랭퍼드 수열)과 4로 나눈 나머지는 그 끝 장에서만 말한다. 도구는 무엇을 하라고 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /랭퍼드|수열|나머지|4로 나눈/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /둘씩 나눠|다 채울 수 없|짝수|홀수/, path);
  }
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다
  assert.doesNotMatch(own, /짝수|홀수|두 색|세 색|같은 색|다른 색|색마다|한 색|나머지|바뀌지 않|랭퍼드|수열/);
  assert.match(T.why.at(-1).say, /^이렇게 놓은 줄을 수학에서는 랭퍼드 수열이라고 불러요\./);
  // 도구의 이름: 하는 일만 말한다. 다른 형식의 도구 이름과 겹치지 않는다
  assert.deepEqual([T.tool.off, T.tool.on], ['자리마다 해와 달', '해와 달 지우기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'cardgap.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    assert.ok(!JSON.stringify(other).includes('자리마다 해와 달'), name);
  }
  assert.ok(!JSON.stringify(T).includes('무늬 입히기'));
  assert.ok(!JSON.stringify(T).includes('세 가지 무늬'));
  // 도구는 해와 달과 빈자리의 수만 보인다. 처음 켜면 힌트 하나로 센다
  assert.match(code, /const patterns = \(reason && solution\.reason === 'pattern'\) \|\| \(round\.toolOn && playing\);/);
  assert.match(code, /\$\('cardgap-pattern'\)\.hidden = !\(round\.toolOn && playing\);/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
});

test('"왜 그럴까?": 다섯 쌍에서 막혔다 → 해와 달 → 다섯 쌍의 해 자리 셈 → 셈으로는 될 것 같은데 안 되는 판 → 이름. 그림을 다른 방법으로 다시 따진다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 다섯 쌍은 안 된다. 2부터 5까지는 맞고 두 1 사이에는 카드가 2장
  const [stuck] = first.figures;
  assert.equal(bruteRows({ n: 5, rule: 'gap', given: new Array(10).fill(0) }).length, 0);
  for (let k = 2; k <= 5; k++) {
    const at = stuck.seats.flatMap((value, seat) => (value === k ? [seat] : []));
    assert.equal(at[1] - at[0] - 1, k, `${k}`);
  }
  const ones = stuck.seats.flatMap((value, seat) => (value === 1 ? [seat] : []));
  assert.equal(ones[1] - ones[0] - 1, 2);
  assert.match(stuck.note, /두 1 사이에 카드가 2장 있어요/);
  // 둘째 장: 두 1은 해 둘, 두 2는 해 하나 달 하나, 두 3은 달 둘(첫 자리가 해)
  const kinds = second.figures.map((item) => {
    const k = Math.max(...item.seats);
    const at = item.seats.flatMap((value, seat) => (value === k ? [seat] : []));
    assert.equal(at[1] - at[0] - 1, k);
    assert.equal(item.patterns, true);
    return [k, sameStripe(item.seats, k), at.map((seat) => (seat % 2 === 0 ? '해' : '달')).join('')];
  });
  assert.deepEqual(kinds, [[1, true, '해해'], [2, false, '달해'], [3, true, '달달']]);
  // 맞게 놓은 줄 어디서나 그렇다(세 쌍, 네 쌍, 일곱 쌍의 모든 줄)
  for (const n of [3, 4, 7]) for (const row of bruteRows({ n, rule: 'gap', given: new Array(2 * n).fill(0) })) for (let k = 1; k <= n; k++) assert.equal(sameStripe(row, k), k % 2 === 1);
  // 셋째 장: 다섯 쌍의 해 자리 5개, 2와 4를 맞게 놓으면 해 자리 3개가 남는다
  const [count] = third.figures;
  for (const k of [2, 4]) {
    const at = count.seats.flatMap((value, seat) => (value === k ? [seat] : []));
    assert.equal(at[1] - at[0] - 1, k);
  }
  assert.deepEqual(emptyByPattern(count.seats), { sun: 3, moon: 3 });
  assert.match(third.say, /해 자리가 5개예요\. 2와 4가 해 자리를 하나씩 쓰면 3개가 남아요\./);
  // 넷째 장: 네 쌍은 해와 달로는 될 것 같은데, 가운데(넷째 자리)에 4를 미리 놓으면 안 된다
  const [middle] = fourth.figures;
  assert.equal(patternOk(4, 'gap'), true);
  assert.equal(bruteRows({ n: 4, rule: 'gap', given: middle.seats }).length, 0);
  assert.deepEqual(middle.given, [3]);
  assert.equal(middle.stuck, 3);
  assert.equal(middle.seats[3], 4);
  assert.match(fourth.say, /^그런데 /);
  // 끝 장: 맞게 놓은 줄 둘. 4로 나눈 나머지가 0이나 3(하나 적게면 0이나 1)일 때만 된다(1~10쌍을 다른 방법으로)
  for (const item of fifth.figures) assert.ok(rowOk('gap', item.seats), item.note);
  for (let n = 1; n <= MAX_N; n++) {
    assert.equal(bruteRows({ n, rule: 'gap', given: new Array(2 * n).fill(0) }, 1).length > 0, [0, 3].includes(n % 4));
    assert.equal(bruteRows({ n, rule: 'near', given: new Array(2 * n).fill(0) }, 1).length > 0, [0, 1].includes(n % 4));
  }
  assert.match(fifth.say, /4로 나눈 나머지가 0이나 3일 때만 돼요\./);
});

test('풀이와 직접 만들기: 되는 판은 맞게 놓는 방법의 수와 한 가지, 안 되는 판은 까닭. 선생님은 모든 경우를 해 봤다고 말한다', () => {
  assert.match(T.make['impossible-search'], /모든 경우를 해 봤는데/);
  assert.match(T.right['reason-search'], /모든 경우를 해 봤는데/);
  // 거꾸로 놓은 줄도 센다고 밝힌다(빈 판)
  assert.match(code, /if \(givenCount\(board\) === 0\) lines\.push\(T\.right\.mirror\);/);
  // 따져 준 뒤에 판을 바꾸면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-cardgap"', 'id="make-jugs"');
  for (const id of ['cardgap-make-fewer', 'cardgap-make-n', 'cardgap-make-more', 'cardgap-make-rules', 'cardgap-make-rule-note', 'cardgap-make-board', 'cardgap-make-solve', 'cardgap-make-result', 'cardgap-make-play', 'cardgap-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.match(make, /id="cardgap-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="cardgap-make-play"[^>]*>내가 해 볼래요</);
  assert.match(make, /data-rule="gap"/);
  assert.match(make, /data-rule="near"/);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['cardgap-title', 'home-cardgap-sample', 'home-cardgap-ask', 'home-cardgap-play', 'home-cardgap-pick', 'home-cardgap-make', 'home-cardgap-blank', 'cardgap-board', 'cardgap-count', 'cardgap-status', 'cardgap-pattern', 'cardgap-pad', 'cardgap-hand', 'cardgap-hand-note', 'cardgap-maybe', 'cardgap-impossible', 'cardgap-tool', 'make-cardgap']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="cardgap-title"', '</section>'), /<h2 id="cardgap-title">같은 수 카드 사이에 끼워 넣기<\/h2>/);
  assert.ok(visibleText(part('id="cardgap-title"', '</section>')).includes(T.home.ask.small));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-cardgap-make" class="menu-item"/);
  assert.match(pad, /id="cardgap-impossible"[^>]*>불가능해요</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="cardgap-tool"', 'id="why"'), /id="cardgap-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 백을 넘으면 끝 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="hundred-title"') < html.indexOf('id="cardgap-title"'));
  assert.ok(html.indexOf('id="cardgap-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 백을 넘으면 끝 다음)
  assert.match(read('src/main.js'), /hundred: createHundred\(frame\), cardgap: createCardgap\(frame\), /);
  assert.match(read('src/check-main.js'), /\['cardgap', '같은 수 카드 사이에 끼워 넣기'\]/);
  assert.match(read('src/core/smaller.js'), /hundred: smallerHundred, cardgap: smallerCardgap, /);
  assert.match(code, /smaller: \(round, turn\) => smallerCardgap\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 cgap-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(cgap-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('cgap-'));
  const before = read('src/app.css').replace(/\/\* ---- 같은 수 카드 사이에 끼워 넣기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.cgap-|#cardgap-|#make-cardgap/);
});

test('화면: 누르는 자리가 가장 큰 판(열 쌍, 자리 20개)과 여덟 쌍(자리 16개)에서도 1180×820 화면에서 44픽셀을 넘는다. 남은 카드 단추도 넉넉하다. 표시는 색만이 아니다', async () => {
  const { SIZES, extentOf } = await import('../src/ui/cardgap-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이는 넉넉하게 300px로 잡는다. 누르는 자리는 자리 하나와 그 위의 번호 줄이다
  const hit = (size) => {
    const { width, height } = extentOf(size);
    const scale = Math.min(middle / width, 300 / height);
    return { w: (SIZES.SEAT_W + SIZES.GAP_X) * scale, h: (SIZES.SEAT_H + SIZES.LABEL_H) * scale };
  };
  let largest = 0;
  for (let level = 1; level <= 5; level++) for (let seed = 1; seed <= 20; seed++) largest = Math.max(largest, generateBoard(level, seed).board.n);
  assert.equal(largest, MAX_N);
  for (const size of [2 * MAX_N, 18, 16, 14, 12, 10, 8]) {
    const { w, h } = hit(size);
    assert.ok(w >= 44 && h >= 44, `자리 ${size}개: ${w} × ${h}`);
  }
  assert.match(board, /'data-seat': seat, tabindex: 0, role: 'button' \}, 'cgap-hit'/);
  // 남은 카드 단추: 오른쪽 칸(350px)에 한 줄에 다섯, 높이 64px
  assert.match(css, /\.cgap-hand \{[^}]*grid-template-columns: repeat\(5, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.cgap-card \{[^}]*min-height: 64px/);
  assert.ok((Number(right) - 2 * 14 - 4 * 6) / 5 >= 44);
  // 색만으로 알리지 않는다: 해와 달은 모양이 다르고 달 자리는 줄무늬, 미리 놓인 카드는 겹 테두리와 못, 짝이 갈 자리는 점선
  for (const name of ['cgap-sun-mark', 'cgap-moon-mark', 'cgap-stripe', 'cgap-inner', 'cgap-pin', 'cgap-spot', 'cgap-hatch']) assert.match(board, new RegExp(`'${name}'`), name);
  assert.match(css, /\.cgap-spot \{[^}]*stroke-dasharray/);
  // 판 위의 그림과 글자는 누르는 것을 막지 않는다
  for (const name of ['cgap-seat', 'cgap-face', 'cgap-num', 'cgap-no', 'cgap-spot', 'cgap-stuck', 'cgap-hatch', 'cgap-stripe']) assert.match(css, new RegExp(`\\.${name} \\{[^}]*pointer-events: none;`), name);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'cardgap', level: 1, seed: 1, custom: false, mode: 'small', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'row:3,1,2,1,3,2', correct: true, guess: null }], wrongCount: 0, placeCount: 6, seconds: 20, solution: { possible: true, count: 2, reason: null, stuck: null }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('cardgap');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /같은 수 카드 사이에 끼워 넣기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'cardgap'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'cardgap'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'cardgap').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'cardgap'), false);
  const met = finished({ id: 3, seed: 2, answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, count: 0, reason: 'pattern', stuck: null } });
  assert.equal(whyUnlocked([met], 'cardgap'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'cardgap'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, count: solution\.count, reason: solution\.reason, stuck: solution\.stuck \},/);
});
