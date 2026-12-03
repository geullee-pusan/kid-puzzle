// 네 칸 다섯 가지를 한 번씩 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 센 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다, 이름은 "왜 그럴까?"의 끝 장에만.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/tetra-ladder.js';
import { KINDS, casesAt, checkBoard, circleOptions, isConnected, isShape } from '../src/core/tetra.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteCount, bruteDead, masks, parityCounts } from './helpers/brute-tetra.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/tetra.json'));
const html = read('index.html');
const code = read('src/formats/tetra.js');
const board = read('src/ui/tetra-board.js');
const css = read('src/app.css');

const VALUES = { k: 9, f: 3, n: 11, no: 'ㅗ자 네 칸', face: '다섯 조각', total: 5 };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'rows', 'colour', 'pivot', 'rings', 'level'];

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
const pad = part('id="tetra-pad"', 'id="bigger-pad"');
const count = part('id="tetra-count"', 'id="bigger-count"');
const own = [part('id="tetra-title"', 'id="bigger-title"'), part('id="tetra-colour"', 'id="bigger-group"'), part('id="tetra-board"', 'id="bigger-board"'), count, pad, part('id="make-tetra"', 'id="make-bigger"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const whyText = T.why.map((slide) => slide.say);

/** 대본의 그림 판(줄마다 한 글. '.'은 판 밖, '#'은 빈칸, 영어 글자는 조각)을 읽는다. 풀이 프로그램의 것을 쓰지 않는다 */
const LETTERS = { I: 'long', O: 'square', T: 'tee', L: 'bend', S: 'zig' };
function readFigure(rows) {
  const w = rows[0].length;
  const cells = [];
  const pieces = {};
  rows.forEach((row, y) =>
    [...row].forEach((mark, x) => {
      if (mark === '.') return;
      cells.push(y * w + x);
      if (mark !== '#') (pieces[mark] ??= []).push(y * w + x);
    }),
  );
  return { board: { w, h: rows.length, cells, pieces: KINDS.slice(), swap: false }, placed: Object.entries(pieces).map(([mark, list]) => ({ kind: LETTERS[mark.toUpperCase()], cells: list })) };
}
const evenOf = (w, cells) => cells.filter((cell) => ((cell % w) + Math.floor(cell / w)) % 2 === 0).length;

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다. 조각의 이름은 조각 덮기와 같다', () => {
  assert.equal(T.title, '네 칸 다섯 가지를 한 번씩');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['덮이는 모양', '직사각형 판', '될까요, 안 될까요?', '조각 하나 바꾸기', '모든 경우 따져 보기', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['cover', 'mixed', 'rect', 'swap', 'tough']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['cover', 'made', 'mixed', 'rect', 'swap', 'tough']);
  assert.deepEqual(Object.keys(T.reasons).sort(), ['cases', 'colour', 'dead', 'tried']);
  // 다른 형식(조각 덮기, 조각 못 들어가게 막기)과 같은 이름이라 아이가 같은 조각으로 알아본다
  const tile = JSON.parse(read('src/content/tile.json'));
  const block = JSON.parse(read('src/content/block.json'));
  for (const kind of KINDS) {
    assert.equal(T.pieces[kind], tile.pieces[kind], kind);
    assert.equal(T.pieces[kind], block.pieces[kind], kind);
  }
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"에는 되는 판이라는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.equal(fill(T.play['possible-press'], { face: '다섯 조각' }), '이 판은 다섯 조각으로 덮을 수 있어요. 다른 자리에도 놓아 볼 수 있어요.');
  assert.match(code, /frame\.say\(fill\(round\.moveCount === 0 \? T\.play\['possible-press-untried'\] : T\.play\['possible-press'\], \{ face: countWord\(round\.board\.pieces\.length\) \}\)\);/);
  // 되는 판은 실제로 덮어야 끝난다. "불가능해요"로는 안 되는 판만 끝난다
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.match(code, /if \(isCovered\(round\.board, state\.placed\)\) \{/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  // 놓을 수 없는 자리는 틀린 답으로 세지 않고 사실만 적는다
  assert.equal(T.status.cannot, '거기에는 놓을 수 없어요');
  assert.match(code, /function refuse\(\) \{\s*const \{ round \} = frame;\s*round\.refuseCount \+= 1;\s*flash = T\.status\.cannot;/);
  // 판 아래에는 놓은 조각의 수와 (색칠을 켜면) 빈칸의 색마다 칸 수만 적는다. 무른 수나 해 본 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|moveCount|impossibleCount|refuseCount|turnCount/, line.trim());
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 덮이는 판에만 "불가능해요" 단추가 없다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const key of Object.keys(T.rules)) for (const face of ['다섯 조각', '세 조각']) assert.ok(sentenceCount(fill(T.rules[key], { face })) <= 3, key);
  assert.equal(fill(T.rules.cover, { face: '다섯 조각' }), '조각을 끌어 판에 놓아요. 쟁반의 조각을 누르면 돌고, 뒤집기 단추로 뒤집혀요. 다섯 조각을 한 번씩 써서 판을 빈틈없이 덮어요.');
  assert.match(code, /const hasImpossible = \(round\) => \['rect', 'mixed', 'tough', 'made'\]\.includes\(round\.mode\) && !round\.board\.swap;/);
  assert.match(code, /if \(round\.board\.swap\) return fill\(T\.rules\.swap, \{ face \}\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 103);
  assert.ok(sentenceCount(guides[62]) <= 3, guides[62]);
  assert.match(guides[62], /^칸을 누르거나 끌어서 한 덩어리로 이어진 20칸을 칠해요\./);
  assert.match(guides[62], /안 덮이는 모양도 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /색|칠|동그라미|세모 칸|홀수|짝수|홀짝|체스판|11칸|9칸|10칸|해야 해요|하면 돼요/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 까닭의 말은 판에서 센 수를 쓴다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(
    fill(T.reasons.colour, { n: 10, k: 10, face: fill(T.words.two, { n: 9, k: 11 }) }),
    '바둑판처럼 칠하면 이 판은 동그라미 칸이 10칸, 세모 칸이 10칸이에요. 이 조각들은 어디에 놓아도 동그라미 칸을 9칸이나 11칸 덮어요.',
  );
  assert.match(code, /return fill\(T\.reasons\.colour, \{ n: circles, k: triangles, face: optionWords\(board\.pieces\) \}\);/);
  assert.match(code, /if \(reason === 'cases'\) return fill\(T\.reasons\.cases, \{ n: casesAt\(board, new Set\(\), board\.pieces\)\.ways\.length \}\);/);
  assert.equal(fill(T.status.swapped, { no: T.pieces.tee, face: T.pieces.bend }), 'ㅗ자 네 칸 대신 ㄱ자 네 칸을 써요');
  assert.equal(fill(T.right['done-swap'], { no: T.pieces.tee, face: T.pieces.bend }), 'ㅗ자 네 칸 대신 ㄱ자 네 칸을 하나 더 써서 판을 다 덮었어요.');
  assert.deepEqual(Object.keys(T.counts), ['1', '2', '3', '4', '5']);
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 이 형식의 index.html 글에는 홀수, 짝수, 체스판이 없다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/, own.match(/[^\s]*[A-Za-z][^\s]*/)?.[0]);
  assert.doesNotMatch(own, /홀수|짝수|체스판|홀짝/);
  assert.doesNotMatch(said + own, /별|★/);
  const spoken = [
    ...Object.values(T.home.ask),
    T.home.pick,
    ...Object.values(T.rules),
    ...Object.values(T.play),
    ...Object.values(T.reasons),
    ...Object.values(T.right),
    T.solution.possible,
    T.solution.impossible,
    T.solution.swap,
    T.cases.ways,
    T.cases.none,
    T.cases.full,
    T.cases.more,
    ...['intro', 'full', 'short', 'apart', 'possible', 'impossible', 'no-colour', 'keep-not-yet'].map((key) => T.make[key]),
    ...whyText,
  ];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  // 판 아래의 한 줄과 그림 아래의 글은 마침표 없이 "~요"로 끝난다
  for (const text of [...Object.values(T.status), T.cases.dead, T.cases.open, T.solution.note, T.solution['note-swap'], T.solution.case, T.make.picture, T.make['picture-no'], ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) {
    assert.match(fill(text, VALUES), /요$/, text);
  }
});

test('이름(체스판 색칠, 홀짝)은 "왜 그럴까?"의 끝 장에만 있다. 도구는 무엇을 알려 주는지 말하지 않는다', () => {
  const last = T.why.at(-1).say;
  assert.match(last, /체스판 색칠이라고 불러요/);
  assert.match(last, /홀짝/);
  const others = strings.filter(([path]) => path !== `why[${T.why.length - 1}].say`).map(([, text]) => text).join(' ');
  assert.doesNotMatch(others, /체스판|홀짝|홀수|짝수/);
  assert.equal(T.tool['colour-off'], '바둑판 색칠');
  assert.equal(T.tool['cases-off'], '모든 경우 펼쳐 보기');
  // 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.colourShown \? 1 : 0\) \+ \(round\.casesShown \? 1 : 0\),/);
  assert.match(code, /if \(round\.colourOn\) \{\s*round\.colourShown = true;/);
  assert.match(code, /if \(round\.casesOn\) \{\s*round\.casesShown = true;/);
  // 펼쳐 보기는 모든 경우 따져 보기 판과 직접 만든 판에만 있다
  assert.match(code, /const hasCases = \(round\) => \(round\.mode === 'tough' \|\| round\.mode === 'made'\) && !round\.board\.swap;/);
});

test('"왜 그럴까?": 막힌 판 → 두 색으로 칠하기 → 조각마다 덮는 색 → 판과 견주기 → 색이 맞아도 안 되는 판(이름은 끝 장에만). 그림과 수는 다른 방법으로 센 것과 같다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) {
    assert.ok(slide.figures.length >= 2 && slide.figures.length <= 3);
    for (const item of slide.figures) {
      const { board, placed } = readFigure(item.rows);
      assert.ok(isConnected(board.w, board.cells), item.note);
      for (const piece of placed) assert.ok(isShape(piece.kind, board.w, piece.cells), `${item.note}: ${piece.kind}`);
    }
  }
  // 1장: 가로 5칸 세로 4칸에 일자, 네모, ㄱ자, 번개를 놓으면 남은 4칸은 ㅗ자 모양이 아니다(모든 놓는 법을 다 해 본다)
  const wide = readFigure(['#####', '#####', '#####', '#####']).board;
  const fullMask = (1 << 20) - 1;
  const lists = ['long', 'square', 'bend', 'zig'].map((kind) => masks(wide, kind));
  const teeMasks = new Set(masks(wide, 'tee'));
  let ways = 0;
  const walk = (at, used) => {
    if (at === lists.length) {
      ways += 1;
      assert.equal(teeMasks.has((fullMask & ~used) >>> 0), false);
      return;
    }
    for (const mask of lists[at]) if ((used & mask) === 0) walk(at + 1, used | mask);
  };
  walk(0, 0);
  assert.ok(ways > 100, `놓는 법 ${ways}가지`);
  for (const item of T.why[0].figures) {
    const { board: shape, placed } = readFigure(item.rows);
    assert.deepEqual(placed.map((piece) => piece.kind).sort(), ['bend', 'long', 'square', 'zig']);
    const left = shape.cells.filter((cell) => !placed.some((piece) => piece.cells.includes(cell)));
    assert.ok(isShape('bend', shape.w, left), item.note);
    assert.match(item.note, /ㄱ자 모양이에요$/);
  }
  // 2장: 두 직사각형은 10칸과 10칸
  for (const item of T.why[1].figures) assert.deepEqual(parityCounts(readFigure(item.rows).board), [10, 10]);
  // 3장: 네 조각은 2칸과 2칸, ㅗ자는 동그라미 칸(왼쪽 위 칸과 같은 색) 3칸이었다가 한 칸 옮기면 1칸
  for (const piece of readFigure(T.why[2].figures[0].rows).placed) assert.equal(evenOf(5, piece.cells), 2, piece.kind);
  assert.equal(evenOf(3, readFigure(T.why[2].figures[1].rows).placed[0].cells), 3);
  assert.equal(evenOf(4, readFigure(T.why[2].figures[2].rows).placed[0].cells), 1);
  // 4장: 남은 4칸(짚은 칸)은 동그라미 칸 2칸, 세모 칸 2칸이고, 다섯 조각의 동그라미 칸은 9칸이나 11칸
  const fourth = T.why[3].figures[0];
  const { board: fourBoard, placed: fourPlaced } = readFigure(fourth.rows);
  assert.deepEqual(fourth.rings, fourBoard.cells.filter((cell) => !fourPlaced.some((piece) => piece.cells.includes(cell))));
  assert.equal(evenOf(5, fourth.rings), 2);
  assert.deepEqual(circleOptions(KINDS), [9, 11]);
  assert.match(T.why[3].say, /2 \+ 2 \+ 2 \+ 2 = 8칸/);
  assert.match(T.why[3].say, /11칸이나 9칸/);
  // 5장: 색은 맞는데 안 되는 판. 마름모 칸을 덮는 두 가지가 모두 빈칸을 가둔다
  const [plain, first, second] = T.why[4].figures;
  const counter = readFigure(plain.rows).board;
  assert.equal(bruteCount(counter, KINDS), 0);
  assert.deepEqual(parityCounts(counter), [9, 11]);
  assert.match(plain.note, /동그라미 칸 9칸, 세모 칸 11칸이에요/);
  const cases = casesAt(counter, new Set(), KINDS);
  assert.equal(cases.ways.length, 2);
  assert.match(T.why[4].say, /두 가지가 모두/);
  for (const [item, way] of [[first, cases.ways[0]], [second, cases.ways[1]]]) {
    assert.equal(item.pivot, cases.cell);
    const { placed } = readFigure(item.rows);
    assert.deepEqual(placed, [{ kind: way.kind, cells: way.cells }]);
    assert.deepEqual(item.rings, bruteDead(counter, new Set(way.cells), KINDS.filter((kind) => kind !== way.kind)));
  }
  assert.equal(plain.pivot, cases.cell);
});

test('풀이와 직접 만들기: 되는 판은 한 가지 덮는 법, 바꾸기 판은 덮이는 바꾸기마다 한 가지, 안 되는 판은 까닭. 직접 만든 판은 모든 경우를 해 보고 색칠로 보이는지 말한다', () => {
  assert.equal(fill(T.solution.swap, { n: 3 }), '조각 하나를 바꾸어 덮이는 바꾸기는 3가지예요. 바꾸기마다 한 가지씩 보여 줄게요.');
  assert.equal(T.make.impossible, '선생님이 모든 경우를 해 보았는데 다섯 조각으로는 덮을 수 없어요.');
  assert.equal(T.make['no-colour'], '바둑판 색칠로는 까닭이 보이지 않아요.');
  assert.match(code, /if \(result\.reason === 'colour'\) parts\.push\(reasonLine\(board, 'colour'\)\);\s*else parts\.push\(T\.make\['no-colour'\], reasonLine\(board, result\.reason\)\);/);
  const make = part('id="make-tetra"', '<script');
  for (const id of ['tetra-make-count', 'tetra-make-clear', 'tetra-make-board', 'tetra-make-solve', 'tetra-make-result', 'tetra-make-play', 'tetra-make-picture']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /id="tetra-make-solve"[^>]*>선생님, 풀어 보세요</);
  assert.match(make, /id="tetra-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  // 칠하는 판은 가로 10칸 세로 5칸이고 20칸까지 칠한다(2×10 직사각형도 만들 수 있다)
  assert.match(code, /const MAKE_W = 10;\s*const MAKE_H = 5;\s*const MAKE_CELLS = 20;/);
});

test('index.html: 이 형식의 카드, 판과 쟁반, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['tetra-title', 'home-tetra-sample', 'home-tetra-ask', 'home-tetra-play', 'home-tetra-pick', 'home-tetra-make', 'home-tetra-blank', 'tetra-board', 'tetra-grid', 'tetra-tray', 'tetra-count', 'tetra-status', 'tetra-placed', 'tetra-total', 'tetra-colour-line', 'tetra-pad', 'tetra-flip', 'tetra-swap-box', 'tetra-swap-out', 'tetra-swap-in', 'tetra-swap-none', 'tetra-cases-box', 'tetra-cases-list', 'tetra-maybe', 'tetra-impossible', 'tetra-colour', 'tetra-cases-tool', 'make-tetra']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="tetra-title"', '</section>')).includes(T.home.ask.cover));
  assert.ok(visibleText(part('id="tetra-title"', '</section>')).includes(T.title));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-tetra-make" class="menu-item"/);
  assert.match(part('id="tetra-colour"', 'id="why"'), /id="tetra-colour" class="btn wide" type="button" aria-pressed="false" hidden>바둑판 색칠</);
  assert.match(pad, /id="tetra-flip" class="btn primary huge"[^>]*>뒤집기</);
  assert.match(pad, /id="tetra-impossible"[^>]*>불가능해요</);
  // 카드는 직선으로 피자 자르기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="pizza-title"') < html.indexOf('id="tetra-title"'));
  assert.ok(html.indexOf('id="tetra-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(직선으로 피자 자르기 다음)
  assert.match(read('src/main.js'), /pizza: createPizza\(frame\), tetra: createTetra\(frame\), /);
  assert.match(read('src/check-main.js'), /\['tetra', '네 칸 다섯 가지를 한 번씩'\]/);
  assert.match(read('src/core/smaller.js'), /pizza: smallerPizza, tetra: smallerTetra, /);
  assert.match(code, /smaller: \(round, turn\) => smallerTetra\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.match(code, /ruleAside: true,/);
  // 타이머가 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
});

test('화면: 판의 칸(가장 넓은 가로 10칸 판)과 쟁반의 조각, 바꾸기 단추가 1180×820 화면에서 44픽셀을 넘는다. 끌어도 화면이 굴러가지 않는다. 색만으로 알리지 않는다', () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const grid = plain.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  const widest = Math.max(10, ...LADDER.filter((rung) => rung.mode !== 'make').flatMap((rung) => Array.from({ length: 30 }, (_, index) => generateBoard(rung.level, index + 1).board.w)));
  assert.equal(widest, 10);
  // svg는 판 둘레에 6씩 자리를 두고 칸은 100이다
  assert.ok((middle * 100) / (widest * 100 + 12) >= 44, `칸 ${(middle * 100) / (widest * 100 + 12)}px`);
  // 쟁반의 조각 다섯이 한 줄에 들어가고, 하나가 88px이다
  assert.match(plain, /\.tt-slot \{[^}]*width: 88px;[^}]*height: 88px;/);
  assert.ok(5 * 88 + 4 * 6 <= middle, `쟁반 ${5 * 88 + 4 * 6}px > ${middle}px`);
  assert.match(plain, /\.btn\.tt-swap-item \{[^}]*min-height: 56px;/);
  // 오른쪽 칸(350px − 여백 30px)에 바꾸기 단추 다섯이 한 줄: 하나가 56px을 넘는다
  assert.ok((Number(right) - 30 - 4 * 6) / 5 >= 44);
  // 끌어도 화면이 굴러가지 않는다
  assert.match(plain, /\.tt-grid\.live \.tt-svg \{[^}]*touch-action: none;/);
  assert.match(plain, /\.tt-slot \{[^}]*touch-action: none;/);
  assert.match(board, /event\.preventDefault\(\);/);
  assert.match(code, /window\.addEventListener\('pointermove', onMove\);/);
  // 손가락으로 끌 때는 조각을 손가락 위로 띄운다
  assert.match(code, /lift: event\.pointerType === 'touch' \? LIFT : 0/);
  // 색칠은 색과 함께 동그라미와 세모를 그린다. 놓일 자리는 굵은 테두리(놓을 수 없으면 점선)
  assert.match(board, /if \(colour === 0\) return make\('circle'/);
  assert.match(plain, /\.tt-ghost\.bad \{[^}]*stroke-dasharray/);
  assert.match(plain, /\.tt-ring \{[^}]*stroke-dasharray/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'tetra', level: 1, seed: 1, custom: false, mode: 'cover', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done', correct: true, guess: null }], wrongCount: 0, moveCount: 5, seconds: 60, solution: { possible: true, reason: null, counts: [11, 9], cover: [], swaps: [] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('tetra');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /네 칸 다섯 가지를 한 번씩\(모두 임시\)/);
  assert.deepEqual(recommend([], 'tetra'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'tetra'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([finished()], 'tetra'), false);
  const met = finished({ id: 3, level: 2, seed: 1, mode: 'rect', answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, reason: 'colour', counts: [10, 10], cover: [], swaps: [] } });
  assert.equal(whyUnlocked([met], 'tetra'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'tetra'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
});
