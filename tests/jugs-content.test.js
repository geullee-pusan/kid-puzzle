// 통 세 개로 물 재기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 가장 적은 붓기 수는 사실로만 말한다, 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(새 양은 있던 양과 통의 크기를 더하고 뺀 양)은 "왜 그럴까?"에서만, 이름(최대공약수, 배수)은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/jugs-ladder.js';
import { MAX_JUGS, MAX_SIZE, closedStart, gcd } from '../src/core/jugs.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteSolve, stepsOf } from './helpers/brute-jugs.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/jugs.json'));
const html = read('index.html');
const code = read('src/formats/jugs.js');
const board = read('src/ui/jugs-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 4, f: 3, n: 12, no: 3, total: 22, face: '가', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'names', 'line', 'jugs'];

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
const pad = part('id="jugs-pad"', 'id="nosquare-pad"');
const foot = part('id="jugs-count"', 'id="nosquare-count"');
const own = [part('id="jugs-title"', 'id="nosquare-title"'), part('id="jugs-tool"', 'id="nosquare-tool"'), part('id="jugs-board"', 'id="nosquare-board"'), foot, pad, part('id="make-jugs"', 'id="make-nosquare"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const tapBoard = (sizes, goal) => ({ sizes, start: sizes.map(() => 0), tap: true, goal, two: false, limit: null });
const closedBoard = (sizes, goal) => ({ sizes, start: closedStart(sizes), tap: false, goal, two: false, limit: null });

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '통 세 개로 물 재기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['수도와 통 둘', '닫힌 세 통', '될까요, 안 될까요?', '정한 횟수 안에', '큰 통', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  // 3단계의 그림은 첫 안 되는 판이다
  assert.equal(bruteSolve(generateBoard(3, T.levels[2].picture.seed).board).possible, false);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'closed', 'limit', 'maybe', 'two']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'closed', 'limit', 'made', 'maybe', 'two']);
  assert.deepEqual(T.labels.names, ['가', '나', '다']);
  assert.equal(T.labels.names.length, MAX_JUGS);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 가장 적은 붓기 수는 사실로만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  for (const key of ['possible-press', 'possible-press-untried']) assert.match(fill(T.play[key], { n: 5 }), /^이 판은 5리터를 만들 수 있어요\./);
  assert.equal(fill(T.right.fewest, { k: 6 }), '가장 적게는 6번이에요.');
  // 끝나면 가장 적은 붓기 수를 늘 사실로 말한다. 더 많이 부었다고 판정하지 않는다
  assert.match(code, /parts\.push\(fill\(T\.right\.fewest, \{ k: solution\.min \}\)\);/);
  assert.doesNotMatch(said, /더 적게|더 줄일/);
  // 되는 판은 만들 양이 생겨야 끝난다. "불가능해요"로는 안 되는 판만 끝난다
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.match(code, /if \(correct\) \{\s*frame\.finish\('solved'\);\s*return;\s*\}/);
  assert.match(code, /if \(reached\(round\.board, after\.water\)\) \{/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 부은 횟수, 정한 횟수, (도구를 켜면) 나온 양만 적는다. 무른 수나 해 본 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|loopCount|wrongCount|moveCount|impossibleCount|toolCount|refuseCount|usedCount|solution\.min/, line.trim());
  assert.equal([...foot.matchAll(/<strong/g)].length, 3);
  assert.match(visibleText(foot), /부은 횟수\s+0\s+번/);
  assert.match(visibleText(foot), /정한 횟수\s+번/);
  assert.match(visibleText(foot), /나온 양/);
});

