// 번갈아 놓기 게임 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법(모두 따지는 탐색)으로 구한 것과 맞는지 본다.
// 사실만 말한다(놓을 곳이 없는 사람, 이긴 사람, 아직 놓을 곳이 있는 조각), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 이름(펜토미노, 홀수, 짝수)은 "왜 그럴까?"의 끝 장에만. 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, boardOf, fixedOf, generateBoard } from '../src/core/pentogame-ladder.js';
import { FULL_TABLE, LIMITS, rectBoard, replay, roomsOf } from '../src/core/pentogame.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteFinishing, bruteLongest, bruteMovesAt, brutePosition, bruteShapes, bruteWinning } from './helpers/brute-pentogame.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/pentogame.json'));
const P = JSON.parse(read('src/content/pento.json'));
const html = read('index.html');
const code = read('src/formats/pentogame.js');
const board = read('src/ui/pentogame-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 3, n: 12, no: '첫', face: '막대' };
/** 그림과 판의 값은 문장이 아니다 */
const DATA_KEYS = ['picture', 'w', 'h', 'tray', 'fixed', 'moves', 'rings', 'by', 'piece', 'level', 'seed', 'blank'];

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
const pad = part('id="pentogame-pad"', 'id="chair-pad"');
const count = part('id="pentogame-count"', 'id="chair-count"');
const own = [part('id="pentogame-title"', 'id="chair-title"'), part('id="pentogame-room"', 'id="chair-tool"'), part('id="pentogame-board"', 'id="chair-board"'), count, pad, part('id="pentogame-swap"', '</div>'), part('id="make-pentogame"', 'id="make-chair"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 수학의 이름은 끝 장에만 */
const NAMES = /펜토미노|홀수|짝수/;
const lastPath = `why[${T.why.length - 1}]`;
const key = (move) => `${move.kind}${move.cells.join('.')}`;

/** 대본의 그림 하나 → 판과 둔 수들 */
function figure(item) {
  return { board: boardOf([item.w, item.h, item.tray, item.fixed]), trail: item.moves.map((move) => fixedOf(move.piece)[0]) };
}

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다. 조각의 이름은 다섯 칸 조각으로 직사각형과 같다', () => {
  assert.equal(T.title, '번갈아 놓기 게임');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['번갈아 놓기', '한 수로 끝내기', '먼저 할까 나중에 할까', '가운데 먼저 놓기', '큰 판', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.ok(generateBoard(entry.level, entry.picture.seed).board);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'center', 'last', 'play', 'side']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'center', 'last', 'made', 'play', 'side']);
  assert.deepEqual(Object.keys(T.rules).sort(), ['big', 'center', 'last', 'made', 'play', 'side']);
  assert.deepEqual(T.pieces, P.pieces);
  // 판의 그림은 다섯 칸 조각으로 직사각형의 것을 쓴다(그 형식의 코드를 고치지 않는다)
  assert.match(board, /import \{ drawBoard, drawTray, pieceCard \} from '\.\/pento-board\.js';/);
  assert.match(code, /import \{ cellsAt, fits, isShape, normalize, shapeOf \} from '\.\.\/core\/pento\.js';/);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 끝나지 않은 한 수는 아직 놓을 곳이 있는 조각을 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|오답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞혔|맞았|1등|일등/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋|1등/);
  assert.equal(fill(T.play['last-open'], { face: '깃발' }), '깃발 조각은 아직 놓을 곳이 있어요. 놓은 조각을 누르면 쟁반으로 돌아와요.');
  assert.equal(T.right['kid-won'], '선생님은 놓을 곳이 없어요. 내가 이겼어요.');
  assert.equal(T.right['teacher-won'], '나는 놓을 곳이 없어요. 이번 판은 선생님이 이겼어요.');
  // 한 수로 끝내기는 틀린 답으로 세지만(수준 맞추기) 말은 사실만 한다
  assert.match(code, /round\.wrongCount \+= 1;\s*round\.tried = /);
  assert.match(code, /frame\.say\(fill\(T\.play\['last-open'\], \{ face: pieceName\(openKind\(round\.board, round\.trail\)\) \}\)\);/);
  // 판 아래에는 누른 수, 이기고 진 수를 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|moveCount|lostStreak|finishedCount/, line.trim());
  assert.doesNotMatch(pad + count, /불가능해요/);
});

