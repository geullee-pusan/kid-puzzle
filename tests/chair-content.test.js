// 의자 돌리기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(칸의 색과 등받이 갈래의 짝이 그대로)은 "왜 그럴까?"에서만, 이름(바뀌지 않는 것, 체스판 색칠)은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/chair-ladder.js';
import { MAX_SIDE, colourOf, kindOf } from '../src/core/chair.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteArea, bruteMin, bruteWalk } from './helpers/brute-chair.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/chair.json'));
const html = read('index.html');
const code = read('src/formats/chair.js');
const board = read('src/ui/chair-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 4, f: 3, n: 5, no: 3, total: 10, face: '동그라미 칸, 등받이 가로', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'w', 'h', 'boxes', 'chair', 'target', 'arrows', 'path', 'colour', 'dots', 'rings'];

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
const pad = part('id="chair-pad"', 'id="dframe-pad"');
const foot = part('id="chair-count"', 'id="dframe-count"');
const own = [part('id="chair-title"', 'id="dframe-title"'), part('id="chair-tool"', 'id="dframe-tool"'), part('id="chair-board"', 'id="dframe-board"'), foot, pad, part('id="make-chair"', 'id="make-dframe"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 칸 모양과 등받이 갈래의 말 */
const pairText = (w, pose) => T.pair[colourOf(w, pose.cell) * 2 + kindOf(pose.face)];

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '의자 돌리기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['돌려 보기', '바로 옆자리', '대각선과 먼 자리', '상자가 있는 방', '가장 적게 돌리기', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  // 2단계의 그림은 처음 만나는 안 되는 판(칸 두 개인 방)이다
  assert.equal(generateBoard(2, T.levels[1].picture.seed).board.w * generateBoard(2, T.levels[1].picture.seed).board.h, 2);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['boxes', 'far', 'fewest', 'next', 'turn']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['boxes', 'far', 'fewest', 'made', 'next', 'turn']);
  assert.deepEqual(T.faces, ['위쪽', '오른쪽', '아래쪽', '왼쪽']);
  assert.deepEqual(T.pair, ['동그라미 칸, 등받이 가로', '동그라미 칸, 등받이 세로', '세모 칸, 등받이 가로', '세모 칸, 등받이 세로']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"에는 되는 판이라는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  for (const key of ['possible-press', 'possible-press-untried']) assert.match(T.play[key], /^이 판은 의자를 점선 자리에 놓을 수 있어요\./);
  // 되는 판은 실제로 놓아야 끝난다. "불가능해요"로는 안 되는 판만 끝난다
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.match(code, /if \(correct\) \{\s*frame\.finish\('solved'\);\s*return;\s*\}/);
  assert.match(code, /if \(samePose\(pose, round\.board\.target\)\) \{\s*arrive\(\);/);
  // 기록 깨기 판은 가장 적은 횟수로 놓을 때나 "여기까지 할래요"로만 끝난다. 그 밖에는 횟수를 말하고 더 적게 돌릴 수 있을지 묻는다
  assert.match(code, /const fewest = k === solution\.min;/);
  assert.match(code, /if \(fewest\) \{\s*frame\.finish\('solved'\);\s*return;\s*\}/);
  assert.equal(fill(T.play.fewer, { k: 9 }), '9번 돌려서 점선 자리에 놓았어요. 더 적게 돌릴 수 있을까요?');
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 4);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 돌린 횟수, 기록 깨기 판의 가장 적은 기록과(도구를 켜면) 칸 모양과 등받이 갈래만 적는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|loopCount|wrongCount|moveCount|impossibleCount|colourCount/, line.trim());
  assert.match(visibleText(foot), /돌린 횟수\s+0\s+번/);
  assert.match(visibleText(foot), /가장 적게 돌려 놓은 횟수/);
  // 판 아래의 줄은 기록 깨기 판에만, 가장 적은 횟수는 판이 끝나기 전에 말하지 않는다
  assert.match(code, /\$\('chair-best-line'\)\.hidden = !\(isRecord\(round\) && round\.best !== null\);/);
  for (const text of Object.values(T.play)) assert.doesNotMatch(text, /가장 적게|이보다 적게/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다. 지나온 자리로 돌아온 말은 한 판에 한 번만 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /if \(again && !round\.loopSaid\) \{\s*round\.loopSaid = true;\s*frame\.say\(T\.play\.loop\);/);
});

test('규칙 설명은 세 문장 안이다. 귀퉁이를 축으로 옆 칸까지 돌리고 등받이도 돈다고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${T.rules.move} ${ask}`) <= 3);
  assert.equal(`${T.rules.move} ${T.asks.maybe}`, '의자 귀퉁이 하나를 축으로 의자를 옆 칸까지 돌려요. 등받이도 함께 돌아가요. 의자를 점선 자리에 같은 방향으로 놓을 수 있을까요?');
  // 1단계와 5단계(모두 되는 판)에는 "불가능해요" 단추가 없다
  assert.match(code, /const hasImpossible = \(round\) => !\['turn', 'fewest'\]\.includes\(round\.mode\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 103);
  const mine = guides[74];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^칸을 눌러 상자와 의자, 점선 자리를 놓아요\./);
  assert.match(mine, /놓을 수 없는 판을 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|늘 |\d|그대로|바뀌지 않|짝|체스판|동그라미|세모|가로|세로/, hint);
    }
  }
  // 칸 두 개인 방(더 작은 판이 없다)이 나오는 2단계의 힌트 1은 "더 작은 판"이지만, 그 판에서는 "더 작은 판으로" 단추가 없을 뿐 질문은 할 수 있다
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 등받이 쪽 뒤의 말은 받침에 맞다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  // 등받이 쪽 이름은 모두 "쪽"으로 끝나서 "으로", 칸 모양과 등받이 갈래의 말은 모두 "로"로 끝나서 "예요"다
  for (const face of T.faces) assert.match(face, /쪽$/);
  assert.match(T.status.turned, /\{face\}으로/);
  for (const name of T.pair) assert.match(name, /로$/);
  assert.match(T.right['reason-start'], /\{face\}예요\.$/);
  assert.equal(fill(T.status.turned, { face: T.faces[1] }), '등받이가 오른쪽으로 돌았어요');
  assert.equal(fill(T.labels.board, { n: 4, k: 3 }), '가로 4칸, 세로 3칸 방');
  assert.equal(fill(T.right['done-back'], { k: 4, n: 2 }), '의자를 점선 자리에 놓았어요. 4번 돌렸고, 2번 무르거나 되돌렸어요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.rules.move, ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.possible, T.solution.impossible, T.solution.walled, ...Object.entries(T.make).filter(([key]) => !['size'].includes(key) && !key.startsWith('picture')).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of Object.values(T.status)) assert.ok([...fill(text, { face: '오른쪽' })].length <= 22, text);
  for (const [key, text] of Object.entries(T.make).filter(([name]) => name.startsWith('picture'))) assert.match(text, /요$/, key);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭과 이름은 "왜 그럴까?"에서만 말하고, 이름(바뀌지 않는 것, 체스판 색칠)은 그 끝 장에서만 꺼낸다. 도구는 될지 안 될지 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /바뀌지 않는 것|체스판/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /그대로예요|그대로네요|그대로였어요|짝|늘 가로|늘 세로/, path);
  }
  assert.doesNotMatch(own, /바뀌지 않|그대로|체스판|짝|짝수|홀수/);
  assert.match(T.why.at(-1).say, /바뀌지 않는 것이라고 불러요\./);
  assert.match(T.why.at(-1).say, /수학에서는 체스판 색칠이라고 불러요\.$/);
  // 도구의 이름과 판 아래의 두 줄: 칸 모양과 등받이 갈래만 적는다
  assert.deepEqual([T.tool.off, T.tool.on], ['바닥 칠하기', '바닥 칠하기 끄기']);
  assert.match(code, /\$\('chair-pair'\)\.textContent = pairName\(board\.w, pose\);/);
  assert.match(code, /\$\('chair-goal'\)\.textContent = pairName\(board\.w, board\.target\);/);
  assert.match(visibleText(foot), /의자:/);
  assert.match(visibleText(foot), /점선 자리:/);
  // 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.colourShown \? 1 : 0\),/);
});

