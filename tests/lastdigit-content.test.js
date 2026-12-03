// 끝자리의 되풀이 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(고른 것을 맞다 틀리다 하지 않는다), 힌트는 두 높이, 규칙과 물음은 세 문장 안, 색만으로 알리지 않는다,
// 이름(거듭제곱, 주기, 나머지)과 적는 꼴은 "왜 그럴까?"의 끝 장에서만. 화면 코드와 틀에 이 형식이 이어져 있는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, MAKE_ASKS, MAKE_RANGES, generateBoard, madeAnswer, madeBoard, smallBoards } from '../src/core/lastdigit-ladder.js';
import { cycleOf, factsOf, layoutOf, marksOf } from '../src/core/lastdigit.js';
import { endsClosed, fill, sentenceCount } from '../src/core/text.js';
import { bruteFacts, digitsOf, multiply } from './helpers/brute-lastdigit.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/lastdigit.json'));
const html = read('index.html');
const code = read('src/formats/lastdigit.js');
const board = read('src/ui/lastdigit-board.js');
const css = read('src/app.css');

const VALUES = { k: 3, f: 7, n: 99, no: 2, total: 99, face: '화요일' };
const MODES = ['few', 'far', 'other', 'week', 'sum'];
/** 그림과 판의 값은 글이 아니다(단계의 그림, 수의 묶음 이름, "왜 그럴까?" 그림의 값. 그림에서는 note만 글이다) */
const DATA_KEYS = ['groupUnits', 'picture'];

function allStrings(value, path = '') {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, index) => allStrings(item, `${path}[${index}]`));
  if (value && typeof value === 'object') {
    const figure = /figures\[\d+\]$/.test(path);
    return Object.entries(value)
      .filter(([key]) => !key.startsWith('_') && !DATA_KEYS.includes(key) && (!figure || key === 'note'))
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
const pad = part('id="lastdigit-pad"', 'id="hatgame-pad"');
const foot = part('id="lastdigit-count"', 'id="hatgame-count"');
const make = part('id="make-lastdigit"', 'id="make-hatgame"');
const tool = part('id="lastdigit-tool"', 'id="hatgame-tool"');
const own = [part('id="lastdigit-title"', 'id="hatgame-title"'), tool, part('id="lastdigit-board"', 'id="hatgame-board"'), foot, pad, make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const lastWhy = `why[${T.why.length - 1}]`;
const end = (value) => (endsClosed(value) ? 'c' : 'o');

/** 사다리의 판(단계마다 1~30번), 그 작은 판, 직접 만든 판 몇 가지 */
const BOARDS = [];
for (let level = 1; level <= 5; level++) {
  for (let seed = 1; seed <= 30; seed++) {
    const made = generateBoard(level, seed).board;
    BOARDS.push(made, ...smallBoards(made));
  }
}
for (const ask of MAKE_ASKS) for (const base of [2, 5, 7, 10, 14, 99]) for (const times of [2, 12, 13, 100, 1000]) BOARDS.push(madeBoard({ ask, base, times }));

/** 화면(src/formats/lastdigit.js)의 물음 글과 같은 방법으로 채운다 */
function question(item) {
  const [first, second] = item.bases;
  if (item.ask === 'sum') return fill(T.ask[`sum-${end(first)}${end(second)}`], { f: first, k: second, n: item.times });
  return fill(T.ask[`${item.ask}-${end(first)}`], { f: first, n: item.times });
}

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '끝자리의 되풀이');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['작은 횟수', '아주 많이 곱하면', '다른 수', '며칠 뒤 무슨 요일', '두 수를 더하면', '직접 만들기']);
  assert.deepEqual(Object.keys(T.home.ask).sort(), [...MODES].sort());
  assert.deepEqual(Object.keys(T.hints).sort(), [...MODES, 'made'].sort());
  assert.ok(visibleText(part('id="lastdigit-title"', '</section>')).includes(T.home.ask.few));
  assert.equal(T.days.length, 7);
  assert.deepEqual(T.dayNames, T.days.map((day) => `${day}요일`));
  assert.deepEqual(T.groupUnits, ['', '만', '억', '조']);
});

