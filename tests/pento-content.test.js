// 다섯 칸 조각으로 직사각형 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 센 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다, 이름은 "왜 그럴까?"의 끝 장에만.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/pento-ladder.js';
import { FULL_COUNTS, KINDS, MAX_H, MAX_W } from '../src/core/pento.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { isPiece, regionCells } from './helpers/brute-pento.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/pento.json'));
const html = read('index.html');
const code = read('src/formats/pento.js');
const board = read('src/ui/pento-board.js');
const css = read('src/app.css');

const VALUES = { k: 9, f: 3, n: 11, no: 2, face: '세 조각', total: 5 };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'rows', 'rings', 'level'];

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
const pad = part('id="pento-pad"', '접히는 모양 가리기: 판의 종류마다');
const count = part('id="pento-count"', '접히는 모양 가리기: 할 일 한 줄');
const own = [part('id="pento-title"', 'id="make-title"'), part('id="pento-check"', 'id="why"'), part('id="pento-board"', 'board-foot'), count, pad, part('id="make-pento"', '<script')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const whyText = T.why.map((slide) => slide.say);

/** 대본의 그림 판(줄마다 한 글. '#'은 빈칸, 대문자는 놓은 조각, 소문자는 미리 놓아 둔 조각)을 읽는다. 풀이 프로그램의 것을 쓰지 않는다 */
function readFigure(rows) {
  const w = rows[0].length;
  const pieces = {};
  rows.forEach((row, y) => [...row].forEach((mark, x) => mark !== '#' && (pieces[mark] ??= []).push(y * w + x)));
  const placed = Object.entries(pieces).map(([mark, cells]) => ({ kind: mark.toLowerCase(), cells }));
  return { w, h: rows.length, placed, used: new Set(placed.flatMap((item) => item.cells)) };
}

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다. 열두 조각마다 영어 글자가 없는 짧은 이름이 있다', () => {
  assert.equal(T.title, '다섯 칸 조각으로 직사각형');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['세 조각 판', '네 조각, 다섯 조각', '미리 놓아 둔 판', '끝까지 될까요?', '큰 직사각형', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.ok(generateBoard(entry.level, entry.picture.seed).board);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'check', 'fixed', 'four', 'three']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'check', 'fixed', 'four', 'made', 'three']);
  assert.deepEqual(Object.keys(T.reasons).sort(), ['hole', 'nofit', 'tried']);
  assert.deepEqual(Object.keys(T.pieces), KINDS);
  assert.equal(new Set(Object.values(T.pieces)).size, 12);
  for (const name of Object.values(T.pieces)) {
    assert.doesNotMatch(name, /[A-Za-z]/);
    assert.ok(name.length <= 4, name);
  }
  assert.deepEqual(Object.keys(T.counts), Array.from({ length: 12 }, (_, index) => String(index + 1)));
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"에는 되는 판이라는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.equal(fill(T.play['possible-press'], { face: '세 조각' }), '이 판은 세 조각으로 끝까지 덮을 수 있어요. 다른 자리에도 놓아 볼 수 있어요.');
  assert.match(code, /frame\.say\(fill\(round\.moveCount === 0 \? T\.play\['possible-press-untried'\] : T\.play\['possible-press'\], \{ face: countWord\(round\.board\.pieces\.length\) \}\)\);/);
  // 되는 판은 실제로 덮어야 끝난다. "불가능해요"로는 안 되는 판만 끝난다
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.match(code, /if \(isCovered\(round\.board, state\.placed\)\) \{/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  // 놓을 수 없는 자리는 틀린 답으로 세지 않고 사실만 적는다
  assert.equal(T.status.cannot, '거기에는 놓을 수 없어요');
  assert.match(code, /function refuse\(\) \{\s*const \{ round \} = frame;\s*round\.refuseCount \+= 1;\s*flash = T\.status\.cannot;/);
  // 판 아래에는 놓은 조각의 수만 적는다. 무른 수나 해 본 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|moveCount|impossibleCount|refuseCount|turnCount|checkCount/, line.trim());
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다. 판 아래의 한 줄("끝까지 될까?"의 대답도)은 다음에 무엇을 하면 지운다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /round\.trail = \[\.\.\.round\.trail, step\];\s*flash = null;/);
  assert.match(code, /round\.undoCount \+= 1;\s*flash = null;/);
  assert.match(code, /round\.resetCount \+= 1;\s*flash = null;/);
});

