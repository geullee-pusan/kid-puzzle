// 도미노 창문 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(모서리 칸은 두 번 세어진다)은 "왜 그럴까?"에서만, 이름(두 번 세기)과 짧은 식은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/dframe-ladder.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { endsClosed, fill, sentenceCount } from '../src/core/text.js';
import { bruteAll, bruteFourBounds, gridSums } from './helpers/brute-dframe.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/dframe.json'));
const html = read('index.html');
const code = read('src/formats/dframe.js');
const board = read('src/ui/dframe-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 8, f: 3, n: 5, no: 3, total: 29, face: '1점과 3점', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'n', 'tray', 'placed', 'tool'];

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
const pad = part('id="dframe-pad"', 'id="snake-pad"');
const foot = part('id="dframe-count"', 'id="snake-count"');
const own = [part('id="dframe-title"', 'id="snake-title"'), part('id="dframe-tool"', 'id="snake-tool"'), part('id="dframe-board"', 'id="snake-board"'), foot, pad, part('id="make-dframe"', 'id="make-snake"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '도미노 창문');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['창문 만들기', '변마다 정한 합', '네 장 고르기', '가장 큰 합, 가장 작은 합', '큰 창문', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'choose', 'equal', 'record', 'target']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'choose', 'equal', 'made', 'record', 'target']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"에는 되는 판이라는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  for (const key of ['possible-press', 'possible-press-untried']) assert.match(T.play[key], /^이 판은 네 변의 합이 같은 창문을 만들 수 있어요\./);
  for (const key of ['possible-press-target', 'possible-press-untried-target']) assert.match(T.play[key], /^이 판은 변마다 \{k\}인 창문을 만들 수 있어요\./);
  // 되는 판은 실제로 만들어야 끝난다. "불가능해요"로는 안 되는 판만 끝난다
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.match(code, /if \(correct\) \{\s*frame\.finish\('solved'\);\s*return;\s*\}/);
  assert.match(code, /if \(isDone\(round\.board, round\.placed\)\) \{\s*arrive\(\);/);
  // 기록 깨기 판은 가장 큰(작은) 합이나 "여기까지 할래요"로만 끝난다. 그 밖에는 합을 말하고 더 크게(작게) 만들 수 있을지 묻는다
  assert.match(code, /const top = sum === solution\.best;/);
  assert.match(code, /if \(top\) \{\s*frame\.finish\('solved'\);\s*return;\s*\}/);
  assert.equal(fill(T.play.bigger, { k: 9 }), '네 변의 합이 9인 창문을 만들었어요. 더 큰 합으로도 만들 수 있을까요?');
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 4);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 놓은 장수, 정한 합, 기록 깨기 판의 지금까지의 합과(도구를 켜면) 세 수만 적는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|moveCount|impossibleCount|toolCount|flipCount|solution\./, line.trim());
  assert.match(visibleText(foot), /놓은 도미노\s+0\s+장, 도미노 자리\s+4\s+곳/);
  assert.match(visibleText(foot), /지금까지 만든 가장 큰 합/);
  assert.match(code, /\$\('dframe-best-line'\)\.hidden = !\(isRecord\(round\) && round\.best !== null\);/);
  // 가장 큰(작은) 합은 판이 끝나기 전에 말하지 않는다
  for (const text of Object.values(T.play)) assert.doesNotMatch(text, /가장|이보다/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  // 처음으로는 미리 놓아 둔 모습으로 돌아간다
  assert.match(code, /round\.placed = startOf\(round\.board\);/);
});

test('규칙 설명은 세 문장 안이다. 끌어 놓고 누르면 양쪽 끝이 바뀐다고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  const asks = [T.asks.equal, fill(T.asks.target, VALUES), fill(T.asks.choose, VALUES), T.asks.max, T.asks.min, T.asks.made];
  for (const ask of asks) assert.ok(sentenceCount(`${T.rules.move} ${ask}`) <= 3);
  assert.equal(`${T.rules.move} ${fill(T.asks.target, { k: 9 })}`, '도미노를 끌어 창틀에 놓고, 놓은 도미노를 누르면 양쪽 끝이 바뀌어요. 네 변의 합이 모두 9인 창문을 만들 수 있을까요?');
  // "불가능해요"는 안 되는 판이 섞이는 판에만 있다
  assert.match(code, /const hasImpossible = \(round\) => \['target', 'big', 'made'\]\.includes\(round\.mode\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 100);
  const mine = guides[75];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^도미노를 눌러 고르고, 다시 누르면 빠져요\./);
  assert.match(mine, /고를 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|늘 |\d|두 번|네 배|곱|4단/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 수 뒤의 말은 받침에 맞다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  // 수 바로 뒤에 받침을 따지는 말(이에요, 예요, 이면, 으로)이 오는 문장은 받침이 있는 수와 없는 수의 문장을 따로 둔다
  const pairs = [
    [T.right['reason-need'], T.right['reason-need-open']],
    [T.solution.max, T.solution['max-open']],
    [T.solution.min, T.solution['min-open']],
  ];
  for (const [closed, open] of pairs) {
    assert.match(closed, /\}이에요\./);
    assert.match(open, /\}예요\./);
  }
  assert.match(code, /const ending = \(table, key, number\) => table\[endsClosed\(number\) \? key : `\$\{key\}-open`\];/);
  assert.equal(endsClosed(36), true);
  assert.equal(endsClosed(32), false);
  for (const [path, text] of strings) if (!['right.reason-need', 'solution.max', 'solution.min'].includes(path)) assert.doesNotMatch(text, /\}(이에요|이면|으로|이라)/, path);
  assert.equal(fill(T.labels.pair, { n: 1, k: 3 }), '1점과 3점');
  assert.equal(fill(T.labels.board, { n: 3 }), '가로 3칸, 세로 3칸 창틀');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지|짝수|홀수/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.rules.move, ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), ...Object.entries(T.solution).filter(([key]) => !key.endsWith('note')).map(([, text]) => text), ...Object.entries(T.make).filter(([key]) => !['size', 'picked'].includes(key) && !key.startsWith('picture')).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of Object.values(T.status)) assert.ok([...fill(text, { k: 18 })].length <= 22, text);
  for (const [key, text] of Object.entries(T.solution).filter(([name]) => name.endsWith('note'))) assert.match(text, /요$/, key);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭과 이름은 "왜 그럴까?"에서만 말하고, 이름(두 번 세기)과 짧은 식은 그 끝 장에서만 꺼낸다. 도구는 될지 안 될지 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /두 번 세기|×|=/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /두 번|모서리.*한 번 더|겹쳐|네 배/, path);
  }
  assert.doesNotMatch(own, /두 번|×|=|네 배|짝수|홀수/);
  assert.match(T.why.at(-1).say, /수학에서는 두 번 세기라고 불러요\./);
  assert.match(T.why.at(-1).say, /짧게 적으면 변의 합 × 4 = 점 모두 \+ 모서리예요\.$/);
  // 다른 형식과 잇는다: 마법 네모와 겹친 칸도 가운데를 여러 번 세었다
  assert.match(T.why.at(-1).say, /^마법 네모와 겹친 칸에서도/);
  // 도구의 이름과 판 아래의 세 수: 점 모두, 모서리 네 칸, 네 변을 모두 더한 수만 적는다
  assert.deepEqual([T.tool.off, T.tool.on], ['네 변 모두 더하기', '네 변 모두 더하기 끄기']);
  assert.match(visibleText(foot), /점 모두\s+,\s+모서리 네 칸\s+네 변을 모두 더하면/);
  assert.match(code, /\$\('dframe-four'\)\.textContent = String\(counts\.four\);/);
  // 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
});

