// 점 지워 네모 없애기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(꼭짓점을 나누지 않는 정사각형이 k개면 적어도 k개를 지운다)은 "왜 그럴까?"에서만, 이름(비둘기집 원리, 자리 세기)은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/nosquare-ladder.js';
import { MAX_SIDE, solve } from '../src/core/nosquare.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { breaksAll, bruteFewest, brutePacking, bruteSquares, isSquare } from './helpers/brute-nosquare.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/nosquare.json'));
const html = read('index.html');
const code = read('src/formats/nosquare.js');
const board = read('src/ui/nosquare-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 7, f: 3, n: 5, no: 3, total: 10, face: '', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'n', 'tilt', 'holes', 'removed', 'marks', 'show', 'numbers'];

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
const pad = part('id="nosquare-pad"', 'id="mirrors-pad"');
const foot = part('id="nosquare-count"', 'id="mirrors-count"');
const own = [part('id="nosquare-title"', 'id="mirrors-title"'), part('id="nosquare-tool"', 'id="mirrors-tool"'), part('id="nosquare-board"', 'id="mirrors-board"'), foot, pad, part('id="make-nosquare"', 'id="make-mirrors"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const plain = (n, holes = []) => ({ n, tilt: false, holes });
/** 그림 하나의 남은 정사각형(다른 방법) */
const leftOf = (item) => bruteSquares(item.n, { tilt: item.tilt, gone: [...(item.holes ?? []), ...(item.removed ?? [])] });

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '점 지워 네모 없애기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['3×3 판', '4×4 판', '빠진 점이 있는 판', '비스듬한 것도', '큰 판', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'four', 'holes', 'small', 'tilt']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'four', 'holes', 'made', 'small', 'tilt']);
  assert.deepEqual(Object.keys(T.asks).sort(), ['big', 'four', 'holes', 'made', 'small', 'tilt']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. "이보다 더 적게 지우는 것은 안 돼요"는 가장 적은 수에 닿았을 때만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  // 정사각형이 모두 없어지면 가장 적은 수일 때 끝나고, 아니면 지운 수를 말하고 더 적게 지워도 될지 묻는다. "여기까지 할래요"로도 끝난다
  assert.match(code, /if \(k === solution\.fewest\) \{\s*round\.answers\.push\(\{ t: frame\.stamp\(\), answer: `done:\$\{k\}`, correct: true, guess: null \}\);/);
  assert.match(code, /if \(after === 0 && \(before > 0 \|\| restore\)\) \{\s*clear\(round\.removed\.length\);/);
  // 지운 수는 앞서 모두 없앴을 때의 가장 적은 수와 견준다
  assert.match(code, /const before = round\.completions\.length === 0 \? null : Math\.min\(\.\.\.round\.completions\);/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.equal(fill(T.play.clear, { k: 3 }), '정사각형이 하나도 남지 않았어요. 점 3개를 지웠어요. 더 적게 지워도 될까요?');
  assert.equal(fill(T.right.best, { k: 4 }), '점 4개를 지워 정사각형을 모두 없앴어요. 이보다 더 적게 지우는 것은 안 돼요.');
  const limit = /이보다 더 적게|더 적게 지울 수는/;
  for (const [path, text] of strings) if (limit.test(text)) assert.ok(['right.best', 'status.done'].includes(path), path);
  assert.match(code, /if \(round\.done && round\.answers\.at\(-1\)\?\.answer\?\.startsWith\('done'\)\) return T\.status\.done;/);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 지운 점, 남은 정사각형, 지금까지 가장 적게 지운 점만 적는다. 가장 적은 수는 판이 끝나기 전에 말하지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|removeCount|wrongCount|solution\.fewest/, line.trim());
  assert.match(visibleText(foot), /지운 점\s+0\s+개/);
  assert.match(visibleText(foot), /남은 정사각형\s+0\s+개/);
  assert.match(visibleText(foot), /지금까지 가장 적게 지운 점/);
  for (const text of Object.values(T.play)) assert.doesNotMatch(text, /이보다|안 돼요/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 어떤 정사각형을 세는지 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const kind of ['plain', 'tilt']) for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${T.rules[kind]} ${ask}`) <= 3);
  assert.equal(`${T.rules.plain} ${T.asks.small}`, '점을 누르면 지우고, 다시 누르면 돌려놓아요. 남은 점 넷이 반듯한 정사각형의 꼭짓점이 되면 안 돼요. 점을 가장 적게 지워 볼까요?');
  assert.match(T.rules.tilt, /반듯하든 비스듬하든 정사각형의 꼭짓점이 되면 안 돼요\.$/);
  assert.match(code, /ruleLine: \(round\) => `\$\{T\.rules\[round\.board\.tilt \? 'tilt' : 'plain'\]\} \$\{T\.asks\[round\.mode\]\}`,/);
  // 판 옆에도 세는 정사각형을 적는다
  assert.match(code, /\$\('nosquare-kind'\)\.textContent = T\.kinds\[board\.tilt \? 'tilt' : 'plain'\];/);
  assert.match(T.kinds.plain, /반듯한 정사각형만 세요\.$/);
  assert.match(T.kinds.tilt, /비스듬한 정사각형도 세요\.$/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 100);
  const mine = guides[88];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^판의 크기와 셀 정사각형, 빠진 자리를 정하면/);
  assert.match(mine, /점이 빠져 있는데도 지울 점이 줄지 않는 판도 찾을 수 있을까요\?$/);
  // 그런 판이 정말 있다: 4×4 판(반듯한 것만)에서 가장자리 점 하나가 빠져도 4개
  assert.deepEqual([bruteFewest(plain(4)), bruteFewest(plain(4, [1]))], [4, 4]);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|나누지 않|비둘기|자리 세기|적어도/, hint);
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
  assert.equal(fill(T.labels.board, { n: 5 }), '가로세로 5점 판');
  assert.equal(fill(T.play['clear-more'], { k: 6, n: 5 }), '점 6개를 지웠어요. 지금까지 가장 적게 지운 것은 5개예요.');
  assert.equal(fill(T.make.answer, { k: 4 }), '점 4개를 지우면 정사각형이 모두 없어져요. 모든 경우를 해 봤어요. 한 가지를 그려 둘게요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.kinds), ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.say, ...Object.entries(T.make).filter(([key]) => !['size', 'picture'].includes(key)).map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of Object.values(T.status)) assert.ok([...text].length <= 22, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  assert.match(T.solution.note, /요$/);
  assert.match(T.make.picture, /요$/);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('까닭과 이름은 "왜 그럴까?"에서만 말하고, 이름(비둘기집 원리, 자리 세기)은 그 끝 장에서만 꺼낸다. 도구는 무엇을 하라고 말하지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, /비둘기집|자리 세기/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /나누지 않|적어도|비둘기/, path);
  }
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다
  assert.doesNotMatch(own, /나무 심기|÷|짝수|홀수|두 색|세 색|같은 색|다른 색|색마다|한 색|나머지|바뀌지 않|무늬|제곱|공약수|배수|이진/);
  assert.match(T.why.at(-1).say, /이것을 비둘기집 원리라고 불러요\./);
  // 같은 생각을 먼저 만난 형식(조각 못 들어가게 막기)과, 정사각형을 센 형식(판 속 정사각형 세기)을 이어 준다
  assert.ok(T.why.at(-1).say.includes(JSON.parse(read('src/content/block.json')).title));
  assert.ok(JSON.parse(read('src/content/block.json')).why.some((slide) => slide.say.includes('자리 세기')));
  assert.ok(T._설명.includes(JSON.parse(read('src/content/squares.json')).title));
  // 도구의 이름: 하는 일만 말한다. 다른 형식의 도구 이름과 겹치지 않는다
  assert.deepEqual([T.tool.off, T.tool.on], ['점마다 정사각형 수 보기', '정사각형 수 감추기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'nosquare.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    assert.ok(!JSON.stringify(other).includes('정사각형 수 보기'), name);
  }
  // 도구는 남은 점마다 그 점을 쓰는 남은 정사각형의 수만 적는다. 처음 켜면 힌트 하나로 센다
  assert.match(code, /numbers: toolOn \? busyOf\(board, round\.removed\) : null,/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
});

test('"왜 그럴까?": 가운데 점 하나가 넷에 → 꼭짓점을 나누지 않는 넷 → 3×3 판은 하나로는 안 된다 → 5×5 판은 세기로 모자람 → 이름. 그림을 다른 방법으로 다시 센다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  for (const slide of T.why) {
    for (const item of slide.figures) {
      // 짚은 정사각형과 보이는 정사각형은 정말 그 판의 정사각형이다(꼭짓점은 도는 차례대로)
      for (const four of [...(item.marks ?? []), ...(item.show ? [item.show] : [])]) {
        assert.ok(isSquare(item.n, four, { tilt: item.tilt }), four.join(','));
        const at = (point) => [point % item.n, Math.floor(point / item.n)];
        const side = (a, b) => (at(a)[0] - at(b)[0]) ** 2 + (at(a)[1] - at(b)[1]) ** 2;
        assert.equal(new Set([0, 1, 2, 3].map((i) => side(four[i], four[(i + 1) % 4]))).size, 1);
      }
      if (item.show) assert.ok(leftOf(item).some((four) => four.join(',') === [...item.show].sort((a, b) => a - b).join(',')), item.note);
    }
  }
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 3×3 판의 반듯한 정사각형은 다섯 개이고 가운데 점은 넷에 들어 있다. 두 개로 모두 깨진다(가장 적은 수)
  const [numbered, two] = first.figures;
  const squares3 = bruteSquares(3, { tilt: false });
  assert.equal(squares3.length, 5);
  assert.ok(numbered.numbers);
  assert.equal(squares3.filter((four) => four.includes(4)).length, 4);
  assert.ok(breaksAll(plain(3), two.removed));
  assert.equal(two.removed.length, bruteFewest(plain(3)));
  assert.match(first.say, /^선생님은 3×3 판에서 반듯한 정사각형 다섯 개를 찾았어요\./);
  // 둘째 장: 짚은 넷은 꼭짓점을 나누지 않고, 지운 넷으로 모두 깨진다(4×4 판의 가장 적은 수)
  const [apart, four] = second.figures;
  assert.equal(apart.marks.length, 4);
  assert.equal(new Set(apart.marks.flat()).size, 16);
  assert.ok(breaksAll(plain(4), four.removed));
  assert.equal(four.removed.length, 4);
  assert.equal(bruteFewest(plain(4)), 4);
  // 셋째 장: 3×3 판에서는 나누지 않는 정사각형이 하나뿐인데도 점 하나로는 어디를 지워도 남는다. 귀퉁이, 가장자리, 가운데를 하나씩 지운 그림
  assert.equal(brutePacking(squares3), 1);
  for (let point = 0; point < 9; point++) assert.ok(bruteSquares(3, { tilt: false, gone: [point] }).length > 0);
  assert.deepEqual(third.figures.map((item) => item.removed), [[0], [1], [4]]);
  assert.match(third.say, /^어, /);
  // 넷째 장: 5×5 판에서 나누지 않는 정사각형은 5개까지(모든 경우), 가장 적게 지우는 수는 8개
  const [five, eight] = fourth.figures;
  assert.equal(five.marks.length, 5);
  assert.equal(new Set(five.marks.flat()).size, 20);
  assert.equal(brutePacking(bruteSquares(5, { tilt: false })), 5);
  assert.equal(eight.removed.length, 8);
  assert.ok(breaksAll(plain(5), eight.removed));
  assert.equal(solve(plain(5)).fewest, 8);
  assert.match(fourth.say, /5개까지 고를 수 있어요\./);
  assert.match(fourth.say, /8개를 지워야 했어요\./);
  // 끝 장: 넷 가운데 셋만 지우면(셋 다 다른 정사각형의 꼭짓점) 하나는 지운 꼭짓점이 없다
  const [last] = fifth.figures;
  assert.equal(last.removed.length, 3);
  const untouched = last.marks.filter((corners) => !corners.some((point) => last.removed.includes(point)));
  assert.equal(untouched.length, 1);
  assert.deepEqual(untouched[0], last.show);
});

test('풀이와 직접 만들기: 가장 적게 지운 한 가지를 그려 보인다. 선생님은 모든 경우를 해 봤다고 말하고, 끝까지 못 따지면 그렇게 말한다', () => {
  assert.equal(fill(T.solution.say, { k: 4 }), '이 판은 점 4개를 지우면 정사각형이 모두 없어져요. 한 가지를 보여 줄게요.');
  assert.match(T.make.answer, /모든 경우를 해 봤어요\./);
  assert.match(T.make['too-long'], /^선생님이 끝까지 따지지 못했어요\./);
  assert.match(code, /const result = fewestRemoval\(board, \{ limit: MAKE_LIMIT \}\);\s*if \(!result\.done\) \{/);
  // 따져 준 뒤에 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-nosquare"', 'id="make-mirrors"');
  for (const id of ['nosquare-make-fewer', 'nosquare-make-n', 'nosquare-make-more', 'nosquare-make-kind', 'nosquare-make-board', 'nosquare-make-solve', 'nosquare-make-result', 'nosquare-make-play', 'nosquare-make-picture']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.match(make, /data-kind="plain"[^>]*>반듯한 것만</);
  assert.match(make, /data-kind="tilt"[^>]*>비스듬한 것도</);
  assert.match(make, /id="nosquare-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="nosquare-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /\$\('nosquare-stop'\)\.hidden = !\(playing && round\.best !== null\);/);
  assert.match(code, /bestOf: \(round\) => \(round\.best === null \? null : \{ value: -round\.best, name: fill\(T\.notebook\.best, \{ k: round\.best \}\) \}\),/);
  assert.equal(MAX_SIDE, 6);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['nosquare-title', 'home-nosquare-sample', 'home-nosquare-ask', 'home-nosquare-play', 'home-nosquare-pick', 'home-nosquare-make', 'home-nosquare-blank', 'nosquare-board', 'nosquare-count', 'nosquare-status', 'nosquare-removed', 'nosquare-left', 'nosquare-best-line', 'nosquare-best', 'nosquare-pad', 'nosquare-kind', 'nosquare-tool-note', 'nosquare-next', 'nosquare-stop', 'nosquare-tool', 'make-nosquare']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="nosquare-title"', '</section>'), /<h2 id="nosquare-title">점 지워 네모 없애기<\/h2>/);
  assert.ok(visibleText(part('id="nosquare-title"', '</section>')).includes(T.home.ask.small));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-nosquare-make" class="menu-item"/);
  assert.match(pad, /id="nosquare-stop"[^>]*hidden>여기까지 할래요</);
  assert.match(pad, /id="nosquare-next"[^>]*>다른 정사각형 보기</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="nosquare-tool"', 'id="why"'), /id="nosquare-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 통 세 개로 물 재기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="jugs-title"') < html.indexOf('id="nosquare-title"'));
  assert.ok(html.indexOf('id="nosquare-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 통 세 개로 물 재기 다음)
  assert.match(read('src/main.js'), /jugs: createJugs\(frame\), nosquare: createNosquare\(frame\), /);
  assert.match(read('src/check-main.js'), /\['nosquare', '점 지워 네모 없애기'\]/);
  assert.match(read('src/core/smaller.js'), /jugs: smallerJugs, nosquare: smallerNosquare, /);
  assert.match(code, /smaller: \(round, turn\) => smallerNosquare\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 nq-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(nq-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('nq-'));
  const before = read('src/app.css').replace(/\/\* ---- 점 지워 네모 없애기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.nq-|#nosquare-|#make-nosquare/);
});

test('화면: 누르는 자리가 가장 큰 6×6 판에서도 1180×820 화면에서 44픽셀을 넘는다. 선과 수는 누르는 것을 막지 않는다. 표시는 색만이 아니다', async () => {
  const { SIZES } = await import('../src/ui/nosquare-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이는 몇 줄에 몇 개씩과 같이 370px로 잡는다. 누르는 자리는 점마다 UNIT × UNIT 네모다
  const span = (n) => (n - 1) * SIZES.UNIT + 2 * SIZES.PAD;
  const side = (n) => Math.min(middle / span(n), 370 / span(n)) * SIZES.UNIT;
  assert.ok(side(MAX_SIDE) >= 44, `6×6 ${side(MAX_SIDE)}`);
  assert.equal(SIZES.PAD * 2, SIZES.UNIT);
  assert.match(board, /width: UNIT, height: UNIT, 'data-point': point/);
  // 빠진 자리는 누를 수 없다
  assert.match(board, /if \(gone\.has\(point\)\) continue;/);
  for (const name of ['nq-grid', 'nq-dot', 'nq-gone', 'nq-hole', 'nq-show', 'nq-corner', 'nq-mark', 'nq-num-bg', 'nq-number']) assert.match(css, new RegExp(`\\.${name} \\{[^}]*pointer-events: none;`), name);
  // 색만으로 알리지 않는다: 지운 점은 점선 고리, 빠진 자리는 ×, 보이는 정사각형은 굵은 선과 꼭짓점 고리
  assert.match(css, /\.nq-gone \{[^}]*fill: none;[^}]*stroke-dasharray/);
  assert.match(board, /'nq-hole'/);
  assert.match(board, /'nq-corner'/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'nosquare', level: 1, seed: 1, custom: false, mode: 'small', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done:2', correct: true, guess: null }], wrongCount: 0, removeCount: 2, seconds: 20, solution: { possible: true, fewest: 2, removed: [0, 4] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('nosquare');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /점 지워 네모 없애기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'nosquare'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'nosquare'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'nosquare').offerHarder, false);
  assert.equal(whyUnlocked([], 'nosquare'), false);
  assert.equal(whyUnlocked([finished()], 'nosquare'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'nosquare'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: true, fewest: solution\.fewest, removed: solution\.removed \},/);
});