test('물음 글: 수 뒤에 붙는 말은 받침을 따른다(7을, 2를, 13을, 2026을, 99를). 모든 판의 물음과 사실을 채울 수 있다', () => {
  assert.ok(question({ ask: 'digit', bases: [7], times: 99 }).startsWith('7을 99번 곱한 수의'));
  assert.ok(question({ ask: 'digit', bases: [2], times: 5 }).startsWith('2를 5번'));
  assert.ok(question({ ask: 'digit', bases: [13], times: 50 }).startsWith('13을 50번'));
  assert.ok(question({ ask: 'digit', bases: [2026], times: 50 }).startsWith('2026을'));
  assert.ok(question({ ask: 'week', bases: [99], times: 50 }).includes('99를 50번'));
  assert.ok(question({ ask: 'sum', bases: [2, 3], times: 50 }).startsWith('2를 50번 곱한 수와 3을 50번 곱한 수를 더하면'));
  for (const item of BOARDS) {
    const text = question(item);
    assert.ok(sentenceCount(text) <= 3, text);
    assert.doesNotMatch(text, /\{/);
    const facts = factsOf(item);
    for (const row of facts.rows) {
      fill(T.facts[`long-${end(row.base)}`], { f: row.base, n: item.times, k: row.digits });
      fill(T.facts[`row-${end(row.base)}`], { f: row.base, n: item.times, k: row.value });
      fill(T.labels[`now-${end(row.base)}`], { f: row.base, n: item.times });
    }
    for (const base of item.bases) {
      const layout = layoutOf(base, item.ask, item.times);
      if (layout.period > 1) fill(T.facts[layout.rest === 0 ? 'place-even' : 'place'], { k: layout.period, n: layout.full, f: layout.rest, total: item.times });
    }
  }
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없고, 고른 것이 답과 달라도 다시 고를 수 있다고만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|오답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔|못 맞|아깝/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.doesNotMatch(code + board, /Math\.random/);
  assert.equal(T.play.again, '다른 것도 골라 볼 수 있어요.');
  // 끝나는 곳은 하나뿐이다: 답과 같은 것을 골랐을 때
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 1);
  assert.match(code, /round\.solved = true;\s*frame\.finish\('solved'\);/);
  assert.match(code, /frame\.say\(\[\.\.\.factLines\(round\.board\), T\.play\.again\]\.join\(' '\)\);/);
  // 판 아래와 오른쪽 칸에는 할 일이나 사실 한 줄만 적는다. 고른 수, 곱한 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|moveCount|tries/, line.trim());
});

test('규칙 설명과 물음은 세 문장 안이다. 규칙은 컴퓨터가 곱해 준다는 것과 짐작해서 고른다는 것을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, rule] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(rule) <= 3, key);
    assert.match(rule, /‘한 번 더 곱해 보기’를 누르면 컴퓨터가/);
    assert.match(rule, /오른쪽에서 골라요\.$/);
  }
  for (const [key, text] of Object.entries(T.ask)) assert.ok(sentenceCount(fill(text, VALUES)) <= 2, key);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 104);
  const mine = guides[100];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^끝자리나 요일을 고르고 곱할 수와 횟수를 정하면 물음이 만들어져요\./);
  assert.match(mine, /되풀이하는 칸이 가장 많은 수는 무엇일까요\?$/);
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
      assert.doesNotMatch(hint, /거듭제곱|주기|나머지|마디|\d/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 받침에 따라 붙는 말은 -c, -o 글에만 있다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
    // 받침에 따라 갈리는 말: 곱하는 수({f}, {k}) 뒤의 을/를은 받침을 가려 쓴 글(-c, -o, 두 수는 -cc 같은 두 글자)에만
    const split = /-(c|o|cc|co|oc|oo)$/.test(path);
    const rest = split ? text.replace(/\{(f|k)\}(을|를)/g, '') : text;
    assert.doesNotMatch(rest, /\{(k|n|f|total|no)\}(이|가(?!지)|은|는|을|를|과|와|으로|로|예요|이에요)/, path);
  }
  for (const [key, text] of Object.entries(T.ask)) {
    const kinds = key.split('-')[1];
    const words = [...text.matchAll(/\{(f|k)\}(을|를)/g)].map((match) => match[2]);
    assert.deepEqual(words, [...kinds].map((kind) => (kind === 'c' ? '을' : '를')), key);
  }
  // 판 아래의 한 줄은 한 줄에 들어간다(스무 자 안쪽)
  for (const [key, text] of Object.entries(T.status)) assert.ok([...text].length <= 20, key);
});

