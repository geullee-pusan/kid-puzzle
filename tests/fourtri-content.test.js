// 삼각형 네 개 놓기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(짐작은 맞다 틀리다 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 이름(빗변, 피타고라스)과 더하는 식은 "왜 그럴까?"의 끝 장에서만. 화면 코드와 틀에 이 형식이 이어져 있는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER } from '../src/core/fourtri-ladder.js';
import { arrangementOf, emptyOf, piecesOk, shapeOf } from '../src/core/fourtri.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { allArrangements, areaOf, placed, shapeBySamples } from './helpers/brute-fourtri.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/fourtri.json'));
const html = read('index.html');
const code = read('src/formats/fourtri.js');
const board = read('src/ui/fourtri-board.js');
const css = read('src/app.css');

const VALUES = { k: 3, f: 4, n: 5, no: 2, total: 9, face: '비스듬한 정사각형' };
const MODES = ['tilt', 'two', 'both', 'guess', 'big'];
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'size', 'goal', 'pieces', 'side', 'sizes', 'kind'];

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
const pad = part('id="fourtri-pad"', 'id="riddles-pad"');
const foot = part('id="fourtri-count"', 'id="riddles-count"');
const make = part('id="make-fourtri"', 'id="make-riddles"');
const own = [part('id="fourtri-title"', 'id="riddles-title"'), part('id="fourtri-tool"', 'id="why"'), part('id="fourtri-board"', 'id="riddles-board"'), foot, pad, make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const lastWhy = `why[${T.why.length - 1}]`;
const figureBoard = ([a, b]) => ({ kind: 'made', a, b, goals: ['tilt', 'two'], guess: false });

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '삼각형 네 개 놓기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['비스듬한 정사각형', '정사각형 둘', '두 가지로 놓기', '먼저 짐작하기', '큰 삼각형', '직접 만들기']);
  assert.deepEqual(Object.keys(T.home.ask).sort(), [...MODES].sort());
  assert.deepEqual(Object.keys(T.hints).sort(), [...MODES, 'made'].sort());
  assert.deepEqual(Object.keys(T.rules).sort(), ['both', 'guess', 'tilt', 'two']);
  assert.match(code, /return T\.rules\[round\.mode\] \?\? T\.rules\.both;/);
  assert.equal(T.home.ask.tilt, '삼각형 넷을 놓고 남은 빈 곳은 몇 칸일까요?');
  assert.ok(visibleText(part('id="fourtri-title"', '</section>')).includes(T.home.ask.tilt));
  // 판 속 정사각형 세기와 같은 말(비스듬한)을 쓴다
  assert.match(read('src/content/squares.json'), /비스듬한/);
  assert.doesNotMatch(said + own, /기울어진/);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없고, 짐작은 맞다 틀리다 하지 않는다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔|못 맞|아깝/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 끝나는 곳은 하나뿐이다: 마지막 모양의 칸 수를 맞게 넣었을 때
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 1);
  assert.match(code, /if \(round\.made\.length >= board\.goals\.length\) \{\s*frame\.finish\('solved'\);/);
  // 다르게 넣은 수는 짐작하는 말만 하고 판은 이어진다
  for (const key of ['whole-only', 'touched', 'rects', 'less', 'more']) assert.match(T.play[key], /것 같아요\./, key);
  assert.equal(fill(T.play['over-total'], { n: 9 }), '판은 모두 9칸이에요.');
  // 짐작은 기록에만 남고, 끝난 뒤에 사실로만 말한다
  assert.equal(fill(T.right['guess-was'], { n: 6 }), '처음 짐작은 6칸이었어요.');
  assert.match(pad, /짐작은 적어 두기만 해요\./);
  // 판 아래와 오른쪽 칸에는 할 일이나 사실 한 줄만 적는다. 누른 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|moveCount|turnCount|toolCount|refuseCount/, line.trim());
  // 무르기와 처음으로 뒤에는 앞의 말을 덮는다
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이고, 끌어다 놓기, 돌리기, 겹치지 않기, 만들 모양, 칸 수 세기를 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, rule] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(rule) <= 3, key);
    assert.match(rule, /똑같은 직각삼각형 네 개를 끌어다 판에 놓/, key);
    assert.match(rule, /누르면 돌아가/, key);
    assert.match(rule, /칸 수를 세어요\.$/, key);
  }
  for (const key of ['tilt', 'two', 'both']) assert.match(T.rules[key], /겹치거나 판 밖으로 나가게는 못 놓아요\./);
  assert.match(T.rules.guess, /^먼저 빈 곳이 몇 칸일지 짐작해요\./);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 105);
  const mine = guides[97];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^삼각형의 짧은 두 변을 정하면/);
  assert.match(mine, /빈 곳이 판의 절반보다 넓어지는 삼각형도 있을까요\?$/);
  // 안내 글의 물음: 빈 곳(a × a + b × b)이 판의 절반보다 넓은 것은 두 변이 다를 때이고, 같으면 꼭 절반이다
  for (let a = 1; a <= 5; a++) {
    for (let b = 1; b <= 5; b++) {
      const twice = 2 * (a * a + b * b);
      const all = (a + b) * (a + b);
      assert.equal(twice > all, a !== b);
      if (a === b) assert.equal(twice, all);
    }
  }
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 이름과 수는 힌트에 없다', () => {
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /빗변|피타고라스|넓이|\d/, hint);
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
  for (const [key, text] of Object.entries(T.status)) assert.ok([...fill(text, VALUES)].length <= 20, key);
  assert.equal(fill(T.labels.tray, { no: '첫 ' }), '첫 번째 삼각형, 쟁반에 있어요');
  assert.equal(fill(T.play['counted-two'], { k: 1, f: 4, n: 5 }), '빈 곳은 1칸과 4칸, 모두 5칸이에요.');
  assert.equal(fill(T.right.square, { n: 25, k: 5 }), '25칸은 반듯한 5×5 정사각형과 같은 칸 수예요.');
});

