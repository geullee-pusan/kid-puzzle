// 모자 퍼즐의 판을 그린다: 동물 친구들과 모자, 들은 대답, 남은 그림, 답하는 칸의 단추.
// 색만으로 알리지 않는다. 빨간 모자는 세모 모자에 동그라미, 파란 모자는 둥근 모자에 네모, 가린 모자는 점선 테두리와 물음표다.
// "알아요"는 굵은 실선 말풍선, "몰라요"는 점선 말풍선이다. 지워진 그림은 빗금과 대각선 줄, 같게 보이는 그림은 굵은 점선 테두리와 눈 표시다.
// 글자는 형식(src/formats/hats.js)이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다.

const NS = 'http://www.w3.org/2000/svg';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function make(tag, attrs = {}, className = '') {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (className) node.setAttribute('class', className);
  return node;
}

/** 다시 그린 뒤에도 누르고 있던 단추에 머문다 */
function keepFocus(root, draw) {
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  draw();
  if (focused !== undefined) root.querySelector(`[data-key="${focused}"]`)?.focus?.();
}

/**
 * 모자 하나(SVG). 1 빨간 모자(세모 모자와 흰 동그라미), 0 파란 모자(둥근 모자와 챙, 흰 네모), null 가린 모자(점선 동그라미와 물음표)
 * @param {1|0|null} hat
 */
export function hatSvg(hat) {
  const svg = make('svg', { viewBox: '0 0 60 52' }, `ht-hat ${hat === 1 ? 'red' : hat === 0 ? 'blue' : 'hidden'}`);
  svg.setAttribute('aria-hidden', 'true');
  if (hat === 1) {
    svg.append(make('path', { d: 'M30,3L52,47L8,47Z' }, 'ht-art-red'), make('circle', { cx: 30, cy: 33, r: 7 }, 'ht-art-mark'));
  } else if (hat === 0) {
    svg.append(make('path', { d: 'M12,40A18,20 0 0 1 48,40Z' }, 'ht-art-blue'), make('rect', { x: 3, y: 40, width: 54, height: 8, rx: 4 }, 'ht-art-blue'), make('rect', { x: 24, y: 24, width: 12, height: 12 }, 'ht-art-mark'));
  } else {
    svg.append(make('circle', { cx: 30, cy: 27, r: 21 }, 'ht-art-hidden'));
    const text = make('text', { x: 30, y: 37, 'text-anchor': 'middle', 'font-size': 28 }, 'ht-art-ask');
    text.textContent = '?';
    svg.append(text);
  }
  return svg;
}

/**
 * 친구들(판 화면과 직접 만들기). 친구마다 모자, 얼굴, 이름이 있다. 줄로 선 판은 친구 사이에 앞을 보는 화살표가 있고 양 끝에 "맨 뒤", "맨 앞"이 있다.
 * @param {HTMLElement} root
 * @param {object} view
 *   shape    'circle' | 'line'
 *   friends  [{ face, name, hat: 1|0|null, me, look, label, onTap }]
 *   labels   { group, back, front, circle, me, look }
 *   big      판 화면처럼 크게 그리는가
 */
