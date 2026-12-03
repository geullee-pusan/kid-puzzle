// 가장 나쁜 주머니 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(색마다 하나씩 나온 뒤, 적은 색은 빨리 바닥난다, 다른 색이 먼저 다 나온다)은 "왜 그럴까?"와 풀이에서만, 이름(비둘기집 원리)은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/pouch-ladder.js';
import { HUES, MAX_COLORS, MAX_TOTAL, canDraw, checkBoard, metAt, needOf } from '../src/core/pouch.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteNeed } from './helpers/brute-pouch.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/pouch.json'));
const html = read('index.html');
const code = read('src/formats/pouch.js');
const board = read('src/ui/pouch-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 4, f: 3, n: 12, no: 3, total: 22, face: '빨강', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'counts', 'hues', 'goal', 'seq', 'extra', 'rows', 'trayOnly', 'level'];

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
const pad = part('id="pouch-pad"', 'id="vine-pad"');
const foot = part('id="pouch-count"', 'id="vine-count"');
const own = [part('id="pouch-title"', 'id="vine-title"'), part('id="pouch-tool"', 'id="vine-tool"'), part('id="pouch-board"', 'id="vine-board"'), foot, pad, part('id="make-pouch"', 'id="make-vine"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 그림 하나를 판으로 */
const boardOf = (item) => ({ counts: item.counts, hues: item.hues, goal: item.goal });

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '가장 나쁜 주머니');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['같은 색 둘', '같은 색 여럿', '정한 색이 나오려면', '적은 색이 있는 주머니', '여러 가지 물음', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['many', 'mixed', 'named', 'pair', 'short']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['made', 'many', 'mixed', 'named', 'pair', 'short']);
  assert.deepEqual(Object.keys(T.goals).sort(), ['color', 'every', 'mixed', 'same']);
  assert.deepEqual(T.colors, ['빨강', '파랑', '노랑', '초록', '보라']);
  assert.equal(T.colors.length, HUES);
  assert.ok(MAX_COLORS <= HUES);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 모자란 수와 넉넉한 수에는 꺼낸 사실과 다음에 할 수 있는 일만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.equal(fill(T.play.short, { n: 3 }), '선생님이 3개를 가장 운이 나쁘게 꺼냈어요.');
  assert.equal(T.play['short-next'], '다른 수를 넣어 볼 수 있어요.');
  assert.equal(T.play['more-next'], '더 적게 꺼내도 반드시 그럴까요?');
  assert.match(code, /if \(verdict === 'short'\) frame\.say\(\[fill\(T\.play\.short, \{ n \}\), fact, T\.play\['short-next'\]\]\.join\(' '\)\);/);
  // 가장 적은 수일 때만 끝난다
  assert.match(code, /const correct = verdict === 'exact';/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 1);
  assert.match(code, /if \(verdict === 'exact'\) \{\s*\/\/[^\n]*\n\s*round\.seq = worstOrder\(board\);\s*frame\.finish\('solved'\);/);
  // 틀린 답으로 세는 것은 모자란 수뿐이다
  assert.match(code, /if \(verdict === 'short'\) \{\s*round\.shortCount \+= 1;\s*round\.wrongCount \+= 1;\s*\} else round\.moreCount \+= 1;/);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 꺼낸 구슬의 수만 적는다. 넣어 본 수나 무른 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|moveCount|shortCount|moreCount|overCount|toolCount|emptyCount|handBest|answers/, line.trim());
  assert.equal([...foot.matchAll(/<strong/g)].length, 1);
  assert.match(visibleText(foot), /내가 꺼낸 구슬\s+선생님이 꺼낸 구슬\s+0\s+개/);
});

