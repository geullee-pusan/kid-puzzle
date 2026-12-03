// 끝자리의 되풀이의 판을 그린다: 물음, 곱해 가는 칸의 줄(곱한 횟수, 줄마다의 끝자리나 요일, 아직 적지 않은 칸은 점선 칸), 마디 괄호(도구),
// 지금까지 곱한 수(네 자리씩 끊고 밑에 만, 억, 조. 길면 숫자의 개수), 고른 뒤에는 사실들과 물은 칸까지 마디로 늘어놓은 그림.
// 작은 그림(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록)과 종이("왜 그럴까?", 풀이)의 그림 카드도 여기서 그린다.
// 색만으로 알리지 않는다: 적지 않은 칸은 점선, 물은 칸은 겹 테두리와 물음표, 덜 찬 마디는 점선 괄호다.
// 판에는 누르는 것이 없다(누르는 단추는 오른쪽 칸에 있다). 글자는 형식(src/formats/lastdigit.js)이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다.

const NS = 'http://www.w3.org/2000/svg';

function el(tag, className = '', text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}

function svgOf(tag, attrs = {}, className = '') {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (className) node.setAttribute('class', className);
  return node;
}

/**
 * 곱해 가는 칸의 줄.
 * @param {object} view { label, head: {label, cells: [글]}, rows: [{label, cells: [글 | null]}], marks: [{period, lead, full, part} | null], target: 칸 번호(1부터) | null }
 */
export function stripNode(view) {
  const count = view.head.cells.length;
  // 칸이 좁아지지 않게 "곱한 횟수"는 줄 위에 한 줄로 적고, 줄의 맨 앞 칸에는 줄의 이름(곱하는 수나 요일)만 둔다
  const wrap = el('div', 'ld-strip-box');
  wrap.setAttribute('role', 'group');
  if (view.label) wrap.setAttribute('aria-label', view.label);
  wrap.append(el('p', 'ld-strip-caption', view.head.label));
  const box = el('div', 'ld-strip');
  box.style.setProperty('--cols', String(count));
  box.append(el('span', 'ld-head-label', ''));
  view.head.cells.forEach((text) => box.append(el('span', 'ld-head', text)));
  view.rows.forEach((row, index) => {
    box.append(el('span', 'ld-row-label', row.label));
    row.cells.forEach((text, at) => {
      const cell = el('span', text === null ? 'ld-cell empty' : `ld-cell${row.week ? ' day' : ''}`, text === null ? '' : text);
      if (view.target === at + 1) cell.classList.add('target');
      box.append(cell);
    });
    // 마디 괄호: 다 찬 마디는 실선, 덜 찬 마디는 점선
    const marks = view.marks?.[index];
    if (marks) {
      const line = el('span', 'ld-mark-row');
      line.style.gridColumn = `2 / span ${count}`;
      line.style.setProperty('--cols', String(count));
      for (let block = 0; block * marks.period + marks.lead < count; block++) {
        const from = marks.lead + block * marks.period + 1;
        const to = Math.min(count, from + marks.period - 1);
        const shown = row.cells.slice(from - 1, to).filter((text) => text !== null).length;
        if (shown === 0) break;
        const mark = el('span', shown === marks.period ? 'ld-mark' : 'ld-mark part');
        mark.style.gridColumn = `${from} / span ${shown}`;
        line.append(mark);
      }
      box.append(line);
    }
  });
  wrap.append(box);
  return wrap;
}

/** 지금까지 곱한 수: 이름 한 줄과 수(네 자리 덩어리, 밑에 만, 억, 조) 또는 숫자의 개수 */
export function numberNode(view) {
  const box = el('div', 'ld-now');
  box.append(el('p', 'ld-now-label', view.label));
  if (view.groups) {
    const number = el('div', 'ld-number');
    for (const group of view.groups) {
      const chunk = el('span', 'ld-chunk');
      chunk.append(el('span', 'ld-digits', group.text), el('span', 'ld-unit', group.unit || ' '));
      number.append(chunk);
    }
    box.append(number);
  } else {
    box.append(el('p', 'ld-long', view.long));
  }
  return box;
}

/**
 * 물은 칸까지 마디로 늘어놓은 그림. 줄마다 마디 하나: 칸 범위와 값들. 건너뛴 마디는 한 줄로 적는다. 물은 칸은 겹 테두리.
 * @param {object} view { label, rows: [{kind: 'block' | 'part' | 'skip', range, values, text}], targetLabel }
 */