export function drawFriends(root, view) {
  const { shape, friends, labels = {} } = view;
  keepFocus(root, () => {
    root.className = `ht-friends ${shape}${view.big === false ? ' small' : ''}`;
    root.setAttribute('role', 'group');
    if (labels.group) root.setAttribute('aria-label', labels.group);
    const row = el('div', 'ht-row');
    friends.forEach((friend, index) => {
      if (shape === 'line' && index > 0) {
        const arrow = el('span', 'ht-arrow', '→');
        arrow.setAttribute('aria-hidden', 'true');
        row.append(arrow);
      }
      const card = el(friend.onTap ? 'button' : 'div', 'ht-friend');
      if (friend.me) card.classList.add('me');
      if (friend.look) card.classList.add('look');
      card.dataset.key = `f${index}`;
      const tags = el('span', 'ht-tags');
      if (friend.me && labels.me) tags.append(el('span', 'ht-tag me', labels.me));
      if (friend.look && labels.look) tags.append(el('span', 'ht-tag look', labels.look));
      card.append(tags, hatSvg(friend.hat));
      const face = el('span', 'ht-face', friend.face);
      face.setAttribute('aria-hidden', 'true');
      card.append(face, el('span', 'ht-name', friend.name));
      if (friend.label) card.setAttribute('aria-label', friend.label);
      if (friend.onTap) {
        card.type = 'button';
        if (friend.pressed !== undefined) card.setAttribute('aria-pressed', String(friend.pressed));
        card.addEventListener('click', () => friend.onTap(index));
      }
      row.append(card);
    });
    const nodes = [row];
    if (shape === 'line' && labels.back) {
      const ends = el('div', 'ht-ends');
      ends.append(el('span', 'ht-end', labels.back), el('span', 'ht-end facing', labels.facing ?? ''), el('span', 'ht-end', labels.front));
      nodes.push(ends);
    }
    if (shape === 'circle' && labels.circle) nodes.push(el('div', 'ht-ends center', labels.circle));
    root.replaceChildren(...nodes);
  });
}

/**
 * 들은 대답. 물음마다 한 줄: 차례와, 대답한 친구마다 얼굴과 "알아요"(굵은 실선) 또는 "몰라요"(점선).
 * @param {HTMLElement} root
 * @param {{rows: {title: string, cells: {face: string, name: string, reply: boolean, text: string, label: string}[]}[], label?: string}} view
 */
export function drawTalk(root, view) {
  root.className = 'ht-talk';
  if (view.label) root.setAttribute('aria-label', view.label);
  root.replaceChildren(
    ...view.rows.map((row) => {
      const line = el('div', 'ht-talk-row');
      line.append(el('span', 'ht-talk-step', row.title));
      const cells = el('span', 'ht-talk-cells');
      for (const cell of row.cells) {
        const bubble = el('span', `ht-bubble ${cell.reply ? 'know' : 'dunno'}`);
        const face = el('span', 'ht-bubble-face', cell.face);
        face.setAttribute('aria-hidden', 'true');
        bubble.append(face, el('span', 'ht-bubble-text', cell.text));
        if (cell.label) bubble.setAttribute('aria-label', cell.label);
        cells.append(bubble);
      }
      line.append(cells);
      return line;
    }),
  );
}

/**
 * 남은 그림: 그림마다 모자의 줄. 지워진 그림(gone)은 빗금과 대각선 줄과 지워진 차례, 남은 그림으로 확인된 그림(stay)은 굵은 테두리,
 * 짚은 친구가 보는 모자와 같은 그림(look)은 굵은 점선 테두리와 눈 표시다. onTap이 있으면 그림이 단추다.
 * @param {HTMLElement} root
 * 보이는 모자와 다른 그림(differ)은 흐린 점 테두리다(글은 읽어 주는 이름에만 넣는다).
 * 그림마다 모자 아래에 친구의 얼굴을 작게 적어(faces) 어느 모자가 누구의 것인지 보인다.
 * @param {{pictures: {hats: number[], gone: string|null, stay: string|null, look: string|null, differ: string|null, label: string, onTap?: Function}[], faces?: string[], label?: string}} view
 */
