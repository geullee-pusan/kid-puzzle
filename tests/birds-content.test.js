// 새 모으기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(번호의 합이 그대로)과 이름(바뀌지 않는 것, 평균)은 "왜 그럴까?"에서만, 이름은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/birds-ladder.js';
import { MAX_BIRDS, MAX_TREES, checkBoard, replay, sumOf } from '../src/core/birds.js';
import { endsClosed, fill, sentenceCount } from '../src/core/text.js';
import { bruteSolve } from './helpers/brute-birds.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/birds.json'));
const html = read('index.html');
const code = read('src/formats/birds.js');
const board = read('src/ui/birds-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 4, f: 3, n: 12, no: 3, total: 10, face: '나무', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'birds', 'arrows', 'sumOn', 'ring', 'level', 'n'];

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
const pad = part('id="birds-pad"', '접히는 모양 가리기: 판의 종류마다');
const foot = part('id="birds-count"', '접히는 모양 가리기: 할 일 한 줄');
const own = [part('id="birds-title"', 'id="make-title"'), part('id="birds-tool"', 'id="why"'), part('id="birds-board"', 'board-foot'), foot, pad, part('id="make-birds"', '<script')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 그림의 화살표대로 새를 날린 모습 */
const walk = (item) => {
  const after = replay({ n: item.n, birds: item.birds, target: null }, item.arrows);
  assert.equal(after.ok, true, JSON.stringify(item));
  assert.equal(after.pending, null);
  return after.birds;
};

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '새 모으기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['모아 보기', '나무 수 바꾸기', '빈 나무와 두 마리', '정해 둔 나무', '가장 적게 모으기', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['count', 'fewest', 'gather', 'mixed', 'target']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['count', 'fewest', 'gather', 'made', 'mixed', 'target']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"에는 되는 판이라는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  for (const key of ['possible-press', 'possible-press-untried']) assert.match(T.play[key], /^이 판은 새를 모두 한 나무에 모을 수 있어요\./);
  assert.match(T.play['possible-press-target'], /^이 판은 새를 모두 \{no\}번 나무에 모을 수 있어요\./);
  // 되는 판은 모두 모여야 끝난다. "불가능해요"로는 안 되는 판만 끝난다. 한 번(새 둘)을 끝냈을 때만 모였는지 본다
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.match(code, /if \(correct\) \{\s*frame\.finish\('solved'\);\s*return;\s*\}/);
  assert.match(code, /if \(after\.pending\) \{[\s\S]*?return;\s*\}\s*round\.moveCount \+= 1;/);
  // 정해 둔 나무가 있는 판은 그 나무에 모였을 때만 끝난다. 다른 나무에 모이면 그 사실만 말한다
  assert.match(code, /if \(gathered >= 0 && \(round\.board\.target === null \|\| gathered === round\.board\.target\)\) \{/);
  assert.equal(fill(T.play.elsewhere, { no: 4, f: 3 }), '새가 모두 4번 나무에 모였어요. 정해 둔 나무는 3번 나무예요.');
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 옮긴 횟수와(도구를 켜면) 번호의 합만 적는다. 무른 수나 해 본 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|loopCount|wrongCount|moveCount|impossibleCount|sumCount|elsewhereCount/, line.trim());
  assert.equal([...foot.matchAll(/<strong/g)].length, 2);
  assert.match(visibleText(foot), /옮긴 횟수\s+0\s+번/);
  assert.match(visibleText(foot), /나무 번호의 합\s+0/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다. 무르기는 첫째 걸음만 했으면 그 걸음을, 아니면 한 번을 무른다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /const back = round\.trail\.length % 2 === 1 \? 1 : 2;/);
  // 지나온 모습으로 돌아온 말은 한 판에 한 번만 한다
  assert.match(code, /if \(again && !round\.loopSaid\) \{\s*round\.loopSaid = true;\s*frame\.say\(T\.play\.loop\);/);
});

test('규칙 설명은 세 문장 안이다. 반대쪽으로 같은 거리만큼 난다고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${T.rules.move} ${fill(ask, VALUES)}`) <= 3);
  assert.equal(`${T.rules.move} ${T.asks.maybe}`, '새 한 마리가 다른 나무로 날아가면, 다른 새 한 마리는 반대쪽으로 같은 거리만큼 날아가요. 두 마리가 날면 한 번이에요. 새를 모두 한 나무에 모을 수 있을까요?');
  assert.match(code, /if \(hasTarget\(round\)\) return `\$\{T\.rules\.move\} \$\{fill\(T\.asks\.target, \{ no: round\.board\.target \+ 1 \}\)\}`;/);
  // 1단계와 5단계(모두 되는 판)에는 "불가능해요" 단추가 없다
  assert.match(code, /const hasImpossible = \(round\) => !\['gather', 'fewest'\]\.includes\(round\.mode\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 69);
  const mine = guides[68];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^나무를 눌러 새를 앉히거나 날려 보내요\./);
  assert.match(mine, /모을 수 없는 판을 만들 수 있을까요\?$/);
  assert.equal(MAX_BIRDS, 10);
  assert.match(mine, /열 마리까지/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|늘 |\d|그대로|바뀌지 않|평균|가운데 나무|나누/, hint);
    }
  }
  // 나무 세 그루에 한 마리씩인 판(더 작은 판이 없다)이 나오는 판의 힌트 1은 "더 작은 판"이 아니다
  for (const key of ['gather', 'made']) assert.doesNotMatch(T.hints[key][0], /더 작은 판/);
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 수 뒤에 붙는 말은 받침에 맞게 고른다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
    // 빈칸 바로 뒤의 "이에요"와 "예요"는 받침이 있는 글과 없는 글로 나뉘어 있다
    if (/\}이에요/.test(text)) assert.ok(path.endsWith('reason') || path.endsWith('reason-target') || path.endsWith('reason-note') || path.endsWith('picture-impossible'), path);
    if (/\}예요/.test(text)) assert.ok(path.endsWith('-open'), path);
  }
  assert.ok(endsClosed(10) && !endsClosed(15));
  assert.match(code, /const ending = \(table, key, number\) => table\[endsClosed\(number\) \? key : `\$\{key\}-open`\];/);
  assert.equal(fill(T.labels.tree, { no: 3, n: 2 }), '3번 나무, 새 2마리');
  assert.equal(fill(T.labels.board, { n: 6 }), '한 줄로 선 나무 6그루');
  assert.equal(fill(T.right['done-back'], { no: 3, k: 4, n: 2 }), '새를 모두 3번 나무에 모았어요. 4번 옮겼고, 2번 무르거나 되돌렸어요.');
  assert.equal(fill(T.right['reason-open'], { total: 15 }), '새가 앉은 나무 번호를 더하면 15예요.');
  assert.equal(fill(T.make.full, { n: MAX_BIRDS }), '새는 모두 10마리까지 앉힐 수 있어요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.rules.move, ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.possible, T.solution.impossible, T.solution['impossible-target'], ...Object.entries(T.make).filter(([key]) => !['size'].includes(key) && !key.startsWith('picture')).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(text)) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const [key, text] of Object.entries(T.make).filter(([name]) => name.startsWith('picture'))) assert.match(text, /요$/, key);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭과 이름은 "왜 그럴까?"에서만 말하고, 이름(바뀌지 않는 것, 평균)은 그 끝 장에서만 꺼낸다. 도구는 무엇이 그대로인지 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /바뀌지 않는 것|평균/, path);
    if (path.startsWith('why') || path.startsWith('solution')) continue;
    assert.doesNotMatch(text, /그대로예요|그대로네요|나누어떨어|평균/, path);
  }
  assert.doesNotMatch(own, /바뀌지 않|그대로|평균|나누어떨어|짝수|홀수/);
  assert.match(T.why.at(-1).say, /바뀌지 않는 것이라고 불러요\./);
  assert.match(T.why.at(-1).say, /평균이라고 하고/);
  // 도구는 지금의 합과 모두 한 나무에 앉을 때의 합만 적는다
  assert.equal(T.tool.off, '번호 더하기');
  assert.match(code, /return `\$\{terms\.join\(' \+ '\)\} = \$\{sumOf\(birds\)\}`;/);
  assert.match(board, /value\.textContent = String\(total \* \(tree \+ 1\)\);/);
});

