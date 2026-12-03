// 서로 다른 직사각형으로 나누기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(칸이 적은 조각부터 써야 많이 들어간다, 칸 수가 맞아도 모양이 맞아야 한다)은 "왜 그럴까?"에서만, 이름(몬드리안 퍼즐)은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { MAX_SIDE, smallFirst, solve } from '../src/core/allrects.js';
import { LADDER, generateBoard } from '../src/core/allrects-ladder.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteDistinct, covers, distinct } from './helpers/brute-allrects.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/allrects.json'));
const html = read('index.html');
const code = read('src/formats/allrects.js');
const board = read('src/ui/allrects-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 7, f: 3, n: 5, no: 3, total: 10, face: '1×2', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'w', 'h', 'pieces', 'list'];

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
const pad = part('id="allrects-pad"', 'id="linesplit-pad"');
const foot = part('id="allrects-count"', 'id="linesplit-count"');
const make = part('id="make-allrects"', 'id="make-linesplit"');
const own = [part('id="allrects-title"', 'id="linesplit-title"'), part('id="allrects-tool"', 'id="linesplit-tool"'), part('id="allrects-board"', 'id="linesplit-board"'), foot, pad, make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const areas = (pieces) => pieces.map(([, , pw, ph]) => pw * ph).sort((a, b) => a - b);
const keyOf = ([, , pw, ph]) => [Math.min(pw, ph), Math.max(pw, ph)].join('×');

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '서로 다른 직사각형으로 나누기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['작은 판', '조금 큰 판', '큰 판', '놓인 조각이 있는 판', '크기를 고르게', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  // 판 고르기의 그림: 놓인 조각이 있는 단계는 놓인 조각이 있는 판, 크기를 고르게는 크기를 고르게 하는 판
  assert.ok(generateBoard(4, T.levels[3].picture.seed).board.fixed.length > 0);
  assert.equal(generateBoard(5, T.levels[4].picture.seed).board.goal, 'even');
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'even', 'fixed', 'four', 'small']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'even', 'fixed', 'four', 'made-even', 'made-most', 'small']);
  assert.deepEqual(Object.keys(T.asks).sort(), ['big', 'even', 'fixed', 'four', 'made-even', 'made-most', 'small']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. "이보다 더 …는 없어요"는 가장 좋은 값에 닿았을 때만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  // 다 나누면 가장 좋은 값일 때 끝나고, 아니면 한 일을 말하고 더 해 볼지 묻는다. "여기까지 할래요"로도 끝난다
  assert.match(code, /if \(k === solution\.best\) \{\s*round\.answers\.push\(\{ t: frame\.stamp\(\), answer: `done:\$\{k\}`, correct: true, guess: null \}\);/);
  assert.match(code, /if \(isDone\(round\.board, round\.pieces\)\) \{\s*flash = null;\s*clear\(valueOf\(round\.board, round\.pieces\)\);/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.equal(fill(T.play['clear-most'], { k: 4 }), '판을 서로 다른 조각 4개로 나눴어요. 더 많이 나눌 수 있을까요?');
  assert.equal(fill(T.right['best-most'], { k: 5 }), '서로 다른 조각 5개로 나눴어요. 이보다 더 많이 나눌 수는 없어요.');
  assert.equal(fill(T.right['best-even'], { k: 4 }), '차이를 4칸까지 줄였어요. 이보다 더 작게 할 수는 없어요.');
  const limit = /이보다 더|더 많이 나눌 수는|더 고르게 할 수는/;
  for (const [path, text] of strings) if (limit.test(text)) assert.ok(['right.best-most', 'right.best-even', 'status.done-most', 'status.done-even'].includes(path), path);
  assert.match(code, /if \(round\.done && round\.answers\.at\(-1\)\?\.answer\?\.startsWith\('done'\)\) return T\.status\[`done-\$\{board\.goal\}`\];/);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 조각, 빈칸, 지금까지 가장 좋은 값만 적는다. 가장 좋은 값은 판이 끝나기 전에 말하지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|placeCount|wrongCount|solution\.best/, line.trim());
  assert.match(visibleText(foot), /조각\s+0\s+개/);
  assert.match(visibleText(foot), /빈칸\s+0\s+칸/);
  assert.equal(fill(T.counts['best-most'], { k: 5 }), '지금까지 가장 많이 나눈 것 5개');
  for (const text of Object.values(T.play)) assert.doesNotMatch(text, /이보다|없어요/);
  // 같은 조각이 둘이면 그 사실을 판 아래에 적고, 오른쪽 칸에 몇 개인지 적는다
  assert.equal(T.status.same, '같은 조각이 둘 있어요');
  assert.equal(fill(T.sizes.twice, { face: '1×2', n: 2 }), '1×2 조각 2개');
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 놓는 법, 빈칸 없이 덮기, 돌려서 같은 조각도 같다는 것을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const goal of ['most', 'even']) for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${T.rules[goal]} ${ask}`) <= 3);
  assert.equal(`${T.rules.most} ${T.asks.small}`, '귀퉁이 칸 둘을 차례로 누르면 그 사이가 조각 하나가 돼요. 판을 빈칸 없이 덮고, 돌려서 같아지는 것까지 모든 조각이 서로 달라야 해요. 조각을 가장 많이 만들어 볼까요?');
  assert.match(T.rules.even, /조각 둘 이상으로 빈칸 없이 덮고/);
  assert.match(code, /ruleLine: \(round\) => `\$\{T\.rules\[round\.board\.goal\]\} \$\{T\.asks\[round\.mode === 'made' \? `made-\$\{round\.board\.goal\}` : round\.mode\]\}`,/);
  // 오른쪽 칸에 같은 칸을 두 번 누르면 1×1이라는 것, 돌려서 같아지는 것은 같은 조각이라는 것을 적는다
  assert.match(visibleText(pad), /같은 칸을 두 번 누르면 1×1이에요\./);
  assert.match(visibleText(pad), /1×2와 2×1처럼 돌려서 같아지는 것은 같은 조각이에요\./);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 101);
  const mine = guides[93];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^판의 크기와 할 일을 고르면/);
  assert.match(mine, /서로 다른 조각으로는 나눌 수 없는 판도 찾을 수 있을까요\?$/);
  // 그런 판이 정말 있다: 2×2 판은 판 그대로 하나뿐이고, 둘 이상으로는 나눌 수 없다
  assert.deepEqual([bruteDistinct(2, 2).most, bruteDistinct(2, 2).least], [1, null]);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|몬드리안|더하면|넘어요/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode === 'made' \? `made-\$\{round\.board\.goal\}` : round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.labels.board, { n: 5, k: 4 }), '가로 5칸 세로 4칸 판');
  assert.equal(fill(T.play['less-most'], { k: 4, n: 5 }), '조각 4개로 나눴어요. 지금까지 가장 많이 나눈 것은 5개예요.');
  assert.equal(fill(T.tool.row, { face: '1×3', n: 3, total: 6 }), '1×3 3칸, 더하면 6칸');
  assert.equal(fill(T.make['answer-most'], { k: 5 }), '서로 다른 조각 5개까지 나눌 수 있어요. 모든 경우를 해 봤어요. 한 가지를 그려 둘게요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution['say-most'], T.solution['say-even'], T.sizes.none, T.tool.cells, ...Object.entries(T.make).filter(([key]) => !['cols', 'rows', 'picture-most', 'picture-even'].includes(key)).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of [...Object.values(T.status), ...Object.values(T.tool).filter((item) => item.includes('칸,'))]) assert.match(fill(text, VALUES), /요$|칸$/, text);
  for (const text of Object.values(T.status)) assert.match(fill(text, VALUES), /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of Object.values(T.status)) assert.ok([...fill(text, VALUES)].length <= 22, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const text of [T.solution['note-most'], T.solution['note-even'], T.make['picture-most'], T.make['picture-even']]) assert.match(text, /요$/);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭과 이름은 "왜 그럴까?"에서만 말하고, 이름(몬드리안 퍼즐)은 그 끝 장에서만 꺼낸다. 도구는 몇 개까지 되는지 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /몬드리안/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /넘어요|그래서|모양이 판에 맞아야/, path);
  }
  assert.doesNotMatch(own, /몬드리안/);
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다
  assert.doesNotMatch(own, /나무 심기|÷|짝수|홀수|두 색|세 색|같은 색|다른 색|색마다|한 색|나머지|바뀌지 않|무늬|제곱|공약수|배수|이진|가장 적게/);
  assert.match(T.why.at(-1).say, /몬드리안 퍼즐이라고 불러요\./);
  // 도구의 이름: 하는 일만 말한다. 다른 형식의 도구 이름과 겹치지 않는다
  assert.deepEqual([T.tool.off, T.tool.on], ['작은 조각부터 늘어놓기', '늘어놓은 것 감추기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'allrects.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    assert.ok(!JSON.stringify(other).includes('작은 조각부터'), name);
  }
  // 도구는 판에 들어가는 조각을 칸이 적은 것부터 늘어놓고 더한 칸만 적는다. 몇 개까지 되는지(fits)는 화면에 쓰지 않는다. 처음 켜면 힌트 하나로 센다
  assert.match(code, /const rows = smallFirst\(board\)\.rows\.map\(/);
  assert.doesNotMatch(code, /\.fits/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /\$\('allrects-tool'\)\.disabled = round\.done;/);
});

test('"왜 그럴까?": 큰 조각부터 3개와 작은 조각부터 5개 → 칸 수 더하기 → 2×2는 모양이 맞지 않음 → 크기를 고르게 → 이름. 그림을 다른 방법으로 다시 따진다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 4×4 판을 큰 조각부터 나눈 3개(모두 다르다)와 작은 조각부터 나눈 5개(가장 많은 수)
  const [big, small] = first.figures;
  assert.ok(covers(4, 4, big.pieces) && distinct(big.pieces) && big.pieces.length === 3);
  assert.ok(covers(4, 4, small.pieces) && distinct(small.pieces) && small.pieces.length === 5);
  assert.equal(bruteDistinct(4, 4).most, 5);
  assert.match(first.say, /3개였어요\./);
  assert.match(first.say, /5개가 됐어요\./);
  // 둘째 장: 칸이 적은 다섯 모양은 14칸, 여섯째로 작은 2×3을 더하면 20칸. 그림의 5개는 1, 2, 3, 4칸과 6칸(남은 2칸이 조각 하나를 키웠다)
  const rows = smallFirst({ w: 4, h: 4, goal: 'most', fixed: [] }).rows;
  assert.equal(rows[4].total, 14);
  assert.deepEqual([rows[5].shape.join('×'), rows[5].total, rows[5].over], ['2×3', 20, true]);
  assert.match(second.say, /14칸이에요\./);
  assert.match(second.say, /2×3을 더하면 20칸이라 16칸이 넘어요\./);
  assert.match(second.say, /5개보다 많이 나눌 수 없어요\.$/);
  const [listed] = second.figures;
  assert.ok(listed.list);
  assert.ok(covers(4, 4, listed.pieces) && distinct(listed.pieces));
  assert.deepEqual(areas(listed.pieces), [1, 2, 3, 4, 6]);
  // 셋째 장: 2×2 판에 1×1과 1×2를 놓으면 남은 1칸도 1×1이라 같은 조각이 된다. 서로 다르게는 판 하나뿐이다
  const [twins, whole] = third.figures;
  assert.ok(covers(2, 2, twins.pieces) && !distinct(twins.pieces));
  assert.deepEqual(twins.pieces.map(keyOf).sort(), ['1×1', '1×1', '1×2']);
  assert.deepEqual(whole.pieces, [[0, 0, 2, 2]]);
  assert.equal(bruteDistinct(2, 2).most, 1);
  assert.match(third.say, /^어, /);
  // 넷째 장: 4×4 판의 크기를 고르게 나눈 것은 2칸부터 6칸, 차이 4칸(가장 작다). 1×4와 2×2를 함께 쓴다
  const [even] = fourth.figures;
  assert.ok(covers(4, 4, even.pieces) && distinct(even.pieces));
  assert.deepEqual(areas(even.pieces), [2, 4, 4, 6]);
  assert.ok(even.pieces.map(keyOf).includes('1×4') && even.pieces.map(keyOf).includes('2×2'));
  assert.equal(bruteDistinct(4, 4).least, 4);
  assert.match(fourth.say, /차이가 4칸이 됐어요\.$/);
  // 끝 장: 8×8 판을 차이 6칸으로 나눈 그림. 6칸이 가장 작다(풀이 프로그램, 그리고 tests/allrects.test.js에서 다른 방법으로 5칸은 안 됨을 본다)
  const [eight] = fifth.figures;
  assert.ok(covers(8, 8, eight.pieces) && distinct(eight.pieces));
  const eightAreas = areas(eight.pieces);
  assert.equal(eightAreas.at(-1) - eightAreas[0], 6);
  assert.equal(solve({ w: 8, h: 8, goal: 'even', fixed: [] }).best, 6);
  assert.match(fifth.say, /8×8 판은 차이 6칸이 가장 작아요\.$/);
});

test('풀이와 직접 만들기: 가장 좋게 나눈 한 가지를 그려 보인다. 선생님은 모든 경우를 해 봤다고 말하고, 나눌 수 없는 판과 끝까지 못 따진 판은 그렇게 말한다', () => {
  assert.equal(fill(T.solution['say-most'], { k: 5 }), '이 판은 서로 다른 조각 5개까지 나눌 수 있어요. 한 가지를 보여 줄게요.');
  assert.match(T.make['answer-even'], /모든 경우를 해 봤어요\./);
  assert.match(T.make.none, /나눌 수 없어요\. 모든 경우를 해 봤어요\.$/);
  assert.match(T.make['too-long'], /^선생님이 끝까지 따지지 못했어요\./);
  assert.match(code, /const result = solveBoard\(board, \{ limit: MAKE_LIMIT \}\);\s*if \(!result\.done\) \{/);
  assert.match(code, /if \(!result\.possible \|\| \(board\.goal === 'most' && result\.best < 2\)\) \{/);
  // 따져 준 뒤에 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  for (const id of ['allrects-make-cols-fewer', 'allrects-make-cols', 'allrects-make-cols-more', 'allrects-make-rows-fewer', 'allrects-make-rows', 'allrects-make-rows-more', 'allrects-make-goal', 'allrects-make-board', 'allrects-make-solve', 'allrects-make-result', 'allrects-make-play']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.match(make, /data-goal="most"[^>]*>조각을 가장 많이</);
  assert.match(make, /data-goal="even"[^>]*>크기를 가장 고르게</);
  assert.match(make, /id="allrects-make-solve"[^>]*>선생님, 나눠 보세요</);
  assert.match(make, /id="allrects-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /\$\('allrects-stop'\)\.hidden = !\(playing && round\.best !== null\);/);
  assert.match(code, /bestOf: \(round\) => \(round\.best === null \? null : \{ value: round\.board\.goal === 'most' \? round\.best : -round\.best,/);
  assert.equal(MAX_SIDE, 8);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['allrects-title', 'home-allrects-sample', 'home-allrects-ask', 'home-allrects-play', 'home-allrects-pick', 'home-allrects-make', 'home-allrects-blank', 'allrects-board', 'allrects-count', 'allrects-status', 'allrects-pieces', 'allrects-empty', 'allrects-best-line', 'allrects-pad', 'allrects-fixed-note', 'allrects-same-note', 'allrects-sizes', 'allrects-sizes-none', 'allrects-list-box', 'allrects-list', 'allrects-cells', 'allrects-stop', 'allrects-tool', 'make-allrects']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="allrects-title"', '</section>'), /<h2 id="allrects-title">서로 다른 직사각형으로 나누기<\/h2>/);
  assert.ok(visibleText(part('id="allrects-title"', '</section>')).includes(T.home.ask.small));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-allrects-make" class="menu-item"/);
  assert.match(pad, /id="allrects-stop"[^>]*hidden>여기까지 할래요</);
  assert.equal(visibleText(part('id="allrects-sizes-none"', '</p>')).trim(), T.sizes.none);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="allrects-tool"', 'id="linesplit-tool"'), /id="allrects-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 선 그어 칸 차지 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="boxes-title"') < html.indexOf('id="allrects-title"'));
  assert.ok(html.indexOf('id="allrects-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(선 그어 칸 차지 다음)
  assert.match(read('src/main.js'), /boxes: createBoxes\(frame\), allrects: createAllrects\(frame\), /);
  assert.match(read('src/check-main.js'), /\['allrects', '서로 다른 직사각형으로 나누기'\]/);
  assert.match(read('src/core/smaller.js'), /boxes: smallerBoxes, allrects: smallerAllrects, /);
  assert.match(code, /smaller: \(round, turn\) => smallerAllrects\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 ar-로 시작하고, 다른 형식의 이름과 겹치지 않는다. 이 형식의 그림 칸 뒤에는 보상 낱말이 없다
  for (const name of new Set([...(board + code).matchAll(/'(ar-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('ar-'));
  const before = read('src/app.css').replace(/\/\* ---- 서로 다른 직사각형으로 나누기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.ar-|#allrects-|#make-allrects/);
  assert.doesNotMatch(read('src/app.css').match(/\/\* ---- 서로 다른 직사각형으로 나누기[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

test('화면: 칸(누르는 자리)이 가장 큰 8×8 판에서도 1180×820 화면에서 44픽셀을 넘는다. 조각과 글자는 누르는 것을 막지 않는다. 표시는 색만이 아니다', async () => {
  const { SIZES } = await import('../src/ui/allrects-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이는 점 지워 네모 없애기와 같이 370px로 잡는다. 누르는 자리는 칸마다 UNIT × UNIT 네모다
  const span = (n) => n * SIZES.UNIT + 2 * SIZES.PAD;
  const side = Math.min(middle / span(MAX_SIDE), 370 / span(MAX_SIDE)) * SIZES.UNIT;
  assert.ok(side >= 44, `8×8 ${side}`);
  assert.match(board, /width: UNIT, height: UNIT, 'data-cell': cell/);
  for (const name of ['ar-field', 'ar-grid', 'ar-piece', 'ar-same', 'ar-label', 'ar-pick', 'ar-pick-dot']) assert.match(css, new RegExp(`\\.${name} \\{[^}]*pointer-events: none;`), name);
  // 색만으로 알리지 않는다: 조각마다 크기 글자, 같은 모양은 굵은 점선, 놓인 조각은 빗금, 고른 칸은 점선 네모와 점
  assert.match(css, /\.ar-same \{[^}]*stroke-dasharray/);
  assert.match(css, /\.ar-pick \{[^}]*stroke-dasharray/);
  assert.match(css, /\.ar-chip\.same \{[^}]*dashed/);
  assert.match(board, /label\.textContent = item\.label;/);
  assert.match(board, /fill: `url\(#\$\{hatch\}\)`/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'allrects', level: 1, seed: 1, custom: false, mode: 'small', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done:3', correct: true, guess: null }], wrongCount: 0, placeCount: 3, seconds: 20, solution: { possible: true, best: 3, pieces: [] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('allrects');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /서로 다른 직사각형으로 나누기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'allrects'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'allrects'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'allrects').offerHarder, false);
  assert.equal(whyUnlocked([], 'allrects'), false);
  assert.equal(whyUnlocked([finished()], 'allrects'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'allrects'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
});
