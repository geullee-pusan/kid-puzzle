// 모자 게임 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(고른 수나 작전을 맞다 틀리다 하지 않는다), 힌트는 두 높이, 규칙과 물음은 세 문장 안, 색만으로 알리지 않는다,
// 이름(확률, 해밍 부호)과 분수는 "왜 그럴까?"의 끝 장에서만. 모자 퍼즐과 이름, 그림이 다르다. 화면 코드와 틀에 이 형식이 이어져 있는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { GIVEN_NAMES, LADDER, MAKE_SIZES, generateBoard, givenRules, madeAnswer, madeBoard, smallBoards, tablesFor } from '../src/core/hatgame-ladder.js';
import { caseCount, hatsOf, quietRules, rowCount, tableCount, targetOf } from '../src/core/hatgame.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { allCases, allRows, bruteCount } from './helpers/brute-hatgame.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/hatgame.json'));
const html = read('index.html');
const code = read('src/formats/hatgame.js');
const board = read('src/ui/hatgame-board.js');
const css = read('src/app.css');

const VALUES = { k: 6, f: 3, n: 531441, no: 2, total: 8, face: '해 해 달' };
const MODES = ['given', 'one', 'shared', 'own', 'size'];
/** 그림과 판의 값은 글이 아니다(단계의 그림. "왜 그럴까?" 그림에서는 note만 글이다) */
const DATA_KEYS = ['picture'];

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
const pad = part('id="hatgame-pad"', 'id="fold-pad"');
const foot = part('id="hatgame-count"', '접히는 모양 가리기: 할 일 한 줄');
const make = part('id="make-hatgame"', '<script');
const tool = part('id="hatgame-tool"', 'id="why"');
const own = [part('id="hatgame-title"', 'id="make-title"'), tool, part('id="hatgame-board"', 'board-foot'), foot, pad, make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const lastWhy = `why[${T.why.length - 1}]`;

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '모자 게임');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['작전 보고 세기', '한 친구의 표', '함께 쓰는 표', '저마다의 표', '둘이나 넷이면', '직접 만들기']);
  assert.deepEqual(Object.keys(T.home.ask).sort(), [...MODES].sort());
  assert.deepEqual(Object.keys(T.hints).sort(), [...MODES, 'made'].sort());
  assert.deepEqual(Object.keys(T.strategies).sort(), [...GIVEN_NAMES].sort());
  assert.ok(visibleText(part('id="hatgame-title"', '</section>')).includes(T.home.ask.given));
  assert.deepEqual(T.hats, ['해', '달']);
  assert.deepEqual(T.acts, ['해', '달', '가만히']);
  assert.equal(T.friends.length, 4);
  assert.equal(new Set(T.friends).size, 4);
});

test('모자 퍼즐(hats)과 다른 놀이다: 제목, 모자의 이름과 그림, 도구 이름이 다르다', () => {
  const hats = JSON.parse(read('src/content/hats.json'));
  assert.notEqual(hats.title, T.title);
  assert.notEqual(hats.tool?.off, T.tool.off);
  // 모자 퍼즐은 빨간 세모 모자와 파란 둥근 모자, 동물 친구들이다. 모자 게임은 해 모자와 달 모자, 사람 친구들이다
  assert.doesNotMatch(JSON.stringify(hats), /해 모자|달 모자/);
  assert.doesNotMatch(said, /빨간|파란|세모 모자|둥근 모자/);
  for (const friend of T.friends) assert.ok(!hats.animals.some((animal) => animal.name === friend), friend);
  // 그림도 따로 그린다(모자 퍼즐의 그림 파일을 쓰지 않는다)
  assert.doesNotMatch(code + board, /hats-board/);
  assert.match(T._설명, /모자 퍼즐\(hats\)과 다른 놀이다/);
});

