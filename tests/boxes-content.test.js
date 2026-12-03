// 선 그어 칸 차지 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말의 칸 수가 다른 방법으로 따라간 것과 맞는지 본다.
// 한 일과 사실만 말한다(이기고 진 것은 칸의 수로), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 이름(점과 상자, 사슬)은 "왜 그럴까?"의 끝 장에만. 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard, linesOfText } from '../src/core/boxes-ladder.js';
import { LIMITS, sizeOk } from '../src/core/boxes.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { SHAPE } from '../src/ui/boxes-board.js';
import { drawnSet, followTrail, geometry, memoSolver } from './helpers/brute-boxes.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/boxes.json'));
const html = read('index.html');
const code = read('src/formats/boxes.js');
const board = read('src/ui/boxes-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 3, f: 4, n: 2, no: '첫 ', face: '내가 그은 선', total: 2 };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'rows', 'cols', 'drawn', 'first', 'trail', 'rings'];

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
const pad = part('id="boxes-pad"', 'id="allrects-pad"');
const count = part('id="boxes-count"', 'id="allrects-count"');
const make = part('id="make-boxes"', 'id="make-allrects"');
const own = [part('id="boxes-title"', 'id="allrects-title"'), part('id="boxes-tool"', 'id="allrects-tool"'), part('id="boxes-board"', 'id="allrects-board"'), count, pad, part('id="boxes-swap"', '</div>'), make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 마지막 "왜 그럴까?" 장(이름을 붙이는 곳) */
const naming = (path) => path.startsWith(`why[${T.why.length - 1}]`);

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다. 판 고르기의 그림은 그 단계의 판이다', () => {
  assert.equal(T.title, '선 그어 칸 차지');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['작은 판', '어디를 내줄까?', '줄을 받았을 때', '먼저 할까 나중에 할까', '잘 두는 선생님', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  const modes = LADDER.filter((rung) => rung.mode !== 'make').map((rung) => rung.mode);
  assert.deepEqual(Object.keys(T.home.ask), modes);
  assert.deepEqual(Object.keys(T.rules), [...modes, 'made']);
  assert.deepEqual(Object.keys(T.hints), [...modes, 'made']);
  assert.deepEqual(Object.keys(T.firsts), ['kid', 'teacher']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 끝나면 칸의 수와 누가 이겼는지만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.equal(fill(T.right.kid, { k: 3, n: 1 }), '선을 다 그었어요. 나는 3칸, 선생님은 1칸이에요. 내가 이겼어요.');
  assert.equal(fill(T.right.draw, { k: 3, n: 3 }), '선을 다 그었어요. 나는 3칸, 선생님도 3칸이에요. 비겼어요.');
  assert.equal(fill(T.right.empty, { f: 3, total: 1 }), '둘 다 잘 그으면 이 빈 판은 먼저 긋는 쪽이 3칸, 나중에 긋는 쪽이 1칸을 가져가요.');
  // 덧붙이는 말은 하나만: 왜 그럴까가 열렸다 → 빈 판의 사실 → 처음 자리 → 자리 바꾸기
  assert.match(code, /if \(finishedCount\(records\) === WHY_AFTER\) parts\.push\(T\.right\['why-invite'\]\);\s*\/\/[^\n]*\n\s*else if \(round\.board\.drawn\.length === 0\) parts\.push\(emptyLine\(solution\)\);/);
  // 판 아래에는 할 일 한 줄과 칸과 남은 선의 수만 적는다. 몇 번 눌렀는지, 몇 번 이겼는지는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /refuseCount|toolCount|replayCount|lostStreak|finishedCount/, line.trim());
  assert.doesNotMatch(code + board, /Math\.random/);
  // 끝나는 곳은 선을 다 그었을 때 하나뿐이다
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 1);
});

test('무르기와 처음으로가 없다(선생님과 두는 게임). 선생님은 뜸을 들이고 긋고, 판이 바뀌었으면 긋지 않는다', () => {
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
  assert.match(code, /undo\(\) \{\},\n\s*reset\(\) \{\},/);
  assert.match(code, /const THINK_MS = 900;/);
  assert.match(code, /if \(frame\.round !== round \|\| round\.trail\.length !== turns \|\| round\.done\) return;/);
});

test('규칙 설명은 세 문장 안이고, 네 번째 변을 그으면 칸을 갖고 한 번 더 긋는 것, 칸이 많은 쪽이 이기고 같으면 비기는 것을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, text] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(text) <= 3, key);
    assert.match(text, /칸의 네 번째 변을 그은 사람이 그 칸을 갖고 한 번 더 그어요\./, key);
    assert.match(text, /선을 다 그었을 때 칸이 더 많은 쪽이 이기고, 같으면 비겨요\./, key);
  }
  for (const key of ['order', 'made']) assert.match(T.rules[key], /먼저 그을지 나중에 그을지 골라요\.$/);
  assert.match(T.rules.best, /끝까지 따져서 그어요\.$/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 104);
  const mine = guides[92];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^판의 크기를 고르고, 두 점 사이를 눌러 처음부터 그어 둘 선을 그어요\./);
  assert.match(mine, /나중에 긋는 쪽이 이기는 판을 만들 수 있을까요\?$/);
  assert.ok(sentenceCount(T.make.intro) <= 3);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|사슬|점과 상자|두 칸 남기|내주면 이겨/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[ruleKey\(round\)\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.labels.level, { no: '첫 ', k: 2, face: T.labels.faces.open }), '위에서 첫 번째 줄의 가로선, 왼쪽에서 2번째, 아직 긋지 않은 선');
  assert.equal(fill(T.replay.took, { n: 2 }), '이 선으로 칸을 2개 가졌어요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(said + own, /점수|순위|레벨|연속|초 남|남은 시간|별/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), ...Object.values(T.solution).filter((text) => !/^note/.test(text)), ...Object.values(T.make).filter((text) => text !== T.make.picture), ...T.why.map((slide) => slide.say)];
  for (const text of spoken.filter((item) => /[.?!]$/.test(item))) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of [...Object.values(T.status), ...Object.values(T.firsts), ...Object.values(T.turn)]) assert.match(fill(text, VALUES), /요$/, text);
  for (const text of [T.solution['note-kid'], T.solution['note-teacher'], T.make.picture, ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) assert.match(text, /요$/, text);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(점과 상자, 사슬)은 "왜 그럴까?"의 끝 장에서만 말한다. "두 칸 남기기"는 그 생각을 보인 3장부터다. 규칙 글, 힌트, 판, 첫 화면에는 없다', () => {
  for (const [path, text] of strings) {
    if (naming(path)) continue;
    assert.doesNotMatch(text, /점과 상자|사슬/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /점과 상자|사슬|두 칸 남기/);
  for (const [path, text] of strings.filter(([path]) => !path.startsWith('why[2]') && !path.startsWith('why[3]'))) assert.doesNotMatch(text, /두 칸 남기/, `${path}: ${text}`);
  assert.match(T.why.at(-1).say, /^이 놀이는 점과 상자라는 이름으로 알려져 있어요\. 줄줄이 이어진 칸은 사슬이라고 불러요\./);
  // 이진법은 이 형식에 없다
  assert.doesNotMatch(said + code, /이진법|toString\(2\)/);
});

