// 문지기와 문의 판을 그린다: 번호가 붙은 문이 늘어선 복도(문 아래에 만진 횟수만큼 금), 문이 많으면 작은 문 칸,
// 문 하나와 문지기들(이 문은 누가 만질까요?), 문을 만지는 문지기의 짝(짝 지어 보기).
// 누를 수 있는 판과 보기만 하는 그림(처음 화면, 공책, 풀이, "왜 그럴까?", 직접 만들기)을 같은 모양으로 그린다.
// 글자(번호를 뺀 읽어 주는 이름, 표시 글, 문지기 그림)는 형식이 대본에서 채워 건넨다. 이 파일에는 글을 적지 않는다.
// 색만으로 알리지 않는다.
//   열린 문: 문짝이 옆으로 접히고 안의 어두운 문간이 보인다. 닫힌 문: 문짝과 손잡이가 문간을 다 덮는다.
//   가린 문: 빗금 천과 물음표. 깃발을 꽂은 문: 깃발과 굵은 금빛 점선 테두리. 받지 않은 문: 점선 테두리.
//   짝을 보는 문: 두 겹 테두리. 찾은 문지기: 두 겹 테두리와 체크 표시. 짝이 없는 문지기: 굵은 두 겹 테두리와 글.
// 문지기가 걸어가는 모습은 CSS 움직임(늦춤 시간을 문마다 다르게)으로만 그린다. 시계를 쓰지 않는다.
// 누르는 것은 click으로 받는다(button이라 글자판으로도 누를 수 있다).

/** 문지기 하나가 문 하나를 만지는 사이(초)와, 모두 보낼 때 문지기 하나의 사이(초) */
export const STEP = 0.22;
export const WAVE = 0.3;
/** 자물쇠가 열려 모든 문이 한꺼번에 바뀔 때 문 하나의 사이(초) */
export const SWEEP = 0.03;
/** 금 다섯 개를 한 묶음으로 */
const GROUP = 5;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** 다시 그린 뒤 누르던 것에 글자판 초점을 돌려준다 */
function place(root, nodes) {
  const key = root.contains(document.activeElement) ? document.activeElement.dataset?.key : undefined;
  root.replaceChildren(...nodes);
  if (key !== undefined) root.querySelector(`[data-key="${key}"]`)?.focus?.();
}

/** 금: count개. 새로 생긴 금(fresh)은 늦춤 시간을 두고 나타난다 */
function tally(count, fresh = []) {
  const box = el('span', 'dr-tally');
  for (let start = 0; start < count; start += GROUP) {
    const group = el('span', 'dr-group');
    const size = Math.min(GROUP, count - start);
    for (let at = 0; at < Math.min(size, GROUP - 1); at++) {
      const bar = el('span', 'dr-bar');
      const delay = fresh[start + at];
      if (delay !== undefined) {
        bar.classList.add('dr-new');
        bar.style.setProperty('--d', `${delay}s`);
      }
      group.append(bar);
    }
    if (size === GROUP) {
      const slash = el('span', 'dr-slash');
      const delay = fresh[start + GROUP - 1];
      if (delay !== undefined) {
        slash.classList.add('dr-new');
        slash.style.setProperty('--d', `${delay}s`);
      }
      group.classList.add('full');
      group.append(slash);
    }
    box.append(group);
  }
  return box;
}

/** 문 그림 하나: 문틀(어두운 문간)과 문짝 */
function doorShape() {
  const frame = el('span', 'dr-frame');
  frame.append(el('span', 'dr-panel'));
  return frame;
}

/**
 * 복도: 1번부터 n번까지 문. 한 줄에 열 개씩.
 * @param {HTMLElement} root
 * @param {object} view
 *   n        문의 수
 *   open     (문) → 열려 있는가
 *   counts   문마다 만진 횟수(counts[문]). 없으면 금을 긋지 않는다
 *   covered  문을 가렸는가(몇 번 만졌을까요?)
 *   marks    깃발을 꽂은 문들
 *   flag     깃발 그림
 *   chosen   짝을 보는 문(없으면 null)
 *   refused  방금 받지 않은 문(없으면 null)
 *   motion   움직임 { kind: 'walk'|'all'|'sweep', before: counts, moves: [[문지기, 문], …], face: (문지기) → 그림 }(없으면 움직이지 않는다)
 *   compact  작은 문 칸으로(금을 긋지 않는다)
 *   small    작은 그림(처음 화면, 공책, 판 고르기)
 *   label    (문) → 읽어 주는 이름(누를 수 있는 판에서만)
 *   onDoor   (문) → 문을 눌렀을 때. 없으면 누를 수 없다
 *   onEnd    움직임이 끝났을 때
 */
