// 두 조각으로 가르기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(가르는 선은 가장자리의 두 곳에 닿거나 한 곳에도 닿지 않는다)은 "왜 그럴까?"에서만, 이름(연결되어 있다, 경계선)과 두 곳을 고르는 식은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 칸이 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/twopiece-ladder.js';
import { MAX_SIDE, rimCells, rimCuts, rimReading } from '../src/core/twopiece.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteDivisions, bruteRim, bruteRimCuts, bruteSideBySide, joined, rimChanges, rowsBoard } from './helpers/brute-twopiece.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/twopiece.json'));
const html = read('index.html');
const code = read('src/formats/twopiece.js');
const board = read('src/ui/twopiece-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 7, f: 3, n: 5, no: 3, total: 10, face: '사과', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'rows', 'blue', 'touch', 'rim', 'cutsAt', 'allGaps'];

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
const pad = part('id="twopiece-pad"', 'id="hundred-pad"');
const foot = part('id="twopiece-count"', 'id="hundred-count"');
const own = [part('id="twopiece-title"', 'id="hundred-title"'), part('id="twopiece-tool"', 'id="hundred-tool"'), part('id="twopiece-board"', 'id="hundred-board"'), foot, pad, part('id="make-twopiece"', 'id="make-hundred"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 파랗게 칠한 칸으로 칸마다의 쪽 */
const sideOf = (item, figure) => figure.pics.map((_, cell) => ((item.blue ?? []).includes(cell) ? 1 : 0));
/** 쪽마다 그 종류의 그림 수 */
const countIn = (figure, side, color, kind) => figure.pics.filter((value, cell) => value === kind && side[cell] === color).length;

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '두 조각으로 가르기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['두 가지 그림', '세 가지 그림', '될까요 안 될까요?', '그림이 많은 판', '빠듯한 판', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['many', 'maybe', 'three', 'tight', 'two']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['made', 'many', 'maybe', 'three', 'tight', 'two']);
  assert.deepEqual(T.kinds, ['사과', '물고기', '조개', '버섯', '나뭇잎', '불가사리']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"에는 되는 판이라는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  // 두 조각이 되고 조각마다 종류마다 하나씩이면 끝나고, "불가능해요"는 안 되는 판에서만 끝낸다
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.match(code, /if \(doubled\.length === 0\) \{\s*round\.answers\.push\(\{ t: frame\.stamp\(\), answer: `cut:\$\{key\}`, correct: true, guess: null \}\);/);
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.equal(T.play['possible-press'], '이 판은 가를 수 있어요. 다른 칸을 바꿔 볼 수 있어요.');
  // 두 조각인데 맞지 않으면 한 조각에 둘 든 그림 하나만 말한다
  assert.equal(fill(T.play['two-0'], { face: '조개' }), '노란 조각에 조개 그림이 둘 있어요.');
  assert.equal(fill(T.play['two-1'], { face: '버섯' }), '파란 조각에 버섯 그림이 둘 있어요.');
  // 판 아래와 오른쪽 칸에는 조각 수와 칸마다 든 그림의 수만 적는다. 맞게 가르는 방법의 수는 판이 끝나기 전에 말하지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|strokeCount|solution\.count/, line.trim());
  for (const text of Object.values(T.play)) assert.doesNotMatch(text, /가지예요|하나뿐/);
  assert.doesNotMatch(code + board, /Math\.random/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 이어진 두 조각으로 가르고 조각마다 종류마다 하나씩이라고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${T.rules.paint} ${ask}`) <= 3);
  assert.equal(`${T.rules.paint} ${T.asks.maybe}`, '칸을 누르거나 문지르면 파랗게 바뀌고, 다시 누르면 노랗게 돌아와요. 노란 칸과 파란 칸이 저마다 하나로 이어진 두 조각이 되게 갈라요. 조각마다 그림이 종류마다 하나씩 들게 할 수 있을까요?');
  assert.match(code, /ruleLine: \(round\) => `\$\{T\.rules\.paint\} \$\{T\.asks\[hasImpossible\(round\) \? 'maybe' : 'free'\]\}`,/);
  // 1, 2단계(모두 되는 판)에는 "불가능해요" 단추와 도구가 없다
  assert.match(code, /const hasImpossible = \(round\) => \['maybe', 'many', 'tight', 'made'\]\.includes\(round\.mode\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 104);
  const mine = guides[84];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^그림을 종류마다 두 개씩 놓으면/);
  assert.match(mine, /그림이 세 종류뿐인데 가를 수 없는 판도 만들 수 있을까요\?$/);
  // 그런 판이 정말 있다(3단계의 첫 안 되는 판)
  assert.equal(bruteDivisions(rowsBoard(['aab', '..b', 'cc.'])).length, 0);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|두 곳|세 곳|닿|연결|경계선|모자라/, hint);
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
  assert.equal(fill(T.labels.board, { n: 5, k: 4 }), '가로 5칸, 세로 4칸 판');
  assert.equal(fill(T.status.many, { n: 3 }), '조각이 3개예요');
  assert.equal(fill(T.make.possible, { n: 12 }), '가를 수 있어요. 맞게 가르는 방법은 모두 12가지예요. 한 가지를 그려 둘게요.');
  assert.equal(fill(T.right['reason-rim'], { n: 28 }), '가장자리를 두 곳에서 끊는 28가지 가운데 짝을 모두 가르는 것이 없어요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [T.side.open, ...Object.values(T.home.ask), T.home.pick, T.rules.paint, ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.possible, T.solution.impossible, ...Object.entries(T.make).filter(([key]) => !['size', 'brush-title', 'clear', 'picture', 'picture-rim'].includes(key)).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of [...Object.values(T.status), T['rim-note']]) assert.ok([...fill(text, { n: 12 })].length <= 22, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭은 "왜 그럴까?"에서만, 이름(연결되어 있다, 경계선)과 두 곳을 고르는 식은 그 끝 장에서만 말한다. 도구는 무엇을 하라고 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /연결|경계선|÷|×/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /두 곳에 닿|세 곳|한 곳에도|고리로 닫/, path);
  }
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다
  assert.doesNotMatch(own, /짝수|홀수|두 색|세 색|같은 색|다른 색|색마다|한 색|나머지|바뀌지 않|연결|경계선/);
  assert.match(T.why.at(-1).say, /^이렇게 끊기지 않고 이어진 조각을 수학에서는 연결되어 있다고 해요\./);
  // 도구의 이름: 하는 일만 말한다. 다른 형식의 도구 이름과 겹치지 않는다
  assert.deepEqual([T.tool.off, T.tool.on], ['가장자리 따라 읽기', '가장자리 그만 읽기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'twopiece.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    assert.ok(!JSON.stringify(other).includes('가장자리 따라 읽기'), name);
  }
  // 도구는 가장자리를 잇는 고리와 펼친 줄만 보인다. 처음 켜면 힌트 하나로 센다
  assert.match(code, /rim: rimOn \? reading : null,/);
  assert.match(code, /if \(rimOn\) drawStrip\(\$\('twopiece-rim'\), \{ pics: board\.pics, cells: reading\.cells, label: T\.labels\.strip \}\);/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
});

test('"왜 그럴까?": 막혔다 → 가르는 선은 가장자리의 두 곳에 닿거나 고리로 닫힌다 → 나란히 붙은 짝 셋 → 붙은 짝이 둘뿐인데 안 되는 판 → 이름과 식. 그림을 다른 방법으로 다시 따진다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 세 종류뿐인 3×3 판은 가를 수 없다. 해 본 두 가르기는 저마다 두 조각이고, 적은 그림 둘이 노란 조각에 함께 있다
  for (const item of first.figures) {
    const figure = rowsBoard(item.rows);
    assert.equal(bruteDivisions(figure).length, 0);
    const side = sideOf(item, figure);
    const cells = (color) => side.flatMap((value, cell) => (value === color ? [cell] : []));
    assert.ok(joined(figure.w, figure.h, cells(0)) && joined(figure.w, figure.h, cells(1)));
    const together = [0, 1, 2].filter((kind) => countIn(figure, side, 0, kind) === 2);
    assert.equal(together.length, 1);
    assert.ok(item.note.startsWith(`${T.kinds[together[0]]} 둘이 노란 조각에`), item.note);
  }
  // 둘째 장: 가르는 선이 가장자리에 닿는 곳의 수(가장자리를 돌 때 쪽이 바뀌는 수)
  assert.deepEqual(
    second.figures.map((item) => {
      const figure = rowsBoard(item.rows);
      const side = sideOf(item, figure);
      const cells = (color) => side.flatMap((value, cell) => (value === color ? [cell] : []));
      assert.ok(joined(figure.w, figure.h, cells(0)) && joined(figure.w, figure.h, cells(1)));
      assert.equal(item.touch, true);
      return rimChanges(figure.w, figure.h, side);
    }),
    [2, 2, 0],
  );
  assert.match(second.figures[2].note, /한 곳에도 닿지 않아요$/);
  // 셋째 장: 가장자리를 따라 읽으면 사과, 물고기, 조개가 저마다 붙어 있다. 끊을 곳 두 곳으로는 짝을 모두 가를 수 없다
  const [triple] = third.figures;
  const tripleBoard = rowsBoard(triple.rows);
  assert.deepEqual(bruteSideBySide(tripleBoard), [0, 1, 2]);
  assert.deepEqual(triple.cutsAt, ['a', 'b', 'c']);
  assert.equal(bruteRimCuts(tripleBoard).good, 0);
  assert.equal(triple.rim, true);
  // 넷째 장: 붙은 짝은 사과와 물고기 둘뿐이다. 그 사이에서 끊으면 조개와 버섯이 한쪽에 남는다(가장자리를 두 곳에서 끊는 28가지 가운데 짝을 모두 가르는 것이 없다)
  const [two] = fourth.figures;
  const twoBoard = rowsBoard(two.rows);
  assert.deepEqual(bruteSideBySide(twoBoard), [0, 1]);
  assert.deepEqual(two.cutsAt, ['a', 'b']);
  assert.deepEqual(bruteRimCuts(twoBoard), { good: 0, all: 28 });
  assert.equal(bruteDivisions(twoBoard).length, 0);
  assert.match(fourth.say, /^그런데 /);
  // 끝 장: 3×3의 가장자리 칸 8개, 두 곳을 고르는 방법 28가지
  assert.equal(bruteRim(3, 3).length, 8);
  assert.equal(rimCuts(3, 3), 28);
  assert.match(fifth.say, /8 × 7 ÷ 2 = 28가지예요\.$/);
  assert.match(fifth.figures[0].note, /8개, 칸 사이 8곳이에요$/);
  assert.equal(fifth.figures[0].allGaps, true);
  // 그림 그리는 코드: 짚을 곳은 가장자리를 따라 읽은 줄에서 그 종류의 붙은 짝 사이(끝 장은 칸 사이 모두)다
  assert.match(code, /const gaps = item\.allGaps \? reading\.cells\.map\(\(_, index\) => index\) : gapsOf\(board, reading\.cells, \(item\.cutsAt \?\? \[\]\)\.map\(\(ch\) => letters\.indexOf\(ch\)\)\)/);
  assert.deepEqual(rimReading(tripleBoard).cells, rimCells(3, 3));
});

test('풀이와 직접 만들기: 되는 판은 맞게 가르는 방법의 수와 한 가지, 안 되는 판은 까닭. 선생님은 모든 경우를 해 봤다고 말한다', () => {
  assert.match(T.make['impossible-search'], /모든 경우를 해 봤는데/);
  assert.match(T.right['reason-search'], /모든 경우를 해 봤는데/);
  // 까닭은 나란히 붙은 짝(셋 이상), 가장자리를 두 곳에서 끊는 방법의 수, 모든 경우의 차례로 고른다
  assert.match(code, /if \(solution\.side\.length >= 3\) return fill\(keys\.side, \{ n: solution\.side\.length \}\);\s*if \(solution\.reason === 'rim'\) return fill\(keys\.rim, \{ n: solution\.rimCuts \}\);\s*return keys\.search;/);
  // 따져 준 뒤에 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-twopiece"', 'id="make-hundred"');
  for (const id of ['twopiece-make-w-fewer', 'twopiece-make-w', 'twopiece-make-w-more', 'twopiece-make-h-fewer', 'twopiece-make-h', 'twopiece-make-h-more', 'twopiece-make-brushes', 'twopiece-make-brush-title', 'twopiece-make-brush-note', 'twopiece-make-count', 'twopiece-make-clear', 'twopiece-make-board', 'twopiece-make-solve', 'twopiece-make-result', 'twopiece-make-play', 'twopiece-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.match(make, /id="twopiece-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="twopiece-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  // 직접 만들기의 가장 큰 판(5×5)도 금방 따진다
  assert.equal(MAX_SIDE, 5);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['twopiece-title', 'home-twopiece-sample', 'home-twopiece-ask', 'home-twopiece-play', 'home-twopiece-pick', 'home-twopiece-make', 'home-twopiece-blank', 'twopiece-board', 'twopiece-count', 'twopiece-status', 'twopiece-rim', 'twopiece-rim-note', 'twopiece-pad', 'twopiece-tally', 'twopiece-tally-note', 'twopiece-maybe', 'twopiece-impossible', 'twopiece-tool', 'make-twopiece']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="twopiece-title"', '</section>'), /<h2 id="twopiece-title">두 조각으로 가르기<\/h2>/);
  assert.ok(visibleText(part('id="twopiece-title"', '</section>')).includes(T.home.ask.two));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-twopiece-make" class="menu-item"/);
  assert.match(pad, /id="twopiece-impossible"[^>]*>불가능해요</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="twopiece-tool"', 'id="why"'), /id="twopiece-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 몇 줄에 몇 개씩 다음이다
  assert.ok(html.indexOf('id="orchard-title"') < html.indexOf('id="twopiece-title"'));
  // 틀이 형식을 안다(몇 줄에 몇 개씩 다음)
  assert.match(read('src/main.js'), /orchard: createOrchard\(frame\), twopiece: createTwopiece\(frame\), /);
  assert.match(read('src/check-main.js'), /\['twopiece', '두 조각으로 가르기'\]/);
  assert.match(read('src/core/smaller.js'), /orchard: smallerOrchard, twopiece: smallerTwopiece, /);
  assert.match(code, /smaller: \(round, turn\) => smallerTwopiece\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 tp-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(tp-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('tp-'));
  const before = read('src/app.css').replace(/\/\* ---- 두 조각으로 가르기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.tp-|#twopiece-|#make-twopiece/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 백을 넘으면 끝/, ''), /\.tp-|#twopiece-|#make-twopiece/);
});

test('화면: 누르는 칸이 가장 큰 판(5×5)에서도 1180×820 화면에서 44픽셀을 넘는다. 표시는 색만이 아니다', async () => {
  const { SIZES } = await import('../src/ui/twopiece-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이는 판 아래에 펼친 가장자리가 있을 때도 넉넉하게 330px로 잡는다. 누르는 자리는 칸 전체다
  const cell = (w, h) => Math.min(middle / (w * SIZES.UNIT + 2 * SIZES.PAD), 330 / (h * SIZES.UNIT + 2 * SIZES.PAD)) * SIZES.UNIT;
  let largest = 0;
  for (let level = 1; level <= 5; level++) {
    for (let seed = 1; seed <= 20; seed++) {
      const { board: b } = generateBoard(level, seed);
      largest = Math.max(largest, b.w, b.h);
    }
  }
  assert.equal(largest, MAX_SIDE);
  assert.ok(cell(MAX_SIDE, MAX_SIDE) >= 44, `5×5 ${cell(MAX_SIDE, MAX_SIDE)}`);
  assert.match(board, /width: UNIT, height: UNIT, 'data-cell': cell, tabindex: 0, role: 'button' \}, 'tp-hit'/);
  // 색만으로 알리지 않는다: 파란 칸에는 점무늬, 가르는 선은 굵은 선, 그림은 모양이 저마다 다르다
  assert.match(board, /if \(colors\[cell\] === 1\) \{\s*for \(const \[dx, dy\] of/);
  assert.match(css, /\.tp-cut \{[^}]*stroke-width: 1\.1/);
  assert.match(css, /\.tp-ring \{[^}]*stroke-dasharray/);
  assert.match(css, /\.tp-swatch\.c1 \{[^}]*radial-gradient/);
  for (const name of ['tp-apple', 'tp-fish', 'tp-shell', 'tp-cap', 'tp-leaf', 'tp-seastar']) assert.match(board, new RegExp(`'${name}'`), name);
  // 판 위의 그림과 선은 누르는 것을 막지 않는다
  for (const name of ['tp-pic', 'tp-cut', 'tp-grid', 'tp-ring', 'tp-dot', 'tp-touch']) assert.match(css, new RegExp(`\\.${name} \\{[^}]*pointer-events: none;`), name);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'twopiece', level: 1, seed: 1, custom: false, mode: 'two', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'cut:111000000', correct: true, guess: null }], wrongCount: 0, strokeCount: 1, seconds: 20, solution: { possible: true, count: 8, reason: null, side: [] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('twopiece');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /두 조각으로 가르기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'twopiece'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'twopiece'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'twopiece').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'twopiece'), false);
  const met = finished({ id: 3, level: 3, seed: 2, mode: 'maybe', answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, count: 0, reason: 'rim', side: [0, 1, 2] } });
  assert.equal(whyUnlocked([met], 'twopiece'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'twopiece'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, count: solution\.count, reason: solution\.reason, side: solution\.side \},/);
});
