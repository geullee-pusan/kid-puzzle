// 세 자리 맞히기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 센 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다, 이름은 "왜 그럴까?"의 끝 장에만.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/guess3-ladder.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, ordinal, sentenceCount } from '../src/core/text.js';
import { bruteOpen, bruteRows, bruteSolve } from './helpers/brute-guess3.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/guess3.json'));
const html = read('index.html');
const code = read('src/formats/guess3.js');
const board = read('src/ui/guess3-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 2, f: '1부터 4까지', n: 3, no: ordinal(2) };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'rows', 'places', 'digits', 'grid', 'split', 'level'];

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
const pad = part('id="guess3-pad"', '접히는 모양 가리기: 판의 종류마다');
const count = part('id="guess3-count"', '접히는 모양 가리기: 할 일 한 줄');
const own = [part('id="guess3-title"', 'id="make-title"'), part('id="guess3-notes-tool"', 'id="why"'), part('id="guess3-board"', 'board-foot'), count, pad, part('id="make-guess3"', '<script')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '세 자리 맞히기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['0자리가 맞는 줄', '두 줄 견주기', '숫자 0부터 9까지', '물을 줄 고르기', '네 자리', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.ok(generateBoard(entry.level, entry.picture.seed).board);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['ask', 'four', 'pair', 'wide', 'zero']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['ask', 'four', 'made', 'pair', 'wide', 'zero']);
  assert.deepEqual(T.places, ['첫째', '둘째', '셋째', '넷째']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 맞지 않는 줄은 그 줄과 같은 자리 수를 사실로 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.equal(fill(T.play.mismatch, { no: ordinal(2), n: 2, k: 1 }), '넣은 줄은 2번째 줄과 같은 자리에 같은 숫자인 곳이 2곳이에요. 그 줄에는 1자리가 맞는다고 적혀 있어요. 두 줄을 나란히 놓았어요.');
  assert.ok(fill(T.play.mismatch, { no: ordinal(1), n: 0, k: 1 }).startsWith('넣은 줄은 첫 번째 줄과 '));
  assert.match(code, /const at = firstMismatch\(row, clues\);/);
  assert.match(code, /const has = matchCount\(row, clue\.guess\);/);
  assert.match(code, /frame\.say\(fill\(T\.play\.mismatch, \{ no: ordinal\(at \+ 1\), n: has, k: clue\.count \}\)\);/);
  // 판이 끝나는 곳은 하나뿐이다: 넣은 줄이 적힌 줄과 모두 맞고 그런 숨은 줄이 하나뿐일 때
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 1);
  assert.match(code, /if \(alive\.length === 1 && alive\[0\] === row\) \{/);
  // 견줘 볼 줄: 맞지 않는 줄 바로 아래에 넣은 줄을 적고 같은 자리에 같은 숫자인 카드를 짚는다(두 겹 테두리와 점, 같은 자리의 수는 글로)
  assert.equal(fill(T.same, { n: 2 }), '같은 자리 2곳');
  assert.match(code, /rows\.push\(\{ kind: 'mine', no: T\.rows\.mine, guess: mine, rings, say: fill\(T\.same, \{ n: rings\.length \}\) \}\);/);
  // 물을 줄 고르기에서 하나로 좁혀지기 전에 넣은 맞는 줄은 맞는 숨은 줄이 몇 개 더 있다는 사실만 말한다
  assert.equal(fill(T.play.notyet, { n: 1 }), '넣은 줄은 적힌 줄과 모두 맞아요. 그런데 이 줄 말고도 맞는 숨은 줄이 1개 더 있어요. 줄을 더 물어볼 수 있어요.');
  // 판 아래에는 넣어 본 수, 무른 수, 남은 숨은 줄의 수를 적지 않는다(물을 줄 고르기만 물은 줄의 수)
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|tries\.length|moveCount|noteCount|alive\.length/, line.trim());
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다. 판 아래의 한 줄과 견줘 보던 줄도 지운다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /round\.undoCount \+= 1;\s*flash = null;/);
  assert.match(code, /round\.resetCount \+= 1;\s*flash = null;/);
  assert.match(code, /round\.picked = null;\s*round\.flag = null;\s*round\.undoCount/);
});