export function drawCorridor(root, view) {
  const { n, open, counts = null, covered = false, marks = [], flag = '', chosen = null, refused = null, motion = null, compact = false, small = false } = view;
  const live = typeof view.onDoor === 'function';
  root.className = `dr-corridor${compact ? ' compact' : ''}${small ? ' small' : ''}${live ? ' live' : ''}`;
  root.style.setProperty('--cols', String(Math.min(10, n)));
  // 움직임: 문마다 바뀌는 때(문지기 하나씩이면 문마다, 모두 보내면 문지기마다, 자물쇠가 열리면 문 차례대로)
  const delays = new Map(); // 문 → 마지막으로 바뀌는 때
  const bars = new Map(); // 문 → 새 금마다의 때
  const visits = new Map(); // 문 → [문지기, 때]
  let lastDelay = -1;
  if (motion) {
    const waveOf = new Map();
    motion.moves.forEach(([keeper, door], at) => {
      if (!waveOf.has(keeper)) waveOf.set(keeper, waveOf.size);
      const delay = motion.kind === 'walk' ? at * STEP : waveOf.get(keeper) * WAVE;
      delays.set(door, delay);
      bars.set(door, [...(bars.get(door) ?? []), delay]);
      if (motion.kind === 'walk') visits.set(door, [keeper, delay]);
      lastDelay = Math.max(lastDelay, delay);
    });
    if (motion.kind === 'sweep') {
      for (let door = 1; door <= n; door++) {
        delays.set(door, (door - 1) * SWEEP);
        lastDelay = (door - 1) * SWEEP;
      }
    }
  }
  const nodes = [];
  for (let door = 1; door <= n; door++) {
    const isOpen = !covered && open(door);
    const cell = el(live ? 'button' : 'span', 'dr-door');
    if (live) cell.type = 'button';
    cell.classList.add(covered ? 'covered' : isOpen ? 'open' : 'shut');
    if (marks.includes(door)) cell.classList.add('marked');
    if (chosen === door) cell.classList.add('chosen');
    if (refused === door) cell.classList.add('refused');
    const number = el('span', 'dr-no', String(door));
    if (marks.includes(door) && flag) number.prepend(el('span', 'dr-flag', flag));
    cell.append(number);
    const shape = doorShape();
    if (covered) shape.append(el('span', 'dr-cloth', '?'));
    cell.append(shape);
    if (delays.has(door)) {
      const wasOpen = motion.kind === 'sweep' ? false : motion.before[door] % 2 === 1;
      cell.classList.add(wasOpen === isOpen ? 'dr-touch' : isOpen ? 'dr-to-open' : 'dr-to-shut');
      cell.style.setProperty('--d', `${delays.get(door)}s`);
      if (delays.get(door) === lastDelay) cell.dataset.last = '1';
    }
    if (visits.has(door)) {
      const [keeper, delay] = visits.get(door);
      const visitor = el('span', 'dr-visitor', motion.face(keeper));
      visitor.style.setProperty('--d', `${delay}s`);
      visitor.setAttribute('aria-hidden', 'true');
      cell.append(visitor);
    }
    if (counts && !compact) {
      const before = motion && motion.kind !== 'sweep' ? motion.before[door] : counts[door];
      const fresh = [];
      (bars.get(door) ?? []).forEach((delay, at) => {
        fresh[before + at] = delay;
      });
      cell.append(tally(counts[door], fresh));
    }
    if (live) {
      cell.dataset.key = `door-${door}`;
      cell.setAttribute('aria-label', view.label(door));
      if (marks.includes(door) || chosen === door) cell.setAttribute('aria-pressed', 'true');
      cell.addEventListener('click', () => view.onDoor(door));
    } else cell.setAttribute('aria-hidden', 'true');
    nodes.push(cell);
  }
  if (motion && typeof view.onEnd === 'function') {
    const end = view.onEnd;
    root.onanimationend = (event) => {
      // 마지막 때에 움직이는 것이 끝났을 때만(같은 문의 앞선 금이 끝난 것은 아니다)
      const delay = parseFloat(getComputedStyle(event.target).getPropertyValue('--d'));
      if (event.target?.closest?.('[data-last]') && Math.abs(delay - lastDelay) < 1e-6) {
        root.onanimationend = null;
        end();
      }
    };
  } else root.onanimationend = null;
  place(root, nodes);
}

/**
 * 이 문은 누가 만질까요?: 위에 문 하나(번호, 문 그림, 찾은 문지기만큼 금), 아래에 1번부터 그 번호까지의 문지기.
 * @param {HTMLElement} root
 * @param {object} view
 *   door     문 번호
 *   found    찾은 문지기들
 *   open     문이 지금 열려 있는가(찾은 문지기가 모두 만진 뒤)
 *   refused  방금 받지 않은 문지기(없으면 null)
 *   face     (문지기) → 그림
 *   labels   { target: 문의 이름, keeper: (문지기, 찾았는가) → 이름 }
 *   onKeeper (문지기) → 문지기를 눌렀을 때. 없으면 누를 수 없다
 *   small    작은 그림
 */
