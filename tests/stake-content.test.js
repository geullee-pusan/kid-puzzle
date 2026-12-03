// 끊긴 내기 나누기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(나눈 것을 맞다 틀리다 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 수는 분수로 쓰지 않는다,
// 색만으로 알리지 않는다, 이름(파스칼, 페르마, 확률)과 식은 "왜 그럴까?"의 끝 장에서만. 화면 코드와 틀에 이 형식이 이어져 있는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/stake-ladder.js';
import { checkBoard } from '../src/core/stake.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteTally, bruteWays } from './helpers/brute-stake.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/stake.json'));
const html = read('index.html');
const code = read('src/formats/stake.js');
const board = read('src/ui/stake-board.js');
const css = read('src/app.css');

const VALUES = { k: 3, f: 2, n: 1, no: 4, total: 12, face: '가온' };
const MODES = ['one', 'few', 'wins', 'long', 'die'];
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'board', 'lefts', 'n', 'kind'];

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
const pad = part('id="stake-pad"', 'id="fourtri-pad"');
const foot = part('id="stake-count"', 'id="fourtri-count"');
const make = part('id="make-stake"', 'id="make-fourtri"');
const own = [part('id="stake-title"', 'id="fourtri-title"'), part('id="stake-tool"', 'id="fourtri-tool"'), part('id="stake-board"', 'id="fourtri-board"'), foot, pad, part('id="stake-more"', '</div>'), make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const lastWhy = `why[${T.why.length - 1}]`;
/** "왜 그럴까?"의 그림 속 판 */
const figureBoard = ([goal, a, b, prize, mine]) => (mine ? { goal, a, b, prize, sides: 6, mine } : { goal, a, b, prize, sides: 2, mine: 1 });

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '끊긴 내기 나누기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['한 판 더 이기면', '두세 판 남은 내기', '이긴 판 수대로?', '긴 내기', '주사위로 정하면', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.deepEqual(Object.keys(T.home.ask).sort(), [...MODES].sort());
  assert.deepEqual(Object.keys(T.hints).sort(), [...MODES, 'made'].sort());
  assert.deepEqual(T.names, ['가온', '나래']);
  assert.deepEqual(T.marks, ['가', '나']);
  assert.equal(T.home.ask.one, '그만둔 내기의 사탕을 어떻게 나눌까요?');
  assert.ok(visibleText(part('id="stake-title"', '</section>')).includes(T.home.ask.one));
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없고, 나눈 것은 맞다 틀리다 하지 않는다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔|못 맞|상을|아깝|공평하지|불공평|억울|돈|판돈|걸고|걸어/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋|돈/);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 끝나는 곳은 하나뿐이다: 컴퓨터에게 끝까지 해 보게 할 때
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 1);
  assert.match(code, /frame\.note\('many', \{ presses: round\.presses, split: round\.split \}\);\s*frame\.finish\('solved'\);/);
  // 나눈 것이 경우의 수대로인지는 기록에만 남는다
  assert.match(code, /round\.answers\.push\(\{ t: frame\.stamp\(\), answer: `split:\$\{round\.split\}`, correct: fair, guess: null \}\);/);
  // 판 아래와 오른쪽 칸에는 할 일이나 사실 한 줄만 적는다. 누른 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|moreCount|toolCount/, line.trim());
  // 끝났을 때: 나눈 것, 해 본 것, 모든 경우, 경우의 수대로 나눈 것, 나눈 것과의 차이(사실)
  assert.equal(fill(T.right.split, { k: 6, n: 6 }), '나눈 것은 가온 6개, 나래 6개예요.');
  assert.equal(fill(T.right.many, { total: '1,000', k: 752, n: 248 }), '그 자리에서 끝까지 1,000번 해 보니 가온이 752번, 나래가 248번 이겼어요.');
  assert.equal(fill(T.right.cases, { total: 4, k: 3, n: 1 }), '남은 판을 끝까지 다 던지는 4가지 가운데 가온이 3가지, 나래가 1가지에서 먼저 닿아요.');
  assert.equal(fill(T.right.fair, { total: 12, k: 9, n: 3 }), '경우의 수대로 나누면 사탕 12개 가운데 가온 9개, 나래 3개예요.');
  assert.equal(fill(T.right.gap, { n: 3 }), '나눈 것과 3개 차이 나요.');
  assert.match(code, /parts\.push\(round\.split === fair\.first \? T\.right\.same : fill\(T\.right\.gap, \{ n: Math\.abs\(round\.split - fair\.first\) \}\)\);/);
  // 무르기와 처음으로를 쓰지 않는다(두 단추로 언제든 되돌릴 수 있다)
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
  // 수는 분수로 쓰지 않는다
  assert.doesNotMatch(said + own, /분의|\d\/\d/);
});

