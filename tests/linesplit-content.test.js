// 직선으로 가르기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(새 직선이 늘리는 조각, 한 줄과 동그라미를 지나는 횟수)은 "왜 그럴까?"에서만, 이름(게으른 요리사 수열, 볼록 다각형)과 식은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/linesplit-ladder.js';
import { MAX_DOTS, MIN_DOTS, mostPieces } from '../src/core/linesplit.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteMin, collinear, convexCorners, regionsOf, splitByRegions } from './helpers/brute-linesplit.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/linesplit.json'));
const html = read('index.html');
const code = read('src/formats/linesplit.js');
const board = read('src/ui/linesplit-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 3, f: 3, n: 5, no: 3, total: 10, face: '위', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'dots', 'lines'];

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
const pad = part('id="linesplit-pad"', 'id="samecut-pad"');
const foot = part('id="linesplit-count"', 'id="samecut-count"');
const make = part('id="make-linesplit"', 'id="make-samecut"');
const own = [part('id="linesplit-title"', 'id="samecut-title"'), part('id="linesplit-tool"', 'id="samecut-tool"'), part('id="linesplit-board"', 'id="samecut-board"'), foot, pad, make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const crowded = (figure) => regionsOf(figure.dots, figure.lines).dotsIn.some((list) => list.length > 1);

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '직선으로 가르기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['작은 판', '한 줄과 동그라미', '흩어진 점', '긴 줄과 큰 동그라미', '점이 많은 판', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  // 판 고르기의 그림: 2단계는 한 줄로 선 점, 4단계는 둥글게 놓인 점 일곱
  assert.ok(collinear(generateBoard(2, T.levels[1].picture.seed).board.dots));
  const ring = generateBoard(4, T.levels[3].picture.seed).board.dots;
  assert.ok(ring.length === 7 && convexCorners(ring));
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['line', 'long', 'many', 'scatter', 'small']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['line', 'long', 'made', 'many', 'scatter', 'small']);
  assert.deepEqual(Object.keys(T.asks).sort(), ['line', 'long', 'made', 'many', 'scatter', 'small']);
  assert.deepEqual(T.labels.sides, ['위', '오른쪽', '아래', '왼쪽']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. "이보다 적은 직선으로는 안 돼요"는 가장 적은 수에 닿았을 때만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  // 모든 점을 가르면 가장 적은 수일 때 끝나고, 아니면 한 일을 말하고 더 해 볼지 묻는다. "여기까지 할래요"로도 끝난다
  assert.match(code, /if \(k === solution\.best\) \{\s*round\.answers\.push\(\{ t: frame\.stamp\(\), answer: `done:\$\{k\}`, correct: true, guess: null \}\);/);
  assert.match(code, /if \(isSplit\(round\.board, round\.lines\) && \(!before\.split \|\| round\.lines\.length < before\.lines\)\) \{\s*flash = null;\s*clear\(round\.lines\.length\);/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.equal(fill(T.play.clear, { k: 4 }), '직선 4개로 모든 점을 갈랐어요. 더 적은 직선으로 할 수 있을까요?');
  assert.equal(fill(T.right.best, { k: 3 }), '직선 3개로 모든 점을 갈랐어요. 이보다 적은 직선으로는 안 돼요.');
  const limit = /이보다|더 적은 직선으로는|적게는 안/;
  for (const [path, text] of strings) if (limit.test(text)) assert.ok(['right.best', 'status.done', 'make.answer-sure'].includes(path), path);
  assert.match(code, /if \(round\.done && round\.answers\.at\(-1\)\?\.answer\?\.startsWith\('done'\)\) return T\.status\.done;/);
  // 직접 만들기에서 "어디에 그어도 이보다 적게는 안 돼요"는 가장 적은 수가 아래 끝과 같을 때만, 아니면 표시를 잇는 직선을 모두 해 봤다고만 말한다
  assert.match(code, /const sure = result\.best === lowerBound\(board\)\.best;\s*const line = fill\(T\.make\[sure \? 'answer-sure' : 'answer'\], \{ k: result\.best \}\);/);
  assert.match(T.make.answer, /테두리의 표시를 잇는 직선을 모두 해 봤어요\./);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 직선, 조각, 지금까지 가장 적은 수만 적는다. 가장 적은 수는 판이 끝나기 전에 말하지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|drawCount|wrongCount|solution\.best/, line.trim());
  assert.match(visibleText(foot), /직선\s+0\s+개/);
  assert.match(visibleText(foot), /조각\s+1\s+개/);
  assert.equal(fill(T.counts.best, { k: 3 }), '지금까지 가장 적게 쓴 직선 3개');
  for (const text of Object.values(T.play)) assert.doesNotMatch(text, /이보다|안 돼요/);
  // 점이 둘 이상 든 조각이 있으면 그 사실을 판 아래에 적는다
  assert.equal(T.status.two, '점이 둘 든 조각이 있어요');
  assert.equal(fill(T.status.many, { n: 3 }), '점이 3개 든 조각이 있어요');
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다. 그을 수 없는 직선은 그 사실만 말한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.equal(T.play.dot, '점에 닿는 직선은 그을 수 없어요.');
  assert.equal(T.play.side, '같은 변의 두 표시는 이을 수 없어요.');
  // 그을 수 없는 직선은 틀린 답으로 세지 않는다
  assert.match(code, /round\.refuseCount \+= 1;/);
  assert.equal([...code.matchAll(/round\.wrongCount \+= 1;/g)].length, 1);
});

test('규칙 설명은 세 문장 안이다. 긋는 법, 조각마다 점이 하나를 넘지 않게, 점이 없는 조각은 있어도 된다는 것을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${T.rule} ${ask}`) <= 3);
  assert.equal(`${T.rule} ${T.asks.small}`, '테두리의 표시 둘을 이어 판을 가로지르는 직선을 그어요. 조각마다 점이 하나를 넘지 않게 가르고, 점이 없는 조각은 있어도 돼요. 직선을 가장 적게 써서 모든 점을 갈라 볼까요?');
  assert.match(code, /ruleLine: \(round\) => `\$\{T\.rule\} \$\{T\.asks\[round\.mode\]\}`,/);
  // 오른쪽 칸에 긋는 법, 지우는 법, 그을 수 없는 직선을 적는다
  assert.match(visibleText(pad), /테두리의 표시를 누르고 다른 변의 표시를 누르면 직선이 그어져요\./);
  assert.match(visibleText(pad), /그은 직선을 누르면 지워져요\. 점에 닿는 직선과 같은 변의 두 표시는 이을 수 없어요\./);
  assert.match(visibleText(pad), /점이 없는 조각은 있어도 돼요\./);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 100);
  const mine = guides[94];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^칸을 눌러 점을 놓으면/);
  assert.match(mine, /직선이 아주 많이 있어야 하는 판도 만들 수 있을까요\?$/);
  // 그런 판이 정말 있다: 한 줄로 선 점 일곱은 직선 6개가 있어야 한다
  assert.equal(bruteMin([[0, 7], [1, 6], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]]).best, 6);
  assert.match(visibleText(make), new RegExp(`점은 ${MIN_DOTS}개부터 ${MAX_DOTS}개까지 놓을 수 있어요\\.`));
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|요리사|볼록|많아야|한 번만/, hint);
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
  assert.equal(fill(T.labels.board, { n: 5 }), '점 5개가 놓인 판');
  assert.equal(fill(T.labels.mark, { face: '왼쪽', no: 3 }), '왼쪽 변의 3번째 표시');
  assert.equal(fill(T.play.more, { k: 5, n: 4 }), '직선 5개로 갈랐어요. 지금까지 가장 적게 쓴 것은 4개예요.');
  assert.equal(fill(T.make['answer-sure'], { k: 4 }), '직선 4개로 모든 점을 가를 수 있어요. 어디에 그어도 이보다 적게는 안 돼요. 한 가지를 그려 둘게요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.rule, ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.say, T.tool.note, ...Object.entries(T.make).filter(([key]) => !['count', 'picture'].includes(key)).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(fill(text, VALUES), /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of Object.values(T.status)) assert.ok([...fill(text, VALUES)].length <= 22, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const text of [T.solution.note, T.make.picture]) assert.match(text, /요$/);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭과 이름은 "왜 그럴까?"에서만 말하고, 이름과 식은 그 끝 장에서만 꺼낸다. 도구는 직선을 어디에 그으라고 말하지 않는다', () => {
  const names = /요리사|볼록|다각형|÷|×/;
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, names, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /많아야|한 번만 지나|두 번 지나|그래서/, path);
  }
  assert.doesNotMatch(own, names);
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다
  assert.doesNotMatch(own, /나무 심기|÷|짝수|홀수|두 색|세 색|같은 색|다른 색|색마다|한 색|나머지|바뀌지 않|무늬|제곱|공약수|배수|이진|가장 적게/);
  assert.match(T.why.at(-1).say, /게으른 요리사 수열과 같은 수예요\./);
  assert.match(T.why.at(-1).say, /볼록 다각형이라고 불러요\.$/);
  // 도구의 이름: 하는 일만 말한다. 다른 형식의 도구 이름과 겹치지 않는다
  assert.deepEqual([T.tool.off, T.tool.on], ['한 조각에 든 점 잇기', '이은 선 감추기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'linesplit.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    assert.ok(!JSON.stringify(other).includes('한 조각에 든 점'), name);
  }
  // 도구는 같은 조각의 점을 이은 선만 그린다. 처음 켜면 힌트 하나로 센다
  assert.match(code, /threads: toolOn \? threadsOf\(board, round\.lines\) : \[\],/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /\$\('linesplit-tool'\)\.disabled = round\.done;/);
  assert.equal(visibleText(part('id="linesplit-tool-note"', '</p>')).trim(), T.tool.note);
});

