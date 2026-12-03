// 어림 수수께끼 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 말과 그림의 수가 다른 방법으로 셈한 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 이름(거듭제곱, 지수)과 둥근 공에 두른 끈 이야기는 "왜 그럴까?"의 끝 장에서만 말한다. 화면에 거듭제곱 기호를 쓰지 않는다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { FIELDS, LANDMARKS, LANDMARK_MM, stepRange } from '../src/core/guessbig.js';
import { LADDER, MAKE_KINDS, MAKE_RANGES, factsAt, generateBoard, madeAnswer } from '../src/core/guessbig-ladder.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteCells, bruteFence, bruteNearest, doubledText } from './helpers/brute-guessbig.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/guessbig.json'));
const html = read('index.html');
const code = read('src/formats/guessbig.js');
const board = read('src/ui/guessbig-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 4, f: 3, n: 9, no: '첫째', total: 20, face: '400만 8', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'folds', 'cells', 'pond', 'days', 'fences', 'move', 'groupUnits'];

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
const pad = part('id="guessbig-pad"', 'id="fold-pad"');
const foot = part('id="guessbig-count"', '접히는 모양 가리기: 할 일 한 줄');
const make = part('id="make-guessbig"', '<script');
const own = [part('id="guessbig-title"', 'id="make-title"'), part('id="guessbig-board"', 'board-foot'), foot, pad, make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const lastWhy = `why[${T.why.length - 1}]`;

/** 화면이 하는 것처럼 사실 한 줄을 채운다(src/formats/guessbig.js의 factText와 같은 방법) */
function reading(value) {
  const text = BigInt(value).toString();
  const head = text.length % 4 || 4;
  const groups = [text.slice(0, head)];
  for (let i = head; i < text.length; i += 4) groups.push(text.slice(i, i + 4));
  const parts = groups.map((group, index) => ({ text: String(Number(group)), at: groups.length - 1 - index })).filter((item) => item.text !== '0');
  if (parts.length === 0) return '0';
  const joined = parts.map((item) => `${item.text}${T.groupUnits[item.at]}`).join(' ');
  return parts.at(-1).at > 0 ? `${joined} ` : joined;
}
function factText(item) {
  const values = { ...(item.values ?? {}) };
  for (const [name, value] of Object.entries(item.big ?? {})) values[name] = reading(value);
  for (const [name, [table, key]] of Object.entries(item.words ?? {})) values[name] = T[table][key];
  return fill(T.facts[item.key], values);
}

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '어림 수수께끼');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['울타리 옮기기', '반으로 접기', '백만 초', '두 배씩 늘면', '섞어서', '직접 만들기']);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['fence', 'fold', 'mix', 'time', 'twice']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['fence', 'fold', 'made', 'mix', 'time', 'twice']);
  assert.deepEqual(Object.keys(T.landmarks), LANDMARKS);
  assert.deepEqual(Object.keys(T.marks), LANDMARKS);
  assert.deepEqual(Object.keys(T.steps), MAKE_KINDS);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'guessbig.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.title) assert.notEqual(other.title, T.title, name);
  }
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 다른 것을 골라도 실험과 사실만 보이고 다시 고를 수 있다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.equal(T.play.again, '실험을 보고 다른 것도 골라 볼 수 있어요.');
  // 고른 것이 다르면: 고른 것을 해 본 실험의 사실과 "다른 것도 골라 볼 수 있어요"만
  assert.match(code, /if \(!right\) \{\s*round\.wrongCount \+= 1;\s*draw\(\);\s*frame\.persist\(\);\s*showPanel\(\);\s*frame\.say\(\[\.\.\.facts, T\.play\.again\]\.join\(' '\)\);/);
  assert.match(code, /round\.steps\[at\] = stepFor\(item, choice\);/);
  // 끝나는 곳은 마지막 수수께끼의 답을 고른 때 하나
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 1);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래에는 할 일과 몇째 수수께끼인지만 적는다. 고른 수나 실험 단추를 누른 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|moveCount|stepCount/, line.trim());
  assert.equal([...foot.matchAll(/<strong/g)].length, 2);
});

