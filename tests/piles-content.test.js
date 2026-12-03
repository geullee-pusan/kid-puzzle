// 있는 만큼 받기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(모두 몇 개가 그대로, 받은 그릇은 두 배)은 "왜 그럴까?"와 풀이에서만, 이름(바뀌지 않는 것, 나머지, 배수, 짝수, 홀수)은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/piles-ladder.js';
import { MAX_BOWLS, MAX_TOTAL, checkBoard, give, isEqual, previousOf, totalOf } from '../src/core/piles.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteSolve } from './helpers/brute-piles.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/piles.json'));
const html = read('index.html');
const code = read('src/formats/piles.js');
const board = read('src/ui/piles-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 4, f: 3, n: 12, no: 3, total: 22, face: '가', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'heaps', 'arrows', 'ring', 'level', 'names'];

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
const pad = part('id="piles-pad"', 'id="pouch-pad"');
const foot = part('id="piles-count"', 'id="pouch-count"');
const own = [part('id="piles-title"', 'id="pouch-title"'), part('id="piles-tool"', 'id="pouch-tool"'), part('id="piles-board"', 'id="pouch-board"'), foot, pad, part('id="make-piles"', 'id="make-pouch"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 그림의 화살표대로 옮긴 모습 */
const walk = (item) => item.arrows.reduce((heaps, [from, to]) => give(heaps, from, to), item.heaps);

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '있는 만큼 받기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['똑같이 만들기', '정한 횟수 안에', '될까요, 안 될까요?', '가장 적게 옮기기', '네 그릇', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['equal', 'fewest', 'four', 'limit', 'maybe']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['equal', 'fewest', 'four', 'limit', 'made', 'maybe']);
  assert.deepEqual(T.labels.names, ['가', '나', '다', '라']);
  assert.equal(T.labels.names.length, MAX_BOWLS);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"와 더 많이 옮긴 판에는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  for (const key of ['possible-press', 'possible-press-untried']) assert.match(T.play[key], /^이 판은 그릇마다 구슬 수를 똑같이 만들 수 있어요\./);
  assert.equal(fill(T.play.more, { n: 8, k: 5 }), '그릇마다 8개씩 똑같아졌어요. 5번 옮겼는데, 더 적은 횟수로도 될까요? 처음으로 돌아가 다시 해 볼 수 있어요.');
  // 되는 판은 똑같아져야 끝난다. "불가능해요"로는 안 되는 판만 끝난다
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.match(code, /if \(correct\) \{\s*frame\.finish\('solved'\);\s*return;\s*\}/);
  // 가장 적게 옮기기에서 가장 적은 수보다 많이 옮겨 똑같아지면 끝나지 않는다
  assert.match(code, /if \(round\.mode === 'fewest' && after\.moves > solution\.min\) \{/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 3);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 옮긴 횟수, 정한 횟수, (도구를 켜면) 모두 몇 개만 적는다. 무른 수나 해 본 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|loopCount|wrongCount|moveCount|impossibleCount|toolCount|refuseCount|overCount|usedCount/, line.trim());
  assert.equal([...foot.matchAll(/<strong/g)].length, 3);
  assert.match(visibleText(foot), /옮긴 횟수\s+0\s+번/);
  assert.match(visibleText(foot), /정한 횟수\s+번/);
});

test('받지 않는 그릇은 사실 한 줄로 말한다. 무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(fill(T.status.few, { n: 3, face: '나', k: 5 }), '주는 그릇에는 3개뿐인데 ‘나’ 그릇에는 5개 있어요');
  assert.equal(fill(T.status['empty-to'], { face: '다' }), '‘다’ 그릇은 비어 있어서 받을 수 없어요');
  assert.equal(fill(T.status.moved, { face: '가', n: 4, k: 8 }), '‘가’ 그릇이 4개를 받아 8개가 되었어요');
  assert.match(code, /if \(why === 'empty'\) flash = fill\(T\.status\['empty-to'\], \{ face: names\[bowl\] \}\);/);
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /if \(again && !round\.loopSaid\) \{\s*round\.loopSaid = true;\s*frame\.say\(T\.play\.loop\);/);
  // 정한 횟수를 다 옮기면 더 고를 수 없다
  assert.match(code, /else if \(usedUp\(round, state\)\) flash = fill\(T\.status\.used, \{ k: limitOf\(round\) \}\);/);
});

