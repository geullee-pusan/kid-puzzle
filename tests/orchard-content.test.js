// 몇 줄에 몇 개씩 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(나무마다 지나는 줄을 더하면 한 줄이 세 번씩 세어진다)은 "왜 그럴까?"에서만, 이름(과수원 문제)과 나누는 식은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/orchard-ladder.js';
import { MAX_SIDE, solve } from '../src/core/orchard.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteLines, bruteMax, bruteRows, cappedMax, collinear, plainGroup } from './helpers/brute-orchard.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/orchard.json'));
const html = read('index.html');
const code = read('src/formats/orchard.js');
const board = read('src/ui/orchard-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 7, f: 3, n: 5, no: 3, total: 10, face: '', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'w', 'h', 'per', 'planted', 'numbers', 'marks', 'probe', 'table'];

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
const pad = part('id="orchard-pad"', 'id="twopiece-pad"');
const foot = part('id="orchard-count"', 'id="twopiece-count"');
const own = [part('id="orchard-title"', 'id="twopiece-title"'), part('id="orchard-tool"', 'id="twopiece-tool"'), part('id="orchard-board"', 'id="twopiece-board"'), foot, pad, part('id="make-orchard"', 'id="make-twopiece"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const field = (w, h, trees, per = 3) => ({ w, h, trees, per });
/** 나무마다 그 나무를 지나는 세는 줄의 수(다른 방법) */
const bruteAt = (item) => {
  const { counted } = bruteRows(field(item.w, item.h, item.planted.length, item.per), item.planted);
  return item.planted.map((point) => counted.filter((group) => group.includes(point)).length);
};

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '몇 줄에 몇 개씩');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['작은 밭', '네모 밭', '비스듬한 줄', '한 줄에 네 그루', '큰 밭', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'four', 'slant', 'small', 'square']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'four', 'made', 'slant', 'small', 'square']);
  assert.deepEqual(Object.keys(T.asks).sort(), ['big', 'four', 'made', 'slant', 'small', 'square']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. "이보다 더 많은 줄은 안 돼요"는 가장 많은 줄에 닿았을 때만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  // 다 심었을 때 가장 많은 줄이면 끝나고, 아니면 줄의 수를 말하고 더 많은 줄도 될지 묻는다. "여기까지 할래요"로도 끝난다
  assert.match(code, /if \(k === solution\.max\) \{\s*round\.answers\.push\(\{ t: frame\.stamp\(\), answer: `done:\$\{k\}`, correct: true, guess: null \}\);/);
  assert.match(code, /if \(round\.planted\.length === round\.board\.trees\) \{\s*full\(rows\.counted\.length, overLine\);/);
  // 다 심은 줄의 수는 앞서 다 심었을 때와 견준다
  assert.match(code, /const before = round\.completions\.length === 0 \? null : Math\.max\(\.\.\.round\.completions\);/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.equal(fill(T.play.full, { k: 6 }), '나무를 다 심었어요. 줄이 6개예요. 더 많은 줄도 될까요?');
  assert.equal(fill(T.right.best, { k: 10 }), '줄 10개를 만들었어요. 이보다 더 많은 줄은 안 돼요.');
  const limit = /이보다 더 많은|더 많은 줄은 안/;
  for (const [path, text] of strings) if (limit.test(text)) assert.ok(['right.best', 'status.done'].includes(path), path);
  assert.match(code, /if \(round\.done && round\.answers\.at\(-1\)\?\.answer\?\.startsWith\('done'\)\) return T\.status\.done;/);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 심은 나무, 세는 줄, 세지 않는 줄, 지금까지 가장 많은 줄만 적는다. 가장 많은 줄의 수는 판이 끝나기 전에 말하지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|removeCount|wrongCount|plantCount|solution\.max/, line.trim());
  assert.match(visibleText(foot), /0\s+그루 가운데\s+0\s+그루 심었어요/);
  assert.match(visibleText(foot), /세는 줄\s+0\s+개/);
  assert.match(visibleText(foot), /세지 않는 줄/);
  assert.match(visibleText(foot), /지금까지 가장 많은 줄/);
  for (const text of Object.values(T.play)) assert.doesNotMatch(text, /이보다|까지 만들 수/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다. 세지 않는 줄과 다 심었다는 말은 한 판에 한 번만 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /if \(rows\.over\.length > 0 && !round\.overSaid\) \{\s*round\.overSaid = true;/);
  assert.match(code, /if \(!round\.fullTapSaid\) \{\s*round\.fullTapSaid = true;/);
  assert.equal(fill(T.play['over-first'], { n: 4, k: 3 }), '나무가 4그루 선 곧은 줄은 세지 않아요. 꼭 3그루 선 줄만 세어요.');
});

test('규칙 설명은 세 문장 안이다. 가로, 세로, 비스듬한 곧은 줄에 꼭 정한 수만큼 서야 세고 더 많으면 세지 않는다고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${fill(T.rules.plant, VALUES)} ${ask}`) <= 3);
  assert.equal(`${fill(T.rules.plant, { n: 9, k: 3 })} ${T.asks.slant}`, '점에 나무 9그루를 심어요. 가로, 세로, 비스듬한 곧은 줄에 나무가 꼭 3그루 서면 한 줄로 세고, 더 많이 서면 세지 않아요. 비스듬한 줄도 써서 줄을 가장 많이 만들어 볼까요?');
  assert.match(code, /ruleLine: \(round\) => `\$\{fill\(T\.rules\.plant, \{ n: round\.board\.trees, k: round\.board\.per \}\)\} \$\{T\.asks\[round\.mode\]\}`,/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 104);
  const mine = guides[83];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^밭의 크기와 나무 수, 한 줄에 설 나무 수를 정하면/);
  assert.match(mine, /나무를 한 그루 더 심었는데 줄이 줄어드는 밭도 찾을 수 있을까요\?$/);
  // 그런 밭이 정말 있다: 4×4 밭에서 12그루는 12줄, 13그루는 11줄
  assert.deepEqual([solve(field(4, 4, 12)).max, solve(field(4, 4, 13)).max], [12, 11]);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|건너뛰|두 점 갈|세 번씩|나무 심기|÷/, hint);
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
  assert.equal(fill(T.labels.board, { n: 5, k: 3 }), '가로 5점, 세로 3점 밭');
  assert.equal(fill(T.status.probe, { total: 3, n: 2 }), '이 줄에 점 3개, 나무 2그루');
  assert.equal(fill(T.play['full-fewer'], { k: 5, n: 7 }), '줄이 5개예요. 지금까지 가장 많은 줄은 7개예요.');
  assert.equal(fill(T.make.answer, { n: 9, k: 10 }), '나무 9그루로 줄을 10개까지 만들 수 있어요. 모든 경우를 해 봤어요. 한 가지를 그려 둘게요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.rules.plant, ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.say, ...Object.entries(T.make).filter(([key]) => !['size', 'count', 'picture'].includes(key)).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$|그루$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of Object.values(T.status)) assert.ok([...fill(text, { n: 24, total: 25 })].length <= 22, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  assert.match(T.solution.note, /요$/);
  assert.match(T.make.picture, /요$/);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭과 이름은 "왜 그럴까?"에서만 말하고, 이름(과수원 문제)과 나누는 식은 그 끝 장에서만 꺼낸다. 도구는 무엇을 하라고 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /과수원 문제|÷|3번씩 세어/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /건너뛰|옆으로 두 점|10줄|8줄/, path);
  }
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다
  assert.doesNotMatch(own, /나무 심기|÷|짝수|홀수|두 색|세 색|같은 색|다른 색|색마다|한 색|나머지|바뀌지 않|무늬/);
  assert.match(T.why.at(-1).say, /^이런 문제를 수학에서는 과수원 문제라고 불러요\./);
  // 도구의 이름: 하는 일만 말한다. 다른 형식의 도구 이름과 겹치지 않는다
  assert.deepEqual([T.tool.off, T.tool.on], ['줄 그어 보기', '줄 그만 긋기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'orchard.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    assert.ok(!JSON.stringify(other).includes('줄 그어 보기'), name);
  }
  // 줄 그어 보기는 두 점을 지나는 줄과 그 줄의 점과 나무의 수만 적는다
  assert.match(code, /return fill\(T\.status\.probe, \{ total: probe\.line\.points\.length, n: probe\.line\.points\.filter\(\(point\) => round\.planted\.includes\(point\)\)\.length \}\);/);
  // 처음 켜면 힌트 하나로 센다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
});

