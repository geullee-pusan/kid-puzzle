// 문지기와 문 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법(나누어 보기)으로 센 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다, 이름(약수, 제곱수)과 식은 "왜 그럴까?"의 끝 장에만.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, LOCK_BOARDS, WHO_OTHER, WHO_SQUARE, generateBoard } from '../src/core/doors-ladder.js';
import { ROW_MAX } from '../src/core/doors.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteBoard, bruteOpen, bruteSquare, bruteTouchers } from './helpers/brute-doors.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/doors.json'));
const html = read('index.html');
const code = read('src/formats/doors.js');
const board = read('src/ui/doors-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 3, f: '1, 4, 9', face: '🐻', n: 12, no: '3, 6, 9' };
/** 그림의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'doors', 'tally', 'history', 'pairs', 'keep', 'upto', 'level', 'keepers', 'flag'];

function allStrings(value, path = '') {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, index) => allStrings(item, `${path}[${index}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .filter(([key]) => !key.startsWith('_') && !(DATA_KEYS.includes(key) && !(path === '' && key === 'keep')))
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
const pad = part('id="doors-pad"', '접히는 모양 가리기: 판의 종류마다');
const count = part('id="doors-count"', 'id="pentogame-count"');
const own = [part('id="doors-title"', 'id="pentogame-title"'), part('id="doors-tool"', 'id="pentogame-room"'), part('id="doors-board"', 'id="pentogame-board"'), count, pad, part('id="make-doors"', 'id="make-pentogame"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 수학의 이름과 식은 끝 장에만 */
const NAMES = /약수|제곱|배수|[×=]/;
const lastPath = `why[${T.why.length - 1}]`;

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다. 문지기 그림은 동물 여덟이다', () => {
  assert.equal(T.title, '문지기와 문');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['문 열 개', '몇 번 만졌을까요?', '짐작하고 보내기', '이 문은 누가 만질까요?', '열린 문은 몇 개일까요?', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.ok(generateBoard(entry.level, entry.picture.seed).board);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['guess', 'lock', 'odd', 'walk', 'who']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['guess', 'lock', 'made', 'odd', 'twist', 'walk', 'who']);
  assert.deepEqual(Object.keys(T.rules).sort(), ['guess', 'lock', 'odd', 'walk', 'who']);
  assert.equal(T.keepers.length, 8);
  assert.equal(new Set(T.keepers).size, 8);
  for (const face of [...T.keepers, T.flag]) assert.doesNotMatch(face, /[A-Za-z가-힣0-9]/);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 짐작은 맞다 틀리다 하지 않는다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|오답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞혔|맞았|1등|일등/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋|1등/);
  assert.equal(fill(T.play['odd-wrong'], { n: 1 }), '고른 문 가운데 1개는 닫혀 있어요.');
  assert.equal(fill(T.play['odd-missing'], { n: 2 }), '고르지 않은 문 가운데 열린 문이 2개 있어요.');
  assert.equal(fill(T.play.more, { n: 9 }), '열린 문은 9개보다 많아요.');
  assert.equal(fill(T.right.guess, { n: 5, k: 4 }), '깃발을 꽂은 문 5개 가운데 4개가 열려 있어요.');
  // 받지 않은 문과 문지기는 그 문지기가 만지는 문을 사실로 말한다
  assert.equal(fill(T.play.other, { k: 3, no: '3, 6, 9' }), '3번 문지기는 3, 6, 9…번 문만 만져요.');
  assert.equal(fill(T.play['who-no'], { k: 5, no: '5, 10, 15', n: 12 }), '5번 문지기는 5, 10, 15…번 문을 만져요. 12번 문은 만지지 않아요.');
  assert.match(code, /stops\.length > 3 \? fill\(T\.play\.other, \{ k: keeper, no: listText\(stops\.slice\(0, 3\)\) \}\) : fill\(T\.play\['other-few'\], \{ k: keeper, no: listText\(stops\) \}\)/);
  assert.ok(code.includes("fill(T.play['who-no'], { k: keeper, no: listText(shortStops(stopsUntil(keeper, door))), n: door })"));
  // 길면 앞의 셋과 끝의 둘만: 2번 문지기와 45번 문은 2, 4, 6, …, 44, 46
  assert.ok(code.includes('const shortStops = (stops) => (stops.length > 5 ? [...stops.slice(0, 3), T.words.more, ...stops.slice(-2)] : stops);'));
  assert.equal(T.words.more, '…');
  // 판이 끝나는 곳은 하나뿐이다
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 1);
  // "불가능해요" 단추가 없다(어느 판이나 끝이 있다)
  assert.doesNotMatch(pad, /불가능해요/);
  // 판 아래에는 누른 수, 무른 수를 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|moveCount|tapCount|offCount|tryCount/, line.trim());
});