test('규칙 설명은 세 문장 안이다. 받는 그릇에 있는 만큼 준다고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${T.rules.move} ${fill(ask, VALUES)}`) <= 3);
  assert.equal(`${T.rules.move} ${T.asks.maybe}`, '한 그릇이 다른 그릇에 구슬을 주는데, 받는 그릇에 지금 있는 만큼 줘요. 주는 그릇에 그만큼 없으면 줄 수 없어요. 그릇마다 구슬 수를 똑같이 만들 수 있을까요?');
  assert.match(code, /if \(round\.mode === 'limit'\) return `\$\{T\.rules\.move\} \$\{fill\(T\.asks\.limit, \{ k: limitOf\(round\) \}\)\}`;/);
  // 안 되는 판이 섞이는 단계와 직접 만든 판에만 "불가능해요" 단추가 있다
  assert.match(code, /const hasImpossible = \(round\) => \['maybe', 'four', 'made'\]\.includes\(round\.mode\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 102);
  const mine = guides[77];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^그릇을 눌러 구슬을 넣거나 빼요\./);
  assert.match(mine, /마흔 개까지/);
  assert.equal(MAX_TOTAL, 40);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|늘 |\d|그대로|바뀌지 않|두 배|반이|나누|나머지|배수|짝수|홀수/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
    // 수 뒤에는 "개"나 "번", "가지"를 붙여서 받침에 따라 말이 바뀌지 않는다
    assert.doesNotMatch(text, /\}(이에요|예요)/, path);
  }
  assert.equal(fill(T.labels.bowl, { face: '나', n: 7 }), '‘나’ 그릇, 구슬 7개');
  assert.equal(fill(T.right['done-back'], { n: 8, k: 4, f: 2 }), '그릇마다 8개씩 똑같아졌어요. 4번 옮겼고, 2번 무르거나 되돌렸어요.');
  assert.equal(fill(T.right['reason-near'], { no: 7, n: 21, f: 8, k: 24 }), '그릇마다 7개씩이면 모두 21개, 8개씩이면 모두 24개예요.');
  assert.equal(fill(T.make.full, { n: MAX_TOTAL }), '구슬은 모두 40개까지 넣을 수 있어요.');
  assert.match(code, /if \(low > 0\) lines\.push\(fill\(table\['reason-near'\], \{ no: low, n: low \* bowls, f: low \+ 1, k: \(low \+ 1\) \* bowls \}\)\);/);
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.rules.move, ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.possible, T.solution.impossible, T.solution['impossible-search'], ...Object.entries(T.make).filter(([key]) => !['size'].includes(key) && !key.startsWith('picture')).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(text)) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const [key, text] of Object.entries(T.make).filter(([name]) => name.startsWith('picture'))) assert.match(text, /요$/, key);
  for (const key of ['reason-note', 'search-note']) assert.match(T.solution[key], /요$/);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭은 "왜 그럴까?"와 풀이에서만, 이름(바뀌지 않는 것, 나머지, 배수, 짝수, 홀수)은 그 끝 장에서만 꺼낸다. 도구는 무엇이 그대로인지 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /바뀌지 않는 것|나머지|배수|짝수|홀수/, path);
    if (path.startsWith('why') || path.startsWith('solution')) continue;
    assert.doesNotMatch(text, /그대로예요|그대로네요|두 배|나누어떨어|반이었/, path);
  }
  assert.doesNotMatch(own, /바뀌지 않|그대로|나머지|배수|나누어떨어|짝수|홀수|두 배/);
  assert.match(T.why.at(-1).say, /바뀌지 않는 것이라고 불러요\./);
  assert.match(T.why.at(-1).say, /22는 3의 배수에 들지 않아요\./);
  // 도구는 그릇마다의 수를 더한 식만 적는다
  assert.equal(T.tool.off, '모두 몇 개');
  assert.match(code, /const sumLine = \(heaps\) => `\$\{heaps\.join\(' \+ '\)\} = \$\{totalOf\(heaps\)\}`;/);
});