test('규칙 설명은 세 문장 안이고, 판을 정하는 것, 먼저 이기면 다 가져가는 것, 그만둔 자리를 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, rule] of Object.entries(T.rules)) {
    const text = fill(rule, { k: 3, total: 12, f: 2, n: 1, no: 4 });
    assert.ok(sentenceCount(text) <= 3, key);
    assert.match(text, /먼저 3판을 이기면 사탕 12개를 다 가져가/, key);
    assert.match(text, /가온 2판, 나래 1판에서 그만두게 됐/, key);
  }
  assert.match(T.rules.coin, /앞면이면 가온, 뒷면이면 나래가 이겨요\./);
  assert.match(T.rules.die, /1부터 \{no\}까지 나오면 가온, 아니면 나래가 이겨요\./);
  assert.match(T.rules.wins, /이긴 판 수대로 나누자는 말이 나왔는데/);
  assert.match(code, /if \(board\.sides === 6\) return fill\(T\.rules\.die, values\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 104);
  const mine = guides[96];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^먼저 이기면 끝나는 판 수와 그만둔 자리, 사탕 수를 정해요\./);
  assert.match(mine, /이긴 판 수는 달라도 똑같이 나누게 되는 두 판을 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /확률|파스칼|페르마|가지 가운데|경우의 수대로|\d/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 수 뒤에는 받침과 상관없는 말만 붙인다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
    assert.doesNotMatch(text, /\{(k|n|f|total|no)\}(이|가(?!지)|은|는|을|를|과|와|으로|로|예요|이에요)/, path);
  }
  // 판 아래의 한 줄은 한 줄에 들어간다(스무 자 안쪽)
  for (const [key, text] of Object.entries(T.status)) assert.ok([...text].length <= 20, key);
  assert.equal(fill(T.labels.head, { k: 3, total: 12 }), '먼저 3판 이기면 사탕 12개');
  assert.equal(fill(T.labels.plate, { face: '가온', n: 9 }), '가온 9개');
  assert.equal(fill(T.make.unit, { n: 8, k: 7, f: 1 }), '사탕이 8개면 가온 7개, 나래 1개로 꼭 맞게 나누어져요.');
});

