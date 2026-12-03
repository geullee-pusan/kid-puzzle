// 두 색 칠하기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(건넌 선의 수, 한쪽 뒤집기, 점 둘레 돌기)은 "왜 그럴까?"에서만, 이름(두 색 지도)은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, MIN_RADIUS, generateBoard } from '../src/core/twocolor-ladder.js';
import { MAKE_GRID, SHEET_H, SHEET_W, arrange, checkBoard, crossCounts, freshInfo, isDone, measure, solve, twoColouring } from '../src/core/twocolor.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteColourings, bruteMeets, bruteRing } from './helpers/brute-twocolor.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/twocolor.json'));
const html = read('index.html');
const code = read('src/formats/twocolor.js');
const board = read('src/ui/twocolor-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 4, f: 3, n: 5, no: 3, total: 10, face: '파랑 점무늬', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'lines', 'rings', 'fresh', 'paint', 'numbers', 'counts', 'pins'];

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
const pad = part('id="twocolor-pad"', 'id="fairrule-pad"');
const foot = part('id="twocolor-count"', 'id="fairrule-count"');
const own = [part('id="twocolor-title"', 'id="fairrule-title"'), part('id="twocolor-tool"', 'id="fairrule-deal"'), part('id="twocolor-board"', 'id="fairrule-board"'), foot, pad, part('id="make-twocolor"', 'id="make-fairrule"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const figures = T.why.flatMap((slide) => slide.figures);
/** 그림 하나를 판으로 */
const boardOf = (item) => ({ lines: item.lines, rings: item.rings ?? [], fresh: item.fresh ?? null, flip: 0 });

/** 다른 방법: 조각 안의 한 점이 직선의 어느 쪽인지, 동그라미 안인지로 구석 조각과 갈리는 선을 센다(끝에서 끝까지 그은 직선과 동그라미만 있는 판) */
function bruteCross(b) {
  const labels = measure(b).map((item) => item.label);
  const side = ([x, y]) => [
    ...b.lines.map(([x1, y1, x2, y2]) => Math.sign((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1))),
    ...(b.rings ?? []).map((ring) => {
      // 여러모꼴(둘레의 정수 자리) 안인가
      const poly = bruteRing(ring);
      let hit = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i];
        const [xj, yj] = poly[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
      }
      return hit ? 1 : -1;
    }),
  ];
  const corner = side([1, 1]);
  return labels.map((label) => side(label).filter((value, at) => value !== corner[at]).length);
}

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '두 색 칠하기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['두 색으로 칠하기', '선이 많은 판', '선 하나 더', '멈춘 선', '동그라미와 많은 선', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  // 4단계의 그림은 처음 만나는 안 되는 판이다
  assert.equal(solve(generateBoard(4, T.levels[3].picture.seed).board).possible, false);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['add', 'big', 'more', 'paint', 'stops']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['add', 'big', 'made', 'more', 'paint', 'stops']);
  assert.deepEqual(T.colours, ['파랑 점무늬', '노랑 줄무늬']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"에는 되는 판이라는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  for (const key of ['possible-press', 'possible-press-untried']) assert.match(T.play[key], /^이 판은 두 색으로 다 칠할 수 있어요\./);
  // 되는 판은 실제로 다 칠해야 끝난다. "불가능해요"로는 안 되는 판만 끝난다
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.match(code, /if \(correct\) \{\s*frame\.finish\('solved'\);\s*return;\s*\}/);
  assert.match(code, /if \(isDone\(round\.board, colours\)\) \{\s*arrive\(colours\);/);
  // 선 하나 더는 가장 적게 바꿔 맞추거나 "여기까지 할래요"로만 끝난다. 그 밖에는 바꾼 수를 말하고 더 적게 바꿀 수 있을지 묻는다
  assert.match(code, /const fewest = k === solution\.fewest;/);
  assert.match(code, /if \(fewest\) \{\s*frame\.finish\('solved'\);\s*return;\s*\}/);
  assert.equal(fill(T.play.fewer, { k: 5 }), '5조각을 바꿔서 다시 맞췄어요. 더 적게 바꿀 수 있을까요?');
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 4);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 칠한 조각 수(선 하나 더는 바꾼 조각 수와 가장 적게 바꿔 맞춘 수)만 적는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|tapCount|impossibleCount|countCount|halfCount|fewest/, line.trim());
  assert.match(visibleText(foot), /칠한 조각\s+0\s+개, 모두\s+0\s+개/);
  assert.match(code, /\$\('twocolor-best-line'\)\.hidden = !\(isRecord\(round\) && round\.best !== null\);/);
  for (const text of Object.values(T.play)) assert.doesNotMatch(text, /가장 적게|이보다 적게/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 누르면 색이 바뀌고 선을 사이에 둔 조각끼리 색이 달라야 한다고 말한다. 한 점에서만 닿는 것은 오른쪽 칸에 그림과 함께 말한다', () => {
  for (const ask of [T.asks.paint, T.asks.maybe]) assert.ok(sentenceCount(`${T.rules.paint} ${ask}`) <= 3);
  assert.ok(sentenceCount(`${T.rules.add} ${T.asks.add}`) <= 3);
  assert.equal(`${T.rules.paint} ${T.asks.maybe}`, '조각을 누를 때마다 색이 바뀌어요. 선을 사이에 두고 닿은 두 조각은 색이 달라야 해요. 두 색으로 다 칠할 수 있을까요?');
  assert.match(T.touch, /^한 점에서만 닿은 두 조각은 이웃이 아니라서/);
  assert.match(code, /drawSheet\(\$\('twocolor-touch'\), \{ board: TOUCH, colours: \[0, 1, 1, 0\], rings: \[0\], small: true \}\);/);
  // 보기 그림: 엇갈린 두 선의 대각선 두 조각은 한 점에서만 닿아 같은 색이어도 다 칠한 판이다
  const touch = { lines: [[0, 90, 240, 90], [120, 0, 120, 180]], rings: [], fresh: null, flip: 0 };
  assert.ok(isDone(touch, [0, 1, 1, 0]));
  assert.match(code, /const TOUCH = \{ lines: \[\[0, 90, 240, 90\], \[120, 0, 120, 180\]\], rings: \[\], fresh: null, flip: 0 \};/);
  // 1~3단계(모두 되는 판)에는 "불가능해요" 단추가 없다
  assert.match(code, /const hasImpossible = \(round\) => \['stops', 'big', 'made'\]\.includes\(round\.mode\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 105);
  const mine = guides[80];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^가장자리의 점 두 개를 누르면 끝에서 끝까지 직선이 그어져요\./);
  assert.match(mine, /다 칠할 수 없는 판도 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|늘 |\d|짝수|홀수|뒤집|통째|셋|두 색 지도/, hint);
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
  assert.equal(fill(T.labels.piece, { no: 2, face: T.colours[1] }), '2번째 조각, 노랑 줄무늬');
  assert.equal(fill(T.right['done-back'], { n: 6, k: 2 }), '6조각을 두 색으로 다 칠했어요. 2번 무르거나 되돌렸어요.');
  assert.equal(fill(T.right.reason, { n: 3 }), '굵은 동그라미를 친 점에는 조각 3개가 모여 있어요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.touch, ...Object.values(T.rules), ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.possible, T.solution.impossible, T.solution.fewest, ...Object.entries(T.make).filter(([key]) => !key.startsWith('picture')).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of [...Object.values(T.status), T['count-note'], T['half-note']]) assert.match(text, /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of [...Object.values(T.status), T['count-note'], T['half-note']]) assert.ok([...fill(text, { n: 12 })].length <= 24, text);
  for (const [key, text] of Object.entries(T.solution).filter(([name]) => name.endsWith('note'))) assert.match(text, /요$/, key);
  for (const item of figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭과 이름은 "왜 그럴까?"에서만 말하고, 이름(두 색 지도)은 그 끝 장에서만 꺼낸다. 도구는 될지 안 될지 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /두 색 지도/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /짝수|홀수|통째|뒤집|건넌 선|건너야/, path);
  }
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다(두 색의 이름과 겹친다는 말은 대본에 있다)
  assert.doesNotMatch(own.replace(/두 색 칠하기/g, ''), /짝수|홀수|두 색|같은 색|다른 색|색마다|한 색|두 색 지도/);
  assert.match(T.why.at(-1).say, /두 색 지도라고 불러요\.$/);
  // 도구의 이름: 판에 적은 것이 무엇인지만 말한다
  assert.deepEqual([T.tool.off, T.tool.on], ['점마다 조각 세기', '점마다 조각 세기 끄기']);
  assert.deepEqual([T.half.off, T.half.one, T.half.other], ['새 선 한쪽 보기', '새 선 다른 쪽 보기', '빗금 지우기']);
  assert.equal(T['count-note'], '점에 적힌 수는 그 점에 모인 조각의 수예요');
  // 다른 형식(직선으로 피자 자르기)의 도구 이름과 겹치지 않는다
  assert.notEqual(T.tool.off, JSON.parse(read('src/content/pizza.json')).tool.off);
  // 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.countShown \? 1 : 0\) \+ \(round\.halfShown \? 1 : 0\),/);
});