test('화면 글에 영어 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|시간|초 |몇 판/);
  assert.doesNotMatch(said, /점수|연속|별|몇 판/);
  // 나머지, 홀수, 짝수라는 말은 대본에만 있다(다른 형식들이 index.html에서 막아 둔다)
  assert.doesNotMatch(own, /나머지|짝수|홀수|공약수/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.ask), ...Object.values(T.facts), ...Object.values(T.right), ...Object.values(T.play), ...Object.values(T.hints).flat(), T.solution.say, T.make.intro, T.make.changed, ...['same', 'same-week', 'cycle', 'cycle-week', 'place', 'place-even', 'answer', 'answer-week', 'check', 'check-week'].map((key) => T.make[key]), ...T.why.map((slide) => slide.say), T.side.open, ...Object.entries(T.tool).filter(([key]) => !['on', 'off'].includes(key)).map(([, text]) => text)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(거듭제곱, 주기, 나머지)은 "왜 그럴까?"의 끝 장에서만 말한다. 판과 규칙에는 식이나 적는 꼴이 없다', () => {
  for (const [path, text] of strings) {
    if (path.startsWith(lastWhy)) continue;
    assert.doesNotMatch(text, /거듭제곱|주기|나머지|지수|공식|[\^=÷]| × /, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /거듭제곱|주기|지수|공식|\^/);
  const last = T.why.at(-1);
  assert.match(last.say, /거듭제곱이라고 해요\./);
  assert.match(last.say, /주기라고 해요\./);
  assert.match(last.say, /나머지가 3이라서/);
  assert.equal(last.figures[0].kind, 'power');
  // 적는 꼴(위에 작게 적은 횟수)은 끝 장의 그림에서만 쓴다
  assert.equal(T.why.filter((slide) => slide.figures.some((item) => item.kind === 'power')).length, 1);
  assert.equal([...code.matchAll(/powerNode\(/g)].length, 1);
});

test('"왜 그럴까?": 그림의 수와 말이 다른 방법으로 따진 것과 맞는다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  // 첫 장: 7을 아흔아홉 번 곱하면 숫자 84개, 끝자리는 7, 9, 3, 1을 되풀이
  assert.equal(bruteFacts({ ask: 'digit', bases: [7], times: 99 }).digits, 84);
  assert.match(T.why[0].say, /숫자 84개짜리 수였거든요\./);
  assert.match(T.why[0].say, /7, 9, 3, 1이 자꾸 되풀이되었어요\.$/);
  assert.deepEqual(cycleOf(7, 10).values, [7, 9, 3, 1]);
  assert.deepEqual(T.why[0].figures[0], { kind: 'strip', ask: 'digit', base: 7, count: 12, marks: true, note: T.why[0].figures[0].note });
  // 둘째 장: 2401에 7을 곱하면 16807. 2400에 7을 곱한 16800은 끝이 00
  assert.deepEqual(multiply(digitsOf(2401), digitsOf(7)), digitsOf(16807));
  assert.deepEqual(multiply(digitsOf(2400), digitsOf(7)), digitsOf(16800));
  assert.equal(7 ** 4, 2401);
  assert.match(T.why[1].say, /2400에 7을 곱한 수는 끝이 00이라/);
  assert.match(T.why[1].say, /끝자리는 1과 7을 곱한 7이에요\.$/);
  // 셋째 장: 아흔아홉 번은 네 칸씩 24마디와 세 칸, 끝자리 3
  const layout = layoutOf(7, 'digit', 99);
  assert.deepEqual([layout.period, layout.full, layout.rest, layout.last], [4, 24, 3, 3]);
  assert.equal(bruteFacts({ ask: 'digit', bases: [7], times: 99 }).answer, 3);
  assert.match(T.why[2].say, /네 칸씩 24마디를 지나고 세 칸을 더 간 곳이라 끝자리가 3이에요\.$/);
  // 넷째 장: 2를 곱한 만큼 날이 지나면 수요일, 금요일, 화요일이 세 칸마다(세는 노래와 이어 준다)
  assert.deepEqual(cycleOf(2, 7).values.map((value) => T.dayNames[value]), ['수요일', '금요일', '화요일']);
  for (let times = 1; times <= 9; times++) assert.equal(bruteFacts({ ask: 'week', bases: [2], times }).answer, cycleOf(2, 7).values[(times - 1) % 3]);
  assert.match(T.why[3].say, /세는 노래/);
  assert.match(T.why[3].say, /수요일, 금요일, 화요일이 세 칸마다 되풀이해요\.$/);
  assert.deepEqual(marksOf(2, 'week', 9), { period: 3, lead: 0, full: 3, part: 0 });
  // 끝 장: 99를 4로 나눈 나머지 3, 셋째 칸
  assert.equal(99 % 4, 3);
  assert.equal(cycleOf(7, 10).values[2], 3);
  assert.deepEqual([T.why[4].figures[0].base, T.why[4].figures[0].times], [7, 99]);
  assert.equal(tuningFor('lastdigit').whyAfter, 'finished');
});

