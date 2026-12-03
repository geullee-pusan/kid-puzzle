// 세는 노래 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 손가락으로 센 것과 맞는지 본다.
// 사실만 말한다(깃발 친구가 아니어도 틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 수학의 이름(나머지)과 나눗셈 적기는 "왜 그럴까?"의 끝 장에만. 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 44픽셀을 넘는지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LADDER, generateBoard } from '../src/core/rhyme-ladder.js';
import { MAX_FRIENDS, SONG_WORDS, checkBoard } from '../src/core/rhyme.js';
import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteSing } from './helpers/brute-rhyme.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/rhyme.json'));
const html = read('index.html');
const code = read('src/formats/rhyme.js');
const board = read('src/ui/rhyme-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 7, f: '토끼', n: 5, no: '곰이', face: '🐻', total: 3 };
/** 그림과 판의 값, 노래 낱말과 얼굴은 문장이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'ring', 'rounds', 'table', 'words', 'face', 'flag'];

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
const pad = part('id="rhyme-pad"', 'id="change-pad"');
const count = part('id="rhyme-count"', 'id="change-count"');
const own = [part('id="rhyme-title"', 'id="change-title"'), part('id="rhyme-rounds"', 'id="change-last"'), part('id="rhyme-board"', 'id="change-board"'), count, pad, part('id="make-rhyme"', 'id="make-change"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const naming = (path) => path.startsWith(`why[${T.why.length - 1}]`);
const animal = (name) => T.animals.findIndex((entry) => entry.name === name);

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다. 친구는 열둘, 노래 낱말은 뜻 없는 한 글자 예순넷이다', () => {
  assert.equal(T.title, '세는 노래');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['짧은 노래', '원보다 긴 노래', '같은 노래, 다른 원', '아주 긴 노래', '세어 가며 빼기', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  assert.equal(T.animals.length, MAX_FRIENDS);
  assert.equal(new Set(T.animals.map((entry) => entry.face)).size, MAX_FRIENDS);
  assert.equal(new Set(T.animals.map((entry) => entry.name)).size, MAX_FRIENDS);
  // 받침이 있는 이름에는 "이", 없는 이름에는 "가"
  for (const { name, subject } of T.animals) {
    const last = name.charCodeAt(name.length - 1) - 0xac00;
    assert.equal(subject, `${name}${last % 28 === 0 ? '가' : '이'}`);
  }
  assert.equal(T.words.length, SONG_WORDS);
  assert.equal(new Set(T.words).size, SONG_WORDS);
  for (const word of T.words) assert.match(word, /^[가-힣]$/);
  for (const key of ['ask', 'pick']) assert.ok(T.home[key]);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['leave', 'long', 'longsong', 'same', 'short']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['leave', 'long', 'longsong', 'made', 'same', 'short']);
  assert.deepEqual(Object.keys(T.rules).sort(), ['leave', 'long', 'longsong', 'made-count', 'made-leave', 'same', 'short']);
});

test('사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 깃발 친구가 술래가 되든 아니든 누구부터 짚었고 누가 술래가 되었는지를 같은 꼴로 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  assert.equal(fill(T.play.miss, VALUES), '토끼부터 짚었더니 곰이 술래가 되었어요.');
  assert.equal(fill(T.play.hit, VALUES), '토끼부터 짚었더니 곰이 술래가 되었어요. 깃발 친구예요.');
  assert.equal(fill(T.play['miss-leave'], VALUES), '토끼부터 짚었더니 곰이 마지막까지 남았어요.');
  assert.ok(T.play.hit.startsWith(T.play.miss));
  assert.ok(T.play['hit-leave'].startsWith(T.play['miss-leave']));
  assert.match(code, /if \(!fact\.hit\) round\.wrongCount \+= 1;\n\s*if \(fact\.hit && isLast\(round\)\) \{/);
  // 같은 친구부터 다시 짚으면 그 사실을 말한다
  assert.equal(fill(T.play.again, VALUES), '토끼부터는 아까도 짚어 보았어요.');
  // 판 아래와 해 본 자리에는 시작과 술래만 적는다. 다르게 짚은 수는 적지 않는다
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /wrongCount|tapCount|repeatCount|skipCount|roundsCount/, line.trim());
  assert.equal([...count.matchAll(/<strong/g)].length, 2);
  assert.doesNotMatch(board + code, /setInterval|requestAnimationFrame|Math\.random/);
});

test('노래 부르기: 한 낱말에 0.35초, 움직임을 줄이는 설정이면 한 번에. "빨리 보기"로 건너뛸 수 있고, 다음 원으로는 아이가 누를 때만 간다. 무르기와 처음으로가 없다', () => {
  assert.match(code, /const STEP_MS = 350;/);
  assert.match(code, /if \(still\(\)\) \{\s*done\(\);/);
  assert.match(code, /\$\('rhyme-skip'\)\.addEventListener\('click', skip\);/);
  assert.match(code, /\$\('rhyme-next'\)\.addEventListener\('click', next\);/);
  assert.match(pad, /id="rhyme-skip"[^>]*hidden>빨리 보기</);
  assert.match(pad, /id="rhyme-next"[^>]*hidden>다음 원으로</);
  assert.match(code, /\$\('undo'\)\.hidden = true;\s*\$\('reset'\)\.hidden = true;/);
  assert.match(code, /undo\(\) \{\},\n\s*reset\(\) \{\},/);
  // 노래를 부르는 동안과 끝난 원에서는 친구를 누를 수 없다. 판을 떠나면 노래를 멈춘다
  assert.match(code, /if \(playing && !sing && !solved\) ring\.onFriend = tapFriend;/);
  assert.match(code, /enter\(\) \{\s*stop\(\);\s*sing = null;/);
  assert.match(code, /ended\(\) \{\s*stop\(\);\s*sing = null;/);
});

test('규칙 설명은 세 문장 안이다. 판의 종류마다 있다. 직접 만들기의 안내 글도 세 문장 안이다', () => {
  for (const [key, text] of Object.entries(T.rules)) {
    assert.ok(sentenceCount(text) <= 3, key);
    assert.match(text, /시계 방향으로 짚/, key);
    assert.match(text, /\?$|보아요\.$/, key);
  }
  for (const key of ['leave', 'made-leave']) assert.match(T.rules[key], /빠져요\..*마지막까지 남은 친구가 술래예요\./);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 102);
  const mine = guides[64];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^친구 수\(3~12명\)와 노래 낱말 수\(1~60개\)를 고르고, 원에서 깃발 친구를 눌러요\./);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|나머지|나누|÷|덜어/, hint);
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
  assert.equal(fill(T.tool.full, { n: 5, k: 4, f: 3 }), '한 바퀴에 낱말 5개씩, 4바퀴를 돌고 3개가 남아요.');
  assert.equal(fill(T.make.count, VALUES), '토끼부터 짚으면 곰이 술래가 돼요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 60자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own + said, /별|점수|순위|레벨|연속/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T.solution.say, T.tool.full, T.tool.exact, T.tool.short, ...['intro', 'count', 'leave', 'changed'].map((key) => T.make[key]), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of Object.values(T.status)) assert.match(text, /요$/, text);
  for (const text of [T.solution.note, ...T.why.flatMap((slide) => slide.figures.map((item) => item.note))]) assert.match(fill(text, VALUES), /요$/, text);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 60, `${path}: ${sentence}`);
});

test('이름(나머지)과 나눗셈 적기는 "왜 그럴까?"의 끝 장에서만 말한다. 규칙 글, 힌트, 판, 도구, 앞의 장, 첫 화면에는 없다. 배수 판정법이 없다', () => {
  for (const [path, text] of strings) {
    if (naming(path)) continue;
    assert.doesNotMatch(text, /나머지|나누|÷|…|몫|배수/, `${path}: ${text}`);
  }
  assert.doesNotMatch(own, /나머지|나누|÷|…|몫|배수/);
  const last = T.why.at(-1);
  assert.match(last.say, /^바퀴를 덜어 내고 남는 수를 나머지라고 해요\./);
  assert.match(last.say, /23 ÷ 5 = 4 … 3처럼 적어요\./);
  assert.match(last.figures[0].note, /^23 ÷ 5 = 4 … 3이에요$/);
  assert.equal(4 * 5 + 3, 23);
  assert.deepEqual(last.figures[0].rounds, { n: 5, k: 23 });
  assert.doesNotMatch(said, /배수|판정/);
});

test('"왜 그럴까?": 23개의 노래가 두 자리 옆에서 끝난다 → 다섯 낱말씩 한 바퀴 → 낱말 수 1~10의 표 → 빼기 판도 시작을 옮긴 만큼 옮겨 간다 → 이름. 그림과 말의 친구는 손가락으로 센 것과 같다', () => {
  assert.equal(T.why.length, 5);
  const [first, second, third, fourth] = T.why;
  // 첫 장: 친구 5명, 토끼부터 낱말 23개면 고양이(두 자리 옆)
  const ring = first.figures[0].ring;
  const chosen = bruteSing(ring.n, ring.k, ring.start, ring.leave).chosen;
  assert.equal(T.animals[chosen].name, '고양이');
  assert.equal(chosen - ring.start, 2);
  assert.match(first.say, /토끼부터 불러 보니 고양이가 술래가 되었어요\./);
  assert.match(first.say, /두 자리 옆이에요\./);
  assert.match(first.figures[0].note, /고양이가 술래예요$/);
  // 둘째 장: 다섯 낱말마다 한 바퀴, 네 바퀴를 덜면 3개. 남은 3개만 불러도 고양이
  assert.deepEqual(second.figures[0].rounds, { n: 5, k: 23 });
  assert.equal(Math.floor(23 / 5), 4);
  assert.equal(bruteSing(5, 3, 0, false).chosen, chosen);
  assert.match(second.say, /네 바퀴를 덜어 내면 남는 낱말 3개만 세면 돼요\./);
  // 셋째 장: 낱말 5개면 토끼 바로 앞의 펭귄, 6개면 다시 토끼. 5개 늘 때마다 같은 친구
  const { n, upto } = third.figures[0].table;
  assert.deepEqual([n, upto], [5, 10]);
  assert.equal(T.animals[bruteSing(5, 5, 0, false).chosen].name, '펭귄');
  assert.equal(bruteSing(5, 6, 0, false).chosen, 0);
  for (let k = 1; k <= 5; k++) assert.equal(bruteSing(5, k, 0, false).chosen, bruteSing(5, k + 5, 0, false).chosen);
  assert.match(third.say, /낱말이 5개면 토끼 바로 앞의 펭귄이고, 6개면 다시 토끼예요\./);
  // 넷째 장: 빼기 판, 토끼부터 하면 고양이, 곰부터 하면 강아지(한 자리씩 옮겨 간다)
  const [a, b] = fourth.figures.map((item) => item.ring);
  assert.ok(a.leave && b.leave && b.start === a.start + 1);
  const left = [a, b].map((item) => T.animals[bruteSing(item.n, item.k, item.start, true).chosen].name);
  assert.deepEqual(left, ['고양이', '강아지']);
  assert.match(fourth.figures[0].note, /^토끼부터 하면 고양이가 남아요$/);
  assert.match(fourth.figures[1].note, /^곰부터 하면 강아지가 남아요$/);
  for (const name of ['토끼', '고양이', '곰', '강아지', '펭귄']) assert.ok(animal(name) >= 0 && animal(name) < 5, name);
  // 그림은 종이를 펼칠 때 그린다. 표의 술래도 판과 같은 함수로 센다
  assert.match(code, /get nodes\(\) \{/);
  assert.match(code, /const \{ chosen \} = playOf\(\{ n, k, leave: false \}, 0\);/);
});

test('바퀴 덜어 보기: 누구부터 짚을지 말하지 않는다. 처음 켜면 힌트 하나로 센다. 빼기 판에서는 감추고, 끝난 판에서는 누를 수 없다', () => {
  assert.equal(T.tool.off, '바퀴 덜어 보기');
  assert.equal(T.tool.on, '바퀴 덜어 보기 끄기');
  for (const key of ['full', 'exact', 'short']) assert.doesNotMatch(T.tool[key], /부터|짚|술래|시작|깃발/, key);
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.roundsShown \? 1 : 0\),/);
  assert.match(code, /if \(round\.roundsOn\) \{\s*round\.roundsShown = true;/);
  assert.match(code, /\$\('rhyme-rounds'\)\.hidden = item\.leave;/);
  assert.match(code, /\$\('rhyme-rounds'\)\.disabled = !playing;/);
  assert.match(part('id="rhyme-rounds"', 'id="change-last"'), /id="rhyme-rounds" class="btn wide" type="button" aria-pressed="false" hidden>바퀴 덜어 보기</);
  // 바퀴의 줄과 남은 낱말의 줄은 이름이 붙고, 남은 낱말의 줄은 점선 상자다
  assert.match(css, /\.ry-lap\.rest \{[^}]*border-style: dashed;/);
  assert.match(board, /row\.append\(el\('span', 'ry-lap-name', full \? rounds\.names\[lap\] : rounds\.rest\)\);/);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['rhyme-title', 'home-rhyme-sample', 'home-rhyme-ask', 'home-rhyme-play', 'home-rhyme-pick', 'home-rhyme-make', 'home-rhyme-blank', 'rhyme-board', 'rhyme-count', 'rhyme-status', 'rhyme-at', 'rhyme-total', 'rhyme-pad', 'rhyme-skip', 'rhyme-next', 'rhyme-tries-box', 'rhyme-tries', 'rhyme-rounds', 'make-rhyme', 'rhyme-make-board', 'rhyme-make-solve', 'rhyme-make-result', 'rhyme-make-play', 'rhyme-make-n', 'rhyme-make-k']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.ok(visibleText(part('id="rhyme-title"', '</section>')).includes(T.home.ask.short));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-rhyme-make" class="menu-item"/);
  assert.doesNotMatch(pad, /불가능해요/);
  // 카드는 어느 쪽이 클까 다음, 퍼즐 만들기 앞이다
  assert.ok(html.indexOf('id="bigger-title"') < html.indexOf('id="rhyme-title"'));
  assert.ok(html.indexOf('id="rhyme-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(어느 쪽이 클까 다음)
  assert.match(read('src/main.js'), /bigger: createBigger\(frame\), rhyme: createRhyme\(frame\), /);
  assert.match(read('src/check-main.js'), /\['rhyme', '세는 노래'\]/);
  assert.match(read('src/core/smaller.js'), /bigger: smallerBigger, rhyme: smallerRhyme, /);
  assert.match(code, /smaller: \(round, turn\) => smallerRhyme\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.match(code, /ruleAside: true,/);
  // 직접 만들기: 놀이 두 가지를 고르는 단추와 −, + 단추
  assert.deepEqual([...part('id="make-rhyme"', 'id="make-change"').matchAll(/data-leave="(\w+)"[^>]*>([^<]+)</g)].map((match) => [match[1], match[2]]), [['no', '세기만 해요'], ['yes', '세어 가며 빼요']]);
  assert.equal([...part('id="make-rhyme"', 'id="make-change"').matchAll(/class="btn ry-make-btn"/g)].length, 6);
});

test('화면: 친구(12명까지), 직접 만들기의 단추가 1180×820 화면에서 44픽셀을 넘는다. 색만으로 알리지 않는다', () => {
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸의 판 자리(안쪽 여백을 뺀 폭). 원은 그 폭과 남는 높이 가운데 작은 쪽에 맞는다.
  // 높이는 화면에서 잰 것(1180×820에서 노래 줄이 짧으면 400px쯤, 바퀴 덜어 보기로 줄이 가장 길어지면 276px)보다 낮춰 270px로 본다
  const width = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  const side = Math.min(width, 270);
  const scale = side / 460;
  const reach = (n) => Math.min(44, Math.floor((Math.PI * (n <= 8 ? 150 : 162)) / n) - 1);
  for (let n = 3; n <= 12; n++) assert.ok(2 * reach(n) * scale >= 44, `친구 ${n}명: ${2 * reach(n) * scale}px`);
  assert.match(board, /export const reachOf = \(n\) => Math\.min\(44, Math\.floor\(\(Math\.PI \* radiusOf\(n\)\) \/ n\) - 1\);/);
  assert.match(board, /const SIZE = 460;/);
  assert.match(board, /export const radiusOf = \(n\) => \(n <= 8 \? 150 : 162\);/);
  assert.match(css, /\.ry-song-box \{[^}]*max-height: 42%;/);
  // 직접 만들기는 규칙 글이 판 자리 위에 있어서 노래 줄을 더 낮게 둔다(공책에 남긴 뒤 이름 칸이 생겨 판 자리가 330px쯤으로 줄어도 원 자리가 260px쯤)
  assert.match(css, /#make-rhyme \.ry-song-box \{\s*max-height: 18%;/);
  // 직접 만들기: 왼쪽 칸(안쪽 여백 14px씩)에 단추 넷이 한 줄(사이 6px)
  assert.match(css, /\.btn\.ry-make-btn \{[^}]*flex: 1;[^}]*min-height: 48px;/);
  assert.ok((Number(left) - 2 * 14 - 2 - 3 * 6) / 4 >= 44);
  // 깃발 친구는 깃발과 점선 고리, 술래는 굵은 고리와 "술래" 글, 시작은 "시작" 글, 빠진 친구는 점선 테두리와 "빠짐" 글
  assert.match(css, /\.ry-flag-ring \{[^}]*stroke-dasharray/);
  assert.match(css, /\.ry-friend\.out \.ry-face \{[^}]*stroke-dasharray/);
  assert.match(board, /if \(friend === start && texts\.start\) group\.append/);
  assert.match(board, /if \(friend === chosen && texts\.chosen\) group\.append/);
  assert.match(board, /else if \(left && texts\.out\) group\.append/);
  assert.deepEqual([T.labels.start, T.labels.chosen, T.labels.out, T.labels.flag], ['시작', '술래', '빠짐', '🚩']);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'rhyme', level: 1, seed: 1, custom: false, mode: 'short', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'start:0:1', correct: true, guess: null }], wrongCount: 0, tapCount: 2, seconds: 40, solution: { possible: true, items: [] }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 판을 한 번 끝까지 한 뒤에 열린다', () => {
  const tuning = tuningFor('rhyme');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, 'finished');
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /세는 노래\(모두 임시\)/);
  assert.deepEqual(recommend([], 'rhyme'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'rhyme'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(whyUnlocked([], 'rhyme'), false);
  assert.equal(whyUnlocked([finished()], 'rhyme'), true);
  assert.equal(whyUnlocked([{ ...finished(), side: true }], 'rhyme'), false);
});
