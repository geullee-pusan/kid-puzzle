// 모자 퍼즐 대본 점검: 화면에 나오는 글이 약속을 지키는지, 선생님이 하는 말과 "왜 그럴까?"의 수가 풀이 프로그램과
// 다른 방법(tests/helpers/brute-hats.js)으로 따진 것과 맞는지 본다. 틀렸다고 하지 않는다, 힌트는 두 높이, 규칙은 세 문장 안,
// 색만으로 알리지 않는다. 화면 코드와 틀에 이어져 있는지도 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/hats-ladder.js';
import { hatsOf, maskOf, picturesOf, playOut, removedAt, seenBy } from '../src/core/hats.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteFirst, bruteGone, bruteWorlds } from './helpers/brute-hats.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/hats.json'));
const html = read('index.html');
const code = read('src/formats/hats.js');
const board = read('src/ui/hats-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 2, f: '토끼예요', n: 3, no: '첫 ', total: 4 };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'figures', 'face'];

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
const pad = part('id="hats-pad"', '원 위 점 잇기: 게임은 먼저 그을지');
const own = [part('id="hats-title"', 'id="chords-title"'), part('id="hats-tool"', 'id="why"'), part('id="hats-board"', 'id="chords-board"'), part('id="hats-count"', 'id="chords-count"'), pad, part('id="make-hats"', 'id="make-chords"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
/** 받침이 있는 글자로 끝나는가 */
const closed = (word) => (word.charCodeAt(word.length - 1) - 0xac00) % 28 !== 0;

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '모자 퍼즐');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(
    T.levels.map((item) => item.level),
    LADDER.map((rung) => rung.level),
  );
  assert.deepEqual(
    T.levels.map((item) => item.name),
    ['마주 본 둘', '줄 선 셋', '모두 몰라요', '내가 맞혀 보기', '넷과 다섯', '직접 만들기'],
  );
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.ok(generateBoard(entry.level, entry.picture.seed).board);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['big', 'line', 'muddy', 'pair', 'play']);
});

test('동물 친구: 여덟이고 이름이 모두 다르다. 이름 뒤의 말(는/은, 가/이, 예요/이에요, 와/과)은 받침에 맞다', () => {
  assert.equal(T.animals.length, 8);
  assert.equal(new Set(T.animals.map((item) => item.name)).size, 8);
  for (const item of T.animals) {
    const c = closed(item.name);
    assert.equal(item.topic, `${item.name}${c ? '은' : '는'}`);
    assert.equal(item.subject, `${item.name}${c ? '이' : '가'}`);
    assert.equal(item.is, `${item.name}${c ? '이에요' : '예요'}`);
    assert.equal(item.and, `${item.name}${c ? '과' : '와'}`);
    assert.ok(item.face.length > 0);
  }
});

test('한 일과 사실만 말한다. 틀렸다고 하지 않고, 점수나 등급이 없다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔|아깝/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.doesNotMatch(said + own, /점수|순위|레벨|연속|빨리|서둘|등급|별/);
  // 틀린 답: 깎이는 것 없이 다음 물음을 들려주거나 "~것 같아요"
  assert.match(code, /round\.wrongCount \+= 1;\s*flash = null;\s*const line = wrongLine\(round, answer\);/);
  for (const key of ['count-step', 'color-step-red', 'color-step-blue', 'mine-step-red', 'mine-step-blue', 'count-see']) assert.match(T.wrong[key], /것 같아요\.$/, key);
  assert.equal(fill(T.play.heard, { no: '첫 ' }), '첫 번째 물음의 대답을 들어 볼게요.');
  assert.equal(fill(T.wrong['count-step'], { k: 1, no: '첫 ' }), '빨간 모자가 1개라면 첫 번째 물음까지의 대답이 달랐을 것 같아요.');
  assert.equal(T.wrong.early, '내 모자가 빨간 모자일 수도, 파란 모자일 수도 있는 그림이 아직 남아 있어요.');
  assert.doesNotMatch(code, /Math\.random/);
  assert.doesNotMatch(board, /Math\.random/);
  // 판 아래에는 할 일 한 줄과 남은 그림의 수만 적는다. 틀린 수나 누른 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|revealCount|pickCount|testCount|lookCount|toolCount/, line.trim());
});

