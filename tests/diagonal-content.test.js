// 대각선이 지나는 칸 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 센 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 수학의 이름(최대공약수)과 식은 "왜 그럴까?"의 끝 장에만. 화면 코드와 틀에 이 형식이 이어져 있는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/diagonal-ladder.js';
import { checkBoard } from '../src/core/diagonal.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteGcd, bruteWalk } from './helpers/brute-diagonal.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/diagonal.json'));
const html = read('index.html');
const code = read('src/formats/diagonal.js');
const board = read('src/ui/diagonal-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 12, f: 3, n: 18, no: '첫 ', face: '9×6', total: 9 };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'w', 'h', 'line', 'cells', 'cross', 'hits', 'joins', 'table', 'formula'];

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
const pad = part('id="diagonal-pad"', '접히는 모양 가리기: 판의 종류마다');
const own = [part('id="diagonal-title"', 'id="make-title"'), part('id="diagonal-points"', 'id="why"'), part('id="diagonal-board"', 'board-foot'), part('id="diagonal-count"', '접히는 모양 가리기: 할 일 한 줄'), pad, part('id="make-diagonal"', '<script')]
  .map(visibleText)
  .join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 마지막 "왜 그럴까?" 장과 그 표의 머리말(수학의 이름을 붙이는 곳) */
const naming = (path) => path.startsWith(`why[${T.why.length - 1}]`) || path.startsWith('whyTable');

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '대각선이 지나는 칸');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['선 긋고 세기', '꼭짓점을 지나는 판', '표 만들기', '큰 판 맞히기', '같은 수 찾기', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'points', 'same', 'table', 'tap']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['guess', 'lock', 'made', 'same', 'table', 'tap']);
  assert.deepEqual(Object.keys(T.rules).sort(), ['guess', 'lock', 'same', 'table', 'tap']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 받지 않은 칸과 열리지 않은 자물쇠에는 사실 하나만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  // 선이 지나지 않는 칸: 꼭짓점만 스치는 칸과 선이 닿지 않는 칸
  assert.equal(T.status.corner, '그 칸은 선이 꼭짓점만 스쳐요');
  assert.equal(T.status.away, '그 칸에는 선이 지나지 않아요');
  assert.match(code, /const fact = cellFact\(size\.w, size\.h, cell\);/);
  assert.match(code, /flash = T\.status\[fact\];/);
  // 자물쇠: 넣은 수보다 많은지 적은지만
  assert.equal(fill(T.play.more, { n: 15 }), '선이 지나는 칸은 15칸보다 많아요.');
  assert.equal(fill(T.play.fewer, { n: 30 }), '선이 지나는 칸은 30칸보다 적어요.');
  assert.match(code, /frame\.say\(fill\(T\.play\[value < truth \? 'more' : 'fewer'\], \{ n: value \}\)\);/);
  // 같은 수 찾기: 다른 판의 수나 빠진 판의 수만(어느 판인지는 말하지 않는다)
  assert.equal(fill(T.play['same-wrong'], { n: 1 }), '고른 판 가운데 1개는 지나는 칸 수가 달라요.');
  // 칸 누르기 판은 다 칠해야 끝나고, 자물쇠는 맞는 수에서만 열리고, 같은 수 찾기는 꼭 같게 골라야 끝난다
  assert.match(code, /if \(allFound\(size, marks\)\) \{/);
  assert.match(code, /const correct = value === truth;/);
  assert.match(code, /const correct = wrong\.length === 0 && missing\.length === 0;/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 3);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 칠한 칸의 수와 판의 크기만 적는다. 무른 수나 해 본 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|moveCount|offCount|earlyCount|tryCount|pointsCount/, line.trim());
  const count = part('id="diagonal-count"', '접히는 모양 가리기: 할 일 한 줄');
  assert.equal([...count.matchAll(/<strong/g)].length, 1);
  assert.match(visibleText(count), /칠한 칸\s+0\s+칸/);
});