test('받지 않은 문이나 꼭 맞지 않은 깃발에 한 말은, 판이 움직이면 지금 판의 사실 한 줄로 덮는다', () => {
  assert.equal(fill(T.play.tapped, { k: 2, n: 4 }), '2번 문지기가 4번 문을 만졌어요.');
  assert.equal(fill(T.play.sent, { k: 3 }), '3번 문지기가 지나갔어요.');
  assert.equal(fill(T.play['flag-on'], { n: 4 }), '4번 문에 깃발을 꽂았어요.');
  assert.equal(fill(T.play['flag-off'], { n: 4 }), '4번 문의 깃발을 뺐어요.');
  assert.equal(fill(T.play['who-yes'], { k: 3, n: 12 }), '3번 문지기는 12번 문을 만져요.');
  // 덮는 말은 그 뒤에 더 움직여도 틀린 말이 되지 않는 사실이다(지금까지의 수를 세지 않는다)
  for (const key of ['tapped', 'sent', 'flag-on', 'flag-off', 'who-yes']) assert.doesNotMatch(T.play[key], /\{k\}개|\{k\}명|지금까지/);
  // 앞의 한 일에 대한 말은 모두 sayAbout으로 하고, 판을 움직이는 곳마다 moved를 부른다
  assert.equal([...code.matchAll(/sayAbout\(/g)].length, 4);
  assert.match(code, /afterWalk\(round\);\s*if \(!round\.done\) moved\(fill\(T\.play\.tapped, \{ k: state\.keeper, n: door \}\)\);/);
  assert.match(code, /afterWalk\(round\);\s*if \(!round\.done\) moved\(fill\(T\.play\.sent, \{ k: keeper \}\)\);/);
  assert.ok(code.includes("moved(fill(T.play[marksNow(round).includes(door) ? 'flag-on' : 'flag-off'], { n: door }));"));
  assert.ok(code.includes("moved(fill(T.play['who-yes'], { k: keeper, n: door }));"));
  assert.match(code, /function moved\(line\) \{\s*if \(!told\) return;\s*told = false;\s*frame\.say\(line\);/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다. 판 아래의 한 줄과 받지 않은 문도 지운다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /round\.undoCount \+= 1;\s*flash = null;\s*refused = null;/);
  assert.match(code, /round\.resetCount \+= 1;\s*flash = null;\s*refused = null;/);
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이고, 만질 때마다 열리고 닫힌다는 것을 말한다. 걷는 문지기의 모든 꼴에 말이 있다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, rule] of Object.entries(T.rules)) {
    assert.match(rule, /문지기가 만지면 열린 문은 닫히고 닫힌 문은 열려요\./, key);
    assert.match(rule, /\?$/, key);
    for (const keep of Object.keys(T.keep)) {
      const text = fill(rule, { n: 30, k: 3, no: '3, 6, 9', f: fill(T.keep[keep], { n: 30, k: 4 }) });
      assert.ok(sentenceCount(text) <= 3, `${key} ${keep}: ${text}`);
    }
  }
  assert.match(T.rules.odd, /문 아래에 만진 횟수만큼 금을 그었어요\./);
  assert.match(code, /return fill\(T\.rules\[board\.kind === 'walk' && board\.guess \? 'guess' : board\.kind\], values\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 103);
  const mine = guides[72];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^문의 수와 걷는 문지기를 정하면 선생님이 문지기를 모두 보내요\./);
  assert.match(mine, /열린 문이 꼭 다섯 개인 판을 만들 수 있을까요\?$/);
  // 열린 문이 꼭 다섯 개인 판은 있다(문 25~35개, 모든 문지기)
  assert.equal(bruteOpen(bruteBoard(25)).length, 5);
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
      assert.doesNotMatch(hint, NAMES, hint);
      assert.doesNotMatch(hint, /해야 해요|하면 돼요|때문|늘 |짝|홀수|짝수/, hint);
    }
  }
  // 문 1단계는 더 작은 판(문 여섯 개)이 있지만, 직접 만든 판은 더 줄일 수 없을 수도 있어서 그 힌트 1은 "더 작은 판"이 아니다
  assert.notEqual(T.hints.made[0], common[2]);
  assert.match(code, /if \(round\.board\.kind === 'lock' && round\.board\.keep !== 'all'\) return T\.hints\.twist;/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.labels.door, { no: 12, f: T.states.covered, k: 6 }), '12번 문, 가려져 있어요, 6번 만졌어요');
  assert.equal(fill(T.right.walk, { k: 10, f: '1, 4, 9' }), '문지기 10명이 모두 지나갔어요. 열린 문은 1, 4, 9번이에요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/, own.match(/[^\s]*[A-Za-z][^\s]*/)?.[0]);
  assert.doesNotMatch(said, /점수|연속|별|★|배지|스티커|상장|순위/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.right), T.solution.walk, T.solution.who, T.solution.lock, ...['intro', 'solved', 'list', 'tap', 'door', 'door-none', 'door-open', 'door-shut', 'changed', 'keep-not-yet'].map((key) => T.make[key]), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, { ...VALUES, f: fill(T.keep.all, VALUES) }))) assert.match(sentence, /요[.?!]$/, sentence);
  // 판 아래의 한 줄과 그림 아래의 글은 마침표 없이 "~요"로 끝난다
  for (const text of [...Object.values(T.status), ...Object.values(T.states), T.solution.note, T.solution['note-pairs'], T.make.picture, T.pairs.alone, T.pairs.none, T.pairs.pick, T.lock.opened, ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) {
    assert.match(fill(text, VALUES), /요$/, text);
  }
});