test('규칙 설명은 묻는 말까지 세 문장 안이다. 판의 꼴마다 있다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  assert.deepEqual(Object.keys(T.rules), ['circle', 'line', 'hidden', 'play']);
  const animal = T.animals[0];
  const rules = [
    ...['circle', 'line'].flatMap((shape) => [T.asks.who, T.asks['when-any'], fill(T.asks.when, { f: animal.topic }), fill(T.asks.color, { f: animal.name })].map((ask) => `${T.rules[shape]} ${ask}`)),
    `${T.rules.hidden} ${T.asks.count}`,
    fill(T.rules.play, { f: animal.is }),
  ];
  for (const rule of rules) assert.ok(sentenceCount(rule) <= 3, rule);
  assert.match(code, /if \(board\.ask === 'play'\) return fill\(T\.rules\.play, \{ f: animal\(board, board\.who\)\.is \}\);/);
  assert.match(code, /if \(board\.ask === 'count'\) return `\$\{T\.rules\.hidden\} \$\{askText\(board\)\}`;/);
  assert.match(code, /return `\$\{T\.rules\[board\.shape\]\} \$\{askText\(board\)\}`;/);
  // 규칙 글에는 까닭(몰라요가 그림을 지운다)을 적지 않는다
  for (const rule of Object.values(T.rules)) assert.doesNotMatch(rule, /지워|그림/);
  // "적어도 하나"는 약속으로 풀어 쓴다
  assert.equal(T.say['least-note'], '적어도 하나는 하나이거나 더 많다는 뜻이에요.');
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 100);
  const mine = guides[56];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^모자를 누르면 빨간 모자와 파란 모자가 바뀌어요\./);
  assert.match(mine, /아무도 자기 모자 색을 모르는 판도 만들 수 있을까요\?$/);
});

test('힌트는 판의 종류마다 두 개이고, 하나하나가 질문 한 문장이다. 힌트 1은 함께 쓰는 목록에서 고른다. 까닭을 말해 버리지 않는다', () => {
  assert.deepEqual(Object.keys(T.hints).sort(), ['big', 'line', 'made', 'muddy', 'pair', 'play']);
  const common = ['끝에는 어떤 모양이 되어야 하나요?', '끝나기 바로 전에는 어떤 모양일까요?', '더 작은 판이라면 할 수 있을까요?', '전에 해 본 판 가운데 닮은 판이 있었나요?', '규칙 하나가 없다면 어디까지 되나요?', '아직 한 번도 건드리지 않은 곳이 있나요?', '아까와 다른 곳에서 시작하면 어떻게 되나요?'];
  for (const [key, list] of Object.entries(T.hints)) {
    assert.equal(list.length, 2, key);
    assert.notEqual(list[0], list[1]);
    assert.ok(common.includes(list[0]), list[0]);
    for (const hint of list) {
      assert.equal(sentenceCount(hint), 1, hint);
      assert.match(hint, /(나요|까요|가요)\?$/, hint);
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|지워/, hint);
    }
  }
  assert.match(code, /hints: \(round\) => T\.hints\[round\.mode\],/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다. 다른 것은 다른 이름으로 읽는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  // 빨간 모자, 파란 모자, 가린 모자는 다른 이름으로 읽는다. 알아요와 몰라요, 지워진 그림과 남는 그림과 같게 보이는 그림도 그렇다
  const hats = ['friend-red', 'friend-blue', 'friend-hidden'].map((key) => fill(T.labels[key], { f: '토끼' }));
  assert.equal(new Set(hats).size, 3);
  assert.notEqual(T.labels.know, T.labels.dunno);
  assert.equal(new Set([fill(T.labels['picture-gone'], { no: 2 }), T.labels['picture-stay'], T.labels['picture-look'], T.labels['picture-differ']]).size, 4);
  assert.notEqual(T.tool.on, T.tool.off);
});

test('화면 글에 영어 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  const notes = ['title', 'levels', 'animals', 'labels', 'tool', 'status', 'count', 'pad', 'say.title', 'solution.talk', 'solution.pictures', 'make.people', 'make.say-least', 'make.say-exact', 'make.say-none', 'make.picture', 'whyNotes'];
  const spoken = strings.filter(([path]) => !notes.some((key) => path === key || path.startsWith(`${key}.`) || path.startsWith(`${key}[`)));
  for (const [path, text] of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, `${path}: ${sentence}`);
  for (const text of Object.values(T.status)) assert.match(fill(text, VALUES), /요$/, text);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
  for (const [key, slide] of T.why.entries()) assert.ok(sentenceCount(slide.say) <= 3, `why[${key}]`);
  assert.equal(T.why.length, 4);
});

