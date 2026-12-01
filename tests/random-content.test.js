// 아무렇게나 누르기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 풀이 프로그램(과 다른 셈)과 맞는지 본다.
// 사실만 말한다(컴퓨터가 맞힌 수는 실험의 기록이다. 아이를 판정하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 컴퓨터가 짐작하는 규칙은 "왜 그럴까?"에서만, 수학의 이름(확률)은 그 끝 장에서만. 화면 코드와 틀에 이어져 있는지, 누르는 자리가 넉넉한지도 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/random-ladder.js';
import { checkBoard, coinGuessCount, coinRow, guessNext, longRowCount, perThousand } from '../src/core/random.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteHits, bruteLongest, longestHistogram } from './helpers/brute-random.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/random.json'));
const html = read('index.html');
const code = read('src/formats/random.js');
const board = read('src/ui/random-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 7, f: 3, n: 5, no: 2, total: 30, face: '해' };
/** 그림과 판의 값은 문장이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'row', 'kind', 'hits', 'book', 'coin', 'many', 'exact', 'from', 'to', 'faces', 'level'];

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
const pad = part('id="random-pad"', '접히는 모양 가리기: 판의 종류마다');
const count = part('id="random-count"', '접히는 모양 가리기: 할 일 한 줄');
const own = [part('id="random-title"', 'id="make-title"'), part('id="random-book"', 'id="why"'), part('id="random-board"', 'board-foot'), count, pad, part('id="make-random"', '<script')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const naming = (path) => path.startsWith(`why[${T.why.length - 1}]`);
const rowOf = (text) => [...text].map(Number);

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '아무렇게나 누르기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['아무렇게나 눌러 보기', '진짜 동전 찾기', '같은 면이 몇 번 이어질까', '컴퓨터 속여 보기', '가장 적게 맞히게', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['fool', 'least', 'pick', 'press', 'runs']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['fool', 'least', 'made', 'pick', 'press', 'runs']);
  assert.deepEqual(Object.keys(T.rules).sort(), ['fool', 'least', 'made', 'pick', 'press', 'runs']);
  // 해와 달, 동전의 앞과 뒤는 다른 이름이다(아이가 누르는 것과 동전을 섞지 않는다)
  assert.deepEqual(T.faces, { press: ['해', '달'], coin: ['앞', '뒤'] });
});

test('사실만 말한다. 판정하는 말, 칭찬 낱말, 아이를 재는 말이 없다. 컴퓨터가 맞힌 수는 실험의 기록으로만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|못했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|이겼|기록이에요|더 잘/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|못했|훌륭|대단|최고|멋|이겼/);
  // 맞힌 수는 늘 "컴퓨터가 몇 번 가운데 몇 번 맞혔어요"(누가 맞혔는지가 문장에 있다)
  for (const key of ['hits', 'coin-many']) assert.match(T.right[key], /맞혀 보니|^컴퓨터가/);
  assert.equal(fill(T.right.hits, { total: 30, k: 19 }), '컴퓨터가 30번 가운데 19번 맞혔어요.');
  assert.equal(T.guess.hit, '맞혔어요');
  // 진짜 동전이 아닌 줄을 골라도 사실만 말한다
  assert.equal(fill(T.right['picked-other'], { face: '나' }), '진짜 동전은 나 줄이에요.');
  // 짐작은 기록에만 남긴다(맞았는지 말하지 않는다)
  assert.equal(T.right['guess-was'], '처음 짐작은 {k}번이었어요.');
  assert.doesNotMatch(code, /guessMatched[^\n]*textContent/);
  // 화면에는 틀린 수, 다시 해 본 수를 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|bookCount|moveCount|pickedCoin/, line.trim());
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame|Math\.random/);
  // 판은 다 누르거나, 고르거나, 1,000번 해 보면 끝난다
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 3);
  assert.match(code, /if \(round\.presses\.length === round\.board\.n\) \{\s*frame\.finish\('solved'\);/);
});

test('컴퓨터의 짐작은 누르기 전에 정해진다. 누르기 전에는 그리지 않고, 무르기와 처음으로는 없다', () => {
  assert.match(code, /const guess = guessNext\(round\.presses\);\s*round\.presses = \[\.\.\.round\.presses, face\];/);
  assert.match(code, /next: playing && presses\.length < board\.n \? \{ text: T\.guess\.covered \} : null,/);
  assert.doesNotMatch(code, /guessNext\(presses\)/);
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
  assert.match(code, /undo\(\) \{\},\s*reset\(\) \{\},/);
});

test('규칙 설명은 세 문장 안이다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, rule] of Object.entries(T.rules)) assert.ok(sentenceCount(fill(rule, { n: 30 })) <= 3, key);
  assert.match(T.rules.press, /아무렇게나 \{n\}번 눌러요\./);
  assert.match(T.rules.press, /누르기 전에 컴퓨터가 무엇을 누를지 짐작해서 가려 두어요\./);
  assert.match(T.rules.least, /공책이 보이지 않아요\.$/);
  assert.match(T.rules.pick, /사람이 동전을 던지는 척하며 적은 줄이에요\./);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 68);
  const mine = guides[67];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^앞과 뒤를 눌러 동전 줄을 20개에서 60개까지 만들어요\./);
  assert.match(mine, /진짜 동전처럼 보이는 줄을 만들 수 있을까요\?$/);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 짐작하는 규칙은 힌트에 없다', () => {
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|더 많은 쪽|다른 쪽을|확률|반반|절반/, hint);
    }
  }
  // "더 작은 판"을 묻는 힌트는 더 작은 판이 늘 있는 던지기 판에만(100번, 50번)
  for (const [key, list] of Object.entries(T.hints)) if (list[0].includes('더 작은 판')) assert.equal(key, 'runs');
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.labels.mark, { no: 3, face: '달' }), '3번째 달');
  assert.equal(fill(T.press.faces, { k: 12, n: 18 }), '해 12번, 달 18번 눌렀어요.');
  assert.equal(fill(T.make.chance, { total: 30, k: 5, n: 625 }), '진짜 동전을 30번 던지면 같은 면이 5번 이상 이어지는 일이 1,000번에 625번쯤이에요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own + said, /별|점수|순위|레벨|연속|짝수|홀수|이진|퍼센트/);
  const spoken = [
    ...Object.values(T.home.ask),
    T.home.pick,
    ...Object.values(T.rules),
    ...Object.values(T.play),
    ...Object.values(T.hints).flat(),
    ...Object.values(T.right),
    T.press.faces,
    T.press.under,
    T.book.note,
    T.book.empty,
    T.runs['guess-line'],
    T.runs['guess-none'],
    T.runs.wait,
    T.runs.caption,
    ...['press', 'press-none', 'book', 'pick', 'runs'].map((key) => T.solution[key]),
    ...Object.values(T.make),
    ...T.why.map((slide) => slide.say),
  ];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of [...Object.values(T.status), ...Object.values(T.count), T.press['coin-line'], T.guess.covered, T.guess.hit, T.guess.miss, T.guess.none, T.solution['note-book'], T.solution['note-exact'], T.whyNotes.many, ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) {
    assert.match(fill(text, VALUES), /요$/, text);
  }
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('짐작하는 규칙(마지막 세 번, 더 많은 쪽, 바로 앞과 다른 쪽)과 이름(확률)은 판과 규칙 글과 힌트에 없다. 이름은 "왜 그럴까?"의 끝 장에만 있다', () => {
  for (const [path, text] of strings) {
    if (!naming(path)) assert.doesNotMatch(text, /확률/, `${path}: ${text}`);
    if (!path.startsWith('why')) assert.doesNotMatch(text, /더 많은 쪽|바로 앞과 다른 쪽|기억/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /확률|더 많은 쪽|바로 앞과 다른 쪽/);
  const last = T.why.at(-1);
  assert.match(last.say, /수로 나타낸 것을 확률이라고 해요\./);
  assert.match(last.say, /2가지 가운데 1가지예요\./);
  assert.equal(last.figures[0].faces, true);
});

test('"왜 그럴까?": 사람의 줄을 맞히는 컴퓨터 → 공책의 규칙 → 사람은 자꾸 바꾼다 → 동전은 기억이 없다 → 동전은 길게 이어진다 → 그대로 통하지 않는 줄 → 이름. 말한 수는 다른 셈과 같다', () => {
  assert.equal(T.why.length, 7);
  const [first, book, habit, coin, runs, other] = T.why;
  // 첫 장, 셋째 장: 선생님의 줄(사람의 줄의 모형으로 만든 줄). 30번 가운데 21번, 3번까지만 이어지고 29곳 가운데 22곳에서 바뀐다
  const mine = rowOf(first.figures[0].row);
  assert.equal(mine.length, 30);
  assert.equal(bruteHits(mine), 21);
  assert.match(first.say, /컴퓨터가 30번 가운데 21번 맞혔어요\./);
  assert.equal(bruteLongest(mine), 3);
  assert.equal(mine.slice(1).filter((face, index) => face !== mine[index]).length, 22);
  assert.match(habit.say, /세 번 넘게 이어진 곳이 없어요\. 바뀔 수 있는 29곳 가운데 22곳에서 바꿨어요\./);
  assert.equal(habit.figures[0].row, first.figures[0].row);
  assert.equal(book.figures[0].book, first.figures[0].row);
  // 둘째 장은 규칙을 말한다(그 규칙이 풀이 프로그램과 같다는 것은 tests/random.test.js가 모든 줄로 본다)
  assert.match(book.say, /마지막 세 번을 봐요\./);
  assert.match(book.say, /둘이 같으면 바로 앞과 다른 쪽을 짐작해요\.$/);
  // 넷째 장: 동전 30번은 14번, 동전 1,000번은 492번
  const coins = coinRow(coin.figures[0].coin.seed, coin.figures[0].coin.n);
  assert.equal(bruteHits(coins), 14);
  assert.equal(coin.figures[0].note, '동전 30번에서는 14번 맞혔어요');
  assert.equal(coinGuessCount(coin.figures[0].many), 492);
  assert.match(coin.say, /동전 1,000번을 맞혀 보니 492번 맞혔어요\./);
  // 다섯째 장: 100번 던지면 5번 이상 972, 6번 이상 807, 7번 이상 542(1,000번에 몇 번쯤). 셈은 tests/random.test.js가 모든 줄로 본다
  assert.deepEqual([5, 6, 7].map((k) => perThousand(longRowCount(100, k))), [972, 807, 542]);
  assert.match(runs.say, /5번 이상 이어지는 일이 1,000번에 972번쯤이에요\. 6번 이상은 807번쯤, 7번 이상은 542번쯤이에요\./);
  assert.deepEqual([runs.figures[0].exact, runs.figures[0].from, runs.figures[0].to], [100, 4, 12]);
  // 여섯째 장: 번갈아 누르면 30번, 짐작과 반대로 누르면 0번
  const [alternate, anti] = other.figures.map((item) => rowOf(item.row));
  assert.deepEqual(alternate, Array.from({ length: 30 }, (_, index) => index % 2));
  assert.equal(bruteHits(alternate), 30);
  assert.ok(anti.every((face, index) => face !== guessNext(anti.slice(0, index))));
  assert.equal(bruteHits(anti), 0);
  assert.match(other.say, /30번을 모두 맞혀요\./);
  assert.match(other.say, /한 번도 맞히지 못해요\.$/);
  // 열리는 때: 누르기 판 하나와 동전 판 하나를 끝까지 한 뒤
  assert.match(code, /return done\.some\(\(item\) => PRESS_MODES\.includes\(item\.mode\)\) && done\.some\(\(item\) => COIN_MODES\.includes\(item\.mode\)\);/);
  assert.match(code, /get nodes\(\) \{/);
});

test('짧은 줄의 셈도 모든 줄을 늘어놓아 센 것과 같다(직접 만들기의 말, 던지기 판의 말)', () => {
  for (const n of [12, 16, 20]) {
    const histogram = longestHistogram(n);
    for (const k of [3, 4, 5, 6]) {
      const brute = histogram.slice(k).reduce((sum, value) => sum + value, 0);
      assert.equal(perThousand(longRowCount(n, k)), Math.round((brute * 1000) / 2 ** n));
    }
  }
});

test('컴퓨터의 공책: 무엇을 짐작할지 말하지 않는다. 처음 켜면 힌트 하나로 센다. 아무렇게나 눌러 보기에만 도구가 있고, 속여 보기는 늘 보이고, 가장 적게 맞히게는 없다', () => {
  assert.equal(T.book.off, '컴퓨터의 공책');
  assert.doesNotMatch(T.book.note + T.book.empty + T.play.book, /짐작|더 많은|다음에/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.bookShown \? 1 : 0\),/);
  assert.match(code, /if \(round\.bookOn\) \{\s*round\.bookShown = true;/);
  assert.match(code, /const showsBook = \(round\) => round\.board\.kind === 'press' && \(round\.board\.goal === 'fool' \|\| \(round\.board\.goal === 'free' && round\.bookOn\)\);/);
  assert.match(code, /const tool = board\.kind === 'press' && board\.goal === 'free';/);
  assert.match(part('id="random-book"', 'id="why"'), /id="random-book" class="btn wide" type="button" aria-pressed="false" hidden>컴퓨터의 공책</);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['random-title', 'home-random-sample', 'home-random-ask', 'home-random-play', 'home-random-pick', 'home-random-make', 'home-random-blank', 'random-board', 'random-count', 'random-status', 'random-numbers', 'random-done', 'random-of', 'random-hits', 'random-pad', 'random-press-box', 'random-press-0', 'random-press-1', 'random-faces', 'random-book-box', 'random-book-empty', 'random-book-table', 'random-pick-box', 'random-pick-0', 'random-pick-1', 'random-runs-box', 'random-runs-ask', 'random-guesses', 'random-guess-line', 'random-toss', 'random-many', 'random-book', 'make-random', 'random-make-0', 'random-make-1', 'random-make-undo', 'random-make-clear', 'random-make-board', 'random-make-length', 'random-make-solve', 'random-make-result', 'random-make-play']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="random-title"', '</section>')).includes(T.home.ask.press));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-random-make" class="menu-item"/);
  assert.doesNotMatch(pad, /불가능해요/);
  assert.match(pad, /id="random-press-0"[^>]*><span class="rd-press-icon"><\/span><span class="rd-press-name">해</);
  assert.match(pad, /id="random-press-1"[^>]*><span class="rd-press-icon"><\/span><span class="rd-press-name">달</);
  assert.deepEqual([...part('id="random-guesses"', 'id="random-guess-line"').matchAll(/data-k="(\w+)"/g)].map((match) => match[1]), ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'none']);
  // 카드는 판 속 정사각형 세기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="squares-title"') < html.indexOf('id="random-title"'));
  assert.ok(html.indexOf('id="random-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 판 속 정사각형 세기 다음)
  assert.match(read('src/main.js'), /squares: createSquares\(frame\), random: createRandom\(frame\) \};/);
  assert.match(read('src/check-main.js'), /\['random', '아무렇게나 누르기'\]/);
  assert.match(read('src/core/smaller.js'), /squares: smallerSquares, random: smallerRandom \};/);
  assert.match(code, /smaller: \(round, turn\) => smallerRandom\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.match(code, /ruleAside: true,/);
});

test('화면: 해와 달 단추는 1180×820 화면에서 가로세로 120픽셀이 넘는다. 다른 단추도 44픽셀을 넘는다. 색만으로 알리지 않는다', () => {
  const rule = (selector) => css.match(new RegExp(`\\n${selector.replace(/[.()[\]'=#]/g, '\\$&')} \\{([^}]*)\\}`))[1];
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const gap = Number(rule('.rd-buttons').match(/gap:\s*(\d+)px/)[1]);
  // 오른쪽 칸의 안쪽 너비(칸의 안쪽 여백 14픽셀씩과 테두리)에 단추 둘
  const padWidth = Number(right) - 2 * 14 - 2;
  assert.ok((padWidth - gap) / 2 >= 120, `단추 가로 ${(padWidth - gap) / 2}px`);
  assert.ok(Number(rule('.btn.rd-press').match(/min-height:\s*(\d+)px/)[1]) >= 120);
  // 직접 만들기의 앞과 뒤 단추는 왼쪽 칸에 둘
  const sideWidth = Number(left) - 2 * 14 - 2;
  assert.ok((sideWidth - gap) / 2 >= 44, `만들기 단추 가로 ${(sideWidth - gap) / 2}px`);
  assert.ok(Number(rule('#make-random .btn.rd-press').match(/min-height:\s*(\d+)px/)[1]) >= 120);
  // 해는 빛살이 있는 동그라미, 달은 초승달, 동전은 글자. 맞힌 곳은 밑줄, 가장 긴 묶음은 굵은 테두리
  assert.match(board, /'rd-ray'/);
  assert.match(board, /'rd-moon'/);
  assert.match(board, /text\.textContent = letter;/);
  assert.match(css, /\.rd-mark\.hit \{[^}]*border-bottom-color: var\(--ink\);/);
  assert.match(css, /\.rd-run\.longest \{[^}]*border: 3px solid/);
  assert.match(css, /\.rd-guess-card\.hit \{[^}]*border: 4px solid/);
  assert.match(css, /\.rd-bar-line\.marked \.rd-bar \{[^}]*outline: 2px dashed/);
  assert.match(board, /if \(run\.length >= 3\) chip\.append\(el\('span', 'rd-run-n', String\(run\.length\)\)\);/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'random', level: 1, seed: 1, custom: false, mode: 'press', outcome: 'solved', hintsOpened: 0, answers: [], wrongCount: 0, seconds: 60, moveCount: 30, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. 진짜 동전이 아닌 줄을 고른 판은 "한 번에"가 아니다', () => {
  const tuning = tuningFor('random');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.match(read('src/core/level.js'), /아무렇게나 누르기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'random'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2 })], 'random').offerHarder, true);
  assert.equal(recommend([finished({ id: 1, level: 2, mode: 'pick' }), finished({ id: 2, level: 2, mode: 'pick', wrongCount: 1 })], 'random').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'random'), true);
  assert.match(code, /const finished = \(item\) => item\.kind === 'round' && item\.format === FORMAT && item\.outcome === 'solved' && item\.side !== true;/);
  // 컴퓨터가 맞힌 수(hitCount)는 수준 맞추기가 보지 않는다
  assert.doesNotMatch(read('src/core/level.js'), /hitCount/);
});