test('화면 글에 영어 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|시간|초 /);
  assert.doesNotMatch(said, /점수|연속|별/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.goals), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.say, T.guess.line, T.guess.unknown, T.count['guess-note'], ...['intro', 'tilt', 'two', 'two-same', 'ways', 'changed'].map((key) => T.make[key]), ...T.why.map((slide) => slide.say), T.side.open];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const rule of Object.values(T.rules)) for (const sentence of sentences(fill(rule, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(빗변, 피타고라스, 정리, 넓이)과 더하는 식은 "왜 그럴까?"의 끝 장에서만 말한다. 판 크기의 이름(3×3 판)은 식이 아니다', () => {
  for (const [path, text] of strings) {
    if (path.startsWith(lastWhy)) continue;
    assert.doesNotMatch(text, /빗변|피타고라스|정리|넓이|공식|제곱|[+=÷−]| × /, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /빗변|피타고라스|정리|넓이|공식|제곱|[+=÷]| × /);
  assert.doesNotMatch(code + board, /빗변|피타고라스/);
  const last = T.why.at(-1);
  assert.match(last.say, /빗변이라고 해요\./);
  assert.match(last.say, /피타고라스의 정리라고 하고, 1 × 1 \+ 2 × 2 = 5처럼 써요\.$/);
  assert.equal(1 * 1 + 2 * 2, 5);
  assert.deepEqual(last.heads, ['짧은 두 변', '정사각형 둘', '빗변 위의 정사각형']);
  assert.equal(fill(last.cells.two, { k: 9, f: 16, n: 25 }), '9 + 16 = 25');
  assert.match(code, /fill\(slide\.cells\.two, \{ k: a \* a, f: b \* b, n: a \* a \+ b \* b \}\)/);
});

test('"왜 그럴까?": 그림의 놓기와 수가 말과 맞고, 다른 방법으로 따져도 같다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) {
    assert.ok(sentenceCount(slide.say) <= 3, slide.say);
    for (const item of slide.figures) {
      if (item.kind !== 'arrange') continue;
      const figure = figureBoard(item.size);
      const pieces = item.goal ? arrangementOf(figure, item.goal) : item.pieces.map(([turn, x, y]) => ({ turn, at: [x, y] }));
      assert.ok(piecesOk(figure, pieces), JSON.stringify(item));
      const triangles = pieces.map((piece) => placed(item.size[0], item.size[1], piece.turn, piece.at));
      // 빈 곳의 칸 수: 판에서 삼각형 넷의 넓이를 뺀 것(신발끈 공식)
      const empty = (item.size[0] + item.size[1]) ** 2 - triangles.reduce((sum, triangle) => sum + areaOf(triangle), 0);
      assert.equal(empty, emptyOf(figure));
      assert.ok(item.note.includes(`${empty}칸`) || item.goal === 'two', item.note);
      // 모양: 정한 모양이 있으면 그 모양, 없으면 정사각형이 아닌 빈 곳(점으로 찍어 본다)
      const sampled = shapeBySamples(item.size[0], item.size[1], triangles).shape;
      assert.equal(sampled, item.goal ?? 'other', JSON.stringify(item));
      assert.equal(shapeOf(figure, pieces).shape, sampled);
    }
  }
  // 첫 장: 3×3 판, 둘 다 5칸
  assert.deepEqual(T.why[0].figures.map((item) => item.goal), ['tilt', 'two']);
  assert.match(T.why[0].say, /둘 다 5칸이었어요\./);
  assert.match(T.why[0].figures[1].note, /1칸과 4칸이에요$/);
  // 둘째 장: 삼각형 둘이 1칸과 2칸인 직사각형(2칸), 넷이면 4칸, 판 9칸에서 5칸
  assert.equal(T.why[1].figures[0].kind, 'pairs');
  assert.deepEqual(T.why[1].figures[0].size, [1, 2]);
  assert.match(T.why[1].say, /4칸만큼을 덮어요\. 판은 9칸이니 늘 5칸이 남아요\.$/);
  assert.equal(9 - 2 * 1 * 2, 5);
  // 셋째 장: 3×3 판에 놓는 방법 1,254가지(겹친 넓이로 따져 센다), 그림 셋은 서로 다른 모양
  const ways = allArrangements(1, 2);
  assert.equal(ways.length, 1254);
  assert.match(T.why[2].say, /1,254가지였어요\./);
  const odd = T.why[2].figures.map((item) => JSON.stringify(item.pieces));
  assert.equal(new Set(odd).size, 3);
  // 넷째 장: 판 속 정사각형 세기와 이어지고, 3칸과 4칸이면 25칸 = 반듯한 5×5
  assert.match(T.why[3].say, /^판 속 정사각형 세기에서 본 비스듬한 정사각형/);
  assert.deepEqual(T.why[3].figures[0].size, [3, 4]);
  assert.equal(emptyOf({ a: 3, b: 4 }), 5 * 5);
  assert.equal(T.why[3].figures[1].side, 5);
  assert.match(read('src/content/squares.json'), /"title": "판 속 정사각형 세기"/);
  // 끝 장의 표: 짧은 두 변마다 두 정사각형과 빗변 위의 정사각형(네 귀퉁이에 놓았을 때의 빈 곳)
  for (const [a, b] of T.why[4].figures[0].sizes) {
    const figure = figureBoard([a, b]);
    assert.equal(shapeOf(figure, arrangementOf(figure, 'tilt')).squares[0].area, a * a + b * b);
  }
  assert.equal(tuningFor('fourtri').whyAfter, 'finished');
});