test('짐작은 맞다 틀리다 하지 않고 적어 두기만 한다. 끝난 뒤에 센 수와 나란히 말한다', () => {
  assert.equal(T.play.guessed, '짐작을 적어 두었어요. 이제 대각선을 그어 볼까요?');
  assert.match(code, /round\.guess = value;\n\s*frame\.note\('guess', \{ value \}\);/);
  assert.equal(fill(T.status['row-guess'], { face: '9×6', k: 14, n: 12 }), '9×6 판은 짐작 14칸, 센 것 12칸이에요');
  assert.equal(fill(T.right['table-guess'], { face: '9×6', k: 14, n: 12 }), '9×6 판은 짐작 14칸, 센 것 12칸이었어요.');
  // 다음 크기로는 아이가 누를 때만 간다(스스로 넘어가지 않는다)
  assert.match(code, /\$\('diagonal-next'\)\.addEventListener\('click', nextStep\);/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이고, 꼭짓점만 스치면 세지 않는다는 약속을 늘 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, text] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(fill(text, { n: 12, k: 8 })) <= 3, key);
    assert.match(text, /꼭짓점만 스치면 세지 않아요\./, key);
  }
  assert.equal(T.rules.tap, '대각선을 긋고, 선이 지나는 칸을 모두 눌러요. 선이 칸 안을 지나야 세어요. 꼭짓점만 스치면 세지 않아요.');
  // 규칙 글은 왼쪽 칸 맨 위에 있다. 오른쪽 칸에 같은 말을 또 적지 않는다
  assert.doesNotMatch(visibleText(pad), /꼭짓점만 스치면/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 60);
  const mine = guides[59];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^가로와 세로를 정하면 선생님이 대각선을 긋고 지나는 칸을 세어요\./);
  assert.match(mine, /지나는 칸이 꼭 10칸인 판을 몇 가지나 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|늘 |\d|공약수|최대|더하|빼|[×+−]|식/, hint);
    }
  }
  // 더 줄일 수 없는 3×2 판이 나오는 칸 누르기 판과 직접 만든 판의 힌트 1은 "더 작은 판"이 아니다
  for (const key of ['tap', 'made']) assert.doesNotMatch(T.hints[key][0], /더 작은 판/);
  assert.match(code, /return T\.hints\[board\.kind === 'tap' \? \(board\.guess \? 'guess' : 'tap'\) : board\.kind\];/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.labels.cell, { no: '첫 ', k: 2, face: T.labels.faces.marked }), '위에서 첫 번째 줄, 왼쪽에서 2번째 칸, 칠한 칸');
  assert.equal(fill(T.size, { n: 9, k: 6 }), '9×6');
  assert.equal(fill(T.whyTable.formula, { n: 9, k: 6, f: 3 }), '9 + 6 − 3');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), ...['tap', 'table', 'same'].map((key) => T.solution[key]), ...['intro', 'result', 'changed', 'keep-not-yet'].map((key) => T.make[key]), T.lock.opened, ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const text of [T.solution.note, T.solution['note-hits'], T.lock.guess, T.lock.ask]) assert.match(text, /요[?]?$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(최대공약수)과 식은 "왜 그럴까?"의 끝 장에서만 말한다. 규칙 글, 힌트, 판, 앞의 장에는 없다', () => {
  for (const [path, text] of strings) {
    if (naming(path)) continue;
    assert.doesNotMatch(text, /공약수|최대|배수|약수|공식/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /공약수|최대|배수|약수/);
  assert.doesNotMatch(visibleText(html), /공약수/);
  const last = T.why.at(-1);
  assert.match(last.say, /핀에 실 감기와 낼 수 없는 금액에서 본 최대공약수예요\./);
  assert.match(last.say, /선이 지나는 칸은 가로 \+ 세로 − 최대공약수예요\.$/);
  // 식의 표는 끝 장에만 있다. 화면 코드도 식은 그 표에서만 만든다
  assert.equal(T.why.filter((slide) => slide.figures.some((item) => item.formula)).length, 1);
  assert.ok(last.figures.some((item) => item.formula && item.table));
  assert.deepEqual([...code.matchAll(/T\.whyTable\.(\w+)/g)].map((match) => match[1]), ['head', 'formula']);
  // 함께 나누어떨어지게 하는 가장 큰 수라는 풀이도 끝 장에서 처음 말한다
  for (const [path, text] of strings) if (!naming(path)) assert.doesNotMatch(text, /함께 나누어떨어지게/, path);
});

/** 그림 아래 글에서 크기와 수를 읽는다 */
const noteNumbers = (note) => {
  const [, w, h, n] = note.match(/^(\d+)×(\d+) 판(?:, (\d+)칸)?/) ?? [];
  return { w: Number(w), h: Number(h), n: Number(n) };
};