test('규칙 설명은 세 문장 안이다. 고르면 실험한다는 것과 다시 골라도 된다는 것을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const key of ['many', 'one']) {
    const rule = fill(T.rules[key], VALUES);
    assert.ok(sentenceCount(rule) <= 3, rule);
    assert.match(rule, /컴퓨터가 실험해서 보여 줘요\./);
    assert.match(rule, /다시 골라도 돼요\.$/);
  }
  for (const [key, text] of Object.entries(T.asks)) assert.ok(sentenceCount(fill(text, VALUES)) <= 2, key);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 104);
  const mine = guides[103];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^수수께끼의 종류와 수를 고르면 선생님이 실험해 보고 사실을 말해 줘요\./);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|여덟|모서리|두 배|거듭제곱|지수/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
    // 빈칸 뒤에는 받침에 따라 바뀌는 말을 바로 붙이지 않는다
    assert.doesNotMatch(text, /\{(n|k|f|no|total|face)\}(이에요|예요|이|가|은|는|을|를|으로|로)[ .,]/, path);
  }
  assert.equal(fill(T.asks.fence, { no: '100만 ', n: 1 }), '한 변이 100만 미터인 정사각형 밭이 있어요. 울타리를 모든 변에서 1미터씩 밖으로 옮기면 울타리가 몇 미터 더 들까요?');
  assert.equal(fill(T.facts['fence-after'], { n: 1, face: '400만 8' }), '모든 변에서 1미터씩 옮기면 400만 8미터가 돼요.');
  assert.equal(fill(T.asks['time-sec'], { face: T.powers['6'] }), '백만 초는 얼마나 긴 시간일까요?');
  // 몇째 수수께끼인지: 첫째, 둘째("째"를 두 번 붙이지 않는다)
  assert.deepEqual(T.ordinals.map((no) => fill(T.labels.nth, { no })), ['첫째 수수께끼', '둘째 수수께끼']);
  assert.equal(fill(T.solution.answer, { no: T.ordinals[1], face: '달까지쯤' }), '둘째 수수께끼: 달까지쯤');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다(실제 값으로 채워도)', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요|별|초 남|남은 시간/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.asks), ...Object.values(T.facts), ...Object.values(T.play), ...Object.values(T.right), ...Object.values(T.hints).flat(), T.solution.say, T.make.intro, T.make.changed, T.make['keep-not-yet'], ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
  // 실제 값으로 채운 사실 줄: 사다리의 판과 직접 만들기의 모든 단계
  const lines = new Set();
  for (let level = 1; level <= 5; level++) {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      for (const item of generateBoard(level, seed).board.items) {
        const [low, high] = stepRange(item);
        for (let step = low; step <= high; step++) for (const fact of factsAt(item, step)) lines.add(factText(fact));
      }
    }
  }
  for (const kind of MAKE_KINDS) for (let n = MAKE_RANGES[kind][0]; n <= MAKE_RANGES[kind][1]; n++) for (const fact of madeAnswer({ kind, n }).parts) lines.add(factText(fact));
  for (const line of lines) {
    assert.match(line, /요\.$/, line);
    for (const sentence of sentences(line)) assert.ok([...sentence].length <= 60, sentence);
  }
  // 처음 화면의 카드 글에는 수와 "가장 적게"가 없다(다른 형식의 검사)
  assert.doesNotMatch(visibleText(part('id="guessbig-title"', '</section>')), /\d|가장 적게/);
  for (const text of Object.values(T.home.ask)) assert.doesNotMatch(text, /\d|가장 적게/);
});

test('이름(거듭제곱, 지수)과 둥근 공의 끈은 "왜 그럴까?"의 끝 장에서만. 화면에는 거듭제곱 기호가 없다. 원은 넣지 않는다', () => {
  for (const [path, text] of strings) {
    if (!path.startsWith(lastWhy)) assert.doesNotMatch(text, /거듭제곱|지수|제곱|둥근|공에|끈|[⁰¹²³⁴⁵⁶⁷⁸⁹]|\^/, path);
    assert.doesNotMatch(text, /원|곱하기|짝수|홀수|나머지/, path);
  }
  assert.doesNotMatch(own, /거듭제곱|지수|제곱|[⁰¹²³⁴⁵⁶⁷⁸⁹]|곱하기|몇 판|두 색|세 색|같은 색|다른 색|한 색|이진/);
  const last = T.why.at(-1).say;
  assert.match(last, /^2를 여러 번 곱한 수를 2의 거듭제곱이라고 해요\./);
  assert.match(last, /2⁴²처럼 적고, 작게 적은 42를 지수라고 해요\./);
  // 둥근 공에 두른 끈을 1미터 늘려 고르게 띄우면 1미터 ÷ (둘레와 지름의 비 × 2)만큼 뜬다: 15.9센티미터쯤이라 16센티미터쯤
  const lift = 100 / (2 * Math.PI);
  assert.ok(lift > 15.5 && lift < 16.5);
  assert.match(last, /16센티미터쯤 떠요\.$/);
});

