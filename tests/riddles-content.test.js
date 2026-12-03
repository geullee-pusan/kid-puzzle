// 수수께끼 묶음 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(고른 것을 맞다 틀리다 하지 않는다), 힌트는 두 높이, 규칙과 물음은 세 문장 안, 색만으로 알리지 않는다,
// 이름(짝짓기, 홀짝)은 "왜 그럴까?"의 끝 장에서만. 화면 코드와 틀에 이 형식이 이어져 있는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, MAKE_KINDS, MAKE_RANGES, generateBoard, madeAnswer, madeRiddle, smallBoards } from '../src/core/riddles-ladder.js';
import { FAMILY, choicesOf, playOf, questionOf, rightKeyOf, witnessesOf } from '../src/core/riddles.js';
import { fill, ordinal, sentenceCount } from '../src/core/text.js';
import { clapBrute, flipBrute } from './helpers/brute-riddles.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/riddles.json'));
const html = read('index.html');
const code = read('src/formats/riddles.js');
const board = read('src/ui/riddles-board.js');
const css = read('src/app.css');

const VALUES = { k: 3, f: 4, n: 5, no: 2, total: 9, face: '짝수' };
const MODES = ['situ', 'total', 'flip', 'sum', 'mix'];
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'kind', 'sum', 'max'];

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
const pad = part('id="riddles-pad"', 'id="fold-pad"');
const foot = part('id="riddles-count"', '접히는 모양 가리기: 할 일 한 줄');
const make = part('id="make-riddles"', '<script');
const own = [part('id="riddles-title"', 'id="make-title"'), part('id="riddles-board"', 'board-foot'), foot, pad, make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const lastWhy = `why[${T.why.length - 1}]`;

/** 사다리의 판(단계마다 1~40번), 그 작은 판, 직접 만든 것의 수수께끼 모두 */
const RIDDLES = [];
for (let level = 1; level <= 5; level++) {
  for (let seed = 1; seed <= 40; seed++) {
    const made = generateBoard(level, seed).board;
    made.riddles.forEach((riddle, at) => RIDDLES.push(riddle, ...smallBoards(made, at).map((item) => item.riddles[0])));
  }
}
for (const kind of MAKE_KINDS) for (const n of [MAKE_RANGES[kind][0], MAKE_RANGES[kind][0] + 1, MAKE_RANGES[kind][1]]) RIDDLES.push(madeRiddle({ kind, n }));

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '수수께끼 묶음');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['수가 없는 이야기', '될 수 있는 수', '번갈아 바뀌는 것', '아주 큰 합', '알 수 없을 때도', '직접 만들기']);
  assert.deepEqual(Object.keys(T.home.ask).sort(), [...MODES].sort());
  assert.deepEqual(Object.keys(T.hints).sort(), [...MODES, 'made'].sort());
  assert.equal(T.home.ask.situ, '세지 않고 생각만으로 답할 수 있을까요?');
  assert.ok(visibleText(part('id="riddles-title"', '</section>')).includes(T.home.ask.situ));
});