test('규칙 설명은 세 문장 안이다. 미리 놓아 둔 판과 직접 만든 판에만 "불가능해요" 단추가 있다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const key of Object.keys(T.rules)) for (const face of ['세 조각', '열두 조각']) assert.ok(sentenceCount(fill(T.rules[key], { face })) <= 3, key);
  assert.equal(fill(T.rules.cover, { face: '네 조각' }), '조각을 끌어 판에 놓아요. 쟁반의 조각을 누르면 돌고, 뒤집기 단추로 뒤집혀요. 네 조각을 한 번씩 써서 판을 빈틈없이 덮어요.');
  assert.match(code, /const hasImpossible = \(round\) => \['fixed', 'made'\]\.includes\(round\.mode\);/);
  assert.match(code, /const hasCheck = \(round\) => \['check', 'big', 'made'\]\.includes\(round\.mode\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 70);
  const mine = guides[69];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^판의 크기와 쓸 조각을 골라요\./);
  assert.match(mine, /선생님이 끝까지 덮는 방법을 세어 줘요\.$/);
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
      assert.doesNotMatch(hint, /5칸|다섯 칸씩|배수|나누어떨어|펜토미노|되짚|해야 해요|하면 돼요/, hint);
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
  assert.equal(fill(T.reasons.hole, { n: 3 }), '조각에 막힌 빈칸 덩어리가 3칸이에요. 조각은 늘 다섯 칸씩 덮어서 이 덩어리는 다 덮을 수 없어요.');
  assert.equal(fill(T.reasons.nofit, { face: T.pieces.x }), '십자 조각은 빈칸 어디에도 들어가지 않아요.');
  assert.match(code, /if \(detail\.reason === 'hole'\) return fill\(T\.reasons\.hole, \{ n: detail\.regions\[0\]\.length \}\);/);
  assert.match(code, /if \(detail\.reason === 'nofit'\) return fill\(T\.reasons\.nofit, \{ face: pieceName\(detail\.kinds\[0\]\) \}\);/);
  assert.equal(fill(T.status.taken, { face: T.pieces.u }), '컵 조각이 쟁반으로 돌아왔어요');
  assert.equal(fill(T.make.count, { n: 60, k: 12, f: 12 }), '60칸 판에는 조각 12개가 들어가요. 고른 조각은 12개예요');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 이 형식의 index.html 글에는 배수, 펜토미노가 없다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/, own.match(/[^\s]*[A-Za-z][^\s]*/)?.[0]);
  assert.doesNotMatch(own, /배수|펜토미노|되짚|점수|연속|별|★/);
  assert.doesNotMatch(said, /점수|연속|별|★|배지|스티커|상장/);
  const spoken = [
    ...Object.values(T.home.ask),
    T.home.pick,
    ...Object.values(T.rules),
    ...Object.values(T.play),
    ...Object.values(T.reasons),
    ...Object.values(T.right),
    T.solution.possible,
    T.solution.impossible,
    ...['intro', 'size', 'pieces', 'all-placed', 'possible', 'possible-one', 'possible-more', 'impossible', 'no-visible', 'changed', 'keep-not-yet'].map((key) => T.make[key]),
    ...whyText,
  ];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  // 판 아래의 한 줄과 그림 아래의 글은 마침표 없이 "~요"로 끝난다
  for (const text of [...Object.values(T.status), T.solution.note, T.solution.board, T.solution.hole, T.make.picture, T.make['picture-no'], T.make.count, T.make['count-odd'], ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) {
    assert.match(fill(text, VALUES), /요$/, text);
  }
});

test('이름(펜토미노, 5의 배수, 되짚어 가기)과 큰 판의 수는 "왜 그럴까?"의 끝 장에만 있다. 도구는 어느 조각을 어디에 놓을지 말하지 않는다', () => {
  const last = T.why.at(-1).say;
  assert.match(last, /펜토미노라고 부르고/);
  assert.match(last, /5의 배수여야 해요/);
  assert.match(last, /되짚어 가기라고 하고/);
  const others = strings.filter(([path]) => path !== `why[${T.why.length - 1}].say` && !path.startsWith(`why[${T.why.length - 1}].figures`)).map(([, text]) => text).join(' ');
  assert.doesNotMatch(others, /펜토미노|배수|되짚|2,339|9,356/);
  // 도구는 한 가지 사실만 말한다
  assert.deepEqual([T.status['check-yes'], T.status['check-no']], ['지금 놓은 대로 끝까지 될 수 있어요', '이대로는 끝까지 안 돼요']);
  assert.match(code, /const yes = canFinish\(round\.board, placed, leftKinds\(round\.board, placed\)\);/);
  assert.match(code, /flash = T\.status\[yes \? 'check-yes' : 'check-no'\];/);
  // 처음 누르면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.checkShown \? 1 : 0\),/);
  assert.match(code, /round\.checkShown = true;/);
  // 도구는 끝까지 될까요?, 큰 직사각형, 직접 만든 판에만 보인다(모두 되는 판이라 처음 모습에서 답을 알려 주지 않는다)
  assert.match(code, /\$\('pento-check'\)\.hidden = !hasCheck\(round\);/);
  for (const level of [4, 5]) for (let seed = 1; seed <= 30; seed++) assert.ok(generateBoard(level, seed).board);
});