test('"왜 그럴까?": 접을 때마다 두 배 → 칸마다 두 배 → 연잎은 거꾸로 → 울타리는 모서리만 → 이름. 수를 다른 방법으로 다시 셈한다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 열 번이면 천 장이 넘고, 마흔두 번이면 달(38만 킬로미터)을 지난다
  assert.deepEqual(first.figures[0].folds, [10, 20, 30, 42]);
  assert.ok(Number(doubledText(10)) > 1000 && Number(doubledText(9)) < 1000);
  assert.ok(Number(doubledText(42)) / 10 > Number(LANDMARK_MM.moon));
  assert.equal(bruteNearest(42).key, 'moon');
  assert.match(first.say, /열 번이면 천 장이 넘고, 마흔두 번이면 달을 지나요\.$/);
  // 둘째 장: 줄마다 끝 칸. 첫째 줄 끝 128알, 넷째 줄 끝 21억이 넘고, 마지막 칸 922경이 넘는다
  assert.deepEqual(second.figures[0].cells, [8, 16, 24, 32, 40, 48, 56, 64]);
  assert.equal(doubledText(7), '128');
  assert.equal(reading(doubledText(31)), '21억 4748만 3648');
  assert.match(reading(doubledText(63)), /^922경 /);
  assert.match(second.say, /128알뿐이에요\. 넷째 줄 끝 칸에는 21억 알이 넘어요\. 마지막 칸에는 922경 알이 넘어요\.$/);
  // 셋째 장: 30일째에 다 덮이면 29일째 32칸(반), 28일째 16칸(반의 반)
  const { pond, days } = third.figures[0];
  assert.deepEqual(days.map((day) => bruteCells(pond, day)), [8, 16, 32, 64]);
  // 넷째 장: 한 변 10미터와 100만 미터, 1미터씩. 더 드는 것은 둘 다 8미터
  const { fences, move } = fourth.figures[0];
  for (const side of fences) assert.ok(FIELDS.includes(side));
  assert.deepEqual(fences.map((side) => bruteFence(side, move).extra), [8, 8]);
  assert.match(fourth.say, /모두 여덟 조각이에요\./);
  // 끝 장의 표: 이 판의 값은 코드의 어림한 값과 같다
  const rows = Object.fromEntries(fifth.figures[0].rounding.map((row) => [row.what, row.ours]));
  assert.equal(rows['종이 한 장'], '0.1밀리미터');
  assert.equal(rows['달까지'], '38만 킬로미터');
  assert.equal(rows['태양까지'], '1억 5000만 킬로미터');
  assert.equal(rows['1년'], '365일');
  assert.equal(rows['한 달'], '30일');
  for (const key of LANDMARKS) assert.ok(T.marks[key].includes('('), key);
  assert.match(T.marks.moon, /38만 킬로미터/);
  assert.match(T.marks.station, /400킬로미터/);
  assert.match(T.marks.apart, /90미터/);
});

