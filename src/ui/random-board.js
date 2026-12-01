// 아무렇게나 누르기의 그림을 그린다: 면의 그림(해와 달, 동전의 앞과 뒤), 같은 면 묶음마다 테두리를 두른 줄,
// 누르기 판(컴퓨터의 가려 둔 짐작과 방금 짐작, 누른 줄, 끝난 뒤 견주는 동전 줄), 진짜 동전 찾기 판(두 줄),
// 던지기 판(던진 줄 또는 1,000번 해 본 막대), 컴퓨터의 공책(표), 작은 그림(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록), 종이의 그림 카드.
// 글자는 형식(src/formats/random.js)이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다.
// 색만으로 알리지 않는다: 해는 빛살이 있는 동그라미, 달은 초승달이다. 동전은 가운데에 글자(앞, 뒤)를 적는다.
//   컴퓨터가 맞힌 곳은 그 면 아래의 굵은 밑줄이다. 같은 면 묶음은 테두리로 두르고 세 번 이상이면 그 수를 적는다.
//   가장 길게 이어진 묶음은 굵은 금빛 테두리, 고른 막대와 방금 던진 막대는 굵은 점선 테두리와 글이 붙는다.
import { runsOf } from '../core/random.js';

const NS = 'http://www.w3.org/2000/svg';

function make(tag, attrs = {}, className = '') {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (className) node.setAttribute('class', className);
  return node;
}

function el(tag, className = '', text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}

/**
 * 면 하나의 그림.
 * @param {'press'|'coin'} kind 누르기(해와 달)인가 동전(앞과 뒤)인가
 * @param {number} face 0 | 1
 * @param {string} letter 동전에 적을 글자
 */