test('"왜 그럴까?": 합을 적어 가다 그대로인 것을 알아챈다 → 한 새가 커진 만큼 다른 새가 작아진다 → 모은 모습의 합 → 합이 맞는 판은 직접 모아 본다 → 이름', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 그림마다 화살표대로 날린 것이 다음 그림이고, 합이 모두 10이다. 네 그루에 한 마리씩인 판은 안 된다
  first.figures.slice(1).forEach((item, index) => assert.deepEqual(walk(first.figures[index]), item.birds));
  assert.deepEqual(first.figures.map((item) => sumOf(item.birds)), [10, 10, 10]);
  first.figures.forEach((item) => assert.match(item.note, /합 10이에요$/));
  assert.match(first.say, /10, 10, 10이었어요\./);
  assert.match(first.say, /어, 이 합은 계속 그대로네요\.$/);
  assert.equal(bruteSolve({ n: 4, birds: first.figures[0].birds, target: null }).min, null);
  // 둘째 장: 1번 나무의 새가 3번으로(2 커진다), 4번 나무의 새가 2번으로(2 작아진다)
  assert.deepEqual(second.figures[0].arrows, [[0, 2], [3, 1]]);
  assert.deepEqual(walk(second.figures[0]), second.figures[1].birds);
  assert.equal(second.figures[0].note, '1 + 2 + 3 + 4 = 10이에요');
  assert.equal(second.figures[1].note, '3 + 2 + 3 + 2 = 10이에요');
  // 셋째 장: 네 마리가 한 나무에 앉으면 4, 8, 12, 16. 10은 없다
  assert.deepEqual(third.figures.map((item) => sumOf(item.birds)), [4, 8, 12, 16]);
  third.figures.forEach((item, index) => {
    assert.equal(item.birds.filter((value) => value > 0).length, 1);
    assert.equal(item.birds[index], 4);
    assert.match(item.note, new RegExp(`^${index + 1}번 나무면 합 ${4 * (index + 1)}${endsClosed(4 * (index + 1)) ? '이에요' : '예요'}$`));
  });
  assert.match(third.say, /4, 8, 12, 16 가운데 하나예요\./);
  // 넷째 장: 다섯 그루는 합 15 = 5 × 3. 합만으로는 알 수 없어서 직접 모은다(가장 적은 수만큼)
  fourth.figures.slice(1).forEach((item, index) => assert.deepEqual(walk(fourth.figures[index]), item.birds));
  assert.deepEqual(fourth.figures.map((item) => sumOf(item.birds)), [15, 15, 15]);
  assert.deepEqual(fourth.figures.at(-1).birds, [0, 0, 5, 0, 0]);
  assert.equal(fourth.figures.at(-1).ring, 2);
  assert.equal(bruteSolve({ n: 5, birds: [1, 1, 1, 1, 1], target: null }).min, fourth.figures.length - 1);
  assert.match(fourth.say, /합이 맞는다고 모을 수 있는지는 알 수 없어서, 선생님이 직접 모아 봤어요\./);
  // 끝 장: 이름. 15 ÷ 5 = 3, 10 ÷ 4는 나누어떨어지지 않는다
  assert.equal(fifth.figures[0].birds[2], 5);
  assert.equal(sumOf([1, 1, 1, 1]) % 4, 2);
  assert.equal(fifth.figures[1].sumOn, true);
  assert.match(code, /rowCard\(\{ n: item\.n, birds: item\.birds, target: null, arrows: item\.arrows \?\? \[\], sumOn: item\.sumOn === true, ring: item\.ring \?\? null \}, item\.note, \{ mid: true \}\)/);
});