test('작전 이름과 물음: 모든 판의 물음을 채울 수 있고, 작전 이름은 그 작전의 표와 맞는다', () => {
  for (const name of GIVEN_NAMES) assert.ok(T.strategies[name], name);
  // 가람만 늘 해: 가람의 표만 늘 해
  assert.deepEqual(givenRules('one-sun', 3), [[0, 0, 0, 0], [2, 2, 2, 2], [2, 2, 2, 2]]);
  assert.match(T.strategies['one-sun'], /^가람만 늘 해라고/);
  assert.deepEqual(givenRules('sun-moon', 3)[1], [1, 1, 1, 1]);
  assert.match(T.strategies['one-copy'], /가람만 누리의 모자를/);
  assert.deepEqual(givenRules('one-copy', 3)[0], [0, 1, 0, 1]);
  for (let level = 1; level <= 5; level++) {
    for (let seed = 1; seed <= 20; seed++) {
      const item = generateBoard(level, seed).board;
      for (const one of [item, ...smallBoards(item)]) {
        const total = caseCount(one.n);
        let text;
        if (one.kind === 'given') text = fill(T.ask.given, { total });
        else if (one.kind === 'one') text = fill(T.ask.one, { face: T.friends[one.open[0]] });
        else if (one.kind === 'own' && one.must.length) text = fill(T.ask.own, { total, k: targetOf(one) });
        else if (one.kind === 'size') text = fill(T.ask.size, { n: one.n });
        else text = one.kind === 'shared' ? T.ask.shared : T.ask.made;
        assert.ok(sentenceCount(text) <= 2, text);
        assert.doesNotMatch(text, /\{/);
      }
    }
  }
  assert.equal(fill(T.ask.own, { total: 8, k: 6 }), '저마다 자기 표를 써요. 꼭 이겨야 하는 경우에도 이기면서 8가지 가운데 6가지에서 이기는 작전을 찾아봐요.');
  assert.equal(fill(T.labels.must, { face: '해 해 해' }), '꼭 이겨야 하는 경우: 모자가 해 해 해');
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없고, 고른 수가 달라도 다시 고를 수 있다고만 말한다. 더 이길 수 있으면 묻기만 한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|오답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔|못 맞|아깝/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.doesNotMatch(code + board, /Math\.random/);
  assert.equal(T.play.again, '다른 것도 골라 볼 수 있어요.');
  assert.equal(T.play.more, '더 많이 이기게 할 수 있을까요?');
  // 끝나는 곳은 둘뿐이다: 이긴 경우의 수와 같은 수를 골랐을 때, 가장 많이 이기는 수만큼 이기고 꼭 이길 경우를 지켰을 때
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.match(code, /round\.solved = true;\s*frame\.finish\('solved'\);/);
  assert.match(code, /if \(result\.wins === frame\.solution\.answer && kept\) \{\s*round\.solved = true;\s*frame\.finish\('solved'\);/);
  assert.match(code, /frame\.say\(\[countLine\(round\.board, round\.rules\), T\.play\.again\]\.join\(' '\)\);/);
  // 꼭 이겨야 하는 경우에서 졌으면 더 많이가 아니라 그 경우를 묻는다
  assert.match(code, /lines\.push\(kept \? T\.play\.more : T\.play\['more-must'\]\);/);
  // 판 아래와 오른쪽 칸에는 할 일이나 사실 한 줄만 적는다. 고른 횟수, 해 본 횟수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|moveCount|tries|runs/, line.trim());
});

test('무르기, 처음으로, 칸 바꾸기 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /if \(wasLaid\) frame\.say\(T\.play\.changed\);/);
  assert.deepEqual([T.play.undo, T.play.reset, T.play.changed], ['한 칸을 되돌렸어요.', '처음 작전으로 돌아갔어요.', '표를 바꿨어요.']);
});

test('규칙 설명과 물음은 세 문장 안이다. 규칙은 남의 모자만 보고, 한꺼번에 말하거나 가만히 있고, 언제 이기는지를 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  const rule = T.rules.game;
  assert.equal(sentenceCount(rule), 3);
  assert.match(rule, /남의 모자만 봐요\./);
  assert.match(rule, /한꺼번에 자기 모자를 말하거나 가만히 있어요\./);
  assert.match(rule, /한 명이라도 맞게 말하고 잘못 말한 사람이 없으면 팀이 이겨요\.$/);
  for (const [key, text] of Object.entries(T.ask)) assert.ok(sentenceCount(fill(text, VALUES)) <= 2, key);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 102);
  const mine = guides[101];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^친구 수와 표를 고르고 칸을 눌러 작전을 만들어요\./);
  assert.match(mine, /친구가 늘면 가장 많이 이기는 수는 어떻게 될까요\?$/);
  // 서로 말을 하지 않는다는 것과 작전은 미리 정한다는 것은 오른쪽 칸에 적어 둔다
  assert.match(visibleText(pad), /모자를 쓴 뒤에는 서로 말을 하지 않아요\. 작전은 미리 정해요\./);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 수와 이름은 힌트에 없다', () => {
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /확률|해밍|부호|반대|\d/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 판 아래의 한 줄은 스무 자 안쪽이다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
    // 수 뒤에 받침에 따라 갈리는 말을 붙이지 않는다(가지, 번, 명, 개를 붙인다)
    assert.doesNotMatch(text, /\{(k|n|f|total|no)\}(이|가(?!지)|은|는|을|를|과|와|으로|로|예요|이에요)/, path);
  }
  for (const [key, text] of Object.entries(T.status)) assert.ok([...text].length <= 20, key);
});