test('직접 만들기: 선생님의 말은 src/core/lastdigit-ladder.js의 madeAnswer가 정하고, 화면은 그 말을 대본에서 채운다(모든 곱할 수와 물음에서 채울 수 있다)', () => {
  assert.match(code, /const result = madeAnswer\(board\);\s*const line = result\.parts\.map\(\(\[key, values\]\) => fill\(T\.make\[key\], makeValues\(board, result, key, values\)\)\)\.join\(' '\);/);
  // 화면의 makeValues와 같은 일을 하는 것으로 모든 판의 말을 채워 본다(빈칸이 남거나 없는 열쇠가 있으면 멈춘다)
  assert.match(code, /if \(key\.startsWith\('cycle'\)\) return \{ k: values\.k, face: result\.cycle\.map\(\(value\) => answerText\(board\.ask, value\)\)\.join\(', '\) \};/);
  assert.match(code, /if \(key\.startsWith\('answer'\)\) return \{ n: values\.n, k: values\.value, face: answerText\(board\.ask, values\.value\) \};/);
  assert.match(code, /if \(key\.startsWith\('check'\)\) return \{ k: big\(values\.k\) \};/);
  const text = (ask, value) => (ask === 'week' ? T.dayNames[value] : String(value));
  const valuesOf = (item, result, key, values) => {
    if (key.startsWith('cycle')) return { k: values.k, face: result.cycle.map((value) => text(item.ask, value)).join(', ') };
    if (key.startsWith('answer')) return { n: values.n, k: values.value, face: text(item.ask, values.value) };
    if (key.startsWith('check')) return { k: String(values.k) };
    return values;
  };
  for (const ask of MAKE_ASKS) {
    for (let base = MAKE_RANGES.base[0]; base <= MAKE_RANGES.base[1]; base++) {
      for (const times of [2, 5, 99, 1000]) {
        const item = madeBoard({ ask, base, times });
        const result = madeAnswer(item);
        const line = result.parts.map(([key, values]) => fill(T.make[key], valuesOf(item, result, key, values))).join(' ');
        assert.doesNotMatch(line, /\{|undefined/);
      }
    }
  }
  assert.equal(
    (() => {
      const item = madeBoard({ ask: 'digit', base: 7, times: 100 });
      const result = madeAnswer(item);
      return result.parts.map(([key, values]) => fill(T.make[key], valuesOf(item, result, key, values))).join(' ');
    })(),
    '끝자리는 7, 9, 3, 1, 이렇게 4칸을 되풀이해요. 4칸씩 꼭 25마디를 가면 100번이에요. 그래서 100번 곱한 수는 끝자리가 1인 수예요. 컴퓨터가 끝까지 곱해 보니 숫자 85개짜리 수였고, 끝자리도 같았어요.',
  );
  for (const id of ['lastdigit-make-ask-digit', 'lastdigit-make-ask-week', 'lastdigit-make-base-less', 'lastdigit-make-base', 'lastdigit-make-base-more', 'lastdigit-make-base-less10', 'lastdigit-make-base-more10', 'lastdigit-make-times-less', 'lastdigit-make-times', 'lastdigit-make-times-more', 'lastdigit-make-times-less10', 'lastdigit-make-times-more10', 'lastdigit-make-times-less100', 'lastdigit-make-times-more100', 'lastdigit-make-board', 'lastdigit-make-solve', 'lastdigit-make-result', 'lastdigit-make-play']) {
    assert.ok(make.includes(`id="${id}"`), id);
    assert.ok(code.includes(`'${id}'`) || /lastdigit-make-ask-\$\{ask\}/.test(code), id);
  }
  assert.match(make, /id="lastdigit-make-solve"[^>]*>선생님, 짐작해 보세요</);
  assert.match(make, /id="lastdigit-make-play"[^>]*>내가 풀어 볼래요</);
  assert.match(code, /\n {4}madeBoard: madeNow,\n/);
  assert.match(code, /if \(had\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  assert.deepEqual(Object.keys(T.make.asks), MAKE_ASKS);
});

test('되풀이 마디 보기: 마디와 다 찬 마디의 수만 적고 물은 칸의 값은 말하지 않는다. 처음 켜면 힌트 하나로 센다. 다른 형식의 도구 이름과 겹치지 않는다', () => {
  assert.deepEqual([T.tool.off, T.tool.on], ['되풀이 마디 보기', '되풀이 마디 감추기']);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /if \(round\.toolOn\) \{\s*round\.toolShown = true;\s*round\.toolCount \+= 1;/);
  assert.match(tool, /id="lastdigit-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  for (const [key, text] of Object.entries(T.tool)) assert.doesNotMatch(text, /끝자리는|답|요일이에요/, key);
  assert.equal(fill(T.tool.marks, { k: 4, n: 3 }), '4칸씩 마디를 나눴어요. 다 찬 마디가 3개예요.');
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'lastdigit.json')) {
    const other = read(`src/content/${name}`);
    assert.ok(!other.includes('되풀이 마디'), name);
    const parsed = JSON.parse(other);
    if (parsed.title) assert.notEqual(parsed.title, T.title, name);
    if (parsed.tool?.off) assert.notEqual(parsed.tool.off, T.tool.off, name);
  }
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['lastdigit-title', 'home-lastdigit-sample', 'home-lastdigit-ask', 'home-lastdigit-play', 'home-lastdigit-pick', 'home-lastdigit-make', 'home-lastdigit-blank', 'lastdigit-board', 'lastdigit-count', 'lastdigit-status', 'lastdigit-pad', 'lastdigit-more', 'lastdigit-keys', 'lastdigit-tool', 'make-lastdigit']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="lastdigit-title"', '</section>'), /<h2 id="lastdigit-title">끝자리의 되풀이<\/h2>/);
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-lastdigit-make" class="menu-item"/);
  assert.match(pad, /id="lastdigit-more" class="btn primary huge" type="button">한 번 더 곱해 보기</);
  // 카드는 구석으로 가는 말 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="corner-title"') < html.indexOf('id="lastdigit-title"'));
  assert.ok(html.indexOf('id="lastdigit-title"') < html.indexOf('id="make-title"'));
  // 처음 화면의 카드에는 0과 1만으로 된 수가 없다(켜고 끄기의 검사)
  assert.doesNotMatch(visibleText(part('id="lastdigit-title"', '</section>')), /\d/);
  // 틀이 형식을 안다(구석으로 가는 말 다음)
  assert.match(read('src/main.js'), /corner: createCorner\(frame\), lastdigit: createLastdigit\(frame\), /);
  assert.match(read('src/check-main.js'), /\['lastdigit', '끝자리의 되풀이'\]/);
  assert.match(read('src/core/smaller.js'), /corner: smallerCorner, lastdigit: smallerLastdigit, /);
  assert.match(code, /smaller: \(round, turn\) => smallerLastdigit\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  // 시계와 스스로 넘어가는 것이 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  assert.match(code, /ruleAside: true,/);
  // 무르기와 처음으로는 쓰지 않는다
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
  // 만드는 화면은 만드는 화면들 안에 있고, 그 뒤에 틀의 스크립트가 한 번만 있다
  assert.equal([...html.matchAll(/<script type="module" src="\/src\/main\.js"><\/script>/g)].length, 1);
  assert.equal([...html.matchAll(/<main\b/g)].length, [...html.matchAll(/<\/main>/g)].length);
  assert.equal([...html.matchAll(/<section\b/g)].length, [...html.matchAll(/<\/section>/g)].length);
});

test('화면: 표시는 색만이 아니라 모양으로도 다르다. 이름은 ld-로 시작하고 앞의 형식들과 겹치지 않는다', () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const block = (selector) => plain.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))[1];
  // 아직 적지 않은 칸은 점선, 물은 칸은 겹 테두리, 덜 찬 마디는 점선, 골라 본 단추는 점선 테두리
  assert.match(block('.ld-cell.empty'), /border-style: dashed;/);
  assert.match(block('.ld-cell.target'), /double/);
  assert.match(block('.ld-mark.part'), /border-style: dashed;/);
  assert.match(plain, /\.ld-key\.tried,\n\.ld-day\.tried \{\s*border: 3px dashed #495057;/);
  // 단추는 손가락보다 크다
  assert.match(block('.ld-key'), /min-height: 56px;/);
  assert.match(block('.ld-day'), /min-height: 56px;/);
  for (const name of new Set([...board.matchAll(/'(ld-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('ld-'));
  const before = css.replace(/\/\* ---- 끝자리의 되풀이[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.ld-|#lastdigit-|#make-lastdigit/);
  assert.doesNotMatch(css.match(/\/\* ---- 끝자리의 되풀이[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'lastdigit', level: 1, seed: 1, custom: false, mode: 'few', outcome: 'solved', hintsOpened: 0, answers: [], wrongCount: 0, moveCount: 3, seconds: 60, solution: { possible: true }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다', () => {
  const tuning = tuningFor('lastdigit');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.fastWin, undefined);
  assert.match(read('src/core/level.js'), /끝자리의 되풀이\(모두 임시\)/);
  assert.deepEqual(recommend([], 'lastdigit'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.equal(whyUnlocked([], 'lastdigit'), false);
  assert.equal(whyUnlocked([finished()], 'lastdigit'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'lastdigit'), false);
});