test('붓지 않는 곳은 사실 한 줄로 말한다. 무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(fill(T.status['full-to'], { face: '나' }), '‘나’ 통은 가득 차 있어요');
  assert.equal(fill(T.status['empty-from'], { face: '다' }), '‘다’ 통은 비어 있어요');
  assert.equal(fill(T.status.poured, { face: '가', n: 3 }), '‘가’ 통에 3리터가 들어갔어요');
  assert.equal(fill(T.status.filled, { face: '나' }), '‘나’ 통을 가득 채웠어요');
  assert.equal(fill(T.status.emptied, { face: '나' }), '‘나’ 통을 비웠어요');
  assert.match(code, /else flash = fill\(T\.status\['full-to'\], \{ face: names\.jugs\[to\] \}\);/);
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /if \(again && !round\.loopSaid\) \{\s*round\.loopSaid = true;\s*frame\.say\(T\.play\.loop\);/);
  // 정한 횟수를 다 부으면 더 고를 수 없다
  assert.match(code, /else if \(usedUp\(round, state\)\) flash = fill\(T\.status\.used, \{ k: limitOf\(round\) \}\);/);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다
  for (const text of Object.values(T.status)) assert.ok([...fill(text, { face: '가', n: 12, k: 12 })].length <= 22, text);
});

test('규칙 설명은 세 문장 안이다. 붓는 통이 비거나 받는 통이 찰 때까지 붓는다고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const rule of Object.values(T.rules)) for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${rule} ${fill(ask, VALUES)}`) <= 3);
  for (const rule of Object.values(T.rules)) assert.match(rule, /^물은 붓는 통이 비거나 받는 통이 가득 찰 때까지 부어요\./);
  assert.equal(`${T.rules.tap} ${fill(T.asks.maybe, { n: 5 })}`, '물은 붓는 통이 비거나 받는 통이 가득 찰 때까지 부어요. 수도로 통을 가득 채우거나 버리는 곳에 통을 비울 수도 있어요. 어느 통에든 5리터를 만들 수 있을까요?');
  assert.match(T.rules.closed, /수도가 없어서 물을 더 받거나 버릴 수 없어요\./);
  // 안 되는 판이 섞이는 단계와 직접 만든 판에만 "불가능해요" 단추가 있다
  assert.match(code, /const hasImpossible = \(round\) => \['maybe', 'made'\]\.includes\(round\.mode\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 101);
  const mine = guides[87];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^판과 통의 크기, 만들 양을 정하면 선생님이 따져 봐요\./);
  assert.match(mine, /만들 수 없는 양을 찾을 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|뛰어 세|공약수|배수|나누어떨어|짝수|홀수/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 화면에는 영어 글자 대신 "리터"라고 쓴다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
    // 수 뒤에는 "리터", "번", "가지", "개"를 붙여서 받침에 따라 말이 바뀌지 않는다
    assert.doesNotMatch(text, /\{(n|k|f|no)\}(이에요|예요|이|가|은|는|을|를)[ .,]/, path);
  }
  assert.equal(fill(T.labels.jug, { face: '나', n: 4, k: 7 }), '‘나’ 통, 7리터 통에 물 4리터');
  assert.equal(fill(T.right['done-back'], { n: 4, k: 5, f: 2 }), '4리터를 만들었어요. 5번 부었고, 2번 무르거나 되돌렸어요.');
  assert.equal(fill(T.right['reason-reach'], { face: '0, 2, 4, 6' }), '나올 수 있는 양은 0, 2, 4, 6리터뿐이에요.');
  assert.equal(fill(T.right['reason-search'], { k: 12, n: 3 }), '선생님이 부을 수 있는 모습 12가지를 모두 해 봤는데, 3리터는 나오지 않았어요.');
  assert.match(code, /return \[fill\(T\.right\['reason-sizes'\], \{ face: board\.sizes\.join\(', '\) \}\), fill\(T\.right\['reason-reach'\], \{ face: solution\.reach\.join\(', '\) \}\)\];/);
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요|별/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.possible, T.solution.impossible, T.solution['impossible-search'], ...Object.entries(T.make).filter(([key]) => !['count', 'size', 'goal'].includes(key) && !key.startsWith('picture')).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const [key, text] of Object.entries(T.make).filter(([name]) => name.startsWith('picture'))) assert.match(text, /요$/, key);
  for (const key of ['reach-note', 'all-note']) assert.match(T.solution[key], /요$/);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, { ...VALUES, face: '0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12' }))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭은 "왜 그럴까?"에서만, 이름(최대공약수, 배수)은 그 끝 장에서만 꺼낸다. 도구는 무엇이 안 나오는지 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /공약수|배수|나누어떨어/, path);
    assert.doesNotMatch(text, /짝수|홀수|나머지/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /더하거나 빼|뛰어 센|뛰어 세/, path);
  }
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다
  assert.doesNotMatch(own, /공약수|배수|나누어떨어|짝수|홀수|나머지|바뀌지 않|두 색|세 색|같은 색|다른 색|색마다|한 색|이진|제곱/);
  assert.match(T.why.at(-1).say, /^통의 크기를 모두 나누어떨어지게 하는 가장 큰 수를 최대공약수라고 불러요\./);
  // 같은 생각을 먼저 만난 형식을 끝 장에서 이어 준다
  for (const name of ['pins', 'nopay', 'diagonal']) assert.ok(T.why.at(-1).say.includes(JSON.parse(read(`src/content/${name}.json`)).title), name);
  // 도구의 이름: 하는 일만 말한다. 다른 형식의 도구 이름이나 단계 이름과 겹치지 않는다
  assert.deepEqual([T.tool.off, T.tool.on], ['나온 양 점 찍기', '나온 양 점 감추기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'jugs.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    assert.ok(!JSON.stringify(other).includes('나온 양 점'), name);
  }
  // 도구는 나온 양에 점을 찍고 그 양을 적을 뿐이다. 처음 켜면 힌트 하나로 센다
  assert.match(code, /if \(round\.toolOn && !round\.done\) return \{ top: Math\.max\(biggest\(board\.sizes\), board\.goal\), dots: round\.seen, goal: board\.goal \};/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  // 나온 양은 무른 뒤에도 남는다(한 번 나온 것은 사실이다)
  assert.match(code, /round\.seen = \[\.\.\.new Set\(\[\.\.\.round\.seen, \.\.\.after\.water\]\)\]\.sort\(\(a, b\) => a - b\);/);
  assert.doesNotMatch(code.slice(code.indexOf('function undo()'), code.indexOf('function reset()')), /round\.seen/);
});