test('화면 글에 영어 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|시간|초 |몇 판|곱하기/);
  assert.doesNotMatch(said, /점수|연속|별|몇 판/);
  // 색을 부르는 말은 대본에만 둔다(다른 형식들이 index.html에서 막아 둔다)
  assert.doesNotMatch(own, /색/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.rules.game, ...Object.values(T.ask), ...Object.values(T.facts), ...Object.values(T.right), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.solution), T.make.intro, T.make.changed, ...['count', 'said', 'none', 'best', 'best-same'].map((key) => T.make[key]), ...T.why.map((slide) => slide.say), T.side.open, T.tool.note, T.tool.none];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$|^답: /, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(확률, 해밍 부호)과 분수는 "왜 그럴까?"의 끝 장에서만 말한다. 판과 규칙에는 식이 없다', () => {
  for (const [path, text] of strings) {
    if (path.startsWith(lastWhy)) continue;
    assert.doesNotMatch(text, /확률|해밍|부호|분의|공식|[\^=÷×/]/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /확률|해밍|부호|분의|공식/);
  const last = T.why.at(-1);
  assert.match(last.say, /확률이 4분의 3이라고 해요\./);
  assert.match(last.say, /해밍 부호/);
  assert.equal(T.why.filter((slide) => /확률|해밍/.test(slide.say)).length, 1);
});

test('"왜 그럴까?": 그림의 수와 말이 다른 방법(글자로 센 것)으로 따진 것과 맞는다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  // 첫 장: 모두 늘 해라고 말하면 8가지 가운데 1가지(해 해 해)에서만 이긴다
  const allSun = bruteCount(3, 'own', givenRules('all-sun', 3));
  assert.equal(allSun.wins, 1);
  assert.equal(allSun.lost.length, 7);
  assert.ok(!allSun.lost.includes('해해해'));
  assert.match(T.why[0].say, /8가지 가운데 1가지에서만 이겼어요\./);
  assert.deepEqual(T.why[0].figures[0], { kind: 'cases', name: 'all-sun', count: false, note: T.why[0].figures[0].note });
  // 둘째 장: 가람이 해 해를 보고 해라고 말하는 줄은 해해해(맞게)와 달해해(잘못) 두 경우에 쓰인다
  const one = quietRules(3, 'own');
  one[0][0] = 0;
  const pair = bruteCount(3, 'own', one);
  assert.deepEqual([pair.wins, pair.right, pair.wrong], [1, 1, 1]);
  assert.ok(pair.lost.includes('달해해') && !pair.lost.includes('해해해'));
  assert.deepEqual(T.why[1].figures[0], { kind: 'pair', who: 0, row: 0, act: 0, note: T.why[1].figures[0].note });
  assert.match(T.why[1].say, /한 번은 맞고 한 번은 잘못이에요\./);
  // 셋째 장: 모두 늘 해라고 말하면 맞게 12번, 잘못 12번
  assert.deepEqual([allSun.right, allSun.wrong], [12, 12]);
  assert.match(T.why[2].say, /12번과 12번이에요\./);
  assert.match(T.why[2].figures[0].note, /맞게 말한 것 12번, 잘못 말한 것 12번이에요/);
  // 넷째 장: 함께 쓰는 표 [달, 가만히, 해]는 해해해와 달달달에서만 셋이 모두 잘못 말하고 6가지에서 이긴다. 셈으로 6이 끝이다
  const best = bruteCount(3, 'shared', [[1, 2, 0]]);
  assert.deepEqual([best.wins, best.right, best.wrong, best.lost], [6, 6, 6, '해해해,달달달'.split(',')]);
  assert.ok(Math.floor((3 * 8) / 4) === 6);
  assert.match(T.why[3].say, /6가지보다 많이 이길 수는 없어요\.$/);
  assert.deepEqual(T.why[3].figures[0].shared, [1, 2, 0]);
  // 끝 장: 8가지 가운데 6가지는 4분의 3, 일곱이면 128가지 가운데 112가지(hatgame.test.js에서 해밍 부호 작전을 센다)
  assert.equal(6 / 8, 3 / 4);
  assert.equal(allCases(7).length, 128);
  assert.match(T.why[4].say, /128가지 가운데 112가지에서 이기는 작전이 있어요\./);
  assert.deepEqual(T.why[4].figures[0], { kind: 'table', shared: [1, 2, 0], note: T.why[4].figures[0].note });
  assert.equal(tuningFor('hatgame').whyAfter, 'finished');
});