test('규칙 설명은 세 문장 안이고, 같은 숫자가 여러 번 나와도 되는 것과 같은 자리에 같은 숫자만 센다는 것을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const key of Object.keys(T.rules)) {
    const rule = fill(T.rules[key], { n: 3, f: '0부터 9까지' });
    assert.ok(sentenceCount(rule) <= 3, key);
    assert.match(rule, /같은 숫자가 여러 번 나와도 돼요/, key);
    assert.match(rule, /같은 자리에 같은 숫자인 곳/, key);
  }
  assert.match(T.rules.ask, /늘 숨은 줄이 가장 많이 남는 쪽으로 답해요/);
  assert.match(code, /ruleLine: \(round\) => fill\(T\.rules\[isAsk\(round\) \? 'ask' : 'table'\], \{ n: round\.board\.places, f: rangeOf\(round\.board\.digits\) \}\),/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 71);
  const mine = guides[70];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^판의 꼴을 고르고, 줄과 맞는 자리의 수를 넣어요\./);
  assert.match(mine, /숨은 줄이 하나뿐인 표를 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /소거|경우 나누기|지워 가|올 수 없|해야 해요|하면 돼요/, hint);
    }
  }
  // 수준 맞추기의 작은 판(두 자리)은 더 줄일 수 없어서, 맨 아래 단계의 힌트 1은 "더 작은 판"이 아니다
  assert.notEqual(T.hints.zero[0], common[2]);
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.say, { n: 0 }), '0자리가 맞아요');
  assert.equal(fill(T.rules.table, { n: 3, f: fill(T.words.range, { k: 1, n: 4 }) }).split('. ')[0], '숨은 줄은 숫자 1부터 4까지 가운데 3개를 늘어놓은 줄이고, 같은 숫자가 여러 번 나와도 돼요');
  assert.equal(fill(T.make.none, { f: '1, 4' }), '이 줄들과 모두 맞는 숨은 줄은 없어요. 1, 4번 줄을 함께 맞추는 숨은 줄이 없어요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/, own.match(/[^\s]*[A-Za-z][^\s]*/)?.[0]);
  assert.doesNotMatch(own, /소거|경우 나누기|후보 지우기|점수|연속|별|★/);
  assert.doesNotMatch(said, /점수|연속|별|★|배지|스티커|상장/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.right), T.solution.table, T.solution.ask, ...['intro', 'empty', 'none', 'one', 'one-extra', 'many', 'changed', 'full', 'keep-not-yet'].map((key) => T.make[key]), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  // 판 아래의 한 줄과 그림 아래의 글은 마침표 없이 "~요"로 끝난다
  for (const text of [...Object.values(T.status), T.say, T.rows.left, T.solution.note, T.make['picture-some'], T.make['picture-all'], T.make['pick-count'], ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) {
    assert.match(fill(text, VALUES), /요$/, text);
  }
});

test('이름(소거, 경우 나누기)은 "왜 그럴까?"의 끝 장에만 있다', () => {
  const last = T.why.at(-1).say;
  assert.match(last, /소거라고 해요/);
  assert.match(last, /경우 나누기라고 해요/);
  const others = strings.filter(([path]) => !path.startsWith(`why[${T.why.length - 1}]`)).map(([, text]) => text).join(' ');
  assert.doesNotMatch(others, /소거|경우 나누기/);
  assert.doesNotMatch(visibleText(html), /소거|경우 나누기/);
});