test('대본에 모든 물음, 고를 것, 사실, 덧붙이는 말이 있고 빈칸을 채울 수 있다(사다리, 작은 판, 직접 만든 것 모두)', () => {
  for (const riddle of RIDDLES) {
    const { key, values, word } = questionOf(riddle);
    assert.ok(T.riddles[key], key);
    const question = fill(T.riddles[key], word ? { ...values, face: T.words[word] } : values);
    assert.ok(sentenceCount(question) <= 3, question);
    assert.doesNotMatch(question, /\{/);
    for (const choice of choicesOf(riddle)) {
      if (typeof choice === 'number') assert.equal(fill(T.numbers[riddle.kind], { n: choice }), `${choice}개`);
      else assert.ok(T.choices[choice], choice);
    }
    const right = T.right[rightKeyOf(riddle)];
    assert.ok(right, rightKeyOf(riddle));
    fill(right, values);
    const play = playOf(riddle, FAMILY[riddle.kind] === 'total' ? riddle.options[1] : null);
    for (const fact of [...play.facts, ...play.figures.map((figure) => figure.note).filter(Boolean)]) {
      assert.ok(T.facts[fact.key], fact.key);
      fill(T.facts[fact.key], fact.values);
    }
  }
  // 고를 것이 넷을 넘지 않는다. '알 수 없어요'는 수수께끼에 따라 있다
  for (const riddle of RIDDLES) assert.ok(choicesOf(riddle).length >= 2 && choicesOf(riddle).length <= 4);
  // 직접 만든 것에 선생님이 하는 말: 대본의 열쇠가 있고 빈칸을 채울 수 있다(화면과 같은 함수)
  for (const kind of MAKE_KINDS) {
    const [low, high] = MAKE_RANGES[kind];
    for (let n = low; n <= high; n++) {
      const riddle = madeRiddle({ kind, n });
      for (const part of madeAnswer(riddle).parts) {
        if (part.key === 'answer') fill(T.make.answer, { face: T.choices[part.choice] });
        else fill(T.facts[part.key], part.values);
      }
      fill(T.make.units[kind], { n });
      assert.ok(T.make.kinds[kind]);
    }
  }
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없고, 고른 것이 답과 달라도 다시 고를 수 있다고만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|오답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔|못 맞|아깝/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.doesNotMatch(code + board, /Math\.random/);
  assert.equal(T.play.again, '다른 것도 골라 볼 수 있어요.');
  // 끝나는 곳은 하나뿐이다: 마지막 수수께끼에서 답과 같은 것을 골랐을 때
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 1);
  assert.match(code, /if \(round\.solved\.every\(Boolean\)\) \{\s*frame\.finish\('solved'\);/);
  assert.match(code, /frame\.say\(\[\.\.\.playedView\(riddle, choice\)\.spoken, T\.play\.again\]\.join\(' '\)\);/);
  // 다음 수수께끼로는 아이가 단추를 눌러야 간다(스스로 넘어가지 않는다)
  assert.match(pad, /id="riddles-next" class="btn good huge" type="button" hidden>다음 수수께끼</);
  // 판 아래와 오른쪽 칸에는 할 일이나 사실 한 줄만 적는다. 고른 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|moveCount|tries/, line.trim());
});

test('규칙 설명과 물음은 세 문장 안이다. 규칙은 세거나 계산하지 않고 고른다는 것과 선생님이 해 보인다는 것을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, rule] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(rule) <= 3, key);
    assert.match(rule, /세거나 계산하지 않고 생각해서 오른쪽에서 골라요\./);
    assert.match(rule, /고르면 선생님이 그 일을 그림으로 해 보여요\.$/);
  }
  for (const [key, text] of Object.entries(T.riddles)) assert.ok(sentenceCount(fill(text, VALUES)) <= 3, key);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 99);
  const mine = guides.at(-1);
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^틀을 고르고 수를 정하면 수수께끼가 만들어져요\./);
  assert.match(mine, /답이 ‘알 수 없어요’인 수수께끼도 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /짝짓기|홀짝|\d/, hint);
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
  for (const [key, text] of Object.entries(T.status)) assert.ok([...text].length <= 20, key);
  // 차례는 "첫 번째"로 읽는다
  assert.equal(fill(T.riddles.beads, { no: ordinal(1) }).includes('첫 번째 구슬은'), true);
  assert.equal(fill(T.labels.nth, { no: ordinal(2) }), '2번째 수수께끼');
});

test('화면 글에 영어 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|시간|초 /);
  assert.doesNotMatch(said, /점수|연속|별/);
  // 짝수, 홀수라는 말은 대본에만 있다(처음 화면과 판의 글은 다른 형식들이 막아 둔다)
  assert.doesNotMatch(own, /짝수|홀수/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.riddles), ...Object.values(T.right), ...Object.values(T.play), ...Object.values(T.hints).flat(), T.solution.say, T.make.intro, T.make.answer, T.make.changed, ...T.why.map((slide) => slide.say), T.side.open];
  const facts = Object.entries(T.facts).filter(([key]) => !['circle-clash', 'circle-ok'].includes(key)).map(([, text]) => text);
  for (const text of [...spoken, ...facts]) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const text of Object.values(T.choices)) assert.match(text, /요$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(짝짓기, 홀짝)은 "왜 그럴까?"의 끝 장에서만 말한다. 식이나 공식은 쓰지 않는다', () => {
  for (const [path, text] of strings) {
    if (path.startsWith(lastWhy)) continue;
    assert.doesNotMatch(text, /짝짓기|짝지|홀짝|공식|[+=÷−]| × /, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /짝짓기|홀짝|공식/);
  const last = T.why.at(-1);
  assert.match(last.say, /둘씩 묶어 보는 것을 짝짓기라고 하고/);
  assert.match(last.say, /홀짝을 본다고 해요\./);
});

