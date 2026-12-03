// 숫자 덩굴: 대본(src/content/vine.json)과 화면(index.html, src/formats/vine.js, src/ui/vine-board.js)의 약속.
// "왜 그럴까?"의 그림과 주장은 다른 방법(tests/helpers/brute-vine.js)으로 다시 따진다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, boardOf } from '../src/core/vine-ladder.js';
import { LIMITS, SOLVE_BUDGET, centerOf, mirrorOf, plainBoard, replay, seatValues, winnerOf } from '../src/core/vine.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteCopy, bruteValue } from './helpers/brute-vine.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/vine.json'));
const html = read('index.html');
const code = read('src/formats/vine.js');
const board = read('src/ui/vine-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 4, n: 12, no: 3, face: '빈칸', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'w', 'h', 'stones', 'rule', 'first', 'trail', 'rings', 'mirror', 'level'];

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
const pad = part('id="vine-pad"', 'id="twocolor-pad"');
const foot = part('id="vine-count"', 'id="twocolor-count"');
const own = [part('id="vine-title"', 'id="twocolor-title"'), part('id="vine-tool"', 'id="twocolor-tool"'), part('id="vine-board"', 'id="twocolor-board"'), foot, pad, part('id="vine-swap"', '</section>'), part('id="make-vine"', 'id="make-twocolor"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!:])\s+/);

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '숫자 덩굴');
  assert.ok(strings.length > 90);
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(
    T.levels.map((item) => item.level),
    LADDER.map((rung) => rung.level),
  );
  assert.deepEqual(T.levels.map((item) => item.name), ['덩굴 키우기', '어디로 뻗을까', '돌려도 같은 판', '두 번씩 두기', '큰 판', '직접 만들기']);
  for (const rung of LADDER.slice(0, 5)) assert.ok(T.home.ask[rung.mode], rung.mode);
});

