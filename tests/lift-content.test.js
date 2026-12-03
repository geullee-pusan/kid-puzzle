// 두 단추 승강기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 가장 적게 누르는 횟수는 사실로만 말한다, 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(누를 때마다 정한 수만큼만 움직인다)은 "왜 그럴까?"에서만, 이름(최대공약수)은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, LADDER_FLOORS, generateBoard } from '../src/core/lift-ladder.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteFewest, bruteStuck, walk } from './helpers/brute-lift.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/lift.json'));
const html = read('index.html');
const code = read('src/formats/lift.js');
const board = read('src/ui/lift-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 4, f: 3, n: 9, no: 3, total: 20, face: '1, 3, 5', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'building', 'line'];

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
const pad = part('id="lift-pad"', 'id="guessbig-pad"');
const foot = part('id="lift-count"', 'id="guessbig-count"');
const make = part('id="make-lift"', 'id="make-guessbig"');
const tool = part('id="lift-tool"', 'id="why"');
const own = [part('id="lift-title"', 'id="guessbig-title"'), tool, part('id="lift-board"', 'id="guessbig-board"'), foot, pad, make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const paint = (floors, up, down, start = 1) => ({ floors, up, down, start, task: 'paint', goal: null, fewest: false });

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '두 단추 승강기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['가고 싶은 층', '모두 칠하기', '못 가는 층', '가장 적게 누르기', '낮은 건물', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  // 3단계의 그림은 처음 만나는 못 가는 층이다
  const no = generateBoard(3, T.levels[2].picture.seed).board;
  assert.equal(bruteFewest(no).fewest.has(no.goal), false);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['far', 'go', 'maybe', 'paint', 'short']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['far', 'go', 'made', 'maybe', 'paint', 'short']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 가장 적게 누르는 횟수는 사실로만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  for (const key of ['possible-press', 'possible-press-untried']) assert.match(fill(T.play[key], { n: 5 }), /^이 판은 5층에 갈 수 있어요\./);
  assert.equal(fill(T.right.fewest, { k: 6 }), '가장 적게는 6번이에요.');
  assert.match(code, /parts\.push\(fill\(T\.right\.fewest, \{ k: solution\.min \}\)\);/);
  // 다 칠했다고 했을 때 다르면 빠진 수와 더 칠한 수만 말한다(어느 층인지는 말하지 않는다)
  assert.equal(fill(T.play['check-missed'], { k: 2 }), '칠하지 않은 층 가운데 승강기가 갈 수 있는 층이 2개 있어요.');
  assert.equal(fill(T.play['check-extra'], { k: 1 }), '칠한 층 가운데 승강기가 갈 수 없는 층이 1개 있어요.');
  assert.match(code, /if \(result\.missed\.length > 0\) lines\.push\(fill\(T\.play\['check-missed'\], \{ k: result\.missed\.length \}\)\);/);
  // 가장 적게 누르기 판은 더 많이 눌러 닿으면 틀렸다고 하지 않고 지금까지 가장 적은 횟수와 물음만 말한다
  assert.equal(fill(T.play['far-more'], { k: 7, n: 8, f: 6 }), '7번 눌러서 8층에 왔어요. 지금까지 가장 적게 온 것은 6번이에요. 더 줄일 수 있을까요?');
  assert.match(code, /if \(!round\.board\.fewest \|\| presses === solution\.min\) \{/);
  // 끝나는 곳: 가려는 층에 닿기, 다 칠하기, 못 가는 층의 "불가능해요"
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 3);
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 누른 횟수와 (가장 적게 누르기 판에서) 지금까지 가장 적게 온 횟수만 적는다. 무른 수나 틀린 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|moveCount|impossibleCount|toolCount|stillCount|checkCount|solution\.min/, line.trim());
  assert.equal([...foot.matchAll(/<strong/g)].length, 2);
  assert.match(visibleText(foot), /누른 횟수\s+0\s+번/);
});

