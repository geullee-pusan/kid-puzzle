// 제 몸에 닿지 않는 가장 긴 뱀 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(두 칸씩 두 줄인 네모에는 세 칸까지만)은 "왜 그럴까?"에서만, 이름(유도 경로)과 짧은 식은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/snake-ladder.js';
import { MAX_SIDE, STRIP_MAX } from '../src/core/snake.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteLongest, bruteNext, bruteTouched, bruteValid, open } from './helpers/brute-snake.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/snake.json'));
const html = read('index.html');
const code = read('src/formats/snake.js');
const board = read('src/ui/snake-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 7, f: 3, n: 5, no: 3, total: 10, face: '', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'w', 'h', 'path', 'touched', 'refused', 'touching', 'blocks', 'table'];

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
const pad = part('id="snake-pad"', 'id="piles-pad"');
const foot = part('id="snake-count"', 'id="piles-count"');
const own = [part('id="snake-title"', 'id="piles-title"'), part('id="snake-tool"', 'id="piles-tool"'), part('id="snake-board"', 'id="piles-board"'), foot, pad, part('id="make-snake"', 'id="make-piles"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const plain = (w, h) => ({ w, h, rocks: [], start: null, strip: false });

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '제 몸에 닿지 않는 가장 긴 뱀');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['뱀 그려 보기', '출발 칸이 정해진 판', '줄 판의 규칙', '돌이 있는 판', '큰 판', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'free', 'rocks', 'start', 'strip']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'free', 'made', 'rocks', 'start', 'strip']);
  assert.deepEqual(Object.keys(T.asks).sort(), ['big', 'free', 'made', 'rocks', 'start', 'strip']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. "이보다 길게는 안 돼요"는 가장 긴 뱀에 닿았을 때만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  // 가장 긴 뱀에 닿거나 "여기까지 할래요"로만 끝난다. 막히면 길이를 말하고 더 긴 뱀도 될지 묻는다
  assert.match(code, /if \(k === solution\.max\) \{\s*arrive\(\);\s*return;\s*\}/);
  assert.match(code, /if \(isStuck\(round\.board, round\.path\)\) \{\s*stuck\(\);/);
  // 막힌 길이는 앞서 막혔던 길이와 견준다(자라는 동안 늘어난 가장 긴 뱀과 견주지 않는다)
  assert.match(code, /const before = round\.completions\.length === 0 \? null : Math\.max\(\.\.\.round\.completions\);/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.equal(fill(T.play.stuck, { k: 6 }), '6칸 뱀이에요. 머리가 더 갈 칸이 없어요. 더 긴 뱀도 될까요?');
  assert.equal(fill(T.right.best, { k: 7 }), '7칸 뱀을 그렸어요. 이보다 길게는 안 돼요.');
  const limit = /이보다 길게는|더 길게는 안/;
  for (const [path, text] of strings) if (limit.test(text)) assert.ok(['right.best', 'status.done'].includes(path), path);
  assert.match(code, /if \(round\.done && round\.answers\.at\(-1\)\?\.answer\?\.startsWith\('done'\)\) return T\.status\.done;/);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 뱀의 길이, 지금까지 가장 긴 뱀, (도구를 켜면) 닿는 칸의 수만 적는다. 가장 긴 길이는 판이 끝나기 전에 말하지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|refuseCount|wrongCount|moveCount|stuckCount|solution\.max/, line.trim());
  assert.match(visibleText(foot), /뱀의 길이\s+0\s+칸/);
  assert.match(visibleText(foot), /지금까지 가장 긴 뱀/);
  for (const text of Object.values(T.play)) assert.doesNotMatch(text, /가장 긴 뱀은 \{k\}|이보다/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다. 몸에 닿는다는 말은 한 판에 한 번만 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /if \(check\.reason === 'touch' && !round\.touchSaid\) \{\s*round\.touchSaid = true;\s*frame\.say\(T\.play\['touch-first'\]\);/);
  assert.equal(T.status.touch, '몸에 옆으로 닿아요');
  assert.match(T.play['touch-first'], /모서리끼리만 닿는 칸으로는 갈 수 있어요\.$/);
});

test('규칙 설명은 세 문장 안이다. 머리 옆 칸으로 자라고, 몸끼리 옆으로 닿으면 안 되고, 모서리끼리는 괜찮다고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${T.rules.grow} ${ask}`) <= 3);
  assert.equal(`${T.rules.grow} ${T.asks.free}`, '뱀은 머리 옆 칸으로 한 칸씩 자라요. 몸의 다른 칸과 옆으로 닿으면 안 되고, 모서리끼리는 닿아도 돼요. 가장 긴 뱀을 그려 볼까요?');
  assert.match(code, /ruleLine: \(round\) => `\$\{T\.rules\.grow\} \$\{T\.asks\[round\.mode\]\}`,/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 104);
  const mine = guides[76];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^칸을 눌러 돌과 출발 칸을 놓아요\./);
  assert.match(mine, /돌 하나로 가장 긴 뱀을 얼마나 줄일 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|네모|세 칸|유도|경로|곱하/, hint);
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
  assert.equal(fill(T.labels.board, { n: 4, k: 3 }), '가로 4칸, 세로 3칸 판');
  assert.equal(fill(T.play['stuck-short'], { k: 5, n: 7 }), '5칸 뱀이에요. 지금까지 그린 가장 긴 뱀은 7칸이에요.');
  assert.equal(fill(T.guess.ask, { n: 6 }), '가로 6칸 판의 가장 긴 뱀은 몇 칸일까요?');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.rules.grow, ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.say, T.guess.ask, T.guess.line, T.guess.unknown, ...Object.entries(T.make).filter(([key]) => !['size', 'picture'].includes(key)).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of Object.values(T.status)) assert.ok([...fill(text, { n: 24 })].length <= 22, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  assert.match(T.solution.note, /요$/);
  assert.match(T.make.picture, /요$/);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
  // 수가 차례로 적힌 뱀 모양 표(커리큘럼 13절에서 뺀 유형)는 없다: 뱀의 칸에 차례 수를 적지 않는다
  assert.doesNotMatch(board, /textContent = String\(at|'text'/);
});

