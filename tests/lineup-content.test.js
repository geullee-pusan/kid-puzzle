// 한 줄 세우기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 센 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다, 이름은 "왜 그럴까?"의 끝 장에만.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/lineup-ladder.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteLines, bruteMatrix, bruteOk, brutePerms } from './helpers/brute-lineup.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/lineup.json'));
const html = read('index.html');
const code = read('src/formats/lineup.js');
const board = read('src/ui/lineup-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 3, f: '호랑이', face: '토끼', n: 4, no: 2 };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'teams', 'edges', 'faces', 'line', 'fresh', 'versus', 'wins', 'lines', 'insert', 'level'];

function allStrings(value, path = '') {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, index) => allStrings(item, `${path}[${index}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .filter(([key]) => !key.startsWith('_') && !(DATA_KEYS.includes(key) && !(path === '' && key === 'teams')))
      .flatMap(([key, item]) => allStrings(item, path ? `${path}.${key}` : key));
  }
  return [];
}
const strings = allStrings(T).filter(([path]) => !/^teams\[\d+\]\.face$/.test(path));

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
const pad = part('id="lineup-pad"', 'id="doors-pad"');
const count = part('id="lineup-count"', 'id="doors-count"');
const own = [part('id="lineup-title"', 'id="doors-title"'), part('id="lineup-tool"', 'id="doors-tool"'), part('id="lineup-board"', 'id="doors-board"'), count, pad, part('id="make-lineup"', 'id="make-doors"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 이름(생각의 이름과 수학의 이름)은 끝 장에만 */
const NAMES = /하나씩 끼워 넣기|토너먼트|해밀턴|리그전/;

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다. 팀은 동물 여덟이다', () => {
  assert.equal(T.title, '한 줄 세우기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['세 팀, 네 팀', '모두 이긴 팀이 없을 때', '새 팀 끼워 넣기', '여섯 팀, 일곱 팀', '몇 가지로 세울까요?', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.ok(generateBoard(entry.level, entry.picture.seed).board);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'count', 'cycle', 'insert', 'small']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'count', 'cycle', 'insert', 'made', 'small']);
  assert.deepEqual(Object.keys(T.rules).sort(), ['build', 'count', 'insert']);
  assert.equal(T.teams.length, 8);
  assert.equal(new Set(T.teams.map((team) => team.face)).size, 8);
  assert.equal(new Set(T.teams.map((team) => team.name)).size, 8);
  for (const team of T.teams) {
    assert.match(team.name, /^[가-힣]+$/);
    assert.doesNotMatch(team.face, /[A-Za-z가-힣0-9]/);
  }
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 이웃은 체크 표시나 "거꾸로"로 적는다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞혔|1등|일등|꼴찌|우승|순위/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋|1등|우승/);
  assert.equal(T.back, '거꾸로');
  assert.equal(fill(T.play['full-back'], { n: 1 }), '모든 팀이 섰어요. 거꾸로인 곳이 1곳 있어요.');
  assert.equal(fill(T.play.more, { n: 2 }), '찾지 않은 줄이 2가지 더 있어요.');
  // 판이 끝나는 곳은 하나뿐이다: 모든 팀이 서고 거꾸로가 없을 때(모두 찾기 판은 모두 찾았을 때)
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 1);
  assert.match(code, /const back = backwardCount\(board, line\);/);
  assert.match(code, /if \(round\.found\.length < totalOf\(round\)\) \{/);
  // "불가능해요" 단추가 없다(늘 되는 판이다)
  assert.doesNotMatch(pad, /불가능해요/);
  assert.doesNotMatch(code, /impossible/);
  // 판 아래에는 옮긴 수, 무른 수를 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|moveCount|fullCount|claimCount/, line.trim());
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다. 판 아래의 한 줄과 고른 팀도 지운다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
  assert.match(code, /round\.picked = null;\s*round\.undoCount \+= 1;\s*flash = null;/);
  assert.match(code, /round\.picked = null;\s*round\.resetCount \+= 1;\s*flash = null;/);
  // 처음으로는 끼워 넣기 판의 이미 선 줄로 돌아간다
  assert.match(code, /round\.line = round\.board\.start\.slice\(\);/);
});

test('규칙 설명은 세 문장 안이고, 화살표가 이긴 팀에서 진 팀 쪽이라는 것과 앞 팀이 바로 뒤 팀을 이겨야 한다는 것을 말한다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, rule] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(rule) <= 3, key);
    assert.match(rule, /화살표는 이긴 팀에서 진 팀 쪽으로 그렸어요\./, key);
    assert.match(rule, /앞 팀이 바로 뒤 팀을 이/, key);
    assert.match(rule, /\?$/, key);
  }
  assert.match(T.rules.insert, /받침이 있는 팀은 움직이지 않아요\./);
  assert.match(code, /ruleLine: \(round\) => T\.rules\[round\.board\.kind\],/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 101);
  const mine = guides[71];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^팀의 수를 고르고, 두 팀마다 누가 이겼는지 정해요\./);
  assert.match(mine, /세우는 줄이 하나뿐인 판을 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, NAMES, hint);
      assert.doesNotMatch(hint, /해야 해요|하면 돼요|때문|늘 /, hint);
    }
  }
  // 1단계의 작은 판(세 팀)과 직접 만든 세 팀 판은 더 줄일 수 없어서, 그 힌트 1은 "더 작은 판"이 아니다
  assert.notEqual(T.hints.small[0], common[2]);
  assert.notEqual(T.hints.made[0], common[2]);
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.make.pair, { f: '호랑이', face: '토끼' }), '호랑이 팀이 토끼 팀을 이겼어요');
  assert.equal(fill(T.right.build, { n: 5 }), '5팀이 모두 섰고, 앞 팀이 저마다 바로 뒤 팀을 이겼어요.');
  assert.equal(fill(T.labels.gap, { no: 2, n: 3 }), '2번째와 3번째 사이에 세우기');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/, own.match(/[^\s]*[A-Za-z][^\s]*/)?.[0]);
  assert.doesNotMatch(own, NAMES);
  assert.doesNotMatch(said, /점수|연속|별|★|배지|스티커|상장|순위/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.right), T.solution.build, T.solution.insert, T.solution.count, ...['intro', 'solved-many', 'solved-one', 'firsts', 'changed', 'keep-not-yet'].map((key) => T.make[key]), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  // 판 아래의 한 줄과 그림 아래의 글은 마침표 없이 "~요"로 끝난다
  for (const text of [...Object.values(T.status), T.solution.note, T.solution['note-all'], T.make.picture, T.make.pair, T.shelf.empty, ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) {
    assert.match(fill(text, VALUES), /요$/, text);
  }
});

test('이름(하나씩 끼워 넣기, 토너먼트, 해밀턴 경로)은 "왜 그럴까?"의 끝 장에만 있고, 늘 되는 드문 판이라는 것과 안 되는 판이 있던 형식을 견준다', () => {
  const last = T.why.at(-1).say;
  assert.match(last, /하나씩 끼워 넣기라고 해요/);
  assert.match(last, /토너먼트라고 하고/);
  assert.match(last, /해밀턴 경로라고 해요/);
  assert.match(last, /한붓그리기나 조각 덮기에는 아무리 해도 안 되는 판이 있었는데/);
  assert.match(last, /드물게 늘 되는 판이에요\.$/);
  const others = strings.filter(([path]) => !path.startsWith(`why[${T.why.length - 1}]`)).map(([, text]) => text).join(' ');
  assert.doesNotMatch(others, NAMES);
  assert.doesNotMatch(visibleText(html), NAMES);
});

/** "왜 그럴까?"의 그림 하나를 판으로 */
const figureBoard = (item) => ({ n: item.teams, edges: item.edges, faces: item.faces ?? Array.from({ length: item.teams }, (_, at) => at) });
const nameOf = (item, team) => T.teams[figureBoard(item).faces[team]].name;

test('"왜 그럴까?": 이긴 수의 차례로는 막혔다 → 한 팀씩 넣기 → 이김 바로 뒤에 짐 → 돌아가며 이긴 세 팀 → 이름. 그림과 수는 다른 방법으로 센 것과 같다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.equal(slide.figures.length, 1);
  const [one, two, three, four, five] = T.why.map((slide) => slide.figures[0]);
  // 1장: 여섯 팀, 이긴 수 4, 4, 3, 2, 1, 1. 이긴 수가 많은 팀부터(같으면 아무 차례로) 세운 네 가지가 모두 바르지 않다
  const win1 = bruteMatrix(one.teams, one.edges);
  const wins = win1.map((row) => row.filter(Boolean).length);
  assert.deepEqual(wins.slice().sort((a, b) => b - a), [4, 4, 3, 2, 1, 1]);
  assert.match(T.why[0].say, /이긴 수가 4, 4, 3, 2, 1, 1이에요\./);
  const sorted = brutePerms(one.teams).filter((perm) => perm.every((team, at) => at === 0 || wins[perm[at - 1]] >= wins[team]));
  assert.equal(sorted.length, 4);
  assert.match(T.why[0].say, /네 가지로 다 세워 봤는데, 모두 거꾸로가 생겨서 막혔어요\./);
  assert.ok(sorted.every((perm) => !bruteOk(win1, perm)));
  assert.ok(bruteLines(one.teams, one.edges).length > 0);
  assert.equal(one.wins, true);
  // 2장: 새 팀(개구리)은 맨 앞 팀에게 지고 맨 뒤 팀을 이겼다. 줄은 바르다
  const win2 = bruteMatrix(two.teams, two.edges);
  assert.equal(nameOf(two, two.fresh), '개구리');
  assert.ok(bruteOk(win2, two.line));
  const versus = two.line.map((team) => win2[team][two.fresh]);
  assert.deepEqual(versus, [true, false, true, false]);
  assert.match(T.why[1].say, /개구리 팀은 맨 앞 팀에게 지고 맨 뒤 팀을 이겼어요\./);
  assert.match(two.note, /이김은 개구리 팀을 이긴 팀, 짐은 개구리 팀에게 진 팀이에요/);
  // 3장: 첫 "이김 바로 뒤 짐"인 곳(호랑이와 토끼 사이)에 넣은 줄은 바르다
  assert.deepEqual(three.line, [two.line[0], two.fresh, ...two.line.slice(1)]);
  assert.ok(bruteOk(win2, three.line));
  assert.equal(three.note, `${nameOf(three, three.line[0])} 팀과 ${nameOf(three, three.line[2])} 팀 사이에 넣었어요`);
  assert.match(T.why[2].say, /이김으로 시작해서 짐으로 끝나요\./);
  // 4장: 서로 돌아가며 이긴 세 팀. 모두 이긴 팀이 없고, 세울 수 있는 줄은 세 가지
  const win4 = bruteMatrix(four.teams, four.edges);
  assert.equal(four.teams, 3);
  assert.ok(win4.every((row) => row.filter(Boolean).length === 1));
  assert.equal(bruteLines(four.teams, four.edges).length, 3);
  assert.match(four.note, /세 가지예요$/);
  assert.equal(four.lines, true);
  // 5장: 처음에 막혔던 판을 하나씩 넣은 줄(풀이 프로그램이 세운다)
  assert.equal(five.edges, one.edges);
  assert.equal(five.insert, true);
  // 그림 속의 줄과 수는 풀이 프로그램이 그린다
  assert.match(code, /const line = item\.insert \? insertionLine\(board\) : \(item\.line \?\? null\);/);
  assert.match(code, /const versus = item\.versus \? versusOf\(board, line, item\.fresh\) : null;/);
});

test('끼워 넣기 자리 보기: 고른 팀과 겨룬 사실만 적고(어디에 세울지는 말하지 않는다), 처음 켜면 힌트 하나로 센다', () => {
  assert.deepEqual([T.tool.off, T.tool.on], ['끼워 넣기 자리 보기', '끼워 넣기 자리 보기 끄기']);
  assert.deepEqual(T.tags, { win: '이김', lose: '짐' });
  assert.match(code, /const facts = versusOf\(round\.board, round\.line, round\.picked\);/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(part('id="lineup-tool"', 'id="doors-tool"'), /id="lineup-tool" class="btn wide" type="button" aria-pressed="false" hidden>끼워 넣기 자리 보기</);
  assert.doesNotMatch(T.status.versus, /자리|세워|넣어/);
  // 글(이김, 짐)과 두 겹 테두리, 점선 테두리(색만으로 알리지 않는다)
  assert.match(css, /\.lu-card\.under \{[^}]*stroke-dasharray/);
  assert.match(board, /if \(fact === true\) nodes\.push\(make\('rect', \{[^}]*\}, 'lu-card-inner'\)\);/);
});

test('모두 찾기와 직접 만들기: 찾은 줄을 모으고, 선생님은 바른 줄 하나를 그리고 몇 가지인지 센다', () => {
  assert.match(code, /round\.found = \[\.\.\.round\.found, line\.slice\(\)\];/);
  assert.match(code, /const total = countLines\(board\);/);
  assert.match(code, /const line = insertionLine\(board\);/);
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-lineup"', 'id="make-doors"');
  for (const id of ['lineup-make-fewer', 'lineup-make-teams', 'lineup-make-more', 'lineup-make-board', 'lineup-make-pairs', 'lineup-make-solve', 'lineup-make-result', 'lineup-make-play', 'lineup-make-line']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /id="lineup-make-solve"[^>]*>선생님, 세워 보세요</);
  assert.match(make, /id="lineup-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(pad, /id="lineup-claim" class="btn huge"[^>]*>다 찾은 것 같아요</);
  assert.match(pad, /id="lineup-remove" class="btn wide"[^>]*>줄에서 빼기</);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['lineup-title', 'home-lineup-sample', 'home-lineup-ask', 'home-lineup-play', 'home-lineup-pick', 'home-lineup-make', 'home-lineup-blank', 'lineup-board', 'lineup-picture', 'lineup-line', 'lineup-count', 'lineup-status', 'lineup-pad', 'lineup-remove', 'lineup-shelf-box', 'lineup-shelf', 'lineup-shelf-count', 'lineup-claim', 'lineup-tool', 'make-lineup']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="lineup-title"', '</section>')).includes(T.home.ask.small));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-lineup-make" class="menu-item"/);
  // 카드는 세 자리 맞히기 다음이다
  assert.ok(html.indexOf('id="guess3-title"') < html.indexOf('id="lineup-title"'));
  // 틀이 형식을 안다(세 자리 맞히기 다음)
  assert.match(read('src/main.js'), /guess3: createGuess3\(frame\), lineup: createLineup\(frame\), /);
  assert.match(read('src/check-main.js'), /\['lineup', '한 줄 세우기'\]/);
  assert.match(read('src/core/smaller.js'), /guess3: smallerGuess3, lineup: smallerLineup, /);
  assert.match(code, /smaller: \(round, turn\) => smallerLineup\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.match(code, /ruleAside: true,/);
  // 타이머가 없다
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 lu-로 시작한다(다른 형식의 이름과 겹치지 않는다)
  for (const name of new Set([...board.matchAll(/'(lu-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('lu-'));
  assert.doesNotMatch(read('src/app.css').replace(/\/\* ---- 한 줄 세우기[\s\S]*$/, ''), /\.lu-/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 문지기와 문/, ''), /\.lu-/);
});

test('화면: 그림의 점, 줄의 카드와 자리, 직접 만들기의 두 팀 단추가 1180×820 화면에서 44픽셀을 넘는다(일곱 팀 판까지)', () => {
  const constant = (name) => Number(board.match(new RegExp(`const ${name} = (\\d+);`))[1]);
  const [RING, DOT, MARGIN, UNIT, CARD_H, TAG_TOP, GAP_TOP, GAP_H] = ['RING', 'DOT', 'MARGIN', 'UNIT', 'CARD_H', 'TAG_TOP', 'GAP_TOP', 'GAP_H'].map((name) => (name === 'TAG_TOP' ? -Number(board.match(/const TAG_TOP = -(\d+);/)[1]) : constant(name)));
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(이 형식은 2px씩)
  assert.match(css, /\.board-area:has\(> #lineup-board:not\(\[hidden\]\)\) \{[^}]*padding: 2px;/);
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 2;
  // 줄: 칸 n + 1개의 너비, 높이는 늘 도구의 글 자리까지(위 끝 180px)
  const [, lineMax] = css.match(/\.lu-board \.lu-line \.lu-svg \{[^}]*max-height: (\d+)px;/);
  const most = Math.max(...LADDER.filter((rung) => rung.mode !== 'make').flatMap((rung) => [1, 2, 3, 4, 5].map((seed) => generateBoard(rung.level, seed).board.n)));
  assert.equal(most, 7);
  for (const n of [3, 4, 5, 6, 7]) {
    const scale = Math.min(middle / ((n + 1) * UNIT), Number(lineMax) / (GAP_TOP + GAP_H - TAG_TOP + 8));
    assert.ok((UNIT - 8) * scale >= 44 && GAP_H * scale >= 44, `${n}팀 자리 ${Math.round((UNIT - 8) * scale)}×${Math.round(GAP_H * scale)}px`);
    assert.ok(UNIT * scale >= 44 && (CARD_H + 24) * scale >= 44, `${n}팀 카드`);
  }
  // 그림: 점을 누르는 자리의 지름. 1180×820에서 그림 칸의 높이는 257px였다(줄 아래 판 자리 443px − 줄 180px − 사이 6px)
  const picture = 443 - Number(lineMax) - 6;
  const hit = (2 * (DOT + 12) * Math.min(picture, middle)) / (2 * (RING + DOT + MARGIN));
  assert.ok(hit >= 44, `점 ${Math.round(hit)}px`);
  // 일곱 팀이면 이웃한 두 점의 누르는 자리가 겹치지 않는다
  assert.ok(2 * RING * Math.sin(Math.PI / 7) >= 2 * (DOT + 12));
  // 직접 만들기: 두 팀 단추는 한 줄에 셋, 높이 52px
  assert.match(css, /\.lu-pairs \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);[^}]*gap: 6px;/);
  assert.match(css, /\.btn\.lu-pair \{[^}]*min-height: 52px;/);
  assert.ok((middle + 2 * 2 - 8 * 2 - 2 * 6) / 3 >= 44);
  // 고른 팀은 굵은 점선 고리(색만으로 알리지 않는다). 거꾸로는 글과 점선 밑줄
  assert.match(css, /\.lu-picked-ring,\n\.lu-card-picked \{[^}]*stroke-width: 7;[^}]*stroke-dasharray/);
  assert.match(css, /\.lu-back-line \{[^}]*stroke-dasharray/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'lineup', level: 1, seed: 1, custom: false, mode: 'small', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: '0,1,2', correct: true, guess: null }], wrongCount: 0, seconds: 30, solution: { possible: true, count: 1, line: [0, 1, 2] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('lineup');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /한 줄 세우기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'lineup'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'lineup'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([], 'lineup'), false);
  assert.equal(whyUnlocked([finished()], 'lineup'), true);
  assert.match(code, /round\.wrongCount \+= 1;/);
});