test('"왜 그럴까?": 0자리 줄이 지우는 숫자 → 자리마다 둘씩 8가지 → 한 자리만 다른 두 줄 → 경우 나누기 → 이름과 1000가지. 그림과 수는 다른 방법으로 센 것과 같다', () => {
  assert.equal(T.why.length, 5);
  const [one, two, three, four, five] = T.why.map((slide) => slide.figures[0]);
  for (const slide of T.why) assert.equal(slide.figures.length, 1);
  // 1장: 64가지, 0자리 줄 하나로 자리마다 셋씩 남는다
  assert.match(T.why[0].say, /64가지/);
  assert.equal(bruteRows(3, '1234').length, 64);
  assert.deepEqual(bruteOpen(one.places, one.digits, one.rows).map((digits) => digits.length), [3, 3, 3]);
  assert.equal(one.grid, 'zero');
  assert.match(one.note, /셋씩/);
  // 2장: 0자리 줄 둘로 자리마다 둘씩, 8가지
  assert.deepEqual(bruteOpen(two.places, two.digits, two.rows).map((digits) => digits.length), [2, 2, 2]);
  assert.equal(bruteSolve(two.places, two.digits, two.rows).length, 8);
  assert.match(T.why[1].say, /2 × 2 × 2 = 8가지/);
  assert.match(two.note, /8가지/);
  // 3장: 셋째 자리만 다른 두 줄, 1자리에서 2자리로 늘었다. 맞는 숨은 줄은 모두 셋째 자리가 3이다
  const [a, b] = three.rows;
  assert.deepEqual([...a.guess].map((digit, at) => digit !== b.guess[at]), [false, false, true]);
  assert.deepEqual([a.count, b.count], [1, 2]);
  const alive = bruteSolve(three.places, three.digits, three.rows);
  assert.ok(alive.length > 1 && alive.every((row) => row[2] === b.guess[2]));
  assert.equal(b.guess[2], '3');
  assert.equal(bruteOpen(three.places, three.digits, three.rows)[2], '3');
  assert.equal(three.grid, 'open');
  // 4장: 1자리가 맞는 둘째 줄을 자리마다 나눠 보면 첫째 자리만 숨은 줄이 남는다(1단계 첫 판)
  assert.deepEqual(four.rows, generateBoard(1, 1).board.clues);
  const split = four.rows[four.split];
  assert.equal(split.count, 1);
  const found = bruteSolve(four.places, four.digits, four.rows);
  assert.equal(found.length, 1);
  assert.deepEqual([0, 1, 2].map((at) => found.filter((row) => row[at] === split.guess[at]).length), [1, 0, 0]);
  assert.match(T.why[3].say, /첫째 자리뿐이었어요/);
  assert.match(four.note, /첫째 자리가 맞을 때만/);
  // 5장: 숫자 0~9로 세 자리는 1000가지
  assert.equal(bruteRows(five.places, five.digits).length, 1000);
  assert.match(T.why[4].say, /10 × 10 × 10 = 1000가지/);
  // 그림 속의 수는 풀이 프로그램이 센다(경우 나누기의 줄, 지우기 판)
  assert.match(code, /fill\(T\.cases, \{ f: T\.places\[at\], n: alive\.filter\(\(row\) => row\[at\] === clue\.guess\[at\]\)\.length \}\)/);
  assert.match(code, /item\.grid === 'zero' \? zeroCrossed\(item\.places, item\.rows\)/);
});

test('숫자 지우기 판: 아이의 메모라서 판이 스스로 지우지 않고, 힌트로 세지 않는다. 이름은 "왜 그럴까?"에서만 붙인다', () => {
  assert.deepEqual([T.tool.off, T.tool.on], ['숫자 지우기 판', '숫자 지우기 판 접기']);
  // 지운 숫자는 누른 칸에서만 바뀐다(무르기와 처음으로는 앞의 모습으로 되돌린다)
  assert.equal([...code.matchAll(/round\.notes = /g)].length, 3);
  assert.match(code, /function tapNote\(at, digit\) \{/);
  assert.match(code, /onTap: playing \? tapNote : undefined,/);
  assert.match(code, /hintsOpened: round\.hintsOpened,/);
  assert.match(part('id="guess3-notes-tool"', 'id="why"'), /id="guess3-notes-tool" class="btn wide" type="button" aria-pressed="false" hidden>숫자 지우기 판</);
  // 지운 칸은 빗금과 점선 테두리, 줄긋기(색만으로 알리지 않는다)
  assert.match(css, /\.g3-cell\.off \{[^}]*border-style: dashed;[^}]*repeating-linear-gradient[^}]*text-decoration: line-through/);
});

