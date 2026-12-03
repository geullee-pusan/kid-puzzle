// 구석으로 가는 말 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(이기고 진 것은 누가 구석에 놓았는지로), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 이름(뒤에서부터 풀기, 위토프)은 "왜 그럴까?"의 끝 장에만. 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard, rungOf } from '../src/core/corner-ladder.js';
import { LIMITS, MOVES, colorsOf, replay } from '../src/core/corner.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { SHAPE } from '../src/ui/corner-board.js';
import { bruteColors, patternColors, queenPairs, spotOf, stepsOf, cellAt } from './helpers/brute-corner.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/corner.json'));
const html = read('index.html');
const code = read('src/formats/corner.js');
const board = read('src/ui/corner-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 3, n: 2, no: '첫 ', face: '빈 칸' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'rows', 'cols', 'move', 'blocked', 'start', 'shown', 'trail', 'first', 'rings'];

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
const pad = part('id="corner-pad"', 'id="lastdigit-pad"');
const count = part('id="corner-count"', 'id="lastdigit-count"');
const make = part('id="make-corner"', 'id="make-lastdigit"');
const after = part('id="corner-swap"', '</div>');
const own = [part('id="corner-title"', 'id="lastdigit-title"'), part('id="corner-tool"', 'id="lastdigit-tool"'), part('id="corner-board"', 'id="lastdigit-board"'), count, pad, after, make].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 마지막 "왜 그럴까?" 장(이름을 붙이는 곳) */
const naming = (path) => path.startsWith(`why[${T.why.length - 1}]`);

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다. 판 고르기의 그림은 그 단계의 판이다', () => {
  assert.equal(T.title, '구석으로 가는 말');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['한 칸씩', '이기는 칸 칠하기', '멀리 가는 말', '막힌 칸이 있는 판', '비스듬히도 가는 말', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) generateBoard(entry.level, entry.picture.seed);
  assert.deepEqual(Object.keys(T.home.ask), LADDER.filter((rung) => rung.mode !== 'make').map((rung) => rung.mode));
  assert.deepEqual(Object.keys(T.rules.move), MOVES);
  assert.deepEqual(Object.keys(T.rules.blocked), MOVES);
  assert.deepEqual(Object.keys(T.hints), ['play-step', 'play-rook', 'play-queen', 'paint-step', 'paint-rook', 'paint-queen']);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 끝나면 누가 구석에 놓았는지와 옮긴 횟수만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔|잘못/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋|잘못/);
  assert.equal(`${T.right.kid} ${fill(T.right.moves, { n: 4 })}`, '내가 말을 구석에 놓았어요. 내가 이겼어요. 말을 모두 4번 옮겼어요.');
  assert.equal(fill(T.right.painted, { n: 5 }), '칸을 모두 칠했어요. 이기는 칸은 구석까지 5개예요.');
  // 다르게 칠한 칸이 있으면 그 칸에서 한 번에 가는 칸의 사실과 할 수 있는 일 하나만 말한다
  assert.equal(T.paint['has-win'], '테두리 친 칸에서 한 번에 가는 칸 가운데 이기는 칸이 있어요.');
  assert.equal(T.paint['all-lose'], '테두리 친 칸에서 한 번에 가는 칸은 모두 지는 칸이에요.');
  assert.match(code, /frame\.say\(`\$\{T\.paint\[result\.fact\]\} \$\{T\.paint\.again\}`\);/);
  // 판 아래에는 할 일 한 줄과 옮긴 횟수(또는 칠할 칸의 수)만 적는다. 몇 번 이겼는지, 몇 번 눌렀는지는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /refuseCount|toolCount|replayCount|lostStreak|paintedCount|wrongCount|lookCount/, line.trim());
  assert.doesNotMatch(code + board, /Math\.random/);
  // 끝나는 곳은 말이 구석에 닿았을 때와 다 맞게 칠했을 때 둘뿐이다
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 2);
});

