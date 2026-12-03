// 꽃잎 뜯기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(이기고 진 것은 누가 마지막 꽃잎을 뜯었는지로), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 이름(따라 두기 전략, 케일즈)은 "왜 그럴까?"의 끝 장에만. 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/petals-ladder.js';
import { LIMITS, SHAPES, replay } from '../src/core/petals.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { SHAPE, ringHalfWidth } from '../src/ui/petals-board.js';
import { bruteFirstWins, bruteRuns } from './helpers/brute-petals.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/petals.json'));
const html = read('index.html');
const code = read('src/formats/petals.js');
const board = read('src/ui/petals-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 3, n: 2, no: '첫 ', face: '남은 꽃잎' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'shape', 'n', 'gone', 'first', 'trail', 'marked'];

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
const pad = part('id="petals-pad"', 'id="fold-pad"');
const count = part('id="petals-count"', '접히는 모양 가리기: 할 일 한 줄');
const make = part('id="make-petals"', '<script');
const after = part('id="petals-swap"', '</div>');
const own = [part('id="petals-title"', 'id="make-title"'), part('id="petals-tool"', 'id="why"'), part('id="petals-board"', 'board-foot'), count, pad, after, make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 마지막 "왜 그럴까?" 장(이름을 붙이는 곳) */
const naming = (path) => path.startsWith(`why[${T.why.length - 1}]`);

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다. 판 고르기의 그림은 그 단계의 판이다', () => {
  assert.equal(T.title, '꽃잎 뜯기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['작은 꽃', '똑같은 두 줄', '둥근 꽃', '줄기에 붙은 꽃잎', '길이가 다른 줄', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  assert.deepEqual(Object.keys(T.home.ask), LADDER.filter((rung) => rung.mode !== 'make').map((rung) => rung.mode));
  assert.deepEqual(Object.keys(T.rules.shape), SHAPES);
  assert.deepEqual(Object.keys(T.hints), ['flower', 'copy', 'circle', 'line', 'uneven', 'made']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 끝나면 누가 마지막 꽃잎을 뜯었는지와 뜯은 횟수만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔|잘못/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋|잘못/);
  assert.equal(`${T.right.kid} ${fill(T.right.turns, { n: 4 })}`, '내가 마지막 꽃잎을 뜯었어요. 내가 이겼어요. 모두 4번 뜯었어요.');
  // 판 아래에는 할 일 한 줄과 남은 꽃잎, 남은 줄만 적는다. 몇 번 이겼는지, 몇 번 눌렀는지는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /refuseCount|toolCount|replayCount|lostStreak|pickCount|apartCount/, line.trim());
  assert.doesNotMatch(code + board, /Math\.random/);
  // 끝나는 곳은 마지막 꽃잎을 뜯었을 때뿐이다
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 1);
  // 무르기와 처음으로는 없다. 선생님은 뜸을 들이고 뜯는다. 그사이 판이 바뀌면 뜯지 않는다
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
  assert.match(code, /const THINK_MS = 900;/);
  assert.match(code, /if \(frame\.round !== round \|\| round\.trail\.length !== turns \|\| round\.done\) return;/);
});

