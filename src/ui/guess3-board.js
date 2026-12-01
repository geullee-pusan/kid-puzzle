// 세 자리 맞히기의 판을 그린다: 숫자 카드의 줄, 적힌 줄의 표, 숫자 지우기 판, 숨은 줄을 넣는 칸, 물을 줄, 작은 그림.
// 누를 수 있는 판과 보기만 하는 그림을 같은 모양으로 그린다. 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다).
// 색만으로 알리지 않는다.
//   맞는 자리 수는 글로 적는다. 견줘 볼 줄은 두꺼운 테두리와 글자 표시, 넣은 줄에서 같은 자리에 같은 숫자인 카드는 두 겹 테두리와 아래 점.
//   지우기 판에서 지운 숫자는 빗금과 점선 테두리, 고른 자리와 고른 물을 줄은 굵은 테두리다.

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * 숫자 카드의 줄.
 * @param {string|string[]} row 카드마다의 글자(빈 카드는 '')
 * @param {{ rings?: number[], small?: boolean }} options rings: 두 겹 테두리로 짚을 자리들
 */
export function cardsOf(row, { rings = [], small = false } = {}) {
  const box = el('span', `g3-cards${small ? ' small' : ''}`);
  [...row].forEach((ch, at) => {
    const card = el('span', 'g3-card', ch);
    if (ch === '') card.classList.add('empty');
    if (rings.includes(at)) card.classList.add('same');
    box.append(card);
  });
  return box;
}

/**
 * 적힌 줄의 표.
 * @param {HTMLElement} root 그릴 자리(안의 것을 모두 바꾼다)
 * @param {object} view
 *   rows   줄들 { kind, no, guess, say, rings, left, flag }
 *            kind  ''(적힌 줄) | 'asked'(물은 줄) | 'flagged'(견줘 볼 줄) | 'mine'(넣은 줄) | 'answer'(숨은 줄) | 'start'(처음 수만 적는 줄)
 *   label  표 전체를 읽어 줄 이름
 *   small  작은 그림으로 그린다
 *   follow 그린 뒤 견줘 볼 줄(없으면 맨 아래 줄)이 보이게 한다
 */
export function drawTable(root, view) {
  const { rows, small = false, follow = false } = view;
  root.className = `g3-table${small ? ' small' : ''}`;
  if (view.label) {
    root.setAttribute('role', 'list');
    root.setAttribute('aria-label', view.label);
  }
  let focus = null;
  const items = rows.map((row) => {
    const line = el('div', `g3-row${row.kind ? ` row-${row.kind}` : ''}`);
    if (view.label) line.setAttribute('role', 'listitem');
    const no = el('span', 'g3-no', row.no ?? '');
    if (row.flag) no.append(el('span', 'g3-flag', row.flag));
    line.append(no);
    line.append(row.guess ? cardsOf(row.guess, { rings: row.rings ?? [], small }) : el('span', 'g3-cards'));
    line.append(el('span', 'g3-say', row.say ?? ''));
    if (row.left !== undefined) line.append(el('span', 'g3-left', row.left));
    if (row.kind === 'flagged') focus = line;
    return line;
  });
  root.replaceChildren(...items);
  if (follow) (focus ?? items.at(-1))?.scrollIntoView?.({ block: 'nearest' });
}

/**
 * 숫자 지우기 판: 자리마다 한 줄, 숫자마다 한 칸. 아이가 지운 숫자에 빗금을 긋는다(판은 스스로 지우지 않는다).
 * @param {HTMLElement} root
 * @param {object} view
 *   places, digits  자리 수와 숫자
 *   crossed         자리마다 지운 숫자들(글)
 *   names           자리의 이름들
 *   label           (자리, 숫자, 지웠는가) → 읽어 줄 이름(누를 수 있는 판에서만)
 *   title           판 전체를 읽어 줄 이름
 *   onTap           (자리, 숫자) → 칸을 눌렀을 때. 없으면 누를 수 없다
 *   small           작은 그림으로 그린다
 */
export function drawNotes(root, view) {
  const { places, digits, crossed, names, small = false } = view;
  const live = Boolean(view.onTap);
  root.className = `g3-notes${small ? ' small' : ''}${live ? ' live' : ''}`;
  root.style.setProperty('--cols', String(digits.length));
  if (view.title) {
    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', view.title);
  }
  const rows = Array.from({ length: places }, (_, at) => {
    const line = el('div', 'g3-notes-row');
    line.append(el('span', 'g3-place', names[at]));
    for (const digit of digits) {
      const off = (crossed[at] ?? '').includes(digit);
      const cell = el(live ? 'button' : 'span', `g3-cell${off ? ' off' : ''}`, digit);
      if (live) {
        cell.type = 'button';
        cell.setAttribute('aria-pressed', String(off));
        if (view.label) cell.setAttribute('aria-label', view.label(at, digit, off));
        cell.addEventListener('click', () => view.onTap(at, digit));
      } else cell.setAttribute('aria-hidden', 'true');
      line.append(cell);
    }
    return line;
  });
  root.replaceChildren(...rows);
}

/**
 * 숨은 줄을 넣는 칸들. 칸을 누르면 그 자리를 고른다.
 * @param {HTMLElement} root
 * @param {{ chars: string[], at: number, label: (자리, 글자) => string, onTap?: (자리) => void }} view
 */
export function drawSlots(root, view) {
  root.className = 'g3-slots';
  const items = view.chars.map((ch, at) => {
    const button = el('button', `g3-slot${ch === '' ? ' empty' : ''}${at === view.at ? ' on' : ''}`, ch);
    button.type = 'button';
    button.disabled = !view.onTap;
    button.setAttribute('aria-pressed', String(at === view.at));
    button.setAttribute('aria-label', view.label(at, ch));
    if (view.onTap) button.addEventListener('click', () => view.onTap(at));
    return button;
  });
  root.replaceChildren(...items);
}

/**
 * 물을 줄들. 하나를 누르면 그 줄을 고른다.
 * @param {HTMLElement} root
 * @param {{ offers: string[], picked: string|null, label: (줄) => string, onTap?: (줄) => void }} view
 */
export function drawOffers(root, view) {
  root.className = 'g3-offers';
  const items = view.offers.map((guess) => {
    const button = el('button', `btn g3-offer${guess === view.picked ? ' on' : ''}`);
    button.type = 'button';
    button.disabled = !view.onTap;
    button.setAttribute('aria-pressed', String(guess === view.picked));
    button.setAttribute('aria-label', view.label(guess));
    button.append(cardsOf(guess));
    if (view.onTap) button.addEventListener('click', () => view.onTap(guess));
    return button;
  });
  root.replaceChildren(...items);
}

/** 경우 나누기의 줄들(그림) */
export function drawCases(root, lines) {
  const list = el('ul', 'g3-cases');
  list.append(...lines.map((line) => el('li', '', line)));
  root.replaceChildren(list);
}

/**
 * 그림 한 장: 그리는 함수들과 아래 글.
 * @param {((root: HTMLElement) => void)[]} draws 위에서부터 그릴 것들(저마다 새 자리에 그린다)
 * @param {string} note 그림 아래 글
 */
export function figureCard(draws, note) {
  const card = el('div', 'g3-figure');
  for (const draw of draws) {
    const inner = el('div');
    draw(inner);
    card.append(inner);
  }
  card.append(el('p', 'strip-note', note));
  return card;
}
