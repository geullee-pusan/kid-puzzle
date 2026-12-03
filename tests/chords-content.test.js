// 원 위 점 잇기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"와 선생님이 하는 말의 수가 풀이 프로그램과
// 다른 방법(tests/helpers/brute-chords.js)으로 따진 것과 맞는지 본다. 판정하지 않는다, 힌트는 두 높이, 규칙은 세 문장 안,
// 이름과 식은 "왜 그럴까?"의 마지막 장에만, 색만으로 알리지 않는다. 화면 코드와 틀에 이어져 있는지도 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/chords-ladder.js';
import { facesOf, freeTotal, solve } from '../src/core/chords.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { SHAPE } from '../src/ui/chords-board.js';
import { bruteCross, bruteExplore, bruteMoves } from './helpers/brute-chords.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/chords.json'));
const html = read('index.html');
const code = read('src/formats/chords.js');
const board = read('src/ui/chords-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 7, n: 5, no: '첫 ' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'figures', 'lines', 'kind', 'table', 'rule'];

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
const pad = part('id="chords-pad"', 'id="flowerbed-pad"');
const own = [part('id="chords-title"', 'id="flowerbed-title"'), part('id="chords-board"', 'id="flowerbed-board"'), part('id="chords-count"', 'id="flowerbed-count"'), pad, part('id="chords-swap"', 'id="fair-reason-box"'), part('id="make-chords"', 'id="make-flowerbed"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 마지막 "왜 그럴까?" 장과 그 표의 머리말을 뺀 글 */
const beforeLast = strings.filter(([path]) => path !== `why[${T.why.length - 1}].say` && path !== 'whyNotes.head-rule').map(([, text]) => text).join(' ');

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '원 위 점 잇기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(
    T.levels.map((item) => item.level),
    LADDER.map((rung) => rung.level),
  );
  assert.deepEqual(
    T.levels.map((item) => item.name),
    ['번갈아 긋기', '몇 번 그으면 끝날까요?', '점이 많아지면', '먼저 할까요, 나중에 할까요?', '점마다 선 하나', '직접 만들기'],
  );
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['guess', 'play', 'real', 'side', 'table']);
  // 판 고르기의 그림: 그 단계의 규칙이고, 선이 엇갈리지 않는다
  for (const entry of T.levels.filter((item) => !item.picture.blank)) {
    const rung = LADDER.find((item) => item.level === entry.level);
    assert.ok(rung.plan.some(([kind]) => kind === entry.picture.kind), entry.name);
    for (const p of entry.picture.lines) for (const q of entry.picture.lines) assert.equal(bruteCross(entry.picture.n, p, q), false, entry.name);
  }
});

test('한 일과 사실만 말한다. 판정하거나 칭찬하지 않고, 점수나 몇 번 이겼는지가 없다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔|아깝/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.doesNotMatch(said + own, /점수|순위|레벨|연속|빨리|서둘|등급|별/);
  // 자물쇠가 안 열리면 깎이는 것 없이 사실과 할 수 있는 일, 또는 "~것 같아요"
  assert.equal(fill(T.play['guess-shut'], { n: 9, k: 8 }), '선 9개를 긋고 끝났어요. 넣은 수는 8개라 자물쇠가 그대로예요. 다시 넣고 새로 그어 볼 수 있어요.');
  assert.match(T.play['table-shut'], /것 같아요\./);
  assert.match(code, /round\.wrongCount \+= 1;\s*round\.trail = \[\];\s*round\.guess = null;/);
  assert.match(code, /round\.wrongCount \+= 1;\s*round\.typed = '';\s*round\.freed = true;/);
  assert.doesNotMatch(code, /Math\.random/);
  assert.doesNotMatch(board, /Math\.random/);
  // 판 아래와 지난 판의 표에는 선의 수와 차례만 적는다. 틀린 수나 이긴 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|tryCount|refuseCount|crossCount|lostStreak|winner/, line.trim());
  assert.deepEqual(T.past.heads, ['점', '선', '먼저', '마지막']);
});