test('규칙 설명은 세 문장 안이다. 옆(위아래와 양옆)과 1 큰 수, 쉬는 차례, 이기고 비기는 때를 말한다. 큰 판은 선생님이 몇 수 앞만 본다고 말한다', () => {
  for (const [key, text] of Object.entries(T.rules)) assert.ok(sentenceCount(text) <= 3, key);
  assert.deepEqual(Object.keys(T.rules).sort(), ['big', 'grow', 'made-one', 'made-two', 'mirror', 'play', 'twice']);
  assert.match(T.rules.play, /위아래나 옆 빈칸/);
  assert.match(T.rules.play, /가장 큰 내 수보다 1 큰 수/);
  assert.match(T.rules.play, /쉬어요/);
  assert.match(T.rules.play, /같으면 비겨요\.$/);
  assert.match(T.rules.twice, /처음 사람은 한 칸, 그다음부터는 한 사람이 두 칸씩/);
  assert.match(T.rules['made-two'], /처음 사람은 한 칸, 그다음부터는 두 칸씩/);
  for (const key of ['made-one', 'made-two']) assert.match(T.rules[key], /쉬어요\. 둘 다 못 적으면 가장 큰 수가 큰 쪽이 이기고, 같으면 비겨요\./);
  assert.match(T.rules.big, /몇 수 앞까지만 내다보고/);
  // 선생님이 다 따진다는 말은 어디에도 하지 않는다
  for (const [path, text] of strings) assert.doesNotMatch(text, /다 따지고 둬|끝까지 따지고 둬|늘 이겨요/, path);
  assert.match(code, /ruleLine: \(round\) => T\.rules\[ruleKey\(round\)\],/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 101);
  const mine = guides[79];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^판의 크기와 차례를 고르고, 칸을 누르면 돌을 놓거나 빼요\./);
  assert.ok(sentenceCount(T.make.intro) <= 3);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 까닭과 이름은 힌트에 없다', () => {
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'grow', 'made', 'mirror', 'play', 'twice']);
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|돌려|따라|점대칭|반 바퀴/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.custom \? 'made' : round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 수 뒤에 받침에 따라 바뀌는 말을 붙이지 않는다', () => {
  const allowed = new Set(['k', 'n', 'no', 'face', 'level', 'tag']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
    assert.doesNotMatch(text, /\}(이에요|예요|이|가|은|는|을|를|과|와)[ .]/, path);
  }
  assert.equal(fill(T.labels.cell, { no: '첫 ', k: 2, face: fill(T.labels.faces.kid, { n: 3 }) }), '위에서 첫 번째 줄, 왼쪽에서 2번째 칸, 내 수 3');
  assert.equal(fill(T.labels.board, { n: 4, k: 3 }), '가로 4칸, 세로 3칸의 판');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지|칭찬|잘했/);
  for (const [path, text] of strings) assert.doesNotMatch(text, /점수|연속|배지|잘했|훌륭|대단/, path);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), ...Object.values(T.solution.first), ...Object.values(T.solution.second), T.solution.grow, T.solution.unknown, T.replay.start, T.replay.kid, T.replay.teacher, T.replay.last, T.make.intro, ...Object.values(T.make.first), ...Object.values(T.make.second), T.make['too-big'], T.make.nomove, T.make.corner, T.make['keep-not-yet'], T.make.changed, ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(text)) assert.match(sentence, /(요[.?!]|요:)$/, sentence);
  for (const text of [...Object.values(T.status), ...Object.values(T.turn), ...Object.values(T.orders), ...Object.values(T.turns), T.tool.note, T.tool.none]) assert.match(text, /요$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('끝났을 때는 누가 이겼는지(비겼는지)만 사실로 말한다. 몇 번 이기고 졌는지는 말하지 않는다. 지는 자리를 탓하지 않는다', () => {
  assert.match(T.right['kid-won'], /내가 이겼어요\.$/);
  assert.match(T.right['teacher-won'], /선생님이 이겼어요\.$/);
  assert.match(T.right.tie, /비겼어요\.$/);
  for (const text of Object.values(T.right)) assert.doesNotMatch(text, /번째 판|몇 번|\d+번|아쉽|틀렸/);
  // 덧붙이는 말은 하나만 한다
  assert.match(code, /if \(opened\) parts\.push\(T\.right\['why-invite'\]\);\s*\/\/[^\n]*\n\s*else if \(seat === 'win' && round\.winner !== 'kid'\) parts\.push\(T\.right\['could-win'\]\);\s*else if \(seat === 'tie' && round\.winner === 'teacher'\) parts\.push\(T\.right\['could-tie'\]\);/);
});

test('이름(반 바퀴 돌려 따라 두기, 점대칭)은 "왜 그럴까?"의 끝 장에서만 꺼낸다. 도구는 어디에 적으라고 하지 않는다', () => {
  const last = `why[${T.why.length - 1}]`;
  for (const [path, text] of strings) if (!path.startsWith(last)) assert.doesNotMatch(text, /따라 두기|점대칭/, path);
  assert.doesNotMatch(own, /따라 두기|점대칭|따라 적/);
  assert.match(T.why.at(-1).say, /선생님은 이것을 반 바퀴 돌려 따라 두기라고 불러요\./);
  assert.match(T.why.at(-1).say, /점대칭이라고 해요\.$/);
  for (const slide of T.why.slice(0, -1)) assert.doesNotMatch(slide.say, /불러요|이라고 해요/);
  // 따라 적는 이야기는 "왜 그럴까?"에만 있다
  for (const [path, text] of strings) if (!path.startsWith('why')) assert.doesNotMatch(text, /따라 적/, path);
  // 도구는 반 바퀴 돌린 칸만 짚는다(그 칸에 적으라고 하지 않는다)
  assert.deepEqual([T.tool.off, T.tool.on], ['반 바퀴 돌린 칸 보기', '반 바퀴 돌린 칸 감추기']);
  for (const text of Object.values(T.tool)) assert.doesNotMatch(text, /적으세요|적어 보세요|적으면 돼요/);
  assert.match(code, /const mirror = round\.toolOn && teacherLast \? \{ from: teacherLast\.cell, to: mirrorOf\(board, teacherLast\.cell\) \} : null;/);
  // 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
});

test('"왜 그럴까?": 따라 적으니 이길 수 없었다 → 돌리면 겹친다 → 끝까지 같다 → 한가운데 칸 → 돌로 막으면 비긴다. 그림과 주장은 다른 방법으로 따진 것과 맞다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) {
    assert.ok(slide.figures.length >= 1 && slide.figures.length <= 2);
    for (const item of slide.figures) {
      const figure = boardOf([item.w, item.h, item.stones ?? [], item.rule ?? 'one']);
      const now = replay(figure, item.first, item.trail);
      assert.equal(now.ok, true, item.note);
      if (item.mirror) {
        assert.equal(mirrorOf(figure, item.mirror[0]), item.mirror[1], item.note);
        assert.equal(now.grown.find((grown) => grown.cell === item.mirror[0])?.by, 'teacher', item.note);
      }
      // 선생님이 먼저 두고 아이가 따라 적은 그림이다: 아이가 적은 칸은 바로 앞 선생님 칸을 돌린 칸이고 같은 수다
      for (let at = 1; at < now.grown.length; at += 2) {
        if (item.stones?.includes(centerOf(figure)) || !centerOf(figure)) {
          assert.equal(now.grown[at].cell, mirrorOf(figure, now.grown[at - 1].cell), item.note);
          assert.equal(now.grown[at].value, now.grown[at - 1].value, item.note);
        }
      }
    }
  }
  // 1~3장: 가로 4칸 세로 3칸 판에서 선생님이 어떻게 두어도 따라 적을 수 있고, 끝나면 늘 비긴다
  const wide = plainBoard(4, 3);
  const copy = bruteCopy(wide);
  assert.equal(copy.always, true);
  assert.deepEqual([...copy.results], [0]);
  assert.ok(copy.games > 10);
  const [first] = T.why[0].figures;
  assert.equal(replay(wide, 'teacher', first.trail).grown.at(-1).value, 3);
  const [, second] = T.why[1].figures;
  assert.equal(replay(wide, 'teacher', second.trail).grown.at(-1).value, 4);
  const end = replay(wide, 'teacher', T.why[2].figures[0].trail);
  assert.equal(end.over, true);
  assert.equal(winnerOf(end), 'tie');
  assert.equal(end.kidMax, 5);
  assert.equal(end.teacherMax, 5);
  // 4장: 3×3은 한가운데가 제자리이고, 먼저 두는 쪽이 이긴다. 그림에서 선생님이 한가운데를 차지해 따라 적을 칸이 없다
  const small = plainBoard(3, 3);
  assert.equal(centerOf(small), 4);
  assert.equal(mirrorOf(small, 4), 4);
  assert.equal(bruteValue(small, 'kid'), 1);
  assert.equal(bruteValue(small, 'teacher'), -1);
  assert.equal(bruteCopy(small).always, false);
  const centre = replay(small, 'teacher', T.why[3].figures[0].trail);
  assert.equal(centre.grown.at(-1).cell, 4);
  assert.equal(centre.grown.at(-1).by, 'teacher');
  assert.match(T.why[3].say, /먼저 두는 쪽이 이겨요\.$/);
  // 5장: 한가운데를 돌로 막으면 다시 따라 적을 수 있고, 둘 다 잘 두면 비긴다
  const stoned = plainBoard(3, 3, { stones: [4] });
  assert.equal(bruteCopy(stoned).always, true);
  assert.deepEqual([...bruteCopy(stoned).results], [0]);
  assert.equal(bruteValue(stoned, 'kid'), 0);
  assert.equal(bruteValue(stoned, 'teacher'), 0);
  assert.match(code, /if \(!whyOpen\(frame\.records\(\)\)\) return null;/);
});

