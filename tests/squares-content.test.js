// 판 속 정사각형 세기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 풀이 프로그램(과 다른 셈)과 맞는지 본다.
// 사실만 말한다(찾은 것, 받지 않은 까닭, 아직 남은 수), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 도구의 이름과 까닭, 수학의 이름(제곱수)과 식(+, =)은 "왜 그럴까?"에서만(이름과 식은 끝 장에만). 화면 코드와 틀에 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/squares-ladder.js';
import { TILTS, checkBoard, countByShape, cornersOf, makeBoard, parseKey, slideOf, solve, squaresOf } from '../src/core/squares.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { SHAPE } from '../src/ui/squares-board.js';
import { bruteSquares, slideCount } from './helpers/brute-squares.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/squares.json'));
const html = read('index.html');
const code = read('src/formats/squares.js');
const board = read('src/ui/squares-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 7, f: 3, n: 5, no: '가', total: 3, face: '2칸짜리' };
/** 그림과 판의 값은 문장이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'board', 'slide', 'squares', 'frame', 'numbers', 'sizes', 'rect', 'tilt', 'level'];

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
const strings = allStrings(T).filter(([path]) => !path.startsWith('names.marks'));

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
const pad = part('id="squares-pad"', 'id="random-pad"');
const count = part('id="squares-count"', 'id="random-count"');
const own = [part('id="squares-title"', 'id="random-title"'), part('id="squares-slide"', 'id="random-book"'), part('id="squares-board"', 'id="random-board"'), count, pad, part('id="make-squares"', 'id="make-random"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const naming = (path) => path.startsWith(`why[${T.why.length - 1}]`);

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '판 속 정사각형 세기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['모두 찾기', '짐작하고 찾기', '큰 판 맞히기', '직사각형 판', '비스듬한 정사각형', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['find', 'guess', 'lock', 'rect', 'tilt']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['find', 'guess', 'lock', 'made', 'rect', 'tilt']);
  assert.deepEqual(Object.keys(T.rules).sort(), ['find', 'lock', 'made-dots', 'made-grid', 'tilt']);
  // 비스듬한 모양의 이름표는 모양마다 하나
  assert.equal(T.names.marks.length, TILTS.length);
  assert.equal(new Set(T.names.marks).size, TILTS.length);
});

test('사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 받지 않은 것에는 까닭 하나, 다 찾기 전의 "다 찾은 것 같아요"에는 남은 수를 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.equal(fill(T.play.more, { k: 6 }), '아직 찾지 않은 정사각형이 6개 있어요.');
  assert.equal(T.play.missed, '빠뜨린 것이 있는 것 같아요.');
  assert.equal(T.play.double, '두 번 센 것이 있는 것 같아요.');
  assert.match(code, /const why = correct \? null : value < solution\.total \? 'missed' : 'double';/);
  // 받지 않는 까닭은 core가 가린 것 하나하나에 글이 있다
  for (const problem of ['same', 'line', 'oblong', 'between', 'off', 'hole-grid', 'hole-dots']) assert.ok(T.status[problem] || problem === 'same', problem);
  assert.equal(T.status.oblong, '가로와 세로가 달라요');
  assert.equal(T.status.same, '이미 찾은 정사각형이에요');
  // 찾기 판은 다 찾으면 끝나고(선생님이 다 찾았다고 말한다), 큰 판 맞히기는 맞는 수를 넣어야만 끝난다
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.match(code, /if \(!board\.lock && round\.found\.length === solution\.total\) \{\s*frame\.finish\('solved'\);/);
  assert.match(code, /if \(correct\) \{\s*frame\.finish\('solved'\);/);
  assert.match(T.right.found, /^다 찾았어요\. /);
  // 짐작은 기록에만 남긴다(맞았는지 말하지 않는다)
  assert.equal(T.right['guess-was'], '처음 짐작은 {n}개였어요.');
  assert.doesNotMatch(code, /guessMatched[^\n]*textContent/);
  // 판 아래와 오른쪽 칸에는 찾은 수만 적는다. 다시 해 본 수, 넣어 본 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|tryCount|sameCount|refuseCount|claimCount/, line.trim());
  assert.doesNotMatch(board + code, /setInterval|requestAnimationFrame|Math\.random/);
});

test('무르기와 처음으로 뒤, 그리고 "아직 몇 개 있어요" 뒤에 더 찾으면 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /if \(recount\) frame\.say\(fill\(T\.play\.found,/);
  assert.equal(fill(T.play.found, { face: '비스듬한 가' }), '비스듬한 가를 찾았어요.');
});

test('규칙 설명은 세 문장 안이다. 마주 보는 두 꼭짓점으로 찾는다고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, rule] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(rule) <= 3, key);
    assert.match(rule, /마주 보는 두 꼭짓점을/, key);
  }
  assert.match(T.rules.tilt, /비스듬히 놓인 것도 정사각형이에요\./);
  assert.match(T.rules['made-grid'], /빠진 칸이 들어 있는 정사각형은 세지 않아요\./);
  assert.match(T.rules['made-dots'], /빠진 점은 꼭짓점이 될 수 없어요\./);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 105);
  const mine = guides[66];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /정사각형이 꼭 10개인 판도 만들 수 있을까요\?$/);
  // 그런 판이 있다: 맨 윗줄 가운데 칸이 빠진 3×3 판(네 점의 모든 묶음으로도 10개)
  assert.equal(bruteSquares(makeBoard('grid', 3, 3, { holes: [1] })).total, 10);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 도구의 까닭과 이름은 힌트에 없다', () => {
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|제곱|곱하|더하|틀|[+=×]/, hint);
    }
  }
  // "더 작은 판"을 묻는 힌트는 더 작은 판이 늘 있는 단계(1, 2단계)에만
  for (const [key, list] of Object.entries(T.hints)) if (list[0].includes('더 작은 판')) assert.ok(['find', 'guess'].includes(key), key);
  assert.match(code, /hints: \(round\) => T\.hints\[kindOf\(round\)\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.names.grid, { f: 3, n: 4 }), '3×4 판');
  assert.equal(fill(T.names.dots, { f: 4, n: 4 }), '점 4×4 판');
  assert.equal(fill(T.slide.plain, { face: '2칸짜리', k: 3, n: 3 }), '2칸짜리는 가로로 3자리, 세로로 3자리에 놓여요');
  assert.equal(fill(T.right.sizes, { face: ['1칸짜리 9개', '2칸짜리 4개'].join(', ') }), '1칸짜리 9개, 2칸짜리 4개예요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own + said, /별|점수|순위|레벨|연속|짝수|홀수/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right).filter((text) => text.endsWith('.')), T.solution.shape, T.solution.marks, T.lock.opened, T.guess.line, T.guess.unknown, T.shelf.empty, T.make.intro, T.make.count, T.make.none, T.make.changed, T.make['keep-not-yet'], ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of [...Object.values(T.status), T.slide.plain, T.slide.holes, T.slide.none, T.slide.pick, T.solution.note, ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) assert.match(fill(text, VALUES), /요$/, text);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('도구의 까닭(밀기, 틀), 이름(제곱수)과 식(+, =)은 판과 규칙 글과 힌트에 없다. 이름과 식은 "왜 그럴까?"의 끝 장에만 있다', () => {
  for (const [path, text] of strings) {
    if (naming(path)) continue;
    assert.doesNotMatch(text, /제곱|=|\+/, `${path}: ${text}`);
    if (!path.startsWith('why')) assert.doesNotMatch(text, /틀 /, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /제곱|=|\+ /);
  for (const rule of Object.values(T.rules)) assert.doesNotMatch(rule, /밀어|밀면/);
  const last = T.why.at(-1);
  assert.match(last.say, /같은 수를 두 번 곱한 수를 제곱수라고 해요\./);
  assert.match(last.say, /5×5 판은 1×1 \+ 2×2 \+ 3×3 \+ 4×4 \+ 5×5 = 55예요\.$/);
  // 식은 풀이 프로그램과 같다
  assert.equal([1, 2, 3, 4, 5].reduce((sum, k) => sum + k * k, 0), solve(makeBoard('grid', 5, 5)).total);
  assert.equal(last.figures[0].numbers, 5);
});

test('"왜 그럴까?": 밀어 보기 → 크기마다 모으기 → 한 칸 커지면 → (직사각형) → 빠진 칸이 있으면 그대로 통하지 않는다 → (점 판) 반듯한 틀 → 이름. 말한 수는 풀이 프로그램과 다른 셈이 같다', () => {
  assert.equal(T.why.length, 8);
  const [one, two, three, rect, holes, tiltA, tiltB] = T.why;
  const boardOf = (item) => makeBoard(item.board.kind, item.board.w, item.board.h, { holes: item.board.holes });
  // 그림의 밀어 보는 자리 수는 그림 아래 글의 수와 같다
  for (const slide of T.why) {
    for (const item of slide.figures.filter((figure) => figure.slide)) {
      const places = slideOf(boardOf(item), item.slide).positions.length;
      assert.match(item.note, new RegExp(`^${item.slide}칸짜리가 놓이는 자리 ${places}곳이에요$`), item.note);
    }
  }
  // 첫 장, 둘째 장: 3×3 판은 9, 4, 1로 14개
  assert.match(one.say, /가로로 3자리, 세로로 3자리에 놓여요\. 그래서 1칸짜리는 9개예요\./);
  assert.deepEqual(countByShape(makeBoard('grid', 3, 3)).map((item) => item.count), [9, 4, 1]);
  assert.match(two.say, /9개, 4개, 1개로 14개예요\./);
  assert.equal(bruteSquares(makeBoard('grid', 3, 3)).total, 14);
  // 셋째 장: 4×4 판은 16, 9, 4, 1. 판이 한 칸 커지면 새 판의 1칸짜리 수만큼 는다(1, 5, 14, 30, 55)
  assert.deepEqual(countByShape(makeBoard('grid', 4, 4)).map((item) => item.count), [16, 9, 4, 1]);
  assert.deepEqual(three.figures.map((item) => item.sizes ?? item.numbers), [3, 4, 5]);
  for (let n = 2; n <= 6; n++) assert.equal(slideCount(n, n) - slideCount(n - 1, n - 1), n * n);
  // 직사각형(직사각형 판을 끝까지 한 뒤에만): 3×4 판은 12, 6, 2로 20개
  assert.equal(rect.rect, true);
  assert.deepEqual(countByShape(makeBoard('grid', 4, 3)).map((item) => item.count), [12, 6, 2]);
  assert.equal(bruteSquares(makeBoard('grid', 4, 3)).total, 20);
  assert.match(rect.say, /가로로 4자리, 세로로 3자리라서 12개예요\..*모두 20개예요\./);
  // 빠진 칸: 가운데가 빠진 5×5 판에서 2칸짜리는 16자리가 아니라 12자리, 3칸짜리는 0자리
  const middle = boardOf(holes.figures[0]);
  assert.deepEqual(middle.holes, [12]);
  assert.equal(slideOf(makeBoard('grid', 5, 5), 2).positions.length, 16);
  assert.equal(slideOf(middle, 2).positions.length, 12);
  assert.equal(slideOf(middle, 3).positions.length, 0);
  assert.match(holes.say, /16자리가 아니라 12자리에만 놓여요\./);
  // 점 판(점 판을 끝까지 한 뒤에만): 3칸 틀에 셋, 2칸 틀에 둘. 점 4×4 판은 9, 8, 3으로 20개
  for (const slide of [tiltA, tiltB]) {
    assert.equal(slide.tilt, true);
    for (const item of slide.figures) {
      const [fx, fy, side] = item.frame;
      for (const key of item.squares) {
        const square = parseKey(key);
        assert.ok(squaresOf(boardOf(item)).some((mine) => mine.x === square.x && mine.y === square.y && mine.a === square.a && mine.b === square.b), key);
        const xs = cornersOf(square).map(([x]) => x);
        const ys = cornersOf(square).map(([, y]) => y);
        assert.deepEqual([Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs)], [fx, fy, side], key);
      }
    }
  }
  assert.equal(tiltA.figures.length, 3);
  assert.deepEqual(tiltA.figures.map((item) => item.frame[2]), [3, 3, 3]);
  assert.deepEqual(tiltB.figures.map((item) => item.frame[2]), [2, 2]);
  assert.match(tiltB.say, /1칸 틀이 9곳, 2칸 틀이 4곳, 3칸 틀이 1곳이에요\. 그래서 9개, 8개, 3개로 모두 20개예요\./);
  const dots = bruteSquares(makeBoard('dots', 3, 3));
  assert.equal(dots.total, 9 * 1 + 4 * 2 + 1 * 3);
  // 열리는 때: 크기가 다른 정사각형 금 판 셋, 직사각형과 점 판의 장은 그 판을 끝까지 한 뒤에만
  assert.match(code, /\.filter\(\(slide\) => \(!slide\.rect \|\| rect\) && \(!slide\.tilt \|\| tilt\)\)/);
  assert.match(code, /const WHY_SIZES = 3;/);
  assert.match(code, /get nodes\(\) \{/);
});

test('한 크기씩 밀어 보기: 모두 몇 개인지 말하지 않는다. 처음 켜면 힌트 하나로 센다. 짐작하는 동안과 끝난 판에서는 누를 수 없다', () => {
  assert.equal(T.slide.off, '한 크기씩 밀어 보기');
  for (const key of ['plain', 'holes', 'none', 'pick']) assert.doesNotMatch(T.slide[key], /모두|개예요|더하/, key);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.slideShown \? 1 : 0\),/);
  assert.match(code, /if \(round\.slideOn\) \{\s*round\.slideShown = true;/);
  assert.match(code, /\$\('squares-slide'\)\.disabled = !live;/);
  assert.match(part('id="squares-slide"', 'id="random-book"'), /id="squares-slide" class="btn wide" type="button" aria-pressed="false" hidden>한 크기씩 밀어 보기</);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['squares-title', 'home-squares-sample', 'home-squares-ask', 'home-squares-play', 'home-squares-pick', 'home-squares-make', 'home-squares-blank', 'squares-board', 'squares-count', 'squares-status', 'squares-found', 'squares-slide-line', 'squares-pad', 'squares-lock-box', 'squares-lock', 'squares-ask', 'squares-typed', 'squares-keys', 'squares-open', 'squares-guess-go', 'squares-guess-skip', 'squares-guess-line', 'squares-shelf', 'squares-shelf-empty', 'squares-claim', 'squares-slide', 'squares-sizes', 'make-squares', 'squares-make-grid', 'squares-make-dots', 'squares-make-w', 'squares-make-h', 'squares-make-w-fewer', 'squares-make-w-more', 'squares-make-h-fewer', 'squares-make-h-more', 'squares-make-clear', 'squares-make-board', 'squares-make-solve', 'squares-make-result', 'squares-make-play']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="squares-title"', '</section>')).includes(T.home.ask.find));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-squares-make" class="menu-item"/);
  assert.doesNotMatch(pad, /불가능해요/);
  assert.match(pad, /id="squares-claim"[^>]*>다 찾은 것 같아요</);
  assert.match(pad, /id="squares-open"[^>]*>열어 보기</);
  // 카드는 거스름돈 다음이다
  assert.ok(html.indexOf('id="change-title"') < html.indexOf('id="squares-title"'));
  assert.ok(html.indexOf('id="squares-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(거스름돈 다음)
  assert.match(read('src/main.js'), /change: createChange\(frame\), squares: createSquares\(frame\), /);
  assert.match(read('src/check-main.js'), /\['squares', '판 속 정사각형 세기'\]/);
  assert.match(read('src/core/smaller.js'), /change: smallerChange, squares: smallerSquares, /);
  assert.match(code, /smaller: \(round, turn\) => smallerSquares\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.match(code, /ruleAside: true,/);
});

test('화면: 가장 큰 판(점 49개)에서도 점을 누르는 자리가 1180×820 화면에서 44픽셀을 넘는다. 색만으로 알리지 않는다', () => {
  const rule = (selector) => css.match(new RegExp(`\\n${selector.replace(/[.()[\]'=]/g, '\\$&')} \\{([^}]*)\\}`))[1];
  // 가운데 칸의 가로(1180 − 여백 − 왼쪽 칸 − 오른쪽 칸 − 칸의 안쪽 여백과 테두리 − 판 둘레)
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const width = 1180 - 2 * 12 - Number(left) - Number(right) - 2 * 12 - 2 * 14 - 2 - 2 * 8;
  // 판의 높이는 화면에서 재 보니 432픽셀이었다(밀어 보기를 켜면 판 아래가 한 줄 늘어 400픽셀쯤). 넉넉하게 380픽셀로 본다
  const height = 380;
  const { UNIT, EDGE, REACH } = SHAPE;
  const span = 6 * UNIT + 2 * EDGE;
  const scale = Math.min(width, height) / span;
  assert.ok(2 * REACH * scale >= 44, `누르는 자리 ${2 * REACH * scale}px`);
  assert.ok(UNIT * scale >= 44, `점 사이 ${UNIT * scale}px`);
  // 누르는 자리끼리 겹치지 않는다
  assert.ok(2 * REACH < UNIT);
  // 점 판은 점 6×6까지
  assert.equal(makeBoard('dots', 5, 5).w + 1, 6);
  // 도구의 크기 단추, 숫자판, 찾은 것의 줄
  assert.ok(Number(rule('.btn.sq-size').match(/min-height:\s*(\d+)px/)[1]) >= 48);
  // 모양마다 색과 선의 무늬가 다르고, 이름표를 적는다
  const dashes = [];
  for (let index = 0; index < 6; index++) {
    const body = css.match(new RegExp(`\\.sq-c${index} \\.sq-poly,\\n\\.sq-c${index + 6} \\.sq-poly \\{([^}]*)\\}`))[1];
    dashes.push(body.match(/stroke-dasharray:\s*([^;]+);/)[1]);
  }
  assert.equal(new Set(dashes).size, 6);
  const colors = Array.from({ length: 12 }, (_, index) => css.match(new RegExp(`\\.sq-c${index} \\{ color: (#[0-9a-f]{6}); \\}`))[1]);
  assert.equal(new Set(colors).size, 12);
  assert.match(board, /text\.textContent = mark;/);
  assert.match(code, /mark: markOf\(shapeOf\(parseKey\(mark\.key\)\)\)/);
  // 빠진 칸은 회색에 X, 받지 않은 시도는 점선, 이미 찾은 것은 금빛 띠
  assert.match(css, /\.sq-refused \{[^}]*stroke-dasharray/);
  assert.match(board, /'sq-hole-x'/);
  assert.match(css, /\.sq-halo \{[^}]*stroke: var\(--gold\)/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'squares', level: 1, seed: 1, custom: false, mode: 'find', outcome: 'solved', hintsOpened: 0, answers: [], wrongCount: 0, seconds: 60, board: makeBoard('grid', 2, 2), ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 크기가 다른 정사각형 금 판 셋을 끝까지 한 뒤에 열린다', async () => {
  const tuning = tuningFor('squares');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.match(read('src/core/level.js'), /판 속 정사각형 세기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'squares'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2 })], 'squares').offerHarder, true);
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'squares').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'squares'), true);
  // 이 형식이 따로 여는 때(src/formats/squares.js의 whyOpen). 화면 코드를 불러오지 않고 같은 규칙을 글로 확인한다
  assert.match(code, /item\.board\?\.kind === 'grid' && item\.board\.w === item\.board\.h && Array\.isArray\(item\.board\.holes\) && item\.board\.holes\.length === 0/);
  assert.match(code, /return sizes\.size >= WHY_SIZES;/);
  assert.match(code, /const finished = \(item\) => item\.kind === 'round' && item\.format === FORMAT && item\.outcome === 'solved' && item\.side !== true;/);
});
