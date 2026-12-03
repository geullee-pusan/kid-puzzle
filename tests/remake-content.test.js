// 같은 모양 다시 만들기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 이름(넓이, 펜토미노, 테트로미노)은 "왜 그럴까?"의 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/remake-ladder.js';
import { KINDS } from '../src/core/remake.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteCovers, bruteDead, brutePlacements, familyRemakes, pieceCount } from './helpers/brute-remake.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/remake.json'));
const html = read('index.html');
const code = read('src/formats/remake.js');
const board = read('src/ui/remake-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 3, f: '가', n: 2, no: '첫 ', total: 4, face: '막대와 컵으로', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'rows', 'rings', 'origin'];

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
const pad = part('id="remake-pad"', 'id="faraway-pad"');
const foot = part('id="remake-count"', 'id="faraway-count"');
const own = [part('id="remake-title"', 'id="faraway-title"'), part('id="remake-tool"', 'id="faraway-tool"'), part('id="remake-board"', 'id="faraway-board"'), foot, pad, part('id="make-remake"', 'id="make-faraway"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 그림 판의 점들과 조각마다의 점들 */
function figure(rows) {
  const points = [];
  const pieces = {};
  rows.forEach((row, y) =>
    [...row].forEach((mark, x) => {
      if (mark === '.') return;
      points.push([x, y]);
      if (mark !== '#') (pieces[mark] ??= []).push([x, y]);
    }),
  );
  return { points, pieces, w: rows[0].length };
}
const sameSet = (a, b) => assert.deepEqual(new Set(a.map((p) => p.join())), new Set(b.map((p) => p.join())));

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다. 조각 이름은 다섯 칸 조각으로 직사각형과 같다', () => {
  assert.equal(T.title, '같은 모양 다시 만들기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['새 조각 둘', '짝 찾기', '둘 고르기', '이 둘로 될까요?', '모두 찾기', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['all', 'choose', 'given', 'maybe', 'partner']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['all', 'choose', 'given', 'made', 'maybe', 'partner']);
  assert.deepEqual(Object.keys(T.rules).sort(), ['all', 'choose', 'given', 'maybe', 'must']);
  const pento = JSON.parse(read('src/content/pento.json'));
  assert.deepEqual(T.pieces, pento.pieces);
  for (const kind of KINDS) {
    const name = T.pieces[kind];
    // 받침이 있으면 과/으로/은, 없으면 와/로/는(ㄹ 받침은 로)
    const last = name.charCodeAt(name.length - 1) - 0xac00;
    const final = last >= 0 && last < 11172 ? last % 28 : 0;
    assert.equal(T.and[kind], `${name}${final ? '과' : '와'}`, kind);
    assert.equal(T.by[kind], `${name}${final && final !== 8 ? '으로' : '로'}`, kind);
    assert.equal(T.topic[kind], `${name}${final ? '은' : '는'}`, kind);
  }
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 끝나는 곳은 다 덮었을 때, 안 되는 판의 "불가능해요", 모두 찾기의 끝과 "여기까지 할래요"', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 4);
  assert.match(code, /if \(round\.board\.goal !== 'all'\) \{[\s\S]*?frame\.finish\('solved'\);/);
  assert.match(code, /if \(foundOf\(round\)\.length === frame\.solution\.pairs\.length\) \{\s*flash = null;\s*frame\.finish\('solved'\);/);
  // 되는 판의 "불가능해요"는 틀렸다고 하지 않고 되는 판이라는 사실만 말한다(수준 맞추기는 wrongCount로 센다)
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(T.play['possible-press'], /^이 두 조각으로 같은 모양을 만들 수 있어요\./);
  // 판 아래에는 놓은 조각과 남은 빈칸만 적는다. 몇 번 눌렀는지, 덮는 짝은 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|moveCount|solution\.pairs|others/, line.trim());
  assert.doesNotMatch(code + board, /Math\.random/);
  // 선생님이 끝에 하는 말: 처음 두 조각이 아닌 조각으로 만드는 짝의 수(풀이 프로그램이 센 사실)
  assert.equal(fill(T.right['others-many'], { n: 3 }), '처음 두 조각이 아닌 조각으로 만드는 짝은 모두 3가지예요.');
  assert.match(code, /solution\.others === 1 \? T\.right\['others-one'\] : fill\(T\.right\['others-many'\], \{ n: solution\.others \}\)/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 처음 두 조각의 이름과 "다른 조각"을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const rule of Object.values(T.rules)) {
    assert.ok(sentenceCount(fill(rule, VALUES)) <= 3, rule);
    assert.match(rule, /^이 모양은 \{face\} 만들었어요\./);
  }
  assert.equal(fill(T.rules.given, { face: '막대와 깃발로' }), '이 모양은 막대와 깃발로 만들었어요. 쟁반의 다른 두 조각을 끌어 놓아 같은 모양을 빈틈없이 덮어요. 조각은 돌리고 뒤집어도 돼요.');
  assert.match(code, /const ruleLine = \(round\) => fill\(T\.rules\[ruleKey\(round\.board\)\], \{ face: originBy\(round\.board\) \}\);/);
  assert.match(visibleText(pad), /동그라미가 찍힌 조각은 꼭 써요\./);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 102);
  const mine = guides[90];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^칸을 누르거나 끌어서 한 덩어리로 이어진 10칸을 칠해요\./);
  assert.match(mine, /짝이 여러 가지인 모양을 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|\d|넓이|펜토미노|테트로미노|안 돼요/, hint);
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
  assert.equal(fill(T.play.found, { face: '막대와 컵으로', n: 2 }), '막대와 컵으로 같은 모양을 만들었어요. 지금까지 2가지를 찾았어요.');
  assert.equal(fill(T.reasons.nofit, { face: '십자는' }), '십자는 이 모양 어디에도 들어가지 않아요.');
  assert.equal(fill(T.right.stopped, { n: 1, total: 3 }), '짝 3가지 가운데 1가지를 찾았어요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.reasons), ...Object.values(T.right), T.solution.cover, T.solution.all, T.solution.impossible, ...Object.entries(T.make).filter(([key]) => key !== 'count').map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다
  for (const text of Object.values(T.status)) assert.ok([...fill(text, VALUES)].length <= 22, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const key of ['origin', 'note', 'board']) assert.match(fill(T.solution[key], VALUES), /요$/);
  assert.match(fill(T.pad.origin, VALUES), /요$/);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
  // 처음 화면 카드의 물음에는 수를 적지 않는다
  for (const text of Object.values(T.home.ask)) assert.doesNotMatch(text, /\d/, text);
});

test('이름(넓이, 펜토미노, 테트로미노)은 "왜 그럴까?"의 끝 장에서만 꺼낸다. 도구는 무엇을 하라고 말하지 않고, 다른 형식의 도구 이름과 겹치지 않는다', () => {
  const last = `why[${T.why.length - 1}]`;
  for (const [path, text] of strings) if (!path.startsWith(last)) assert.doesNotMatch(text, /넓이|펜토미노|테트로미노/, path);
  assert.doesNotMatch(own, /넓이|펜토미노|테트로미노/);
  assert.match(T.why.at(-1).say, /칸 수가 같은 모양은 넓이가 같다고 해요\./);
  assert.match(T.why.at(-1).say, /다섯 칸 조각을 펜토미노, 네 칸 조각을 테트로미노라고 불러요\./);
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다
  assert.doesNotMatch(own, /나무 심기|÷|짝수|홀수|두 색|세 색|같은 색|다른 색|색마다|한 색|나머지|바뀌지 않|무늬|제곱|공약수|배수|이진|가장 적게|최소/);
  assert.deepEqual([T.tool.off, T.tool.on], ['덮을 수 있는 칸 보기', '덮을 수 있는 칸 감추기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'remake.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    assert.ok(!JSON.stringify(other).includes('덮을 수 있는 칸'), name);
  }
  // 도구는 골라 둔 조각이 닿는 빈칸만 칠한다. 처음 켜면 힌트 하나로 센다
  assert.match(code, /reachOf\(board, usedOf\(others\), board\.pieces\[selected\]\)/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
});

test('"왜 그럴까?": 금이 다른 자리 → 막힌 판 둘 → 모든 칸에 닿아도 안 되는 판(모든 경우) → 이름. 그림의 판과 수를 되짚기로 다시 따진다', () => {
  assert.equal(T.why.length, 4);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth] = T.why;
  // 첫 장: 막대와 깃발로 만든 모양을 ㄱ자와 모서리로 다시 만든다(같은 칸, 다른 금)
  const made = figure(first.figures[0].rows);
  const again = figure(first.figures[1].rows);
  assert.equal(first.figures[0].origin, true);
  assert.deepEqual(Object.keys(made.pieces).sort(), ['i', 'p']);
  assert.deepEqual(Object.keys(again.pieces).sort(), ['l', 'v']);
  sameSet(made.points, again.points);
  assert.equal(made.points.length, 10);
  const covers = bruteCovers(made.points, ['l', 'v']).covers;
  assert.equal(covers.length, 1);
  for (const piece of covers[0]) sameSet(piece.points, again.pieces[piece.kind]);
  assert.match(first.say, /^선생님은 막대와 깃발로 만든 모양을 ㄱ자와 모서리로 다시 만들었어요\./);
  // 둘째 장: 십자는 어디에도 들어가지 않고, 망치와 번개는 고리 칸에 닿지 못한다(둘 다 다른 곳에는 들어간다)
  const nofit = figure(second.figures[0].rows);
  assert.equal(brutePlacements(nofit.points, 'x').length, 0);
  assert.ok(brutePlacements(nofit.points, 'y').length > 0);
  const dead = figure(second.figures[1].rows);
  assert.ok(brutePlacements(dead.points, 't').length > 0 && brutePlacements(dead.points, 'z').length > 0);
  sameSet(
    bruteDead(dead.points, ['t', 'z']),
    second.figures[1].rings.map((cell) => [cell % dead.w, Math.floor(cell / dead.w)]),
  );
  assert.equal(bruteCovers(dead.points, ['t', 'z']).count, 0);
  // 셋째 장: 망치와 뱀은 모든 칸에 닿는데 안 된다. 망치의 자리는 그림의 두 군데뿐이고, 남는 칸이 저마다 세 덩어리다
  assert.match(third.say, /^어, /);
  const shape = figure(third.figures[0].rows).points;
  assert.deepEqual(bruteDead(shape, ['t', 'n']), []);
  assert.equal(bruteCovers(shape, ['t', 'n']).count, 0);
  const places = brutePlacements(shape, 't');
  assert.equal(places.length, 2);
  for (const item of third.figures) {
    const { points, pieces } = figure(item.rows);
    sameSet(points, shape);
    assert.ok(places.some((place) => place.map((p) => p.join()).sort().join() === pieces.t.map((p) => p.join()).sort().join()));
    const rest = points.filter(([x, y]) => !pieces.t.some(([px, py]) => px === x && py === y));
    assert.equal(pieceCount(rest), 3);
  }
  // 끝 장: 네 칸 조각 다섯 가지로는 서로 다른 두 조각을 붙인 모양을 남은 다른 두 조각으로 다시 만드는 일이 한 번도 없다
  const four = familyRemakes('four');
  assert.ok(four.made > 50);
  assert.equal(four.remade, 0);
  for (const item of fourth.figures) assert.equal(figure(item.rows).points.length, 10);
  assert.match(fourth.say, /테트로미노 다섯 가지로는 이렇게 다른 두 조각으로 다시 만드는 모양이 하나도 없었어요\.$/);
});

test('풀이와 직접 만들기: 덮는 법과 처음 두 조각을 그려 보인다. 선생님은 칠한 모양을 만드는 짝을 모두 말한다', () => {
  assert.match(code, /const cards = pairs\.slice\(0, MAKE_CARDS\)\.map\(\(pair\) => coverCard\(shape, pair\.cover, \{ mini: true \}\)\);/);
  // 따져 준 뒤에 모양을 고치면 앞의 모양에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-remake"', 'id="make-faraway"');
  for (const id of ['remake-make-count', 'remake-make-clear', 'remake-make-board', 'remake-make-solve', 'remake-make-result', 'remake-make-play', 'remake-make-picture']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /id="remake-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="remake-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /\$\('remake-stop'\)\.hidden = !\(playing && list\.length > 0\);/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['remake-title', 'home-remake-sample', 'home-remake-ask', 'home-remake-play', 'home-remake-pick', 'home-remake-make', 'home-remake-blank', 'remake-board', 'remake-grid', 'remake-tray', 'remake-count', 'remake-status', 'remake-placed', 'remake-empty', 'remake-pad', 'remake-origin', 'remake-flip', 'remake-must-note', 'remake-tool-note', 'remake-maybe', 'remake-impossible', 'remake-found-box', 'remake-found', 'remake-found-list', 'remake-stop', 'remake-tool', 'make-remake']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="remake-title"', '</section>'), /<h2 id="remake-title">같은 모양 다시 만들기<\/h2>/);
  assert.ok(visibleText(part('id="remake-title"', '</section>')).includes(T.home.ask.given));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-remake-make" class="menu-item"/);
  assert.match(pad, /id="remake-stop"[^>]*hidden>여기까지 할래요</);
  assert.match(pad, /id="remake-impossible"[^>]*>불가능해요</);
  assert.match(pad, /id="remake-flip"[^>]*>뒤집기</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="remake-tool"', 'id="faraway-tool"'), /id="remake-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 두 거울 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="mirrors-title"') < html.indexOf('id="remake-title"'));
  assert.ok(html.indexOf('id="remake-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 두 거울 다음)
  assert.match(read('src/main.js'), /mirrors: createMirrors\(frame\), remake: createRemake\(frame\), /);
  assert.match(read('src/check-main.js'), /\['remake', '같은 모양 다시 만들기'\]/);
  assert.match(read('src/core/smaller.js'), /mirrors: smallerMirrors, remake: smallerRemake, /);
  assert.match(code, /smaller: \(round, turn\) => smallerRemake\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 rmk-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(rmk-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('rmk-'));
  assert.doesNotMatch(board, /'(tt|pt|mi|nq)-/);
  const before = read('src/app.css').replace(/\/\* ---- 같은 모양 다시 만들기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.rmk-|#remake-|#make-remake/);
  assert.doesNotMatch(read('src/app.css').match(/\/\* ---- 같은 모양 다시 만들기[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

test('화면: 1180×820 화면에서 가장 큰 판(가로 6칸, 세로 4칸)의 칸과 쟁반의 단추가 44픽셀을 넘는다. 표시는 색만이 아니다', () => {
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  // 판 자리의 높이는 370px로 잡는다. 쟁반이 두 줄(64px씩, 사이 6px)이고 판과 쟁반 사이가 10px이다
  const slot = Number(css.match(/\n\.rmk-tray\.two-rows \.rmk-slot \{[^}]*width: (\d+)px/)[1]);
  const big = Number(css.match(/\n\.rmk-slot \{[^}]*width: (\d+)px/)[1]);
  assert.ok(slot >= 44 && big >= 44);
  const height = 370 - (2 * slot + 6) - 10;
  const cell = Math.min(middle / 6, height / 4);
  assert.ok(cell >= 44, `${cell}`);
  // 끌기와 놓기는 판과 쟁반에서 화면을 굴리지 않는다
  assert.match(css, /\.rmk-grid\.live \.rmk-svg \{[^}]*touch-action: none;/);
  assert.match(css, /\n\.rmk-slot \{[^}]*touch-action: none;/);
  // 색만으로 알리지 않는다: 덮을 수 있는 칸은 가운데 점, 처음 두 조각은 줄무늬, 꼭 쓸 조각은 겹 테두리와 동그라미, 짚는 칸은 점선
  assert.match(board, /'rmk-reach-dot'/);
  assert.match(board, /'rmk-stripe'/);
  assert.match(board, /'rmk-must-dot'/);
  assert.match(css, /\.rmk-ring \{[^}]*stroke-dasharray/);
  assert.match(css, /\.rmk-slot\.must \{[^}]*double/);
  // 그림의 겹(둘레, 조각, 줄무늬, 점, 고리, 놓일 자리, 동그라미)은 누름을 가로채지 않는다
  const passive = css.match(/\n((?:\.rmk-[\w-]+,\s*)+\.rmk-[\w-]+) \{\s*pointer-events: none;/)[1];
  for (const name of ['rmk-shape', 'rmk-piece', 'rmk-stripe', 'rmk-reach-dot', 'rmk-ring', 'rmk-ghost', 'rmk-must-dot']) assert.ok(passive.includes(`.${name}`), name);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'remake', level: 1, seed: 1, custom: false, mode: 'given', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'pair:l+v', correct: true, guess: null }], wrongCount: 0, moveCount: 2, seconds: 30, solution: { possible: true, pairs: [['l', 'v']], others: 1, why: null }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('remake');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /같은 모양 다시 만들기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'remake'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'remake'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([], 'remake'), false);
  assert.equal(whyUnlocked([finished()], 'remake'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'remake'), false);
  assert.match(code, /solution: \{ possible: solution\.possible, pairs: solution\.pairs\.map\(\(pair\) => pair\.kinds\), others: solution\.others, why: solution\.why \},/);
});