test('규칙 설명은 세 문장 안이다. 판의 종류마다 있고, 이웃한 두 점도 이을 수 있다고 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  assert.deepEqual(Object.keys(T.rules), ['free', 'once', 'guess', 'table']);
  for (const [key, rule] of Object.entries(T.rules)) assert.ok(sentenceCount(fill(rule, { n: 10 })) <= 3, key);
  assert.match(T.rules.free, /이웃한 두 점도 이을 수 있어요\./);
  assert.match(T.notes.free, /이웃한 두 점도 이을 수 있어요\.$/);
  assert.match(T.rules.once, /한 점에는 선을 하나만 이을 수 있어요\./);
  for (const key of ['free', 'once']) assert.match(T.rules[key], /더 그을 선이 없을 때 차례가 온 쪽이 져요\.$/);
  assert.match(code, /const ruleKey = \(round\) => \(round\.mode === 'guess' \|\| round\.mode === 'table' \? round\.mode : round\.board\.kind\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 104);
  const mine = guides[57];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^점의 수와 규칙을 고르면 선생님이 끝까지 따져 봐요\./);
  assert.match(mine, /나중에 긋는 쪽이 이기는 판도 만들 수 있을까요\?$/);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 까닭과 식은 힌트에 없다', () => {
  assert.deepEqual(Object.keys(T.hints).sort(), ['guess', 'play', 'real', 'side-free', 'side-once', 'table']);
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '더 작은 판이라면 누가 이길까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|두 번|빼면|홀수|짝수|세모/, hint);
    }
  }
  assert.match(code, /const hintKey = \(round\) => \(round\.mode === 'side' \|\| round\.mode === 'made' \? `side-\$\{round\.board\.kind\}` : round\.mode\);/);
  assert.match(code, /hints: \(round\) => T\.hints\[hintKey\(round\)\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 다른 것은 다른 이름으로 읽는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  // 빈 점과 선이 이어진 점, 줄의 빈칸과 적힌 줄, 아이와 선생님은 다른 이름으로 읽는다
  assert.notEqual(fill(T.pointLabel, VALUES), fill(T.pointUsed, VALUES));
  assert.equal(new Set([fill(T.rows.label, VALUES), fill(T.rows['label-empty'], VALUES), fill(T.rows['label-shut'], VALUES)]).size, 3);
  assert.notEqual(T.past.sides.kid, T.past.sides.teacher);
  assert.notEqual(T.kinds.free, T.kinds.once);
  assert.notEqual(T.lock['put-guess'], T.lock['put-table']);
});

test('화면 글에 영어 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  const notes = ['title', 'levels', 'kinds', 'orders', 'turn', 'status', 'count', 'pointLabel', 'pointUsed', 'past', 'rows', 'lock.put', 'lock.put-guess', 'lock.put-table', 'lock.opened', 'solution.note-done', 'names', 'make.points', 'replay.title', 'replay.note-start', 'replay.note-kid', 'replay.note-teacher', 'whyNotes'];
  const spoken = strings.filter(([path]) => !notes.some((key) => path === key || path.startsWith(`${key}.`) || path.startsWith(`${key}[`)));
  for (const [path, text] of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, `${path}: ${sentence}`);
  for (const text of Object.values(T.status)) assert.match(fill(text, VALUES), /요$/, text);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
  for (const [key, slide] of T.why.entries()) assert.ok(sentenceCount(slide.say) <= 3, `why[${key}]`);
  assert.equal(T.why.length, 5);
});

test('이름(삼각분할)과 식(점의 수를 두 번 더하고 3 빼기)은 "왜 그럴까?"의 마지막 장에서만 말한다. 판, 규칙, 힌트에는 없다', () => {
  const last = T.why.at(-1).say;
  assert.match(last, /삼각분할/);
  assert.match(last, /점의 수를 두 번 더하고 3을 빼면 선의 수/);
  assert.match(last, /초콜릿 쪼개기/);
  assert.match(last, /^이건 게임일까요\?/);
  assert.doesNotMatch(beforeLast, /삼각|분할|두 번 더하고|× ?2|\+ 점 수/);
  assert.doesNotMatch(own, /삼각|분할|두 번 더하고|× ?2/);
  // 식의 표는 마지막 장에만 있다
  assert.deepEqual(T.why.map((slide) => Boolean(slide.rule)), [false, false, false, false, true]);
  assert.match(code, /`\$\{n\} \+ \$\{n\} − 3 = \$\{2 \* n - 3\}`/);
});