export function layoutNode(view) {
  const box = el('div', 'ld-layout');
  box.setAttribute('role', 'group');
  if (view.label) {
    box.setAttribute('aria-label', view.label);
    box.append(el('p', 'ld-layout-label', view.label));
  }
  const width = Math.max(...view.rows.filter((row) => row.values).map((row) => row.values.length), 1);
  view.rows.forEach((row, index) => {
    const line = el('div', `ld-block ${row.kind}`);
    line.style.setProperty('--cols', String(width));
    if (row.kind === 'skip') {
      line.append(el('span', 'ld-skip', row.text));
    } else {
      line.append(el('span', 'ld-range', row.range));
      row.values.forEach((text, at) => {
        const cell = el('span', 'ld-cell', text);
        if (index === view.rows.length - 1 && at === row.values.length - 1) {
          cell.classList.add('target');
          if (view.targetLabel) cell.setAttribute('aria-label', `${view.targetLabel} ${text}`);
        }
        line.append(cell);
      });
    }
    box.append(line);
  });
  return box;
}

/** 앞자리와 끝자리를 나누어 곱하기: 세 줄(앞자리의 곱, 끝자리의 곱, 다 곱한 수). 끝자리는 겹 테두리 */
export function splitNode(view) {
  const box = el('div', 'ld-split');
  for (const line of view.lines) {
    const row = el('p', 'ld-split-row');
    for (const part of line) row.append(part.last ? el('span', 'ld-split-last', part.text) : document.createTextNode(part.text));
    box.append(row);
  }
  return box;
}

/** 끝 장의 적는 꼴: 곱하는 수와 그 위에 작게 적은 횟수, 그리고 한 마디(물은 칸은 겹 테두리) */
export function powerNode(view) {
  const box = el('div', 'ld-power');
  const sign = el('p', 'ld-power-sign');
  sign.append(document.createTextNode(view.base), el('sup', 'ld-power-times', view.times));
  box.append(sign, layoutNode(view.layout));
  return box;
}

/**
 * 판을 그린다.
 * @param {object} view { label, small, question, strip(stripNode의 값), marksNotes: [글], numbers: [numberNode의 값], played: {picked, facts, layouts} | null }
 */
export function drawBoard(root, view) {
  root.className = view.small ? 'ld-board small' : 'ld-board';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', view.label);
  const parts = [];
  const ask = el('section', 'ld-card');
  ask.append(el('p', 'ld-question', view.question));
  parts.push(ask);
  const work = el('section', 'ld-card ld-work');
  work.append(stripNode(view.strip));
  if (view.markNotes?.length) {
    const notes = el('ul', 'ld-mark-notes');
    for (const note of view.markNotes) notes.append(el('li', '', note));
    work.append(notes);
  }
  const numbers = el('div', 'ld-nows');
  for (const number of view.numbers) numbers.append(numberNode(number));
  work.append(numbers);
  parts.push(work);
  if (view.played) {
    const played = el('section', 'ld-card ld-played');
    if (view.played.picked) played.append(el('p', 'ld-picked', view.played.picked));
    const facts = el('ul', 'ld-facts');
    for (const fact of view.played.facts) facts.append(el('li', '', fact));
    played.append(facts);
    const row = el('div', 'ld-layouts');
    for (const layout of view.played.layouts) row.append(layoutNode(layout));
    played.append(row);
    parts.push(played);
  }
  root.replaceChildren(...parts);
}

/**
 * 작은 그림. 네모 칸 넷: 앞의 세 칸에 끝자리(또는 요일), 넷째 칸은 물음표. 두 수를 더하는 판은 두 줄이다. 빈 판은 물음표뿐이다.
 * 칸을 적은 만큼(하던 판) 앞에서부터 채운다.
 * @param {object} view { rows: [[글, 글, 글, null]] | null(빈 판) }
 */
export function drawMini(root, view) {
  root.className = 'ld-mini-box';
  const rows = view.rows ?? [[null, null, null, null]];
  const height = rows.length === 1 ? 50 : 98;
  const svg = svgOf('svg', { viewBox: `0 0 200 ${height}`, 'aria-hidden': 'true' }, 'ld-mini');
  const size = 38;
  const gap = 8;
  const left = (200 - 4 * size - 3 * gap) / 2;
  rows.forEach((row, line) => {
    const y = 6 + line * (size + 10);
    for (let at = 0; at < 4; at++) {
      const x = left + at * (size + gap);
      const text = row[at] ?? null;
      const last = at === 3;
      svg.append(svgOf('rect', { x, y, width: size, height: size, rx: 6 }, `ld-mini-cell${last ? ' ask' : ''}${text === null && !last ? ' empty' : ''}`));
      const label = svgOf('text', { x: x + size / 2, y: y + size / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 22 }, 'ld-mini-text');
      label.textContent = last ? (text ?? '?') : (text ?? '');
      svg.append(label);
    }
  });
  root.replaceChildren(svg);
}

/** 그림 카드: 그림들과 그 아래 한 줄("왜 그럴까?", 풀이) */
export function card(nodes, note = '') {
  const box = el('div', 'ld-sheet-card');
  box.append(...nodes);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}
