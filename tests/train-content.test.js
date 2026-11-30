// 기차 비켜 가기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 수가 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다.
// 화면 코드와 틀에 이 형식이 이어져 있는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/train-ladder.js';
import { checkBoard, isDone, passBoard, replayRuns, solve, textOf } from '../src/core/train.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteFewest } from './helpers/brute-train.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/train.json'));
const html = read('index.html');
const code = read('src/formats/train.js');
const board = read('src/ui/train-board.js');
const css = read('src/app.css');

const VALUES = { k: 7, f: '네모 기관차', n: 2, no: 3, face: '동그라미 기관차', total: 10 };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'pass', 'table', 'from', 'to', 'marks'];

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
const own = [part('id="train-title"', 'id="make-title"'), part('id="train-board"', 'board-foot'), part('id="train-count"', '접히는 모양 가리기: 할 일 한 줄'), part('id="train-pad"', '접히는 모양 가리기: 판의 종류마다'), part('id="make-train"', '<script')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '기차 비켜 가기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['곁길 써 보기', '곁길로 비켜 주기', '긴 기차 나눠 보내기', '칸이 달린 두 기차', '가장 적게 움직이기', '직접 만들기']);
  for (const entry of T.levels) assert.ok(entry.picture.blank === true || Number.isInteger(entry.picture.seed), entry.name);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['both', 'fewest', 'give', 'parts', 'shunt']);
  // 두 기차는 이름과 표의 모양으로 가른다(색만으로 가르지 않는다). 칸의 표시는 동그라미 기차는 수, 네모 기차는 글자다
  assert.deepEqual(T.names.engines, ['동그라미 기관차', '네모 기관차']);
  assert.deepEqual(T.names.marks, [['1', '2', '3'], ['가', '나', '다']]);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 가장 적은 횟수는 끝나기 전에 말하지 않는다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  // 더 많이 움직여 끝 자리에 닿으면 횟수를 말하고 더 적게 움직일 수 있을지 묻는다(가장 적은 횟수는 말하지 않는다)
  assert.equal(fill(T.play.fewer, { k: 14 }), '14번 움직여서 모두 옮겼어요. 더 적게 움직일 수 있을까요?');
  assert.match(T.play['fewer-up'], /더 적게 움직일 수 있을까요\?$/);
  for (const key of ['fewer', 'fewer-up', 'same']) assert.doesNotMatch(T.play[key], /가장 적/);
  assert.match(code, /if \(before !== null && k === before\) frame\.say\(fill\(T\.play\.same, \{ k \}\)\);/);
  assert.match(code, /const fewest = !isRecord\(round\) \|\| k === solution\.fewest;/);
  // 가장 적은 횟수에 닿았을 때만 "이보다 적게는 안 돼요"를 덧붙인다
  assert.match(code, /if \(solution\.possible && k === solution\.fewest\) parts\.push\(T\.right\.least\);/);
  assert.equal(T.right.least, '이보다 적게 움직여서는 옮길 수 없어요.');
  // 길이 없을 때: 사실 하나와 할 수 있는 일 하나
  assert.match(T.play.end, /없어요\. 반대쪽으로 가 볼 수 있어요\.$/);
  assert.match(T.play.switch, /놓여 있어요\. 갈림목을 바꿔 볼 수 있어요\.$/);
  assert.match(T.play.locked, /바꿀 수 없어요\. 먼저 비켜 놓을 수 있어요\.$/);
  assert.doesNotMatch(code, /Math\.random/);
  assert.doesNotMatch(board, /Math\.random/);
  // 판 아래에는 움직인 횟수와(가장 적게 움직이는 판은) 이 판에서 가장 적게 움직인 횟수만 적는다. 무른 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|retryCount|wrongCount|stepCount|stopCount|linkCount|switchCount|lockedCount/, line.trim());
});