test('"왜 그럴까?": 9그루로 10줄 → 점을 건너뛰는 두 줄 → 너무 많이 선 줄 → 4×4 밭의 표 → 이름과 식. 그림의 줄과 수를 다른 방법으로 다시 센다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  const rowsOfItem = (item) => bruteRows(field(item.w, item.h, item.planted.length, item.per), item.planted).counted.length;
  // 첫 장: 3×3 밭에 다 심으면 8줄, 같은 9그루를 5×3 밭에 심으면 10줄(그 밭의 가장 많은 줄)
  const [square, wide] = first.figures;
  assert.equal(square.planted.length, 9);
  assert.equal(rowsOfItem(square), 8);
  assert.equal(wide.planted.length, 9);
  assert.equal(rowsOfItem(wide), 10);
  assert.equal(bruteMax(field(5, 3, 9)), 10);
  assert.match(first.say, /^선생님은 9그루로는 8줄이 가장 많은 줄 알았어요\./);
  // 둘째 장: 짚은 두 줄은 세는 줄이고 점 하나를 건너뛰는 줄(옆으로 두 점, 위아래로 한 점)이다. 4×4 밭에서 그런 줄은 점이 둘뿐이다
  const [marked, probe] = second.figures;
  const { counted } = bruteRows(field(5, 3, 9), marked.planted);
  for (const line of marked.marks) {
    assert.ok(counted.some((group) => group.join(',') === line.join(',')), line.join(','));
    assert.equal(plainGroup(5, line), false);
    assert.deepEqual([Math.abs((line[1] % 5) - (line[0] % 5)), Math.floor(line[1] / 5) - Math.floor(line[0] / 5)], [2, 1]);
  }
  assert.equal(counted.filter((group) => !plainGroup(5, group)).length, 2);
  assert.deepEqual(probe.probe, [0, 6]);
  const onProbe = Array.from({ length: 16 }, (_, c) => c).filter((c) => c === 0 || c === 6 || collinear(4, 0, 6, c));
  assert.equal(onProbe.length, 2);
  for (const group of bruteLines(4, 4)) if (group.length >= 3) assert.ok(plainGroup(4, group), group.join(','));
  assert.match(probe.note, /2개뿐이에요$/);
  // 셋째 장: 4×4 밭에 16그루면 4줄(가로, 세로, 긴 대각선 열 줄은 4그루씩이라 세지 않는다), 12그루로는 12줄(그 밭의 가장 많은 줄)
  const [full, twelve] = third.figures;
  const fullRows = bruteRows(field(4, 4, 16), full.planted);
  assert.equal(full.planted.length, 16);
  assert.equal(fullRows.counted.length, 4);
  assert.equal(fullRows.over.length, 10);
  assert.ok(fullRows.over.every((group) => group.length === 4));
  assert.equal(twelve.planted.length, 12);
  assert.equal(rowsOfItem(twelve), 12);
  assert.equal(bruteMax(field(4, 4, 12)), 12);
  // 넷째 장: 4×4 밭의 표(9~16그루). 12그루까지 늘다가 줄어든다
  const [table] = fourth.figures;
  assert.deepEqual(table.table, { w: 4, h: 4, per: 3, from: 9, to: 16 });
  const values = [9, 10, 11, 12, 13, 14, 15, 16].map((trees) => cappedMax(field(4, 4, trees)));
  assert.deepEqual(values, [8, 9, 10, 12, 11, 9, 7, 4]);
  assert.match(fourth.say, /^어, /);
  assert.match(table.note, /^13그루부터는 줄어요$/);
  // 끝 장: 나무마다 지나는 줄의 수를 더하면 30(10줄 × 3)과 24(8줄 × 3)
  const [ten, eight] = fifth.figures;
  assert.ok(ten.numbers && eight.numbers);
  assert.equal(bruteAt(ten).reduce((sum, value) => sum + value, 0), 30);
  assert.equal(bruteAt(eight).reduce((sum, value) => sum + value, 0), 24);
  assert.match(fifth.say, /30 ÷ 3 = 10줄, 24 ÷ 3 = 8줄이에요\.$/);
  assert.match(ten.note, /30이에요$/);
  assert.match(eight.note, /24예요$/);
  // 그림 그리는 코드: 표는 풀이 프로그램으로 세고, 나무마다의 수는 세는 줄로 센다
  assert.match(code, /item\.table \? tableCard\(item\.table, item\.note\)/);
  assert.match(code, /numbers: item\.numbers \? rowsAt\(board, item\.planted\) : null,/);
});

