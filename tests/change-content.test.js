// 거스름돈 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 풀이 프로그램과 맞는지 본다.
// 사실만 말한다(지갑이 먼저 빈 쪽, 낸 횟수), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 이름("버티는 수")과 식(+, =)은 "왜 그럴까?"의 끝 장에만. 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, rungOf } from '../src/core/change-ladder.js';
import { BARE_KINDS, checkBoard, lastOf, payFrom, replay, solve, staminaOf, staminaTable, sumOf } from '../src/core/change.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { tableStamina } from './helpers/brute-change.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/change.json'));
const html = read('index.html');
const code = read('src/formats/change.js');
const board = read('src/ui/change-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 7, f: '나', n: 5, no: '첫 ', total: 3 };
/** 그림과 판의 값은 문장이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'board', 'trail', 'each', 'last', 'table', 'bare', 'level'];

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
const pad = part('id="change-pad"', 'id="squares-pad"');
const count = part('id="change-count"', 'id="squares-count"');
const own = [part('id="change-title"', 'id="squares-title"'), part('id="change-last"', 'id="squares-slide"'), part('id="change-board"', 'id="squares-board"'), count, pad, part('id="make-change"', 'id="make-squares"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const naming = (path) => path.startsWith(`why[${T.why.length - 1}]`);

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같고 그림의 판은 쓸 수 있는 판이다', () => {
  assert.equal(T.title, '거스름돈');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['선생님과 내기', '한 닢으로 몇 번 버틸까?', '먼저 낼까, 나중에 낼까?', '1원이 없는 가게', '큰 지갑', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) {
    assert.equal(checkBoard(entry.picture.board), null, entry.name);
    assert.equal(replay(entry.picture.board, entry.picture.trail, entry.picture.board.first ?? 'kid').ok, true, entry.name);
    // 그림의 판은 그 단계의 판이다
    const rung = rungOf(entry.level);
    assert.ok(rung.boards.some(([kinds, kid, teacher, first]) => JSON.stringify({ kinds, kid, teacher, first, solo: teacher.length === 0 }) === JSON.stringify(entry.picture.board)), entry.name);
  }
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['bare', 'game', 'long', 'side', 'solo']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['bare', 'game', 'long', 'made', 'side', 'solo']);
  assert.deepEqual(Object.keys(T.rules).sort(), ['bare', 'game', 'long', 'made', 'side', 'solo']);
  assert.deepEqual(LADDER.filter((rung) => rung.mode !== 'make').map((rung) => rung.hint), ['game', 'solo', 'side', 'bare', 'long']);
});

test('사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 끝나면 누구 지갑이 먼저 비었는지와 낸 횟수만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.equal(fill(T.play['solo-short'], VALUES), '7번 냈어요. 같은 동전으로 다시 해 볼 수 있어요.');
  assert.equal(fill(T.right.solo, VALUES), '7번 냈어요. 이 동전으로는 이보다 더 오래 낼 수 없어요.');
  assert.ok(T.right.kid.startsWith(T.status['kid-won']));
  assert.ok(T.right.teacher.startsWith(T.status['teacher-won']));
  // "이보다 더 오래는 안 돼요"는 가장 많은 횟수에 닿았을 때만 한다(그때 판이 끝난다)
  assert.match(code, /if \(after\.count === solution\.most\) \{\s*frame\.finish\('solved'\);/);
  assert.match(code, /round\.wrongCount \+= 1;\n\s*draw\(\);\n\s*frame\.persist\(\);\n\s*frame\.say\(fill\(T\.play\['solo-short'\]/);
  // 판 아래와 오른쪽 칸에는 낸 횟수와 주고받은 것만 적는다. 잃은 횟수, 다르게 낸 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|refuseCount|losses|slips/, line.trim());
  assert.equal([...count.matchAll(/<strong/g)].length, 2);
  assert.doesNotMatch(board + code, /setInterval|requestAnimationFrame|Math\.random/);
});

test('규칙 설명은 세 문장 안이다. 낸 동전보다 적게 받는 것과 지갑이 먼저 비면 지는 것을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, text] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(text) <= 3, key);
    assert.match(text, /낸 동전보다 적은 금액을/, key);
    if (key !== 'solo') assert.match(text, /지갑이 먼저 비는 쪽이 져요\./, key);
  }
  assert.match(T.rules.bare, /1원이 없어요/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 103);
  const mine = guides[65];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^가게의 동전을 고르고, 두 지갑에 동전을 여섯 닢까지 넣어요\./);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 까닭과 이름은 힌트에 없다', () => {
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '더 작은 판이라면 누가 이길까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|버티는 수|가장 많이 받|나중에 내는 쪽이/, hint);
    }
  }
  // "더 작은 판"을 묻는 힌트는 더 작은 판이 늘 있는 단계에만
  for (const rung of LADDER.filter((item) => item.mode !== 'make')) if (T.hints[rung.hint][0].includes('더 작은 판')) assert.ok(['side', 'long'].includes(rung.hint));
  assert.match(code, /hints: \(round\) => T\.hints\[round\.custom \? 'made' : rungOf\(round\.level\)\.hint\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.pay.teacher, { k: 10, n: 9 }), '선생님이 10원을 내고 9원을 받았어요.');
  assert.equal(fill(T.chooser.line, { k: 10, n: 9 }), '10원을 내고 9원을 받아요.');
  assert.equal(fill(T.tool.last, { k: 16 }), '앞으로 많아야 16번 낼 수 있어요');
  assert.equal(fill(T.solution.lasts, { k: 10, n: 10 }), '내 지갑은 많아야 10번, 선생님 지갑은 많아야 10번 낼 수 있어요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own + said, /별|점수|순위|레벨|연속|짝수|홀수/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.pay), T.chooser.line, T.tries, ...Object.values(T.hints).flat(), ...Object.values(T.right), ...Object.entries(T.solution).filter(([key]) => key !== 'note').map(([, text]) => text), T.make.intro, T.make.placing, T.make.full, T.make.changed, T.make['keep-not-yet'], ...Object.values(T.make.check), ...T.why.map((slide) => slide.say), ...['start', 'turn', 'last'].map((key) => T.replay[key])];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of [...Object.values(T.status), ...Object.values(T.counter), T.empty, T.tool.last, T.solution.note, T.replay['note-start'], T.replay['note-kid'], T.replay['note-teacher'], T.whyNotes.all, T.whyNotes.bare, ...T.why.flatMap((slide) => (slide.figures ?? []).map((item) => item.note))]) assert.match(fill(text, VALUES), /요$/, text);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름("버티는 수")과 식(+, =)은 "왜 그럴까?"의 끝 장에서만 말한다. 규칙 글, 힌트, 판, 도구, 앞의 장, 첫 화면에는 없다', () => {
  for (const [path, text] of strings) {
    if (naming(path)) continue;
    assert.doesNotMatch(text, /버티는 수|=|\+|더하기/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /버티는 수|=|더하기/);
  const last = T.why.at(-1);
  assert.match(last.say, /버티는 수라고 불러 볼게요\./);
  assert.match(last.say, /버티는 수는 1 더하기 거스름돈의 버티는 수예요\./);
  assert.match(last.say, /1 \+ 9 = 10/);
  assert.match(last.figures[0].note, /^10번 = 1번 \+ 9번이에요$/);
  // 식은 풀이 프로그램과 같다: 10원 한 닢은 10번, 5원과 2원 두 닢(9원)을 받으면 그 뒤로 9번
  const { board: figure, trail } = last.figures[0];
  assert.equal(staminaOf(10, figure.kinds), 10);
  assert.equal(lastOf(payFrom([10], figure.kinds, trail[0]), figure.kinds), 9);
  assert.equal(sumOf(trail[0].back), 9);
});

test('"왜 그럴까?": 1원과 2원 → 동전마다의 횟수 표 → 지갑은 더하면 된다 → 같으면 먼저 내는 쪽이 진다 → 1원이 없는 가게 → 이름과 식. 말한 수는 풀이 프로그램과 같다', () => {
  assert.equal(T.why.length, 6);
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 1원은 거스름돈을 못 받아 한 번, 2원은 1원을 받아 두 번
  const [one, two] = first.figures;
  assert.equal(staminaOf(1, one.board.kinds), 1);
  assert.equal(replay(one.board, one.trail).over, true);
  assert.equal(staminaOf(2, two.board.kinds), 2);
  assert.deepEqual(two.trail[0].back, [1]);
  // 둘째 장: 표는 풀이 프로그램이 센다. 5원은 다섯 번, 4원을 받으면 네 번 더
  assert.deepEqual(second.table, { kinds: [1, 2, 5, 10], note: 'all' });
  assert.deepEqual(staminaTable(second.table.kinds), { 1: 1, 2: 2, 5: 5, 10: 10 });
  assert.match(second.say, /5원 한 닢으로는 다섯 번이에요\./);
  // 셋째 장: 5원, 2원, 1원의 지갑은 8번(동전마다의 횟수를 더한 것)
  const purse = third.figures[0].board;
  assert.equal(lastOf(purse.kid, purse.kinds), 8);
  assert.equal(purse.kid.reduce((sum, coin) => sum + staminaOf(coin, purse.kinds), 0), 8);
  assert.match(third.figures[0].note, /^5번, 2번, 1번을 더해 8번이에요$/);
  // 넷째 장: 둘 다 10번이고 선생님이 먼저 내면 선생님이 진다
  const tie = fourth.figures[0].board;
  const solved = solve(tie);
  assert.deepEqual([solved.last.kid, solved.last.teacher, solved.value], [10, 10, 'win']);
  assert.match(fourth.figures[0].note, /^둘 다 10번이라 먼저 내는 선생님이 져요$/);
  // 다섯째 장(1원이 없는 가게의 판을 끝까지 한 뒤에만): 2원 한 번, 5원 세 번, 10원 여섯 번. 금액마다 표를 채우는 셈과 같다
  assert.equal(fifth.bare, true);
  assert.deepEqual(fifth.table.kinds, BARE_KINDS);
  assert.deepEqual(staminaTable(BARE_KINDS), { 2: 1, 5: 3, 10: 6 });
  assert.deepEqual(tableStamina(BARE_KINDS), { 2: 1, 5: 3, 10: 6 });
  assert.equal(lastOf(payFrom([5], BARE_KINDS, { pay: 5, back: [2, 2] }), BARE_KINDS) + 1, 3);
  assert.equal(lastOf(payFrom([10], BARE_KINDS, { pay: 10, back: [5, 2, 2] }), BARE_KINDS) + 1, 6);
  assert.match(fifth.say, /모두 세 번이에요\..*여섯 번이에요\./);
  assert.match(code, /\.filter\(\(slide\) => !slide\.bare \|\| bare\)/);
  // 그림은 종이를 펼칠 때 그린다. 표의 횟수도 판과 같은 함수로 센다
  assert.match(code, /get nodes\(\) \{/);
  assert.match(code, /const table = staminaTable\(kinds\);/);
});

test('끝까지 세어 보기: 무엇을 낼지 말하지 않는다. 처음 켜면 힌트 하나로 센다. 끝난 판에서는 누를 수 없다', () => {
  assert.equal(T.tool.off, '끝까지 세어 보기');
  assert.equal(T.tool.on, '끝까지 세어 보기 끄기');
  for (const key of ['last', 'each']) assert.doesNotMatch(T.tool[key], /내세요|받으세요|거스름돈|이겨|져요/, key);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.lastShown \? 1 : 0\),/);
  assert.match(code, /if \(round\.lastOn\) \{\s*round\.lastShown = true;/);
  assert.match(code, /\$\('change-last'\)\.disabled = !playing;/);
  assert.match(part('id="change-last"', 'id="squares-slide"'), /id="change-last" class="btn wide" type="button" aria-pressed="false" hidden>끝까지 세어 보기</);
  // 도구의 사실 줄은 금빛 바탕과 테두리, 동전마다의 횟수는 무더기 아래에 적는다
  assert.match(css, /\.cg-purse-last \{[^}]*box-shadow: 0 0 0 2px #b08900;/);
  assert.match(board, /if \(view\.each && view\.eachLine\) pile\.append/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['change-title', 'home-change-sample', 'home-change-ask', 'home-change-play', 'home-change-pick', 'home-change-make', 'home-change-blank', 'change-board', 'change-count', 'change-status', 'change-mine', 'change-theirs', 'change-theirs-box', 'change-pad', 'change-first-line', 'change-order', 'change-first', 'change-second', 'change-turn-box', 'change-turn', 'change-back-box', 'change-chooser', 'change-back-line', 'change-pay', 'change-again', 'change-log-box', 'change-log', 'change-tries-box', 'change-tries', 'change-last', 'change-swap', 'change-replay', 'make-change', 'change-make-kinds', 'change-make-first-kid', 'change-make-first-teacher', 'change-make-board', 'change-make-placing', 'change-make-solve', 'change-make-result', 'change-make-play']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="change-title"', '</section>')).includes(T.home.ask.game));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-change-make" class="menu-item"/);
  assert.doesNotMatch(pad, /불가능해요/);
  assert.match(pad, /id="change-first"[^>]*>먼저 낼래요</);
  assert.match(pad, /id="change-second"[^>]*>나중에 낼래요</);
  assert.match(pad, /id="change-pay"[^>]*>이렇게 내기</);
  // 카드는 세는 노래 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="rhyme-title"') < html.indexOf('id="change-title"'));
  assert.ok(html.indexOf('id="change-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(세는 노래 다음)
  assert.match(read('src/main.js'), /rhyme: createRhyme\(frame\), change: createChange\(frame\), /);
  assert.match(read('src/check-main.js'), /\['change', '거스름돈'\]/);
  assert.match(read('src/core/smaller.js'), /rhyme: smallerRhyme, change: smallerChange, /);
  assert.match(code, /smaller: \(round, turn\) => smallerChange\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.match(code, /ruleAside: true,/);
  // 직접 만들기: 가게의 동전 넷, 먼저 낼 사람 둘
  assert.deepEqual([...part('id="make-change"', 'id="make-squares"').matchAll(/data-coin="(\d+)"[^>]*>([^<]+)</g)].map((match) => [match[1], match[2]]), [['1', '1원'], ['2', '2원'], ['5', '5원'], ['10', '10원']]);
  // 무르기와 처음으로는 혼자 하는 판에만 있다
  assert.match(code, /\$\('undo'\)\.hidden = !solo;\s*\$\('reset'\)\.hidden = !solo;/);
});

test('화면: 누르는 것(동전 무더기, 받을 동전, 담은 동전, 넣는 동전, 만들기 단추)이 1180×820 화면에서 44픽셀을 넘는다. 색만으로 알리지 않는다', () => {
  const rule = (selector) => css.match(new RegExp(`\\n${selector.replace(/[.()[\]'=]/g, '\\$&')} \\{([^}]*)\\}`))[1];
  const px = (body, name) => Number(body.match(new RegExp(`(?:^|\\n)\\s*${name}:\\s*(\\d+)px`))[1]);
  assert.ok(px(rule('.cg-pile'), 'width') >= 44 && px(rule('.cg-pile'), 'min-height') >= 44);
  assert.ok(px(rule('.cg-take-coin'), 'width') >= 44 && px(rule('.cg-take-coin'), 'height') >= 44);
  assert.ok(px(rule('.cg-tray-chip'), 'min-width') >= 44 && px(rule('.cg-tray-chip'), 'min-height') >= 44);
  assert.ok(px(rule('.cg-add-coin'), 'width') >= 44 && px(rule('.cg-add-coin'), 'height') >= 44);
  // 종이 위의 그림은 누르지 않는다. 판의 무더기는 card가 아닐 때만 누를 수 있다
  assert.match(code, /onPile: mine \? \{ kid: tapCoin \} : \{\},/);
  // 가운데 칸(1180 − 여백 − 왼쪽 칸 − 오른쪽 칸)에 지갑마다 무더기 넷이 한 줄에 들어간다
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const width = 1180 - 2 * 12 - Number(left) - Number(right) - 2 * 12 - 2 * 14 - 2 - 2 * 8;
  assert.ok(4 * (px(rule('.cg-pile'), 'width') + 10) + 2 * 12 <= width, String(width));
  // 오른쪽 칸(안쪽 여백 14px씩)에 받을 동전 셋이 한 줄
  assert.ok(3 * (px(rule('.cg-take-coin'), 'width') + 8) <= Number(right) - 2 * 14 - 2 * 10);
  // 직접 만들기: 왼쪽 칸에 단추 넷이 한 줄(사이 6px)
  assert.match(css, /\.btn\.cg-make-kind \{[^}]*flex: 1;[^}]*min-height: 48px;/);
  assert.ok((Number(left) - 2 * 14 - 2 - 3 * 6) / 4 >= 44);
  // 선생님 지갑은 점선 테두리, 고른 무더기는 굵은 테두리와 위로 올린 모습, 동전에는 금액을 적는다
  assert.match(css, /\.cg-purse\.teacher \{[^}]*dashed/);
  assert.match(css, /\.cg-pile\.picked \{[^}]*border: 4px solid[^}]*transform: translateY/);
  assert.match(board, /number\.textContent = String\(value\);/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'change', level: 1, seed: 1, custom: false, mode: 'game', outcome: 'solved', hintsOpened: 0, answers: [], moveCount: 4, chose: false, assigned: true, choseWinner: true, winner: 'kid', rematch: false, seconds: 80, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. 게임은 이긴 것을, 혼자 하는 판은 틀린 답과 시간을 본다. "왜 그럴까?"는 판을 두 판 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('change');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, true);
  assert.equal(tuning.fastSolo, true);
  assert.match(read('src/core/level.js'), /거스름돈\(모두 임시\)/);
  assert.deepEqual(recommend([], 'change'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'change'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  // 진 판은 "빠르게"가 아니다
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, winner: 'teacher' })], 'change').offerHarder, false);
  // 혼자 하는 판: winner가 없고, 틀린 답 없이 예상 시간보다 빨리 끝냈는가
  const solo = (id, more) => finished({ id, level: 2, mode: 'solo', winner: undefined, chose: undefined, assigned: undefined, choseWinner: undefined, wrongCount: 0, seconds: 60, ...more });
  assert.equal(recommend([solo(1), solo(2)], 'change').offerHarder, true);
  assert.equal(recommend([solo(1), solo(2, { wrongCount: 1 })], 'change').offerHarder, false);
  assert.equal(whyUnlocked([], 'change'), false);
  assert.equal(whyUnlocked([finished()], 'change'), true);
  // 이 형식은 따로 두 판을 끝까지 한 뒤에 연다
  assert.match(code, /if \(!whyOpen\(records\)\) return null;/);
});