/** 그림 하나를 판의 꼴로 */
const figureBoard = (item, chair = item.chair) => ({ w: item.w, h: item.h, boxes: item.boxes, start: chair, target: item.target ?? chair });

test('"왜 그럴까?": 옆 칸에 같은 방향으로 놓으려다 막힌다 → 칠해 보니 색과 등받이가 함께 바뀐다 → 짝이 그대로 → 짝이 맞아도 상자가 막으면 못 가고 빈 방은 직접 돌려서 된다 → 이름', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 3×2 방에서 바로 옆 칸에 같은 방향은 안 된다. 한 번 돌리면 등받이가 오른쪽, 세 번 돌려 와도 왼쪽이다
  const [a, b, c] = first.figures;
  assert.equal(bruteMin(figureBoard(a)), null);
  assert.deepEqual(bruteWalk(figureBoard(a), a.arrows), b.chair);
  assert.equal(b.chair.cell, a.target.cell);
  assert.equal(T.faces[b.chair.face], '오른쪽');
  assert.equal(c.path.length, 3);
  assert.deepEqual(bruteWalk(figureBoard(a), c.path), c.chair);
  assert.equal(c.chair.cell, a.target.cell);
  assert.equal(T.faces[c.chair.face], '왼쪽');
  assert.match(b.note, /등받이가 오른쪽이에요$/);
  assert.match(c.note, /세 번 돌려도 등받이가 왼쪽이에요$/);
  // 둘째 장: 화살표대로 돌린 것이 다음 그림이고, 그림마다 적은 칸 모양과 등받이 갈래가 맞다(색이 오간다)
  second.figures.slice(1).forEach((item, index) => assert.deepEqual(bruteWalk(figureBoard(second.figures[index]), second.figures[index].arrows), item.chair));
  for (const item of second.figures) {
    assert.equal(item.colour, true);
    assert.equal(item.note, `${pairText(item.w, item.chair)}예요`);
  }
  assert.deepEqual(second.figures.map((item) => colourOf(3, item.chair.cell)), [0, 1, 0]);
  // 셋째 장: 점선 자리는 세모 칸에 등받이 가로(의자는 동그라미 칸에 가로)
  const [goal] = third.figures;
  assert.equal(goal.note, `점선 자리는 ${pairText(goal.w, goal.target)}예요`);
  assert.notEqual(colourOf(3, goal.chair.cell), colourOf(3, goal.target.cell));
  assert.equal(kindOf(goal.chair.face), kindOf(goal.target.face));
  // 넷째 장: 짝이 같은데 상자가 막은 방(점은 의자가 갈 수 있는 칸 모두)과, 빈 방의 대각선 옆 칸(두 번)
  const [walled, diagonal] = fourth.figures;
  const shut = figureBoard(walled);
  assert.equal(bruteMin(shut), null);
  assert.equal(pairText(3, walled.chair), pairText(3, walled.target));
  assert.deepEqual([...bruteArea(shut, walled.chair.cell)].sort((x, y) => x - y), walled.dots);
  assert.equal(bruteMin(figureBoard(diagonal)), 2);
  assert.match(diagonal.note, /두 번 돌리면 돼요$/);
  assert.equal(bruteWalk(figureBoard(diagonal), diagonal.arrows).cell, 1);
  // 끝 장: 같은 판을 칠한 그림
  assert.equal(fifth.figures[0].colour, true);
  assert.equal(bruteMin(figureBoard(fifth.figures[0])), null);
  // 첫 장 말: 선생님도 막혔어요. 셋째 장 말: "어, … 네요"로 알아챈다. 넷째 장: 짝이 맞아도 안 되는 판이 있고 되는 판은 직접 돌려 본다
  assert.match(first.say, /^선생님도 /);
  assert.match(third.say, /^어, /);
  assert.match(fourth.say, /^짝이 맞는다고 늘 놓을 수 있지는 않아요\./);
  assert.match(fourth.say, /직접 돌려서/);
});