test('"왜 그럴까?": 막힌 한 칸 → 막힌 덩어리의 칸 수 → 5칸이어도 모양이 다르면 → 구석부터 → 큰 판의 수와 이름. 그림과 수는 다른 방법으로 센 것과 같다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) {
    assert.ok(slide.figures.length >= 1 && slide.figures.length <= 3);
    for (const item of slide.figures) {
      const figure = readFigure(item.rows);
      for (const piece of figure.placed) assert.ok(isPiece(piece.kind, figure.w, piece.cells), `${item.note}: ${piece.kind}`);
      // 짚은 칸은 빈칸이고, 짚은 칸들이 한 덩어리다
      if (item.rings) {
        const regions = regionCells(figure.w, figure.h, figure.used);
        assert.ok(regions.some((cells) => cells.join() === item.rings.slice().sort((a, b) => a - b).join()), item.note);
      }
    }
  }
  // 1장: 컵을 위쪽 끝에 붙이면 가운데 한 칸이 갇힌다
  const [cupA, cupB] = T.why[0].figures;
  assert.deepEqual(cupA.rows, cupB.rows);
  assert.deepEqual(cupB.rings, [1]);
  assert.deepEqual(readFigure(cupA.rows).placed.map((item) => item.kind), ['u']);
  // 2장: 막힌 덩어리가 7칸(5로 나누어떨어지지 않는다)과 5칸(막대가 들어간다)
  const [seven, five] = T.why[1].figures;
  assert.equal(seven.rings.length, 7);
  assert.match(seven.note, /7칸이에요$/);
  assert.equal(five.rings.length, 5);
  assert.ok(isPiece('i', readFigure(five.rows).w, five.rings));
  assert.match(T.why[1].say, /7칸이면 5칸을 덮고 2칸이 남아요/);
  // 3장: 막힌 5칸이 십자 모양인데 십자 조각은 벌써 판에 놓여 있다
  const [plus] = T.why[2].figures;
  const plusFigure = readFigure(plus.rows);
  assert.equal(plus.rings.length, 5);
  assert.ok(isPiece('x', plusFigure.w, plus.rings));
  assert.ok(plusFigure.placed.some((item) => item.kind === 'x'));
  // 4장: 십자 조각을 구석 가까이 놓으면 구석 한 칸이 갇힌다. ㄱ자는 구석에 맞는다
  const [corner, ell] = T.why[3].figures;
  assert.deepEqual(corner.rings, [0]);
  assert.deepEqual(readFigure(corner.rows).placed.map((item) => item.kind), ['x']);
  assert.ok(readFigure(ell.rows).placed[0].cells.includes(0));
  // 5장: 큰 판의 수. 그림은 실제로 열두 조각으로 빈틈없이 덮은 판이다
  const last = T.why[4];
  assert.match(last.say, /9,356가지인데, 돌리거나 뒤집어 같은 것을 하나로 치면 2,339가지예요/);
  assert.match(last.say, /가로 20칸, 세로 3칸 판은 2가지뿐이에요/);
  assert.equal(FULL_COUNTS['6x10'], 9356);
  assert.equal(FULL_COUNTS['6x10'] / 4, 2339);
  assert.equal(FULL_COUNTS['3x20'] / 4, 2);
  for (const [item, w, h] of [[last.figures[0], 10, 6], [last.figures[1], 20, 3]]) {
    const figure = readFigure(item.rows);
    assert.deepEqual([figure.w, figure.h], [w, h]);
    assert.equal(figure.used.size, w * h);
    assert.deepEqual(figure.placed.map((piece) => piece.kind).sort(), KINDS.slice().sort());
  }
});

