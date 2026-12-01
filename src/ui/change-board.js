// 거스름돈의 그림을 그린다: 위에 선생님 지갑, 가운데 계산대(낸 동전과 거스름돈), 아래에 내 지갑. 혼자 하는 판은 선생님 지갑이 없다.
// 지갑의 동전은 가지마다 한 무더기로 놓고 "×개수"를 적는다(한 닢씩 늘어놓으면 1원이 많을 때 판이 넘친다).
// 누를 수 있는 판과 보기만 하는 그림(처음 화면, 판 고르기, 공책, "왜 그럴까?", 다시 보기)을 같은 모양으로 그린다.
// 글자는 대본에서 받는다(이 파일에는 글을 적지 않는다). 색만으로 알리지 않는다: 동전에는 금액을 적고, 고른 무더기는 굵은 테두리와 위로 올린 모습이다.
//   무더기 단추는 1180×820 화면에서 가로 64픽셀, 세로 76픽셀이다. 거스름돈을 고르는 동전 단추와 받은 동전 칩은 높이 56픽셀이다.

const NS = 'http://www.w3.org/2000/svg';

function make(tag, attrs = {}, className = '') {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (className) node.setAttribute('class', className);
  return node;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** 작은 그림에 늘어놓는 동전의 수(지갑마다) */
const SMALL_COINS = 8;

/** 동전의 크기(금액이 클수록 조금 크다. 그림 안의 반지름) */
const RADIUS = { 1: 34, 2: 38, 5: 42, 10: 46 };

/** 동전 그림 하나(금액을 크게 적는다). 1원과 5원은 구릿빛, 2원과 10원은 은빛이고 10원은 테두리가 두 겹이다 */
export function coinPicture(value) {
  const svg = make('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, 'cg-coin-svg');
  const r = RADIUS[value] ?? 40;
  svg.append(make('circle', { cx: 50, cy: 50, r }, `cg-rim cg-v${value}`));
  if (value === 10) svg.append(make('circle', { cx: 50, cy: 50, r: r - 8 }, 'cg-inner'));
  const number = make('text', { x: 50, y: 50, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, 'cg-value');
  number.textContent = String(value);
  svg.append(number);
  return svg;
}

/** 큰 것부터 늘어놓은 동전들을 가지마다 [동전, 개수]로 */
export function pilesOf(coins) {
  const counts = new Map();
  for (const coin of coins) counts.set(coin, (counts.get(coin) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[0] - a[0]);
}

/** 지갑 하나: 머리(이름, 금액, 도구의 사실 한 줄)와 동전 무더기들 */
function purseNode(side, view) {
  const coins = view[side];
  const box = el('div', `cg-purse ${side}`);
  const piles = el('div', 'cg-piles');
  if (view.small) {
    // 작은 그림: 글 없이 동전을 한 닢씩(많아야 여덟 닢) 늘어놓는다
    for (const coin of coins.slice(0, SMALL_COINS)) {
      const one = el('span', 'cg-one');
      one.append(coinPicture(coin));
      piles.append(one);
    }
    box.append(piles);
    return box;
  }
  const head = el('div', 'cg-purse-head');
  if (view.names) head.append(el('span', 'cg-purse-name', view.names[side]));
  if (view.sumLine) head.append(el('span', 'cg-purse-sum', view.sumLine(coins)));
  if (view.last && view.lastLine) head.append(el('span', 'cg-purse-last', view.lastLine(view.last[side])));
  box.append(head, piles);
  const live = Boolean(view.onPile?.[side]);
  const piled = pilesOf(coins);
  if (piled.length === 0 && view.emptyLine) piles.append(el('span', 'cg-empty', view.emptyLine));
  for (const [coin, count] of piled) {
    const pile = el(live ? 'button' : 'span', `cg-pile${view.picked?.[side] === coin ? ' picked' : ''}`);
    pile.append(coinPicture(coin), el('span', 'cg-pile-count', `×${count}`));
    if (view.each && view.eachLine) pile.append(el('span', 'cg-pile-each', view.eachLine(view.each[coin])));
    if (live) {
      pile.type = 'button';
      pile.dataset.coin = String(coin);
      if (view.label) pile.setAttribute('aria-label', view.label(side, coin, count));
      pile.setAttribute('aria-pressed', String(view.picked?.[side] === coin));
      pile.addEventListener('click', () => view.onPile[side](coin));
    }
    piles.append(pile);
  }
  if (view.onAdd?.[side]) box.append(addRow(side, view));
  return box;
}

/** 직접 만들기: 지갑에 동전을 하나씩 넣는 단추들 */
function addRow(side, view) {
  const row = el('div', 'cg-add');
  for (const coin of view.kinds) {
    const button = el('button', 'cg-add-coin');
    button.type = 'button';
    button.append(coinPicture(coin));
    if (view.addLabel) button.setAttribute('aria-label', view.addLabel(side, coin));
    button.disabled = view.addDisabled?.(side) ?? false;
    button.addEventListener('click', () => view.onAdd[side](coin));
    row.append(button);
  }
  return row;
}

/** 계산대: 낸 동전 → 거스름돈. 낸 것이 없으면 빈 자리와 짧은 말 */
function counterNode(view) {
  const box = el('div', 'cg-counter');
  const flow = view.flow;
  // 윗줄: 계산대 위의 짧은 말과 가게에 있는 동전의 가지(거스름돈은 이 동전들로 받는다)
  const head = el('div', 'cg-counter-head');
  if (view.counterNote) head.append(el('span', 'cg-counter-note', view.counterNote));
  if (view.shop && view.shopLine && !view.card) {
    const shop = el('span', 'cg-shop');
    shop.append(el('span', 'cg-shop-name', view.shopLine));
    for (const coin of view.shop) {
      const one = el('span', 'cg-one');
      one.append(coinPicture(coin));
      shop.append(one);
    }
    head.append(shop);
  }
  box.append(head);
  const row = el('div', 'cg-flow');
  if (!flow) {
    row.append(el('span', 'cg-slot'));
  } else {
    const paid = el('span', `cg-paid ${flow.side ?? 'kid'}`);
    paid.append(coinPicture(flow.pay));
    const arrow = make('svg', { viewBox: '0 0 60 30', 'aria-hidden': 'true' }, 'cg-arrow');
    arrow.append(make('path', { d: 'M4 15 H48 M38 5 L52 15 L38 25' }));
    const back = el('span', 'cg-back');
    if (flow.back.length === 0) back.append(el('span', 'cg-none', view.noneLine ?? ''));
    for (const [coin, count] of pilesOf(flow.back)) {
      const chip = el('span', 'cg-chip');
      chip.append(coinPicture(coin), el('span', 'cg-chip-count', `×${count}`));
      back.append(chip);
    }
    row.append(paid, arrow, back);
  }
  box.append(row);
  if (view.flowLabel) box.setAttribute('aria-label', view.flowLabel);
  return box;
}

/**
 * 판을 그린다.
 * @param {HTMLElement} root
 * @param {object} view
 *   kinds      가게의 동전 가지(작은 것부터). solo 혼자 하는 판인가
 *   kid, teacher  두 지갑(큰 것부터 늘어놓은 동전 값)
 *   names      { kid, teacher } 지갑의 이름. sumLine (동전들) → 금액 글. emptyLine 빈 지갑에 적을 말
 *   shop       가게에 있는 동전의 가지(계산대 위에 작게 늘어놓는다). shopLine 그 줄의 이름
 *   flow       계산대에 보일 것 { side, pay, back } 또는 null. counterNote 계산대 위의 짧은 말. noneLine 거스름돈이 없을 때의 말
 *   last       { kid, teacher } 도구를 켰을 때 지갑마다 앞으로 많아야 낼 수 있는 횟수. lastLine (횟수) → 글
 *   each       { 동전: 횟수 } 도구를 켰을 때 동전 한 닢마다의 횟수. eachLine (횟수) → 글
 *   picked     { kid: 고른 동전 } 고른 무더기
 *   onPile     { kid?: (동전) → , teacher?: (동전) → } 무더기를 눌렀을 때. label (쪽, 동전, 개수) → 읽어 줄 이름
 *   onAdd      { kid?, teacher? } 직접 만들기에서 동전을 넣는 단추. addLabel, addDisabled
 *   small      작은 그림으로 그린다(글과 계산대 없이 동전만). card 종이 위의 그림(조금 작게)
 */
export function drawBoard(root, view) {
  const board = el('div', `cg-board${view.small ? ' small' : ''}${view.card ? ' card' : ''}${view.solo ? ' solo' : ''}`);
  if (!view.solo) board.append(purseNode('teacher', view));
  if (view.counter !== false && !view.small) board.append(counterNode(view));
  board.append(purseNode('kid', view));
  root.replaceChildren(board);
}

/**
 * 거스름돈 고르기: 받을 수 있는 동전 단추(누르면 하나 더 받는다)와 받은 동전 칩(누르면 하나 뺀다).
 * @param {HTMLElement} root
 * @param {object} view { kinds(받을 수 있는 동전 가지, 큰 것부터), back(받은 동전들), onAdd (동전) →, onTake (동전) →, addLabel, takeLabel }
 */
export function drawChooser(root, view) {
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  const take = el('div', 'cg-take');
  for (const coin of view.kinds) {
    const button = el('button', 'cg-take-coin');
    button.type = 'button';
    button.dataset.key = `add-${coin}`;
    button.append(coinPicture(coin));
    if (view.addLabel) button.setAttribute('aria-label', view.addLabel(coin));
    button.addEventListener('click', () => view.onAdd(coin));
    take.append(button);
  }
  const tray = el('div', 'cg-tray');
  for (const [coin, count] of pilesOf(view.back)) {
    const chip = el('button', 'cg-tray-chip');
    chip.type = 'button';
    chip.dataset.key = `take-${coin}`;
    chip.append(coinPicture(coin), el('span', 'cg-chip-count', `×${count}`));
    if (view.takeLabel) chip.setAttribute('aria-label', view.takeLabel(coin, count));
    chip.addEventListener('click', () => view.onTake(coin));
    tray.append(chip);
  }
  root.replaceChildren(take, tray);
  if (focused !== undefined) root.querySelector(`[data-key="${focused}"]`)?.focus?.();
}

/** 종이 한 장의 그림 하나. 아래에 한 줄 글을 붙인다 */
function cardOf(draw, note, big) {
  const card = el('div', big ? 'cg-card big' : 'cg-card');
  const picture = el('div', 'cg-card-picture');
  draw(picture);
  card.append(picture);
  if (note) card.append(el('p', 'cg-note', note));
  return card;
}

/** 판 그림 하나("왜 그럴까?", 다시 보기, 풀이) */
export function boardCard(view, note, { big = false } = {}) {
  return cardOf((picture) => drawBoard(picture, { ...view, small: false, card: !big }), note, big);
}

/** 표 하나: heads는 머리 칸의 글, rows는 줄마다 [동전(그림으로), 칸의 글…] */
export function tableCard(heads, rows, note) {
  return cardOf(
    (picture) => {
      const table = el('table', 'cg-table');
      const head = el('tr');
      for (const text of heads) head.append(el('th', '', text));
      table.append(head);
      for (const row of rows) {
        const line = el('tr');
        const first = el('td', 'cg-table-coin');
        first.append(coinPicture(row.coin));
        line.append(first);
        for (const text of row.cells) line.append(el('td', '', text));
        table.append(line);
      }
      picture.append(table);
    },
    note,
    true,
  );
}

/** 해 본 기록이나 주고받은 것의 줄들(최근 것이 맨 아래) */
export function drawLines(root, lines) {
  root.replaceChildren(...lines.map((line) => el('li', '', line)));
  root.scrollTop = root.scrollHeight;
}