test('화면 글에 영어 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|시간|초 /);
  assert.doesNotMatch(said, /점수|연속|별/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.say, ...['intro', 'cases', 'cases-die', 'fair', 'fair-not', 'fair-tie', 'unit', 'many', 'changed'].map((key) => T.make[key]), ...T.why.map((slide) => slide.say), T.side.open, T.labels['after-note'], T.labels['sweets-note'], T.labels['grid-note']];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const rule of Object.values(T.rules)) for (const sentence of sentences(fill(rule, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(파스칼, 페르마, 확률)과 식은 "왜 그럴까?"의 끝 장에서만 말한다. 규칙 글, 힌트, 판, 앞의 장에는 없다', () => {
  for (const [path, text] of strings) {
    if (path.startsWith(lastWhy)) continue;
    assert.doesNotMatch(text, /파스칼|페르마|확률|기댓값|평균|공식|[×÷=]/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /파스칼|페르마|확률|기댓값|평균|[×÷=]/);
  assert.doesNotMatch(code + board, /파스칼|페르마|확률/);
  assert.match(T.why.at(-1).say, /파스칼과 페르마가/);
  assert.match(T.why.at(-1).say, /확률이라고 해요\./);
  assert.match(T.why.at(-1).say, /12 × 3 ÷ 4 = 9예요\.$/);
  assert.equal((12 * 3) / 4, 9);
  assert.deepEqual(T.why.at(-1).heads, ['남은 판', '모든 경우']);
});

test('"왜 그럴까?": 그림의 수가 말과 맞고, 다른 방법으로 따져도 같다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) {
    assert.ok(sentenceCount(slide.say) <= 3, slide.say);
    assert.equal(slide.figures.length, 1);
  }
  // 첫 장: 이긴 판 수대로면 8개와 4개, 끝까지 1,000번 해 보면 가온이 이긴 수
  const one = T.why[0].figures[0];
  assert.equal(one.kind, 'strips');
  const tally = bruteTally(figureBoard(one.board), one.n, one.seed);
  assert.match(T.why[0].say, /이긴 판 수대로 8개와 4개로 나누면/);
  assert.equal((12 * 2) / 3, 8);
  assert.match(T.why[0].say, new RegExp(`1,000번 해 보니 가온이 ${tally.first}번 이겼어요\\.`));
  assert.ok(tally.first > 1000 * (2 / 3) + 50);
  // 둘째 장: 끝나는 길 셋 가운데 '가온'으로 끝난 것이 반쯤이다(나머지 둘은 넷에 하나쯤)
  const two = T.why[1].figures[0];
  assert.equal(two.kind, 'paths');
  assert.deepEqual(two.board, one.board);
  const paths = bruteTally(figureBoard(two.board), two.n, two.seed).paths;
  assert.deepEqual([...paths.keys()].sort(), ['0', '10', '11']);
  assert.match(T.why[1].say, new RegExp(`‘가온’으로 끝난 것만 ${paths.get('0')}번이었어요\\.$`));
  assert.ok(paths.get('0') > 450 && paths.get('10') < 300 && paths.get('11') < 300);
  // 셋째 장: 남은 두 판을 다 던지면 네 가지, 가온이 세 가지, 9개와 3개
  const three = T.why[2].figures[0];
  assert.equal(three.kind, 'lay');
  assert.deepEqual(bruteWays(figureBoard(three.board)), { first: 3, second: 1, cases: 4 });
  assert.match(T.why[2].say, /네 가지가 똑같이 잘 나오고, 가온이 세 가지에서 먼저 닿아요\./);
  assert.match(T.why[2].say, /사탕 12개를 네 가지에 3개씩 놓으면 가온 9개, 나래 3개예요\.$/);
  // 넷째 장: 주사위 1~4면 가온, 남은 두 판의 36가지 가운데 32가지, 사탕 18개 가운데 16개
  const four = T.why[3].figures[0];
  assert.equal(four.kind, 'lay');
  const dice = bruteWays(figureBoard(four.board));
  assert.deepEqual(dice, { first: 32, second: 4, cases: 36 });
  assert.equal((18 * dice.first) / dice.cases, 16);
  assert.match(T.why[3].say, /36가지를 모두 늘어놓았어요\. 가온이 32가지에서 먼저 닿으니 사탕 18개 가운데 16개예요\.$/);
  // 끝 장의 표: 남은 판마다 2를 그만큼 곱한 수
  assert.deepEqual(T.why[4].figures[0].lefts, [1, 2, 3, 4, 5]);
  assert.match(code, /fill\(slide\.cells\.all, \{ n: 2 \*\* left \}\)/);
  // "왜 그럴까?"는 이 형식의 판을 한 번 끝까지 한 뒤에 열린다
  assert.equal(tuningFor('stake').whyAfter, 'finished');
});