export function faceIcon(kind, face, letter = '') {
  const svg = make('svg', { viewBox: '0 0 40 40', 'aria-hidden': 'true' }, `rd-icon ${kind}-${face}`);
  if (kind === 'coin') {
    svg.append(make('circle', { cx: 20, cy: 20, r: 17 }, `rd-coin rd-coin-${face}`));
    const text = make('text', { x: 20, y: 21, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, 'rd-coin-letter');
    text.textContent = letter;
    svg.append(text);
    return svg;
  }
  if (face === 0) {
    for (let ray = 0; ray < 8; ray++) {
      const angle = (ray * Math.PI) / 4;
      svg.append(make('line', { x1: 20 + 12 * Math.cos(angle), y1: 20 + 12 * Math.sin(angle), x2: 20 + 18 * Math.cos(angle), y2: 20 + 18 * Math.sin(angle) }, 'rd-ray'));
    }
    svg.append(make('circle', { cx: 20, cy: 20, r: 9 }, 'rd-sun'));
    return svg;
  }
  svg.append(make('path', { d: 'M25 4 A16 16 0 1 0 25 36 A22 22 0 0 1 25 4 Z' }, 'rd-moon'));
  return svg;
}

/**
 * 면의 줄: 같은 면 묶음마다 테두리를 두른다.
 * @param {object} view seq, kind('press' | 'coin'), letters(동전 글자 둘), hits(맞힌 곳, 없으면 null), top(가장 긴 묶음에 금빛 테두리),
 *   size('big' | 'mid' | 'small'), markLabel(index, face, hit), runLabel(face, length), label(줄 전체를 읽어 주는 글)
 */
export function rowNode(view) {
  const box = el('div', `rd-row ${view.size ?? 'mid'}`);
  box.setAttribute('role', 'list');
  if (view.label) box.setAttribute('aria-label', view.label);
  const runs = runsOf(view.seq);
  const most = runs.reduce((best, run) => Math.max(best, run.length), 0);
  for (const run of runs) {
    const chip = el('span', `rd-run${view.top && run.length === most && most >= 2 ? ' longest' : ''}`);
    chip.setAttribute('role', 'listitem');
    if (view.runLabel) chip.setAttribute('aria-label', view.runLabel(run.face, run.length));
    const marks = el('span', 'rd-run-marks');
    for (let index = run.start; index < run.start + run.length; index++) {
      const hit = Boolean(view.hits && view.hits[index]);
      const mark = el('span', `rd-mark${hit ? ' hit' : ''}`);
      if (view.markLabel) mark.setAttribute('title', view.markLabel(index, run.face, hit));
      mark.append(faceIcon(view.kind, run.face, view.letters?.[run.face] ?? ''));
      marks.append(mark);
    }
    chip.append(marks);
    if (run.length >= 3) chip.append(el('span', 'rd-run-n', String(run.length)));
    box.append(chip);
  }
  return box;
}

/**
 * 누르기 판.
 * @param {object} view guessTitle({next, last}), next({text}) 또는 null(다 눌렀으면), last({face, word, hit}) 또는 null, empty(방금 짐작이 없을 때의 글),
 *   mine({title, row}) 누른 줄, coin({title, line, row}) 끝난 뒤 견주는 동전 줄 또는 null(있으면 짐작 카드를 그리지 않는다), label
 */
export function drawPress(root, view) {
  const board = el('div', 'rd-board press');
  board.setAttribute('aria-label', view.label);
  const line = el('div', 'rd-guess-line');
  const last = el('div', `rd-guess-card last${view.last ? (view.last.hit ? ' hit' : ' miss') : ' blank'}`);
  last.append(el('span', 'rd-guess-title', view.guessTitle.last));
  if (view.last) {
    const icon = el('span', 'rd-guess-icon');
    icon.append(faceIcon('press', view.last.face));
    last.append(icon, el('strong', 'rd-guess-word', view.last.word));
  } else last.append(el('span', 'rd-guess-empty', view.empty));
  line.append(last);
  if (view.next) {
    const next = el('div', 'rd-guess-card next');
    const lid = el('span', 'rd-guess-lid', '?');
    lid.setAttribute('aria-hidden', 'true');
    next.append(el('span', 'rd-guess-title', view.guessTitle.next), lid, el('span', 'rd-guess-covered', view.next.text));
    line.append(next);
  }
  // 끝난 뒤(coin이 있으면)에는 짐작 카드를 접고 두 줄을 크게 보인다
  if (!view.coin) board.append(line);
  const mine = el('div', 'rd-row-box');
  mine.append(el('h3', 'rd-row-title', view.mine.title), rowNode(view.mine.row));
  board.append(mine);
  if (view.coin) {
    const coin = el('div', 'rd-row-box real');
    coin.append(el('h3', 'rd-row-title', view.coin.title), rowNode(view.coin.row), el('p', 'rd-row-line', view.coin.line));
    board.append(coin);
  }
  root.replaceChildren(board);
}

/**
 * 진짜 동전 찾기 판: 두 줄. 고른 뒤에는 줄마다 무엇인지와 가장 길게 이어진 수, 바뀐 수를 적는다.
 * @param {object} view rows [{title, tag(고른 뒤의 이름 또는 ''), facts(글 줄들), row(rowNode의 값), picked, coin}], label
 */
export function drawPick(root, view) {
  const board = el('div', 'rd-board pick');
  board.setAttribute('aria-label', view.label);
  for (const item of view.rows) {
    const box = el('div', `rd-row-box${item.picked ? ' picked' : ''}${item.coin ? ' real' : ''}`);
    const head = el('div', 'rd-row-head');
    head.append(el('h3', 'rd-row-title', item.title));
    if (item.tag) head.append(el('strong', 'rd-row-tag', item.tag));
    box.append(head, rowNode(item.row));
    if (item.facts.length > 0) {
      const facts = el('p', 'rd-row-line');
      facts.textContent = item.facts.join(' · ');
      box.append(facts);
    }
    board.append(box);
  }
  root.replaceChildren(board);
}

/**
 * 막대(1,000번 해 본 것, 또는 1,000번에 몇 번쯤인지 셈한 것): 줄마다 이름, 막대, 수. 고른 것과 방금 던진 것에는 글이 붙는다.
 * @param {object} view rows [{label, value, valueLabel, tags: string[]}], caption, label
 */
export function barsNode(view) {
  const box = el('div', 'rd-bars');
  if (view.label) box.setAttribute('aria-label', view.label);
  if (view.caption) box.append(el('p', 'rd-caption', view.caption));
  const most = Math.max(1, ...view.rows.map((row) => row.value));
  for (const row of view.rows) {
    const line = el('div', `rd-bar-line${row.tags.length > 0 ? ' marked' : ''}`);
    const bar = el('span', 'rd-bar');
    const fill = el('span', 'rd-bar-fill');
    fill.style.width = `${(100 * row.value) / most}%`;
    bar.append(fill);
    line.append(el('span', 'rd-bar-name', row.label), bar, el('strong', 'rd-bar-n', row.valueLabel));
    if (row.tags.length > 0) {
      const tags = el('span', 'rd-bar-tags');
      for (const tag of row.tags) tags.append(el('span', 'rd-bar-tag', tag));
      line.append(tags);
    }
    box.append(line);
  }
  return box;
}

/**
 * 던지기 판: 아직 안 던졌으면 기다리는 글, 던졌으면 동전 줄, 1,000번 해 봤으면 막대.
 * @param {object} view wait(글) | row(rowNode의 값) | bars(barsNode의 값), title, label
 */
export function drawRuns(root, view) {
  const board = el('div', 'rd-board runs');
  board.setAttribute('aria-label', view.label);
  if (view.bars) board.append(barsNode(view.bars));
  else if (view.row) {
    const box = el('div', 'rd-row-box');
    box.append(el('h3', 'rd-row-title', view.title), rowNode(view.row));
    board.append(box);
  } else {
    const wait = el('div', 'rd-wait');
    wait.append(faceIcon('coin', 0, view.letters[0]), faceIcon('coin', 1, view.letters[1]), el('p', 'rd-caption', view.wait));
    board.append(wait);
  }
  root.replaceChildren(board);
}

/**
 * 컴퓨터의 공책: 세 번의 묶음 여덟 가지마다 그다음에 해와 달이 몇 번 나왔는지. 지금(마지막 세 번)의 줄에는 굵은 테두리와 "지금" 글.
 * @param {object} view table(8줄의 [해, 달]), now(지금 줄의 번호 또는 null), nowText, count(n → 글), rowLabel(번호, [해, 달]), label
 */
export function bookNode(view) {
  const table = el('div', 'rd-book');
  table.setAttribute('role', 'table');
  if (view.label) table.setAttribute('aria-label', view.label);
  for (let pattern = 0; pattern < 8; pattern++) {
    const [sun, moon] = view.table[pattern];
    const row = el('div', `rd-book-row${pattern === view.now ? ' now' : ''}`);
    row.setAttribute('role', 'row');
    row.setAttribute('aria-label', view.rowLabel(pattern, view.table[pattern]));
    const marks = el('span', 'rd-book-marks');
    for (const face of [(pattern >> 2) & 1, (pattern >> 1) & 1, pattern & 1]) marks.append(faceIcon('press', face));
    const counts = el('span', 'rd-book-counts');
    for (const [face, value] of [
      [0, sun],
      [1, moon],
    ]) {
      const cell = el('span', `rd-book-count${value > 0 ? '' : ' zero'}`);
      cell.append(faceIcon('press', face), el('strong', '', view.count(value)));
      counts.append(cell);
    }
    row.append(marks, el('span', 'rd-book-arrow', '→'), counts);
    if (pattern === view.now) row.append(el('span', 'rd-book-now', view.nowText));
    table.append(row);
  }
  return table;
}

/**
 * 작은 그림: 해와 달 단추 둘이나 면의 줄 몇 개. 그림 안에 글자는 동전 글자뿐이다.
 * @param {object} view kind('press' | 'coin'), rows(면의 줄들. 비어 있으면 두 면을 크게), letters
 */
export function drawMini(root, view) {
  const box = el('div', 'rd-mini');
  if (view.rows.length === 0 || view.rows.every((row) => row.length === 0)) {
    const pair = el('div', 'rd-mini-pair');
    pair.append(faceIcon(view.kind, 0, view.letters?.[0] ?? ''), faceIcon(view.kind, 1, view.letters?.[1] ?? ''));
    box.append(pair);
  } else {
    for (const row of view.rows) {
      const line = el('div', 'rd-mini-row');
      for (const face of row) line.append(faceIcon(view.kind, face, view.letters?.[face] ?? ''));
      box.append(line);
    }
  }
  root.replaceChildren(box);
}

/** 그림 카드: 그림 하나와 그 아래 한 줄(풀이, "왜 그럴까?") */
export function card(node, note = '', { big = false } = {}) {
  const box = el('div', big ? 'rd-card big' : 'rd-card');
  box.append(node);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}