test('"왜 그럴까?"의 그림과 수: 점 6개를 두 가지로 끝까지 그어도 선 9개, 조각마다 점 − 2의 합이 그대로 4, 표의 수, 점마다 선 하나는 2개와 3개. 다른 방법으로 다시 따진다', () => {
  const [first, second, third, fourth, last] = T.why;
  // 첫 장: 두 그림 모두 엇갈림 없이 끝까지 그은 모습이고, 서로 다른데 선은 9개다
  for (const figure of first.figures) {
    assert.equal(figure.lines.length, 9);
    for (const p of figure.lines) for (const q of figure.lines) assert.equal(bruteCross(6, p, q), false);
    assert.deepEqual(bruteMoves('free', 6, figure.lines), []);
  }
  assert.notDeepEqual(first.figures[0].lines, first.figures[1].lines);
  assert.match(first.say, /끝날 때 선이 9개였어요\./);
  // 둘째 장: 조각마다 (점의 수 − 2)를 적으면 4, 2와 2, 1이 넷. 끝난 그림은 모두 세모다
  const sums = second.figures.map((figure) => facesOf(6, figure.lines).map((face) => face.points.length - 2));
  assert.deepEqual(sums, [[4], [2, 2], [1, 1, 1, 1]]);
  assert.deepEqual(second.figures.map((figure) => Boolean(figure.faces)), [true, true, true]);
  assert.deepEqual(bruteMoves('free', 6, second.figures[2].lines), []);
  assert.match(second.say, /세모가 꼭 4개예요\./);
  // 셋째 장: 점의 수마다 세모(점 − 2), 안쪽 선(세모 − 1), 둘레 선(점), 모두(끝날 때 선의 수). 모두는 다른 방법으로도 같다
  assert.deepEqual(third.table, [3, 4, 5, 6, 7, 8]);
  for (const n of third.table) {
    const all = freeTotal(n);
    assert.equal(all - n + 1, n - 2);
    if (n <= 7) assert.deepEqual(bruteExplore('free', n).finals, [all]);
  }
  assert.match(third.say, /9는 홀수라서 먼저 그은 쪽이 늘 마지막에 그어요\./);
  assert.match(code, /cells: \[cell\(n\), cell\(all - n \+ 1\), cell\(all - n\), cell\(n\), cell\(all\)\]/);
  // 넷째 장: 점마다 선 하나, 점 6개는 선 2개에서도 3개에서도 끝난다
  assert.deepEqual(bruteExplore('once', 6).finals, [2, 3]);
  const [two, three] = fourth.figures;
  for (const [figure, count] of [[two, 2], [three, 3]]) {
    assert.equal(figure.kind, 'once');
    assert.equal(figure.lines.length, count);
    assert.deepEqual(bruteMoves('once', 6, []).length > 0, true);
    // 엇갈리지 않고 한 점에 선이 하나뿐인 모습을 차례로 그을 수 있고, 끝까지 그은 모습이다
    const drawn = [];
    for (const line of figure.lines) {
      assert.ok(bruteMoves('once', 6, drawn).some(([a, b]) => a === line[0] && b === line[1]), JSON.stringify(line));
      drawn.push(line);
    }
    assert.deepEqual(bruteMoves('once', 6, drawn), []);
  }
  // 마지막 장: 점 3~10개마다 점 + 점 − 3이 끝날 때 선의 수와 같다(점 7개까지는 다른 방법으로도)
  for (const n of last.rule) assert.equal(freeTotal(n), n + n - 3);
  for (const slide of T.why) for (const figure of slide.figures) assert.ok(T.whyNotes[figure.note], figure.note);
});