test('움직인 횟수: 같은 기관차가 같은 쪽으로 이어서 가면 한 번으로 센다. 고리나 갈림목을 바꾸면 이어 가기가 끊긴다', () => {
  assert.match(code, /const same = round\.run && round\.run\.engine === e && round\.run\.dir === d;\s*if \(!same\) round\.runs \+= 1;/);
  // 고리, 갈림목, 처음으로 되돌리기는 이어 가기를 끊는다
  assert.equal([...code.matchAll(/round\.run = null;/g)].length, 3);
  assert.match(code, /function toStart\(round\) \{[\s\S]*?round\.runs = 0;\s*round\.run = null;/);
  // 길이 없어 움직이지 못하면 횟수도 이어 가기도 그대로다
  assert.match(code, /if \(result\.problem\) \{\s*\/\/ 길이 없으면 움직이지 않고 사실만 말한다\(이어 가던 움직임은 끊지 않는다\)\s*round\.stopCount \+= 1;/);
  assert.match(T.rules.fewest, /같은 기관차가 같은 쪽으로 이어서 가면 한 번으로 세요\./);
  assert.match(part('id="train-pad"', '접히는 모양 가리기: 판의 종류마다'), /같은 기관차가 같은 쪽으로 이어서 가면 한 번으로 세요\./);
});

test('무르기, 처음으로, 다시 해 보기 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(T.play.again, /^처음 모습으로 돌아왔어요\./);
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /frame\.say\(T\.play\.again\);/);
  // 무르기는 횟수와 이어 가던 움직임까지 그 전으로 돌린다
  assert.match(code, /round\.runs = before\.runs;\s*round\.run = before\.run \? \{ \.\.\.before\.run \} : null;/);
});

test('규칙 설명은 세 문장 안이다. 판의 종류마다 있다. 앞의 단계는 "가장 적게"를 걸지 않는다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  assert.deepEqual(Object.keys(T.rules).sort(), ['fewest', 'pass', 'shunt']);
  for (const [key, rule] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(rule) <= 3, key);
    assert.match(rule, /^기관차를 누르고 화살표를 누르면 한 칸씩 가요\./, key);
  }
  assert.doesNotMatch(T.rules.shunt, /가장 적게/);
  assert.doesNotMatch(T.rules.pass, /가장 적게/);
  assert.match(T.rules.fewest, /가장 적게 움직여 흐린 그림 자리로 옮겨 보세요\.$/);
  assert.match(code, /const ruleKey = \(round\) => \(isRecord\(round\) \? 'fewest' : round\.mode === 'shunt' \? 'shunt' : 'pass'\);/);
  assert.match(code, /ruleLine: \(round\) => T\.rules\[ruleKey\(round\)\],/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 61);
  assert.ok(sentenceCount(guides[60]) <= 3, guides[60]);
  assert.match(guides[60], /^큰길 칸을 누르면 갈림목이 그 자리로 와요\./);
  assert.match(guides[60], /곁길을 한 칸 줄이면 횟수가 어떻게 될까요\?$/);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 방법을 말해 버리지 않는다', () => {
  assert.deepEqual(Object.keys(T.hints).sort(), ['both', 'fewest', 'give', 'parts', 'shunt']);
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|늘 |\d|나눠|떼어/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[hintKey\(round\)\],/);
  assert.match(code, /const hintKey = \(round\) => \(round\.mode === 'made' \? 'fewest' : round\.mode\);/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.names.cars[0], { face: '2' }), '동그라미 기차의 2번 칸');
  assert.equal(fill(T.names.cars[1], { face: '가' }), '네모 기차의 가 칸');
  assert.equal(fill(T.labels['link-on'], { face: '동그라미 기관차', f: '동그라미 기차의 1번 칸' }), '동그라미 기관차, 동그라미 기차의 1번 칸 사이의 고리. 이어져 있어요. 누르면 떼요');
  assert.equal(fill(T.solution.right, { no: 2, k: 3 }), '2. 오른쪽으로 3칸');
  assert.equal(fill(T.notebook.best, { k: 12 }), '12번 움직여 옮긴 판');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.path, T.solution.more, ...Object.entries(T.make).filter(([key]) => key !== 'count').map(([, text]) => text), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(text)) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const slide of T.why) for (const item of slide.figures) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('"왜 그럴까?"의 그림과 수를 다른 방법으로 다시 따진다', () => {
  assert.equal(T.why.length, 4);
  // 1장: 기관차 둘, 네 번. 네모 기관차가 곁길에서 기다린다
  const lone = T.why[0].figures[0];
  const loneBoard = passBoard(lone.pass);
  const loneWay = solve(loneBoard);
  assert.equal(bruteFewest(loneBoard).fewest, 4);
  assert.equal(loneWay.fewest, 4);
  assert.deepEqual([lone.from, lone.to], [0, 4]);
  assert.match(lone.note, /네모 기관차가 곁길에서 기다려요/);
  const loneFrames = replayRuns(loneBoard, loneWay.path);
  assert.ok(loneFrames.some((state) => state.pos[1] >= loneBoard.main), '네모 기관차가 곁길에 들어간다');
  assert.ok(loneFrames.every((state) => state.pos[0] < loneBoard.main), '동그라미 기관차는 곁길에 들어가지 않는다');
  assert.match(T.why[0].say, /곁길에 잠깐 넣어 두면/);
  // 2·3장: 칸이 하나씩 달린 두 기차, 곁길 한 칸. 열 번을 다섯 번씩 나눠 그린다
  const [second, third] = [T.why[1].figures[0], T.why[2].figures[0]];
  assert.deepEqual(second.pass, third.pass);
  const classic = passBoard(second.pass);
  assert.equal(classic.spur, 1);
  assert.equal(textOf(classic, classic.start), '1O....Xa|.');
  assert.equal(bruteFewest(classic).fewest, 10);
  const way = solve(classic);
  assert.equal(way.fewest, 10);
  assert.deepEqual([second.from, second.to, third.from, third.to], [0, 5, 5, 10]);
  assert.ok(isDone(classic, replayRuns(classic, way.path).at(-1)));
  assert.match(T.why[1].say, /곁길에 한 칸만 들어가요/);
  // 칸이 다른 기차의 기관차에게 끌려가는 움직임이 있다(기관차가 다른 기차의 칸을 끈다)
  let state = { pos: classic.start, sw: 0 };
  let foreign = false;
  for (const [index, run] of way.path.entries()) {
    const next = replayRuns(classic, way.path.slice(0, index + 1)).at(-1);
    const moved = classic.units.map((unit, unitIndex) => (next.pos[unitIndex] !== state.pos[unitIndex] ? unit : null)).filter(Boolean);
    if (moved.some((unit) => unit.train !== classic.units[run.engine].train)) foreign = true;
    state = next;
  }
  assert.ok(foreign);
  // 4장: 같은 두 기차로 곁길 1, 2, 3칸. 안 돼요, 10번, 4번
  const table = T.why[3].figures[0].table;
  assert.deepEqual(table.spurs, [1, 2, 3]);
  const values = table.spurs.map((spur) => bruteFewest(passBoard({ ...table, spurs: undefined, spur })).fewest);
  assert.deepEqual(values, [null, 10, 4]);
  assert.match(T.why[3].say, /네 번이면 돼요/);
  assert.match(T.why[3].say, /두 칸이 모자라면 비켜 갈 수 없어요/);
  assert.match(T.why[3].figures[0].note, /모두 세 칸이에요/);
  assert.equal(passBoard({ ...table, spurs: undefined, spur: 3 }).units.length, 4);
});

