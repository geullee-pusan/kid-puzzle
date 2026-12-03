// 격자 따라 똑같이 자르기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(같은 모양이면 칸 수가 같다, 같은 모양 조각들의 돌을 더하면 짝수다)은 "왜 그럴까?"에서만, 이름(합동, 체스판 색칠)과 나눗셈 식은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 칸이 넉넉한지, 직접 만들기에서 선생님이 하는 말이 모두 대본에 있는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard, madeAnswer } from '../src/core/samecut-ladder.js';
import { MAX_SIDE } from '../src/core/samecut.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteCuts, bruteStones, congruent, joined, rowsBoard } from './helpers/brute-samecut.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/samecut.json'));
const html = read('index.html');
const code = read('src/formats/samecut.js');
const board = read('src/ui/samecut-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 3, f: 3, n: 5, no: 3, total: 10, face: '첫째 조각', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'rows', 'cut', 'stones', 'k'];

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
const pad = part('id="samecut-pad"', 'id="stake-pad"');
const foot = part('id="samecut-count"', 'id="stake-count"');
const make = part('id="make-samecut"', 'id="make-stake"');
const own = [part('id="samecut-title"', 'id="stake-title"'), part('id="samecut-tool"', 'id="stake-tool"'), part('id="samecut-board"', 'id="stake-board"'), foot, pad, make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');

/** 그림의 판과 조각(줄마다의 조각 번호) */
function figureOf(item) {
  const figure = rowsBoard(item.rows, item.k);
  const owner = item.cut ? item.cut.flatMap((row) => [...row].map((ch) => '0123'.indexOf(ch))) : null;
  const pieces = owner ? Array.from({ length: item.k }, (_, piece) => owner.flatMap((value, cell) => (value === piece ? [cell] : []))) : [];
  return { figure, owner, pieces };
}
/** 칸들 가운데 돌이 놓인 칸(왼쪽 위 칸과 같은 쪽)의 수 */
const stonesIn = (w, list) => list.filter((cell) => ((cell % w) + Math.floor(cell / w)) % 2 === 0).length;

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '격자 따라 똑같이 자르기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['둘로 똑같이', '셋, 넷으로', '그림 한 벌씩', '될까요 안 될까요?', '빠듯한 판', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['marks', 'maybe', 'more', 'tight', 'two']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['made', 'marks', 'maybe', 'more', 'tight', 'two']);
  assert.deepEqual(T.pieces, ['첫째 조각', '둘째 조각', '셋째 조각', '넷째 조각']);
  assert.deepEqual(T.kinds, ['꽃', '하트', '물방울']);
  // 두 조각의 이름: 네 조각까지 모든 짝
  for (let one = 0; one < 4; one++) for (let two = one + 1; two < 4; two++) assert.equal(T.pairs[`${one}-${two}`], `${T.pieces[one]}과 ${T.pieces[two]}`);
  assert.equal(T.play.double.length, T.kinds.length);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"에는 되는 판이라는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  // 모든 칸을 넣고 맞게 잘랐으면 끝나고, "불가능해요"는 안 되는 판에서만 끝낸다
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.match(code, /if \(verdict\.kind === 'ok'\) \{\s*round\.answers\.push\(\{ t: frame\.stamp\(\), answer: `cut:\$\{key\}`, correct: true, guess: null \}\);/);
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.equal(T.play['possible-press'], '이 판은 똑같이 자를 수 있어요. 다른 칸을 바꿔 볼 수 있어요.');
  // 모든 칸을 넣었는데 맞지 않으면 걸린 사실 하나만 말한다
  assert.equal(fill(T.play.size, { face: T.pairs['0-1'], n: 5, k: 7 }), '첫째 조각과 둘째 조각은 칸이 5개와 7개예요.');
  assert.equal(fill(T.play.shape, { face: T.pairs['1-2'] }), '둘째 조각과 셋째 조각은 칸 수는 같은데 모양이 달라요.');
  assert.equal(fill(T.play.double[2], { face: T.pieces[3] }), '넷째 조각에 물방울 그림이 둘 있어요.');
  assert.equal(fill(T.play.apart, { face: T.pieces[0] }), '첫째 조각이 한 덩이가 아니라 떨어져 있어요.');
  // 판 아래와 표에는 조각마다의 칸과 그림의 수, 넣지 않은 칸의 수만 적는다. 자르는 방법의 수는 판이 끝나기 전에 말하지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|strokeCount|solution\.count/, line.trim());
  for (const text of [...Object.values(T.play).flat(), ...Object.values(T.status)]) assert.doesNotMatch(text, /가지예요|하나뿐/);
  assert.doesNotMatch(code + board, /Math\.random/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 조각마다 한 덩이, 돌리거나 뒤집어서 꼭 겹치는 같은 모양이라고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${T.rules.cut} ${ask}`) <= 3);
  assert.equal(
    `${fill(T.rules.cut, { n: 3 })} ${T.asks['maybe-marks']}`,
    '조각을 고르고 칸을 누르거나 문질러 넣어서, 모든 칸을 3조각에 나눠 넣어요. 조각은 저마다 한 덩이이고, 돌리거나 뒤집어서 꼭 겹치는 같은 모양이어야 해요. 조각마다 그림이 종류마다 하나씩 들게 자를 수 있을까요?',
  );
  assert.match(code, /ruleLine: \(round\) => `\$\{fill\(T\.rules\.cut, \{ n: round\.board\.k \}\)\} \$\{T\.asks\[askKey\(round\)\]\}`,/);
  // 1~3단계(모두 되는 판)에는 "불가능해요" 단추와 도구가 없다
  assert.match(code, /const hasImpossible = \(round\) => \['maybe', 'tight', 'made'\]\.includes\(round\.mode\);/);
  assert.match(visibleText(pad), /조각을 고르고 칸을 누르거나 문지르면 그 조각에 들어가요\. 고른 조각의 칸을 다시 누르면 빠져요\./);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 101);
  const mine = guides[95];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^칸을 눌러 도형을 그리면/);
  assert.match(mine, /칸 수는 맞는데 똑같이 자를 수 없는 도형도 만들 수 있을까요\?$/);
  // 그런 도형이 정말 있다(왜 그럴까?의 넷째 장)
  const cross = rowsBoard(['.#..', '####', '.#..'], 2);
  assert.equal(bruteCuts(cross).length, 0);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|돌|짝수|홀수|합동|나누어떨어/, hint);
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
  assert.equal(fill(T.labels.board, { n: 12 }), '칸 12개짜리 도형');
  assert.equal(fill(T.status.loose, { n: 7 }), '넣지 않은 칸이 7개예요');
  assert.equal(fill(T['stones-line'], { n: 9, k: 7 }), '돌 칸 9개, 돌 없는 칸 7개');
  assert.equal(fill(T.right['reason-count'], { n: 9, k: 2 }), '칸이 9개라서 2조각의 칸 수를 모두 같게 할 수 없어요.');
  assert.equal(fill(T.make.possible, { n: 22 }), '똑같이 자를 수 있어요. 자르는 방법은 모두 22가지예요. 한 가지를 그려 둘게요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [T.side.open, ...Object.values(T.home.ask), T.home.pick, T.rules.cut, ...Object.values(T.asks), ...Object.values(T.play).flat(), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.possible, T.solution.impossible, ...Object.entries(T.make).filter(([key]) => !['brush-title', 'cell-brush', 'pieces-title', 'pieces', 'clear', 'picture', 'picture-stones'].includes(key)).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of [...Object.values(T.status), T['stones-line']]) assert.ok([...fill(text, { n: 24, k: 12 })].length <= 22, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const text of [T.solution.note, T.solution['stones-note'], T.solution['plain-note'], T.make.picture, T.make['picture-stones']]) assert.match(text, /요$/);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭은 "왜 그럴까?"에서만, 이름(합동, 체스판 색칠)과 나눗셈 식은 그 끝 장에서만 말한다. 도구는 될지 안 될지 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /합동|체스판|÷|×/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /짝수|홀수|늘 짝|더하면/, path);
  }
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다
  assert.doesNotMatch(own, /짝수|홀수|두 색|세 색|같은 색|다른 색|색마다|한 색|나머지|바뀌지 않|무늬|합동|체스판|가장 적게|÷/);
  assert.match(T.why.at(-1).say, /수학에서는 합동이라고 해요\./);
  assert.match(T.why.at(-1).say, /체스판 색칠이라고 불러요\./);
  // 도구의 이름: 하는 일만 말한다. 다른 형식의 도구 이름과 겹치지 않는다
  assert.deepEqual([T.tool.off, T.tool.on], ['한 칸 건너 돌 놓기', '돌 치우기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'samecut.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    assert.ok(!JSON.stringify(other).includes('한 칸 건너 돌'), name);
  }
  // 도구는 돌과 돌 칸의 수만 보인다. 처음 켜면 힌트 하나로 센다
  assert.match(code, /const stonesOn = \(reason && solution\.reason === 'stones'\) \|\| \(round\.toolOn && playing\);/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /\$\('samecut-tool'\)\.disabled = round\.done;/);
});

test('"왜 그럴까?": 칸 9개 → 컵 모양에서 막혔다 → 한 칸 건너 돌 → 돌로는 안 보이는 판 → 이름과 식. 그림을 다른 방법으로 다시 따진다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 가로세로 3칸 네모는 칸이 9개라 두 조각으로 똑같이 자를 수 없다. 해 본 두 가르기는 저마다 한 덩이이고 칸 수가 노트와 같다
  for (const item of first.figures) {
    const { figure, pieces } = figureOf(item);
    assert.equal(bruteCuts(figure).length, 0);
    assert.ok(pieces.every((list) => joined(figure.w, list)));
    assert.equal(item.note, `${pieces[0].length}칸과 ${pieces[1].length}칸이에요`);
  }
  assert.match(first.say, /칸이 9개라서/);
  // 둘째 장: 컵 모양을 한 덩이 두 조각(4칸씩)으로 자르는 방법은 이 둘뿐이고, 둘 다 ㄱ자와 ㅗ자다(같은 모양이 아니다)
  const cup = rowsBoard(['#.#', '###', '###'], 2);
  const cupCells = cup.shape.flatMap((value, cell) => (value ? [cell] : []));
  const splits = [];
  for (let mask = 0; mask < 1 << cupCells.length; mask++) {
    const one = cupCells.filter((_, at) => (mask >> at) & 1);
    const two = cupCells.filter((_, at) => !((mask >> at) & 1));
    if (one.length === 4 && one.includes(cupCells[0]) && joined(3, one) && joined(3, two)) splits.push(one.join(','));
  }
  assert.equal(splits.length, 2);
  const shown = second.figures.map((item) => figureOf(item).pieces[0].join(','));
  assert.deepEqual(shown.sort(), splits.sort());
  for (const item of second.figures) {
    const { pieces } = figureOf(item);
    assert.ok(!congruent(3, pieces[0], pieces[1]));
  }
  assert.equal(bruteCuts(cup).length, 0);
  // 셋째 장: 같은 모양 두 조각의 돌 칸(2와 2, 3과 1), 컵 모양의 돌 칸 5개
  const [square, tee, cupStones] = third.figures;
  const squareFig = figureOf(square);
  assert.ok(congruent(4, squareFig.pieces[0], squareFig.pieces[1]));
  assert.deepEqual(squareFig.pieces.map((list) => stonesIn(4, list)), [2, 2]);
  const teeFig = figureOf(tee);
  assert.ok(congruent(5, teeFig.pieces[0], teeFig.pieces[1]));
  assert.deepEqual(teeFig.pieces.map((list) => stonesIn(5, list)), [3, 1]);
  assert.equal(bruteStones(figureOf(cupStones).figure).stones, 5);
  for (const item of third.figures) assert.equal(item.stones, true);
  // 넷째 장: 돌 칸이 2개(짝수)인데 자를 수 없는 모양. 왼쪽 끝 칸이 든 3칸 조각은 세 가지뿐이고 어느 것이든 남은 칸이 떨어진다
  const cross = figureOf(fourth.figures[0]).figure;
  assert.deepEqual(bruteStones(cross), { stones: 2, plain: 4 });
  assert.match(fourth.say, /돌 칸이 2개, 돌 없는 칸이 4개인데도/);
  assert.equal(bruteCuts(cross).length, 0);
  const crossCells = cross.shape.flatMap((value, cell) => (value ? [cell] : []));
  const left = Math.min(...crossCells.filter((cell) => cell % cross.w === 0));
  const threes = [];
  for (let mask = 0; mask < 1 << crossCells.length; mask++) {
    const one = crossCells.filter((_, at) => (mask >> at) & 1);
    if (one.length === 3 && one.includes(left) && joined(cross.w, one)) threes.push(one.join(','));
  }
  assert.equal(threes.length, 3);
  assert.deepEqual(fourth.figures.map((item) => figureOf(item).pieces[0].join(',')).sort(), threes.sort());
  for (const item of fourth.figures) assert.ok(!joined(cross.w, figureOf(item).pieces[1]));
  assert.match(fourth.say, /^어, /);
  // 끝 장: 칸 16개를 4칸씩 같은 모양 4조각으로 자른 그림, 이름과 식
  const { figure: last, pieces: quarter } = figureOf(fifth.figures[0]);
  assert.equal(last.shape.filter((value) => value).length, 16);
  assert.ok(quarter.every((list) => list.length === 4 && congruent(4, quarter[0], list) && joined(4, list)));
  assert.match(fifth.say, /16 ÷ 4 = 4칸이에요\.$/);
});

test('풀이와 직접 만들기: 선생님이 할 말이 모두 대본에 있고, 화면은 풀이 프로그램이 정한 말을 그대로 채운다', () => {
  const rect = (w, h, k) => ({ w, h, k, shape: new Array(w * h).fill(1), marks: new Array(w * h).fill(-1) });
  const boards = [rect(4, 4, 2), rowsBoard(['######'], 3), rowsBoard(['###', '###', '###'], 2), rowsBoard(['#.#', '###', '###'], 2), rowsBoard(['.#..', '####', '.#..'], 2), rect(6, 6, 3)];
  const keys = new Set();
  for (const item of boards) {
    const answer = madeAnswer(item);
    keys.add(answer.key);
    assert.ok(T.make[answer.key], answer.key);
    assert.match(fill(T.make[answer.key], answer.values), /요\.$/);
  }
  keys.add(madeAnswer(rect(6, 6, 3), 50).key);
  assert.deepEqual([...keys].sort(), ['impossible-count', 'impossible-search', 'impossible-stones', 'possible', 'possible-one', 'too-long']);
  assert.ok(T.make['too-long-found']);
  assert.equal(fill(T.make[madeAnswer(rowsBoard(['#.#', '###', '###'], 2)).key], madeAnswer(rowsBoard(['#.#', '###', '###'], 2)).values), '자를 수 없어요. 한 칸 건너 돌을 놓으면 돌 칸이 5개, 돌 없는 칸이 3개예요.');
  // 화면은 같은 함수의 답을 그대로 말한다
  assert.match(code, /const answer = madeAnswer\(board\);\s*const picture = answer\.owner \? T\.make\.picture : answer\.stones \? T\.make\['picture-stones'\] : null;\s*return \{ line: fill\(T\.make\[answer\.key\], answer\.values\),/);
  assert.match(T.right['reason-search'], /모든 경우를 해 봤는데/);
  // 따져 준 뒤에 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  for (const id of ['samecut-make-pieces-title', 'samecut-make-k-fewer', 'samecut-make-k', 'samecut-make-k-more', 'samecut-make-brushes', 'samecut-make-brush-title', 'samecut-make-brush-note', 'samecut-make-count', 'samecut-make-clear', 'samecut-make-board', 'samecut-make-solve', 'samecut-make-result', 'samecut-make-play', 'samecut-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.match(make, /id="samecut-make-solve"[^>]*>선생님, 잘라 보세요</);
  assert.match(make, /id="samecut-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['samecut-title', 'home-samecut-sample', 'home-samecut-ask', 'home-samecut-play', 'home-samecut-pick', 'home-samecut-make', 'home-samecut-blank', 'samecut-board', 'samecut-count', 'samecut-status', 'samecut-stones-line', 'samecut-pad', 'samecut-brushes', 'samecut-tally', 'samecut-maybe', 'samecut-impossible', 'samecut-tool', 'make-samecut']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="samecut-title"', '</section>'), /<h2 id="samecut-title">격자 따라 똑같이 자르기<\/h2>/);
  assert.ok(visibleText(part('id="samecut-title"', '</section>')).includes(T.home.ask.two));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-samecut-make" class="menu-item"/);
  assert.match(pad, /id="samecut-impossible"[^>]*>불가능해요</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="samecut-tool"', 'id="stake-tool"'), /id="samecut-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 직선으로 가르기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="linesplit-title"') < html.indexOf('id="samecut-title"'));
  assert.ok(html.indexOf('id="samecut-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(직선으로 가르기 다음)
  assert.match(read('src/main.js'), /linesplit: createLinesplit\(frame\), samecut: createSamecut\(frame\), /);
  assert.match(read('src/check-main.js'), /\['samecut', '격자 따라 똑같이 자르기'\]/);
  assert.match(read('src/core/smaller.js'), /linesplit: smallerLinesplit, samecut: smallerSamecut, /);
  assert.match(code, /smaller: \(round, turn\) => smallerSamecut\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 sc-로 시작하고, 다른 형식의 이름과 겹치지 않는다. 이 형식의 그림 칸 뒤에는 보상 낱말이 없다
  for (const name of new Set([...(board + code).matchAll(/'(sc-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('sc-'));
  const before = read('src/app.css').replace(/\/\* ---- 격자 따라 똑같이 자르기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.sc-|#samecut-|#make-samecut/);
  assert.doesNotMatch(read('src/app.css').match(/\/\* ---- 격자 따라 똑같이 자르기[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

test('화면: 누르는 칸이 가장 큰 판(6×6)에서도 1180×820 화면에서 44픽셀을 넘는다. 표시는 색만이 아니다', async () => {
  const { SIZES } = await import('../src/ui/samecut-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이는 판 아래가 두 줄일 때도 넉넉하게 330px로 잡는다. 누르는 자리는 칸 전체다
  const cell = (w, h) => Math.min(middle / (w * SIZES.UNIT + 2 * SIZES.PAD), 330 / (h * SIZES.UNIT + 2 * SIZES.PAD)) * SIZES.UNIT;
  let largest = 0;
  for (let level = 1; level <= 5; level++) {
    for (let seed = 1; seed <= 20; seed++) {
      const { board: b } = generateBoard(level, seed);
      largest = Math.max(largest, b.w, b.h);
    }
  }
  assert.equal(largest, MAX_SIDE);
  assert.ok(cell(MAX_SIDE, MAX_SIDE) >= 44, `6×6 ${cell(MAX_SIDE, MAX_SIDE)}`);
  assert.match(board, /width: UNIT, height: UNIT, 'data-cell': cell, tabindex: 0, role: 'button' \}, 'sc-hit'/);
  // 조각 고르기 단추는 48px을 넘는다
  assert.match(css, /\.sc-brush \{[^}]*min-height: 52px;/);
  // 색만으로 알리지 않는다: 조각마다 무늬(가로줄, 빗금, 격자, 고리. 돌과 헷갈리지 않게 점무늬는 없다), 자르는 선은 굵은 선, 그림은 모양이 저마다 다르다, 둘 든 그림 수에는 밑줄
  assert.match(board, /if \(piece === 0\) pattern\.append\(make\('path'/);
  assert.match(board, /else if \(piece === 1\) pattern\.append\(make\('path'/);
  assert.match(css, /\.sc-cut \{[^}]*stroke-width: 1\.1/);
  assert.match(css, /\.sc-tally td\.sc-many \{[^}]*text-decoration: underline;/);
  for (const name of ['sc-petal', 'sc-heart', 'sc-drop']) assert.match(board, new RegExp(`'${name}'`), name);
  // 판 위의 그림과 선은 누르는 것을 막지 않는다
  for (const name of ['sc-cell', 'sc-hole', 'sc-grid', 'sc-cut', 'sc-edge', 'sc-stone', 'sc-mark', 'sc-paint']) assert.match(css, new RegExp(`\\.${name} \\{[^}]*pointer-events: none;`), name);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'samecut', level: 1, seed: 1, custom: false, mode: 'two', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'cut:000111', correct: true, guess: null }], wrongCount: 0, strokeCount: 2, seconds: 20, solution: { possible: true, count: 2, reason: null }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('samecut');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /격자 따라 똑같이 자르기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'samecut'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'samecut'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'samecut').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'samecut'), false);
  const met = finished({ id: 3, level: 4, seed: 2, mode: 'maybe', answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, count: 0, reason: 'count' } });
  assert.equal(whyUnlocked([met], 'samecut'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'samecut'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, count: solution\.count, reason: solution\.reason \},/);
});