test('풀이와 직접 만들기: 되는 판은 가장 적게 옮기는 차례, 안 되는 판은 번호 더하기를 켠 판과 번호의 합을 보인다', () => {
  assert.equal(fill(T.solution.possible, { k: 3, no: 4 }), '가장 적게 3번 옮기면 새가 모두 4번 나무에 모여요. 한 가지 방법을 보여 줄게요.');
  assert.equal(fill(T.make.possible, { no: 3, k: 2 }), '이 판은 새를 모두 3번 나무에 모을 수 있어요. 가장 적게 2번 옮기면 돼요.');
  assert.equal(fill(T.make.impossible, { total: 10, k: 4 }), '이 판은 아무리 해도 한 나무에 모을 수 없어요. 선생님이 번호를 더해 보니 10이고, 새는 4마리예요.');
  // 새가 둘보다 적거나 이미 모인 판은 해 보거나 공책에 남길 것이 없다
  assert.match(code, /if \(!draft \|\| checkBoard\(draft\) !== null \|\| isGathered\(draft\.birds\)\) return null;/);
  assert.match(code, /if \(totalOf\(birds\) >= MAX_BIRDS\) \{/);
  // 따져 준 뒤에 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-birds"', '<script');
  for (const id of ['birds-make-fewer', 'birds-make-n', 'birds-make-more', 'birds-make-tool', 'birds-make-clear', 'birds-make-board', 'birds-make-solve', 'birds-make-result', 'birds-make-play', 'birds-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.deepEqual([...make.matchAll(/data-tool="(\w+)"/g)].map((match) => match[1]), ['add', 'remove']);
  assert.match(make, /id="birds-make-solve"[^>]*>선생님, 풀어 보세요</);
  assert.match(make, /id="birds-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.doesNotMatch(code, /bestOf/);
  assert.equal(MAX_TREES, 9);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['birds-title', 'home-birds-sample', 'home-birds-ask', 'home-birds-play', 'home-birds-pick', 'home-birds-make', 'home-birds-blank', 'birds-board', 'birds-count', 'birds-status', 'birds-moves', 'birds-sum-line', 'birds-sum', 'birds-if-line', 'birds-pad', 'birds-maybe', 'birds-impossible', 'birds-tool', 'make-birds']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="birds-title"', '</section>'), /<h2 id="birds-title">새 모으기<\/h2>/);
  assert.ok(visibleText(part('id="birds-title"', '</section>')).includes(T.home.ask.gather));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-birds-make" class="menu-item"/);
  assert.match(pad, /id="birds-impossible"[^>]*>불가능해요</);
  assert.match(part('id="birds-tool"', 'id="why"'), /aria-pressed="false" hidden>번호 더하기</);
  // 카드는 아무렇게나 누르기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="random-title"') < html.indexOf('id="birds-title"'));
  assert.ok(html.indexOf('id="birds-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 아무렇게나 누르기 다음)
  assert.match(read('src/main.js'), /random: createRandom\(frame\), birds: createBirds\(frame\) \};/);
  assert.match(read('src/check-main.js'), /\['birds', '새 모으기'\]/);
  assert.match(read('src/core/smaller.js'), /random: smallerRandom, birds: smallerBirds \};/);
  assert.match(code, /smaller: \(round, turn\) => smallerBirds\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  // 무르기와 되돌리기가 있다
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  // 타이머와 움직이는 그림이 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 도구를 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.sumShown \? 1 : 0\),/);
});

test('화면: 나무 띠(누르는 자리)가 가장 많은 아홉 그루에서도 44픽셀보다 크다. 고른 새, 갈 수 있는 나무, 막 날아간 새, 정해 둔 나무는 색만이 아니라 모양으로도 보인다', async () => {
  const { SIZES, widthOf } = await import('../src/ui/birds-board.js');
  // 판은 1180×820 화면에서 가운데 칸의 너비(500픽셀쯤)에 맞춰 그린다. 460픽셀로 잡아도 가장 많은 9그루에서
  const px = 460 / widthOf(MAX_TREES);
  assert.ok(SIZES.COL * px >= 44, `${SIZES.COL * px}`);
  // 높이로 줄어들어도: 판 자리의 높이 300픽셀이면
  assert.ok((300 / SIZES.HEIGHT) * SIZES.COL >= 44);
  // 띠 전체가 누르는 자리다
  assert.match(board, /make\('rect', \{ x: tree \* COL \+ 2, y: 0, width: COL - 4, height \}, 'bd-col'\)/);
  assert.match(css, /\.bd-col \{[^}]*fill: transparent/);
  assert.match(css, /\.bd-target \{[^}]*stroke-dasharray/);
  assert.match(css, /\.bd-bird\.fresh \.bd-body,[^{]*\{[^}]*stroke-dasharray/);
  assert.match(css, /\.bd-ring \{[^}]*stroke-dasharray/);
  assert.match(css, /\.bd-if \{[^}]*stroke-dasharray/);
  // 깃발은 모양이다. 새가 둘 이상인 나무에는 수를 적는다. 날아간 거리는 수로 적는다
  assert.match(board, /'bd-flag'/);
  assert.match(board, /if \(count >= 2\) \{/);
  assert.match(board, /far\.textContent = String\(Math\.abs\(flight\[1\] - flight\[0\]\)\);/);
  assert.match(visibleText(pad), /방금 날아간 새에는 점선이 둘려 있어서 이번에는 다시 날 수 없어요\./);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'birds', level: 1, seed: 1, custom: false, mode: 'gather', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done', correct: true, guess: null }], wrongCount: 0, moveCount: 1, seconds: 30, solution: { possible: true, min: 1, tree: 1, sum: 6, total: 3, other: -1 }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('birds');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /새 모으기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'birds'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'birds'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  // 되는 판에 "불가능해요"를 눌렀으면 "한 번에"가 아니다
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'birds').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'birds'), false);
  const met = finished({ id: 3, level: 2, seed: 2, mode: 'count', answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, min: null, tree: -1, sum: 10, total: 4, other: -1 } });
  assert.equal(whyUnlocked([met], 'birds'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'birds'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, min: solution\.min, tree: solution\.tree, sum: solution\.sum, total: solution\.total, other: solution\.other \},/);
});