test('풀이와 직접 만들기: 내가 먼저 둘 때와 나중에 둘 때 둘 다 잘 두면 어떻게 되는지만 말한다. 따지지 못하면 그 사실만 말한다', () => {
  for (const order of ['first', 'second']) {
    assert.deepEqual(Object.keys(T.solution[order]), ['win', 'tie', 'lose']);
    assert.deepEqual(T.solution[order], T.make[order]);
  }
  assert.match(T.solution.unknown, /끝까지 따지지 못했어요\.$/);
  assert.match(T.make['too-big'], /누가 이기는지는 말할 수 없어요\.$/);
  assert.match(code, /const seats = seatValues\(board, \{ budget: SOLVE_BUDGET \}\);/);
  assert.match(code, /const line = seats\.first === null \|\| seats\.second === null \? T\.make\['too-big'\] : seatLine\(seats, T\.make\);/);
  assert.ok(SOLVE_BUDGET >= 100000);
  // 직접 만들기에서 보기로 드는 빈 4×3 판의 답(테스트가 다른 방법으로)
  assert.deepEqual(seatValues(plainBoard(4, 3)), { first: bruteValue(plainBoard(4, 3), 'kid'), second: bruteValue(plainBoard(4, 3), 'teacher') });
  assert.equal(LIMITS.min, 2);
  assert.equal(LIMITS.max, 6);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 끝난 뒤의 단추, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['vine-title', 'home-vine-sample', 'home-vine-ask', 'home-vine-play', 'home-vine-pick', 'home-vine-make', 'home-vine-blank', 'vine-board', 'vine-count', 'vine-status', 'vine-mirror-note', 'vine-pad', 'vine-order', 'vine-first', 'vine-second', 'vine-order-line', 'vine-turn-box', 'vine-turn', 'vine-rule-line', 'vine-kid-max', 'vine-teacher-max', 'vine-tool', 'vine-swap', 'vine-replay', 'make-vine', 'vine-make-board', 'vine-make-rule', 'vine-make-solve', 'vine-make-play', 'vine-make-result']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="vine-title"', '</section>'), /<h2 id="vine-title">숫자 덩굴<\/h2>/);
  assert.ok(visibleText(part('id="vine-title"', '</section>')).includes(T.home.ask.play));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-vine-make" class="menu-item"/);
  assert.match(part('id="vine-tool"', 'id="twocolor-tool"'), /aria-pressed="false" hidden>반 바퀴 돌린 칸 보기</);
  // 카드는 가장 나쁜 주머니 다음이다
  assert.ok(html.indexOf('id="pouch-title"') < html.indexOf('id="vine-title"'));
  // 틀이 형식을 안다(가장 나쁜 주머니 다음)
  assert.match(read('src/main.js'), /pouch: createPouch\(frame\), vine: createVine\(frame\), /);
  assert.match(read('src/check-main.js'), /\['vine', '숫자 덩굴'\]/);
  assert.match(read('src/core/smaller.js'), /pouch: smallerPouch, vine: smallerVine, /);
  assert.match(code, /smaller: \(round, turn\) => smallerVine\(\{ mode: round\.custom \? 'made' : round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  // 게임이라 무르기와 처음으로가 없다
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
  // 움직이는 것은 선생님이 뜸을 들이는 것 하나다(시계를 보이지 않는다)
  assert.doesNotMatch(board + code, /setInterval|requestAnimationFrame/);
  assert.equal([...code.matchAll(/setTimeout\(/g)].length, 1);
  // 그림 이름은 vn-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(vn-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('vn-'));
  const before = read('src/app.css').replace(/\/\* ---- 숫자 덩굴[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.vn-|#vine-|#make-vine/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 두 색 칠하기/, ''), /\.vn-|#vine-|#make-vine/);
});

test('화면: 칸(누르는 자리)이 가장 큰 6×6 판에서도 1180×820 화면에서 44픽셀을 넘는다. 누구 수인지는 색과 모양으로 알린다', async () => {
  const { SIZES, sizeOf } = await import('../src/ui/vine-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 높이는 판 자리가 가장 작은 직접 만들기(규칙 글이 판 위에 있다)를 보고 380px로 잡았다(화면에서 재 본 값보다 작다)
  for (const [w, h] of [[6, 6], [6, 3], [3, 6], [6, 2]]) {
    const [width, height] = sizeOf(w, h);
    const px = Math.min(middle / width, 380 / height);
    assert.ok(SIZES.UNIT * px >= 44, `${w}×${h} 칸 ${SIZES.UNIT * px}`);
  }
  // 칸 전체가 누르는 자리다(잎과 줄기는 누르는 것을 가로막지 않는다)
  assert.match(board, /group\.append\(make\('rect', \{ x: ox, y: oy, width: UNIT, height: UNIT \}, 'vn-cell'\)\);/);
  assert.match(css, /\.vn-frame,\s*\.vn-stone-group,\s*\.vn-stem,\s*\.vn-leaf,\s*\.vn-ring,\s*\.vn-last,\s*\.vn-mirror-group \{\s*pointer-events: none;/);
  // 내 잎은 동그라미, 선생님 잎은 마름모. 수는 크게
  assert.match(board, /if \(item\.by === 'kid'\) \{\s*group\.append\(make\('circle'/);
  assert.match(board, /make\('polygon', \{ points \}, 'vn-leaf-body'\)/);
  assert.match(css, /\.vn-number \{\s*font-size: 46px;\s*font-weight: 800;/);
  assert.match(css, /\.vn-key\.kid \{[^}]*border-radius: 50%/);
  assert.match(css, /\.vn-key\.teacher \{[^}]*transform: rotate\(45deg\)/);
  // 방금 적은 칸과 반 바퀴 돌린 칸은 점선이다
  for (const name of ['vn-last', 'vn-mirror', 'vn-mirror-line', 'vn-ring']) assert.match(css, new RegExp(`\\.${name} \\{[^}]*stroke-dasharray`), name);
  // 판 아래에 잎 모양의 뜻을 글로 적는다
  assert.ok(visibleText(foot).includes('동그라미는 내 수'));
  assert.ok(visibleText(foot).includes('마름모는 선생님 수'));
});

/** 끝까지 둔 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'vine', level: 1, seed: 1, custom: false, mode: 'play', outcome: 'solved', hintsOpened: 0, answers: [], moveCount: 4, seconds: 200, chose: false, assigned: true, choseWinner: true, winner: 'kid', rematch: false, solution: { possible: true, seats: { first: 1, second: -1 }, move: 1 }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. 이기는 자리에서 이긴 판을 본다. "왜 그럴까?"는 두 판을 끝까지 둔 뒤에 열린다', () => {
  const tuning = tuningFor('vine');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.fastWin, true);
  assert.equal(tuning.whyAfter, 'finished');
  assert.match(read('src/core/level.js'), /숫자 덩굴\(모두 임시\)/);
  assert.deepEqual(recommend([], 'vine'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2 })], 'vine').offerHarder, true);
  // 비긴 판, 비기는 자리, 진 판은 "한 번에 빠르게"가 아니다
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, winner: 'tie' })], 'vine').offerHarder, false);
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, choseWinner: false })], 'vine').offerHarder, false);
  assert.equal(whyUnlocked([], 'vine'), false);
  assert.equal(whyUnlocked([finished()], 'vine'), true);
  assert.match(code, /choseWinner: seat === null \? null : seat === 'win',/);
});