test('풀이와 직접 만들기: 한 가지 방법을 다섯 번씩 그린다. 직접 만든 판은 되는지, 가장 적게 몇 번인지 말하고 방법을 한 번씩 넘겨 본다', () => {
  assert.equal(fill(T.solution.path, { k: 10 }), '가장 적게 움직이면 10번이에요. 한 가지 방법을 보여 줄게요.');
  assert.match(code, /const PER_PAGE = 5;/);
  assert.equal(fill(T.make.never, { n: 1084 }), '모든 경우 1084가지를 다 해 봤는데 비켜 갈 수 없어요.');
  assert.match(code, /const line = result\.possible \? fill\(T\.make\.fewest, \{ k: result\.fewest \}\) : fill\(T\.make\.never, \{ n: result\.states \}\);/);
  const make = part('id="make-train"', '<script');
  for (const id of ['train-make-left-fewer', 'train-make-left', 'train-make-left-more', 'train-make-right-fewer', 'train-make-right', 'train-make-right-more', 'train-make-spur-fewer', 'train-make-spur', 'train-make-spur-more', 'train-make-gap-fewer', 'train-make-gap', 'train-make-gap-more', 'train-make-board', 'train-make-solve', 'train-make-result', 'train-make-replay', 'train-make-prev', 'train-make-step', 'train-make-next', 'train-make-play']) {
    assert.ok(make.includes(`id="${id}"`), id);
  }
  assert.match(make, /id="train-make-solve"[^>]*>선생님, 비켜 갈 수 있어요\?</);
  assert.match(make, /id="train-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  // 직접 만들기의 크기: 두 기차의 칸 2개까지, 큰길과 곁길을 합해 아홉 칸까지(테스트 train-ladder가 모두 따져 본다)
  assert.match(code, /const MAKE_CARS = 2;\s*const MAKE_CELLS = 9;/);
  assert.match(T.make.full, /아홉 칸까지/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['train-title', 'home-train-sample', 'home-train-ask', 'home-train-play', 'home-train-pick', 'home-train-make', 'home-train-blank', 'train-board', 'train-count', 'train-status', 'train-runs', 'train-best-line', 'train-best', 'train-pad', 'train-picked-line', 'train-picked', 'train-left', 'train-right', 'train-switch', 'train-again', 'train-stop', 'make-train']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="train-title"', '</section>')).includes(T.home.ask.shunt));
  assert.ok(visibleText(part('id="train-title"', '</section>')).includes(T.title));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-train-make" class="menu-item"/);
  const pad = part('id="train-pad"', '접히는 모양 가리기: 판의 종류마다');
  assert.match(pad, /id="train-left"[^>]*>◀ 왼쪽</);
  assert.match(pad, /id="train-right"[^>]*>오른쪽 ▶</);
  assert.match(pad, /id="train-switch"[^>]*>갈림목 바꾸기</);
  assert.match(pad, /id="train-again"[^>]*hidden>처음 모습으로 다시 해 볼래요</);
  assert.match(pad, /id="train-stop"[^>]*hidden>여기까지 할래요</);
  // 사다리에 안 되는 판이 없어서 "불가능해요" 단추가 없다
  assert.doesNotMatch(pad, /불가능/);
  // 카드는 대각선이 지나는 칸 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="diagonal-title"') < html.indexOf('id="train-title"'));
  assert.ok(html.indexOf('id="train-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(형식 목록의 맨 뒤, 대각선이 지나는 칸 다음)
  assert.match(read('src/main.js'), /diagonal: createDiagonal\(frame\), train: createTrain\(frame\) \};/);
  assert.match(read('src/check-main.js'), /\['train', '기차 비켜 가기'\]/);
  assert.match(read('src/core/smaller.js'), /diagonal: smallerDiagonal, train: smallerTrain \};/);
  assert.match(code, /smaller: \(round, turn\) => smallerTrain\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.match(code, /ruleAside: true,/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 글자판의 화살표로도 움직인다
  assert.match(code, /if \(event\.key === 'ArrowLeft'\) move\(-1\);\s*else if \(event\.key === 'ArrowRight'\) move\(1\);/);
});

test('화면: 두 기차, 고리, 고른 기관차, 갈림목, 끝 자리는 색만이 아니라 모양으로도 보인다. 누르는 자리는 크다', () => {
  // 동그라미 기차는 동그라미 표, 네모 기차는 네모 표
  assert.match(board, /if \(train === 0\) return make\('circle'/);
  assert.match(board, /return make\('rect', \{ x: cx - r, y: cy - r, width: 2 \* r, height: 2 \* r/);
  // 고리: 이어지면 막대, 떨어지면 두 반원
  assert.match(board, /'tn-link-shut'/);
  assert.match(board, /'tn-link-open'/);
  assert.match(css, /\.tn-rail\.off \{[^}]*stroke-dasharray/);
  assert.match(css, /\.tn-ghost-frame \{[^}]*stroke-dasharray/);
  assert.match(board, /'tn-pick-mark'/);
  // 칸 하나는 100, 고리 단추는 반지름 42(지름 84)다. 가장 큰 판(큰길 8칸)도 1180×820 화면에서 칸 하나가 58픽셀쯤이라 고리 단추가 44픽셀을 넘는다(브라우저에서 확인했다)
  assert.match(board, /const UNIT = 100;/);
  assert.match(board, /make\('circle', \{ cx, cy, r: 42 \}, 'tn-link-hit'\)/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'train', level: 1, seed: 1, custom: false, mode: 'shunt', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'done:2', correct: true, guess: null }], wrongCount: 0, moveCount: 4, seconds: 30, solution: { possible: true, fewest: 2, path: [] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('train');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /기차 비켜 가기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'train'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'train'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([], 'train'), false);
  assert.equal(whyUnlocked([finished()], 'train'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'train'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
});

test('직접 만들기의 처음 판은 비켜 갈 수 있는 판이고, 곁길을 한 칸 줄이면 안 되는 판이 된다', () => {
  assert.match(code, /const firstDraft = \(\) => \(\{ left: 1, right: 1, spur: 2, gap: 2, at: 3 \}\);/);
  const first = passBoard({ left: 1, right: 1, main: 6, at: 3, spur: 2 });
  assert.equal(bruteFewest(first).fewest, 14);
  assert.equal(bruteFewest(passBoard({ left: 1, right: 1, main: 6, at: 3, spur: 1 })).fewest, null);
});