test('무르기와 처음으로(한 수로 끝내기에만) 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /const solo = frame\.round\?\.mode === 'last';\s*\$\('undo'\)\.hidden = !solo;\s*\$\('reset'\)\.hidden = !solo;/);
});

test('규칙 설명은 세 문장 안이고, 번갈아 놓는 것, 놓을 곳이 없는 사람이 지는 것을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [name, rule] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(rule) <= 3, `${name}: ${rule}`);
    if (name !== 'last') {
      assert.match(rule, /번갈아/, name);
      assert.match(rule, /놓을 곳이 없는 사람이 져요/, name);
    }
  }
  assert.match(T.rules.play, /조각은 한 번씩만 쓰고/);
  assert.match(T.rules.last, /어느 조각도 들어갈 곳이 없게/);
  assert.match(T.rules.side, /먼저 둘지 나중에 둘지 골라요\./);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 103);
  const mine = guides[73];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^판의 크기와 쓸 조각을 골라요\./);
  assert.match(T.make.intro, /나중에 두는 사람이 이기는 판도 만들 수 있을까요\?$/);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 이름과 답은 힌트에 없다', () => {
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '더 작은 판이라면 누가 이길까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [name, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, name);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, NAMES, hint);
      assert.doesNotMatch(hint, /막대|가운데에|가운데 줄|해야 해요|하면 돼요|때문|늘 /, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[ruleKey\(round\)\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.labels.cell, { no: '첫', k: 2, face: T.labels.faces.teacher }), '위에서 첫번째 줄, 왼쪽에서 2번째 칸, 선생님이 놓은 조각');
  assert.equal(fill(T.solution.first, { n: '1,024', k: 8 }), '이 판은 둘 다 잘 두면 먼저 두는 사람이 이겨요. 첫 수 1,024가지 가운데 이기는 수는 8가지예요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/, own.match(/[^\s]*[A-Za-z][^\s]*/)?.[0]);
  assert.doesNotMatch(said + own, /점수|연속|별|★|배지|스티커|상장|순위|자리 세기/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.right), T.solution.first, T.solution.second, T.solution.last, T.solution.unknown, ...['intro', 'first', 'second', 'wins', 'loses', 'nomove', 'nopieces', 'too-big', 'keep-not-yet', 'changed'].map((name) => T.make[name]), ...Object.values(T.replay).filter((text) => /\.$/.test(text)), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  // 판 아래의 한 줄과 그림 아래의 글은 마침표 없이 끝난다
  for (const text of [...Object.values(T.status), T.solution['note-win'], T.solution['note-board'], T.solution['note-last'], T.make.picture, ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) {
    assert.doesNotMatch(fill(text, VALUES), /\.$/, text);
  }
  for (const text of Object.values(T.status)) assert.match(fill(text, VALUES), /요$/, text);
});

test('이름(펜토미노, 홀수, 짝수)은 "왜 그럴까?"의 끝 장에만 있다. 그 밖의 화면 글에도 없다', () => {
  const last = T.why.at(-1).say;
  assert.match(last, /다섯 칸 조각을 펜토미노라고 불러요\./);
  assert.match(last, /남은 수가 홀수면 지금 두는 사람이, 짝수면 상대가 마지막 조각을 놓아요\./);
  const others = strings.filter(([path]) => !path.startsWith(lastPath)).map(([, text]) => text).join(' ');
  assert.doesNotMatch(others, NAMES);
  assert.doesNotMatch(own, NAMES);
});