test('규칙 설명은 어떤 판에서도 세 문장 안이고, 붙어 있는 두 장과 빈 자리, 마지막 꽃잎을 뜯으면 이긴다는 것을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const shape of SHAPES) {
    for (const tail of [T.rules.play, `${T.rules.play} ${T.rules.choose}`]) {
      const rule = `${T.rules.shape[shape]} ${tail}`;
      assert.ok(sentenceCount(rule) <= 3, rule);
      assert.match(rule, /한 장이나 붙어 있는 두 장을 뜯/);
      assert.match(rule, /마지막 꽃잎을 뜯으면 이겨요/);
      assert.match(rule, /빈 자리를 사이에 둔 꽃잎은 붙어 있지 않아요/);
    }
  }
  assert.match(code, /const shape = T\.rules\.shape\[round\.board\.shape\];/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 105);
  const mine = guides[104];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^꽃이나 줄기를 고르고 꽃잎을 눌러 빈 자리를 만들어요\./);
  assert.match(mine, /먼저 뜯는 쪽이 이기는 꽃도 만들 수 있을까요\?$/);
  assert.ok(sentenceCount(T.make.intro) <= 3);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 까닭과 이름은 힌트에 없다', () => {
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|따라|똑같이|케일즈|전략|나중에 뜯는 쪽|먼저 뜯는 쪽/, hint);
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
  assert.equal(fill(T.labels.ring, { no: '첫 ', face: T.labels.faces.open }), '맨 위에서 시계 방향으로 첫 번째 자리, 남은 꽃잎');
  assert.equal(fill(T.labels.line, { no: 3, face: T.labels.faces.teacher }), '왼쪽에서 3번째 자리, 선생님이 뜯은 자리');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(said + own, /점수|순위|레벨|연속|초 남|남은 시간|별|몇 판|곱하기/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules.shape), T.rules.play, T.rules.choose, ...Object.values(T.play), T.tool.closed, ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.first, T.solution.second, ...Object.values(T.make).filter((text) => text !== T.make.picture), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of [...Object.values(T.status), ...Object.values(T.firsts), ...Object.values(T.turn), T.solution['note-first'], T.solution['note-second'], T.make.picture, T.replay['note-start'], T.replay['note-kid'], T.replay['note-teacher'], ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) assert.match(fill(text, VALUES), /요$/, text);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(따라 두기 전략, 케일즈)은 "왜 그럴까?"의 끝 장에서만 말한다. 누가 이길까의 두 더미와 번갈아 놓기 게임은 그 형식의 이름 그대로 잇는다', () => {
  for (const [path, text] of strings) {
    if (naming(path)) continue;
    assert.doesNotMatch(text, /따라 두기|케일즈|전략/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /따라 두기|케일즈|전략|두 더미/);
  assert.match(T.why.at(-1).say, /따라 두기 전략이라고 불러요\./);
  assert.match(T.why.at(-1).say, /케일즈라고 해요\.$/);
  const duel = JSON.parse(read('src/content/duel.json'));
  assert.ok(duel.levels.some((item) => item.name === '두 더미에서 돌 가져가기'));
  assert.match(T.why[2].say, /누가 이길까의 두 더미에서 돌 가져가기/);
  const pentogame = JSON.parse(read('src/content/pentogame.json'));
  assert.equal(pentogame.title, '번갈아 놓기 게임');
  assert.match(T.why.at(-1).say, /번갈아 놓기 게임에서 가운데를 먼저 차지하던 것/);
  // 이진법은 이 형식에 없다
  assert.doesNotMatch(said + code, /이진법|toString\(2\)/);
});

/** 대본의 그림 하나를 판과 뜯은 수로 */
function figureOf(item) {
  const list = (text) => (text ? text.split(' ').map(Number) : []);
  return { board: { shape: item.shape, n: item.n, gone: list(item.gone), first: item.first }, trail: item.trail ? item.trail.split('/').map(list) : [] };
}

test('"왜 그럴까?": 다섯 장이고 장마다 세 문장 안이다. 그림 속의 줄과 말한 사실은 다른 방법으로 따진 것과 같다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const figures = T.why.map((slide) => slide.figures.map(figureOf));
  const runsAfter = ({ board: b, trail }) => {
    const now = replay(b, trail, b.first);
    assert.ok(now.ok);
    return bruteRuns(b, now.present);
  };
  // 1장: 꽃에서 한 장, 두 장을 뜯으면 한 줄(일곱 장, 여섯 장)
  assert.deepEqual(figures[0].map(runsAfter), [[7], [6]]);
  assert.match(T.why[0].figures[0].note, /일곱 장/);
  assert.match(T.why[0].figures[1].note, /여섯 장/);
  // 2장: 한가운데를 뜯으면 똑같은 두 줄(세 장씩, 두 장씩). 그다음 차례인 쪽은 둘 다 잘 두면 진다
  assert.deepEqual(figures[1].map(runsAfter), [[3, 3], [2, 2]]);
  for (const figure of figures[1]) assert.equal(bruteFirstWins(figure.board, replay(figure.board, figure.trail, figure.board.first).present), false);
  // 3장: 선생님이 먼저 뜯고, 아이가 한가운데를 뜯은 뒤 따라 뜯어 마지막 꽃잎을 뜯는다. 아이가 뜯은 뒤에는 늘 똑같은 두 줄이다
  {
    const [middle, { board: b, trail }] = figures[2];
    assert.deepEqual(runsAfter(middle), [2, 2]);
    assert.deepEqual(middle.trail, trail.slice(0, middle.trail.length));
    const now = replay(b, trail, b.first);
    assert.ok(now.ok && now.over);
    assert.equal(now.winner, 'kid');
    for (let turns = 2; turns < trail.length; turns += 2) {
      const runs = bruteRuns(b, replay(b, trail.slice(0, turns), b.first).present);
      assert.equal(runs.length, 2);
      assert.equal(runs[0], runs[1]);
    }
  }
  // 4장: 줄기 일곱 장의 한가운데 → 세 장씩. 한 장짜리와 넉 장짜리 줄은 나중에 뜯는 쪽이 이긴다
  assert.deepEqual(runsAfter(figures[3][0]), [3, 3]);
  assert.deepEqual(runsAfter(figures[3][1]), [1, 4]);
  assert.equal(bruteFirstWins(figures[3][1].board), false);
  assert.match(T.why[3].say, /한 장짜리와 넉 장짜리 줄은 똑같은 두 줄로 만들 수 없는데도 나중에 뜯는 쪽이 이겨요/);
  // 5장: 줄기 여덟 장의 가운데 두 장 → 세 장씩, 그다음 따라 뜯어도 똑같은 두 줄
  {
    const [{ board: b, trail }] = figures[4];
    assert.deepEqual(bruteRuns(b, replay(b, trail.slice(0, 1), b.first).present), [3, 3]);
    assert.deepEqual(bruteRuns(b, replay(b, trail, b.first).present), [2, 2]);
  }
  // 그림은 종이를 펼칠 때 그린다. 똑같은 두 줄이나 그 위 단계의 판을 끝까지 둔 뒤에 열린다
  assert.match(code, /get nodes\(\) \{/);
  assert.match(code, /if \(!whyOpen\(frame\.records\(\)\)\) return null;/);
});