test('풀이와 직접 만들기: 가장 많은 줄의 한 가지를 그려 보인다. 선생님은 모든 경우를 해 봤다고 말한다', () => {
  assert.equal(fill(T.solution.say, { k: 10 }), '이 밭에서는 줄을 10개까지 만들 수 있어요. 한 가지를 보여 줄게요.');
  assert.match(T.make.answer, /모든 경우를 해 봤어요\./);
  // 따져 준 뒤에 밭을 고치면 앞의 밭에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-orchard"', 'id="make-twopiece"');
  for (const id of ['orchard-make-w-fewer', 'orchard-make-w', 'orchard-make-w-more', 'orchard-make-h-fewer', 'orchard-make-h', 'orchard-make-h-more', 'orchard-make-trees-fewer', 'orchard-make-trees', 'orchard-make-trees-more', 'orchard-make-per-fewer', 'orchard-make-per', 'orchard-make-per-more', 'orchard-make-board', 'orchard-make-solve', 'orchard-make-result', 'orchard-make-play', 'orchard-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.match(make, /id="orchard-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="orchard-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  // 세는 줄을 만든 적이 없으면(0줄) 공책에 남기지 않고 "여기까지 할래요"도 보이지 않는다
  assert.match(code, /\$\('orchard-stop'\)\.hidden = !\(playing && round\.best !== null && round\.best >= 1\);/);
  assert.equal(T.play['full-none'], '나무를 다 심었어요. 아직 세는 줄이 없어요. 나무 하나를 다른 점으로 옮겨 볼 수 있어요.');
  assert.match(code, /bestOf: \(round\) => \(round\.best === null \|\| round\.best < 1 \? null : \{ value: round\.best, name: fill\(T\.notebook\.best, \{ k: round\.best \}\) \}\),/);
  // 직접 만들기의 가장 큰 밭(5×5)도 모든 경우를 금방 따진다(6×6은 몇 초가 걸려서 두지 않는다)
  assert.equal(MAX_SIDE, 5);
});

test('index.html: 이 형식의 카드, 밭, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['orchard-title', 'home-orchard-sample', 'home-orchard-ask', 'home-orchard-play', 'home-orchard-pick', 'home-orchard-make', 'home-orchard-blank', 'orchard-board', 'orchard-count', 'orchard-status', 'orchard-total', 'orchard-planted', 'orchard-rows', 'orchard-over-line', 'orchard-over', 'orchard-best-line', 'orchard-best', 'orchard-pad', 'orchard-stop', 'orchard-tool', 'make-orchard']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="orchard-title"', '</section>'), /<h2 id="orchard-title">몇 줄에 몇 개씩<\/h2>/);
  assert.ok(visibleText(part('id="orchard-title"', '</section>')).includes(T.home.ask.small));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-orchard-make" class="menu-item"/);
  assert.match(pad, /id="orchard-stop"[^>]*hidden>여기까지 할래요</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="orchard-tool"', 'id="why"'), /id="orchard-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 뛰어넘어 없애기 다음이다
  assert.ok(html.indexOf('id="pegjump-title"') < html.indexOf('id="orchard-title"'));
  assert.ok(html.indexOf('id="orchard-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(뛰어넘어 없애기 다음)
  assert.match(read('src/main.js'), /pegjump: createPegjump\(frame\), orchard: createOrchard\(frame\), /);
  assert.match(read('src/check-main.js'), /\['orchard', '몇 줄에 몇 개씩'\]/);
  assert.match(read('src/core/smaller.js'), /pegjump: smallerPegjump, orchard: smallerOrchard, /);
  assert.match(code, /smaller: \(round, turn\) => smallerOrchard\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 or-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(or-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('or-'));
  const before = read('src/app.css').replace(/\/\* ---- 몇 줄에 몇 개씩[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.or-|#orchard-|#make-orchard/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 두 조각으로 가르기/, ''), /\.or-|#orchard-|#make-orchard/);
});

test('화면: 누르는 자리가 가장 큰 5×5 밭에서도 1180×820 화면에서 44픽셀을 넘는다. 줄은 누르는 것을 막지 않는다. 표시는 색만이 아니다', async () => {
  const { SIZES } = await import('../src/ui/orchard-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이는 뛰어넘어 없애기와 같이 370px로 잡는다. 누르는 자리는 점마다 UNIT × UNIT 네모다
  const side = (w, h) => Math.min(middle / ((w - 1) * SIZES.UNIT + 2 * SIZES.PAD), 370 / ((h - 1) * SIZES.UNIT + 2 * SIZES.PAD)) * SIZES.UNIT;
  assert.ok(side(MAX_SIDE, MAX_SIDE) >= 44, `5×5 ${side(MAX_SIDE, MAX_SIDE)}`);
  assert.equal(SIZES.PAD * 2, SIZES.UNIT);
  assert.match(board, /width: UNIT, height: UNIT, 'data-point': point/);
  // 줄과 나무는 누르는 것을 막지 않는다
  for (const name of ['or-row', 'or-over', 'or-mark', 'or-probe', 'or-on-probe', 'or-pick', 'or-tree']) assert.match(css, new RegExp(`\\.${name} \\{[^}]*pointer-events: none;`), name);
  // 색만으로 알리지 않는다: 세지 않는 줄은 점선, 줄 그어 보기는 긴 점선과 고리, 나무는 줄기와 잎
  assert.match(css, /\.or-over \{[^}]*stroke-dasharray/);
  assert.match(css, /\.or-probe \{[^}]*stroke-dasharray/);
  assert.doesNotMatch(css.match(/\.or-row \{[^}]*\}/)[0], /stroke-dasharray/);
  assert.match(board, /'or-trunk'/);
  assert.match(board, /'or-crown'/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'orchard', level: 1, seed: 1, custom: false, mode: 'small', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done:1', correct: true, guess: null }], wrongCount: 0, plantCount: 4, seconds: 30, solution: { possible: true, max: 1, planted: [0, 1, 2, 3] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('orchard');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /몇 줄에 몇 개씩\(모두 임시\)/);
  assert.deepEqual(recommend([], 'orchard'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'orchard'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'orchard').offerHarder, false);
  assert.equal(whyUnlocked([], 'orchard'), false);
  assert.equal(whyUnlocked([finished()], 'orchard'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'orchard'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: true, max: solution\.max, planted: solution\.planted \},/);
});