test('움직이지 않는 누름은 사실 한 줄로 말한다. 무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(fill(T.status.top, { n: 9 }), '맨 위가 9층이라 못 올라가요');
  assert.equal(T.status.bottom, '1층보다 낮아져서 못 내려가요');
  assert.equal(fill(T.status.stuck, { n: 3 }), '3층에서는 두 단추가 안 움직여요');
  assert.match(code, /flash = button === 'u' \? fill\(T\.status\.top, \{ n: board\.floors \}\) : T\.status\.bottom;/);
  assert.equal(T.play.undo, '무르기 전 층으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 층으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /if \(stuckAt\(board, next\) && !round\.stuckSaid\) \{\s*round\.stuckSaid = true;/);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다
  for (const text of Object.values(T.status)) assert.ok([...fill(text, { n: 20 })].length <= 22, text);
});

test('규칙 설명은 세 문장 안이다. 두 단추와 움직이지 않는 때를 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${fill(T.rules.lift, VALUES)} ${fill(ask, VALUES)}`) <= 3);
  assert.equal(`${fill(T.rules.lift, { k: 3, n: 2, total: 9 })} ${fill(T.asks.go, { f: 5 })}`, '올라가기 단추는 3층 올라가고, 내려가기 단추는 2층 내려가요. 맨 위 9층보다 높아지거나 1층보다 낮아지는 단추는 눌러도 움직이지 않아요. 5층에 가 보세요.');
  // 못 가는 층이 섞이는 단계의 가기 판에만 "불가능해요" 단추가 있다
  assert.match(code, /const hasImpossible = \(round\) => round\.board\.task === 'go' && \['maybe', 'short'\]\.includes\(round\.mode\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 105);
  const mine = guides[102];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^건물 높이와 두 단추, 처음 층을 정하면 선생님이 갈 수 있는 층을 칠하고 못 가는 까닭을 말해 줘요\./);
  assert.match(mine, /못 가는 층이 생길까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|뛰어 세|공약수|배수|나누어떨어|짝수|홀수|건너뛰/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
    // 수 뒤에는 "층", "번", "개"를 붙여서 받침에 따라 말이 바뀌지 않는다
    assert.doesNotMatch(text, /\{(n|k|f|no|total)\}(이에요|예요|이|가|은|는|을|를)[ .,]/, path);
  }
  assert.equal(fill(T.right['reason-divisor'], { face: '1, 3, 5, 7, 9' }), '갈 수 있는 층은 1, 3, 5, 7, 9층뿐이에요.');
  assert.equal(fill(T.right['reason-stuck'], { face: '1층 → 6층 → 3층' }), '승강기는 1층 → 6층 → 3층으로 가고, 거기서는 두 단추 모두 움직이지 않아요.');
  assert.equal(fill(T.buttons.up, { k: 3 }), '▲ 3층 올라가기');
  assert.equal(fill(T.buttons.down, { n: 2 }), '▼ 2층 내려가기');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요|별/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.rules.lift, ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.possible, T.solution.paint, T.solution.impossible, ...Object.entries(T.make).filter(([key]) => !['floors', 'step', 'start'].includes(key)).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const key of ['path-note', 'ring-note', 'steps-note', 'fewest-note']) assert.match(T.solution[key], /요$/);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
  // 처음 화면의 카드 글에는 수와 "가장 적게"가 없다(다른 형식의 검사)
  assert.doesNotMatch(visibleText(part('id="lift-title"', '</section>')), /\d|가장 적게/);
  for (const text of Object.values(T.home.ask)) assert.doesNotMatch(text, /\d|가장 적게/);
});

