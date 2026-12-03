// 두 거울 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(한 바퀴가 각으로 똑같이 나뉘면 칸마다 한 마리)은 "왜 그럴까?"에서만, 이름(부채꼴)과 식(360 ÷ 각 − 1)은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/mirrors-ladder.js';
import { ANGLES, SPOTS, slicesOf } from '../src/core/mirrors.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteCount, bruteLines } from './helpers/brute-mirrors.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/mirrors.json'));
const html = read('index.html');
const code = read('src/formats/mirrors.js');
const board = read('src/ui/mirrors-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 90, f: '가운데', n: 4, no: 3, total: 5, face: '', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'angle', 'spot', 'lines'];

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
const pad = part('id="mirrors-pad"', 'id="remake-pad"');
const foot = part('id="mirrors-count"', 'id="remake-count"');
const own = [part('id="mirrors-title"', 'id="remake-title"'), part('id="mirrors-tool"', 'id="remake-tool"'), part('id="mirrors-board"', 'id="remake-board"'), foot, pad, part('id="make-mirrors"', 'id="make-remake"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '두 거울');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['네 마리와 여섯 마리', '더 많이, 더 적게', '표 채우기', '어디에 두어도', '모두 찾기', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['all', 'every', 'four', 'more', 'table']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['all', 'every', 'four', 'made', 'more', 'table']);
  assert.deepEqual(Object.keys(T.asks).sort(), ['all', 'count', 'every', 'table']);
  assert.deepEqual(Object.keys(T.goals).sort(), ['all', 'count', 'every', 'table']);
  assert.deepEqual(Object.keys(T.spots), SPOTS);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 물고기는 늘 진짜와 거울 속을 모두 센다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  // 세는 법은 하나: "모두 n마리"(진짜 포함). 규칙 글과 판 아래가 이렇게 말한다
  assert.match(T.rules.base, /진짜와 거울 속을 모두 세요\.$/);
  assert.match(visibleText(foot), /보이는 물고기 모두\s+4\s+마리/);
  assert.match(visibleText(foot), /거울 사이의 각\s+90\s+도/);
  for (const [path, text] of strings) if (/마리/.test(text) && /\{n\}마리/.test(text) && !path.startsWith('table') && !path.startsWith('every') && !path.startsWith('tried') && !path.startsWith('solution')) assert.match(text, /모두 \{n\}마리|\{n\}마리가 되는|\{n\}마리 보|\{n\}마리예요|\{n\}마리는/, path);
  assert.equal(fill(T.right.count, { k: 90, n: 4 }), '90도에서 물고기가 모두 4마리 보여요.');
  assert.equal(fill(T.right.all, { n: 5, total: 5 }), '거울을 5도씩 돌려 만드는 각 가운데 모두 5마리가 되는 것은 이 5가지뿐이에요.');
  // 맞출 수가 되면 끝난다. 끝내는 곳은 둘(맞출 수가 되었을 때, 모두 찾기의 "여기까지 할래요")
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
  assert.match(code, /if \(board\.goal === 'count' && n === target\) \{\s*done\(\);/);
  assert.match(code, /if \(foundOf\(round\)\.length === frame\.solution\.angles\.length\) \{\s*done\(\);/);
  // 판 아래에는 지금 각과 보이는 수만 적는다. 몇 번 눌렀는지, 맞는 각은 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|moveCount|spotCount|solution\.angles/, line.trim());
  assert.doesNotMatch(code + board, /Math\.random/);
  // 실험이라 틀린 답이 없다
  assert.match(code, /wrongCount: 0,/);
  assert.doesNotMatch(code, /wrongCount \+= 1/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 눈이 어디서 보는지 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const ask of Object.values(T.asks)) assert.ok(sentenceCount(`${T.rules.base} ${fill(ask, VALUES)}`) <= 3);
  assert.equal(`${T.rules.base} ${fill(T.asks.count, { n: 4 })}`, '단추를 누르거나 나 거울 끝의 동그라미를 끌어 두 거울 사이의 각을 바꿔요. 눈에 보이는 물고기는 진짜와 거울 속을 모두 세요. 물고기가 모두 4마리 보이게 각을 맞춰 볼까요?');
  assert.match(code, /ruleLine: \(round\) => `\$\{T\.rules\.base\} \$\{fill\(T\.asks\[round\.board\.goal\], \{ n: round\.board\.targets\[0\] \}\)\}`,/);
  assert.match(visibleText(pad), /눈은 늘 두 거울 사이 한가운데에서 봐요\./);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 103);
  const mine = guides[89];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^각과 물고기 자리를 정하면/);
  assert.match(mine, /각은 그대로인데 물고기를 옮기면 수가 바뀌는 판도 찾을 수 있을까요\?$/);
  // 그런 판이 정말 있다: 100도에서 가운데는 3마리, 가 거울 쪽은 4마리(광선 추적)
  assert.deepEqual([bruteCount(100, 'mid'), bruteCount(100, 'low')], [3, 4]);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|부채꼴|나누어떨어|몫|÷/, hint);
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
  assert.equal(fill(T.labels.handle, { k: 120 }), '나 거울 끝, 각 120도');
  assert.equal(fill(T.play.row, { n: 6, k: 60 }), '모두 6마리는 60도에서 보였어요. 표에 적어 둘게요.');
  assert.equal(fill(T.make.answer, { k: 100, n: 3, total: 17 }), '100도에서 물고기가 모두 3마리 보여요. 이 자리에서 3마리가 되는 각은 17가지예요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.rules.base, ...Object.values(T.asks), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.say, T.solution.more, ...Object.entries(T.make).filter(([key]) => key !== 'angle').map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of Object.values(T.status)) assert.ok([...text].length <= 22, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  assert.match(T.solution.note, /요$/);
  assert.match(T.solution.spot, /요$/);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
  // 처음 화면 카드의 물음에는 수를 적지 않는다
  for (const text of Object.values(T.home.ask)) assert.doesNotMatch(text, /\d/, text);
});

test('까닭은 "왜 그럴까?"에서만, 이름(부채꼴)과 식(360 ÷ 각)은 그 끝 장에서만 꺼낸다. 도구는 무엇을 하라고 말하지 않는다', () => {
  const last = `why[${T.why.length - 1}]`;
  for (const [path, text] of strings) {
    if (!path.startsWith(last)) assert.doesNotMatch(text, /부채꼴|÷|360|나누어떨어|몫/, path);
    if (path.startsWith('why')) continue;
    assert.doesNotMatch(text, /한 칸에 한 마리|칸마다 한 마리|똑같이 나뉘/, path);
  }
  assert.match(T.why.at(-1).say, /이런 칸 모양을 부채꼴이라고 불러요\.$/);
  assert.match(T.why.at(-1).say, /360 ÷ 각 − 1마리예요\./);
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다
  assert.doesNotMatch(own, /나무 심기|÷|짝수|홀수|두 색|세 색|같은 색|다른 색|색마다|한 색|나머지|바뀌지 않|무늬|제곱|공약수|배수|이진|가장 적게|최소/);
  // 도구의 이름: 하는 일만 말한다. 다른 형식의 도구 이름과 겹치지 않는다
  assert.deepEqual([T.tool.off, T.tool.on], ['비친 거울 보기', '비친 거울 감추기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'mirrors.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    assert.ok(!JSON.stringify(other).includes('비친 거울'), name);
  }
  // 도구는 눈에 보이는 거울의 비친 모습만 그린다. 처음 켜면 힌트 하나로 센다
  assert.match(code, /lines: lines \? mirrorImages\(angle\) : null,/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
});

test('"왜 그럴까?": 네 칸에 한 마리씩 → 각이 작을수록 칸이 많다 → 100도는 칸이 맞지 않아 자리에 따라 다르다 → 이름. 그림의 수와 칸을 광선 추적으로 다시 센다', () => {
  assert.equal(T.why.length, 4);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  for (const slide of T.why) {
    for (const item of slide.figures) {
      assert.ok(ANGLES.includes(item.angle) && SPOTS.includes(item.spot), item.note);
      assert.equal(item.lines, true, item.note);
    }
  }
  const [first, second, third, fourth] = T.why;
  // 첫 장: 90도는 한 바퀴가 똑같은 네 칸이고, 물고기는 모두 네 마리
  assert.equal(bruteCount(90, 'mid'), 4);
  assert.deepEqual(slicesOf(90), [90, 90, 90, 90]);
  assert.deepEqual(bruteLines(90), [180, 270]);
  assert.match(first.say, /^선생님은 90도에서 물고기 네 마리를 봤어요\./);
  // 둘째 장: 60도는 여섯 칸에 여섯 마리, 45도는 여덟 칸에 여덟 마리
  assert.deepEqual(second.figures.map((item) => item.angle), [60, 45]);
  assert.deepEqual([bruteCount(60, 'mid'), bruteCount(45, 'mid')], [6, 8]);
  assert.deepEqual([slicesOf(60).length, slicesOf(45).length], [6, 8]);
  assert.deepEqual(bruteLines(60), [120, 180, 240, 300]);
  // 셋째 장: 100도는 뒤쪽에 좁은 칸(60도)이 남고, 가운데는 3마리, 가 거울 쪽은 4마리
  assert.match(third.say, /^어, /);
  assert.deepEqual(third.figures.map((item) => [item.angle, item.spot]), [[100, 'mid'], [100, 'low']]);
  assert.deepEqual([bruteCount(100, 'mid'), bruteCount(100, 'low')], [3, 4]);
  assert.deepEqual(bruteLines(100), [200, 260]);
  assert.deepEqual(slicesOf(100), [100, 100, 60, 100]);
  // 끝 장: 120도는 세 칸에 세 마리, 40도는 아홉 칸에 아홉 마리. 그림 아래의 식이 맞다
  for (const item of fourth.figures) {
    assert.equal(bruteCount(item.angle, item.spot), 360 / item.angle);
    assert.equal(slicesOf(item.angle).length, 360 / item.angle);
    assert.equal(item.note.replace(/(이에요|예요)$/, ''), `360 ÷ ${item.angle} = ${360 / item.angle}`);
  }
});

test('풀이와 직접 만들기: 맞는 각의 그림을 보인다. 선생님은 정한 각에서 모두 몇 마리인지와 같은 수가 되는 각의 가짓수를 말한다', () => {
  assert.equal(fill(T.solution.more, { n: 11 }), '이 밖에도 11가지가 더 있어요.');
  assert.match(code, /const line = fill\(T\.make\.answer, \{ k: angle, n, total: anglesFor\(n, spot\)\.length \}\);/);
  // 따져 준 뒤에 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  // 묻기 전에는 진짜 물고기만 그린다
  assert.match(code, /images: made !== null/);
  const make = part('id="make-mirrors"', 'id="make-remake"');
  for (const id of ['mirrors-make-less', 'mirrors-make-angle', 'mirrors-make-more', 'mirrors-make-spot', 'mirrors-make-board', 'mirrors-make-solve', 'mirrors-make-result', 'mirrors-make-play']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /data-spot="low"[^>]*>가 거울 쪽</);
  assert.match(make, /data-spot="mid"[^>]*>가운데</);
  assert.match(make, /data-spot="high"[^>]*>나 거울 쪽</);
  assert.match(make, /id="mirrors-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="mirrors-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /\$\('mirrors-stop'\)\.hidden = !\(playing && board\.goal === 'all' && foundOf\(round\)\.length > 0\);/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['mirrors-title', 'home-mirrors-sample', 'home-mirrors-ask', 'home-mirrors-play', 'home-mirrors-pick', 'home-mirrors-make', 'home-mirrors-blank', 'mirrors-board', 'mirrors-count', 'mirrors-status', 'mirrors-angle', 'mirrors-seen', 'mirrors-pad', 'mirrors-goal', 'mirrors-less', 'mirrors-more', 'mirrors-tool-note', 'mirrors-spot-box', 'mirrors-spot', 'mirrors-table-box', 'mirrors-table-body', 'mirrors-every-box', 'mirrors-every', 'mirrors-tried', 'mirrors-found-line', 'mirrors-found', 'mirrors-stop', 'mirrors-tool', 'make-mirrors']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="mirrors-title"', '</section>'), /<h2 id="mirrors-title">두 거울<\/h2>/);
  assert.ok(visibleText(part('id="mirrors-title"', '</section>')).includes(T.home.ask.four));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-mirrors-make" class="menu-item"/);
  assert.match(pad, /id="mirrors-stop"[^>]*hidden>여기까지 할래요</);
  assert.match(pad, /id="mirrors-less" class="btn big"[^>]*aria-label="각을 5도 줄이기">− 5도</);
  assert.match(pad, /id="mirrors-more" class="btn big"[^>]*aria-label="각을 5도 늘리기">＋ 5도</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="mirrors-tool"', 'id="why"'), /id="mirrors-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 점 지워 네모 없애기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="nosquare-title"') < html.indexOf('id="mirrors-title"'));
  assert.ok(html.indexOf('id="mirrors-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 점 지워 네모 없애기 다음)
  assert.match(read('src/main.js'), /nosquare: createNosquare\(frame\), mirrors: createMirrors\(frame\), /);
  assert.match(read('src/check-main.js'), /\['mirrors', '두 거울'\]/);
  assert.match(read('src/core/smaller.js'), /nosquare: smallerNosquare, mirrors: smallerMirrors, /);
  assert.match(code, /smaller: \(round, turn\) => smallerMirrors\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 mi-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(mi-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('mi-'));
  const before = read('src/app.css').replace(/\/\* ---- 두 거울[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.mi-|#mirrors-|#make-mirrors/);
  assert.doesNotMatch(read('src/app.css').match(/\/\* ---- 두 거울[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

test('화면: 나 거울 끝을 끄는 자리가 1180×820 화면에서 44픽셀을 넘는다. 각 단추와 자리 단추도 넉넉하다. 표시는 색만이 아니다', async () => {
  const { SIZES } = await import('../src/ui/mirrors-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이는 몇 줄에 몇 개씩과 같이 370px로 잡는다. 판은 정사각형(가로세로 2 × HALF)이다
  const scale = Math.min(middle, 370) / (2 * SIZES.HALF);
  assert.ok(2 * SIZES.HIT_R * scale >= 44, `${2 * SIZES.HIT_R * scale}`);
  assert.ok(SIZES.MIRROR + SIZES.HIT_R <= SIZES.HALF + 1);
  assert.ok(SIZES.FISH_R < SIZES.EYE_R && SIZES.EYE_R < SIZES.MIRROR);
  assert.match(board, /role: 'slider', 'data-handle': ''/);
  assert.match(board, /ArrowUp: STEP, ArrowRight: STEP, ArrowDown: -STEP, ArrowLeft: -STEP/);
  for (const name of ['mi-world', 'mi-room', 'mi-image-line', 'mi-arc', 'mi-angle-text', 'mi-name', 'mi-fin', 'mi-fisheye', 'mi-eye-white', 'mi-pupil', 'mi-mirror', 'mi-mirror-back', 'mi-hinge', 'mi-handle']) assert.match(css, new RegExp(`\\.${name} \\{[^}]*pointer-events: none;`), name);
  assert.match(css, /\.mi-body,\s*\.mi-tail,\s*\.mi-fin \{[^}]*pointer-events: none;/);
  assert.match(css, /\.mi-board\.live \.mi-svg \{[^}]*touch-action: none;/);
  // 색만으로 알리지 않는다: 비친 거울은 점선, 거울 속 물고기는 흐리고 진짜는 테두리가 굵다, 거울의 등은 어두운 줄
  assert.match(css, /\.mi-image-line \{[^}]*stroke-dasharray/);
  assert.match(css, /\.mi-copy \{[^}]*opacity: 0\.55;/);
  assert.match(css, /\.mi-real \.mi-body,[^{]*\{[^}]*stroke-width: 0\.9;/);
  assert.match(css, /\.mi-spots \.btn \{[^}]*min-height: 48px;/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'mirrors', level: 1, seed: 1, custom: false, mode: 'four', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'angle:90:mid', correct: true, guess: null }], wrongCount: 0, moveCount: 3, seconds: 20, solution: { possible: true, angles: [90], rows: [[90]] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('mirrors');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /두 거울\(모두 임시\)/);
  assert.deepEqual(recommend([], 'mirrors'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'mirrors'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, seconds: 600 })], 'mirrors').offerHarder, false);
  assert.equal(whyUnlocked([], 'mirrors'), false);
  assert.equal(whyUnlocked([finished()], 'mirrors'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'mirrors'), false);
  assert.match(code, /solution: \{ possible: true, angles: solution\.angles, rows: solution\.rows \},/);
});