test('무르기와 처음으로, 선생님이 꺼낸 구슬을 다시 넣을 때는 앞의 말을 덮는 한마디를 한다. 다 꺼낸 색은 사실 한 줄로 말한다', () => {
  assert.equal(T.play.undo, '꺼낸 구슬 하나를 주머니에 다시 넣었어요.');
  assert.equal(T.play.reset, '꺼낸 구슬을 모두 주머니에 다시 넣었어요.');
  assert.equal(T.play.back, '선생님이 꺼낸 구슬은 주머니에 다시 넣었어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /if \(back\) frame\.say\(T\.play\.back\);/);
  assert.equal(fill(T.status.empty, { face: '파랑' }), '파랑 구슬은 주머니에 더 없어요');
  assert.equal(fill(T.play.over, { total: 12 }), '주머니에는 구슬이 12개뿐이에요. 그보다 적은 수를 넣어 볼 수 있어요.');
});

test('규칙 설명은 세 문장 안이다. 물음마다 묻는 글이 있다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const goal of Object.values(T.goals)) assert.ok(sentenceCount(`${T.rules.draw} ${fill(goal.ask, VALUES)}`) <= 3);
  assert.equal(`${T.rules.draw} ${fill(T.goals.same.ask, { k: 2 })}`, '주머니 속 구슬이 다 보여요. 눈을 감고 꺼내면 무슨 색이 나올지 몰라요. 적어도 몇 개를 꺼내면 반드시 같은 색이 2개 나올까요?');
  assert.match(code, /ruleLine: \(round\) => `\$\{T\.rules\.draw\} \$\{goalText\(round\.board, 'ask'\)\}`,/);
  for (const goal of Object.values(T.goals)) {
    assert.match(goal.ask, /^적어도 몇 개를 꺼내면 반드시 .+까요\?$/);
    for (const key of ['met', 'not']) assert.match(goal[key], /요$/);
  }
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 104);
  const mine = guides[78];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^색을 눌러 구슬을 넣거나 빼고, 물음을 골라요\./);
  assert.match(mine, /서른 개까지/);
  assert.equal(MAX_TOTAL, 30);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|늘 |\d|하나씩|색마다|바닥|먼저 다|색의 수|더하기|비둘기|원리/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
    // 수 뒤에는 "개"나 "번", "가지"를 붙여서 받침에 따라 말이 바뀌지 않는다
    assert.doesNotMatch(text, /\}(이에요|예요|이|가|은|는|을|를)[ .]/, path);
  }
  assert.equal(fill(T.labels.color, { face: '노랑', n: 5 }), '노랑 구슬, 주머니에 5개');
  assert.equal(fill(T.goals.color.not, { face: '빨강', k: 2 }), '빨강 구슬이 아직 2개가 안 돼요');
  assert.equal(fill(T.right.next, { n: 7 }), '7개째에는 주머니에 남은 어느 구슬이 나와도 물음대로 돼요.');
  assert.equal(fill(T.make.full, { n: MAX_TOTAL }), '구슬은 모두 30개까지 넣을 수 있어요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  // 다른 형식의 검사가 처음 화면 파일 전체에서 보는 낱말은 화면 파일에 쓰지 않는다(대본에만 있다)
  assert.doesNotMatch(own, /같은 색|다른 색|두 색|색마다|한 색|색이 다른|홀수|짝수|비둘기/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.rules.draw, ...Object.values(T.goals).map((goal) => goal.ask), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.say, ...['intro', 'answer', 'never', 'full', 'per', 'one', 'changed', 'keep-not-yet'].map((key) => T.make[key]), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(text)) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of [...Object.values(T.status), ...Object.values(T.goals).flatMap((goal) => [goal.met, goal.not]), T.solution.note, T.make.picture]) assert.match(text, /요$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭은 "왜 그럴까?"와 풀이에서만, 이름(비둘기집 원리)은 그 끝 장에서만 꺼낸다. 도구는 몇 개면 되는지 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /비둘기|원리|\+ 1/, path);
    if (path.startsWith('why') || path.startsWith('solution')) continue;
    assert.doesNotMatch(text, /하나씩 나온|둘씩 나온|바닥|먼저 다|색의 수/, path);
  }
  assert.doesNotMatch(own, /하나씩 나온|둘씩 나온|바닥|먼저 다|비둘기|원리/);
  assert.match(T.why.at(-1).say, /이것을 비둘기집 원리라고 불러요\./);
  assert.match(T.why.at(-1).say, /같은 색 둘은 색의 수 \+ 1개면 반드시 나와요\.$/);
  // 도구는 쟁반의 구슬을 색마다 한 줄로 놓기만 한다
  assert.deepEqual(T.tool, { off: '색마다 한 줄로', on: '꺼낸 차례로' });
  assert.match(code, /rows: round\.toolOn,/);
});