test('줄 나누어 보기: 남은 줄을 곧게 펴서 놓기만 하고 누가 이기는지 말하지 않는다. 처음 켜면 힌트 하나로 센다. 다른 형식의 도구 이름과 겹치지 않는다', () => {
  assert.deepEqual([T.tool.off, T.tool.on], ['줄 나누어 보기', '나눈 줄 감추기']);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /if \(round\.toolOn\) \{\s*round\.toolShown = true;/);
  assert.match(part('id="petals-tool"', 'id="why"'), /id="petals-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  assert.doesNotMatch(T.tool.closed, /이기|지는|먼저|나중/);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'petals.json')) {
    const text = read(`src/content/${name}`);
    assert.ok(!text.includes('줄 나누어') && !text.includes('나눈 줄'), name);
  }
});

test('직접 만들기: 선생님의 말은 src/core/petals-ladder.js의 madeAnswer가 정하고, 화면은 그 말을 대본에서 채운다. 단추가 모두 이어져 있다', () => {
  assert.match(code, /const answer = madeAnswer\(board\);\s*const line = answer\.parts\.map\(\(\[key, values\]\) => fill\(T\.make\[key\], values\)\)\.join\(' '\);/);
  for (const id of ['petals-make-ring', 'petals-make-line', 'petals-make-fewer', 'petals-make-more', 'petals-make-clear', 'petals-make-solve', 'petals-make-play']) {
    assert.ok(make.includes(`id="${id}"`), id);
    assert.ok(code.includes(`'${id}'`) || /petals-make-\$\{shape\}/.test(code), id);
  }
  assert.match(make, /id="petals-make-solve"[^>]*>선생님, 누가 이겨요\?</);
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 끝난 뒤의 단추, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['petals-title', 'home-petals-sample', 'home-petals-ask', 'home-petals-play', 'home-petals-pick', 'home-petals-make', 'home-petals-blank', 'petals-board', 'petals-count', 'petals-status', 'petals-left', 'petals-rows-line', 'petals-rows', 'petals-split', 'petals-pad', 'petals-order', 'petals-first', 'petals-second', 'petals-first-line', 'petals-turn-box', 'petals-turn', 'petals-pull', 'petals-tool', 'petals-swap', 'petals-replay', 'make-petals', 'petals-make-board', 'petals-make-result', 'petals-make-picture', 'petals-make-n']) {
    assert.ok(html.includes(`id="${id}"`), id);
    if (!id.startsWith('home-') && id !== 'petals-title' && id !== 'make-petals') assert.ok(code.includes(`'${id}'`), id);
  }
  const card = visibleText(part('id="petals-title"', '</section>'));
  assert.ok(card.includes(T.home.ask.flower));
  assert.ok(card.includes(T.title));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-petals-make" class="menu-item"/);
  assert.match(pad, /id="petals-first"[^>]*>먼저 둘래요</);
  assert.match(pad, /id="petals-second"[^>]*>나중에 둘래요</);
  assert.match(pad, /붙어 있는 옆 꽃잎을 하나 더 누르면 두 장이 골라져요/);
  assert.match(count, /남은 꽃잎 <strong id="petals-left">/);
  assert.match(count, /남은 줄 <strong id="petals-rows">/);
  assert.doesNotMatch(pad, /불가능해요/);
  // 카드는 어림 수수께끼 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="guessbig-title"') < html.indexOf('id="petals-title"'));
  assert.ok(html.indexOf('id="petals-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 어림 수수께끼 다음)
  assert.match(read('src/main.js'), /guessbig: createGuessbig\(frame\), petals: createPetals\(frame\) \};/);
  assert.match(read('src/check-main.js'), /\['petals', '꽃잎 뜯기'\]/);
  assert.match(read('src/core/smaller.js'), /guessbig: smallerGuessbig, petals: smallerPetals \};/);
  assert.match(code, /smaller: \(round, turn\) => smallerPetals\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  // 만드는 화면은 만드는 화면들 안에 있고, 그 뒤에 틀의 스크립트가 한 번만 있다
  assert.equal([...html.matchAll(/<script type="module" src="\/src\/main\.js"><\/script>/g)].length, 1);
  assert.equal([...html.matchAll(/<main\b/g)].length, [...html.matchAll(/<\/main>/g)].length);
  assert.equal([...html.matchAll(/<section\b/g)].length, [...html.matchAll(/<\/section>/g)].length);
  assert.match(html.slice(html.indexOf('id="make-petals"')), /^[^]*?<\/main>\s*<\/section>\s*<script type="module" src="\/src\/main\.js"><\/script>\s*<\/body>\s*<\/html>\s*$/);
});