test('까닭과 이름은 "왜 그럴까?"에서만 말하고, 이름(유도 경로)과 짧은 식은 그 끝 장에서만 꺼낸다. 도구는 무엇을 하라고 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /유도 경로|곱하고|나눈 수|×.*÷|÷/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /세 칸까지만|두 칸씩 두 줄|네모마다|지그재그|가장자리를 따라 돌/, path);
  }
  assert.doesNotMatch(own, /유도|경로|세 칸까지만|짝수|홀수/);
  assert.match(T.why.at(-1).say, /^몸이 닿지 않는 이런 길을 수학에서는 유도 경로라고 불러요\./);
  // 도구의 이름과 판 아래의 줄: 닿는 칸의 수만 적는다
  assert.deepEqual([T.tool.off, T.tool.on], ['닿는 칸 보기', '닿는 칸 그만 보기']);
  assert.match(code, /\$\('snake-touched'\)\.textContent = String\(touched\.length\);/);
  assert.match(visibleText(foot), /몸에 닿는 빈칸/);
  // 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
});

test('"왜 그럴까?": 3×3에서 여덟 칸이 안 된다 → 모양마다 막히는 길이 → 두 줄 네모에는 세 칸 → 세 줄 판의 표는 규칙이 바뀐다 → 이름과 식. 그림의 뱀과 수를 다른 방법으로 다시 센다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  const figureBoard = (item) => plain(item.w, item.h);
  // 그림의 뱀은 모두 규칙을 지키고, 빗금 칸은 닿는 칸이다
  for (const slide of T.why) {
    for (const item of slide.figures) {
      if (item.table) continue;
      assert.ok(bruteValid(figureBoard(item), item.path), item.note);
      if (item.touched) assert.deepEqual(item.touched, bruteTouched(figureBoard(item), item.path), item.note);
    }
  }
  // 첫 장: 3×3의 두 뱀은 일곱 칸에서 막혔고(남은 칸은 모두 닿는 칸), 가장 긴 뱀이 일곱 칸이다
  for (const item of first.figures) {
    assert.equal(item.path.length, 7);
    assert.deepEqual(bruteNext(figureBoard(item), item.path), []);
    assert.equal(item.touched.length + item.path.length, 9);
  }
  assert.equal(bruteLongest(plain(3, 3)), 7);
  assert.match(first.say, /^선생님도 3×3 판에서 여덟 칸 뱀을/);
  // 둘째 장: 4×4에서 지그재그는 10칸에서 막히고, 가장자리를 도는 뱀은 11칸(가장 긴 뱀)이다
  const [zigzag, ring] = second.figures;
  assert.equal(zigzag.path.length, 10);
  assert.deepEqual(bruteNext(figureBoard(zigzag), zigzag.path), []);
  assert.equal(ring.path.length, 11);
  assert.equal(bruteLongest(plain(4, 4)), 11);
  assert.match(zigzag.note, /10칸이에요$/);
  assert.match(ring.note, /11칸이에요$/);
  // 셋째 장: 2×2의 네 칸째는 몸에 닿고, 2×6의 가장 긴 뱀(9칸)은 네모마다 세 칸이다. 표는 두 줄 판의 가장 긴 뱀이다
  const [square, six, table] = third.figures;
  assert.equal(square.path.length, 3);
  assert.equal(bruteValid(figureBoard(square), [...square.path, square.refused]), false);
  assert.deepEqual(bruteNext(figureBoard(square), square.path), []);
  assert.deepEqual(square.touching, square.path.slice(0, -1).filter((cell) => Math.abs((cell % 2) - (square.refused % 2)) + Math.abs(Math.floor(cell / 2) - Math.floor(square.refused / 2)) === 1));
  assert.equal(six.path.length, bruteLongest(plain(6, 2)));
  for (const [corner, bw, bh] of six.blocks) {
    const cells = [corner, corner + 1, corner + six.w, corner + six.w + 1];
    assert.deepEqual([bw, bh], [2, 2]);
    assert.equal(cells.filter((cell) => six.path.includes(cell)).length, 3);
  }
  assert.deepEqual(table.table, { rows: 2, from: 2, to: 8 });
  const two = [2, 3, 4, 5, 6, 7, 8].map((n) => bruteLongest(open(n, 2)));
  assert.deepEqual(two, [3, 5, 6, 8, 9, 11, 12]);
  for (let at = 0; at + 2 < two.length; at++) assert.equal(two[at + 2] - two[at], 3);
  assert.match(third.say, /^어, /);
  // 넷째 장: 세 줄 판은 2칸씩 늘다가 가로 6칸에서 3칸이 는다. 3×6의 뱀은 14칸으로 가장 긴 뱀이다
  const [threeTable, wide] = fourth.figures;
  assert.deepEqual(threeTable.table, { rows: 3, from: 2, to: 7 });
  assert.deepEqual([2, 3, 4, 5, 6, 7].map((n) => bruteLongest(open(n, 3))), [5, 7, 9, 11, 14, 16]);
  assert.equal(wide.path.length, 14);
  assert.equal(bruteLongest(plain(6, 3)), 14);
  assert.match(fourth.say, /2칸씩 늘다가 가로 6칸에서는 3칸이 늘었어요\./);
  // 끝 장: 2×6은 6 × 3 ÷ 2 = 9칸, 2×5는 7과 반을 올려 8칸이다
  const [even, odd] = fifth.figures;
  assert.equal(even.path.length, (6 * 3) / 2);
  assert.equal(odd.path.length, Math.ceil((5 * 3) / 2));
  assert.equal(bruteLongest(plain(5, 2)), 8);
  assert.match(even.note, /^6 × 3 ÷ 2 = 9칸이에요$/);
  // 그림 그리는 코드: 표는 줄 판의 가장 긴 뱀을 풀이 프로그램으로 센다
  assert.match(code, /if \(item\.table\) return tableCard\(item\.table, item\.note\);/);
});