test('까닭은 "왜 그럴까?"에서만, 이름(최대공약수)은 그 끝 장에서만 꺼낸다. 도구는 어느 층에 못 가는지 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /공약수|배수|나누어떨어/, path);
    assert.doesNotMatch(text, /짝수|홀수|나머지/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /더하거나 빼|뛰어 센|뛰어 세/, path);
  }
  // 다른 형식의 검사가 첫 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다
  assert.doesNotMatch(own, /공약수|배수|나누어떨어|짝수|홀수|나머지|바뀌지 않|두 색|세 색|같은 색|다른 색|색마다|한 색|이진|제곱|곱하기|몇 판/);
  assert.match(T.why.at(-1).say, /^두 수를 모두 나누어떨어지게 하는 가장 큰 수를 최대공약수라고 불러요\./);
  // 같은 생각을 먼저 만난 형식을 끝 장에서 이어 준다
  for (const name of ['jugs', 'pins', 'nopay', 'diagonal']) assert.ok(T.why.at(-1).say.includes(JSON.parse(read(`src/content/${name}.json`)).title), name);
  // 도구의 이름: 하는 일만 말한다. 다른 형식의 도구 이름이나 단계 이름과 겹치지 않는다
  assert.deepEqual([T.tool.off, T.tool.on], ['다녀온 층 보기', '다녀온 층 감추기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'lift.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    if (other.title) assert.notEqual(other.title, T.title, name);
    assert.ok(!JSON.stringify(other).includes('다녀온 층'), name);
  }
  // 도구는 다녀온 층에 동그라미를 찍고 그 층을 적을 뿐이다. 처음 켜면 힌트 하나로 센다
  assert.match(code, /const dots = reasonShown\(round, solution\) \? solution\.reach : round\.toolOn && playing \? round\.seen : null;/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  // 다녀온 층은 무른 뒤에도 남는다(한 번 서 본 것은 사실이다)
  assert.match(code, /if \(!round\.seen\.includes\(next\)\) round\.seen = \[\.\.\.round\.seen, next\]\.sort\(\(a, b\) => a - b\);/);
  assert.doesNotMatch(code.slice(code.indexOf('function undo()'), code.indexOf('// ---- 칠하기 ----')), /round\.seen/);
});

test('"왜 그럴까?": 한 층씩 건너뛴다 → 누를 때마다 정한 수만큼 → 모든 층에 가는 승강기 → 낮은 건물에서 멈춘다 → 이름. 그림을 다른 방법으로 다시 따진다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 10층에 4층과 6층, 1층에서 다녀온 층은 1, 3, 5, 7, 9층이고 4층에는 못 간다
  const row = first.figures[0].building;
  const rowReach = bruteFewest(paint(row.floors, row.up, row.down)).reach;
  assert.deepEqual(row.dots, rowReach);
  assert.ok(!rowReach.includes(row.goal));
  assert.match(first.say, /1, 3, 5, 7, 9층뿐이었어요\./);
  // 둘째 장: 1층에서 올라가기, 올라가기, 내려가기, 올라가기로 지나는 층
  assert.deepEqual(walk(paint(10, 4, 6), ['u', 'u', 'd', 'u']), second.figures[0].line);
  // 셋째 장: 10층에 3층과 2층이면 모든 층, 올라가기 한 번과 내려가기 한 번이면 한 층 위
  const all = third.figures[0].building;
  assert.deepEqual(all.dots, bruteFewest(paint(all.floors, all.up, all.down)).reach);
  assert.equal(all.dots.length, all.floors);
  assert.deepEqual(walk(paint(10, 3, 2), ['u', 'd']), third.figures[1].line);
  // 넷째 장: 6층에 5층과 3층은 1, 6, 3층을 지나 3층에서 멈춘다(두 단추 모두 움직이지 않는다). 2, 4, 5층에는 못 간다
  const low = fourth.figures[0].building;
  const lowBoard = paint(low.floors, low.up, low.down);
  assert.deepEqual(walk(lowBoard, ['u', 'd']), [...low.path, low.here]);
  assert.deepEqual(low.dots, bruteFewest(lowBoard).reach);
  assert.ok(bruteStuck(lowBoard, low.here));
  assert.match(fourth.say, /^그런데 /);
  assert.match(fourth.say, /2, 4, 5층에는 끝내 못 가요\./);
  // 끝 장: 4와 6은 2, 3과 6은 3. 건물이 넉넉히 높아 처음 층에서 그 수씩 떨어진 층에 모두 간다
  for (const [figure, d] of [[fifth.figures[0], 2], [fifth.figures[1], 3]]) {
    const { floors, up, down, dots } = figure.building;
    assert.deepEqual(dots, bruteFewest(paint(floors, up, down)).reach);
    assert.deepEqual(dots, Array.from({ length: floors }, (_, i) => i + 1).filter((floor) => (floor - 1) % d === 0));
    assert.ok(figure.note.includes(`${d}`));
  }
  assert.match(code, /if \(item\.line\) return lineCard\(pathText\(item\.line\), item\.note\);/);
});