/** 그림의 판 */
const figureBoard = (item) => ({ rows: item.rows, cols: item.cols, drawn: linesOfText(item.drawn) });
/** 그림을 끝까지 따라간 칸 수(점 자리로 다시 센다) */
const followed = (item) => followTrail(item.rows, item.cols, linesOfText(item.drawn), item.trail, item.first);
/** 그림의 글 "a 대 b" */
const scoreOf = (note) => note.match(/(\d+) 대 (\d+)/).slice(1).map(Number);
const memo = new Map();
/** 다른 방법으로 구한, 앞의 선 prefix를 그은 뒤 둘 다 잘 그을 때 끝의 (빨간 쪽 칸 − 파란 쪽 칸) */
function bestAfter(item, prefix) {
  const key = `${item.rows}x${item.cols}`;
  if (!memo.has(key)) memo.set(key, memoSolver(geometry(item.rows, item.cols)));
  const now = followTrail(item.rows, item.cols, linesOfText(item.drawn), prefix, item.first);
  const future = memo.get(key).value(now.drawn);
  return now.kid - now.teacher + (now.next === 'kid' ? future : -future);
}

test('"왜 그럴까?": 다섯 장이고 장마다 세 문장 안이다. 그림의 칸 수는 점 자리로 따라간 것과 같고, 가른 선 뒤로는 둘 다 잘 그은 값이다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  // 그림마다: 끝까지 그은 그림의 칸 수와 글의 "a 대 b"
  for (const slide of T.why) {
    for (const item of slide.figures) {
      const now = followed(item);
      const over = item.trail.length + linesOfText(item.drawn).length === geometry(item.rows, item.cols).segments.length;
      if (over) assert.deepEqual([now.kid, now.teacher], scoreOf(item.note), item.note);
      for (const line of item.rings) assert.ok(item.trail.includes(line), item.note);
    }
  }
  const [first, second, third, fourth, fifth] = T.why;
  // 1장: 두 칸을 다 가져간 뒤 세 칸을 내주어 2 대 3. 다 가져간 뒤에는 어디에 그어도 지고, 처음 자리는 1칸 차로 이기는 자리였다
  const [took, end] = first.figures;
  assert.deepEqual(took.trail, end.trail.slice(0, 2));
  assert.equal(bestAfter(took, took.trail), -1);
  assert.equal(bestAfter(took, []), 1);
  assert.equal(bestAfter(end, end.trail.slice(0, 3)), -1);
  assert.match(first.say, /2 대 3으로 졌어요\.$/);
  // 2장: 한 칸을 내주면 3 대 1, 세 칸을 내주면 1 대 3(둘 다 그 뒤는 잘 그은 값). 한 칸을 내주는 것이 가장 좋다
  const [single, three] = second.figures;
  assert.equal(bestAfter(single, single.trail.slice(0, 1)), 2);
  assert.equal(bestAfter(three, three.trail.slice(0, 1)), -2);
  assert.equal(bestAfter(single, []), 2);
  assert.match(second.say, /한 칸을 내주면 3 대 1, 세 칸을 내주면 1 대 3이에요\.$/);
  // 3장: 세 칸 줄을 받아 다 가져가면 3 대 3, 한 칸만 갖고 끝의 선을 그으면 4 대 2(처음 자리의 가장 좋은 값)
  const [all, leave] = third.figures;
  assert.equal(bestAfter(all, all.trail.slice(0, 3)), 0);
  assert.equal(bestAfter(leave, leave.trail.slice(0, 2)), 2);
  assert.equal(bestAfter(leave, []), 2);
  assert.match(third.say, /다 가져가면 3 대 3인데, 두 칸을 남기니 4 대 2예요\.$/);
  // 4장: 마지막 줄에서는 다 가져가면 4 대 0이고(가장 좋은 값), 두 칸을 남기면 2 대 2
  const [whole, kept] = fourth.figures;
  assert.equal(bestAfter(whole, []), 4);
  assert.equal(bestAfter(kept, kept.trail.slice(0, 3)), 0);
  assert.match(fourth.say, /다 가져가면 4 대 0, 두 칸을 남기면 2 대 2예요\./);
  // 5장: 빈 가로 3칸 세로 2칸 판은 나중에 긋는 쪽이 4 대 2
  const empty = fifth.figures[0];
  assert.deepEqual([empty.rows, empty.cols, empty.drawn, empty.trail], [2, 3, '', []]);
  assert.equal(memoSolver(geometry(2, 3)).value(drawnSet(2, 3, [])), -2);
  assert.match(fifth.say, /나중에 긋는 쪽이 4 대 2로 이겨요\.$/);
  // 그림은 종이를 펼칠 때 그린다. 게임을 두 판 끝까지 둔 뒤에 열린다
  assert.match(code, /get nodes\(\) \{/);
  assert.match(code, /if \(!whyOpen\(frame\.records\(\)\)\) return null;/);
});