test('"왜 그럴까?" 1·2장: 한 줄짜리 빈칸에는 막대만, 다섯 칸 빈칸은 쓴 조각의 모양이라 다음 사람이 놓을 곳이 없다(모두 따지는 방법)', () => {
  assert.equal(T.why.length, 7);
  // 1장: 5×3 판의 가운데 줄 막대 뒤에는 둘 수 있는 수가 없다. 짚은 칸은 위아래 한 줄짜리 빈칸이다
  const one = T.why[0].figures[0];
  const first = figure(one);
  assert.deepEqual(bruteFinishing(first.board, []).map(key), [key(first.trail[0])]);
  const after = brutePosition(first.board, first.trail);
  assert.equal(bruteMovesAt(first.board, after.text, after.kinds).length, 0);
  assert.deepEqual(one.rings, [...after.text].map((mark, cell) => (mark === '.' ? cell : null)).filter((cell) => cell !== null));
  // 한 줄(1×5)에 들어가는 조각은 막대뿐이다
  assert.deepEqual(Object.keys(P.pieces).filter((kind) => bruteShapes(kind).some((shape) => shape.every(([, y]) => y === 0))), ['i']);
  // 2장: 한 수로 끝내기 첫 판. 맨 위 줄 막대 뒤의 빈칸은 다섯 칸, 세 칸, 두 칸이고, 다섯 칸은 ㄱ자 모양인데 ㄱ자는 판에 있다
  const two = T.why[1].figures[0];
  const second = figure(two);
  assert.deepEqual(second.board, boardOf(LADDER[1].first));
  assert.ok(bruteFinishing(second.board, []).map(key).includes(key(second.trail[0])));
  const rooms = roomsOf(second.board, second.trail);
  assert.deepEqual(rooms.map((room) => room.length).sort((a, b) => b - a), [5, 3, 2]);
  assert.deepEqual(rooms.find((room) => room.length === 5), two.rings);
  const holeShape = (cells) => JSON.stringify(cells.map((cell) => [cell % 5, Math.floor(cell / 5)]).map(([x, y], _, all) => [x - Math.min(...all.map((p) => p[0])), y - Math.min(...all.map((p) => p[1]))]).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
  assert.ok(bruteShapes('l').some((shape) => JSON.stringify(shape) === holeShape(two.rings)));
  assert.ok(second.board.fixed.some((item) => item.kind === 'l'));
});

test('"왜 그럴까?" 3장: 4×4 판은 조각이 셋까지 들어가고, 첫 수 244가지가 모두 지는 수다. 그림의 대답 뒤에는 놓을 곳이 없다', () => {
  const [mine, reply] = T.why[2].figures.map(figure);
  assert.equal(bruteLongest(mine.board), 3);
  assert.equal(bruteWinning(mine.board, []).length, 0);
  assert.equal(FULL_TABLE['4x4'].moves, 244);
  assert.match(T.why[2].say, /첫 수 244가지를 모두 해 보았는데 늘 그랬어요\./);
  assert.ok(bruteFinishing(reply.board, mine.trail).map(key).includes(key(reply.trail[1])));
  assert.deepEqual(reply.trail.map((move, index) => T.why[2].figures[1].moves[index].by), ['kid', 'teacher']);
});

test('"왜 그럴까?" 4~6장: 5×5 판의 이기는 첫 수는 571가지 가운데 가운데 막대 둘, 막대 뒤에는 방마다 조각 하나, 맞은편 자리는 쓴 ㄱ자 모양이다', () => {
  const five = rectBoard(5, 5);
  const winning = bruteWinning(five, []);
  assert.equal(FULL_TABLE['5x5'].moves, 571);
  assert.match(T.why[3].say, /571가지 가운데 둘뿐이었어요\./);
  assert.deepEqual(winning.map(key).sort(), T.why[3].figures.map((item) => item.moves[0].piece).sort());
  // 5장: 막대 뒤에 선생님이 위쪽 방에, 내가 아래쪽 방에 놓으면 끝난다
  const end = figure(T.why[4].figures[1]);
  assert.equal(replay(end.board, end.trail).ok, true);
  assert.equal(replay(end.board, end.trail).over, true);
  assert.deepEqual(roomsOf(end.board, end.trail.slice(0, 1)).map((room) => room.length), [10, 10]);
  // 6장: 짚은 칸은 선생님 조각의 맞은편(판의 가운데를 두고 돌린 자리)이고, 그 자리에 맞는 조각은 ㄱ자뿐인데 ㄱ자는 벌써 놓였다
  const six = T.why[5].figures[0];
  const theirs = fixedOf(six.moves[1].piece)[0];
  assert.deepEqual(theirs.cells.map((cell) => 24 - cell).sort((a, b) => a - b), six.rings);
  const ringShape = JSON.stringify(six.rings.map((cell) => [cell % 5, Math.floor(cell / 5)]).map(([x, y], _, all) => [x - Math.min(...all.map((p) => p[0])), y - Math.min(...all.map((p) => p[1]))]).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
  assert.deepEqual(Object.keys(P.pieces).filter((kind) => bruteShapes(kind).some((shape) => JSON.stringify(shape) === ringShape)), [theirs.kind]);
});

test('"왜 그럴까?" 끝 장: 6×6 판은 먼저 두는 사람이 이기고, 이기는 첫 수는 1,024가지 가운데 ㄱ자를 놓는 여덟 가지다(미리 따진 표)', () => {
  const last = T.why.at(-1);
  assert.match(last.say, /첫 수 1,024가지 가운데 이기는 수는 ㄱ자를 놓는 여덟 가지뿐이에요\./);
  assert.deepEqual([FULL_TABLE['6x6'].winner, FULL_TABLE['6x6'].moves, FULL_TABLE['6x6'].wins], ['first', 1024, 8]);
  assert.equal(`${last.figures[0].moves[0].piece}`, FULL_TABLE['6x6'].move.replace(':', ''));
});

test('남은 자리 수 보기: 쟁반의 조각마다 놓을 수 있는 자리의 수만 적고(어디에 놓으라고 하지 않는다), 처음 켜면 힌트 하나로 센다', () => {
  assert.deepEqual([T.room.off, T.room.on, fill(T.room.count, { n: 4 })], ['남은 자리 수 보기', '남은 자리 수 감추기', '4곳']);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.roomShown \? 1 : 0\),/);
  assert.match(code, /const rooms = round\.roomOn && playing \? roomCounts\(board, trail\) : null;/);
  assert.match(part('id="pentogame-room"', 'id="chair-tool"'), /id="pentogame-room" class="btn wide" type="button" aria-pressed="false" hidden>남은 자리 수 보기</);
  // 놓을 곳이 없는 조각의 수는 점선 테두리로도 다르다(색만으로 알리지 않는다)
  assert.match(css, /\.pgm-room\.none \{[^}]*border-style: dashed;/);
});