export function drawPictures(root, view) {
  keepFocus(root, () => {
    root.className = 'ht-pictures';
    root.setAttribute('role', 'group');
    if (view.label) root.setAttribute('aria-label', view.label);
    const n = view.pictures[0]?.hats.length ?? 2;
    // 친구가 다섯이면 한 줄에 그림 셋, 아니면 넷까지
    root.style.setProperty('--cols', String(Math.min(n >= 5 ? 3 : 4, Math.max(2, view.pictures.length))));
    root.dataset.friends = String(n);
    root.replaceChildren(
      ...view.pictures.map((picture, index) => {
        const card = el(picture.onTap ? 'button' : 'div', 'ht-picture');
        if (picture.gone) card.classList.add('gone');
        if (picture.stay) card.classList.add('stay');
        if (picture.differ) card.classList.add('differ');
        if (picture.look) card.classList.add('look');
        card.dataset.key = `p${index}`;
        const hats = el('span', 'ht-picture-hats');
        picture.hats.forEach((hat, i) => {
          const one = el('span', 'ht-picture-one');
          one.append(hatSvg(hat));
          if (view.faces) {
            const face = el('span', 'ht-picture-face', view.faces[i]);
            face.setAttribute('aria-hidden', 'true');
            one.append(face);
          }
          hats.append(one);
        });
        card.append(hats, el('span', 'ht-picture-note', picture.gone ?? picture.stay ?? picture.look ?? ''));
        if (picture.label) card.setAttribute('aria-label', picture.label);
        if (picture.onTap) {
          card.type = 'button';
          card.addEventListener('click', () => picture.onTap(index));
        }
        return card;
      }),
    );
  });
}

/**
 * 고르는 단추들(답하는 칸). 고른 것은 aria-pressed와 굵은 테두리로 보인다.
 * @param {HTMLElement} root
 * @param {{items: {value: string, text: string, label?: string, className?: string}[], picked: string[], disabled?: boolean, onPick: Function}} view
 */
export function drawChoices(root, view) {
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.value : undefined;
  root.replaceChildren(
    ...view.items.map((item) => {
      const node = el('button', `btn ht-choice${item.className ? ` ${item.className}` : ''}`, item.text);
      node.type = 'button';
      node.dataset.value = item.value;
      if (item.label) node.setAttribute('aria-label', item.label);
      node.setAttribute('aria-pressed', String(view.picked.includes(item.value)));
      node.disabled = Boolean(view.disabled);
      node.addEventListener('click', () => view.onPick(item.value));
      return node;
    }),
  );
  if (focused !== undefined) root.querySelector(`[data-value="${focused}"]`)?.focus?.();
}

/** 작은 그림(처음 화면, 공책, 판 고르기, 만들기 목록): 친구들의 얼굴과 모자. 줄로 선 판은 화살표가 있다 */
export function drawMini(root, { shape, hats, faces }) {
  root.className = 'ht-board small';
  const row = el('div', `ht-mini ${shape}`);
  hats.forEach((hat, index) => {
    if (shape === 'line' && index > 0) {
      const arrow = el('span', 'ht-arrow', '→');
      arrow.setAttribute('aria-hidden', 'true');
      row.append(arrow);
    }
    const friend = el('span', 'ht-mini-friend');
    const face = el('span', 'ht-face', faces[index]);
    face.setAttribute('aria-hidden', 'true');
    friend.append(hatSvg(hat), face);
    row.append(friend);
  });
  root.replaceChildren(row);
}

/** 그림 조각(풀이, "왜 그럴까?", 직접 만들기): 담을 것과 아래 한 줄 글 */
export function card(node, note, { big = false } = {}) {
  const box = el('div', big ? 'ht-card big' : 'ht-card');
  box.append(node);
  if (note) box.append(el('p', 'strip-note', note));
  return box;
}

/** 표("왜 그럴까?"): 머리 줄과 줄마다의 칸 */
export function tableNode(head, rows) {
  const table = el('table', 'ht-table');
  const thead = el('thead');
  const headRow = el('tr');
  for (const text of head) headRow.append(el('th', '', text));
  thead.append(headRow);
  const body = el('tbody');
  for (const row of rows) {
    const line = el('tr');
    for (const text of row) line.append(el('td', '', text));
    body.append(line);
  }
  table.append(thead, body);
  return table;
}

/** 새 자리(풀이와 "왜 그럴까?"에서 그리기 위해) */
export const box = (className) => el('div', className);
