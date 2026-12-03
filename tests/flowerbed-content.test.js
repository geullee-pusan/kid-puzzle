// 짝수 화단 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 센 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다, 이름은 "왜 그럴까?"의 끝 장에만.
// 화면 코드와 틀에 이 형식이 이어져 있는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/flowerbed-ladder.js';
import { MAX_SIDE, checkBoard } from '../src/core/flowerbed.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteCounts } from './helpers/brute-flowerbed.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/flowerbed.json'));
const html = read('index.html');
const code = read('src/formats/flowerbed.js');
const board = read('src/ui/flowerbed-board.js');
const css = read('src/app.css');

const VALUES = { k: 8, f: 3, n: 14, no: '첫 ', face: '2, 2, 2, 2', total: 9 };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'rows', 'ring', 'markEmpty', 'level'];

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
const pad = part('id="flowerbed-pad"', 'id="diagonal-pad"');
const own = [part('id="flowerbed-title"', 'id="diagonal-title"'), part('id="flowerbed-sum"', 'id="diagonal-points"'), part('id="flowerbed-board"', 'id="diagonal-board"'), part('id="flowerbed-count"', 'id="diagonal-count"'), pad, part('id="make-flowerbed"', 'id="make-diagonal"')]
  .map(visibleText)
  .join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '짝수 화단');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['꽃 심기', '될까요, 안 될까요?', '두 송이와 많은 꽃', '돌이 있는 화단', '몇 송이까지 될까요?', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  // 처음 화면의 물음은 판의 종류마다, 힌트는 판의 종류마다(두 송이 판과 직접 만든 판도) 있다
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['many', 'odd', 'plant', 'range', 'stones']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['made', 'many', 'odd', 'plant', 'range', 'stones', 'two']);
  assert.deepEqual(Object.keys(T.reasons).sort(), ['cols', 'empties', 'odd', 'rows', 'tried', 'two']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"에는 되는 판이라는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.match(T.play['possible-press'], /^이 화단에는 꽃 \{n\}송이를 심을 수 있어요\./);
  assert.match(T.play['possible-press-untried'], /^이 화단에는 꽃 \{n\}송이를 심을 수 있어요\./);
  assert.match(code, /frame\.say\(fill\(round\.moveCount === 0 \? T\.play\['possible-press-untried'\] : T\.play\['possible-press'\], \{ n: round\.board\.goal \}\)\);/);
  // 되는 판은 실제로 심어야 끝난다. "불가능해요"로는 안 되는 판만, "다 골랐어요"로는 가위표가 모두 안 되는 수일 때만 끝난다
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.match(code, /if \(!isRange\(round\) && even && flowers\.length === board\.goal\) \{/);
  assert.match(code, /const slips = round\.marks\.filter\(\(n\) => solution\.yes\.includes\(n\)\);/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 3);
  // 가위표를 한 되는 수는 어느 수인지 말하지 않고 개수만 말한다
  assert.equal(fill(T.play['check-some'], { n: 1 }), '안 된다고 고른 수 가운데 1개는 심을 수 있는 수예요. 그 수를 골라 심어 볼 수 있어요.');
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 심은 꽃, 심을 꽃, 더한 식만 적는다. 무른 수나 해 본 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|moveCount|impossibleCount|sumCount|checkCount/, line.trim());
  const count = part('id="flowerbed-count"', 'id="diagonal-count"');
  assert.equal([...count.matchAll(/<strong/g)].length, 2);
  assert.match(visibleText(count), /심은 꽃\s+0\s+송이/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 1단계만 0송이도 짝수라고 덧붙이고 "불가능해요" 단추가 없다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${fill(T.rules.goal, { n: 4 })} ${ask}`) <= 3);
  assert.ok(sentenceCount(T.rules.range) <= 3);
  assert.equal(`${fill(T.rules.goal, { n: 4 })} ${T.asks.plant}`, '칸을 누르면 꽃을 심고, 다시 누르면 뽑아요. 꽃을 꼭 4송이 심어서 가로줄도 세로줄도 모두 짝수 송이가 되게 해요. 꽃이 없는 줄은 0송이라서 짝수예요.');
  assert.match(code, /ruleLine: \(round\) => \(isRange\(round\) \? T\.rules\.range : `\$\{fill\(T\.rules\.goal, \{ n: round\.board\.goal \}\)\} \$\{T\.asks\[hasImpossible\(round\) \? 'maybe' : 'plant'\]\}`\),/);
  assert.match(code, /const hasImpossible = \(round\) => round\.mode !== 'plant' && !isRange\(round\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 102);
  assert.ok(sentenceCount(guides[58]) <= 3, guides[58]);
  assert.match(guides[58], /^칸을 누르면 돌을 놓고, 다시 누르면 치워요\./);
  assert.match(guides[58], /돌 때문에만 안 되는 화단을 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|늘 |\d|홀수|짝수|두 번 세기|겹쳐/, hint);
    }
  }
  // 3×3 화단(더 작은 판이 없을 수 있다)이 나오는 1단계, 두 송이 판, "몇 송이까지" 판의 힌트 1은 "더 작은 판"이 아니다
  for (const key of ['plant', 'two', 'range', 'made']) assert.doesNotMatch(T.hints[key][0], /더 작은 판/);
  assert.match(code, /hints: \(round\) => T\.hints\[round\.board\.goal === 2 \? 'two' : round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 까닭의 말은 판에서 센 수를 쓴다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.labels.cell, { no: '첫 ', k: 2, face: T.faces.flower }), '위에서 첫 번째 줄, 왼쪽에서 2번째 칸, 꽃');
  assert.equal(fill(T.reasons.cols, { face: '2, 2, 2, 2', k: 8 }), '세로줄마다 많아야 2, 2, 2, 2송이라서, 모두 더해도 8송이예요.');
  assert.equal(fill(T.status.sum, { face: '2 + 0 + 2', n: 4 }), '가로줄마다 더하면 2 + 0 + 2 = 4송이예요');
  assert.match(code, /if \(reason === 'rows'\) return fill\(T\.reasons\.rows, \{ face: caps\.rows\.join\(', '\), k: caps\.rowSum \}\);/);
  assert.match(code, /if \(reason === 'cols'\) return fill\(T\.reasons\.cols, \{ face: caps\.cols\.join\(', '\), k: caps\.colSum \}\);/);
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다. index.html에는 홀수, 짝수가 없다(이름과 수 표의 뜻은 대본에서 채운다)', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속/);
  assert.doesNotMatch(visibleText(html), /홀수|짝수/);
  assert.match(part('id="flowerbed-title"', '</section>'), /<h2 id="flowerbed-title"><\/h2>/);
  assert.match(code, /\$\('flowerbed-title'\)\.textContent = T\.title;/);
  assert.match(code, /\$\('home-flowerbed-name'\)\.textContent = T\.title;/);
  assert.match(code, /\$\('flowerbed-legend'\)\.textContent = T\.legend;/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.rules.goal, T.rules.range, ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.reasons), ...Object.values(T.right), T.legend, T.solution.possible, T.solution.impossible, T.solution.range, ...['intro', 'possible', 'impossible', 'keep-not-yet'].map((key) => T.make[key]), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(text)) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const text of [T.make.picture, T.solution.note, T.solution.bed]) assert.match(text, /요$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

/** 그림 판(줄마다 한 글)에서 줄마다 꽃을 센다(풀이 프로그램과 따로) */
const rowsOfBed = (rows) => rows.map((row) => [...row].filter((ch) => ch === '*').length);
const colsOfBed = (rows) => [...rows[0]].map((_, c) => rows.filter((row) => row[c] === '*').length);
const flowerCount = (rows) => rows.join('').split('*').length - 1;
const oddLines = (rows) => [...rowsOfBed(rows), ...colsOfBed(rows)].filter((n) => n % 2 === 1).length;
const ones = (list) => list.filter((n) => n === 1).length;

test('"왜 그럴까?": 다섯 송이에서 막힌다 → 줄의 수를 더하면 꽃의 수 → 두 송이 → 한 줄에 들어갈 수 있는 수와 14송이 → 두 번 세기(이름은 끝 장에만)', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 4송이는 모든 줄이 짝수, 한 송이를 더 심은 5송이는 홀수인 줄이 2개. 3×3에 5송이는 아무리 해도 안 된다
  assert.deepEqual(first.figures.map((item) => [flowerCount(item.rows), oddLines(item.rows)]), [[4, 0], [5, 2], [5, 2]]);
  first.figures.forEach((item) => assert.match(item.note, new RegExp(`^${flowerCount(item.rows)}송이, `)));
  assert.match(first.figures[0].note, /네모 표가 없어요$/);
  for (const item of first.figures.slice(1)) assert.match(item.note, new RegExp(`네모 표가 ${oddLines(item.rows)}개예요$`));
  assert.equal(bruteCounts(3, 3)[5], false);
  assert.match(first.say, /어, 홀수인 줄이 꼭 남네요\.$/);
  // 둘째 장: 가로줄 끝의 수를 더한 식이 꽃의 수와 같다
  for (const item of [...second.figures, fifth.figures[0]]) {
    assert.equal(item.ring, 'rows');
    const counts = rowsOfBed(item.rows);
    assert.match(item.note, new RegExp(`${counts.join(' \\+ ')} = ${flowerCount(item.rows)}송이예요$`));
  }
  assert.equal(oddLines(second.figures[0].rows), 0);
  assert.ok(rowsOfBed(second.figures[1].rows).some((n) => n % 2 === 1));
  // 셋째 장: 두 송이. 같은 가로줄이면 세로줄 두 줄이, 같은 세로줄이면 가로줄 두 줄이, 따로면 네 줄이 1송이
  const [sameRow, sameCol, apart] = third.figures.map((item) => item.rows);
  assert.deepEqual([flowerCount(sameRow), ones(rowsOfBed(sameRow)), ones(colsOfBed(sameRow))], [2, 0, 2]);
  assert.deepEqual([flowerCount(sameCol), ones(rowsOfBed(sameCol)), ones(colsOfBed(sameCol))], [2, 2, 0]);
  assert.deepEqual([flowerCount(apart), ones(rowsOfBed(apart)) + ones(colsOfBed(apart))], [2, 4]);
  for (const [w, h] of [[3, 3], [4, 4], [3, 5]]) assert.equal(bruteCounts(w, h)[2], false);
  // 넷째 장: 3×3은 6송이까지(7, 8, 9송이는 안 된다), 4×4는 16송이를 채울 수 있고 14송이는 안 된다
  const [six, full, fourteen] = fourth.figures.map((item) => item.rows);
  assert.deepEqual([flowerCount(six), oddLines(six), flowerCount(full), oddLines(full), flowerCount(fourteen)], [6, 0, 16, 0, 14]);
  assert.ok(oddLines(fourteen) > 0);
  assert.equal(fourth.figures[2].markEmpty, true);
  const three = bruteCounts(3, 3);
  assert.deepEqual([three[6], three[7], three[8], three[9]], [true, false, false, false]);
  const four = bruteCounts(4, 4);
  assert.deepEqual([four[14], four[16]], [false, true]);
  // 다섯째 장: 같은 화단을 가로줄로 세어도 세로줄로 세어도 같은 수. 이름은 여기서만 말한다
  assert.deepEqual(fifth.figures[0].rows, fifth.figures[1].rows);
  assert.equal(fifth.figures[1].ring, 'cols');
  assert.match(fifth.figures[1].note, new RegExp(`${colsOfBed(fifth.figures[1].rows).join(' \\+ ')} = ${flowerCount(fifth.figures[1].rows)}송이예요$`));
  assert.match(fifth.say, /수학에서는 두 번 세기라고 불러요\./);
  for (const [path, text] of strings) if (!path.startsWith('why[4]')) assert.doesNotMatch(text, /두 번 세기/, path);
  assert.doesNotMatch(own, /두 번 세기/);
});

test('풀이와 직접 만들기: 되는 판은 한 가지 심는 법, 안 되는 판은 까닭, "몇 송이까지" 판은 되는 수마다 한 가지를 보인다', () => {
  assert.equal(fill(T.solution.possible, { n: 6 }), '꽃 6송이를 이렇게 심으면 줄마다 짝수 송이예요. 한 가지 방법을 보여 줄게요.');
  assert.equal(fill(T.make.impossible, { n: 7 }), '이 화단에는 꽃 7송이를 심을 수 없어요.');
  assert.match(code, /made = \{ line: `\$\{fill\(T\.make\.impossible, \{ n: board\.goal \}\)\} \$\{reasonLine\(board, result\.reason\)\}`, node: null, flowers: \[\] \};/);
  assert.match(code, /const cards = solution\.yes\.filter\(\(n\) => n > 0\)\.map\(\(n\) => boardCard\(\{ \.\.\.bed, flowers: ways\[n\] \}, fill\(T\.solution\.note, \{ n \}\)\)\);/);
  // 꽃의 수가 없는 판은 해 보거나 공책에 남길 것이 없다
  assert.match(code, /if \(!draft \|\| draft\.goal === null \|\| draft\.goal < 1\) return null;/);
  const make = part('id="make-flowerbed"', 'id="make-diagonal"');
  for (const id of ['flowerbed-make-w-fewer', 'flowerbed-make-w', 'flowerbed-make-w-more', 'flowerbed-make-h-fewer', 'flowerbed-make-h', 'flowerbed-make-h-more', 'flowerbed-make-n-fewer', 'flowerbed-make-n', 'flowerbed-make-n-more', 'flowerbed-make-clear', 'flowerbed-make-board', 'flowerbed-make-solve', 'flowerbed-make-result', 'flowerbed-make-play', 'flowerbed-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.match(make, /id="flowerbed-make-solve"[^>]*>선생님, 풀어 보세요</);
  assert.match(make, /id="flowerbed-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.doesNotMatch(code, /bestOf/);
  assert.equal(MAX_SIDE, 6);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['home-flowerbed-sample', 'home-flowerbed-ask', 'home-flowerbed-play', 'home-flowerbed-pick', 'home-flowerbed-make', 'home-flowerbed-blank', 'home-flowerbed-name', 'flowerbed-board', 'flowerbed-count', 'flowerbed-status', 'flowerbed-planted', 'flowerbed-goal-line', 'flowerbed-goal', 'flowerbed-sum-line', 'flowerbed-pad', 'flowerbed-legend', 'flowerbed-range', 'flowerbed-strip', 'flowerbed-check', 'flowerbed-maybe', 'flowerbed-impossible', 'flowerbed-sum', 'make-flowerbed']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="flowerbed-title"', '</section>')).includes(T.home.ask.plant));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-flowerbed-make" class="menu-item"/);
  assert.match(pad, /id="flowerbed-impossible"[^>]*>불가능해요</);
  assert.match(pad, /id="flowerbed-check"[^>]*disabled>다 골랐어요</);
  assert.match(part('id="flowerbed-sum"', 'id="diagonal-points"'), /aria-pressed="false" hidden>줄마다 더해 보기</);
  assert.equal(T.tool.off, '줄마다 더해 보기');
  // 카드는 원 위 점 잇기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="chords-title"') < html.indexOf('id="flowerbed-title"'));
  assert.ok(html.indexOf('id="flowerbed-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(원 위 점 잇기 다음)
  assert.match(read('src/main.js'), /chords: createChords\(frame\), flowerbed: createFlowerbed\(frame\), /);
  assert.match(read('src/check-main.js'), /\['flowerbed', '짝수 화단'\]/);
  assert.match(read('src/core/smaller.js'), /chords: smallerChords, flowerbed: smallerFlowerbed, /);
  assert.match(code, /smaller: \(round, turn\) => smallerFlowerbed\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  // 무르기와 되돌리기가 있다. 판이 정사각형에 가까워 규칙 글은 왼쪽 칸에 둔다
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.match(code, /ruleAside: true,/);
  // 타이머가 없다(심는 움직임은 css가 맡는다)
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 도구를 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.sumShown \? 1 : 0\),/);
});

test('화면: 가장 큰 6×6 화단에서도 칸이 44픽셀보다 크고, 띠의 수 단추도 44픽셀보다 크다. 꽃, 돌, 수 표의 홀짝은 색만이 아니라 모양으로도 보인다', () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const unit = Number(board.match(/const UNIT = (\d+);/)[1]);
  const lane = Number(board.match(/const LANE = (\d+);/)[1]);
  const edge = Number(board.match(/const EDGE = (\d+);/)[1]);
  // 판 칸은 1180×820 화면에서 높이 430픽셀쯤이다(규칙 글이 왼쪽 칸에 있다). 380픽셀로 잡아도 가장 큰 6×6 화단(수 표 자리 포함)에서
  const px = 380 / (MAX_SIDE * unit + lane + 2 * edge);
  assert.ok(unit * px >= 44, `칸 ${unit * px}`);
  // 띠의 단추는 한 줄에 여섯, 너비 48픽셀, 높이 56픽셀
  assert.match(plain, /\.fb-strip \{[^}]*grid-template-columns: repeat\(6, minmax\(0, 48px\)\)/);
  assert.match(plain, /\.fb-num \{[^}]*min-height: 56px/);
  // 짝수 줄은 빈 동그라미, 홀수 줄은 찬 네모
  assert.match(board, /if \(odd\) group\.append\(make\('rect', \{ x: cx - 28, y: cy - 28, width: 56, height: 56, rx: 6 \}, 'fb-tally-box'\)\);\s*else group\.append\(make\('circle', \{ cx, cy, r: 28 \}, 'fb-tally-box'\)\);/);
  assert.match(plain, /\.fb-tally\.even \.fb-tally-box \{[^}]*fill: #ffffff;/);
  assert.match(plain, /\.fb-tally\.odd \.fb-tally-box \{[^}]*fill: var\(--ink\);/);
  // 꽃은 꽃잎 다섯 장, 돌은 모난 덩이와 금, 띠의 가위표는 빗금과 굵은 테두리, 테두리 표시는 점선
  assert.match(board, /for \(let i = 0; i < 5; i\+\+\)/);
  assert.match(board, /'fb-crack'/);
  assert.match(plain, /\.fb-num\.no \{[^}]*repeating-linear-gradient/);
  assert.match(plain, /\.fb-ring \{[^}]*stroke-dasharray/);
  assert.match(plain, /\.fb-mark \{[^}]*stroke-dasharray/);
  const [, seconds] = plain.match(/\.fb-pop \{[^}]*animation: fb-pop ([\d.]+)s/);
  assert.ok(Number(seconds) <= 0.4);
  assert.match(plain, /@media \(prefers-reduced-motion: reduce\) \{\s*\.fb-pop \{\s*animation: none;/);
  assert.equal(T.legend, '줄 끝의 수가 빈 동그라미 안에 있으면 짝수, 까만 네모 안에 있으면 홀수예요.');
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'flowerbed', level: 1, seed: 1, custom: false, mode: 'plant', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done', correct: true, guess: null }], wrongCount: 0, moveCount: 4, seconds: 30, solution: { possible: true, reason: null, cells: [0, 1, 3, 4], yes: null }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('flowerbed');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.match(read('src/core/level.js'), /짝수 화단\(모두 임시\)/);
  assert.deepEqual(recommend([], 'flowerbed'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'flowerbed'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'flowerbed').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'flowerbed'), false);
  const met = finished({ id: 3, level: 2, seed: 2, mode: 'odd', answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, reason: 'odd', cells: [], yes: null } });
  assert.equal(whyUnlocked([met], 'flowerbed'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'flowerbed'), false);
  // "몇 송이까지" 판은 되는지 안 되는지를 묻지 않아서(possible이 null) "왜 그럴까?"를 열지 않는다
  assert.equal(whyUnlocked([finished({ id: 4, level: 5, mode: 'range', solution: { possible: null, reason: null, cells: [], yes: [0, 4, 6] } })], 'flowerbed'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, reason: solution\.reason, cells: solution\.cells, yes: solution\.yes \?\? null \},/);
});