test('"왜 그럴까?": 2씩 뛰어 센 양만 나온다 → 새 양은 더하고 뺀 양 → 1씩 뛰어 세는 통 → 수도 없는 판은 다르다 → 이름. 그림을 다른 방법으로 다시 따진다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 4리터와 6리터 통(수도 있는 판)으로 나오는 양은 0, 2, 4, 6이고 5리터는 안 된다
  const four = bruteSolve(tapBoard([4, 6], 5));
  assert.equal(four.possible, false);
  assert.deepEqual(first.figures[0].line, { top: 6, dots: four.reach, goal: 5 });
  assert.match(first.say, /0, 2, 4, 6뿐이었어요\./);
  // 둘째 장: 6리터를 4리터 통에 부으면 2리터가 남는다(그림의 화살표대로 부은 것이 다음 그림)
  const [before, after] = second.figures;
  const [[from, to]] = before.jugs.arrows;
  assert.deepEqual([from, to], [1, 0]);
  assert.ok(stepsOf(before.jugs.sizes, true, before.jugs.water).some((next) => next.join() === after.jugs.water.join()));
  assert.deepEqual(after.jugs.water, [4, 2]);
  assert.match(second.say, /6 − 4 = 2리터가 남아요\./);
  // 셋째 장: 4, 6리터는 2씩, 3, 7리터는 0부터 7까지 모두
  assert.deepEqual(third.figures[0].line.dots, bruteSolve(tapBoard([4, 6], 1)).reach);
  assert.deepEqual(third.figures[1].line.dots, bruteSolve(tapBoard([3, 7], 1)).reach);
  assert.deepEqual(third.figures[1].line.dots, [0, 1, 2, 3, 4, 5, 6, 7]);
  // 넷째 장: 닫힌 판 4, 5, 6리터(6리터가 가득)는 모습 12가지에서 3리터가 안 나온다. 크기는 1씩 뛰어 센다
  const [start, line] = fourth.figures;
  assert.deepEqual(start.jugs.water, closedStart(start.jugs.sizes));
  assert.equal(start.jugs.tap, false);
  const closed = bruteSolve(closedBoard(start.jugs.sizes, 3));
  assert.equal(closed.possible, false);
  assert.equal(closed.states, 12);
  assert.deepEqual(line.line, { top: 6, dots: closed.reach, goal: 3 });
  assert.equal(start.jugs.sizes.reduce(gcd), 1);
  assert.match(fourth.say, /^그런데 /);
  assert.match(fourth.say, /모습 12가지를 모두 해 봤어요\./);
  // 끝 장: 4와 6의 최대공약수 2, 3·6·9의 최대공약수 3. 수도 있는 판에서 나오는 양이 그 수씩 뛰어 센 양이다
  assert.deepEqual(fifth.figures[0].line.dots, bruteSolve(tapBoard([4, 6], 1)).reach);
  assert.deepEqual(fifth.figures[1].line.dots, bruteSolve(tapBoard([3, 6, 9], 1)).reach);
  assert.equal(gcd(4, 6), 2);
  assert.equal([3, 6, 9].reduce(gcd), 3);
  assert.match(code, /if \(item\.line\) return lineCard\(item\.line, item\.note\);/);
});