test('풀이와 직접 만들기: 가장 긴 뱀 하나를 그려 보인다. 선생님은 모든 경우를 해 봤다고 말한다', () => {
  assert.equal(fill(T.solution.say, { k: 9 }), '이 판의 가장 긴 뱀은 9칸이에요. 한 가지를 보여 줄게요.');
  assert.match(T.make.answer, /모든 경우를 해 봤어요\./);
  assert.match(T.make['answer-start'], /^출발 칸에서 시작하는 가장 긴 뱀은 \{k\}칸이에요\./);
  // 따져 준 뒤에 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-snake"', 'id="make-piles"');
  for (const id of ['snake-make-w-fewer', 'snake-make-w', 'snake-make-w-more', 'snake-make-h-fewer', 'snake-make-h', 'snake-make-h-more', 'snake-make-tool', 'snake-make-clear', 'snake-make-board', 'snake-make-solve', 'snake-make-result', 'snake-make-play', 'snake-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.deepEqual([...make.matchAll(/data-tool="(\w+)"/g)].map((match) => match[1]), ['rock', 'start']);
  assert.match(make, /id="snake-make-solve"[^>]*>선생님, 풀어 보세요</);
  assert.match(make, /id="snake-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /bestOf: \(round\) => \(round\.best === null \? null : \{ value: round\.best, name: fill\(T\.notebook\.best, \{ k: round\.best \}\) \}\),/);
  assert.equal(MAX_SIDE, 6);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸(표와 짐작), 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['snake-title', 'home-snake-sample', 'home-snake-ask', 'home-snake-play', 'home-snake-pick', 'home-snake-make', 'home-snake-blank', 'snake-board', 'snake-count', 'snake-status', 'snake-length', 'snake-best-line', 'snake-best', 'snake-touched-line', 'snake-touched', 'snake-pad', 'snake-strip', 'snake-table-title', 'snake-table-rows', 'snake-guess-box', 'snake-guess-ask', 'snake-guess-fewer', 'snake-guess-value', 'snake-guess-more', 'snake-guess-go', 'snake-guess-skip', 'snake-guess-line', 'snake-stop', 'snake-tool', 'make-snake']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="snake-title"', '</section>'), /<h2 id="snake-title">제 몸에 닿지 않는 가장 긴 뱀<\/h2>/);
  assert.ok(visibleText(part('id="snake-title"', '</section>')).includes(T.home.ask.free));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-snake-make" class="menu-item"/);
  assert.match(pad, /id="snake-stop"[^>]*hidden>여기까지 할래요</);
  assert.match(pad, /id="snake-guess-go"[^>]*>짐작 적기</);
  assert.match(pad, /id="snake-guess-skip"[^>]*>모르겠어요</);
  assert.match(part('id="snake-tool"', 'id="piles-tool"'), /aria-pressed="false" hidden>닿는 칸 보기</);
  // 카드는 도미노 창문 다음이다
  assert.ok(html.indexOf('id="dframe-title"') < html.indexOf('id="snake-title"'));
  // 틀이 형식을 안다(도미노 창문 다음)
  assert.match(read('src/main.js'), /dframe: createDframe\(frame\), snake: createSnake\(frame\), /);
  assert.match(read('src/check-main.js'), /\['snake', '제 몸에 닿지 않는 가장 긴 뱀'\]/);
  assert.match(read('src/core/smaller.js'), /dframe: smallerDframe, snake: smallerSnake, /);
  assert.match(code, /smaller: \(round, turn\) => smallerSnake\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  // 타이머가 없다. 받지 않은 칸의 깜빡임은 CSS뿐이고, 움직임을 줄이는 설정이면 깜빡이지 않는다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  assert.match(css, /\.sn-refused,\s*\.sn-touch \{\s*animation: sn-blink 0\.3s/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.sn-refused,\s*\.sn-touch \{\s*animation: none;/);
  // 그림 이름은 sn-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(sn-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('sn-'));
  const before = read('src/app.css').replace(/\/\* ---- 제 몸에 닿지 않는 가장 긴 뱀[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.sn-|#snake-|#make-snake/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 있는 만큼 받기/, ''), /\.sn-|#snake-|#make-snake/);
});

test('화면: 칸(누르는 자리)이 가장 큰 6×6 판과 가장 긴 9×2 줄 판에서도 1180×820 화면에서 44픽셀을 넘는다. 끄는 동안 화면이 굴러가지 않는다. 표시는 색만이 아니다', async () => {
  const { SIZES, sizeOf } = await import('../src/ui/snake-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이는 의자 돌리기와 같이 380px로 잡는다
  for (const [w, h] of [[MAX_SIDE, MAX_SIDE], [STRIP_MAX, 2], [STRIP_MAX, 3]]) {
    const [width, height] = sizeOf(w, h);
    const px = Math.min(middle / width, 380 / height);
    assert.ok(SIZES.UNIT * px >= 44, `${w}×${h} 칸 ${SIZES.UNIT * px}`);
  }
  assert.match(css, /\.sn-board\.live \.sn-svg \{[^}]*touch-action: none;/);
  // 색만으로 알리지 않는다: 머리에 눈, 출발 칸은 점선, 닿는 칸은 빗금, 받지 않은 칸은 점선 네모와 X, 닿는 몸의 칸은 두 겹 고리
  assert.match(board, /'sn-eye'/);
  assert.match(board, /'sn-tail'/);
  assert.match(board, /'sn-spot'/);
  assert.match(css, /\.sn-start \{[^}]*stroke-dasharray/);
  assert.match(css, /\.sn-refused-box \{[^}]*stroke-dasharray/);
  assert.match(board, /'sn-refused-x'/);
  assert.match(board, /'sn-hatch'/);
  assert.match(board, /'sn-touch inner'/);
  assert.match(css, /\.sn-svg \{[^}]*max-height: 640px/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'snake', level: 1, seed: 1, custom: false, mode: 'free', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done:7', correct: true, guess: null }], wrongCount: 0, moveCount: 7, seconds: 30, solution: { possible: true, max: 7, path: [0, 1, 2, 5, 8, 7, 6] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('snake');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /제 몸에 닿지 않는 가장 긴 뱀\(모두 임시\)/);
  assert.deepEqual(recommend([], 'snake'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'snake'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'snake').offerHarder, false);
  assert.equal(whyUnlocked([], 'snake'), false);
  assert.equal(whyUnlocked([finished()], 'snake'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'snake'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: true, max: solution\.max, path: solution\.path \},/);
});