test('"왜 그럴까?": 점 5개에 직선 2개 → 새 직선이 늘리는 조각 → 한 줄 → 동그라미 → 이름. 그림을 다른 방법으로 다시 따진다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 점 5개를 직선 2개로 가르면 조각 4개에 점이 둘 든 조각이 남고, 직선 3개로는 갈라진다. 3개가 가장 적다
  const [two, three] = first.figures;
  assert.equal(regionsOf(two.dots, two.lines).pieces, 4);
  assert.ok(crowded(two));
  assert.ok(splitByRegions(three.dots, three.lines) && three.lines.length === 3);
  assert.equal(bruteMin(two.dots).best, 3);
  assert.match(first.say, /점 5개를 직선 2개로/);
  // 둘째 장: 직선 1, 2, 3개로 조각 2, 4, 7개(모든 직선이 서로 판 안에서 만나고 세 직선이 한 점에서 만나지 않는다)
  assert.deepEqual(second.figures.map((item) => regionsOf(item.dots, item.lines).pieces), [2, 4, 7]);
  assert.deepEqual([1, 2, 3, 4].map(mostPieces), [2, 4, 7, 11]);
  assert.match(second.say, /직선 1, 2, 3, 4개로 조각은 많아야 2, 4, 7, 11개예요\.$/);
  // 셋째 장: 한 줄로 선 점 4개. 직선 2개로 조각 4개를 만들어도 점이 둘 든 조각이 있고, 직선 3개로 갈라진다. 3개가 가장 적다
  const [rowTwo, rowThree] = third.figures;
  assert.ok(collinear(rowTwo.dots) && rowTwo.dots.length === 4);
  assert.equal(regionsOf(rowTwo.dots, rowTwo.lines).pieces, 4);
  assert.ok(crowded(rowTwo));
  assert.ok(splitByRegions(rowThree.dots, rowThree.lines) && rowThree.lines.length === 3);
  assert.equal(bruteMin(rowTwo.dots).best, 3);
  assert.match(third.say, /^어, /);
  // 넷째 장: 둥글게 놓인 점 7개. 직선 3개로 조각 7개를 만들어도 점이 둘 든 조각이 있고, 직선 4개로 갈라진다. 4개가 가장 적다
  const [ringThree, ringFour] = fourth.figures;
  assert.ok(convexCorners(ringThree.dots) && ringThree.dots.length === 7);
  assert.equal(regionsOf(ringThree.dots, ringThree.lines).pieces, 7);
  assert.ok(crowded(ringThree));
  assert.ok(splitByRegions(ringFour.dots, ringFour.lines) && ringFour.lines.length === 4);
  assert.equal(bruteMin(ringThree.dots).best, 4);
  assert.match(fourth.say, /이웃한 두 점 사이는 7곳이에요\./);
  // 끝 장: 점 10개를 직선 4개로 가른 그림(4개가 가장 적다), 식과 이름
  const [ten] = fifth.figures;
  assert.equal(ten.dots.length, 10);
  assert.ok(splitByRegions(ten.dots, ten.lines) && ten.lines.length === 4);
  assert.equal(bruteMin(ten.dots).best, 4);
  assert.match(fifth.say, /^조각은 많아야 직선의 수 × \(직선의 수 \+ 1\) ÷ 2 \+ 1개예요\./);
});