test('"왜 그럴까?": 그림의 수와 말이 다른 방법으로 따진 것과 맞는다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  // 첫 장: 다섯 명이면 선 10개, 끝 20개
  assert.deepEqual(T.why[0].figures[0], { kind: 'clap', n: 5, note: T.why[0].figures[0].note });
  assert.deepEqual(clapBrute(5), { lines: 10, sum: 20 });
  assert.match(T.why[0].figures[0].note, /선이 10개, 끝은 20개예요$/);
  // 둘째 장: 37 = 두 번씩 18묶음 + 한 번, 37번 누르면 켜져 있다
  assert.equal(2 * 18 + 1, 37);
  assert.equal(flipBrute('switch', 37).at(-1), 'on');
  assert.match(T.why[1].say, /37번 누른 것은 두 번씩 18묶음을 누르고 한 번이 남은 것과 같아요\./);
  assert.match(T.why[1].say, /불이 켜져 있어요\.$/);
  // 셋째 장: 1부터 10까지 홀수 다섯 개, 합 55
  const ten = Array.from({ length: 10 }, (_, at) => at + 1);
  assert.equal(ten.filter((value) => value % 2 === 1).length, 5);
  assert.equal(ten.reduce((sum, value) => sum + value, 0), 55);
  assert.match(T.why[2].say, /홀수만 세어 보니 다섯 개였고/);
  assert.match(T.why[2].say, /다 더한 55가 홀수예요\.$/);
  // 넷째 장: 더하면 짝수인 두 주머니에서 첫째 주머니가 홀수인 경우와 짝수인 경우
  const pocket = { kind: 'pocket', sum: T.why[3].figures[0].sum, given: null, max: T.why[3].figures[0].max };
  const witnesses = witnessesOf(pocket);
  assert.deepEqual(witnesses.map((item) => item.outcome), ['odd', 'even']);
  for (const item of witnesses) assert.equal((item.a + item.b) % 2, 0);
  // 끝 장: 1부터 50까지 홀수 25개, 합 1,275
  const fifty = Array.from({ length: 50 }, (_, at) => at + 1);
  assert.equal(fifty.filter((value) => value % 2 === 1).length, 25);
  assert.equal(fifty.reduce((sum, value) => sum + value, 0), 1275);
  assert.match(T.why[4].say, /1부터 50까지는 홀수가 25개라 다 더한 1,275도 홀수예요\.$/);
  assert.equal(tuningFor('riddles').whyAfter, 'finished');
});