test('누가 놓은 조각인지: 내 조각은 네 귀퉁이 점, 선생님 조각은 흰 줄무늬, 처음부터 놓인 조각은 회색 줄무늬(색만으로 알리지 않는다)', () => {
  assert.match(board, /make\('circle', \{ cx: left \+ x, cy: top \+ y, r: 7 \}, 'pgm-dot'\)/);
  assert.match(board, /return \[make\('path', \{ d \}, 'pgm-stripe'\)\];/);
  assert.match(css, /\.pgm-stripe \{[^}]*stroke: rgb\(255 255 255/);
  assert.match(css, /\.pgm-key\.mine \{[^}]*radial-gradient/);
  assert.match(css, /\.pgm-key\.theirs \{[^}]*repeating-linear-gradient/);
  assert.ok(visibleText(count).includes('점무늬는 내 조각'));
  assert.ok(visibleText(count).includes('줄무늬는 선생님 조각'));
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 끝난 뒤의 단추, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['pentogame-title', 'home-pentogame-sample', 'home-pentogame-ask', 'home-pentogame-play', 'home-pentogame-pick', 'home-pentogame-make', 'home-pentogame-blank', 'pentogame-board', 'pentogame-grid', 'pentogame-tray', 'pentogame-count', 'pentogame-status', 'pentogame-keys', 'pentogame-room-note', 'pentogame-pad', 'pentogame-order', 'pentogame-first', 'pentogame-second', 'pentogame-order-line', 'pentogame-turn-box', 'pentogame-turn', 'pentogame-flip', 'pentogame-room', 'pentogame-swap', 'pentogame-replay', 'make-pentogame']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="pentogame-title"', '</section>')).includes(T.home.ask.play));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-pentogame-make" class="menu-item"/);
  const make = part('id="make-pentogame"', 'id="make-chair"');
  for (const id of ['pentogame-make-w', 'pentogame-make-h', 'pentogame-make-count', 'pentogame-make-kinds', 'pentogame-make-clear', 'pentogame-make-grid', 'pentogame-make-tray', 'pentogame-make-flip', 'pentogame-make-solve', 'pentogame-make-result', 'pentogame-make-play', 'pentogame-make-picture']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /id="pentogame-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="pentogame-make-play"[^>]*>내가 해 볼래요</);
  assert.match(pad, /id="pentogame-first"[^>]*>먼저 둘래요</);
  assert.match(pad, /id="pentogame-second"[^>]*>나중에 둘래요</);
  // 카드는 문지기와 문 다음이다
  assert.ok(html.indexOf('id="doors-title"') < html.indexOf('id="pentogame-title"'));
  // 틀이 형식을 안다(문지기와 문 다음)
  assert.match(read('src/main.js'), /doors: createDoors\(frame\), pentogame: createPentogame\(frame\), /);
  assert.match(read('src/check-main.js'), /\['pentogame', '번갈아 놓기 게임'\]/);
  assert.match(read('src/core/smaller.js'), /doors: smallerDoors, pentogame: smallerPentogame, /);
  assert.match(code, /smaller: \(round, turn\) => smallerPentogame\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /const mode = custom \? 'made' : rungOf\(level\)\.mode;/);
  assert.match(code, /\n {4}madeBoard,\n/);
  // 게임이 끝난 뒤에는 풀이 단추를 두지 않는다(자리를 바꿔 두어 보며 알아낸다)
  assert.match(code, /\$\('after-solution'\)\.hidden = true;/);
  // 그림 이름은 pgm-로 시작하고, 다른 형식의 이름과 겹치지 않는다(돼지 주사위는 pg-)
  for (const name of new Set([...board.matchAll(/'(pgm-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('pgm-'));
  const before = read('src/app.css').replace(/\/\* ---- 번갈아 놓기 게임[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.pgm-|#pentogame-/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 의자 돌리기/, ''), /\.pgm-|#pentogame-/);
});

test('화면: 판의 칸, 쟁반의 조각, 직접 만들기의 단추가 1180×820 화면에서 44픽셀을 넘는다(6×6 판까지)', () => {
  // 판은 6×6까지다. 브라우저에서 잰 값: 판 화면의 6×6 칸은 56px(남은 자리 수 줄이 열리면 52px쯤),
  // 직접 만들기의 6×6 칸은 55px, 공책에 남긴 뒤 이름 칸이 열려도 44.8px이었다(쟁반 52px, 규칙 글 두 줄).
  assert.equal(LIMITS.max, 6);
  const px = (selector, name) => Number(css.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))[1].match(new RegExp(`${name}:\\s*(\\d+)px`))[1]);
  assert.ok(px('.pt-tray.two-rows .pt-slot', 'width') >= 44);
  assert.ok(px('#pentogame-make-tray.two-rows .pt-slot', 'width') >= 44);
  assert.ok(px('#make-pentogame .stepper .btn', 'min-height') >= 48);
  assert.ok(px('.btn.pt-kind-item', 'min-height') >= 44);
  assert.equal(sentenceCount([...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1])[73]), 2);
  // 판과 쟁반은 끌어도 화면이 굴러가지 않는다(다섯 칸 조각으로 직사각형의 그림)
  assert.match(css, /\.pt-grid\.live \.pt-svg \{[^}]*touch-action: none;/);
  assert.match(css, /\.pt-slot \{[^}]*touch-action: none;/);
});

/** 끝까지 둔 게임의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'pentogame', level: 1, seed: 2, custom: false, mode: 'play', outcome: 'solved', hintsOpened: 0, answers: [], moveCount: 2, chose: false, assigned: true, choseWinner: true, winner: 'kid', rematch: false, seconds: 80, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. 게임은 이긴 것을, 한 수로 끝내기는 틀린 답과 시간을 본다. "왜 그럴까?"는 판을 두 판 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('pentogame');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, true);
  assert.equal(tuning.fastSolo, true);
  assert.match(read('src/core/level.js'), /번갈아 놓기 게임\(모두 임시\)/);
  assert.deepEqual(recommend([], 'pentogame'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'pentogame'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  // 진 판은 "빠르게"가 아니다
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, winner: 'teacher' })], 'pentogame').offerHarder, false);
  // 한 수로 끝내기: winner가 없고, 틀린 답 없이 예상 시간보다 빨리 끝냈는가
  const solo = (id, more) => finished({ id, level: 2, mode: 'last', winner: undefined, chose: undefined, assigned: undefined, choseWinner: undefined, wrongCount: 0, seconds: 60, ...more });
  assert.equal(recommend([solo(1), solo(2)], 'pentogame').offerHarder, true);
  assert.equal(recommend([solo(1), solo(2, { wrongCount: 1 })], 'pentogame').offerHarder, false);
  assert.equal(whyUnlocked([], 'pentogame'), false);
  assert.equal(whyUnlocked([finished()], 'pentogame'), true);
  // 이 형식은 따로 두 판을 끝까지 한 뒤에 연다
  assert.match(code, /if \(!whyOpen\(frame\.records\(\)\)\) return null;/);
});

test('빈칸 누르기는 두 번에 놓는다: 처음에는 흐린 그림(끌 때와 같은 테두리, 놓을 수 없으면 빨간 점선), 같은 칸을 한 번 더 누르거나 "여기에 놓기"로 놓는다', () => {
  assert.equal(T.status.preview, '한 번 더 누르면 여기에 놓여요');
  assert.match(pad, /id="pentogame-place" class="btn good huge" type="button" disabled>여기에 놓기</);
  assert.match(code, /if \(preview && preview\.ok && preview\.slot === slot && preview\.cell === cell\) \{\s*placePreview\(\);/);
  assert.match(code, /showPreview\(slot, cell\);\s*draw\(\);/);
  assert.ok(code.includes("setGhost($('pentogame-grid'), preview && preview.cells ? { cells: preview.cells, ok: preview.ok } : null)"));
  // 돌리거나 뒤집으면 그림도 바뀐다. 판에서는 끄는 손의 tapCell(한 번에 놓기)을 쓰지 않는다(직접 만들기만 쓴다)
  assert.equal(code.split('if (preview) showPreview(slot, preview.cell);').length - 1, 2);
  assert.equal(code.split(' hand.tapCell(').length - 1, 0);
  assert.equal(code.split('makeHand.tapCell(').length - 1, 1);
});

test('판을 두는 동안의 따지기에는 위 끝이 있고, 다 따지지 못한 판에서는 누가 이기는지에 기대는 말을 하지 않는다', () => {
  assert.ok(code.includes('const result = solve(board, { budget: PLAY_BUDGET, count: false });'));
  assert.ok(code.includes('slipsOf(round.board, round.trail, first, { budget: PLAY_BUDGET })'));
  assert.ok(code.includes('if (solution.winner === null) return [{ say: T.solution.unknown,'));
  assert.ok(code.includes('const correct = solution.winner === null ? null : seatWins(solution, order);'));
  assert.match(T.solution.unknown, /끝까지 따지지 못했어요\.$/);
  // 처음 자리가 이기는 자리였다는 말은 판정이 있을 때만(seatWins는 winner가 null이면 거짓)
  assert.ok(code.includes("else if (seat && round.winner !== 'kid') parts.push(T.right['could-win']);"));
});