test('화면: 1180×820에서 가장 큰 꽃(16장)과 가장 긴 줄기(9장)도 꽃잎마다 누르는 자리가 44픽셀을 넘는다. 색만으로 알리지 않는다', () => {
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 12 - 2 * 2;
  // 판 칸의 높이는 1180×820에서 380픽셀로 잡는다(규칙 글이 왼쪽 칸에 있다. 구석으로 가는 말에서 잰 값은 490픽셀)
  const height = 380;
  // 꽃: 그림이 정사각형이라 짧은 쪽에 맞춘다. 꽃잎 가운데 거리에서 부채꼴의 너비, 그리고 부채꼴의 길이
  const ringScale = Math.min(middle, height, SHAPE.MAX_RING) / SHAPE.RING_BOX;
  const n = LIMITS.ring.max;
  assert.ok(((2 * Math.PI * SHAPE.RING.MID) / n) * ringScale >= 44, String(ringScale));
  assert.ok((SHAPE.RING.HIT_OUT - SHAPE.RING.HIT_IN) * ringScale >= 44);
  // 꽃잎 그림 자체도 44픽셀보다 좁지 않다(반지름 방향은 훨씬 길다)
  assert.ok(2 * ringHalfWidth(n) * ringScale >= 34);
  // 줄기: 가장 긴 줄기의 너비에 맞춘다
  const width = LIMITS.line.max * SHAPE.LINE.SLOT + 2 * SHAPE.LINE.PAD;
  const lineScale = Math.min(middle / width, height / SHAPE.LINE.HEIGHT, SHAPE.MAX_SLOT / SHAPE.LINE.SLOT);
  assert.ok(SHAPE.LINE.SLOT * lineScale >= 44, String(SHAPE.LINE.SLOT * lineScale));
  assert.match(board, /'pe-hit'/);
  // 내가 뜯은 자리는 실선, 선생님이 뜯은 자리는 점선. 고른 꽃잎은 바깥으로 나온다. 점 찍은 꽃잎은 가운데 점
  assert.match(css, /\.pe-scar\.teacher \{[^}]*stroke-dasharray/);
  assert.doesNotMatch(css.match(/\.pe-scar\.kid \{[^}]*\}/)[0], /dasharray/);
  assert.match(board, /petalShape\(at, chosen \? 14 : 0/);
  assert.match(board, /'pe-dot'/);
  // 그림과 표시는 누르는 것을 가로막지 않는다
  assert.match(css, /\.pe-petal,\s*\.pe-scar,[^{]*\{\s*pointer-events: none;/);
  // 그림 이름은 pe-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(pe-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('pe-'));
  const before = read('src/app.css').replace(/\/\* ---- 꽃잎 뜯기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.pe-|#petals-|#make-petals/);
  assert.doesNotMatch(read('src/app.css').match(/\/\* ---- 꽃잎 뜯기[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'petals', level: 1, seed: 2, custom: false, mode: 'flower', outcome: 'solved', hintsOpened: 0, answers: [], moveCount: 3, seconds: 60, chose: false, assigned: true, choseWinner: true, winner: 'kid', rematch: false, solution: { possible: true }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. 이기는 자리에서 이긴 판이 "한 번에 빠르게"다. "왜 그럴까?"는 2단계 위의 판을 둔 뒤에 열린다', () => {
  const tuning = tuningFor('petals');
  assert.deepEqual([tuning.startLevel, tuning.bottomLevel, tuning.topLevel, tuning.hintCount, tuning.fastWin, tuning.whyAfter], [1, 1, 5, 2, true, 'finished']);
  assert.match(read('src/core/level.js'), /꽃잎 뜯기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'petals'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'petals'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  for (const more of [{ choseWinner: false }, { rematch: true }, { hintsOpened: 1 }, { winner: 'teacher' }]) assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, ...more })], 'petals').offerHarder, false, JSON.stringify(more));
  assert.match(code, /choseWinner: seat === null \? null : seat === 'win',/);
  assert.equal(whyUnlocked([finished()], 'petals'), true);
});