test('풀이와 직접 만들기: 가장 적은 직선으로 가른 한 가지를 그려 보인다. 끝까지 못 따진 판은 그렇게 말한다', () => {
  assert.equal(fill(T.solution.say, { k: 3 }), '이 판은 직선 3개로 모든 점을 가를 수 있어요. 한 가지를 보여 줄게요.');
  assert.match(T.make['too-long'], /^선생님이 끝까지 따지지 못했어요\./);
  assert.match(code, /const result = solveBoard\(board, \{ limit: MAKE_LIMIT \}\);\s*if \(!result\.done\) \{/);
  // 따져 준 뒤에 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  for (const id of ['linesplit-make-count', 'linesplit-make-clear', 'linesplit-make-board', 'linesplit-make-solve', 'linesplit-make-result', 'linesplit-make-play']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.match(make, /id="linesplit-make-solve"[^>]*>선생님, 갈라 보세요</);
  assert.match(make, /id="linesplit-make-play"[^>]*>내가 해 볼래요</);
  assert.match(make, /id="linesplit-make-clear"[^>]*>점 모두 지우기</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /\$\('linesplit-stop'\)\.hidden = !\(playing && round\.best !== null\);/);
  assert.match(code, /bestOf: \(round\) => \(round\.best === null \? null : \{ value: -round\.best,/);
  assert.match(code, /if \(at < 0 && draft\.dots\.length >= MAX_DOTS\) \{/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['linesplit-title', 'home-linesplit-sample', 'home-linesplit-ask', 'home-linesplit-play', 'home-linesplit-pick', 'home-linesplit-make', 'home-linesplit-blank', 'linesplit-board', 'linesplit-count', 'linesplit-status', 'linesplit-lines', 'linesplit-pieces', 'linesplit-best-line', 'linesplit-pad', 'linesplit-tool-note', 'linesplit-stop', 'linesplit-tool', 'make-linesplit']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="linesplit-title"', '</section>'), /<h2 id="linesplit-title">직선으로 가르기<\/h2>/);
  assert.ok(visibleText(part('id="linesplit-title"', '</section>')).includes(T.home.ask.small));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-linesplit-make" class="menu-item"/);
  assert.match(pad, /id="linesplit-stop"[^>]*hidden>여기까지 할래요</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="linesplit-tool"', 'id="samecut-tool"'), /id="linesplit-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 서로 다른 직사각형으로 나누기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="allrects-title"') < html.indexOf('id="linesplit-title"'));
  assert.ok(html.indexOf('id="linesplit-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(서로 다른 직사각형으로 나누기 다음)
  assert.match(read('src/main.js'), /allrects: createAllrects\(frame\), linesplit: createLinesplit\(frame\), /);
  assert.match(read('src/check-main.js'), /\['linesplit', '직선으로 가르기'\]/);
  assert.match(read('src/core/smaller.js'), /allrects: smallerAllrects, linesplit: smallerLinesplit, /);
  assert.match(code, /smaller: \(round, turn\) => smallerLinesplit\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 ls-로 시작하고, 다른 형식의 이름과 겹치지 않는다. 이 형식의 그림 칸 뒤에는 보상 낱말이 없다
  for (const name of new Set([...(board + code).matchAll(/'(ls-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('ls-'));
  const before = read('src/app.css').replace(/\/\* ---- 직선으로 가르기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.ls-|#linesplit-|#make-linesplit/);
  assert.doesNotMatch(read('src/app.css').match(/\/\* ---- 직선으로 가르기[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

test('화면: 테두리의 표시(누르는 자리)가 1180×820 화면에서 44픽셀을 넘는다. 직접 만들기의 칸도 그렇다. 그림은 누르는 것을 막지 않는다. 표시는 색만이 아니다', async () => {
  const { SHAPE } = await import('../src/ui/linesplit-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이: 규칙 글을 왼쪽 칸에 두면 1180×820에서 432px이다(판 아래가 두 줄일 때 잰 값). 한 줄 더 늘어도(408px) 넘도록 그 값으로 따진다
  const unit = Math.min(middle, 408) / (SHAPE.SIDE + 2 * SHAPE.PAD);
  // 이웃한 표시 사이는 2, 누르는 자리의 지름도 2다
  assert.ok(2 * SHAPE.REACH * unit >= 44, `표시 ${2 * SHAPE.REACH * unit}`);
  assert.ok((SHAPE.SIDE / SHAPE.CELLS) * unit >= 44, `칸 ${(SHAPE.SIDE / SHAPE.CELLS) * unit}`);
  for (const name of ['ls-field', 'ls-piece', 'ls-count', 'ls-spot', 'ls-thread', 'ls-line', 'ls-refused', 'ls-trace', 'ls-dot', 'ls-mark-dot', 'ls-pick']) assert.match(css, new RegExp(`\\.${name} \\{[^}]*pointer-events: none;`), name);
  // 색만으로 알리지 않는다: 점이 둘 이상 든 조각은 빗금과 수, 받지 않은 직선과 이은 선은 점선, 고른 표시는 고리
  assert.match(board, /fill: `url\(#\$\{hatch\}\)`/);
  assert.match(board, /text\.textContent = String\(shape\.dots\.length\);/);
  assert.match(css, /\.ls-refused \{[^}]*stroke-dasharray/);
  assert.match(css, /\.ls-thread \{[^}]*stroke-dasharray/);
  assert.match(css, /\.ls-pick \{[^}]*fill: none;/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'linesplit', level: 1, seed: 1, custom: false, mode: 'small', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done:2', correct: true, guess: null }], wrongCount: 0, drawCount: 2, seconds: 20, solution: { possible: true, best: 2, lines: [] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('linesplit');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /직선으로 가르기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'linesplit'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'linesplit'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'linesplit').offerHarder, false);
  assert.equal(whyUnlocked([], 'linesplit'), false);
  assert.equal(whyUnlocked([finished()], 'linesplit'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'linesplit'), false);
});