test('"왜 그럴까?": 막혔다 → 건넌 선의 수 → 하나 차이라 짝수 홀수로 칠한다 → 새 선은 한쪽을 뒤집는다 → 멈춘 점은 셋이 모여 부딪힌다 → 짝수 개면 된다, 이름', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  for (const item of figures) assert.equal(checkBoard(boardOf(item)), null, item.note);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 막힌 모습(이웃끼리 같은 색인 곳이 있다)과, 구석 조각에서 건넌 선의 수(다른 방법으로 센 것과 같다)
  const [stuck, numbered] = first.figures;
  const four = boardOf(stuck);
  const { pieces, pairs } = arrange(four);
  assert.equal(stuck.paint.length, pieces.length);
  assert.ok(pairs.some(([a, b]) => stuck.paint[a] !== -1 && stuck.paint[a] === stuck.paint[b]));
  assert.equal(numbered.numbers, 'cross');
  assert.deepEqual(crossCounts(four), bruteCross(four));
  assert.ok(Math.max(...crossCounts(four)) >= 4);
  // 둘째 장: 이웃한 두 조각은 수가 꼭 하나 차이이고, 짝수와 홀수로 칠하면 다 칠한 판이다
  const counts = bruteCross(four);
  for (const [a, b] of pairs) assert.equal(Math.abs(counts[a] - counts[b]), 1);
  assert.equal(second.figures[0].paint, 'parity');
  const parity = counts.map((value) => value % 2);
  assert.ok(bruteColourings(pieces.length, pairs).some((colours) => colours.every((colour, at) => colour === parity[at])));
  assert.match(second.say, /^어, /);
  // 셋째 장: 새 선을 그은 처음 모습에는 겹친 곳이 있고, 아래쪽 세 조각을 뒤집으면 다 칠한 판이다(가장 적게 바꾼 수)
  const added = boardOf(third.figures[0]);
  const info = freshInfo(added);
  assert.ok(!isDone(added, info.start));
  assert.ok(isDone(added, info.best));
  assert.equal(info.fewest, 3);
  const [x1, y1, x2, y2] = added.lines[added.fresh];
  const below = measure(added).map(({ label: [x, y] }) => (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1) > 0);
  info.best.forEach((colour, at) => assert.equal(colour !== info.start[at], below[at]));
  assert.equal(below.filter(Boolean).length, 3);
  assert.match(third.figures[1].note, /아래쪽 세 조각을 뒤집었어요$/);
  // 넷째 장: 멈춘 선의 점 둘레 세 조각을 차례로 칠하면 처음 조각과 부딪힌다. 그 점에는 조각 셋
  const tee = boardOf(fourth.figures[0]);
  assert.equal(solve(tee).possible, false);
  assert.equal(arrange(tee).pieces.length, 3);
  const teePairs = arrange(tee).pairs;
  assert.deepEqual(teePairs, [[0, 1], [0, 2], [1, 2]]);
  assert.deepEqual(fourth.figures[0].paint, [0, 1, 0]);
  assert.deepEqual(bruteMeets(tee).filter((item) => item.curves >= 2).map((item) => item.arms), [3]);
  assert.deepEqual(fourth.figures[1].pins, [0]);
  assert.match(fourth.say, /조각이 셋 모여 있었어요\.$/);
  // 끝 장: 동그라미가 있는 판과 가운데 네모 판은 만나는 점마다 조각이 짝수 개이고 다 칠할 수 있다
  const [ringy, square] = fifth.figures.map(boardOf);
  assert.ok(bruteMeets(ringy).filter((item) => item.curves >= 2).every((item) => item.arms === 4));
  assert.deepEqual(crossCounts(ringy), bruteCross(ringy));
  assert.ok(isDone(ringy, crossCounts(ringy).map((value) => value % 2)));
  assert.deepEqual(bruteMeets(square).filter((item) => item.curves >= 2).map((item) => item.arms).sort(), [2, 2, 2, 2, 4, 4]);
  assert.ok(isDone(square, twoColouring(square)));
  assert.match(first.say, /^선생님도 /);
});