test('풀이와 직접 만들기: 되는 판은 가장 적게 돌리는 차례, 짝이 다른 판은 바닥을 칠한 방, 상자가 막은 판은 갈 수 있는 칸의 점', () => {
  assert.equal(fill(T.solution.possible, { k: 3 }), '가장 적게 3번 돌리면 점선 자리에 놓여요. 한 가지 방법을 보여 줄게요.');
  assert.equal(fill(T.make.possible, { k: 2 }), '이 방에서는 의자를 점선 자리에 놓을 수 있어요. 가장 적게 2번 돌리면 돼요.');
  assert.match(T.make.colour, /바닥을 칠해 보면 까닭이 보여요\.$/);
  assert.match(T.make.walled, /바닥을 칠해서는 까닭이 보이지 않아요\./);
  assert.match(T.make.stuck, /바닥을 칠해서는 까닭이 보이지 않아요\.$/);
  // 의자가 벌써 점선 자리에 있는 판은 해 보거나 공책에 남길 것이 없다
  assert.match(code, /if \(!draft \|\| checkBoard\(draft\) !== null \|\| samePose\(draft\.start, draft\.target\)\) return null;/);
  // 따져 준 뒤에 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-chair"', 'id="make-dframe"');
  for (const id of ['chair-make-w-fewer', 'chair-make-w', 'chair-make-w-more', 'chair-make-h-fewer', 'chair-make-h', 'chair-make-h-more', 'chair-make-tool', 'chair-make-clear', 'chair-make-board', 'chair-make-solve', 'chair-make-result', 'chair-make-play', 'chair-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.deepEqual([...make.matchAll(/data-tool="(\w+)"/g)].map((match) => match[1]), ['box', 'chair', 'target']);
  assert.match(make, /id="chair-make-solve"[^>]*>선생님, 풀어 보세요</);
  assert.match(make, /id="chair-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /bestOf: \(round\) => \(!isRecord\(round\) \|\| round\.best === null \? null : \{ value: -round\.best, name: fill\(T\.notebook\.best, \{ k: round\.best \}\) \}\),/);
  assert.equal(MAX_SIDE, 6);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['chair-title', 'home-chair-sample', 'home-chair-ask', 'home-chair-play', 'home-chair-pick', 'home-chair-make', 'home-chair-blank', 'chair-board', 'chair-count', 'chair-status', 'chair-moves', 'chair-best-line', 'chair-best', 'chair-pair-line', 'chair-pair', 'chair-goal-line', 'chair-goal', 'chair-pad', 'chair-cw', 'chair-ccw', 'chair-stop', 'chair-maybe', 'chair-impossible', 'chair-tool', 'make-chair']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="chair-title"', '</section>'), /<h2 id="chair-title">의자 돌리기<\/h2>/);
  assert.ok(visibleText(part('id="chair-title"', '</section>')).includes(T.home.ask.turn));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-chair-make" class="menu-item"/);
  assert.match(pad, /id="chair-impossible"[^>]*>불가능해요</);
  assert.match(pad, /id="chair-cw"[^>]*>시계 방향으로 돌리기</);
  assert.match(pad, /id="chair-ccw"[^>]*>반대 방향으로 돌리기</);
  assert.match(pad, /id="chair-stop"[^>]*hidden>여기까지 할래요</);
  assert.match(part('id="chair-tool"', 'id="dframe-tool"'), /aria-pressed="false" hidden>바닥 칠하기</);
  // 카드는 번갈아 놓기 게임 다음이다
  assert.ok(html.indexOf('id="pentogame-title"') < html.indexOf('id="chair-title"'));
  // 틀이 형식을 안다(번갈아 놓기 게임 다음)
  assert.match(read('src/main.js'), /pentogame: createPentogame\(frame\), chair: createChair\(frame\), /);
  assert.match(read('src/check-main.js'), /\['chair', '의자 돌리기'\]/);
  assert.match(read('src/core/smaller.js'), /pentogame: smallerPentogame, chair: smallerChair, /);
  assert.match(code, /smaller: \(round, turn\) => smallerChair\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  // 무르기와 되돌리기가 있다
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  // 타이머가 없다. 돌아 들어오는 움직임은 CSS뿐이고, 움직임을 줄이는 설정이면 돌지 않는다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  assert.match(css, /\.cr-turned \{[^}]*animation: cr-turn 0\.35s/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.cr-turned \{\s*animation: none;/);
  // 그림 이름은 cr-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(cr-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('cr-'));
  const before = read('src/app.css').replace(/\/\* ---- 의자 돌리기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.cr-|#chair-|#make-chair/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 도미노 창문/, ''), /\.cr-|#chair-|#make-chair/);
});

test('화면: 칸과 귀퉁이 동그라미(누르는 자리)가 가장 큰 6×6 방에서도 1180×820 화면에서 44픽셀을 넘는다. 표시는 색만이 아니라 모양으로도 보인다', async () => {
  const { SIZES, sizeOf } = await import('../src/ui/chair-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이: 화면에서 잰 값은 407px(판 아래가 두 줄)이었다. 기록 깨기 판에서 한 줄이 늘어도 넉넉하게 380px로 잡는다
  const [width, height] = sizeOf(MAX_SIDE, MAX_SIDE);
  const px = Math.min(middle / width, 380 / height);
  assert.ok(SIZES.UNIT * px >= 44, `칸 ${SIZES.UNIT * px}`);
  assert.ok(2 * SIZES.HANDLE * px >= 44, `귀퉁이 ${2 * SIZES.HANDLE * px}`);
  // 귀퉁이 동그라미끼리 겹치지 않고, 흐린 의자의 가운데는 동그라미 밖에 있다
  assert.ok(2 * SIZES.HANDLE < SIZES.UNIT);
  assert.ok(SIZES.HANDLE < Math.hypot(SIZES.UNIT / 2, SIZES.UNIT / 2));
  assert.ok(SIZES.PAD >= SIZES.HANDLE);
  // 색만으로 알리지 않는다: 바닥 칠하기는 동그라미와 세모, 점선 자리와 흐린 의자는 점선, 상자는 X자 끈, 반대 방향 화살표는 점선
  assert.match(board, /if \(colour === 0\) return make\('circle'/);
  assert.match(css, /\.cr-target \.cr-seat,\s*\.cr-target \.cr-back \{[^}]*stroke-dasharray/);
  assert.match(css, /\.cr-ghost \.cr-seat,\s*\.cr-ghost \.cr-back \{[^}]*stroke-dasharray/);
  assert.match(css, /\.cr-arrow\.ccw \{[^}]*stroke-dasharray/);
  assert.match(board, /'cr-box-tie'/);
  assert.match(css, /\.cr-svg \{[^}]*max-height: 640px/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'chair', level: 1, seed: 1, custom: false, mode: 'turn', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done', correct: true, guess: null }], wrongCount: 0, moveCount: 1, seconds: 30, solution: { possible: true, min: 1, reason: null, path: [[2, 1]] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('chair');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /의자 돌리기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'chair'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'chair'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'chair').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'chair'), false);
  const met = finished({ id: 3, level: 2, seed: 2, mode: 'next', answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, min: null, reason: 'colour', path: [] } });
  assert.equal(whyUnlocked([met], 'chair'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'chair'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, min: solution\.min, reason: solution\.reason, path: solution\.path \},/);
});