test('"왜 그럴까?"의 수: 파란 모자를 본 토끼, "몰라요"가 지우는 그림, 셋이 모두 빨간 모자면 세 번째, 빨간 모자 수와 처음 "알아요"의 표, 아무 말도 없으면 아무도 모른다. 다른 방법으로 다시 따진다', () => {
  const LEAST = { kind: 'least', k: 1 };
  // 첫 장: 둘, 토끼 빨강 곰 파랑. 그림은 셋이고 토끼가 보는 모자(곰의 파란 모자)와 같은 그림은 하나, 그 그림에서 토끼는 빨간 모자
  const [first] = T.why[0].figures;
  assert.deepEqual([first.pictures, first.say, first.look, first.steps], [[1, 0], 'least', 0, 0]);
  assert.equal(T.animals[0].name, '토끼');
  assert.equal(T.animals[1].name, '곰');
  const worlds = bruteWorlds(2, LEAST);
  assert.equal(worlds.length, 3);
  const same = worlds.filter((w) => w[1] === 0);
  assert.deepEqual(same, [[1, 0]]);
  assert.match(T.why[0].say, /빨간 모자가 적어도 하나인 그림은 셋인데, 곰이 파란 모자인 그림은 하나뿐이에요\./);
  assert.deepEqual(bruteFirst('circle', [1, 0], LEAST, 3), [1, 2]);
  // 둘째 장: 둘 다 빨간 모자면 첫 번째 물음에 둘 다 "몰라요", 그 대답으로 한 명만 빨간 모자인 그림 둘이 지워진다
  const [two] = T.why[1].figures;
  assert.deepEqual([two.pictures, two.steps], [[1, 1], 1]);
  const goneTwo = bruteGone('circle', [1, 1], LEAST, 3);
  assert.deepEqual([...goneTwo.entries()].sort(), [['01', 1], ['10', 1], ['11', null]]);
  assert.deepEqual(bruteFirst('circle', [1, 1], LEAST, 3), [2, 2]);
  // 셋째 장: 셋이 모두 빨간 모자면 첫 번째 "몰라요"가 빨간 모자 하나인 그림을, 두 번째가 둘인 그림을 지우고, 세 번째에 모두 안다
  const [three] = T.why[2].figures;
  assert.deepEqual([three.pictures, three.steps], [[1, 1, 1], 3]);
  const goneThree = bruteGone('circle', [1, 1, 1], LEAST, 4);
  for (const [key, step] of goneThree) {
    const k = [...key].filter((c) => c === '1').length;
    assert.equal(step, k === 3 ? null : k, key);
  }
  assert.deepEqual(bruteFirst('circle', [1, 1, 1], LEAST, 4), [3, 3, 3]);
  // 넷째 장: 둥글게 넷, 빨간 모자 k개면 처음 "알아요"는 k번째 물음. 그리고 아무 말도 없으면 아무도 모르고 그림도 지워지지 않는다
  const [table, none] = T.why[3].figures;
  assert.equal(table.table, 4);
  for (let k = 1; k <= 4; k++) {
    const hats = [0, 1, 2, 3].map((i) => (i < k ? 1 : 0));
    const first = bruteFirst('circle', hats, LEAST, 6);
    assert.equal(Math.min(...first.filter((value) => value !== null)), k);
  }
  assert.deepEqual([none.pictures, none.say, none.steps], [[1, 1, 0], 'none', 1]);
  assert.deepEqual(bruteFirst('circle', [1, 1, 0], { kind: 'none' }, 9), [null, null, null]);
  assert.ok([...bruteGone('circle', [1, 1, 0], { kind: 'none' }, 3).values()].every((step) => step === null));
  assert.equal(picturesOf(3, { kind: 'none' }).length, 8);
  // 풀이 프로그램도 같다
  assert.ok([...removedAt('circle', 3, { kind: 'none' }, maskOf([1, 1, 0])).values()].every((step) => step === null));
  assert.equal(playOut('circle', 3, { kind: 'none' }, maskOf([1, 1, 0])).steps.length, 1);
  assert.deepEqual(seenBy('circle', 2, 0), [1]);
  assert.deepEqual(hatsOf(3, 2), [1, 1]);
  // 그림의 글은 그림마다 이름으로 고른다. 이 형식에는 붙일 수학의 이름이 없다(가볍게 둔다)
  for (const slide of T.why) for (const figure of slide.figures) if (figure.note) assert.ok(T.whyNotes[figure.note], figure.note);
  assert.doesNotMatch(said, /공통 지식|귀납|명제/);
});