/** 그림 하나의 네 변의 합, 점 모두, 모서리(다른 방법으로) */
const figureSums = (item) => gridSums(item.n, item.tray, item.placed);
const fourOf = (item) => figureSums(item).sides.reduce((sum, side) => sum + side, 0);

test('"왜 그럴까?": 변마다 8에서 막힌다 → 네 변을 더하면 점 모두보다 크다 → 모서리는 두 번 → 모서리를 맞춰도 늘 되지는 않는다 → 이름', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  const tray = first.figures[0].tray;
  const brute = bruteAll(3, tray);
  // 이 도미노 네 장으로는 변마다 6만 되고, 8과 7은 안 된다
  assert.deepEqual([...brute.ways.keys()], [6]);
  // 첫 장: 두 모습 모두 8인 변이 둘뿐이다
  for (const item of first.figures) assert.equal(figureSums(item).sides.filter((sum) => sum === 8).length, 2, JSON.stringify(item.placed));
  // 둘째 장: 점 모두는 17, 네 변을 더한 수는 그림의 글과 같고 17보다 크다
  for (const item of second.figures) {
    assert.equal(figureSums(item).all, 17);
    assert.equal(item.note, `네 변을 더하면 ${fourOf(item)}${endsClosed(fourOf(item)) ? '이에요' : '예요'}`);
    assert.ok(fourOf(item) > 17);
    assert.equal(item.tool, true);
  }
  assert.match(second.say, /17/);
  // 셋째 장: 큰 쪽을 모두 모서리에 놓으면 모서리 12, 네 변 29(가장 큰 값). 변마다 8이면 32
  const [top] = third.figures;
  assert.equal(figureSums(top).corner, 12);
  assert.equal(fourOf(top), 29);
  assert.equal(bruteFourBounds(tray).high, 29);
  assert.equal(brute.maxFour, 29);
  assert.match(third.say, /^어, /);
  assert.match(third.say, /변마다 8이면 32여야 하는데, 큰 쪽을 모두 모서리에 놓아도 29예요\.$/);
  // 넷째 장: 모서리 7이면 변마다 6(만들었다), 모서리 11(변마다 7에 맞는 수)인데 변이 같지 않다. 변마다 7은 안 된다
  const [made, stuck] = fourth.figures;
  assert.equal(figureSums(made).corner, 7);
  assert.deepEqual(figureSums(made).sides, [6, 6, 6, 6]);
  assert.equal(figureSums(stuck).corner, 11);
  assert.equal(17 + 11, 4 * 7);
  assert.ok(new Set(figureSums(stuck).sides).size > 1);
  assert.equal(brute.ways.has(7), false);
  assert.match(fourth.say, /^모서리를 맞춘다고 늘 되지는 않아요\./);
  assert.match(fourth.say, /모든 경우를 해 보니 안 됐어요\.$/);
  // 끝 장: 같은 창문, 점 17 + 모서리 7 = 6 × 4
  const [last] = fifth.figures;
  assert.deepEqual(figureSums(last).sides, [6, 6, 6, 6]);
  assert.equal(last.note, '점 17, 모서리 7, 변마다 6이에요');
  assert.equal(17 + 7, 6 * 4);
  assert.match(first.say, /^선생님도 /);
});