test('세 변 칸 보기: 어디에 그으라고 말하지 않는다. 처음 켜면 힌트 하나로 센다. 끝난 판에서는 누를 수 없다. 다른 형식의 도구 이름과 겹치지 않는다', () => {
  assert.deepEqual([T.tool.off, T.tool.on], ['세 변 칸 보기', '세 변 칸 감추기']);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /if \(round\.toolOn\) \{\s*round\.toolShown = true;/);
  assert.match(code, /\$\('boxes-tool'\)\.disabled = !playing;/);
  assert.match(part('id="boxes-tool"', 'id="allrects-tool"'), /id="boxes-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  assert.match(count, /숫자 3은 세 변이 그어진 칸, 주황 점선 띠는 그으면 세 변 칸이 생기는 선이에요/);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'boxes.json')) {
    assert.ok(!read(`src/content/${name}`).includes('세 변 칸'), name);
  }
});

test('직접 만들기: 판의 크기는 선 17개까지, 선생님은 먼저 긋는 쪽과 나중에 긋는 쪽의 칸 수와 가장 좋은 첫 선의 수를 말한다', () => {
  assert.equal(LIMITS.lines, 17);
  assert.ok(!sizeOk(3, 3));
  assert.match(make, /선이 17개까지인 판을 만들 수 있어요\./);
  assert.equal(fill(T.make.split, { k: 2, n: 4 }), '먼저 긋는 쪽이 2칸, 나중에 긋는 쪽이 4칸을 가져가요.');
  assert.match(code, /const outcome = value > 0 \? 'first-win' : value < 0 \? 'second-win' : 'draw';/);
  // 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 끝난 뒤의 단추, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['boxes-title', 'home-boxes-sample', 'home-boxes-ask', 'home-boxes-play', 'home-boxes-pick', 'home-boxes-make', 'home-boxes-blank', 'boxes-board', 'boxes-count', 'boxes-status', 'boxes-kid', 'boxes-teacher', 'boxes-left', 'boxes-tool-note', 'boxes-pad', 'boxes-order', 'boxes-first', 'boxes-second', 'boxes-first-line', 'boxes-turn-box', 'boxes-turn', 'boxes-tool', 'boxes-swap', 'boxes-replay', 'make-boxes', 'boxes-make-cols', 'boxes-make-rows', 'boxes-make-cols-fewer', 'boxes-make-cols-more', 'boxes-make-rows-fewer', 'boxes-make-rows-more', 'boxes-make-clear', 'boxes-make-board', 'boxes-make-solve', 'boxes-make-result', 'boxes-make-play', 'boxes-make-picture']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  const card = visibleText(part('id="boxes-title"', '</section>'));
  assert.ok(card.includes(T.home.ask.play));
  assert.ok(card.includes(T.title));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-boxes-make" class="menu-item"/);
  // 카드는 별까지 몇 년 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="faraway-title"') < html.indexOf('id="boxes-title"'));
  assert.ok(html.indexOf('id="boxes-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(별까지 몇 년 다음)
  assert.match(read('src/main.js'), /faraway: createFaraway\(frame\), boxes: createBoxes\(frame\), /);
  assert.match(read('src/check-main.js'), /\['boxes', '선 그어 칸 차지'\]/);
  assert.match(read('src/core/smaller.js'), /faraway: smallerFaraway, boxes: smallerBoxes, /);
  assert.match(code, /smaller: \(round, turn\) => smallerBoxes\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  // 사다리에 답이 없는 판이 없어서 "불가능해요" 단추가 없다
  assert.doesNotMatch(pad, /불가능해요/);
});

test('화면: 1180×820에서 가장 넓은 판(가로 5칸)과 가장 높은 판(세로 3칸)도 선마다 누르는 자리가 44픽셀을 넘는다. 색만으로 알리지 않는다', () => {
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 12 - 2 * 2;
  // 판 칸의 높이는 1180×820에서 380픽셀로 잡는다(규칙 글이 왼쪽 칸에 있다)
  const height = 380;
  for (let rows = LIMITS.rows.min; rows <= LIMITS.rows.max; rows++) {
    for (let cols = LIMITS.cols.min; cols <= LIMITS.cols.max; cols++) {
      if (!sizeOk(rows, cols)) continue;
      const cell = Math.min(middle / (cols + 2 * SHAPE.PAD), height / (rows + 2 * SHAPE.PAD), SHAPE.MAX_CELL);
      // 이웃한 두 선의 가운데 사이는 0.7칸쯤이다. 가운데에서 그 반 안을 누르면 늘 그 선이 골라진다
      assert.ok(Math.SQRT1_2 * cell >= 44, `${rows}x${cols}: ${Math.SQRT1_2 * cell}`);
    }
  }
  assert.ok(SHAPE.REACH >= Math.SQRT1_2 / 2);
  // 내 선은 실선, 선생님 선은 점선. 내 칸은 동그라미, 선생님 칸은 점선 네모, 처음부터 닫힌 칸은 가위표
  assert.match(css, /\.bx-line\.teacher \{[^}]*stroke-dasharray/);
  assert.doesNotMatch(css.match(/\.bx-line\.kid \{[^}]*\}/)[0], /dasharray/);
  assert.match(board, /make\('circle', \{ cx, cy, r: 22 \}, 'bx-mark'\)/);
  assert.match(board, /make\('rect', \{ x: cx - 20, y: cy - 20, width: 40, height: 40 \}, 'bx-mark'\)/);
  assert.match(css, /\.bx-box\.teacher \.bx-mark \{[^}]*stroke-dasharray/);
  assert.match(board, /'bx-ready-label'/);
  assert.match(css, /\.bx-give \{[^}]*stroke-dasharray/);
  // 그림과 표시는 누르는 것을 가로막지 않는다. 선을 글자판으로도 누를 수 있다
  assert.match(css, /\.bx-box,\s*\.bx-ready,[^{]*\{\s*pointer-events: none;/);
  assert.match(board, /role: 'button'/);
  // 그림 이름은 bx-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(bx-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('bx-'));
  const before = read('src/app.css').replace(/\/\* ---- 선 그어 칸 차지[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.bx-|#boxes-|#make-boxes/);
  assert.doesNotMatch(read('src/app.css').match(/\/\* ---- 선 그어 칸 차지[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

/** 끝까지 둔 게임의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'boxes', level: 1, seed: 1, custom: false, mode: 'play', outcome: 'solved', hintsOpened: 0, answers: [], moveCount: 2, seconds: 60, chose: false, assigned: true, choseWinner: true, winner: 'kid', rematch: false, solution: { possible: true }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. 지지 않는 자리에서 이긴 판이 "한 번에 빠르게"다. "왜 그럴까?"는 게임을 두 판 끝까지 둔 뒤에 열린다', () => {
  const tuning = tuningFor('boxes');
  assert.deepEqual([tuning.startLevel, tuning.bottomLevel, tuning.topLevel, tuning.hintCount, tuning.fastWin, tuning.whyAfter], [1, 1, 5, 2, true, 'finished']);
  assert.match(read('src/core/level.js'), /선 그어 칸 차지\(모두 임시\)/);
  assert.deepEqual(recommend([], 'boxes'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'boxes'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  // 비긴 판, 자리를 바꿔 다시 둔 판, 힌트(세 변 칸 보기)를 연 판은 "한 번에 빠르게"가 아니다
  for (const more of [{ winner: 'draw' }, { choseWinner: false }, { rematch: true }, { hintsOpened: 1 }]) assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, ...more })], 'boxes').offerHarder, false, JSON.stringify(more));
  assert.equal(whyUnlocked([finished()], 'boxes'), true);
  assert.match(code, /choseWinner: seat === null \? null : seat !== 'lose',/);
});