test('직접 만들기: 선생님의 말은 src/core/hatgame-ladder.js의 madeAnswer가 정하고, 화면은 그 말을 대본에서 채운다(모든 친구 수와 표에서 채울 수 있다)', () => {
  assert.match(code, /const result = madeAnswer\(board\);\s*const line = result\.parts\.map\(\(\[key, values\]\) => fill\(T\.make\[key\], key\.startsWith\('best'\) \? \{ \.\.\.values, n: big\(values\.n\) \} : values\)\)\.join\(' '\);/);
  const big = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const lineOf = (item) => madeAnswer(item).parts.map(([key, values]) => fill(T.make[key], key.startsWith('best') ? { ...values, n: big(values.n) } : values)).join(' ');
  for (const n of MAKE_SIZES) {
    for (const table of tablesFor(n)) {
      const rows = allRows(rowCount(n, table));
      for (let k = 0; k < 10; k++) {
        const rules = Array.from({ length: tableCount(n, table) }, (_, t) => rows[(k * 11 + t * 5) % rows.length]);
        const line = lineOf(madeBoard({ n, table, rules }));
        assert.doesNotMatch(line, /\{|undefined/);
        assert.ok(sentenceCount(line) === 3, line);
      }
    }
  }
  assert.equal(lineOf(madeBoard({ n: 3, table: 'own', rules: givenRules('all-sun', 3) })), '8가지 가운데 1가지에서 이겨요. 맞게 말한 것이 12번, 잘못 말한 것이 12번이에요. 이런 표의 작전 531,441가지를 모두 해 보니 가장 많이 이기면 6가지예요.');
  assert.equal(lineOf(madeBoard({ n: 4, table: 'shared', rules: quietRules(4, 'shared') })), '16가지 가운데 0가지에서 이겨요. 아무도 말하지 않아서 한 번도 이기지 못해요. 이런 표의 작전 81가지를 모두 해 보니 가장 많이 이기면 11가지예요.');
  for (const id of ['hatgame-make-size-less', 'hatgame-make-size', 'hatgame-make-size-more', 'hatgame-make-table-shared', 'hatgame-make-table-own', 'hatgame-make-board', 'hatgame-make-solve', 'hatgame-make-result', 'hatgame-make-play']) {
    assert.ok(make.includes(`id="${id}"`), id);
    assert.ok(code.includes(`'${id}'`) || /hatgame-make-table-\$\{table\}/.test(code), id);
  }
  assert.match(make, /id="hatgame-make-solve"[^>]*>선생님, 세어 보세요</);
  assert.match(make, /id="hatgame-make-play"[^>]*>내가 풀어 볼래요</);
  assert.match(code, /\n {4}madeBoard: madeNow,\n/);
  assert.match(code, /if \(had\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  assert.deepEqual(Object.keys(T.make.tables).sort(), ['own', 'shared']);
});

test('말한 것 세어 보기: 맞게, 잘못 말한 것의 수만 적고 몇 가지에서 이기는지는 말하지 않는다. 처음 켜면 힌트 하나로 센다. 다른 형식의 도구 이름과 겹치지 않는다', () => {
  assert.deepEqual([T.tool.off, T.tool.on], ['말한 것 세어 보기', '말한 것 세기 감추기']);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /if \(round\.toolOn\) \{\s*round\.toolShown = true;\s*round\.toolCount \+= 1;/);
  assert.match(tool, /id="hatgame-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  for (const [key, text] of Object.entries(T.tool)) assert.doesNotMatch(text, /이겨요|가지에서/, key);
  assert.equal(fill(T.tool.note, { k: 12, n: 12 }), '모든 경우에서 맞게 말한 것이 12번, 잘못 말한 것이 12번이에요.');
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'hatgame.json')) {
    const other = read(`src/content/${name}`);
    assert.ok(!other.includes('말한 것 세'), name);
    const parsed = JSON.parse(other);
    if (parsed.title) assert.notEqual(parsed.title, T.title, name);
    if (parsed.tool?.off) assert.notEqual(parsed.tool.off, T.tool.off, name);
  }
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['hatgame-title', 'home-hatgame-sample', 'home-hatgame-ask', 'home-hatgame-play', 'home-hatgame-pick', 'home-hatgame-make', 'home-hatgame-blank', 'hatgame-board', 'hatgame-count', 'hatgame-status', 'hatgame-pad', 'hatgame-pick-box', 'hatgame-keys', 'hatgame-try-box', 'hatgame-all', 'hatgame-run', 'hatgame-tool', 'make-hatgame']) {
    assert.ok(html.includes(`id="${id}"`), id);
    if (!id.startsWith('home-') && id !== 'hatgame-title' && id !== 'make-hatgame') assert.ok(code.includes(`'${id}'`), id);
  }
  assert.match(part('id="hatgame-title"', '</section>'), /<h2 id="hatgame-title">모자 게임<\/h2>/);
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-hatgame-make" class="menu-item"/);
  assert.match(pad, /id="hatgame-all" class="btn primary huge" type="button">모두 해 보기</);
  // 카드는 끝자리의 되풀이 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="lastdigit-title"') < html.indexOf('id="hatgame-title"'));
  assert.ok(html.indexOf('id="hatgame-title"') < html.indexOf('id="make-title"'));
  // 처음 화면의 카드에는 수가 없다(켜고 끄기의 검사)
  assert.doesNotMatch(visibleText(part('id="hatgame-title"', '</section>')), /\d/);
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 끝자리의 되풀이 다음)
  assert.match(read('src/main.js'), /lastdigit: createLastdigit\(frame\), hatgame: createHatgame\(frame\) \};/);
  assert.match(read('src/check-main.js'), /\['hatgame', '모자 게임'\]/);
  assert.match(read('src/core/smaller.js'), /lastdigit: smallerLastdigit, hatgame: smallerHatgame \};/);
  assert.match(code, /smaller: \(round, turn\) => smallerHatgame\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  // 시계와 스스로 넘어가는 것이 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  assert.match(code, /ruleAside: true,/);
  // 무르기와 처음으로는 작전을 바꾸는 판에서만 쓴다
  assert.match(code, /const most = frame\.round\?\.board\?\.goal === 'most';\s*\$\('undo'\)\.hidden = !most;\s*\$\('reset'\)\.hidden = !most;/);
  // 만드는 화면은 만드는 화면들 안에 있고, 그 뒤에 틀의 스크립트가 한 번만 있다
  assert.equal([...html.matchAll(/<script type="module" src="\/src\/main\.js"><\/script>/g)].length, 1);
  assert.equal([...html.matchAll(/<main\b/g)].length, [...html.matchAll(/<\/main>/g)].length);
  assert.equal([...html.matchAll(/<section\b/g)].length, [...html.matchAll(/<\/section>/g)].length);
  assert.match(html.slice(html.indexOf('id="make-hatgame"')), /<\/main>\s*<\/section>\s*<script type="module" src="\/src\/main\.js"><\/script>\s*<\/body>\s*<\/html>\s*$/);
});