test('풀이와 직접 만들기: 되는 판은 한 가지 방법, 안 되는 판은 큰 쪽(작은 쪽)을 모두 모서리에 놓은 창틀과 네 변을 더한 수의 끝', () => {
  assert.equal(fill(T.solution.possible, { k: 7 }), '네 변의 합이 모두 7인 창문을 이렇게 만들 수 있어요.');
  assert.equal(fill(T.right['reason-need'], { k: 9, n: 36 }), '변마다 9인 창문이면 네 변을 더한 수는 36이에요.');
  assert.equal(fill(T.right['reason-over'], { total: 29 }), '큰 쪽 점을 모두 모서리에 놓아도 네 변을 더한 수는 29보다 커지지 않아요.');
  assert.match(T.make.mod, /네 변 모두 더하기를 켜고 뒤집어 보면 까닭이 보여요\.$/);
  assert.match(T.make.tried, /모든 경우를 해 봤어요\./);
  assert.match(code, /if \(!draft \|\| draft\.picks\.length < countOf\(draft\.n\) \|\| !picksOk\(draft\.n, draft\.picks\)\) return null;/);
  // 따져 준 뒤에 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-dframe"', 'id="make-snake"');
  for (const id of ['dframe-make-size', 'dframe-make-need', 'dframe-make-count', 'dframe-make-clear', 'dframe-make-picker', 'dframe-make-solve', 'dframe-make-result', 'dframe-make-play', 'dframe-make-picture']) assert.ok(make.includes(`id="${id}"`), id);
  assert.deepEqual([...make.matchAll(/data-size="(\d)"/g)].map((match) => Number(match[1])), [3, 4, 5]);
  assert.match(make, /id="dframe-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="dframe-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /bestOf: \(round\) => \(!isRecord\(round\) \|\| round\.best === null \? null : \{ value: round\.board\.goal === 'max' \? round\.best : -round\.best, name: fill\(T\.notebook\.best, \{ k: round\.best \}\) \}\),/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸(쟁반), 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['dframe-title', 'home-dframe-sample', 'home-dframe-ask', 'home-dframe-play', 'home-dframe-pick', 'home-dframe-make', 'home-dframe-blank', 'dframe-board', 'dframe-count', 'dframe-status', 'dframe-placed', 'dframe-need', 'dframe-target-line', 'dframe-target', 'dframe-best-line', 'dframe-best-max', 'dframe-best-min', 'dframe-best', 'dframe-sum-line', 'dframe-four-line', 'dframe-all', 'dframe-corner', 'dframe-four', 'dframe-pad', 'dframe-tray', 'dframe-stop', 'dframe-maybe', 'dframe-impossible', 'dframe-tool', 'make-dframe']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="dframe-title"', '</section>'), /<h2 id="dframe-title">도미노 창문<\/h2>/);
  assert.ok(visibleText(part('id="dframe-title"', '</section>')).includes(T.home.ask.equal));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-dframe-make" class="menu-item"/);
  assert.match(pad, /id="dframe-impossible"[^>]*>불가능해요</);
  assert.match(pad, /id="dframe-stop"[^>]*hidden>여기까지 할래요</);
  assert.match(part('id="dframe-tool"', 'id="snake-tool"'), /aria-pressed="false" hidden>네 변 모두 더하기</);
  // 카드는 의자 돌리기 다음이다
  assert.ok(html.indexOf('id="chair-title"') < html.indexOf('id="dframe-title"'));
  // 틀이 형식을 안다(의자 돌리기 다음)
  assert.match(read('src/main.js'), /chair: createChair\(frame\), dframe: createDframe\(frame\), /);
  assert.match(read('src/check-main.js'), /\['dframe', '도미노 창문'\]/);
  assert.match(read('src/core/smaller.js'), /chair: smallerChair, dframe: smallerDframe, /);
  assert.match(code, /smaller: \(round, turn\) => smallerDframe\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  // 타이머가 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 df-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(df-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('df-'));
  const before = read('src/app.css').replace(/\/\* ---- 도미노 창문[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.df-|#dframe-|#make-dframe/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 제 몸에 닿지 않는 가장 긴 뱀/, ''), /\.df-|#dframe-|#make-dframe/);
});

test('화면: 도미노 자리의 칸이 가장 큰 5×5 창틀에서도, 쟁반과 고르는 칸의 도미노도 1180×820 화면에서 44픽셀을 넘는다. 표시는 색만이 아니다', async () => {
  const { SIZES, sizeOf } = await import('../src/ui/dframe-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이는 의자 돌리기와 같이 380px로 잡는다(판 아래가 석 줄)
  const px = Math.min(middle, 380) / sizeOf(5);
  assert.ok(SIZES.UNIT * px >= 44, `칸 ${SIZES.UNIT * px}`);
  // 변의 합 동그라미는 판의 여백 안에 들어간다
  assert.ok(2 * SIZES.SUM_R + 4 <= SIZES.PAD);
  // 쟁반의 도미노: 88×44 그림에 단추 테두리, 오른쪽 칸(350px − 안쪽 여백)에 한 줄에 셋
  assert.ok(SIZES.TRAY_HALF >= 44);
  const piece = css.match(/\n\.df-piece \{([^}]*)\}/)[1];
  assert.match(piece, /width: 100px;/);
  assert.match(piece, /min-height: 56px;/);
  assert.match(piece, /touch-action: none;/);
  assert.ok(3 * 100 + 2 * 8 <= Number(right) - 2 * 14);
  // 고르는 칸: 한 줄에 넷, 가운데 칸 안에 들어간다
  assert.match(css, /\.df-picker \{[^}]*grid-template-columns: repeat\(4, 100px\);/);
  assert.ok(4 * 100 + 3 * 6 <= middle);
  assert.match(css, /\.df-picker \.df-piece \{[^}]*min-height: 50px;/);
  // 색만으로 알리지 않는다: 빈 자리는 점선, 다 차지 않은 변의 합은 점선 동그라미, 같은 합은 두 겹, 모서리는 굵은 점선 네모, 고른 도미노는 굵은 테두리
  assert.match(css, /\.df-empty \{[^}]*stroke-dasharray/);
  assert.match(css, /\.df-sum-dot \{[^}]*stroke-dasharray/);
  assert.match(css, /\.df-corner \{[^}]*stroke-dasharray/);
  assert.match(board, /'df-sum-ring'/);
  assert.match(css, /\.df-piece\.selected \{[^}]*border: 4px solid/);
  assert.match(css, /\.df-svg \{[^}]*max-height: 600px/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'dframe', level: 1, seed: 1, custom: false, mode: 'equal', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done:6', correct: true, guess: null }], wrongCount: 0, moveCount: 1, seconds: 30, solution: { possible: true, sums: [6], best: 6, reason: null }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('dframe');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /도미노 창문\(모두 임시\)/);
  assert.deepEqual(recommend([], 'dframe'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'dframe'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'dframe').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'dframe'), false);
  const met = finished({ id: 3, level: 2, seed: 2, mode: 'target', answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, sums: [6], best: null, reason: 'over' } });
  assert.equal(whyUnlocked([met], 'dframe'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'dframe'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, sums: solution\.sums, best: solution\.best, reason: solution\.reason \},/);
});