test('풀이와 직접 만들기: 되는 판은 가장 적게 붓는 차례, 안 되는 판은 나올 수 있는 양(작은 닫힌 판은 모든 모습)을 보인다', () => {
  assert.equal(fill(T.solution.possible, { k: 3 }), '가장 적게 3번 부으면 돼요. 한 가지 방법을 보여 줄게요.');
  assert.equal(fill(T.make.possible, { n: 4, k: 2 }), '이 판은 4리터를 만들 수 있어요. 가장 적게 2번 부으면 돼요.');
  assert.equal(fill(T.make['impossible-search'], { n: 3, k: 12 }), '이 판은 3리터를 만들 수 없어요. 선생님이 모습 12가지를 모두 해 봤어요.');
  assert.match(code, /if \(solution\.reason === 'search' && solution\.states <= SPREAD_MAX\) \{/);
  assert.match(code, /const SPREAD_MAX = 12;/);
  assert.match(code, /if \(checkBoard\(board\) !== null \|\| reached\(board, board\.start\)\) return null;/);
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-jugs"', 'id="make-nosquare"');
  for (const id of ['jugs-make-kind', 'jugs-make-fewer', 'jugs-make-n', 'jugs-make-more', 'jugs-make-row-0', 'jugs-make-row-1', 'jugs-make-row-2', 'jugs-make-size-0', 'jugs-make-size-less-2', 'jugs-make-size-more-2', 'jugs-make-board', 'jugs-make-goal-less', 'jugs-make-goal', 'jugs-make-goal-more', 'jugs-make-two', 'jugs-make-solve', 'jugs-make-result', 'jugs-make-play', 'jugs-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.deepEqual([...make.matchAll(/data-kind="(\w+)"/g)].map((match) => match[1]), ['tap', 'closed']);
  assert.match(make, /id="jugs-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="jugs-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  // 두 통에 나누기는 닫힌 판에서 가장 큰 통이 2씩 뛰어 세는 수일 때만
  assert.match(code, /const twoAllowed = \(sizes, tap\) => !tap && biggest\(sizes\) % 2 === 0;/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['jugs-title', 'home-jugs-sample', 'home-jugs-ask', 'home-jugs-play', 'home-jugs-pick', 'home-jugs-make', 'home-jugs-blank', 'jugs-board', 'jugs-count', 'jugs-status', 'jugs-moves', 'jugs-limit-line', 'jugs-limit', 'jugs-seen-line', 'jugs-seen', 'jugs-pad', 'jugs-maybe', 'jugs-impossible', 'jugs-tool', 'make-jugs']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="jugs-title"', '</section>'), /<h2 id="jugs-title">통 세 개로 물 재기<\/h2>/);
  assert.ok(visibleText(part('id="jugs-title"', '</section>')).includes(T.home.ask.two));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-jugs-make" class="menu-item"/);
  assert.match(pad, /id="jugs-impossible"[^>]*>불가능해요</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="jugs-tool"', 'id="why"'), /id="jugs-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 같은 수 카드 사이에 끼워 넣기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="cardgap-title"') < html.indexOf('id="jugs-title"'));
  assert.ok(html.indexOf('id="jugs-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 같은 수 카드 사이에 끼워 넣기 다음)
  assert.match(read('src/main.js'), /cardgap: createCardgap\(frame\), jugs: createJugs\(frame\), /);
  assert.match(read('src/check-main.js'), /\['jugs', '통 세 개로 물 재기'\]/);
  assert.match(read('src/core/smaller.js'), /cardgap: smallerCardgap, jugs: smallerJugs, /);
  assert.match(code, /smaller: \(round, turn\) => smallerJugs\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  // 타이머와 움직이는 그림이 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 jg-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(jg-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('jg-'));
  const before = read('src/app.css').replace(/\/\* ---- 통 세 개로 물 재기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.jg-|#jugs-|#make-jugs/);
});

test('화면: 누르는 띠가 가장 큰 판(수도 있는 통 셋, 12리터와 수직선)에서도 1180×820 화면에서 44픽셀을 넘는다. 표시는 색만이 아니다', async () => {
  const { SIZES, sizeOf } = await import('../src/ui/jugs-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  let largest = 0;
  for (let level = 1; level <= 5; level++) for (let seed = 1; seed <= 30; seed++) largest = Math.max(largest, ...generateBoard(level, seed).board.sizes);
  assert.equal(largest, MAX_SIZE);
  for (const [jugs, tap] of [[3, true], [2, true], [3, false]]) {
    const [width, height] = sizeOf(jugs, tap, MAX_SIZE, true);
    const px = Math.min(middle / width, 380 / height);
    assert.ok(SIZES.COL * px >= 44, `${jugs}개 ${tap ? '수도' : '닫힌'} 띠 ${SIZES.COL * px}`);
  }
  // 띠 전체가 누르는 자리다
  assert.match(board, /make\('rect', \{ x: column \* COL \+ 2, y: 0, width: COL - 4, height: floor \+ NAME_BAND \}, 'jg-col'\)/);
  assert.match(css, /\.jg-col \{[^}]*fill: transparent/);
  assert.match(css, /\.jg-target \{[^}]*stroke-dasharray/);
  assert.match(css, /\.jg-ring \{[^}]*stroke-dasharray/);
  assert.match(css, /\.jg-goal \{[^}]*stroke-dasharray/);
  // 통에 든 양은 수로 적는다. 옮겨 간 양도 적는다. 1리터마다의 짧은 줄은 흐리다
  assert.match(board, /number\.textContent = String\(amount\);/);
  assert.match(board, /moved\.textContent = String\(last\.n\);/);
  assert.match(css, /\.jg-tick \{[^}]*stroke: #adb5bd/);
  // 그림과 글자는 누르는 것을 막지 않는다
  const through = css.match(/\n\.jg-water,[^{]*\{\s*pointer-events: none;/)[0];
  for (const name of ['jg-water', 'jg-tick', 'jg-count', 'jg-from', 'jg-target', 'jg-ring', 'jg-arrow', 'jg-line']) assert.ok(through.includes(`.${name}`), name);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'jugs', level: 1, seed: 1, custom: false, mode: 'two', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done', correct: true, guess: null }], wrongCount: 0, moveCount: 2, seconds: 30, solution: { possible: true, min: 2, reason: null, states: 15, divisor: 1, reach: [0, 1, 2, 3, 4, 5, 6, 7] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('jugs');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /통 세 개로 물 재기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'jugs'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'jugs'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'jugs').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'jugs'), false);
  const met = finished({ id: 3, level: 3, seed: 2, mode: 'maybe', answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, min: null, reason: 'divisor', states: 8, divisor: 2, reach: [0, 2, 4, 6] } });
  assert.equal(whyUnlocked([met], 'jugs'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'jugs'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, min: solution\.min, reason: solution\.reason, states: solution\.states, divisor: solution\.divisor, reach: solution\.reach \},/);
});