test('무르기와 처음으로는 칠하는 판에만 있고, 누르면 사실 한 줄을 말해 앞의 말을 덮는다. 두는 판의 선생님은 뜸을 들이고 옮긴다', () => {
  assert.match(code, /\$\('undo'\)\.hidden = !paint;\s*\$\('reset'\)\.hidden = !paint;/);
  assert.match(code, /frame\.say\(T\.paint\.undo\);/);
  assert.match(code, /frame\.say\(T\.paint\.reset\);/);
  assert.equal(T.paint.undo, '한 번 물렀어요.');
  // 칠한 것이 바뀌면 테두리 친 칸과 그 말을 지운다
  assert.equal([...code.matchAll(/round\.pointed = null;/g)].length, 3);
  assert.match(code, /const THINK_MS = 900;/);
  assert.match(code, /if \(frame\.round !== round \|\| round\.trail\.length !== turns \|\| round\.done\) return;/);
});

test('규칙 설명은 어떤 판에서도 세 문장 안이고, 가는 법과 구석에 놓으면 이긴다는 것을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const kind of ['move', 'blocked']) {
    for (const move of MOVES) {
      for (const tail of [T.rules.play, `${T.rules.play} ${T.rules.choose}`, T.rules.paint]) {
        const rule = `${T.rules[kind][move]} ${tail}`;
        assert.ok(sentenceCount(rule) <= 3, rule);
        assert.match(rule, /구석에 놓는 사람이 이(겨|기)/);
      }
      assert.match(T.rules[kind][move], /^말은 오른쪽/);
    }
    assert.match(T.rules[kind].queen, /오른쪽 위/);
  }
  for (const move of MOVES) assert.match(T.rules.blocked[move], /빗금 칸/);
  assert.match(T.rules.paint, /여기에 말을 놓은 사람이 이기는지 지는지 칠해요\.$/);
  assert.match(code, /const move = T\.rules\[board\.blocked\.length > 0 \? 'blocked' : 'move'\]\[board\.move\];/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 103);
  const mine = guides[99];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^판의 크기와 말이 가는 법을 고르고, 칸을 눌러 막거나 말을 놓아요\./);
  assert.match(mine, /나중에 옮기는 쪽이 이기는 판을 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|비스듬한 줄|짝수|홀수|같은 수|따라|위토프|뒤에서부터/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[hintKey\(round\)\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.labels.cell, { no: '첫 ', k: 2, face: T.labels.faces.corner }), '위에서 첫 번째 줄, 왼쪽에서 2번째 칸, 구석');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(said + own, /점수|순위|레벨|연속|초 남|남은 시간|별|몇 판/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules.move), ...Object.values(T.rules.blocked), T.rules.play, T.rules.choose, T.rules.paint, ...Object.values(T.play), ...Object.values(T.paint), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.colors, ...Object.values(T.make).filter((text) => text !== T.make.picture), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of [...Object.values(T.status), ...Object.values(T.firsts), ...Object.values(T.turn), T.solution.note, T.make.picture, ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) assert.match(fill(text, VALUES), /요$/, text);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(뒤에서부터 풀기, 위토프)은 "왜 그럴까?"의 끝 장에서만 말한다. 규칙 글, 힌트, 판, 첫 화면에는 없다. 누가 이길까의 같은 놀이는 숨기지 않는다', () => {
  for (const [path, text] of strings) {
    if (naming(path)) continue;
    assert.doesNotMatch(text, /뒤에서부터 풀기|위토프|게임/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /뒤에서부터|위토프|두 더미/);
  assert.match(T.why.at(-1).say, /^끝에서부터 거꾸로 따지는 것을 뒤에서부터 풀기라고 불러요\. 비스듬히도 가는 말의 놀이는 수학자의 이름을 따서 위토프 게임이라고 해요\./);
  // 곧게 가는 말은 누가 이길까의 두 더미에서 돌 가져가기, 비스듬히도 가는 말은 두 더미에서 같은 수도 가져가기와 같은 놀이다(그 형식의 단계 이름 그대로)
  const duel = JSON.parse(read('src/content/duel.json'));
  const names = duel.levels.map((item) => item.name);
  assert.ok(names.includes('두 더미에서 돌 가져가기') && names.includes('두 더미에서 같은 수도 가져가기'));
  assert.match(T.why[2].say, /누가 이길까의 두 더미에서 돌 가져가기/);
  assert.match(T.why.at(-1).say, /누가 이길까의 두 더미에서 같은 수도 가져가기와 같은 놀이예요\.$/);
  // 이진법은 이 형식에 없다
  assert.doesNotMatch(said + code, /이진법|toString\(2\)/);
});