test('"왜 그럴까?": 둘만 꺼내면 될 줄 알았다 → 색마다 하나씩 나온 뒤 → 셋과 적은 색 → 정한 색 → 이름. 그림은 다른 방법으로 따진 것과 맞다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) {
    assert.ok(sentenceCount(slide.say) <= 3, slide.say);
    for (const item of slide.figures) {
      const fig = boardOf(item);
      assert.equal(checkBoard(fig), null, item.note);
      const seq = item.extra === undefined ? item.seq : [...item.seq, item.extra];
      assert.ok(canDraw(fig, seq), item.note);
      // 쟁반의 구슬은 아직 물음대로가 아니다. 더 꺼낸 하나가 있으면 그것으로 물음대로 된다
      assert.equal(metAt(fig, item.seq), null, item.note);
      if (item.extra !== undefined) assert.equal(metAt(fig, seq), seq.length, item.note);
      // 그림에 적은 수는 꺼낸 수다
      const [, n] = item.note.match(/^(\d+)개/) ?? [];
      if (n !== undefined) assert.equal(Number(n), seq.length, item.note);
    }
  }
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 빨강 4, 파랑 3, 노랑 5에서 같은 색 둘. 둘을 꺼내도, 셋을 꺼내도 아직일 수 있다. 반드시는 4개
  assert.deepEqual(first.figures.map((item) => item.seq.length), [2, 3]);
  assert.equal(bruteNeed(boardOf(first.figures[0])).need, 4);
  // 둘째 장: 넷째가 무슨 색이어도 같은 색 둘이다
  assert.deepEqual(second.figures.map((item) => item.extra).sort(), [0, 1, 2]);
  assert.match(second.say, /넷째 구슬/);
  // 셋째 장: 빨강 5, 파랑 4, 노랑 1에서 같은 색 셋. 5개까지는 아직일 수 있고, 6개째는 빨강이나 파랑이다
  const cap = boardOf(third.figures[0]);
  assert.equal(bruteNeed(cap).worst, 5);
  assert.equal(bruteNeed(cap).need, 6);
  assert.equal(needOf(cap), 6);
  assert.match(third.say, /5개까지는 아직일 수 있어요\./);
  // 넷째 장: 빨강 둘이 반드시 나오려면 10개. 9개를 꺼낸 뒤에는 빨강만 남는다
  const named = boardOf(fourth.figures[0]);
  assert.equal(bruteNeed(named).need, 10);
  assert.equal(fourth.figures[0].seq.length, 9);
  assert.match(fourth.say, /9개예요\./);
  // 끝 장: 색 3가지에 4개
  assert.equal(fifth.figures[0].seq.length + 1, fifth.figures[0].counts.length + 1);
  assert.equal(bruteNeed(boardOf(fifth.figures[0])).need, 4);
});