test('풀이와 직접 만들기: 가기 판은 가장 적게 누르는 차례, 칠하기 판과 못 가는 층은 갈 수 있는 층과 가장 적은 횟수를 보인다', () => {
  assert.equal(fill(T.solution.possible, { k: 3 }), '가장 적게 3번 누르면 돼요. 한 가지 차례를 보여 줄게요.');
  assert.equal(fill(T.make.reach, { face: '1, 3, 5', k: 3 }), '갈 수 있는 층은 1, 3, 5층, 모두 3개예요.');
  assert.equal(fill(T.make.divisor, { no: 1, f: 2, face: '2, 4' }), '갈 수 있는 층은 모두 1층에서 2층씩 떨어져 있어요. 그래서 2, 4층에는 못 가요.');
  // 선생님이 하는 말은 테스트가 부르는 순수 함수(madeAnswer)가 정한다
  assert.match(code, /const result = madeAnswer\(board\);\s*const line = result\.parts\.map\(\(\[key, values\]\) => fill\(T\.make\[key\], values\)\)\.join\(' '\);/);
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  for (const id of ['lift-make-floors-less', 'lift-make-floors', 'lift-make-floors-more', 'lift-make-up-less', 'lift-make-up', 'lift-make-up-more', 'lift-make-down-less', 'lift-make-down', 'lift-make-down-more', 'lift-make-start-less', 'lift-make-start', 'lift-make-start-more', 'lift-make-board', 'lift-make-solve', 'lift-make-result', 'lift-make-play']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  // 만들기 화면의 단추는 모두 이어져 있다
  for (const name of ['floors-less', 'floors-more', 'up-less', 'up-more', 'down-less', 'down-more', 'start-less', 'start-more']) assert.ok(code.includes(`['${name}', `), name);
  assert.match(code, /\$\(`lift-make-\$\{name\}`\)\.addEventListener\('click'/);
  assert.match(code, /\$\('lift-make-solve'\)\.addEventListener\('click', solveDraft\);/);
  assert.match(code, /\$\('lift-make-play'\)\.addEventListener\('click', playDraft\);/);
  assert.match(make, /id="lift-make-solve"[^>]*>선생님, 칠해 보세요</);
  assert.match(make, /id="lift-make-play"[^>]*>내가 칠해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard: madeNow,\n/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['lift-title', 'home-lift-sample', 'home-lift-ask', 'home-lift-play', 'home-lift-pick', 'home-lift-make', 'home-lift-blank', 'lift-board', 'lift-count', 'lift-status', 'lift-moves', 'lift-best-line', 'lift-best', 'lift-path', 'lift-seen-line', 'lift-seen', 'lift-pad', 'lift-up', 'lift-down', 'lift-paint-box', 'lift-check', 'lift-maybe', 'lift-impossible', 'lift-tool', 'make-lift']) {
    assert.ok(html.includes(`id="${id}"`), id);
    if (!id.startsWith('home-') && id !== 'lift-title' && id !== 'make-lift') assert.ok(code.includes(`'${id}'`), id);
  }
  assert.match(part('id="lift-title"', '</section>'), /<h2 id="lift-title">두 단추 승강기<\/h2>/);
  assert.ok(visibleText(part('id="lift-title"', '</section>')).includes(T.home.ask.go));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-lift-make" class="menu-item"/);
  assert.match(pad, /id="lift-impossible"[^>]*>불가능해요</);
  assert.match(pad, /id="lift-check"[^>]*>다 칠했어요</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(tool, /id="lift-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 모자 게임 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="hatgame-title"') < html.indexOf('id="lift-title"'));
  assert.ok(html.indexOf('id="lift-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(모자 게임 다음)
  assert.match(read('src/main.js'), /hatgame: createHatgame\(frame\), lift: createLift\(frame\), /);
  assert.match(read('src/check-main.js'), /\['lift', '두 단추 승강기'\]/);
  assert.match(read('src/core/smaller.js'), /hatgame: smallerHatgame, lift: smallerLift, /);
  assert.match(code, /smaller: \(round, turn\) => smallerLift\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  // 타이머와 움직이는 그림이 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 만드는 화면은 만드는 화면들 안에 있고, 그 뒤에 틀의 스크립트가 한 번만 있다
  assert.equal([...html.matchAll(/<script type="module" src="\/src\/main\.js"><\/script>/g)].length, 1);
  assert.equal([...html.matchAll(/<main\b/g)].length, [...html.matchAll(/<\/main>/g)].length);
  assert.equal([...html.matchAll(/<section\b/g)].length, [...html.matchAll(/<\/section>/g)].length);
  assert.match(html.slice(html.indexOf('id="make-lift"')), /<\/main>\s*<\/section>\s*<script type="module" src="\/src\/main\.js"><\/script>\s*<\/body>\s*<\/html>\s*$/);
});

test('화면: 누르는 방은 44픽셀보다 높고, 사다리의 가장 높은 건물이 1180×820 화면의 판 자리에 굴리지 않고 들어간다. 표시는 색만이 아니다', () => {
  const block = (selector) => css.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))[1];
  const room = Number(block('.lf-room').match(/min-height:\s*(\d+)px/)[1]);
  const row = Number(block('.lf-row').match(/min-height:\s*(\d+)px/)[1]);
  const roof = Number(block('.lf-roof').match(/height:\s*(\d+)px/)[1]);
  const ground = Number(block('.lf-ground').match(/height:\s*(\d+)px/)[1]);
  assert.ok(room >= 44);
  assert.ok(row >= room);
  assert.doesNotMatch(block('.lf-room'), /margin:\s*[1-9]/);
  // 판 자리의 높이는 1180×820 화면에서 재 본 값이다(가운데 칸 592px − 판 아래 105px − 여백). 판 아래가 두 줄을 넘지 않게 지나온 층은 오른쪽 칸에 적는다
  const AREA = 432;
  let highest = 0;
  for (let level = 1; level <= 5; level++) for (let seed = 1; seed <= 40; seed++) highest = Math.max(highest, generateBoard(level, seed).board.floors);
  assert.equal(highest, LADDER_FLOORS);
  // 층마다 한 줄(방 + 위 테두리 1px), 지붕과 땅
  assert.ok(LADDER_FLOORS * (row + 1) + roof + ground <= AREA, `${LADDER_FLOORS * (row + 1) + roof + ground}`);
  assert.ok(foot.indexOf('lift-path') < 0);
  // 칠한 방은 빗금과 네모, 가려는 층은 점선과 깃발, 지나온 층은 고리, 다녀온 층은 채운 동그라미
  assert.match(block('.lf-row.painted .lf-room'), /repeating-linear-gradient/);
  assert.match(board, /if \(painted\.has\(floor\)\) room\.append\(el\('span', 'lf-mark', '■'\)\);/);
  assert.match(block('.lf-row.goal .lf-room'), /dashed/);
  assert.match(board, /'lf-flag'/);
  assert.match(block('.lf-ring'), /border-radius: 50%/);
  assert.match(block('.lf-dot'), /border-radius: 50%/);
  // 그림은 누르는 것을 막지 않는다
  for (const name of ['.lf-shaft', '.lf-seat']) assert.match(block(name), /pointer-events: none/);
  // 이름은 lf-로 시작하고, 앞의 형식들이 쓰지 않았다
  for (const name of new Set([...board.matchAll(/'(lf-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('lf-'));
  const before = read('src/app.css').replace(/\/\* ---- 두 단추 승강기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.lf-|#lift-|#make-lift/);
  // 이 형식의 그림에는 "start"라는 낱말이 없다(다른 형식의 검사)
  assert.doesNotMatch(read('src/app.css').slice(read('src/app.css').indexOf('/* ---- 두 단추 승강기')), /star/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'lift', level: 1, seed: 1, custom: false, mode: 'go', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'arrived', correct: true, guess: null }], wrongCount: 0, moveCount: 3, seconds: 30, solution: { possible: true, min: 3, reason: null, reach: [1, 2, 3, 4, 5, 6, 7, 8, 9], stuck: null, divisor: 1 }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 못 가는 층이 있는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('lift');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.match(read('src/core/level.js'), /두 단추 승강기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'lift'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.equal(whyUnlocked([finished()], 'lift'), false);
  const met = finished({ id: 3, level: 3, seed: 1, mode: 'maybe', answers: [{ t: 10, answer: [1, 3, 5, 7, 9], correct: true, guess: null }], solution: { possible: false, min: null, reason: 'divisor', reach: [1, 3, 5, 7, 9], stuck: null, divisor: 2 } });
  assert.equal(whyUnlocked([met], 'lift'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'lift'), false);
  assert.match(code, /solution: \{ possible: solution\.possible, min: solution\.min, reason: solution\.reason, reach: solution\.reach, stuck: solution\.stuck, divisor: solution\.divisor \},/);
});