test('끝났을 때, 풀이, 직접 만들기의 말: 선의 수와 이기는 쪽을 풀이 프로그램이 센 값으로 말한다', () => {
  assert.equal(fill(T.right.kid, { n: 7 }), '선 7개를 긋고 끝났어요. 마지막 선은 내가 그어서 이번 판은 내가 이겼어요.');
  assert.match(code, /const parts = \[fill\(T\.right\[round\.winner\], \{ n: game\.lines \}\)\];/);
  assert.match(code, /const parts = \[fill\(T\.right\.table, \{ n: round\.board\.n, k: solution\.min \}\)\];/);
  // 끝날 때 선의 수가 늘 같은 판과 달라지는 판의 말(직접 만들기와 풀이가 같이 쓴다)
  assert.match(code, /if \(solution\.fixed\) say\.push\(fill\(T\.solution\.fixed, \{ n: solution\.min \}\), T\.solution\[solution\.winner\]\);/);
  assert.match(code, /else say\.push\(T\.solution\[`best-\$\{solution\.winner\}`\], fill\(T\.solution\.range, \{ k: solution\.min, n: solution\.max \}\)\);/);
  const once10 = solve({ kind: 'once', n: 10, given: [] });
  assert.equal([T.solution[`best-${once10.winner}`], fill(T.solution.range, { k: once10.min, n: once10.max })].join(' '), '이 판은 둘 다 잘 두면 먼저 긋는 쪽이 이겨요. 끝날 때 선은 적으면 3개, 많으면 5개예요.');
  const once5 = solve({ kind: 'once', n: 5, given: [] });
  assert.equal([fill(T.solution.fixed, { n: once5.min }), T.solution[once5.winner]].join(' '), '이 판은 어떻게 그어도 선 2개에서 끝나요. 그래서 나중에 긋는 쪽이 늘 이겨요.');
  // 자물쇠는 넣는 때에 맞는지 정해진다(끝날 때 선의 수가 늘 같은 판만 자물쇠 판이다)
  assert.match(code, /const correct = solution\.fixed && value === solution\.min;/);
  for (const level of [2, 3]) for (let seed = 1; seed <= 12; seed++) assert.equal(generateBoard(level, seed).solution.fixed, true);
  const make = part('id="make-chords"', 'id="make-flowerbed"');
  for (const id of ['chords-make-fewer', 'chords-make-n', 'chords-make-more', 'chords-make-kinds', 'chords-make-board', 'chords-make-solve', 'chords-make-result', 'chords-make-play']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /id="chords-make-solve"[^>]*>선생님, 누가 이겨요\?</);
  assert.match(make, /id="chords-make-play"[^>]*>내가 해 볼래요</);
  assert.match(make, /data-kind="free">선 긋기</);
  assert.match(make, /data-kind="once">점마다 선 하나</);
  assert.match(code, /\n {4}madeBoard,\n/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 답하는 칸, 끝난 뒤의 단추, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['home-chords-sample', 'home-chords-ask', 'home-chords-play', 'home-chords-pick', 'home-chords-make', 'home-chords-blank', 'chords-board', 'chords-count', 'chords-status', 'chords-drawn', 'chords-pad', 'chords-who', 'chords-note', 'chords-order', 'chords-first', 'chords-second', 'chords-order-line', 'chords-rows-box', 'chords-rows', 'chords-lock-box', 'chords-lock', 'chords-ask', 'chords-typed', 'chords-lock-note', 'chords-keys', 'chords-put', 'chords-turn-box', 'chords-turn', 'chords-past-box', 'chords-past-title', 'chords-past', 'chords-swap', 'chords-replay', 'make-chords']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="chords-title"', '</section>'), /<h2 id="chords-title">원 위 점 잇기<\/h2>/);
  assert.ok(visibleText(part('id="chords-title"', '</section>')).includes(T.home.ask.play));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-chords-make" class="menu-item"/);
  assert.match(pad, /id="chords-first"[^>]*>먼저 그을래요</);
  assert.match(pad, /id="chords-second"[^>]*>나중에 그을래요</);
  assert.match(pad, /data-n="erase">지우기</);
  // 카드는 모자 퍼즐 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="hats-title"') < html.indexOf('id="chords-title"'));
  assert.ok(html.indexOf('id="chords-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(모자 퍼즐 다음)
  assert.match(read('src/main.js'), /hats: createHats\(frame\), chords: createChords\(frame\), /);
  assert.match(read('src/check-main.js'), /\['chords', '원 위 점 잇기'\]/);
  assert.match(read('src/core/smaller.js'), /hats: smallerHats, chords: smallerChords, /);
  assert.match(code, /smaller: \(round, turn\) => smallerChords\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  // 선생님이 뜸을 들이는 것 말고는 스스로 넘어가는 것이 없다
  assert.doesNotMatch(board + code, /setInterval|requestAnimationFrame/);
});

test('화면: 점은 넓게 눌린다(점 10개에서도 44픽셀보다 크고 이웃한 점의 누르는 자리가 겹치지 않는다). 선과 점은 색만이 아니라 모양으로도 보인다', () => {
  const { SIZE, RADIUS, REACH } = SHAPE;
  // 그림은 가로세로 SIZE이고 판 칸(1180×820 화면에서 400픽셀쯤)에 맞춰 줄거나 는다
  const scale = 400 / SIZE;
  assert.ok(2 * REACH * scale >= 44, `점 ${2 * REACH * scale}`);
  assert.ok(2 * RADIUS * Math.sin(Math.PI / 10) > 2 * REACH);
  assert.match(css, /\n\.cd-line\.teacher \{[^}]*stroke-dasharray/);
  assert.match(css, /\n\.cd-ghost \{[^}]*stroke-dasharray/);
  assert.match(css, /\n\.cd-dot\.used \{\s*fill: var\(--ink\);/);
  assert.match(css, /\n\.cd-row-value\.empty \{[^}]*border: 2px dashed/);
  assert.match(css, /\n\.btn\.cd-row \{[^}]*min-height: 60px;/);
  assert.match(css, /\n\.btn\.cd-row\[aria-pressed='true'\] \{\s*border: 5px solid/);
  for (const name of ["'cd-given'", "'cd-crossed'", "'cd-ghost'", "'cd-fresh'", "'cd-pick'"]) assert.ok(board.includes(name), name);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'chords', level: 1, seed: 2, custom: false, mode: 'play', outcome: 'solved', hintsOpened: 0, answers: [{ t: 2, answer: 'first', correct: true, guess: null }], chose: true, assigned: false, choseWinner: true, winner: 'kid', rematch: false, moveCount: 4, wrongCount: 0, seconds: 50, board: { kind: 'free', n: 5, given: [] }, games: [{ lines: 7, first: 'kid', last: 'kid' }], solution: { possible: true }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. 게임은 이기는 쪽에 서서 이긴 판, 자물쇠 판은 틀린 답 없이 빨리 끝낸 판이 "한 번에 빠르게"다', () => {
  const tuning = tuningFor('chords');
  assert.deepEqual([tuning.startLevel, tuning.bottomLevel, tuning.topLevel, tuning.hintCount, tuning.whyAfter, tuning.fastWin, tuning.fastSolo], [1, 1, 5, 2, 'finished', true, true]);
  assert.match(read('src/core/level.js'), /원 위 점 잇기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'chords'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2 })], 'chords').offerHarder, true);
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, winner: 'teacher', choseWinner: false })], 'chords').offerHarder, false);
  // 자물쇠 판(기록에 winner가 없다): 틀린 답이 있거나 느리면 권하지 않는다
  const lock = (more) => finished({ level: 2, mode: 'guess', winner: undefined, chose: false, assigned: true, choseWinner: undefined, answers: [{ t: 5, answer: 'guess:7', correct: true, guess: null }], seconds: 60, ...more });
  assert.equal(recommend([lock({ id: 1 }), lock({ id: 2 })], 'chords').offerHarder, true);
  assert.equal(recommend([lock({ id: 1 }), lock({ id: 2, wrongCount: 1 })], 'chords').offerHarder, false);
  assert.equal(recommend([lock({ id: 1 }), lock({ id: 2, seconds: 400 })], 'chords').offerHarder, false);
  assert.equal(whyUnlocked([], 'chords'), false);
  assert.equal(whyUnlocked([finished()], 'chords'), true);
  // 이 형식은 따로 선 긋기 판을 세 판 끝까지 한 뒤에 "왜 그럴까?"를 연다
  assert.match(code, /if \(!whyOpen\(frame\.records\(\)\)\) return null;/);
  // 기록: 자물쇠 판에는 winner를 적지 않는다
  assert.match(code, /if \(gameMode && round\.mode !== 'guess'\) \{/);
});