test('화면: 표시는 색만이 아니라 모양으로도 다르다. 이름은 hg-로 시작하고 앞의 형식들과 겹치지 않는다', () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const block = (selector) => plain.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))[1];
  // 이긴 경우는 겹 테두리, 진 경우는 점선, 잘못 말한 것은 점선과 가운데 줄, 맞게 말한 것은 굵은 실선
  assert.match(block('.hg-case.win'), /double/);
  assert.match(block('.hg-case.lose'), /dashed/);
  assert.match(block('.hg-bubble.wrong'), /dashed[\s\S]*line-through/);
  assert.match(block('.hg-bubble.right'), /3px solid/);
  assert.match(block('.hg-key.tried'), /dashed/);
  // 해 모자와 달 모자는 무늬가 다르다(해: 동그라미와 빛살, 달: 초승달)
  assert.match(board, /'hg-sun'/);
  assert.match(board, /'hg-ray'/);
  assert.match(board, /'hg-moon'/);
  // 단추는 손가락보다 크다
  assert.match(block('.hg-key'), /min-height: 56px;/);
  assert.match(block('.hg-act'), /min-height: 52px;/);
  for (const name of new Set([...board.matchAll(/'(hg-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('hg-'));
  const before = css.replace(/\/\* ---- 모자 게임[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.hg-|#hatgame-|#make-hatgame/);
  assert.doesNotMatch(css.match(/\/\* ---- 모자 게임[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'hatgame', level: 1, seed: 1, custom: false, mode: 'given', outcome: 'solved', hintsOpened: 0, answers: [], wrongCount: 0, moveCount: 0, seconds: 60, solution: { possible: true }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다', () => {
  const tuning = tuningFor('hatgame');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.fastWin, undefined);
  assert.match(read('src/core/level.js'), /모자 게임\(모두 임시\)/);
  assert.deepEqual(recommend([], 'hatgame'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.equal(whyUnlocked([], 'hatgame'), false);
  assert.equal(whyUnlocked([finished()], 'hatgame'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'hatgame'), false);
});