test('물을 줄 고르기: 고른 줄로 많아야 몇 개 남는지와 선생님의 대답을 말한다. 아무것도 줄이지 못한 줄은 그 사실을 덧붙인다', () => {
  assert.equal(fill(T.play.asked, { n: 4, k: 1 }), '이 줄로 물으면 숨은 줄이 많아야 4개 남아요. 선생님은 1자리가 맞는다고 답했어요.');
  assert.match(code, /const worst = worstOf\(alive, guess\);/);
  assert.match(code, /const answer = answerFor\(alive, guess, round\.board\.tie, round\.asked\.length\);/);
  assert.match(code, /if \(left === alive\.length\) lines\.push\(T\.play\['asked-same'\]\);/);
  assert.equal(fill(T.right['ask-some'], { k: 4, n: 1 }), '4번 가운데 1번은 숨은 줄이 더 적게 남을 수 있는 줄이 함께 있었어요.');
  assert.match(T.solution.ask, /미리 정해 두지 않아서/);
});

test('직접 만들기: 맞는 숨은 줄이 없으면 함께 맞출 수 없는 줄, 하나면 해 볼 수 있다는 것, 여럿이면 그 수와 몇 개를 적는다', () => {
  assert.match(code, /clash = clashOf\(places, digits, board\.clues\);/);
  assert.match(code, /const extra = uselessClues\(places, digits, board\.clues\);/);
  assert.match(code, /const shown = alive\.slice\(0, MAKE_LIST\);/);
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  // 해 볼 수 있는 판은 숨은 줄이 하나뿐인 표뿐이다
  assert.match(code, /if \(candidatesOf\(places, digits, draft\.rows\)\.length !== 1\) return null;/);
  const make = part('id="make-guess3"', '<script');
  for (const id of ['guess3-make-prev', 'guess3-make-shape', 'guess3-make-next', 'guess3-make-slots', 'guess3-make-keys', 'guess3-make-counts', 'guess3-make-add', 'guess3-make-board', 'guess3-make-count', 'guess3-make-undo', 'guess3-make-clear', 'guess3-make-solve', 'guess3-make-result', 'guess3-make-play', 'guess3-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.match(make, /id="guess3-make-solve"[^>]*>선생님, 풀어 보세요</);
  assert.match(make, /id="guess3-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['guess3-title', 'home-guess3-sample', 'home-guess3-ask', 'home-guess3-play', 'home-guess3-pick', 'home-guess3-make', 'home-guess3-blank', 'guess3-board', 'guess3-table', 'guess3-notes', 'guess3-count', 'guess3-status', 'guess3-asked-line', 'guess3-asked', 'guess3-pad', 'guess3-ask-box', 'guess3-offers', 'guess3-ask', 'guess3-slots', 'guess3-keys', 'guess3-submit', 'guess3-notes-tool', 'make-guess3']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="guess3-title"', '</section>')).includes(T.home.ask.zero));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-guess3-make" class="menu-item"/);
  assert.match(pad, /id="guess3-submit" class="btn good huge"[^>]*>확인</);
  assert.match(pad, /id="guess3-ask"[^>]*>이 줄을 물어보기</);
  // 숫자판은 숫자 0~9와 지우기(숫자 추리의 숫자판과 다른 이름표 data-key를 쓴다)
  const keys = part('id="guess3-keys"', 'id="guess3-submit"');
  assert.deepEqual([...keys.matchAll(/data-key="(\w+)"/g)].map((match) => match[1]), ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'erase']);
  assert.doesNotMatch(keys + part('id="make-guess3"', '<script'), /data-digit=/);
  // 카드는 다섯 칸 조각으로 직사각형 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="pento-title"') < html.indexOf('id="guess3-title"'));
  assert.ok(html.indexOf('id="guess3-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 다섯 칸 조각으로 직사각형 다음)
  assert.match(read('src/main.js'), /pento: createPento\(frame\), guess3: createGuess3\(frame\) \};/);
  assert.match(read('src/check-main.js'), /\['guess3', '세 자리 맞히기'\]/);
  assert.match(read('src/core/smaller.js'), /pento: smallerPento, guess3: smallerGuess3 \};/);
  assert.match(code, /smaller: \(round, turn\) => smallerGuess3\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.match(code, /ruleAside: true,/);
  // 타이머가 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 g3-로 시작한다(다른 형식의 이름과 겹치지 않는다)
  for (const name of new Set([...board.matchAll(/'(g3-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('g3-'));
});

test('화면: 숫자 지우기 판의 칸(숫자 0~9), 넣는 칸, 숫자판, 물을 줄, 직접 만들기의 단추가 1180×820 화면에서 44픽셀을 넘는다', () => {
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(이 형식은 2px씩)
  assert.match(css, /\.board-area:has\(> #guess3-board:not\(\[hidden\]\)\) \{[^}]*padding: 2px;/);
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 2;
  // 지우기 판: 자리 이름 36px + 숫자마다 44px 이상, 판의 테두리(2px씩)와 여백(2px씩)
  assert.match(css, /\.g3-notes-row \{[^}]*grid-template-columns: 36px repeat\(var\(--cols\), minmax\(44px, 56px\)\);/);
  assert.match(css, /\.g3-notes \{[^}]*padding: 4px 2px;[^}]*border: 2px dashed/);
  const widest = Math.max(...LADDER.filter((rung) => rung.mode !== 'make').map((rung) => generateBoard(rung.level, 1).board.digits.length));
  assert.equal(widest, 10);
  assert.ok(36 + widest * 44 + 2 * 2 + 2 * 2 <= middle, `지우기 판 ${36 + widest * 44 + 8}px > ${middle}px`);
  assert.match(css, /\.g3-cell \{[^}]*min-height: 46px;/);
  // 넣는 칸, 숫자판, 물을 줄, 직접 만들기의 고르는 단추
  assert.match(css, /\.g3-slot \{[^}]*width: 60px;[^}]*height: 64px;/);
  assert.match(css, /#guess3-pad \.g3-slot \{[^}]*height: 58px;/);
  assert.match(css, /#guess3-pad \.key \{[^}]*min-height: 52px;/);
  assert.match(css, /\.btn\.g3-offer \{[^}]*min-height: 52px;/);
  assert.match(css, /\.btn\.g3-pick \{[^}]*min-height: 52px;/);
  assert.match(css, /#make-guess3 \.key \{[^}]*min-height: 52px;/);
  assert.match(css, /#make-guess3 \.g3-slot \{[^}]*width: 48px;[^}]*height: 52px;/);
  // 오른쪽 칸(350px − 여백)에 넣는 칸 넷이 들어가고, 숫자판은 네 칸씩이어도 칸이 44px을 넘는다
  const pane = Number(right) - 2 * 14 - 2;
  assert.ok(4 * 60 + 3 * 8 <= pane);
  assert.ok((pane - 3 * 8) / 4 >= 44);
  // 직접 만들기의 왼쪽 칸(260px − 여백)에 맞는 자리 수가 넷씩(세 자리), 숫자판이 네 칸씩 들어간다
  const side = Number(left) - 2 * 14 - 2;
  assert.ok((side - 3 * 6) / 4 >= 44);
  assert.ok((side - 3 * 8) / 4 >= 44);
  assert.match(code, /'--cols', String\(places \+ 1 <= 4 \? places \+ 1 : 3\)/);
  // 고른 자리와 고른 물을 줄은 굵은 테두리(색만으로 알리지 않는다). 같은 자리에 같은 숫자인 카드는 두 겹 테두리
  assert.match(css, /\.g3-slot\.on \{[^}]*border: 5px solid/);
  assert.match(css, /\.btn\.g3-offer\[aria-pressed='true'\] \{[^}]*border: 5px solid/);
  assert.match(css, /\.g3-card\.same \{[^}]*border-style: double;/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'guess3', level: 1, seed: 1, custom: false, mode: 'zero', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: '242', correct: true, guess: null }], wrongCount: 0, seconds: 40, solution: { possible: true, count: 1, answer: '242' }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('guess3');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /세 자리 맞히기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'guess3'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'guess3'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([], 'guess3'), false);
  assert.equal(whyUnlocked([finished()], 'guess3'), true);
  assert.match(code, /round\.wrongCount \+= 1;/);
});