test('풀이와 직접 만들기: 되는 판은 두 색으로 칠한 모습, 안 되는 판은 조각 수와 짚은 점, 선 하나 더는 처음과 가장 적게 바꾼 모습', () => {
  assert.equal(fill(T.solution.fewest, { k: 3 }), '가장 적게 3조각만 바꾸면 돼요. 한 가지 모습을 보여 줄게요.');
  assert.equal(fill(T.make.impossible, { n: 3 }), '이 판은 두 색으로 다 칠할 수 없어요. 굵은 동그라미를 친 점에 조각 3개가 모여 있어요.');
  assert.match(code, /if \(!draft \|\| draft\.lines\.length === 0 \|\| checkBoard\(draft\) !== null\) return null;/);
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  for (const why of ['same', 'edge', 'overlap', 'many', 'shape']) assert.ok(T.make[why], why);
  const make = part('id="make-twocolor"', 'id="make-fairrule"');
  for (const id of ['twocolor-make-undo', 'twocolor-make-clear', 'twocolor-make-board', 'twocolor-make-solve', 'twocolor-make-result', 'twocolor-make-play', 'twocolor-make-picture']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /id="twocolor-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="twocolor-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /bestOf: \(round\) => \(!isRecord\(round\) \|\| round\.best === null \? null : \{ value: -round\.best, name: fill\(T\.notebook\.best, \{ k: round\.best \}\) \}\),/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['twocolor-title', 'home-twocolor-sample', 'home-twocolor-ask', 'home-twocolor-play', 'home-twocolor-pick', 'home-twocolor-make', 'home-twocolor-blank', 'twocolor-board', 'twocolor-count', 'twocolor-status', 'twocolor-painted', 'twocolor-total', 'twocolor-changed', 'twocolor-best', 'twocolor-note', 'twocolor-pad', 'twocolor-colour-a', 'twocolor-colour-b', 'twocolor-touch', 'twocolor-touch-note', 'twocolor-stop', 'twocolor-maybe', 'twocolor-impossible', 'twocolor-tool', 'twocolor-half', 'make-twocolor']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="twocolor-title"', '</section>'), /<h2 id="twocolor-title">두 색 칠하기<\/h2>/);
  assert.ok(visibleText(part('id="twocolor-title"', '</section>')).includes(T.home.ask.paint));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-twocolor-make" class="menu-item"/);
  assert.match(pad, /id="twocolor-impossible"[^>]*>불가능해요</);
  assert.match(pad, /id="twocolor-stop"[^>]*hidden>여기까지 할래요</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="twocolor-tool"', 'id="why"'), /id="twocolor-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 숫자 덩굴 다음이다
  assert.ok(html.indexOf('id="vine-title"') < html.indexOf('id="twocolor-title"'));
  assert.ok(html.indexOf('id="twocolor-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(숫자 덩굴 다음)
  assert.match(read('src/main.js'), /vine: createVine\(frame\), twocolor: createTwocolor\(frame\), /);
  assert.match(read('src/check-main.js'), /\['twocolor', '두 색 칠하기'\]/);
  assert.match(read('src/core/smaller.js'), /vine: smallerVine, twocolor: smallerTwocolor, /);
  assert.match(code, /smaller: \(round, turn\) => smallerTwocolor\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 tc-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(tc-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('tc-'));
  const before = read('src/app.css').replace(/\/\* ---- 두 색 칠하기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.tc-|#twocolor-|#make-twocolor/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 공평한 규칙 만들기/, ''), /\.tc-|#twocolor-|#make-twocolor/);
});

test('화면: 가장 작은 조각과 직접 만들기의 점(누르는 자리)이 1180×820 화면에서 44픽셀을 넘는다. 두 색은 무늬로도 다르다', async () => {
  const { SIZES } = await import('../src/ui/twocolor-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이: 화면에서 잰 값은 404px(판 아래가 두 줄)이었다. 판 아래가 석 줄이어도 넉넉하게 370px로 잡는다
  const px = Math.min(middle / SIZES.WIDTH, 370 / SIZES.HEIGHT);
  assert.ok(2 * MIN_RADIUS * px >= 44, `가장 작은 조각 ${2 * MIN_RADIUS * px}`);
  const makePx = Math.min(middle / SIZES.MAKE_WIDTH, 370 / SIZES.MAKE_HEIGHT);
  assert.ok(2 * SIZES.DOT_HIT * makePx >= 44, `점 ${2 * SIZES.DOT_HIT * makePx}`);
  // 점끼리 누르는 동그라미가 겹치지 않는다
  assert.ok(2 * SIZES.DOT_HIT <= MAKE_GRID);
  assert.ok(SIZES.MAKE_PAD >= SIZES.DOT_HIT);
  assert.equal(SIZES.WIDTH, SHEET_W + 2 * SIZES.PAD);
  assert.equal(SIZES.HEIGHT, SHEET_H + 2 * SIZES.PAD);
  // 색만으로 알리지 않는다: 첫째 색은 점무늬, 둘째 색은 빗줄무늬, 겹친 이웃 사이는 줄지은 굵은 점, 새 선은 긴 점선, 빗금은 엇갈린 줄
  assert.match(board, /make\('circle', \{ cx: 5, cy: 5, r: 1\.8 \}, 'tc-mark-a'\)/);
  assert.match(board, /patternTransform: 'rotate\(45\)'/);
  assert.match(css, /\.tc-clash \{[^}]*stroke-dasharray/);
  assert.match(css, /\.tc-fresh \{[^}]*stroke-dasharray/);
  assert.match(board, /'M0,0L9,9M9,0L0,9'/);
  assert.match(css, /\.tc-swatch\.a \{[^}]*radial-gradient/);
  assert.match(css, /\.tc-swatch\.b \{[^}]*repeating-linear-gradient/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'twocolor', level: 1, seed: 1, custom: false, mode: 'paint', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done', correct: true, guess: null }], wrongCount: 0, tapCount: 4, seconds: 30, solution: { possible: true, odd: [], pieces: 4, fewest: null }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('twocolor');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /두 색 칠하기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'twocolor'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'twocolor'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'twocolor').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'twocolor'), false);
  const met = finished({ id: 3, level: 4, seed: 2, mode: 'stops', answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, odd: [0], pieces: 3, fewest: null } });
  assert.equal(whyUnlocked([met], 'twocolor'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'twocolor'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, odd: solution\.odd, pieces: solution\.pieces, fewest: solution\.fewest \},/);
});
