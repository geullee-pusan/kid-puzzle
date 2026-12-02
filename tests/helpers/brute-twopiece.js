// 두 조각으로 가르기를 풀이 프로그램과 다른 방법으로 따진다(테스트에서만 쓴다).
// 풀이 프로그램은 한 조각을 첫 그림의 칸에서부터 키워 가며 찾는다. 여기서는 칸마다 두 쪽 가운데 하나를 모두 정해 보고(짝은 늘 서로 다른 쪽),
// 두 쪽이 저마다 하나로 이어졌는지를 묶음 찾기(union-find)로 본다. 가장자리는 판의 네 변을 따라 걷는 차례로 따로 구한다.

/** 칸들이 하나로 이어졌는가(묶음 찾기) */
export function joined(w, h, cells) {
  if (cells.length === 0) return false;
  const parent = new Map(cells.map((cell) => [cell, cell]));
  const find = (cell) => {
    let root = cell;
    while (parent.get(root) !== root) root = parent.get(root);
    parent.set(cell, root);
    return root;
  };
  for (const cell of cells) {
    const x = cell % w;
    const right = cell + 1;
    const down = cell + w;
    if (x < w - 1 && parent.has(right)) parent.set(find(right), find(cell));
    if (down < w * h && parent.has(down)) parent.set(find(down), find(cell));
  }
  const root = find(cells[0]);
  return cells.every((cell) => find(cell) === root);
}

/**
 * 맞게 가르는 모든 방법(칸마다 0 또는 1. 첫 종류의 첫 칸, 그림이 없으면 0번 칸이 0쪽).
 * 짝마다 어느 쪽에 둘지(첫 짝은 정해 둔다)와 빈칸마다 어느 쪽에 둘지를 모두 해 본다.
 */
export function bruteDivisions(board) {
  const { w, h, pics } = board;
  const n = w * h;
  const kinds = [...new Set(pics.filter((kind) => kind >= 0))].sort((a, b) => a - b);
  const pairs = kinds.map((kind) => pics.flatMap((value, cell) => (value === kind ? [cell] : [])));
  const blanks = pics.flatMap((value, cell) => (value < 0 ? [cell] : []));
  // 그림이 없으면 0번 칸을 0쪽에 둔다
  const fixed = pairs.length > 0 ? null : blanks.shift();
  const free = Math.max(0, pairs.length - 1) + blanks.length;
  const found = [];
  for (let mask = 0; mask < 2 ** free; mask++) {
    const side = new Array(n).fill(0);
    let bit = 0;
    pairs.forEach(([one, two], index) => {
      const flip = index === 0 ? 0 : (mask >> bit++) & 1;
      side[one] = flip;
      side[two] = 1 - flip;
    });
    for (const cell of blanks) side[cell] = (mask >> bit++) & 1;
    if (fixed !== null && fixed !== undefined) side[fixed] = 0;
    const zero = [];
    const one = [];
    for (let cell = 0; cell < n; cell++) (side[cell] === 0 ? zero : one).push(cell);
    if (joined(w, h, zero) && joined(w, h, one)) found.push(side);
  }
  return found;
}

/** 가장자리 칸들: 위 변을 왼쪽에서 오른쪽으로, 오른쪽 변을 위에서 아래로, 아래 변을 오른쪽에서 왼쪽으로, 왼쪽 변을 아래에서 위로 걷는다 */
export function bruteRim(w, h) {
  const seen = new Set();
  const list = [];
  const visit = (x, y) => {
    const cell = y * w + x;
    if (!seen.has(cell)) {
      seen.add(cell);
      list.push(cell);
    }
  };
  for (let x = 0; x < w; x++) visit(x, 0);
  for (let y = 0; y < h; y++) visit(w - 1, y);
  for (let x = w - 1; x >= 0; x--) visit(x, h - 1);
  for (let y = h - 1; y >= 0; y--) visit(0, y);
  return list;
}

/** 가장자리를 한 바퀴 돌 때 쪽이 바뀌는 수 */
export function rimChanges(w, h, side) {
  const rim = bruteRim(w, h);
  return rim.filter((cell, index) => side[cell] !== side[rim[(index + 1) % rim.length]]).length;
}

/** 가장자리를 두 곳에서 끊는 모든 방법(끊는 곳의 쌍) 가운데, 가장자리 위의 짝을 모두 가르는 것의 수 */
export function bruteRimCuts(board) {
  const { w, h, pics } = board;
  const rim = bruteRim(w, h);
  const L = rim.length;
  let good = 0;
  let all = 0;
  for (let a = 0; a < L; a++) {
    for (let b = 0; b < L; b++) {
      if (b <= a) continue;
      all += 1;
      // 곳 a는 a번째 칸 뒤. a+1 ~ b번째 칸이 한쪽
      const part = new Set(rim.slice(a + 1, b + 1));
      const kinds = new Set(rim.map((cell) => pics[cell]).filter((kind) => kind >= 0));
      let ok = true;
      for (const kind of kinds) {
        const on = rim.filter((cell) => pics[cell] === kind);
        if (on.length === 2 && part.has(on[0]) === part.has(on[1])) ok = false;
      }
      if (ok) good += 1;
    }
  }
  return { good, all };
}

/** 가장자리를 따라 읽은 그림 글자(빈칸은 건너뛴다) */
export function rimLetters(board) {
  return bruteRim(board.w, board.h)
    .map((cell) => board.pics[cell])
    .filter((kind) => kind >= 0);
}

/** 가장자리를 따라 읽을 때 바로 이웃한(끝과 처음도 이웃) 같은 그림 짝의 종류들 */
export function bruteSideBySide(board) {
  const seq = rimLetters(board);
  const kinds = new Set();
  if (seq.length < 2) return [];
  seq.forEach((kind, index) => {
    if (kind === seq[(index + 1) % seq.length]) kinds.add(kind);
  });
  return [...kinds].sort((a, b) => a - b);
}

/** 판의 글자 줄(a~f, '.')을 판으로 */
export function rowsBoard(rows) {
  const w = rows[0].length;
  return { w, h: rows.length, pics: rows.join('').split('').map((ch) => 'abcdef'.indexOf(ch)) };
}