test('직접 만들기: 선생님의 말은 src/core/stake-ladder.js의 madeAnswer가 정하고, 화면은 그 말을 대본에서 채운다', () => {
  assert.match(code, /const answer = madeAnswer\(board\);\s*const line = answer\.parts\.map\(\(part\) => fill\(T\.make\[part\.key\], shown\(part\.values\)\)\)\.join\(' '\);/);
  for (const id of ['stake-make-goal-less', 'stake-make-goal', 'stake-make-goal-more', 'stake-make-a-less', 'stake-make-a', 'stake-make-a-more', 'stake-make-b-less', 'stake-make-b', 'stake-make-b-more', 'stake-make-prize-less', 'stake-make-prize', 'stake-make-prize-more', 'stake-make-chance-less', 'stake-make-chance', 'stake-make-chance-more', 'stake-make-board', 'stake-make-solve', 'stake-make-result', 'stake-make-play']) {
    assert.ok(make.includes(`id="${id}"`), id);
    assert.match(code, new RegExp(`\\$\\('${id}'\\)`), id);
  }
  assert.match(make, /id="stake-make-solve"[^>]*>선생님, 나눠 보세요</);
  assert.match(make, /id="stake-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /\n {4}madeBoard: madeNow,\n/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 끝난 뒤의 단추, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['stake-title', 'home-stake-sample', 'home-stake-ask', 'home-stake-play', 'home-stake-pick', 'home-stake-make', 'home-stake-blank', 'stake-board', 'stake-count', 'stake-status', 'stake-pad', 'stake-split-box', 'stake-split-line', 'stake-to-first', 'stake-to-second', 'stake-run-box', 'stake-run', 'stake-tool', 'stake-more', 'make-stake']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="stake-title"', '</section>'), /<h2 id="stake-title">끊긴 내기 나누기<\/h2>/);
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-stake-make" class="menu-item"/);
  assert.match(pad, /id="stake-to-first" class="btn big sk-move first" type="button">가온 쪽으로 하나</);
  assert.match(pad, /id="stake-to-second" class="btn big sk-move second" type="button">나래 쪽으로 하나</);
  assert.match(pad, /id="stake-run" class="btn primary huge" type="button">끝까지 1,000번 해 보기</);
  assert.match(pad, /왜 그렇게 나누는지는 말하지 않아도 돼요\./);
  assert.match(html, /id="stake-more"[^>]*>더 많이 해 보기</);
  // 도구는 왼쪽 칸의 "왜 그럴까?" 바로 위에 있고, 단추 글은 대본에서 받는다
  const side = part('<section class="side" aria-label="힌트">', '</section>');
  assert.ok(side.indexOf('id="samecut-tool"') < side.indexOf('id="stake-tool"'));
  assert.ok(side.indexOf('id="stake-tool"') < side.indexOf('id="why"'));
  assert.match(side, /id="stake-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 격자 따라 똑같이 자르기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="samecut-title"') < html.indexOf('id="stake-title"'));
  assert.ok(html.indexOf('id="stake-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(격자 따라 똑같이 자르기 다음)
  assert.match(read('src/main.js'), /samecut: createSamecut\(frame\), stake: createStake\(frame\), /);
  assert.match(read('src/check-main.js'), /\['stake', '끊긴 내기 나누기'\]/);
  assert.match(read('src/core/smaller.js'), /samecut: smallerSamecut, stake: smallerStake, /);
  assert.match(code, /smaller: \(round, turn\) => smallerStake\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  // 시계와 스스로 넘어가는 것이 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 도구는 처음 켤 때 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /ruleAside: true,/);
  // 도구의 이름은 다른 형식의 도구나 단계 이름과 겹치지 않는다
  assert.equal(T.tool.off, '남은 판 끝까지 늘어놓기');
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'stake.json')) {
    const other = read(`src/content/${name}`);
    assert.ok(!other.includes(T.tool.off), name);
    const parsed = JSON.parse(other);
    if (parsed.tool?.off) assert.notEqual(parsed.tool.off, T.tool.off, name);
  }
});

test('화면: 판에는 누르는 것이 없다. 두 사람은 색만이 아니라 모양과 무늬와 글자로도 다르다. 이름은 sk-로 시작한다', () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const block = (selector) => plain.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))[1];
  assert.doesNotMatch(board, /createElement\('button'\)|el\('button'/);
  // 사탕을 옮기는 단추는 큰 단추다(48px 넘게)
  assert.match(pad, /class="btn big sk-move/);
  // 가온은 동그라미와 점무늬, 나래는 각진 네모와 빗금. 마저 던진 판은 점선 테두리
  assert.match(plain, /\.sk-mark\.first,\n\.sk-chip\.first \{[^}]*border-radius: 50%;[^}]*radial-gradient/);
  assert.match(plain, /\.sk-mark\.second,\n\.sk-chip\.second \{[^}]*border-radius: 3px;[^}]*repeating-linear-gradient/);
  assert.match(block('.sk-chip.after'), /dashed/);
  assert.match(block('.sk-part.first'), /radial-gradient/);
  assert.match(block('.sk-part.second'), /repeating-linear-gradient/);
  assert.match(block('.sk-friend.second'), /dashed/);
  assert.match(board, /chipNode\(side, view\.marks\[side\], at > row\.endAt\)/);
  // 이름은 sk-로 시작하고, 앞의 형식들의 칸에는 sk- 이름이 없다
  for (const name of new Set([...board.matchAll(/'(sk-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('sk-'));
  const before = css.replace(/\/\* ---- 끊긴 내기 나누기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.sk-|#stake-|#make-stake/);
  assert.doesNotMatch(css.match(/\/\* ---- 끊긴 내기 나누기[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'stake', level: 1, seed: 1, custom: false, mode: 'one', outcome: 'solved', hintsOpened: 0, answers: [], wrongCount: 0, moveCount: 3, seconds: 60, solution: { possible: true, kind: 'one' }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. 나눈 것이 경우의 수대로인지는 보지 않는다', () => {
  const tuning = tuningFor('stake');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /끊긴 내기 나누기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'stake'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1, splitFair: false }), finished({ id: 2, splitFair: true })], 'stake'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([], 'stake'), false);
  assert.equal(whyUnlocked([finished()], 'stake'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'stake'), false);
});