test('이름(약수, 제곱수)과 식은 "왜 그럴까?"의 끝 장에만 있고, 약수 세금과 판 속 정사각형 세기에서 본 말이라고 이어 준다', () => {
  const last = T.why.at(-1).say;
  assert.match(last, /약수 세금에서 본 약수예요\./);
  assert.match(last, /판 속 정사각형 세기에서 본 제곱수예요\./);
  assert.match(last, /약수가 홀수 개인 수는 제곱수뿐이라서/);
  assert.match(last, /1, 4, 9, 16, 25, …/);
  assert.match(last, /10 × 10 = 100번까지 열 개가 열려 있어요\.$/);
  const others = strings.filter(([path]) => !path.startsWith(lastPath)).map(([, text]) => text).join(' ');
  assert.doesNotMatch(others, NAMES);
  assert.doesNotMatch(own, NAMES);
  // 짝 지어 보기는 왜 짝인지(곱하면 문 번호) 말하지 않는다
  assert.doesNotMatch(JSON.stringify(T.pairs) + JSON.stringify(T.tool) + JSON.stringify(T.labels), /곱/);
});

test('"왜 그럴까?": 많이 만질수록 열린다는 짐작이 깨졌다 → 홀수 번 → 짝 → 혼자 남는 문지기 → 짝이 깨지는 판 → 이름. 그림과 수는 나누어 보는 방법과 같다', () => {
  assert.equal(T.why.length, 6);
  for (const slide of T.why) assert.equal(slide.figures.length, 1);
  const [one, two, three, four, five, six] = T.why.map((slide) => slide.figures[0]);
  // 1장: 문 10개는 1, 4, 9번, 30개는 1, 4, 9, 16, 25번이 열렸다. 12번 문은 여섯 번 만졌는데 닫혀 있다
  assert.deepEqual(bruteOpen(bruteBoard(10)), [1, 4, 9]);
  assert.deepEqual(bruteOpen(bruteBoard(one.doors)), [1, 4, 9, 16, 25]);
  assert.match(T.why[0].say, /문이 열 개일 때는 1, 4, 9번 문이, 서른 개일 때는 1, 4, 9, 16, 25번 문이 열려 있었어요\./);
  assert.equal(bruteTouchers(bruteBoard(30), 12).length, 6);
  assert.ok(!bruteOpen(bruteBoard(30)).includes(12));
  assert.match(T.why[0].say, /12번 문은 여섯 번이나 만졌는데 닫혀 있었어요\./);
  assert.equal(one.tally, true);
  // 2장: 16번 문은 1, 2, 4, 8, 16번 문지기가 만져서 다섯 번 바뀌었다
  assert.deepEqual(bruteTouchers(bruteBoard(16), two.history), [1, 2, 4, 8, 16]);
  assert.match(two.note, /16번 문은 1, 2, 4, 8, 16번 문지기가 만져서 다섯 번 바뀌었어요/);
  // 3장: 12번 문의 문지기와 짝
  assert.equal(three.pairs, 12);
  assert.deepEqual(bruteTouchers(bruteBoard(12), 12), [1, 2, 3, 4, 6, 12]);
  assert.match(T.why[2].say, /1, 2, 3, 4, 6, 12번이에요\./);
  assert.match(T.why[2].say, /2번과 6번은 곱하면 12라서 짝이 되고, 1번과 12번, 3번과 4번도 짝이에요\./);
  for (const [a, b] of [[2, 6], [1, 12], [3, 4]]) assert.equal(a * b, 12);
  // 4장: 16번 문은 1과 16, 2와 8이 짝이고 4는 혼자. 같은 수를 두 번 곱한 번호의 문
  assert.equal(four.pairs, 16);
  for (const [a, b] of [[1, 16], [2, 8], [4, 4]]) assert.equal(a * b, 16);
  assert.ok([1, 4, 9, 16, 25].every(bruteSquare));
  // 5장: 1번부터 3번까지 문지기만 걸으면 문 열두 개에서 1, 5, 6, 7, 11, 12번이 열린다
  assert.deepEqual([five.doors, five.keep, five.upto], [12, 'upto', 3]);
  assert.deepEqual(bruteOpen(bruteBoard(12, 'upto', 3)), [1, 5, 6, 7, 11, 12]);
  assert.match(T.why[4].say, /문 열두 개에서 열린 문은 1, 5, 6, 7, 11, 12번이 돼요\./);
  // 6장: 문 백 개에서 열린 문 열 개
  assert.equal(six.doors, 100);
  assert.equal(bruteOpen(bruteBoard(100)).length, 10);
  assert.equal(bruteOpen(bruteBoard(100)).at(-1), 100);
  // 그림 속의 문과 짝은 풀이 프로그램이 그린다
  assert.match(code, /const counts = countsOf\(board\);/);
  assert.match(code, /pairsOf\(door, touchersOf\(\{ n: door, keep: 'all', upto: 0 \}, door\)\)/);
});