test('끝났을 때와 틀렸을 때의 말: 누가, 몇 번째, 몇 개, 무슨 색을 풀이 프로그램이 센 값으로 말한다', () => {
  assert.equal(fill(T.right.who, { no: '첫 ', f: '토끼예요' }), "첫 번째 물음에서 처음 '알아요'라고 한 친구는 토끼예요.");
  assert.equal(fill(T.right.who, { no: 2, f: '토끼와 곰이에요' }), "2번째 물음에서 처음 '알아요'라고 한 친구는 토끼와 곰이에요.");
  assert.equal(fill(T.right.count, { k: 2 }), '빨간 모자는 2개예요.');
  assert.match(code, /parts\.push\(fill\(T\.right\.who, \{ no: ordinal\(solution\.anyone\.step\), f: nameList\(board, solution\.answer\) \}\)\);/);
  assert.match(code, /parts\.push\(solution\.first\.every\(\(step\) => step !== null\) \? fill\(T\.right\.all, \{ no: ordinal\(Math\.max\(\.\.\.solution\.first\)\) \}\) : T\.right\.some\);/);
  // 틀린 답(누가, 몇 번째): 답이 판에 드러나는 물음까지 하나씩 더 들려준다
  assert.match(code, /if \(round\.heard < limit\) \{\s*round\.heard \+= 1;\s*round\.revealCount \+= 1;/);
  assert.match(code, /if \(board\.ask === 'who'\) return result\.anyone\.step;/);
  // 내가 맞혀 보기: 모르는데 색을 말하면 남은 그림이 있다는 사실, 알 수 있는데 "몰라요"면 맞는 그림의 수
  assert.match(code, /const guess = choice === 'dunno' \? 'missed' : view\.knows \? 'color' : 'early';/);
  assert.equal(fill(T.wrong.missed, { k: 1 }), '내가 보는 것과 맞는 남은 그림이 1장이에요. 그 그림에서 내 모자를 볼까요?');
  const make = part('id="make-hats"', 'id="make-chords"');
  for (const id of ['hats-make-fewer', 'hats-make-n', 'hats-make-more', 'hats-make-shapes', 'hats-make-says', 'hats-make-least', 'hats-make-exact', 'hats-make-none', 'hats-make-board', 'hats-make-solve', 'hats-make-result', 'hats-make-play', 'hats-make-picture']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /id="hats-make-solve"[^>]*>선생님, 해 보세요</);
  assert.match(make, /id="hats-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  // 직접 만든 판은 누군가 알게 되는 판만 해 볼 수 있다
  assert.match(code, /return board && checkBoard\(board\) === null \? board : null;/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 도구, 답하는 칸, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['home-hats-sample', 'home-hats-ask', 'home-hats-play', 'home-hats-pick', 'home-hats-make', 'home-hats-blank', 'hats-board', 'hats-say-text', 'hats-say-note', 'hats-friends', 'hats-talk', 'hats-pictures', 'hats-count', 'hats-status', 'hats-left-line', 'hats-left', 'hats-tool', 'hats-pad', 'hats-question', 'hats-answer', 'hats-picks', 'hats-submit', 'hats-play', 'hats-dunno', 'hats-red', 'hats-blue', 'hats-pad-note', 'make-hats']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="hats-title"', '</section>'), /<h2 id="hats-title">모자 퍼즐<\/h2>/);
  assert.ok(visibleText(part('id="hats-title"', '</section>')).includes(T.home.ask.pair));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-hats-make" class="menu-item"/);
  assert.match(part('id="hats-tool"', 'id="why"'), /id="hats-tool" class="btn wide" type="button" aria-pressed="false" hidden>남은 그림 보기</);
  assert.match(pad, /id="hats-submit"[^>]*>답하기</);
  assert.match(pad, /id="hats-dunno"[^>]*>몰라요</);
  // 카드는 눈금이 가장 적은 자 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="ruler-title"') < html.indexOf('id="hats-title"'));
  assert.ok(html.indexOf('id="hats-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(눈금이 가장 적은 자 다음)
  assert.match(read('src/main.js'), /ruler: createRuler\(frame\), hats: createHats\(frame\), /);
  assert.match(read('src/check-main.js'), /\['hats', '모자 퍼즐'\]/);
  assert.match(read('src/core/smaller.js'), /ruler: smallerRuler, hats: smallerHats, /);
  assert.match(code, /smaller: \(round, turn\) => smallerHats\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  // 무르고 되돌릴 것이 없어서 감춘다
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
  assert.match(code, /ruleAside: true,/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
});

test('도구 "남은 그림 보기": 처음 켜면 힌트 하나로 세고, 끝난 판에서는 누를 수 없다. 가려진 모자가 있는 판에서는 그림을 눌러 견주어 본다', () => {
  assert.deepEqual(T.tool, { off: '남은 그림 보기', on: '남은 그림 감추기' });
  assert.match(code, /if \(round\.toolOn\) \{\s*round\.toolShown = true;\s*round\.toolCount \+= 1;/);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.toolShown \? 1 : 0\),/);
  assert.match(code, /\$\('hats-tool'\)\.disabled = round\.done;/);
  // 대답으로 줄을 저절로 긋는 것은 모자가 다 보이는 판과 내가 맞혀 보기뿐이다(답을 바로 보이지 않게)
  assert.match(code, /const autoCross = \(round\) => round\.done \|\| \['who', 'when', 'play'\]\.includes\(round\.board\.ask\);/);
  // 가려진 모자가 있는 판에서 다른 친구를 짚으면 가린 모자가 드러나므로 내 친구만 짚는다
  assert.match(code, /if \(board\.ask === 'play'\) return i === board\.who;\s*return board\.hidden\.length === 0;/);
});

test('화면: 친구 칸과 그림 칸과 답 단추는 44픽셀보다 작아지지 않는다. 모자와 대답과 그림은 색만이 아니라 모양과 무늬로도 보인다', () => {
  assert.match(css, /\n\.ht-friend \{[^}]*min-width: 64px;[^}]*min-height: 120px;/);
  assert.match(css, /\n\.ht-picture \{[^}]*min-width: 44px;[^}]*min-height: 52px;/);
  assert.match(css, /\n\.ht-picks \.btn \{\s*min-height: 56px;/);
  // 빨간 모자는 세모와 동그라미, 파란 모자는 둥근 모자와 네모, 가린 모자는 점선과 물음표
  assert.match(board, /M30,3L52,47L8,47Z/);
  assert.match(board, /make\('circle', \{ cx: 30, cy: 33, r: 7 \}, 'ht-art-mark'\)/);
  assert.match(board, /make\('rect', \{ x: 24, y: 24, width: 12, height: 12 \}, 'ht-art-mark'\)/);
  assert.match(css, /\.ht-art-hidden \{[^}]*stroke-dasharray/);
  assert.match(css, /\.ht-bubble\.know \{\s*border: 3px solid/);
  assert.match(css, /\.ht-bubble\.dunno \{\s*border: 2px dashed/);
  assert.match(css, /\.ht-picture\.gone::after \{/);
  assert.match(css, /\.ht-picture\.look \{\s*outline: 4px dashed/);
  assert.match(css, /\.ht-friend\.me \{\s*border: 6px solid/);
  assert.match(css, /\.ht-say-red::before \{\s*content: '▲ ';/);
  for (const name of ["'gone'", "'stay'", "'look'", "'differ'", "'know'", "'dunno'", "'me'"]) assert.ok(board.includes(name), name);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'hats', level: 1, seed: 1, custom: false, mode: 'pair', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'who:0', correct: true, guess: null }], wrongCount: 0, seconds: 30, solution: { possible: true, answer: [0] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('hats');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /모자 퍼즐\(모두 임시\)/);
  assert.deepEqual(recommend([], 'hats'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'hats'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1, answers: [{ t: 5, answer: 'who:1', correct: false }, { t: 10, answer: 'who:0', correct: true }] })], 'hats').offerHarder, false);
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, seconds: 300 })], 'hats').offerHarder, false);
  assert.equal(whyUnlocked([], 'hats'), false);
  assert.equal(whyUnlocked([finished()], 'hats'), true);
  assert.equal(whyUnlocked([finished({ side: true })], 'hats'), false);
  assert.match(code, /wrongCount: round\.wrongCount,/);
});
