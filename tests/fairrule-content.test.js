// 공평한 규칙 만들기 대본 점검: 화면에 나오는 글이 약속을 지키는지, "왜 그럴까?"의 그림과 말이 다른 방법으로 따진 것과 맞는지 본다.
// 한 일과 사실만 말한다(틀렸다고 하지 않는다), 힌트는 두 높이, 규칙은 세 문장 안, 색만으로 알리지 않는다,
// 까닭(돌아가며 놓으면 남는 칸, 몫보다 많은 덩어리)은 끝난 판과 "왜 그럴까?"에서만, 이름(나누어떨어진다, 약수, 확률)은 그 끝 장에서만 말한다.
// 화면 코드와 틀에 이 형식이 이어져 있는지, 누르는 자리가 넉넉한지도 여기서 본다.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { recommend, tuningFor, whyUnlocked } from '../src/core/level.js';
import { LADDER, generateBoard } from '../src/core/fairrule-ladder.js';
import { AGAIN, checkBoard, countsOf, groupsOf, isFair, solve } from '../src/core/fairrule.js';
import { fill, sentenceCount } from '../src/core/text.js';
import { bruteAll, bruteExperiment, bruteOutcomes, bruteValue } from './helpers/brute-fairrule.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');
const T = JSON.parse(read('src/content/fairrule.json'));
const html = read('index.html');
const code = read('src/formats/fairrule.js');
const board = read('src/ui/fairrule-board.js');
const css = read('src/app.css').replace(/\/\*[\s\S]*?\*\//g, '');

const VALUES = { k: 4, f: '빨강', n: 2, no: 3, total: 6, face: '다시 굴리는', level: 2, tag: '기본' };
/** 그림과 판의 값은 글이 아니다 */
const DATA_KEYS = ['picture', 'blank', 'seed', 'level', 'device', 'shares', 'owners', 'pins', 'kind', 'total', 'parts', 'n', 'sums', 'reroll'];

function allStrings(value, path = '') {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, index) => allStrings(item, `${path}[${index}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .filter(([key]) => !key.startsWith('_') && !(path.startsWith('why') && DATA_KEYS.includes(key)) && !['picture', 'level'].includes(key))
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
const pad = part('id="fairrule-pad"', 'id="pegjump-pad"');
const foot = part('id="fairrule-count"', 'id="pegjump-count"');
const own = [part('id="fairrule-title"', 'id="pegjump-title"'), part('id="fairrule-deal"', 'id="pegjump-tool"'), part('id="fairrule-board"', 'id="pegjump-board"'), foot, pad, part('id="make-fairrule"', 'id="make-pegjump"')].map(visibleText).join(' ');
const sentences = (text) => text.split(/(?<=[.?!])\s+/);
const said = strings.map(([, text]) => text).join(' ');
const NAMES = /나누어떨어|약수|배수|확률/;

test('대본을 읽을 수 있고, 글이 비어 있지 않다. 단계 목록이 사다리와 같다', () => {
  assert.equal(T.title, '공평한 규칙 만들기');
  for (const [path, text] of strings) assert.ok(text.trim().length > 0, path);
  assert.deepEqual(T.levels.map((item) => item.level), LADDER.map((rung) => rung.level));
  assert.deepEqual(T.levels.map((item) => item.name), ['색에 나눠 주기', '큰 표', '될까요 안 될까요?', '두 배와 합', '다시 굴리기', '직접 만들기']);
  for (const entry of T.levels.filter((item) => !item.picture.blank)) assert.equal(checkBoard(generateBoard(entry.level, entry.picture.seed).board), null);
  // 3단계의 그림은 처음 만나는 안 되는 판이다
  assert.equal(solve(generateBoard(3, T.levels[2].picture.seed).board).possible, false);
  assert.deepEqual(Object.keys(T.home.ask).sort(), ['deal', 'maybe', 'reroll', 'table', 'twice']);
  assert.deepEqual(Object.keys(T.hints).sort(), ['deal', 'heads', 'made', 'maybe', 'reroll', 'sums', 'table', 'twice']);
  // 색은 여섯, 색마다 다른 표시(모양)가 있다
  assert.equal(T.colours.length, 6);
  assert.equal(new Set(T.marks).size, 6);
});

test('한 일과 사실만 말한다. 판정하는 말, 칭찬 낱말이 없다. 되는 판의 "불가능해요"에는 되는 판이라는 사실만 말한다', () => {
  assert.doesNotMatch(said, /틀렸|틀린|아니에요|땡|정답|아쉽|실수|실패|성공|잘했|훌륭|대단|최고|멋져|멋진|완벽|축하|천재|똑똑|굉장|맞아요|맞혔/);
  assert.doesNotMatch(own, /틀렸|틀린|아니에요|땡|아쉽|실패|잘했|훌륭|대단|최고|멋/);
  for (const key of ['possible-press', 'possible-press-untried']) assert.match(T.play[key], /^이 판은 공평하게 나눌 수 있어요\./);
  // 되는 판은 실제로 다 나눠야 끝난다. "불가능해요"로는 안 되는 판만 끝난다
  assert.match(code, /const correct = solution\.possible === false;/);
  assert.match(code, /if \(correct\) \{\s*frame\.finish\('solved'\);\s*return;\s*\}/);
  assert.match(code, /if \(isFair\(round\.board, after\)\) \{\s*arrive\(after\);/);
  // 다시 굴리기는 가장 적게 쓰거나 "여기까지 할래요"로만 끝난다. 그 밖에는 쓴 수를 말하고 더 적게 쓸 수 있을지 묻는다
  assert.match(code, /const fewest = k === solution\.fewest;/);
  assert.match(code, /if \(fewest\) \{\s*frame\.finish\('solved'\);\s*return;\s*\}/);
  assert.equal([...code.matchAll(/frame\.finish\(/g)].length, 4);
  assert.equal(fill(T.play['again-more'], { face: '다시 굴리는', k: 3 }), '다시 굴리는 칸 3개로 공평해졌어요. 더 적게 쓸 수 있을까요?');
  for (const text of Object.values(T.play)) assert.doesNotMatch(text, /가장 적게|이보다 적게/);
  assert.doesNotMatch(code + board, /Math\.random/);
  // 판 아래와 색 단추에는 칸 수만 적는다(몇 번 무르고 눌렀는지는 적지 않는다)
  for (const line of code.split('\n')) if (/textContent/.test(line)) assert.doesNotMatch(line, /undoCount|resetCount|wrongCount|strokeCount|impossibleCount|dealCount|manyCount|fewest/, line.trim());
  assert.match(visibleText(foot), /정한 칸\s+0\s+개, 모두\s+0\s+개/);
});

test('무르기와 처음으로 뒤에는 앞의 말을 덮는 한마디를 한다', () => {
  assert.equal(T.play.undo, '무르기 전 모습으로 돌아왔어요.');
  assert.equal(T.play.reset, '처음 모습으로 돌아왔어요.');
  assert.match(code, /frame\.say\(T\.play\.undo\);/);
  assert.match(code, /frame\.say\(T\.play\.reset\);/);
});

test('규칙 설명은 세 문장 안이다. 무엇을 굴리는지, 칸마다 색을 정한다는 것, 무엇을 같게 하는지 말한다', () => {
  const devices = [...Object.entries(T.devices).map(([key, text]) => (key === 'spin' ? fill(text, { n: 8 }) : text))];
  const picks = [T.rules.cells, T.rules['cells-again'], T.rules.sum, T.rules.heads];
  const goals = [T.rules.equal, T.rules.maybe, T.rules['ratio-two'], T.rules['ratio-many'], T.rules.again, T.rules['again-ratio']];
  for (const device of devices) for (const pick of picks) for (const goal of goals) assert.ok(sentenceCount(`${device} ${fill(pick, VALUES)} ${fill(goal, VALUES)}`) <= 3);
  assert.equal(`${T.devices.die} ${fill(T.rules.cells, { k: 4 })} ${T.rules.maybe}`, '주사위 하나를 굴려요. 나올 수 있는 칸마다 4가지 색 가운데 하나를 정해요. 색마다 칸의 수가 같게 나눌 수 있을까요?');
  assert.match(code, /const hasImpossible = \(round\) => \['maybe', 'twice', 'made'\]\.includes\(round\.mode\);/);
  const guides = [...html.matchAll(/<p class="rule">([^<]+)<\/p>/g)].map((match) => match[1]);
  assert.equal(guides.length, 105);
  const mine = guides[81];
  assert.ok(sentenceCount(mine) <= 3, mine);
  assert.match(mine, /^뽑는 것과 색의 수, 빨강의 몫을 고르면/);
  assert.match(mine, /어떤 규칙이든 공평하게 만들 수 있을까요\?$/);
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
      assert.doesNotMatch(hint, /때문|해야 해요|하면 돼요|늘 |\d|남는|돌아가며/, hint);
      assert.doesNotMatch(hint, NAMES, hint);
    }
  }
  // 더 작은 판이 늘 있는 큰 표에만 "더 작은 판"을 묻는다
  assert.equal(T.hints.table[0], '더 작은 판이라면 할 수 있을까요?');
  assert.match(code, /if \(round\.mode === 'twice' && board\.sums\) return T\.hints\[board\.device === 'dice' \? 'sums' : 'heads'\];/);
});

test('글의 빈칸({이름})은 정해진 이름만 쓰고, 채울 값이 모자라지 않는다', () => {
  const allowed = new Set(['k', 'f', 'n', 'no', 'total', 'level', 'tag', 'face']);
  for (const [path, text] of strings) {
    for (const [, name] of text.matchAll(/\{([^{}]*)\}/g)) assert.ok(allowed.has(name), `${path}: {${name}}`);
    assert.ok(fill(text, VALUES).length > 0, path);
  }
  assert.equal(fill(T.right.divide, { total: 6, k: 4, n: 2 }), '6칸을 4줄에 한 칸씩 돌아가며 놓으면 2칸이 남아요.');
  assert.equal(fill(T.right.big, { face: fill(T.bigFace.heads, { k: 1 }), n: 3, k: 2 }), '앞면이 1개인 칸이 3칸인데, 한 색이 받을 칸은 2칸이에요.');
  assert.equal(fill(T.right['fair-equal'], { total: 36, k: 4, n: 9 }), '36칸을 4가지 색에 9칸씩 나눠서 공평해요.');
});

test('화면 글에 영어 낱말과 보상 낱말이 없고, "~요"로 끝나는 말투다. 한 문장은 70자를 넘지 않는다', () => {
  for (const [path, text] of strings) assert.doesNotMatch(text.replace(/\{[^{}]*\}/g, ''), /[A-Za-z]/, `${path}: ${text}`);
  assert.doesNotMatch(own, /[A-Za-z]/);
  assert.doesNotMatch(own, /별|점수|순위|레벨|연속|배지/);
  assert.doesNotMatch(said, /점수|연속|배지|기록이에요/);
  const spoken = [...Object.values(T.home.ask), T.home.pick, T.side.open, ...Object.values(T.devices), ...Object.values(T.rules), ...Object.values(T.play), ...Object.values(T.hints).flat(), ...Object.values(T.right), T['brush-note'], T['share-note'], T['maybe-note'], ...Object.values(T.table), T.solution.possible, T.solution.again, T.solution.impossible, ...['intro', 'possible', 'again-needed', 'again-fix', 'few', 'changed', 'keep-not-yet'].map((key) => T.make[key]), ...Object.values(T.again).map((item) => item.many), ...T.why.map((slide) => slide.say)];
  for (const text of spoken) for (const sentence of sentences(fill(text, VALUES))) assert.match(sentence, /요[.?!]$/, sentence);
  for (const text of [...Object.values(T.status), T['deal-note'], T['many-note']]) assert.match(text, /요$/, text);
  // 판 아래의 한 줄은 줄이 바뀌지 않게 짧다(가운데 칸 476px, 18px 글자)
  for (const text of [...Object.values(T.status), T['deal-note'], T['many-note']]) assert.ok([...fill(text, { n: 12 })].length <= 26, text);
  for (const [key, text] of Object.entries(T.solution).filter(([name]) => name.endsWith('note'))) assert.match(text, /요$/, key);
  for (const item of T.why.flatMap((slide) => slide.figures)) assert.match(item.note, /요$/, item.note);
  for (const [path, text] of strings) for (const sentence of sentences(fill(text, VALUES))) assert.ok([...sentence].length <= 70, `${path}: ${sentence}`);
});

test('까닭과 이름은 "왜 그럴까?"와 끝난 판에서만 말하고, 이름(나누어떨어진다, 약수, 확률)은 그 끝 장에서만 꺼낸다. 도구는 될지 안 될지 말하지 않는다', () => {
  for (const [path, text] of strings) if (!path.startsWith(`why[${T.why.length - 1}]`)) assert.doesNotMatch(text, NAMES, path);
  assert.match(T.why.at(-1).say, /나누어떨어진다고/);
  assert.match(T.why.at(-1).say, /6의 약수예요\./);
  assert.match(T.why.at(-1).say, /확률도 같아요\.$/);
  assert.doesNotMatch(visibleText(html), /나누어떨어|돌아가며 놓으면/);
  // 다른 형식의 검사가 처음 화면 파일 전체에서 막는 낱말도 이 형식의 화면 글에는 없다(색의 이름, 칸의 이름은 대본에서 채운다)
  assert.doesNotMatch(own, /짝수|홀수|두 색|세 색|같은 색|다른 색|색마다|한 색|색이 다른|색을 하나씩|나머지|같게 만들|같아져|더하기|나눠 세기/);
  // 도구의 이름: 판에 그린 것이 무엇인지만 말한다. 다른 형식의 도구 이름이나 생각의 이름과 겹치지 않는다
  assert.deepEqual([T.tool.off, T.tool.on], ['한 칸씩 돌아가며 놓기', '돌아가며 놓기 끄기']);
  for (const name of readdirSync(resolve(ROOT, 'src/content')).filter((file) => file.endsWith('.json') && file !== 'fairrule.json')) {
    const other = JSON.parse(read(`src/content/${name}`));
    if (other.tool?.off) assert.notEqual(other.tool.off, T.tool.off, name);
    assert.ok(!JSON.stringify(other).includes('돌아가며 놓기'), name);
  }
  assert.equal(T['deal-note'], '점선 칸은 한 바퀴를 못 채운 칸이에요');
  // 처음 켜면 힌트 하나로 센다. 컴퓨터가 뽑아 보는 것은 실험이라 힌트로 세지 않는다
  assert.match(code, /hintsOpened: round\.hintsOpened \+ \(round\.dealShown \? 1 : 0\),/);
});

test('"왜 그럴까?": 막혔다 → 돌아가며 놓으면 남는다 → 남지 않아도 안 되는 판 → 다시 굴리기와 1,000번 → 이름. 그림 속의 수는 다른 방법으로 센 것과 같다', () => {
  assert.equal(T.why.length, 5);
  for (const slide of T.why) assert.ok(sentenceCount(slide.say) <= 3, slide.say);
  const boardOf = (item) => ({ device: item.device, shares: item.shares, sums: item.sums === true, reroll: item.reroll === true });
  const [first, second, third, fourth, fifth] = T.why;
  // 첫 장: 주사위 하나를 네 색에 모두 나눠 주면(색마다 한 칸 이상) 칸 수는 2, 2, 1, 1이거나 3, 1, 1, 1뿐이다
  assert.deepEqual([...bruteAll(6, [1, 1, 1, 1], false).multisets].sort(), ['2,2,1,1', '3,1,1,1']);
  assert.equal(bruteAll(6, [1, 1, 1, 1], false).possible, false);
  const counts = first.figures.map((item) => countsOf(boardOf(item), item.owners).counts.join(', '));
  assert.deepEqual(counts, ['2, 2, 1, 1', '3, 1, 1, 1']);
  first.figures.forEach((item, index) => assert.equal(item.note, `${counts[index].replaceAll(', ', '칸, ')}칸이에요`));
  // 둘째 장: 6칸을 네 줄에 돌아가며 놓으면 2칸이 남고, 36칸은 남지 않는다(하나씩 놓아 센다)
  const left = (total, parts) => {
    let rest = total;
    while (rest >= parts) rest -= parts;
    return rest;
  };
  assert.deepEqual(second.figures.map((item) => [item.total, item.parts, left(item.total, item.parts)]), [[6, 4, 2], [36, 4, 0]]);
  assert.match(second.say, /2칸이 남았어요\./);
  // 셋째 장: 동전 셋의 앞면 수로 네 색에. 8칸은 남김없이 돌아가지만 앞면이 1개인 칸이 3칸이라 안 된다
  const coins = boardOf(third.figures[0]);
  const outcomes = bruteOutcomes('coin3');
  assert.equal(outcomes.filter((faces) => bruteValue('coin3', faces) === 1).length, 3);
  assert.deepEqual(third.figures[0].pins, [1]);
  assert.equal(left(8, 4), 0);
  assert.equal(solve(coins).possible, false);
  assert.equal(solve(coins).reason.kind, 'big');
  assert.match(third.say, /^어, /);
  // 넷째 장: 5와 6을 다시 굴리면 공평하고, 컴퓨터가 1,000번 뽑은 수는 따로 만든 난수로 굴린 것과 같다
  const [again, bars] = fourth.figures;
  assert.ok(isFair(boardOf(again), again.owners));
  assert.deepEqual(again.owners.map((owner, cell) => (owner === AGAIN ? cell + 1 : null)).filter(Boolean), [5, 6]);
  const sim = bruteExperiment('die', bars.owners, 4, bars.n, bars.seed);
  assert.deepEqual(sim, { counts: [241, 265, 243, 251], again: 502 });
  assert.ok(fourth.say.includes(`네 색이 ${sim.counts.map((value) => `${value}번`).join(', ')} 뽑혔어요.`));
  assert.ok(fourth.say.includes(`다시 굴린 것은 ${sim.again}번이었어요.`));
  // 끝 장: 6을 남김없이 나누는 수는 1, 2, 3, 6(하나씩 해 본다). 그림의 두 나눔은 공평하다
  assert.deepEqual([1, 2, 3, 4, 5, 6].filter((parts) => left(6, parts) === 0), [1, 2, 3, 6]);
  assert.match(fifth.say, /1, 2, 3, 6은 6의 약수예요/);
  for (const item of fifth.figures) assert.ok(isFair(boardOf(item), item.owners), item.note);
  assert.match(first.say, /^선생님도 /);
});

test('풀이와 직접 만들기: 되는 판은 나눈 모습, 안 되는 판은 까닭, 직접 만든 판은 되는지와 다시 하는 칸이 몇 개면 되는지', () => {
  assert.equal(fill(T.make['again-fix'], { face: '다시 굴리는', k: 2 }), '다시 굴리는 칸 2개를 쓰면 공평해져요. 그렇게 나눈 모습을 판에 그려 두었어요.');
  assert.match(code, /const plain = solve\(\{ \.\.\.board, reroll: false \}\);\s*const again = solve\(\{ \.\.\.board, reroll: true \}\);/);
  assert.match(code, /if \(!draft \|\| checkBoard\(draft\) !== null \|\| cellCount\(draft\.device\) < shareTotal\(draft\.shares\)\) return null;/);
  assert.match(code, /if \(said\) frame\.talkers\.make\.say\(T\.make\.changed\);/);
  const make = part('id="make-fairrule"', 'id="make-pegjump"');
  for (const id of ['fairrule-make-devices', 'fairrule-make-spin-fewer', 'fairrule-make-spin-more', 'fairrule-make-k-fewer', 'fairrule-make-k-more', 'fairrule-make-shares', 'fairrule-make-again', 'fairrule-make-board', 'fairrule-make-solve', 'fairrule-make-result', 'fairrule-make-play']) assert.ok(make.includes(`id="${id}"`), id);
  assert.match(make, /id="fairrule-make-solve"[^>]*>선생님, 따져 보세요</);
  assert.match(make, /id="fairrule-make-play"[^>]*>내가 해 볼래요</);
  assert.match(code, /mode: custom \? 'made' : rungOf\(level\)\.mode,/);
  assert.match(code, /\n {4}madeBoard,\n/);
  assert.match(code, /bestOf: \(round\) => \(!isRecord\(round\) \|\| round\.best === null \? null : \{ value: -round\.best, name: fill\(T\.notebook\.best, \{ k: round\.best \}\) \}\),/);
  // 직접 만들기의 고르는 것: 주사위 하나를 네 색에서 시작한다. 여섯 색에 빨강 3배(8몫)는 주사위 하나로는 다시 하는 칸을 써도 안 된다
  assert.match(code, /const FIRST_DRAFT = \{ device: 'die', shares: \[1, 1, 1, 1\], sums: false, reroll: false \};/);
  assert.deepEqual(solve({ device: 'die', shares: [3, 1, 1, 1, 1, 1], sums: false, reroll: true }).reason, { kind: 'few' });
  assert.equal(Object.keys(T.deviceNames).length, 6);
});

test('index.html: 이 형식의 카드, 판, 판 아래, 오른쪽 칸, 도구, 직접 만들기가 있다. 틀에 이어져 있다', () => {
  for (const id of ['fairrule-title', 'home-fairrule-sample', 'home-fairrule-ask', 'home-fairrule-play', 'home-fairrule-pick', 'home-fairrule-make', 'home-fairrule-blank', 'fairrule-board', 'fairrule-count', 'fairrule-status', 'fairrule-given', 'fairrule-total', 'fairrule-again', 'fairrule-best', 'fairrule-note', 'fairrule-pad', 'fairrule-pick', 'fairrule-brushes', 'fairrule-stop', 'fairrule-maybe', 'fairrule-impossible', 'fairrule-deal', 'fairrule-many', 'make-fairrule']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(part('id="fairrule-title"', '</section>'), /<h2 id="fairrule-title">공평한 규칙 만들기<\/h2>/);
  assert.ok(visibleText(part('id="fairrule-title"', '</section>')).includes(T.home.ask.deal));
  assert.match(part('id="make-menu"', 'id="picker"'), /id="home-fairrule-make" class="menu-item"/);
  assert.match(pad, /id="fairrule-impossible"[^>]*>불가능해요</);
  assert.match(pad, /id="fairrule-stop"[^>]*hidden>여기까지 할래요</);
  // 도구 단추의 글은 대본에서 받는다
  assert.match(part('id="fairrule-deal"', 'id="why"'), /id="fairrule-deal" class="btn wide" type="button" aria-pressed="false" hidden><\/button>/);
  // 카드는 두 색 칠하기 다음이다
  assert.ok(html.indexOf('id="twocolor-title"') < html.indexOf('id="fairrule-title"'));
  assert.ok(html.indexOf('id="fairrule-title"') < html.indexOf('id="make-title"'));
  // 틀이 형식을 안다(두 색 칠하기 다음)
  assert.match(read('src/main.js'), /twocolor: createTwocolor\(frame\), fairrule: createFairrule\(frame\), /);
  assert.match(read('src/check-main.js'), /\['fairrule', '공평한 규칙 만들기'\]/);
  assert.match(read('src/core/smaller.js'), /twocolor: smallerTwocolor, fairrule: smallerFairrule, /);
  assert.match(code, /smaller: \(round, turn\) => smallerFairrule\(\{ mode: round\.mode, board: round\.board \}, turn\),/);
  assert.doesNotMatch(code, /log\.allRecords\(\)/);
  assert.match(code, /ruleAside: true,/);
  assert.match(code, /\$\('undo'\)\.hidden = false;\s*\$\('reset'\)\.hidden = false;/);
  assert.doesNotMatch(board + code, /setInterval|setTimeout|requestAnimationFrame/);
  // 그림 이름은 fa-로 시작하고, 다른 형식의 이름과 겹치지 않는다(주사위 눈과 동전은 공정한 게임일까의 그림을 그대로 쓴다)
  for (const name of new Set([...board.matchAll(/'(fa-[\w-]+)/g)].map((match) => match[1]))) assert.ok(name.startsWith('fa-'));
  assert.match(board, /import \{ coinFace, dieFace \} from '\.\/fair-board\.js';/);
  const before = read('src/app.css').replace(/\/\* ---- 공평한 규칙 만들기[\s\S]*$/, '');
  assert.doesNotMatch(before, /\.fa-|#fairrule-|#make-fairrule/);
  assert.doesNotMatch(read('src/app.css').replace(/^[\s\S]*\/\* ---- 뛰어넘어 없애기/, ''), /\.fa-|#fairrule-|#make-fairrule/);
});

test('화면: 누르는 칸이 가장 큰 표(주사위 두 번 36칸)에서도 1180×820 화면에서 44픽셀을 넘고, 표와 옆 그림이 가운데 칸에 들어간다. 색은 표시로도 다르다', async () => {
  const { SIZES } = await import('../src/ui/fairrule-board.js');
  const grid = css.match(/\n\.play-grid \{([^}]*)\}/)[1];
  const [, left, right] = grid.match(/grid-template-columns:\s*(\d+)px minmax\(0, 1fr\) (\d+)px/);
  const [, gap] = grid.match(/gap:\s*(\d+)px/);
  const [, outer] = grid.match(/padding:\s*(\d+)px/);
  // 가운데 칸: 화면 폭 − 바깥 여백 − 양옆 칸 − 사이 − 가운데 칸의 안쪽 여백(14px씩)과 테두리 − 판 자리의 여백(8px씩)
  const middle = 1180 - 2 * Number(outer) - Number(left) - Number(right) - 2 * Number(gap) - 2 * 14 - 2 - 2 * 8;
  const dice = css.match(/\n\.fa-table\.grid\.dice \{([^}]*)\}/)[1];
  const cw = Number(dice.match(/--cw:\s*(\d+)px/)[1]);
  const ch = Number(dice.match(/--ch:\s*(\d+)px/)[1]);
  const head = Number(dice.match(/--head:\s*(\d+)px/)[1]);
  const tableGap = Number(css.match(/\n\.fa-table\.grid \{[^}]*gap:\s*(\d+)px/)[1]);
  assert.ok(cw >= 44 && ch >= 44, `${cw}×${ch}`);
  assert.equal(cw, SIZES.dice.w);
  // 표(머리 칸과 여섯 칸)와 옆 그림(막대 140px), 그 사이(12px)가 가운데 칸에 들어간다
  const bars = Number(css.match(/\n\.fa-bars \{[^}]*width:\s*(\d+)px/)[1]);
  assert.ok(head + 6 * cw + 6 * tableGap + 12 + bars <= middle, `${head + 6 * cw + 6 * tableGap + 12 + bars} > ${middle}`);
  // 판 자리의 높이(화면에서 잰 값은 420px쯤)에 표가 들어간다
  assert.ok(head + 6 * ch + 6 * tableGap <= 370);
  for (const key of ['row', 'list', 'coin2', 'coindie']) assert.ok(SIZES[key].w >= 44 && SIZES[key].h >= 44, key);
  // 돌림판: 열 칸이어도 표시를 놓는 반지름에서 부채꼴의 폭이 44픽셀을 넘는다
  assert.ok((2 * Math.PI * SIZES.spinMark * (SIZES.spin / 200)) / 10 >= 44);
  assert.match(css, /\.fa-spin \{[^}]*width:\s*280px/);
  // 색만으로 알리지 않는다: 색마다 표시의 모양이 다르고, 다시 하는 칸은 빗금과 고리 화살표다
  for (const shape of ["svgOf('circle', { cx: 10, cy: 10, r: 7.2 })", "svgOf('polygon', { points: '10,2.2 18.2,17 1.8,17' })", "svgOf('rect', { x: 3, y: 3, width: 14, height: 14 })"]) assert.ok(board.includes(shape), shape);
  assert.match(css, /\.fa-cell\.fa-again,\s*\.btn\.fa-brush\.fa-again \{[^}]*repeating-linear-gradient/);
  assert.match(css, /\.fa-token\.left \{[^}]*dashed/);
  assert.match(css, /\.fa-cell\.fa-pin \{[^}]*dashed/);
});

/** 끝까지 한 판의 기록 하나 */
function finished(more = {}) {
  return { kind: 'round', id: `r-${more.id ?? 1}`, format: 'fairrule', level: 1, seed: 1, custom: false, mode: 'deal', outcome: 'solved', hintsOpened: 0, answers: [{ t: 10, answer: 'fair', correct: true, guess: null }], wrongCount: 0, strokeCount: 2, seconds: 30, solution: { possible: true, total: 6, parts: 2, reason: null, fewest: 0 }, ...more };
}

test('수준 맞추기 값은 임시값이고, 처음 보여 줄 단계는 1단계다. "왜 그럴까?"는 안 되는 판을 한 번 끝까지 만난 뒤에 열린다', () => {
  const tuning = tuningFor('fairrule');
  assert.equal(tuning.startLevel, 1);
  assert.equal(tuning.bottomLevel, 1);
  assert.equal(tuning.topLevel, 5);
  assert.equal(tuning.hintCount, 2);
  assert.equal(tuning.whyAfter, undefined);
  assert.equal(tuning.fastWin, undefined);
  assert.equal(tuning.fastSolo, undefined);
  assert.match(read('src/core/level.js'), /공평한 규칙 만들기\(모두 임시\)/);
  assert.deepEqual(recommend([], 'fairrule'), { level: 1, small: false, offerHarder: false, harderLevel: null, reason: 'start' });
  assert.deepEqual(recommend([finished({ id: 1 }), finished({ id: 2 })], 'fairrule'), { level: 1, small: false, offerHarder: true, harderLevel: 2, reason: 'fast' });
  assert.equal(recommend([finished({ id: 1 }), finished({ id: 2, wrongCount: 1 })], 'fairrule').offerHarder, false);
  assert.equal(whyUnlocked([finished()], 'fairrule'), false);
  const met = finished({ id: 3, level: 3, seed: 2, mode: 'maybe', answers: [{ t: 10, answer: 'impossible', correct: true, guess: null }], solution: { possible: false, total: 6, parts: 4, reason: { kind: 'divide', left: 2 }, fewest: null } });
  assert.equal(whyUnlocked([met], 'fairrule'), true);
  assert.equal(whyUnlocked([{ ...met, side: true }], 'fairrule'), false);
  assert.match(code, /round\.wrongCount \+= 1;/);
  assert.match(code, /solution: \{ possible: solution\.possible, total: solution\.total, parts: solution\.parts, reason: solution\.reason, fewest: solution\.fewest \},/);
});