test('짝 지어 보기: 고른 문을 만지는 문지기를 짝으로 보이기만 하고(왜 짝인지는 말하지 않는다), 처음 켜면 힌트 하나로 센다', () => {
  assert.deepEqual([T.tool.off, T.tool.on], ['짝 지어 보기', '짝 지어 보기 끄기']);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(part('id="doors-tool"', 'id="pentogame-room"'), /id="doors-tool" class="btn wide" type="button" aria-pressed="false" hidden>짝 지어 보기</);
  // 누가 만질까요? 판에서는 찾은 문지기만 짝으로 묶는다(아직 찾지 않은 짝은 빈 자리)
  assert.match(code, /const keepers = round\.board\.kind === 'who' \? foundNow\(round\) : touchersOf\(round\.board, door\);/);
  // 글과 테두리(색만으로 알리지 않는다): 짝이 없는 문지기는 굵은 두 겹 테두리와 "짝이 없어요"
  assert.equal(T.pairs.alone, '짝이 없어요');
  assert.match(css, /\.dr-chip\.alone \{[^}]*border: 7px double/);
  assert.match(css, /\.dr-chip\.off \{[^}]*border-style: dashed/);
});

test('문지기가 걸어가는 모습은 CSS 움직임뿐이다(시계가 없다). "바로 보기"로 건너뛴다', () => {
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  assert.match(css, /\.dr-door\.dr-to-open \.dr-panel \{[^}]*animation: dr-opening [^;]*var\(--d\) backwards;/);
  assert.match(css, /\.dr-visitor \{[^}]*animation: dr-visit [^;]*var\(--d\) both;/);
  assert.match(html, /id="doors-skip" class="btn" type="button" hidden>바로 보기</);
  assert.match(code, /\$\('doors-skip'\)\.addEventListener\('click', skip\);/);
  // 열린 문과 닫힌 문은 모양으로도 다르다(문짝이 접히고 손잡이가 없어진다)
  assert.match(css, /\.dr-door\.open \.dr-panel \{[^}]*transform: scaleX\(0\.2\);/);
  assert.match(css, /\.dr-door\.covered \.dr-panel \{[^}]*repeating-linear-gradient/);
  assert.match(css, /\.dr-door\.marked \{[^}]*dashed/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['doors-title', 'home-doors-sample', 'home-doors-ask', 'home-doors-play', 'home-doors-pick', 'home-doors-make', 'home-doors-blank', 'doors-board', 'doors-count', 'doors-status', 'doors-skip', 'doors-pad', 'doors-walk-box', 'doors-keeper-line', 'doors-start', 'doors-send', 'doors-send-all', 'doors-odd-box', 'doors-check', 'doors-who-box', 'doors-who-line', 'doors-lock-box', 'doors-lock', 'doors-ask', 'doors-typed', 'doors-keys', 'doors-put', 'doors-pairs-box', 'doors-pairs-title', 'doors-pairs', 'doors-tool', 'make-doors']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="doors-title"', '</section>')).includes(T.home.ask.walk));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-doors-make" class="menu-item"/);
  const make = part('id="make-doors"', 'id="make-pentogame"');
  for (const id of ['doors-make-fewer', 'doors-make-count', 'doors-make-more', 'doors-make-fewer-ten', 'doors-make-more-ten', 'doors-make-keeps', 'doors-make-upto-box', 'doors-make-upto', 'doors-make-board', 'doors-make-solve', 'doors-make-result', 'doors-make-play']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /id="doors-make-solve"[^>]*>선생님, 보내 보세요</);
  assert.match(make, /id="doors-make-play"[^>]*>내가 해 볼래요</);
  assert.deepEqual([...part('id="doors-keys"', 'id="doors-put"').matchAll(/data-n="(\w+)"/g)].map((match) => match[1]), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'erase']);
  // 카드는 한 줄 세우기 다음이다
  assert.ok(html.indexOf('id="lineup-title"') < html.indexOf('id="doors-title"'));
  // 틀이 형식을 안다(한 줄 세우기 다음)
  assert.match(read('src/main.js'), /lineup: createLineup\(frame\), doors: createDoors\(frame\), /);
  assert.match(read('src/check-main.js'), /\['doors', '문지기와 문'\]/);
  assert.match(read('src/core/smaller.js'), /lineup: smallerLineup, doors: smallerDoors, /);
  assert.match(code, /smaller: \(round, turn\) => smallerDoors\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  // 그림 이름은 dr-로 시작하고, 다른 형식의 이름과 겹치지 않는다(처음 화면의 카드는 door로 시작한다)
  for (const name of new Set([...board.matchAll(/'(dr-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('dr-'));
  const before = read('src/app.css').replace(/\/\* ---- 문지기와 문[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.dr-/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 번갈아 놓기 게임/, ''), /\.dr-/);
});

test('화면: 문, 작은 문 칸, 문지기 칸, 직접 만들기의 문이 1180×820 화면에서 44픽셀을 넘는다(문 백 개까지)', () => {
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(이 형식은 2px씩)
  assert.match(css, /\.board-area:has\(> #doors-board:not\(\[hidden\]\)\) \{[^}]*padding: 2px;/);
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 2;
  const rule = (selector) => css.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))[1];
  const px = (body, name) => Number(body.match(new RegExp(`(?:^|\\s)${name}:\\s*(\\d+)px`))[1]);
  // 복도: 한 줄에 열 개, 사이 4px. 문의 높이는 44px 아래로 내려가지 않는다
  const corridor = rule('.dr-corridor');
  const [, rowGap, colGap] = corridor.match(/gap:\s*(\d+)px (\d+)px/);
  assert.ok((middle - 9 * Number(colGap)) / 10 >= 44, '복도의 문');
  assert.equal(px(rule('.dr-door'), 'min-height'), 44);
  // 문 서른 개(세 줄): 문 하나의 높이(위아래 여백과 테두리, 번호, 문틀, 금)가 판 자리에 들어간다. 판 자리의 높이는 1180×820에서 442px였다
  const door = 3 + 4 + 6 + 18 + 3 + px(rule('.dr-frame'), 'height') + 3 + 16;
  assert.ok(3 * door + 2 * Number(rowGap) <= 442, `문 서른 개 ${3 * door + 2 * Number(rowGap)}px`);
  assert.ok(Math.ceil(ROW_MAX / 10) === 3);
  // 작은 문 칸(문 백 개): 사이 3px, 열 줄. 자물쇠 판은 무르기와 처음으로를 감춰 판 자리가 530px이 된다
  const compact = rule('.dr-corridor.compact');
  const [, cRow, cCol] = compact.match(/gap:\s*(\d+)px (\d+)px/);
  assert.ok((middle - 9 * Number(cCol)) / 10 >= 44, '작은 문 칸의 너비');
  const cell = 1 + 2 + 4 + 18 + 1 + px(rule('.dr-corridor.compact .dr-frame'), 'height');
  assert.ok(cell >= 44, `작은 문 칸의 높이 ${cell}px`);
  assert.ok(10 * cell + 9 * Number(cRow) <= 530, `문 백 개 ${10 * cell + 9 * Number(cRow)}px`);
  assert.match(code, /const undoable = board\.kind !== 'lock';\s*\$\('undo'\)\.hidden = !undoable;\s*\$\('reset'\)\.hidden = !undoable;/);
  // 문지기 칸: 한 줄에 열 칸, 사이 4px, 높이 50px(문 50번까지 다섯 줄)
  assert.ok((middle - 9 * 4) / 10 >= 44);
  assert.match(rule('.dr-keepers'), /gap: 4px;/);
  assert.equal(px(rule('.dr-keeper'), 'min-height'), 50);
  assert.ok(Math.max(...WHO_SQUARE, ...WHO_OTHER) <= 50);
  // 직접 만들기: 규칙 글 아래라서 문 백 개면 굴린다. 굴림 막대(15px)가 있어도 문 칸은 44px을 넘는다
  assert.match(rule('.board-area.dr-make-area'), /overflow-y: auto;[^}]*padding: 2px;/);
  const makeMiddle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 2 - 15;
  assert.ok((makeMiddle - 9 * Number(cCol)) / 10 >= 44, '직접 만들기의 작은 문 칸');
  // 열린 문은 몇 개일까요? 판에서 문 서른 개보다 많은 판은 작은 문 칸이다
  assert.ok(LOCK_BOARDS.every((item) => item.n <= ROW_MAX || item.n >= 40));
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'doors', level: 1, seed: 1, custom: false, mode: 'walk', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'walked', correct: true, guess: null }], wrongCount: 0, seconds: 30, solution: { possible: true, count: 3, open: [1, 4, 9] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('doors');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /문지기와 문\(모두 임시\)/);
  assert.deepEqual(recommend([], 'doors'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'doors'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([], 'doors'), false);
  assert.equal(whyUnlocked([finished()], 'doors'), true);
  assert.match(code, /round\.wrongCount \+= 1;/);
});