test('"왜 그럴까?": 모두 몇 개가 그대로 → 똑같은 모습의 수 → 끝에서 거꾸로 → 3씩 나뉘어도 안 되는 판 → 이름', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 그림마다 화살표대로 옮긴 것이 다음 그림이고, 모두 22개다. 이 판은 안 된다
  first.figures.slice(0, -1).forEach((item, index) => assert.deepEqual(walk(item), first.figures[index + 1].heaps));
  assert.deepEqual(first.figures.map((item) => totalOf(item.heaps)), [22, 22, 22]);
  assert.match(first.say, /22, 22, 22였어요\./);
  assert.equal(bruteSolve({ heaps: first.figures[0].heaps, limit: null }).min, null);
  // 둘째 장: 7개씩이면 21개, 8개씩이면 24개
  assert.deepEqual(second.figures.map((item) => [isEqual(item.heaps), totalOf(item.heaps)]), [[true, 21], [true, 24]]);
  // 셋째 장: 12, 4, 8에서 가 그릇이 나 그릇에 주면 8, 8, 8이다. 바로 전 모습은 거꾸로 한 번으로 구한 것 가운데 하나다
  assert.deepEqual(walk(third.figures[0]), [8, 8, 8]);
  assert.ok(previousOf([8, 8, 8]).some((item) => item.heaps.join() === third.figures[0].heaps.join()));
  assert.match(third.say, /12, 4, 8개 같은 모습이에요\./);
  // 넷째 장: 2, 3, 4는 모두 9개(3씩 나뉜다)인데 안 된다. 3, 3, 3은 바로 전 모습이 없다
  assert.equal(totalOf(fourth.figures[0].heaps), 9);
  assert.equal(bruteSolve({ heaps: fourth.figures[0].heaps, limit: null }).min, null);
  assert.deepEqual(previousOf(fourth.figures[1].heaps), []);
  // 끝 장: 22 ÷ 3 = 7, 나머지 1. 8은 둘로 나뉜다
  assert.equal(Math.floor(22 / 3), 7);
  assert.equal(22 % 3, 1);
  assert.equal(totalOf(fifth.figures[0].heaps), 22);
  assert.equal(fifth.figures[1].heaps[0] % 2, 0);
  assert.match(code, /pileCard\(\{ heaps: item\.heaps, names, arrows: item\.arrows \?\? \[\], ring: item\.ring === true \}, item\.note, \{ mid: true \}\)/);
});