test('"왜 그럴까?": 4×2에서 짐작이 깨진다 → 금을 넘을 때마다 새 칸 → 꼭짓점에서는 한 번 → 작은 판이 이어진 모양 → 이름과 식(선을 따라가며 센 다른 방법으로 다시 센다)', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 3×2와 4×3은 가로 + 세로 − 1이고, 4×2는 그보다 하나 적은 4칸이다
  for (const item of first.figures) {
    const { w, h, n } = noteNumbers(item.note);
    assert.deepEqual([w, h], [item.w, item.h]);
    assert.equal(bruteWalk(w, h).count, n, item.note);
  }
  assert.equal(bruteWalk(3, 2).count, 3 + 2 - 1);
  assert.equal(bruteWalk(4, 3).count, 4 + 3 - 1);
  assert.equal(bruteWalk(4, 2).count, 4 + 2 - 2);
  assert.match(first.say, /그런데 4×2는 5칸이 아니라 4칸이었어요\./);
  assert.match(first.say, /어, 선이 가운데 꼭짓점을 지나가네요\.$/);
  // 둘째 장: 4×3 판은 세로 금 3개와 가로 금 2개, 처음 칸 하나와 더해 6칸(꼭짓점이 없다)
  const four = bruteWalk(4, 3);
  assert.deepEqual([four.vertical, four.horizontal, four.hits.length, four.count], [3, 2, 0, 6]);
  assert.match(second.say, /세로 금 3개와 가로 금 2개를 넘어요\./);
  assert.match(second.say, /처음 칸 하나에 넘은 금 5개를 더하면 6칸이에요\.$/);
  assert.deepEqual([second.figures[0].w, second.figures[0].h, second.figures[0].cross], [4, 3, true]);
  // 셋째 장: 4×2 판은 세로 금 3개와 가로 금 1개, 가운데 꼭짓점 1곳에서 함께 넘어 4칸
  const two = bruteWalk(4, 2);
  assert.deepEqual([two.vertical, two.horizontal, two.hits, two.count], [3, 1, [[2, 1]], 1 + 3 + 1 - 1]);
  assert.match(third.say, /세로 금 3개와 가로 금 1개를 넘지만/);
  assert.match(third.say, /그래서 1 \+ 3 \+ 1 − 1 = 4칸이에요\.$/);
  // 넷째 장: 6×4는 3×2가 두 번, 9×6은 세 번 이어지고 꼭짓점은 이어지는 곳마다 하나
  assert.match(fourth.say, /6×4 판은 3×2 판이 두 번, 9×6 판은 3×2 판이 세 번 이어진 모양이에요\./);
  for (const item of fourth.figures) {
    const { w, h } = noteNumbers(item.note);
    const [, spots] = item.note.match(/꼭짓점 (\d+)곳/);
    assert.equal(bruteWalk(w, h).hits.length, Number(spots), item.note);
    assert.equal(bruteGcd(w, h), Number(spots) + 1, item.note);
    assert.equal(bruteWalk(w, h).count, bruteGcd(w, h) * bruteWalk(3, 2).count, item.note);
  }
  // 끝 장의 표: 식으로 구한 수와 선을 따라가며 센 수가 같다
  const table = fifth.figures[0].table;
  for (const [w, h] of table) assert.equal(w + h - bruteGcd(w, h), bruteWalk(w, h).count, `${w}×${h}`);
  assert.deepEqual(T.whyTable.head, ['가로', '세로', '최대공약수', '식', '지나는 칸']);
});