test('직접 만들기: 선생님의 말은 테스트가 부르는 순수 함수(madeAnswer)가 정한다. 만들기 화면의 단추는 모두 이어져 있다', () => {
  assert.match(code, /const result = madeAnswer\(draft\);\s*if \(!result\) return;\s*const line = result\.parts\.map\(factText\)\.join\(' '\);/);
  const ids = ['guessbig-make-kind-less', 'guessbig-make-kind', 'guessbig-make-kind-more', 'guessbig-make-n-less', 'guessbig-make-n', 'guessbig-make-n-more', 'guessbig-make-n-less10', 'guessbig-make-n-more10', 'guessbig-make-board', 'guessbig-make-solve', 'guessbig-make-result', 'guessbig-make-play'];
  for (const id of ids) {
    assert.ok(make.includes(`id="${id}"`), id);
    assert.ok(code.includes(`'${id}'`), id);
  }
  for (const id of ids.filter((name) => /less|more|solve|play/.test(name))) assert.match(code, new RegExp(`\\$\\('${id}'\\)\\.addEventListener\\('click'`), id);
  assert.match(make, /id="guessbig-make-solve"[^>]*>선생님, 실험해 보세요</);
  assert.match(make, /id="guessbig-make-play"[^>]*>내가 맞혀 볼래요</);
  assert.match(code, /\n {4}madeBoard: madeNow,\n/);
  assert.match(code, /mode: start\.kind,/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['guessbig-title', 'home-guessbig-sample', 'home-guessbig-ask', 'home-guessbig-play', 'home-guessbig-pick', 'home-guessbig-make', 'home-guessbig-blank', 'guessbig-board', 'guessbig-count', 'guessbig-status', 'guessbig-at', 'guessbig-total', 'guessbig-pad', 'guessbig-choices', 'guessbig-try', 'guessbig-back', 'guessbig-step', 'guessbig-leap', 'guessbig-next', 'make-guessbig']) {
    assert.ok(html.includes(`id="${id}"`), id);
    if (!id.startsWith('home-') && id !== 'guessbig-title' && id !== 'make-guessbig') assert.ok(code.includes(`'${id}'`), id);
  }
  assert.match(part('id="guessbig-title"', '</section>'), /<h2 id="guessbig-title">어림 수수께끼<\/h2>/);
  assert.ok(visibleText(part('id="guessbig-title"', '</section>')).includes(T.home.ask.fence));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-guessbig-make" class="menu-item"/);
  assert.match(pad, /id="guessbig-next"[^>]*>다음 수수께끼</);
  // 실험 단추의 글은 대본에서 받는다
  for (const id of ['guessbig-back', 'guessbig-step', 'guessbig-leap']) assert.match(pad, new RegExp(`<button id="${id}" class="btn[^"]*" type="button"></button>`));
  // 카드는 두 단추 승강기 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="lift-title"') < html.indexOf('id="guessbig-title"'));
  assert.ok(html.indexOf('id="guessbig-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 두 단추 승강기 다음)
  assert.match(read('src/main.js'), /lift: createLift\(frame\), guessbig: createGuessbig\(frame\) \};/);
  assert.match(read('src/check-main.js'), /\['guessbig', '어림 수수께끼'\]/);
  assert.match(read('src/core/smaller.js'), /lift: smallerLift, guessbig: smallerGuessbig \};/);
  assert.match(code, /smaller: \(round, turn\) => smallerGuessbig\(\{ mode: round\.mode, board: round\.board, at: round\.at \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
  // 타이머와 움직이는 그림이 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 만드는 화면은 만드는 화면들 안에 있고, 그 뒤에 틀의 스크립트가 한 번만 있다
  assert.equal([...html.matchAll(/<script type="module" src="\/src\/main\.js"><\/script>/g)].length, 1);
  assert.equal([...html.matchAll(/<main\b/g)].length, [...html.matchAll(/<\/main>/g)].length);
  assert.equal([...html.matchAll(/<section\b/g)].length, [...html.matchAll(/<\/section>/g)].length);
  assert.match(html.slice(html.indexOf('id="make-guessbig"')), /^[^]*?<\/main>\s*<\/section>\s*<script type="module" src="\/src\/main\.js"><\/script>\s*<\/body>\s*<\/html>\s*$/);
});

test('화면: 고를 것과 실험 단추는 44픽셀보다 높다. 표시는 색만이 아니다. 이름은 gb-로 시작하고 앞의 형식들이 쓰지 않았다', () => {
  const block = (selector) => css.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))[1];
  assert.match(block('.btn'), /min-height:\s*48px/);
  assert.match(code, /button\.className = 'btn huge gb-choice';/);
  assert.match(pad, /<button id="guessbig-back" class="btn"/);
  // 골라 본 것은 점선 테두리와 읽어 주는 이름, 답과 같은 것은 굵은 테두리와 눌린 표시
  assert.match(block('.gb-choice.tried'), /border-style: dashed/);
  assert.match(code, /button\.setAttribute\('aria-label', `\$\{text\}, \$\{T\.labels\.tried\}`\);/);
  // 모서리의 조각은 굵은 점선, 지난 높이는 네모 표시, 종이 더미는 세모 표시, 놓인 칸은 안의 점, 지금 단위는 굵은 테두리
  assert.match(block('.gb-piece'), /stroke-dasharray/);
  assert.match(board, /mark\.passed \? `■ \$\{figure\.passedLabel\}` : ''/);
  assert.match(board, /`▲ \$\{figure\.here\}`/);
  assert.match(board, /if \(on\) cell\.append\(el\('span', 'gb-dot'\)\);/);
  assert.match(block('.gb-unit.here'), /border: 4px solid/);
  for (const name of new Set([...board.matchAll(/'(gb-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('gb-'));
  const before = read('src/app.css').replace(/\/\* ---- 어림 수수께끼[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.gb-|#guessbig-|#make-guessbig/);
  // 이 형식의 그림에는 "start"라는 낱말이 없다(다른 형식의 검사)
  assert.doesNotMatch(read('src/app.css').slice(read('src/app.css').indexOf('/* ---- 어림 수수께끼')), /star/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'guessbig', level: 1, seed: 1, custom: false, mode: 'fence', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: '0:8', correct: true, guess: null }], wrongCount: 0, moveCount: 2, seconds: 60, solution: { possible: true, answers: [8, 8] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('guessbig');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.match(read('src/core/level.js'), /어림 수수께끼\(모두 임시\)/);
  assert.deepEqual(recommend([], 'guessbig'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.equal(whyUnlocked([], 'guessbig'), false);
  assert.equal(whyUnlocked([finished()], 'guessbig'), true);
  assert.equal(whyUnlocked([finished({ side: true })], 'guessbig'), false);
  assert.equal(whyUnlocked([finished({ outcome: 'left' })], 'guessbig'), false);
});