test('직접 만들기: 선생님의 말은 src/core/fourtri-ladder.js의 madeAnswer가 정하고, 화면은 그 말을 대본에서 채운다', () => {
  assert.match(code, /return madeAnswer\(board\)\s*\.parts\.map\(\(part\) => fill\(T\.make\[part\.key\], shown\(part\.values\)\)\)\s*\.join\(' '\);/);
  for (const id of ['fourtri-make-a-less', 'fourtri-make-a', 'fourtri-make-a-more', 'fourtri-make-b-less', 'fourtri-make-b', 'fourtri-make-b-more', 'fourtri-make-board', 'fourtri-make-solve', 'fourtri-make-result', 'fourtri-make-play']) {
    assert.ok(make.includes(`id="${id}"`), id);
    assert.match(code, new RegExp(`\\$\\('${id}'\\)`), id);
  }
  assert.match(make, /id="fourtri-make-solve"[^>]*>선생님, 놓아 보세요</);
  assert.match(make, /id="fourtri-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /\n {4}madeBoard: madeNow,\n/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['fourtri-title', 'home-fourtri-sample', 'home-fourtri-ask', 'home-fourtri-play', 'home-fourtri-pick', 'home-fourtri-make', 'home-fourtri-blank', 'fourtri-board', 'fourtri-count', 'fourtri-status', 'fourtri-cells-line', 'fourtri-pad', 'fourtri-goal-box', 'fourtri-goal', 'fourtri-ask-box', 'fourtri-ask', 'fourtri-guess-note', 'fourtri-typed', 'fourtri-keys', 'fourtri-answer', 'fourtri-guess-go', 'fourtri-guess-skip', 'fourtri-guess-line', 'fourtri-done', 'fourtri-tool', 'make-fourtri']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="fourtri-title"', '</section>'), /<h2 id="fourtri-title">삼각형 네 개 놓기<\/h2>/);
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-fourtri-make" class="menu-item"/);
  assert.match(pad, /id="fourtri-answer" class="btn good huge" type="button" disabled>답하기</);
  assert.match(pad, /삼각형을 끌어서 판에 놓아요\. 누르면 돌아가요\. 판 밖으로 끌어내면 쟁반으로 돌아가요\./);
  assert.equal(visibleText(part('id="fourtri-goal"', '</h2>')).trim(), T.goals.tilt);
  assert.equal(visibleText(part('id="fourtri-ask"', '</h2>')).trim(), T.count.ask);
  // 도구는 왼쪽 칸의 "왜 그럴까?" 바로 위에 있고, 단추 글은 대본에서 받는다
  const side = part('<section class="side" aria-label="힌트">', '</section>');
  assert.ok(side.indexOf('id="stake-tool"') < side.indexOf('id="fourtri-tool"'));
  assert.ok(side.indexOf('id="fourtri-tool"') < side.indexOf('id="why"'));
  assert.match(side, /id="fourtri-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 끊긴 내기 나누기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="stake-title"') < html.indexOf('id="fourtri-title"'));
  assert.ok(html.indexOf('id="fourtri-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(끊긴 내기 나누기 다음)
  assert.match(read('src/main.js'), /stake: createStake\(frame\), fourtri: createFourtri\(frame\), /);
  assert.match(read('src/check-main.js'), /\['fourtri', '삼각형 네 개 놓기'\]/);
  assert.match(read('src/core/smaller.js'), /stake: smallerStake, fourtri: smallerFourtri, /);
  assert.match(code, /smaller: \(round, turn\) => smallerFourtri\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  // 시계와 스스로 넘어가는 것이 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 도구는 처음 켤 때 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /ruleAside: true,/);
  // 도구의 이름은 다른 형식의 도구나 단계 이름과 겹치지 않는다
  assert.equal(T.tool.off, '빈 칸 세어 주기');
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'fourtri.json')) {
    const other = read(`src/content/${name}`);
    assert.ok(!other.includes(T.tool.off), name);
  }
});

test('화면: 끌 수 있는 삼각형은 손가락보다 크다. 표시는 색만이 아니라 모양으로도 다르다. 이름은 ft-로 시작한다', () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const block = (selector) => plain.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))[1];
  // 칸 표시: 다 빈 칸은 채운 동그라미, 반만 빈 칸은 반쪽, 조금 빈 칸은 빈 동그라미
  assert.match(board, /if \(cell\.kind === 'whole'\) return svgOf\('circle', \{ cx, cy, r \}, 'ft-mark whole'\);/);
  assert.match(board, /'ft-mark half'/);
  assert.match(plain, /\.ft-mark\.part,\n\.ft-mark\.ring \{[^}]*fill: #ffffff;/);
  // 놓일 자리는 점선이고, 겹치는 자리는 다른 점선이다
  assert.match(block('.ft-ghost'), /stroke-dasharray: 12 8;/);
  assert.match(block('.ft-ghost.bad'), /stroke-dasharray: 3 6;/);
  // 판의 삼각형은 끌 때 페이지가 굴러가지 않는다
  assert.match(block('.ft-board.live .ft-svg'), /touch-action: none;/);
  // 이름은 ft-로 시작하고, 앞의 형식들의 칸에는 ft- 이름이 없다
  for (const name of new Set([...board.matchAll(/'(ft-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('ft-'));
  const before = css.replace(/\/\* ---- 삼각형 네 개 놓기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.ft-|#fourtri-|#make-fourtri/);
  assert.doesNotMatch(css.match(/\/\* ---- 삼각형 네 개 놓기[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

test('터치 크기: 1180×820 화면의 판 칸(재 보니 가로 약 490px, 세로 약 470px)에서 사다리의 가장 큰 판도 칸 사이가 30px 넘고, 삼각형을 잡는 자리의 짧은 쪽이 44px 넘는다', () => {
  const ladder = read('src/core/fourtri-ladder.js');
  const sizes = [...ladder.matchAll(/\[(\d), (\d)\],/g)].map((match) => [Number(match[1]), Number(match[2])]);
  assert.ok(sizes.length >= 20);
  const hit = Number(board.match(/export const HIT = (\d+);/)[1]);
  const unitPx = Number(board.match(/export const UNIT = (\d+);/)[1]);
  const scale = Number(board.match(/export const TRAY_SCALE = ([\d.]+);/)[1]);
  assert.match(board, /'stroke-width': HIT \}, 'ft-hit'\)/);
  for (const [a, b] of sizes) {
    const n = a + b;
    const m = Math.max(a, b);
    // 판(왼쪽) + 0.6칸 + 작게 그린 쟁반 두 칸(오른쪽), 둘레에 0.3칸씩
    const tray = scale * (2 * m + 0.25);
    const width = n + 0.6 + tray + 0.6;
    const height = Math.max(n, tray) + 0.6;
    const unit = Math.min(480 / width, 460 / height);
    assert.ok(unit > 30, `${a},${b}: ${unit}`);
    // 짧은 변 쪽의 잡는 폭: 짧은 변(쟁반에서는 작게 그린 것)과 양쪽으로 더 잡히는 테두리의 반
    assert.ok(unit * scale * Math.min(a, b) + (hit / unitPx) * unit >= 44, `${a},${b}: ${unit}`);
  }
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'fourtri', level: 1, seed: 1, custom: false, mode: 'tilt', outcome: 'solved', hintsOpened: 0, answers: [], wrongCount: 0, moveCount: 6, seconds: 60, solution: { possible: true }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다', () => {
  const tuning = tuningFor('fourtri');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.fastWin, undefined);
  assert.match(read('src/core/level.js'), /삼각형 네 개 놓기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'fourtri'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.equal(whyUnlocked([], 'fourtri'), false);
  assert.equal(whyUnlocked([finished()], 'fourtri'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'fourtri'), false);
});