test('풀이와 직접 만들기: 하나 적게 꺼낸 가장 나쁜 꺼내기와 그다음 자리를 보인다. 반드시가 없는 주머니는 그 사실만 말한다', () => {
  assert.equal(fill(T.solution.say, { f: 3, n: 4 }), '가장 운이 나쁘면 3개를 꺼내도 아직이에요. 그래서 적어도 4개를 꺼내야 반드시 물음대로 돼요.');
  assert.equal(fill(T.make.answer, { n: 10, f: 9 }), '적어도 10개를 꺼내야 반드시 물음대로 돼요. 가장 운이 나쁘면 9개까지는 아직이에요.');
  assert.match(T.make.never, /모두 꺼내도 물음대로 되지 않아요\.$/);
  assert.match(code, /if \(!draft \|\| checkBoard\(draft\) !== null \|\| needOnce\(draft\) === null\) return null;/);
  assert.match(code, /if \(totalOf\(next\.counts\) >= MAX_TOTAL\) \{/);
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-pouch"', 'id="make-vine"');
  for (const id of ['pouch-make-fewer', 'pouch-make-n', 'pouch-make-more', 'pouch-make-goal', 'pouch-make-k-box', 'pouch-make-k-fewer', 'pouch-make-k', 'pouch-make-k-more', 'pouch-make-tool', 'pouch-make-ask', 'pouch-make-board', 'pouch-make-solve', 'pouch-make-result', 'pouch-make-play', 'pouch-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.deepEqual([...make.matchAll(/data-goal="(\w+)"/g)].map((match) => match[1]), ['same', 'color', 'every', 'mixed']);
  assert.deepEqual([...make.matchAll(/data-tool="(\w+)"/g)].map((match) => match[1]), ['add', 'remove', 'pick']);
  assert.deepEqual(Object.keys(T.make.goals), ['same', 'color', 'every', 'mixed']);
  assert.match(make, /id="pouch-make-solve"[^>]*>선생님, 꺼내 보세요</);
  assert.match(make, /id="pouch-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.doesNotMatch(code, /bestOf/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸(숫자판), 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['pouch-title', 'home-pouch-sample', 'home-pouch-ask', 'home-pouch-play', 'home-pouch-pick', 'home-pouch-make', 'home-pouch-blank', 'pouch-board', 'pouch-count', 'pouch-status', 'pouch-who-kid', 'pouch-who-teacher', 'pouch-drawn', 'pouch-pad', 'pouch-goal', 'pouch-typed', 'pouch-keys', 'pouch-try', 'pouch-tool', 'make-pouch']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="pouch-title"', '</section>'), /<h2 id="pouch-title">가장 나쁜 주머니<\/h2>/);
  assert.ok(visibleText(part('id="pouch-title"', '</section>')).includes(T.home.ask.pair));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-pouch-make" class="menu-item"/);
  assert.deepEqual([...pad.matchAll(/data-n="(\w+)"/g)].map((match) => match[1]), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'erase']);
  assert.match(pad, /id="pouch-try"[^>]*disabled>선생님, 꺼내 보세요</);
  assert.match(part('id="pouch-tool"', 'id="vine-tool"'), /aria-pressed="false" hidden><\/button>/);
  // 카드는 있는 만큼 받기 다음이다
  assert.ok(html.indexOf('id="piles-title"') < html.indexOf('id="pouch-title"'));
  // 틀이 형식을 안다(있는 만큼 받기 다음)
  assert.match(read('src/main.js'), /piles: createPiles\(frame\), pouch: createPouch\(frame\), /);
  assert.match(read('src/check-main.js'), /\['pouch', '가장 나쁜 주머니'\]/);
  assert.match(read('src/core/smaller.js'), /piles: smallerPiles, pouch: smallerPouch, /);
  assert.match(code, /smaller: \(round, turn\) => smallerPouch\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  // 타이머와 움직이는 그림이 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 도구를 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  // 그림 이름은 pu-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(pu-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('pu-'));
  const before = read('src/app.css').replace(/\/\* ---- 가장 나쁜 주머니[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.pu-|#pouch-|#make-pouch/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 숫자 덩굴/, ''), /\.pu-|#pouch-|#make-pouch/);
});

test('화면: 색 묶음(누르는 자리)이 가장 큰 판(색 다섯, 구슬 30개)에서도 1180×820 화면에서 44픽셀을 넘는다. 표시는 색만이 아니다', async () => {
  const { SIZES, sizeOf } = await import('../src/ui/pouch-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  for (const [colors, total] of [[2, 6], [3, 18], [4, 24], [5, MAX_TOTAL]]) {
    const [width, height] = sizeOf(colors, total);
    const px = Math.min(middle / width, 380 / height);
    assert.ok(SIZES.COL * px >= 44, `${colors}가지 ${total}개 띠 ${SIZES.COL * px}`);
  }
  // 띠 전체가 누르는 자리다
  assert.match(board, /group\.append\(make\('rect', \{ x: x0 \+ 2, y: PAD, width: COL - 4, height: bagBottom - PAD \}, 'pu-col'\)\);/);
  assert.match(css, /\.pu-col \{[^}]*fill: transparent/);
  // 색마다 무늬가 다르고, 꺼낸 자리, 정한 색, 선생님의 쟁반, 다음 자리, 더 꺼낸 구슬은 점선이다
  assert.equal([...board.matchAll(/hue === \d\)/g)].length, 4);
  for (const name of ['pu-gone', 'pu-named', 'pu-tray\\.teacher', 'pu-next', 'pu-marble\\.fresh \\.pu-ball']) assert.match(css, new RegExp(`\\.${name} \\{[^}]*stroke-dasharray`), name);
  assert.match(board, /name\.textContent = `\$\{names\[hues\[slot\]\] \?\? ''\} \$\{counts\[slot\]\}`;/);
  // 숫자판의 단추도 넉넉하다
  assert.match(css, /#pouch-pad \.tl-keys \.key \{\s*min-height: 52px;/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'pouch', level: 1, seed: 1, custom: false, mode: 'pair', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 3, correct: true, guess: null }], wrongCount: 0, moveCount: 0, seconds: 30, solution: { possible: true, min: 3, total: 7, worst: [0, 1] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('pouch');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /가장 나쁜 주머니\(모두 임시\)/);
  assert.deepEqual(recommend([], 'pouch'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'pouch'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'pouch').offerHarder, false);
  assert.equal(whyUnlocked([], 'pouch'), false);
  assert.equal(whyUnlocked([finished()], 'pouch'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'pouch'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, min: solution\.min, total: solution\.total, worst: solution\.worst \},/);
});