test('풀이와 직접 만들기: 지나는 칸을 칠하고 꼭짓점을 찍는다. 같은 수 찾기는 같은 수인 판에 굵은 테두리', () => {
  assert.equal(fill(T.solution.tap, { n: 4 }), '선이 지나는 칸은 4칸이에요.');
  assert.equal(fill(T.solution['note-hits'], { face: '4×2', n: 4, k: 1 }), '4×2 판, 4칸, 꼭짓점 1곳이에요');
  assert.match(code, /const answerView = \(w, h\) => \(\{ w, h, line: true, marks: sizeOnce\(w, h\)\.cells, hits: hitsOf\(w, h\) \}\);/);
  assert.match(code, /made = \{ line: `\$\{fill\(T\.make\.result, \{ n \}\)\} \$\{hitsLine\(hits\)\}` \};/);
  const make = part('id="make-diagonal"', '<script');
  for (const id of ['diagonal-make-w-fewer', 'diagonal-make-w', 'diagonal-make-w-more', 'diagonal-make-h-fewer', 'diagonal-make-h', 'diagonal-make-h-more', 'diagonal-make-board', 'diagonal-make-solve', 'diagonal-make-result', 'diagonal-make-play']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.match(make, /id="diagonal-make-solve"[^>]*>선생님, 그어 보세요</);
  assert.match(make, /id="diagonal-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.doesNotMatch(code, /bestOf/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['diagonal-title', 'home-diagonal-sample', 'home-diagonal-ask', 'home-diagonal-play', 'home-diagonal-pick', 'home-diagonal-make', 'home-diagonal-blank', 'diagonal-board', 'diagonal-count', 'diagonal-status', 'diagonal-marked-line', 'diagonal-marked', 'diagonal-size', 'diagonal-pad', 'diagonal-lock-box', 'diagonal-lock', 'diagonal-ask', 'diagonal-typed', 'diagonal-keys', 'diagonal-put', 'diagonal-draw-box', 'diagonal-guess-line', 'diagonal-draw', 'diagonal-next', 'diagonal-table-box', 'diagonal-table', 'diagonal-same-box', 'diagonal-check', 'diagonal-points', 'make-diagonal']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="diagonal-title"', '</section>')).includes(T.home.ask.tap));
  assert.ok(visibleText(part('id="diagonal-title"', '</section>')).includes(T.title));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-diagonal-make" class="menu-item"/);
  assert.match(pad, /id="diagonal-draw"[^>]*>대각선 긋기</);
  assert.match(pad, /id="diagonal-next"[^>]*hidden>다음 크기로</);
  assert.match(pad, /id="diagonal-check"[^>]*>다 골랐어요</);
  assert.equal(T.buttons.draw, '대각선 긋기');
  assert.match(part('id="diagonal-points"', 'id="why"'), /aria-pressed="false" hidden>꼭짓점 지나는 곳 보기</);
  assert.equal(T.tool.off, '꼭짓점 지나는 곳 보기');
  // 카드는 짝수 화단 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="flowerbed-title"') < html.indexOf('id="diagonal-title"'));
  assert.ok(html.indexOf('id="diagonal-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 짝수 화단 다음)
  assert.match(read('src/main.js'), /flowerbed: createFlowerbed\(frame\), diagonal: createDiagonal\(frame\) \};/);
  assert.match(read('src/check-main.js'), /\['diagonal', '대각선이 지나는 칸'\]/);
  assert.match(read('src/core/smaller.js'), /flowerbed: smallerFlowerbed, diagonal: smallerDiagonal \};/);
  assert.match(code, /smaller: \(round, turn\) => smallerDiagonal\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.match(code, /ruleAside: true,/);
  // 타이머가 없다(선이 그려지는 움직임은 css가 맡는다)
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 도구를 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.pointsShown \? 1 : 0\),/);
});

test('화면: 칠한 칸, 꼭짓점, 금을 넘는 곳, 받지 않은 칸, 고른 판은 색만이 아니라 모양으로도 보인다. 선이 그려지는 움직임은 0.5초 안이다', () => {
  assert.match(board, /'dx-paint'/);
  assert.match(board, /'dx-hit-ring'/);
  assert.match(board, /'dx-hit-dot'/);
  assert.match(css, /\.dx-refused \{[^}]*stroke-dasharray/);
  assert.match(css, /\.dx-join \{[^}]*stroke-dasharray/);
  assert.match(css, /\.dx-option\.on \{[^}]*border: 5px solid/);
  assert.match(css, /\.dx-option\.on \.dx-tick \{\s*display: block;/);
  assert.match(css, /\.dx-option\.target \{[^}]*dashed/);
  const [, seconds] = css.match(/\.dx-line\.fresh \{[^}]*animation: dx-draw ([\d.]+)s/);
  assert.ok(Number(seconds) <= 0.5);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.dx-line\.fresh \{\s*animation: none;/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'diagonal', level: 1, seed: 1, custom: false, mode: 'tap', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done', correct: true, guess: null }], wrongCount: 0, moveCount: 5, seconds: 30, solution: { possible: true, count: 4, hits: 0, steps: null, answer: null }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('diagonal');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /대각선이 지나는 칸\(모두 임시\)/);
  assert.deepEqual(recommend([], 'diagonal'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'diagonal'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([], 'diagonal'), false);
  assert.equal(whyUnlocked([finished()], 'diagonal'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'diagonal'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
});