test('풀이와 직접 만들기: 되는 판은 가장 적게 옮기는 차례, 안 되는 판은 모두 몇 개나 해 본 모습의 수를 보인다', () => {
  assert.equal(fill(T.solution.possible, { k: 3, n: 8 }), '가장 적게 3번 옮기면 그릇마다 8개씩 똑같아져요. 한 가지 방법을 보여 줄게요.');
  assert.equal(fill(T.make.possible, { n: 4, k: 2 }), '이 판은 그릇마다 4개씩 똑같이 만들 수 있어요. 가장 적게 2번 옮기면 돼요.');
  assert.equal(fill(T.make['impossible-search'], { n: 19 }), '이 판은 아무리 해도 똑같이 만들 수 없어요. 선생님이 옮길 수 있는 모습 19가지를 모두 해 봤어요.');
  assert.match(code, /if \(!draft \|\| checkBoard\(draft\) !== null \|\| isEqual\(draft\.heaps\)\) return null;/);
  assert.match(code, /if \(totalOf\(heaps\) >= MAX_TOTAL\) \{/);
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-piles"', 'id="make-pouch"');
  for (const id of ['piles-make-fewer', 'piles-make-n', 'piles-make-more', 'piles-make-tool', 'piles-make-clear', 'piles-make-board', 'piles-make-solve', 'piles-make-result', 'piles-make-play', 'piles-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.deepEqual([...make.matchAll(/data-tool="(\w+)"/g)].map((match) => match[1]), ['add', 'remove']);
  assert.match(make, /id="piles-make-solve"[^>]*>선생님, 풀어 보세요</);
  assert.match(make, /id="piles-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /bestOf: \(round\) => \(round\.mode !== 'fewest' \|\| round\.best === null \? null : \{ value: -round\.best, name: fill\(T\.notebook\.best, \{ k: round\.best \}\) \}\),/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['piles-title', 'home-piles-sample', 'home-piles-ask', 'home-piles-play', 'home-piles-pick', 'home-piles-make', 'home-piles-blank', 'piles-board', 'piles-count', 'piles-status', 'piles-moves', 'piles-limit-line', 'piles-limit', 'piles-total-line', 'piles-total', 'piles-pad', 'piles-maybe', 'piles-impossible', 'piles-stop', 'piles-tool', 'make-piles']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="piles-title"', '</section>'), /<h2 id="piles-title">있는 만큼 받기<\/h2>/);
  assert.ok(visibleText(part('id="piles-title"', '</section>')).includes(T.home.ask.equal));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-piles-make" class="menu-item"/);
  assert.match(pad, /id="piles-impossible"[^>]*>불가능해요</);
  assert.match(pad, /id="piles-stop"[^>]*hidden>여기까지 할래요</);
  assert.match(part('id="piles-tool"', 'id="pouch-tool"'), /aria-pressed="false" hidden>모두 몇 개</);
  // 카드는 제 몸에 닿지 않는 가장 긴 뱀 다음이다
  assert.ok(html.indexOf('id="snake-title"') < html.indexOf('id="piles-title"'));
  // 틀이 형식을 안다(뱀 다음)
  assert.match(read('src/main.js'), /snake: createSnake\(frame\), piles: createPiles\(frame\), /);
  assert.match(read('src/check-main.js'), /\['piles', '있는 만큼 받기'\]/);
  assert.match(read('src/core/smaller.js'), /snake: smallerSnake, piles: smallerPiles, /);
  assert.match(code, /smaller: \(round, turn\) => smallerPiles\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  // 타이머와 움직이는 그림이 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 도구를 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  // 그림 이름은 pl-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(pl-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('pl-'));
  const before = read('src/app.css').replace(/\/\* ---- 있는 만큼 받기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.pl-|#piles-|#make-piles/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 가장 나쁜 주머니/, ''), /\.pl-|#piles-|#make-piles/);
});

test('화면: 그릇 띠(누르는 자리)가 가장 큰 판(그릇 넷, 구슬 40개)에서도 1180×820 화면에서 44픽셀을 넘는다. 표시는 색만이 아니다', async () => {
  const { SIZES, sizeOf } = await import('../src/ui/piles-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  for (const [bowls, total] of [[3, 24], [4, 24], [4, MAX_TOTAL], [3, MAX_TOTAL]]) {
    const [width, height] = sizeOf(bowls, total);
    const px = Math.min(middle / width, 380 / height);
    assert.ok(SIZES.COL * px >= 44, `${bowls}개 ${total} 띠 ${SIZES.COL * px}`);
  }
  // 띠 전체가 누르는 자리다
  assert.match(board, /make\('rect', \{ x: bowl \* COL \+ 2, y: 0, width: COL - 4, height \}, 'pl-col'\)/);
  assert.match(css, /\.pl-col \{[^}]*fill: transparent/);
  assert.match(css, /\.pl-target \{[^}]*stroke-dasharray/);
  assert.match(css, /\.pl-marble\.fresh \{[^}]*stroke-dasharray/);
  assert.match(css, /\.pl-ring \{[^}]*stroke-dasharray/);
  // 구슬은 다섯 개씩 줄 짓고 열 개마다 틈을 더 둔다. 수도 적는다. 옮긴 수는 ＋n으로 적는다
  assert.match(board, /const PER_ROW = 5;/);
  assert.match(board, /Math\.floor\(row \/ 2\) \* TEN_GAP/);
  assert.match(board, /number\.textContent = String\(count\);/);
  assert.match(board, /moved\.textContent = `\+\$\{last\.n\}`;/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'piles', level: 1, seed: 1, custom: false, mode: 'equal', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done', correct: true, guess: null }], wrongCount: 0, moveCount: 1, seconds: 30, solution: { possible: true, min: 1, total: 12, share: 4, reason: null, tried: 2 }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('piles');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /있는 만큼 받기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'piles'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'piles'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'piles').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'piles'), false);
  const met = finished({ id: 3, level: 3, seed: 2, mode: 'maybe', answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, min: null, total: 10, share: null, reason: 'count', tried: 9 } });
  assert.equal(whyUnlocked([met], 'piles'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'piles'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, min: solution\.min, total: solution\.total, share: solution\.share, reason: solution\.reason, tried: solution\.tried \},/);
});
