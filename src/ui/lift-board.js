// 두 단추 승강기의 판을 그린다: 층마다 한 줄(층 번호, 방, 승강기가 다니는 길, 다녀온 층 자리). 맨 위층이 위에 온다.
// 방은 칠하기 판에서 누르는 단추다(누를 때마다 칠하고 지운다). 승강기는 지금 층의 길 칸에 놓인 상자다.
// 색만으로 알리지 않는다: 칠한 방은 바탕에 빗금이 들어가고 네모 표시가 붙는다. 가려는 층은 굵은 점선 테두리와 깃발,
// 이번 길에 지나온 층은 길 칸의 작은 고리, 다녀온 층(도구)과 갈 수 있는 층(풀이)은 오른쪽 칸의 채운 동그라미다.
// 작은 그림(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록)과 종이("왜 그럴까?", 풀이)의 그림 카드도 여기서 그린다.
// 글자는 형식(src/formats/lift.js)이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다.

function el(tag, className = '', text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}

/**
 * 건물 하나.
 * @param {HTMLElement} root 그릴 자리(안을 새로 채운다)
 * @param {object} view
 *   floors     층 수
 *   here       승강기가 있는 층(없으면 null)
 *   goal       가려는 층(없으면 null)
 *   painted    칠한 층들
 *   path       이번 길에 지나온 층들(고리)
 *   dots       오른쪽 칸에 동그라미를 찍을 층들(없으면 오른쪽 칸을 그리지 않는다)
 *   numbers    층마다 방에 적을 글(층 번호를 칸 번호로. 없으면 null)
 *   small      작은 그림인가(처음 화면, 판 고르기, 하던 판, 공책, 만들기 목록. 글자 없이 모양만 그린다)
 *   card       종이와 만들기 화면의 그림인가(누를 것이 없어 판보다 낮게 그린다)
 *   label      판 전체를 읽어 주는 이름
 *   roomLabel  (floor, painted) => 방을 읽어 주는 이름
 *   flag       가려는 층의 깃발 옆 글
 *   onRoom     방을 누르면 부르는 함수(없으면 방은 누를 수 없다)
 */
export function drawBuilding(root, view) {
  const { floors, here = null, goal = null, small = false, card = false } = view;
  const painted = new Set(view.painted ?? []);
  const path = new Set(view.path ?? []);
  const dots = view.dots ? new Set(view.dots) : null;
  const live = typeof view.onRoom === 'function';
  root.className = `lf-board${small ? ' small' : card ? ' card' : ''}${live ? ' live' : ''}${dots ? ' with-dots' : ''}`;
  root.style.setProperty('--rows', String(floors));
  if (view.label) {
    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', view.label);
  } else root.removeAttribute('role');
  const tower = el('div', 'lf-tower');
  tower.append(el('div', 'lf-roof'));
  for (let floor = floors; floor >= 1; floor--) {
    const row = el('div', 'lf-row');
    row.dataset.floor = String(floor);
    if (floor === here) row.classList.add('here');
    if (floor === goal) row.classList.add('goal');
    if (painted.has(floor)) row.classList.add('painted');
    row.append(el('span', 'lf-no', String(floor)));
    const room = el(live ? 'button' : 'span', 'lf-room');
    if (live) {
      room.type = 'button';
      room.dataset.floor = String(floor);
      room.setAttribute('aria-pressed', String(painted.has(floor)));
      if (view.roomLabel) room.setAttribute('aria-label', view.roomLabel(floor, painted.has(floor)));
      room.addEventListener('click', () => view.onRoom(floor));
    }
    if (painted.has(floor)) room.append(el('span', 'lf-mark', '■'));
    if (floor === goal) room.append(el('span', 'lf-flag', small ? '⚑' : `⚑ ${view.flag ?? ''}`.trim()));
    const number = view.numbers?.[floor];
    if (number !== null && number !== undefined) room.append(el('span', 'lf-num', number));
    row.append(room);
    const shaft = el('span', 'lf-shaft');
    if (floor === here) shaft.append(el('span', 'lf-car'));
    else if (path.has(floor)) shaft.append(el('span', 'lf-ring'));
    row.append(shaft);
    if (dots) {
      const seat = el('span', 'lf-seat');
      if (dots.has(floor)) seat.append(el('span', 'lf-dot'));
      row.append(seat);
    }
    tower.append(row);
  }
  tower.append(el('div', 'lf-ground'));
  root.replaceChildren(tower);
}

/** 승강기가 있는 층이 판 칸 밖에 있으면(높은 건물) 보이게 굴린다 */
export function showHere(root) {
  root.querySelector('.lf-row.here')?.scrollIntoView?.({ block: 'nearest' });
}

/** 종이에 넣는 그림 카드: 작은 건물 하나와 그 아래 한 줄 */
export function buildingCard(view, note, { wide = false } = {}) {
  const card = el('div', wide ? 'lf-card wide' : 'lf-card');
  const picture = el('div');
  card.append(picture);
  drawBuilding(picture, { ...view, card: true });
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}

/** 종이에 넣는 글 카드: 지나온 층의 줄(1층 → 4층 → 2층)처럼 그림 대신 쓰는 한 줄 */
export function lineCard(text, note) {
  const card = el('div', 'lf-card line');
  card.append(el('p', 'lf-path', text));
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