/** 대본의 그림 하나를 판으로 */
function figureBoard(item) {
  const cellOf = (text) => {
    const [r, c] = text.split(',').map(Number);
    return r * item.cols + c;
  };
  const list = (text) => (text ? text.split(' ').map(cellOf) : []);
  return {
    board: { rows: item.rows, cols: item.cols, move: item.move, blocked: list(item.blocked).sort((a, b) => a - b), start: cellOf(item.start), first: item.first },
    shown: item.shown === 'all' ? null : list(item.shown),
    trail: list(item.trail),
    rings: list(item.rings),
  };
}

test('"왜 그럴까?": 다섯 장이고 장마다 세 문장 안이다. 그림의 색과 말한 사실은 다른 방법으로 따진 것과 같다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const [first, second, third, fourth, fifth] = T.why.map((slide) => slide.figures.map(figureBoard));
  // 1장: 구석과 구석으로 한 번에 가는 칸(모두 지는 칸), 그다음 한 번에 가는 칸이 모두 지는 칸인 칸 하나(이기는 칸)
  {
    const [near, more] = first;
    const colors = bruteColors(near.board);
    const corner = near.board.cols - 1;
    const intoCorner = (cell) => stepsOf(near.board, spotOf(near.board, cell)).some((spot) => cellAt(near.board, spot) === corner);
    assert.ok(near.shown.includes(corner));
    for (const cell of near.shown.filter((item) => item !== corner)) {
      assert.ok(intoCorner(cell));
      assert.equal(colors[cell], 'lose');
    }
    // 구석으로 한 번에 가는 칸을 빠짐없이 보였다
    for (let cell = 0; cell < 16; cell++) if (intoCorner(cell)) assert.ok(near.shown.includes(cell));
    const added = more.shown.filter((cell) => !near.shown.includes(cell));
    assert.deepEqual(added, more.rings);
    assert.equal(colors[added[0]], 'win');
    for (const spot of stepsOf(more.board, spotOf(more.board, added[0]))) assert.ok(near.shown.includes(cellAt(more.board, spot)));
  }
  // 2장: 한 칸씩은 바둑판, 곧게는 비스듬한 한 줄
  {
    const [step, rook] = second;
    assert.deepEqual(bruteColors(step.board), patternColors(step.board));
    const wins = bruteColors(rook.board).flatMap((color, cell) => (color === 'win' ? [cell] : []));
    assert.deepEqual(wins, [3, 6, 9, 12]);
    assert.match(T.why[1].say, /바둑판처럼 번갈아/);
  }
  // 3장: 선생님이 먼저 옮기고, 아이는 늘 비스듬한 줄(두 거리가 같은 칸)로 돌아와 구석에 놓는다
  {
    const [{ board: b, trail }] = third;
    const now = replay(b, trail, b.first);
    assert.ok(now.ok && now.over);
    assert.equal(now.winner, 'kid');
    const colors = bruteColors(b);
    assert.equal(colors[b.start], 'win');
    for (const move of now.placed) {
      const [x, y] = spotOf(b, move.to);
      const onLine = b.cols - 1 - x === b.rows - 1 - y;
      assert.equal(onLine, move.by === 'kid');
    }
  }
  // 4장: 빗금 칸 하나로 비스듬한 줄이 깨진 판, 비스듬히도 가는 말의 이기는 칸은 한 줄로 서지 않는다
  {
    const [blocked, queen] = fourth;
    const colors = bruteColors(blocked.board);
    assert.ok(colors.some((color, cell) => color !== null && color !== patternColors({ ...blocked.board, blocked: [] })[cell]));
    const wins = bruteColors(queen.board).flatMap((color, cell) => (color === 'win' ? [cell] : []));
    const rows = new Set(wins.map((cell) => Math.floor(cell / 6)));
    const cols = new Set(wins.map((cell) => cell % 6));
    const diag = new Set(wins.map((cell) => Math.floor(cell / 6) + (cell % 6)));
    assert.ok(rows.size === wins.length && cols.size === wins.length && diag.size > 1);
  }
  // 5장: 테두리 친 칸이 6×6 판의 이기는 칸 다섯 개 모두이고, 그 자리는 0과 0, 1과 2, 3과 5의 짝이다
  {
    const [{ board: b, rings }] = fifth;
    const wins = bruteColors(b).flatMap((color, cell) => (color === 'win' ? [cell] : []));
    assert.deepEqual(rings.slice().sort((a, c) => a - c), wins);
    const pairs = queenPairs(5).filter(([a, c]) => c <= 5);
    const gaps = wins.map((cell) => {
      const [x, y] = spotOf(b, cell);
      return [b.cols - 1 - x, b.rows - 1 - y].sort((a, c) => a - c).join('/');
    });
    assert.deepEqual([...new Set(gaps)].sort(), pairs.map((pair) => pair.join('/')).sort());
    assert.match(T.why[4].figures[0].note, /이기는 칸 다섯 개/);
  }
  // 그림은 종이를 펼칠 때 그린다. 판 하나를 끝까지 칠한 뒤에 열린다
  assert.match(code, /get nodes\(\) \{/);
  assert.match(code, /if \(!whyOpen\(frame\.records\(\)\)\) return null;/);
  // 그림의 색은 풀이 프로그램이 칠한 것이다
  assert.match(code, /const colors = colorsOf\(board\);/);
  assert.deepEqual(colorsOf(fifth[0].board), bruteColors(fifth[0].board));
});

