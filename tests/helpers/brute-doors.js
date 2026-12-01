// 문지기와 문을 풀이 프로그램과 다른 방법으로 따진다(테스트 전용).
// 풀이 프로그램은 문지기를 하나씩 걷게 해서 센다. 여기서는 거꾸로 문마다 1부터 그 번호까지 모든 수로 나누어 보아,
// 나누어떨어지고 걷는 문지기의 수를 센다. 열린 문은 그 수가 홀수인 문이다.

/** 문지기 k가 이 판에서 걷는가(규칙을 따로 다시 적었다) */
export function bruteWalks(board, k) {
  if (k < 1 || k > board.n) return false;
  if (board.keep === 'upto') return k <= board.upto;
  if (board.keep === 'odd') return k % 2 === 1;
  if (board.keep === 'even') return k % 2 === 0;
  return board.keep === 'all';
}

/** door번 문을 만지는 문지기들: 1부터 door까지 모두 나누어 본다 */
export function bruteTouchers(board, door) {
  const out = [];
  for (let k = 1; k <= door; k++) if (door % k === 0 && bruteWalks(board, k)) out.push(k);
  return out;
}

/** 열린 문들 */
export function bruteOpen(board) {
  const out = [];
  for (let door = 1; door <= board.n; door++) if (bruteTouchers(board, door).length % 2 === 1) out.push(door);
  return out;
}

/** 같은 수를 두 번 곱한 수인가(하나씩 곱해 본다) */
export function bruteSquare(value) {
  for (let k = 1; k * k <= value; k++) if (k * k === value) return true;
  return false;
}

/** 판의 꼴(테스트에서 만든다) */
export const bruteBoard = (n, keep = 'all', upto = 0, kind = 'lock') => ({ kind, n, keep, upto: keep === 'upto' ? upto : 0, door: kind === 'who' ? n : 0, guess: false });