test('풀이와 직접 만들기: 되는 판은 한 가지 덮는 법, 안 되는 판은 까닭과 막힌 칸. 직접 만든 판은 덮는 방법의 수를 세고, 안 되면 보이는 까닭이 있는지 말한다', () => {
  assert.equal(fill(T.make.possible, { n: '9,356' }), '끝까지 덮는 방법은 9,356가지예요. 한 가지를 그려 두었어요.');
  assert.equal(T.make['no-visible'], '막힌 빈칸이나 들어가지 않는 조각으로는 까닭이 보이지 않아요.');
  assert.match(code, /const result = solve\(board, \{ budget: COUNT_BUDGET \}\);/);
  assert.match(code, /if \(result\.reason === 'tried'\) parts\.push\(T\.make\['no-visible'\]\);/);
  // 따져 준 뒤에 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  // 안 되는 판의 그림은 가장 작은 막힌 덩어리에만 점선 테두리를 두른다
  assert.match(code, /const rings = solution\.detail\.reason === 'hole' \? solution\.detail\.regions\[0\] : \[\];/);
  assert.match(code, /const rings = result\.reason === 'hole' \? result\.detail\.regions\[0\] : \[\];/);
  assert.match(code, /if \(n % 5 !== 0\) return say\(fill\(T\.make\.size, \{ n \}\)\);/);
  assert.match(code, /if \(draft\.kinds\.length !== n \/ 5\) return say\(fill\(T\.make\.pieces, \{ n, k: n \/ 5, f: draft\.kinds\.length \}\)\);/);
  const make = part('id="make-pento"', '<script');
  for (const id of ['pento-make-w-fewer', 'pento-make-w', 'pento-make-w-more', 'pento-make-h-fewer', 'pento-make-h', 'pento-make-h-more', 'pento-make-count', 'pento-make-kinds', 'pento-make-clear', 'pento-make-board', 'pento-make-grid', 'pento-make-tray', 'pento-make-flip', 'pento-make-solve', 'pento-make-result', 'pento-make-play', 'pento-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.match(make, /id="pento-make-solve"[^>]*>선생님, 풀어 보세요</);
  assert.match(make, /id="pento-make-play"[^>]*>내가 해 볼래요</);
  assert.match(make, /id="pento-make-flip"[^>]*>뒤집기</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  // 판은 가로 10칸, 세로 6칸까지(칸이 44px을 넘는 크기)
  assert.deepEqual([MAX_W, MAX_H], [10, 6]);
});

test('index.html: 이 형식의 카드, 판과 쟁반, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['pento-title', 'home-pento-sample', 'home-pento-ask', 'home-pento-play', 'home-pento-pick', 'home-pento-make', 'home-pento-blank', 'pento-board', 'pento-grid', 'pento-tray', 'pento-count', 'pento-status', 'pento-placed', 'pento-total', 'pento-pad', 'pento-flip', 'pento-maybe', 'pento-impossible', 'pento-check', 'make-pento']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="pento-title"', '</section>')).includes(T.home.ask.three));
  assert.ok(visibleText(part('id="pento-title"', '</section>')).includes(T.title));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-pento-make" class="menu-item"/);
  assert.match(part('id="pento-check"', 'id="why"'), /id="pento-check" class="btn wide" type="button" hidden>끝까지 될까\?</);
  assert.match(pad, /id="pento-flip" class="btn primary huge"[^>]*>뒤집기</);
  assert.match(pad, /id="pento-impossible"[^>]*>불가능해요</);
  // 카드는 새 모으기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="birds-title"') < html.indexOf('id="pento-title"'));
  assert.ok(html.indexOf('id="pento-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 새 모으기 다음)
  assert.match(read('src/main.js'), /birds: createBirds\(frame\), pento: createPento\(frame\) \};/);
  assert.match(read('src/check-main.js'), /\['pento', '다섯 칸 조각으로 직사각형'\]/);
  assert.match(read('src/core/smaller.js'), /birds: smallerBirds, pento: smallerPento \};/);
  assert.match(code, /smaller: \(round, turn\) => smallerPento\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.match(code, /ruleAside: true,/);
  // 타이머가 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 네 칸 다섯 가지를 한 번씩의 코드와 그림 이름을 건드리지 않는다
  assert.doesNotMatch(code + board, /from '\.\.\/(core|ui|formats)\/tetra|['"`]tt-/);
});

test('화면: 판의 칸(가장 큰 가로 10칸 세로 6칸 판)과 쟁반의 조각, 고르는 단추가 1180×820 화면에서 44픽셀을 넘는다. 끌어도 화면이 굴러가지 않는다. 색만으로 알리지 않는다', () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const grid = plain.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 8 * 2;
  const widest = Math.max(...LADDER.filter((rung) => rung.mode !== 'make').flatMap((rung) => Array.from({ length: 30 }, (_, index) => generateBoard(rung.level, index + 1).board.w)));
  assert.equal(widest, MAX_W);
  // svg는 판 둘레에 6씩 자리를 두고 칸은 100이다
  assert.ok((middle * 100) / (MAX_W * 100 + 12) >= 44, `칸 ${(middle * 100) / (MAX_W * 100 + 12)}px`);
  // 높이: 화면 820px − 위 띠와 선생님 칸(216px) − 바깥 여백 − 가운데 칸의 안쪽 여백 − 판 아래 줄(48px) − 쟁반 두 줄(64px 둘과 사이) − 사이
  const tall = 820 - 216 - 12 - 2 * 14 - 48 - (2 * 64 + 6) - 2 * 8 - 10;
  assert.ok((tall * 100) / (MAX_H * 100 + 12) >= 44, `칸 높이 ${(tall * 100) / (MAX_H * 100 + 12)}px`);
  // 쟁반: 한 줄에 여섯까지 72px, 일곱 개부터 두 줄에 64px
  assert.match(plain, /\.pt-slot \{[^}]*width: 72px;[^}]*height: 72px;/);
  assert.match(plain, /\.pt-tray\.two-rows \.pt-slot \{[^}]*width: 64px;[^}]*height: 64px;/);
  assert.ok(6 * 72 + 5 * 6 <= middle, `쟁반 ${6 * 72 + 5 * 6}px > ${middle}px`);
  assert.match(board, /root\.className = `pt-tray\$\{view\.slots\.length > 6 \? ' two-rows' : ''\}`;/);
  // 직접 만들기의 고르는 단추: 왼쪽 칸(260px − 여백 30px)에 넷씩
  assert.match(plain, /\.btn\.pt-kind-item \{[^}]*min-height: 52px;/);
  assert.ok((Number(left) - 30 - 3 * 6) / 4 >= 44);
  // 끌어도 화면이 굴러가지 않는다
  assert.match(plain, /\.pt-grid\.live \.pt-svg \{[^}]*touch-action: none;/);
  assert.match(plain, /\.pt-slot \{[^}]*touch-action: none;/);
  assert.match(board, /event\.preventDefault\(\);/);
  assert.match(code, /window\.addEventListener\('pointermove', onMove\);/);
  // 손가락으로 끌 때는 조각을 손가락 위로 띄운다
  assert.match(code, /lift: event\.pointerType === 'touch' \? LIFT : 0/);
  // 조각마다 색과 함께 다른 표를 그린다. 미리 놓아 둔 조각은 회색 바탕에 빗금. 놓일 자리는 굵은 테두리(놓을 수 없으면 점선)
  const marks = board.match(/export const MARKS = \{([^}]*)\}/)[1];
  const pairs = [...marks.matchAll(/(\w): '(\w+)'/g)].map((match) => [match[1], match[2]]);
  assert.deepEqual(pairs.map(([kind]) => kind), KINDS);
  assert.equal(new Set(pairs.map(([, mark]) => mark)).size, 12);
  for (const kind of KINDS) assert.match(plain, new RegExp(`\\.pt-kind-${kind} \\{\\s*fill: #[0-9a-f]{6};`));
  const fills = KINDS.map((kind) => plain.match(new RegExp(`\\.pt-kind-${kind} \\{\\s*fill: (#[0-9a-f]{6});`))[1]);
  assert.equal(new Set(fills).size, 12);
  assert.match(plain, /\.pt-stripe \{[^}]*stroke: #868e96;/);
  assert.match(board, /nodes\.push\(make\('path', \{ d \}, 'pt-stripe'\)\);/);
  assert.match(plain, /\.pt-ghost\.bad \{[^}]*stroke-dasharray/);
  assert.match(plain, /\.pt-ring \{[^}]*stroke-dasharray/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'pento', level: 1, seed: 1, custom: false, mode: 'three', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done', correct: true, guess: null }], wrongCount: 0, moveCount: 2, seconds: 40, solution: { possible: true, reason: null, count: 1, complete: true, cover: [] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('pento');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /다섯 칸 조각으로 직사각형\(모두 임시\)/);
  assert.deepEqual(recommend([], 'pento'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'pento'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([], 'pento'), false);
  assert.equal(whyUnlocked([finished()], 'pento'), true);
  assert.match(code, /round\.wrongCount \+= 1;/);
});