export function drawWho(root, view) {
  const { door, found, open = false, refused = null, face, small = false } = view;
  const live = typeof view.onKeeper === 'function';
  root.className = `dr-who${small ? ' small' : ''}${live ? ' live' : ''}`;
  const top = el('div', 'dr-target');
  const cell = el('span', `dr-door big ${open ? 'open' : 'shut'}`);
  cell.append(el('span', 'dr-no', String(door)), doorShape(), tally(found.length));
  if (view.labels) {
    cell.setAttribute('role', 'img');
    cell.setAttribute('aria-label', view.labels.target);
  } else cell.setAttribute('aria-hidden', 'true');
  top.append(cell);
  const grid = el('div', 'dr-keepers');
  grid.style.setProperty('--cols', String(Math.min(10, door)));
  for (let keeper = 1; keeper <= door; keeper++) {
    const tile = el(live ? 'button' : 'span', 'dr-keeper');
    if (live) tile.type = 'button';
    if (found.includes(keeper)) tile.classList.add('found');
    if (refused === keeper) tile.classList.add('refused');
    tile.append(el('span', 'dr-keeper-face', face(keeper)), el('span', 'dr-keeper-no', String(keeper)));
    if (live) {
      tile.dataset.key = `keeper-${keeper}`;
      tile.setAttribute('aria-label', view.labels.keeper(keeper, found.includes(keeper)));
      if (found.includes(keeper)) tile.setAttribute('aria-pressed', 'true');
      tile.addEventListener('click', () => view.onKeeper(keeper));
    } else tile.setAttribute('aria-hidden', 'true');
    grid.append(tile);
  }
  place(root, small ? [top] : [top, grid]);
}

/** 문지기 하나(짝 지어 보기의 칸) */
function chip(keeper, face, className = '') {
  const node = el('span', `dr-chip${className ? ` ${className}` : ''}`);
  node.append(el('span', 'dr-keeper-face', face(keeper)), el('span', 'dr-keeper-no', String(keeper)));
  return node;
}

/**
 * 짝 지어 보기: 문을 만지는 문지기를 짝마다 한 줄로. 짝이 없는 문지기는 굵은 두 겹 테두리와 글,
 * 짝을 아직 찾지 않은 문지기는 빈 자리(점선)와 함께.
 * @param {HTMLElement} root
 * @param {object} view
 *   pairs    [[a, b], …]
 *   alone    짝이 없는 문지기(없으면 null)
 *   waiting  [[a, b], …] a는 들어 있고 b는 없다
 *   partners true면 없는 짝 b를 흐린 점선 칸(걷지 않는 문지기)으로, 아니면 물음표 빈 자리(아직 찾지 않은 문지기)로 그린다
 *   face     (문지기) → 그림
 *   texts    { alone: 글, waiting: 빈 자리의 글, pair: (a, b) → 이름, aloneLabel: (a) → 이름, waitingLabel: (a) → 이름, offLabel: (a, b) → 이름 }
 */
export function drawPairs(root, view) {
  const { pairs, alone = null, waiting = [], partners = false, face, texts } = view;
  root.className = 'dr-pairs';
  const rows = [];
  for (const [a, b] of pairs) {
    const row = el('span', 'dr-pair');
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', texts.pair(a, b));
    row.append(chip(a, face), el('span', 'dr-link'), chip(b, face));
    rows.push(row);
  }
  for (const [a, b] of waiting) {
    const row = el('span', 'dr-pair');
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', partners ? texts.offLabel(a, b) : texts.waitingLabel(a));
    row.append(chip(a, face), el('span', 'dr-link'), partners ? chip(b, face, 'off') : el('span', 'dr-chip empty', texts.waiting));
    rows.push(row);
  }
  if (alone !== null) {
    const row = el('span', 'dr-pair alone');
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', texts.aloneLabel(alone));
    row.append(chip(alone, face, 'alone'), el('span', 'dr-alone-note', texts.alone));
    rows.push(row);
  }
  root.replaceChildren(...rows);
}

/**
 * 문 하나가 문지기마다 어떻게 바뀌었는지(왼쪽부터 처음, 그리고 문지기가 만질 때마다).
 * @param {HTMLElement} root
 * @param {{ door: number, keepers: number[], face: (k: number) => string }} view
 */
export function drawHistory(root, view) {
  root.className = 'dr-history';
  const steps = [];
  let isOpen = false;
  const step = (keeper) => {
    const box = el('span', 'dr-step');
    box.append(el('span', 'dr-step-who', keeper === null ? '' : view.face(keeper)), el('span', 'dr-step-no', keeper === null ? '' : String(keeper)));
    const cell = el('span', `dr-door ${isOpen ? 'open' : 'shut'}`);
    cell.append(el('span', 'dr-no', String(view.door)), doorShape());
    box.append(cell);
    return box;
  };
  steps.push(step(null));
  for (const keeper of view.keepers) {
    isOpen = !isOpen;
    steps.push(el('span', 'dr-arrow'), step(keeper));
  }
  root.setAttribute('aria-hidden', 'true');
  root.replaceChildren(...steps);
}

/**
 * 그림 하나를 담은 새 조각("왜 그럴까?", 풀이, 직접 만들기의 선생님 그림).
 * @param {((root: HTMLElement) => void)[]} draws 그릴 것들(위에서 아래로)
 * @param {string} note 아래에 붙이는 글
 */
export function figureCard(draws, note) {
  const card = el('div', 'dr-figure');
  for (const draw of draws) {
    const holder = el('div');
    draw(holder);
    card.append(holder);
  }
  if (note) card.append(el('p', 'strip-note', note));
  return card;
}