test('한 번에 가는 칸 보기: 점만 찍고 어느 칸이 이기는 칸인지 말하지 않는다. 처음 켜면 힌트 하나로 센다. 다른 형식의 도구 이름과 겹치지 않는다', () => {
  assert.deepEqual([T.tool.off, T.tool.on], ['한 번에 가는 칸 보기', '한 번에 가는 칸 감추기']);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /if \(round\.toolOn\) \{\s*round\.toolShown = true;/);
  assert.match(code, /\$\('corner-tool'\)\.disabled = !playing \|\| \(!paint && !ready\(round\)\);/);
  assert.match(part('id="corner-tool"', 'id="lastdigit-tool"'), /id="corner-tool" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  assert.match(count, /작은 점은 그 칸에서 한 번에 갈 수 있는 칸이에요/);
  assert.doesNotMatch(count, /이기는|지는/);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'corner.json')) {
    assert.ok(!read(`src/content/${name}`).includes('한 번에 가는 칸'), name);
  }
});

test('직접 만들기: 선생님의 말은 src/core/corner-ladder.js의 madeAnswer가 정하고, 화면은 그 말을 대본에서 채운다. 단추가 모두 이어져 있다', () => {
  assert.match(code, /const answer = madeAnswer\(board\);\s*const line = answer\.parts\.map\(\(\[key, values\]\) => fill\(T\.make\[key\], values\)\)\.join\(' '\);/);
  for (const id of ['corner-make-cols-fewer', 'corner-make-cols-more', 'corner-make-rows-fewer', 'corner-make-rows-more', 'corner-make-move-step', 'corner-make-move-rook', 'corner-make-move-queen', 'corner-make-tap-block', 'corner-make-tap-piece', 'corner-make-clear', 'corner-make-solve', 'corner-make-play', 'corner-make-paint']) {
    assert.ok(make.includes(`id="${id}"`), id);
    assert.ok(code.includes(`'${id}'`) || /corner-make-move-\$\{move\}/.test(code), id);
  }
  assert.match(make, /id="corner-make-solve"[^>]*>선생님, 누가 이겨요\?</);
  // 판을 고치면 앞의 판에 한 말을 덮는다
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  assert.equal(fill(T.make.cut, { n: 3 }), '구석까지 갈 수 없는 칸이 3개 있어요. 점선 테두리 칸이에요.');
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 끝난 뒤의 단추, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['corner-title', 'home-corner-sample', 'home-corner-ask', 'home-corner-play', 'home-corner-pick', 'home-corner-make', 'home-corner-blank', 'corner-board', 'corner-count', 'corner-status', 'corner-moves-line', 'corner-moves', 'corner-left-line', 'corner-left', 'corner-tool-note', 'corner-pad', 'corner-play-box', 'corner-order', 'corner-first', 'corner-second', 'corner-first-line', 'corner-turn-box', 'corner-turn', 'corner-paint-box', 'corner-brush-win', 'corner-brush-lose', 'corner-check', 'corner-tool', 'corner-swap', 'corner-to-paint', 'corner-to-play', 'corner-replay', 'make-corner', 'corner-make-board', 'corner-make-result', 'corner-make-picture', 'corner-make-cols', 'corner-make-rows']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  const card = visibleText(part('id="corner-title"', '</section>'));
  assert.ok(card.includes(T.home.ask.walk));
  assert.ok(card.includes(T.title));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-corner-make" class="menu-item"/);
  // 먼저 둘지 고르는 단추와 칠하는 붓
  assert.match(pad, /id="corner-first"[^>]*>먼저 둘래요</);
  assert.match(pad, /id="corner-second"[^>]*>나중에 둘래요</);
  assert.match(pad, /id="corner-brush-win"[^>]*>이기는 칸</);
  assert.match(pad, /id="corner-brush-lose"[^>]*>지는 칸</);
  assert.match(pad, /여기에 말을 놓은 사람이 둘 다 잘 두면 이기는 칸이에요/);
  // 카드는 수수께끼 묶음 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="riddles-title"') < html.indexOf('id="corner-title"'));
  assert.ok(html.indexOf('id="corner-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(수수께끼 묶음 다음)
  assert.match(read('src/main.js'), /riddles: createRiddles\(frame\), corner: createCorner\(frame\), /);
  assert.match(read('src/check-main.js'), /\['corner', '구석으로 가는 말'\]/);
  assert.match(read('src/core/smaller.js'), /riddles: smallerRiddles, corner: smallerCorner, /);
  assert.match(code, /smaller: \(round, turn\) => smallerCorner\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  // 사다리에 답이 없는 판이 없어서 "불가능해요" 단추가 없다
  assert.doesNotMatch(pad, /불가능해요/);
});

test('화면: 1180×820에서 가장 큰 판(7×7)도 칸마다 누르는 자리가 44픽셀을 넘는다. 색만으로 알리지 않는다', () => {
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 12 - 2 * 2;
  // 판 칸의 높이는 1180×820에서 380픽셀로 잡는다(규칙 글이 왼쪽 칸에 있다. 브라우저에서 잰 값은 판 490픽셀, 직접 만들기 427픽셀)
  const height = 380;
  for (let rows = LIMITS.rows.min; rows <= LIMITS.rows.max; rows++) {
    for (let cols = LIMITS.cols.min; cols <= LIMITS.cols.max; cols++) {
      const cell = Math.min(middle / (cols + 2 * SHAPE.PAD), height / (rows + 2 * SHAPE.PAD), SHAPE.MAX_CELL);
      assert.ok(cell >= 44, `${rows}x${cols}: ${cell}`);
    }
  }
  // 칸마다 칸 전체가 누르는 자리다
  assert.match(board, /make\('rect', \{ x: c \* UNIT, y: r \* UNIT, width: UNIT, height: UNIT, tabindex: 0, role: 'button' \}, 'cn-hit'\)/);
  // 이기는 칸은 동그라미, 지는 칸은 네모. 내가 옮긴 길은 실선, 선생님이 옮긴 길은 점선. 빗금 칸은 빗금
  assert.match(board, /if \(mark === 'win'\) group\.append\(make\('circle'/);
  assert.match(board, /else if \(mark === 'lose'\) group\.append\(make\('rect'/);
  assert.match(css, /\.cn-path\.teacher \{[^}]*stroke-dasharray/);
  assert.doesNotMatch(css.match(/\.cn-path\.kid \{[^}]*\}/)[0], /dasharray/);
  assert.match(board, /'cn-hatch'/);
  // 그림과 표시는 누르는 것을 가로막지 않는다
  assert.match(css, /\.cn-cell,\s*\.cn-flag,[^{]*\{\s*pointer-events: none;/);
  // 그림 이름은 cn-로 시작하고, 다른 형식의 이름과 겹치지 않는다
  for (const name of new Set([...board.matchAll(/'(cn-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('cn-'));
  const before = read('src/app.css').replace(/\/\* ---- 구석으로 가는 말[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.cn-|#corner-|#make-corner/);
  assert.doesNotMatch(read('src/app.css').match(/\/\* ---- 구석으로 가는 말[\s\S]*$/)[0], /star|streak|badge|score|rank/i);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'corner', level: 1, seed: 1, custom: false, mode: 'walk', task: 'play', outcome: 'solved', hintsOpened: 0, answers: [], moveCount: 2, seconds: 60, chose: false, assigned: true, choseWinner: true, winner: 'kid', rematch: false, solution: { possible: true }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. 이기는 자리에서 이긴 판과 다르게 칠한 칸 없이 빨리 칠한 판이 "한 번에 빠르게"다. "왜 그럴까?"는 판 하나를 칠한 뒤에 열린다', () => {
  const tuning = tuningFor('corner');
  assert.deepEqual([tuning.startLevel, tuning.bottomLevel, tuning.topLevel, tuning.hintCount, tuning.fastWin, tuning.fastSolo, tuning.whyAfter], [1, 1, 5, 2, true, true, 'finished']);
  assert.match(read('src/core/level.js'), /구석으로 가는 말\(모두 임시\)/);
  assert.deepEqual(recommend([], 'corner'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'corner'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  for (const more of [{ choseWinner: false }, { rematch: true }, { hintsOpened: 1 }, { winner: 'teacher' }]) assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, ...more })], 'corner').offerHarder, false, JSON.stringify(more));
  // 칠하는 판(winner가 없다): 다르게 칠한 칸 없이 예상 시간 안에 끝냈는가
  const paint = (more) => {
    const record = finished({ level: 2, mode: 'paint', task: 'paint', wrongCount: 0, seconds: 60, ...more });
    delete record.winner;
    return record;
  };
  assert.equal(recommend([paint({ id: 1 }), paint({ id: 2 })], 'corner').offerHarder, true);
  assert.equal(recommend([paint({ id: 1 }), paint({ id: 2, wrongCount: 1 })], 'corner').offerHarder, false);
  assert.equal(recommend([paint({ id: 1 }), paint({ id: 2, seconds: 999 })], 'corner').offerHarder, false);
  assert.match(code, /choseWinner: seat === null \? null : seat === 'win',/);
  assert.equal(whyUnlocked([finished()], 'corner'), true);
  // 칠하는 판의 기록에는 winner가 없다
  assert.doesNotMatch(code.slice(code.indexOf('if (isPaint(round)) {\n        // 혼자 칠하는 판이라'), code.indexOf('const chosen = ready(round);')).replace(/\/\/.*$/gm, ''), /winner/);
});