test('직접 만들기: 선생님의 말은 src/core/riddles-ladder.js의 madeAnswer가 정하고, 화면은 그 말을 대본에서 채운다', () => {
  assert.match(code, /const result = madeAnswer\(riddle\);\s*const line = result\.parts\.map\(\(part\) => \(part\.key === 'answer' \? fill\(T\.make\.answer, \{ face: choiceText\(riddle, part\.choice\) \}\) : factText\(part\)\)\)\.join\(' '\);/);
  for (const id of ['riddles-make-kind-less', 'riddles-make-kind', 'riddles-make-kind-more', 'riddles-make-n-less', 'riddles-make-n', 'riddles-make-n-more', 'riddles-make-n-less10', 'riddles-make-n-more10', 'riddles-make-board', 'riddles-make-solve', 'riddles-make-result', 'riddles-make-play']) {
    assert.ok(make.includes(`id="${id}"`), id);
    assert.match(code, new RegExp(`\\$\\('${id}'\\)`), id);
  }
  assert.match(make, /id="riddles-make-solve"[^>]*>선생님, 해 보세요</);
  assert.match(make, /id="riddles-make-play"[^>]*>내가 풀어 볼래요</);
  assert.match(code, /\n {4}madeBoard: madeNow,\n/);
  // 틀의 이름과 수의 단위는 대본에 있다
  assert.deepEqual(Object.keys(T.make.kinds), MAKE_KINDS);
  assert.deepEqual(Object.keys(T.make.units), MAKE_KINDS);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['riddles-title', 'home-riddles-sample', 'home-riddles-ask', 'home-riddles-play', 'home-riddles-pick', 'home-riddles-make', 'home-riddles-blank', 'riddles-board', 'riddles-count', 'riddles-status', 'riddles-pad', 'riddles-choices', 'riddles-next', 'make-riddles']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="riddles-title"', '</section>'), /<h2 id="riddles-title">수수께끼 묶음<\/h2>/);
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-riddles-make" class="menu-item"/);
  assert.match(pad, /세거나 계산하지 않고 생각해서 골라요\./);
  // 카드는 삼각형 네 개 놓기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="fourtri-title"') < html.indexOf('id="riddles-title"'));
  assert.ok(html.indexOf('id="riddles-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 삼각형 네 개 놓기 다음)
  assert.match(read('src/main.js'), /fourtri: createFourtri\(frame\), riddles: createRiddles\(frame\) \};/);
  assert.match(read('src/check-main.js'), /\['riddles', '수수께끼 묶음'\]/);
  assert.match(read('src/core/smaller.js'), /fourtri: smallerFourtri, riddles: smallerRiddles \};/);
  assert.match(code, /smaller: \(round, turn\) => smallerRiddles\(\{ mode: round\.mode, board: round\.board, at: round\.at \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  // 시계와 스스로 넘어가는 것이 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  assert.match(code, /ruleAside: true,/);
  // 무르기와 처음으로는 쓰지 않는다
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
});

test('화면: 표시는 색만이 아니라 모양으로도 다르다. 이름은 rq-로 시작하고 앞의 형식들과 겹치지 않는다', () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const block = (selector) => plain.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))[1];
  // 꺼진 불은 점선, 못 받은 친구는 점선, 골라 본 단추는 점선 테두리, 같은 모자가 만난 곳은 굵은 점선
  assert.match(block('.rq-bulb.off'), /stroke-dasharray/);
  assert.match(block('.rq-person.zero'), /stroke-dasharray/);
  assert.match(block('.rq-choice.tried'), /border-style: dashed;/);
  assert.match(block('.rq-clash'), /stroke-dasharray/);
  // 구슬은 동그라미와 네모, 홀수는 동그라미 테, 짝수는 네모 테
  assert.match(board, /if \(mark === 'round'\) group\.append\(svgOf\('circle'/);
  assert.match(board, /if \(mark === 'square'\) group\.append\(svgOf\('rect'/);
  assert.match(board, /if \(item\.mark === 'odd'\) group\.append\(svgOf\('circle'/);
  assert.match(board, /if \(item\.mark === 'even'\) group\.append\(svgOf\('rect'/);
  // 이름은 rq-로 시작하고, 앞의 형식들의 칸에는 rq- 이름이 없다
  for (const name of new Set([...board.matchAll(/'(rq-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('rq-'));
  const before = css.replace(/\/\* ---- 수수께끼 묶음[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.rq-|#riddles-|#make-riddles/);
  assert.doesNotMatch(css.match(/\/\* ---- 수수께끼 묶음[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
  // 도구 단추가 없고, 단추 글자가 다른 형식의 도구 이름과 겹치지 않는다
  assert.doesNotMatch(html, /id="riddles-tool"/);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'riddles.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.title) assert.notEqual(other.title, T.title, name);
  }
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'riddles', level: 1, seed: 1, custom: false, mode: 'situ', outcome: 'solved', hintsOpened: 0, answers: [], wrongCount: 0, moveCount: 3, seconds: 60, solution: { possible: true }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다', () => {
  const tuning = tuningFor('riddles');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.fastWin, undefined);
  assert.match(read('src/core/level.js'), /수수께끼 묶음\(모두 임시\)/);
  assert.deepEqual(recommend([], 'riddles'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.equal(whyUnlocked([], 'riddles'), false);
  assert.equal(whyUnlocked([finished()], 'riddles'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'riddles'), false);
});
