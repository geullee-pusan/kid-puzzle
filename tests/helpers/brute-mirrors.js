// 두 거울을 풀이 프로그램과 다른 방법으로 다시 센다: 눈에서 빛을 쏘아 진짜 거울(길이가 있는 반직선, 앞면만 비춘다)에 튕기며 따라가는 광선 추적.
// 후보 모습은 물고기를 두 거울의 직선에 거듭 비춰 만든 점 모두다. 눈에서 후보 쪽으로 쏜 빛이 거울에 한 번 이상 튕긴 뒤
// 진짜 물고기를 지나고, 그때까지 간 길이가 눈에서 후보까지의 거리와 같으면 그 후보가 보인다(펼친 그림의 곧은 줄과 같은 빛길이다).
// 빛이 경첩을 꼭 지나는 경우가 있어 눈을 가운데 줄에서 양옆으로 아주 조금씩 옮긴 두 눈으로 보고, 어느 한 눈에라도 보이면 보인 것으로 센다.
const RAD = Math.PI / 180;

const keyOf = (point) => `${Math.round(point[0] * 1e7)},${Math.round(point[1] * 1e7)}`;

function reflect(point, degrees) {
  const c = Math.cos(2 * degrees * RAD);
  const s = Math.sin(2 * degrees * RAD);
  return [c * point[0] + s * point[1], s * point[0] - c * point[1]];
}

/** 두 거울의 직선에 거듭 비춘 점 모두(처음 점은 빼고), 비친 횟수의 홀짝과 함께 */
function orbit(start, angle) {
  const seen = new Map([[keyOf(start), { point: start, odd: false }]]);
  let frontier = [{ point: start, odd: false }];
  while (frontier.length > 0) {
    const next = [];
    for (const item of frontier) {
      for (const line of [0, angle]) {
        const point = reflect(item.point, line);
        const key = keyOf(point);
        if (seen.has(key)) continue;
        const made = { point, odd: !item.odd };
        seen.set(key, made);
        next.push(made);
      }
    }
    frontier = next;
  }
  seen.delete(keyOf(start));
  return [...seen.values()];
}

/** 거울 둘: 경첩에서 길이 1, 앞면 쪽을 가리키는 수직 방향 */
function mirrorsOf(angle) {
  const t = angle * RAD;
  return [
    { a: [0, 0], b: [1, 0], n: [0, 1] },
    { a: [0, 0], b: [Math.cos(t), Math.sin(t)], n: [Math.sin(t), -Math.cos(t)] },
  ];
}

/**
 * 눈 eye에서 target 쪽으로 빛을 쏘아 따라간다. 거울에 닿을 때마다 hit(닿은 점, 간 길이, 튕긴 수)를, 거울 사이를 지날 때마다 pass(시작점, 방향, 갈 수 있는 길이, 간 길이, 튕긴 수)를 부른다.
 * 둘 중 하나가 참을 돌려주면 멈추고 참을 돌려준다. 거울의 등에 닿거나 밖으로 나가면 거짓.
 */
function trace(angle, eye, target, { hit = () => false, pass = () => false }) {
  const mirrors = mirrorsOf(angle);
  let pos = eye;
  let dir = [target[0] - eye[0], target[1] - eye[1]];
  const length = Math.hypot(dir[0], dir[1]);
  dir = [dir[0] / length, dir[1] / length];
  let travelled = 0;
  let bounces = 0;
  let last = -1;
  for (let step = 0; step < 400; step++) {
    let best = Infinity;
    let which = -1;
    mirrors.forEach((mirror, index) => {
      if (index === last) return;
      const ex = mirror.b[0] - mirror.a[0];
      const ey = mirror.b[1] - mirror.a[1];
      const den = -dir[0] * ey + dir[1] * ex;
      if (Math.abs(den) < 1e-15) return;
      const wx = mirror.a[0] - pos[0];
      const wy = mirror.a[1] - pos[1];
      const t = (-wx * ey + wy * ex) / den;
      const u = (dir[0] * wy - dir[1] * wx) / den;
      if (t > 1e-12 && u >= 0 && u <= 1 && t < best) {
        best = t;
        which = index;
      }
    });
    if (pass(pos, dir, best, travelled, bounces)) return true;
    if (which < 0) return false;
    const mirror = mirrors[which];
    const dn = dir[0] * mirror.n[0] + dir[1] * mirror.n[1];
    // 거울의 등에 닿았다
    if (dn >= 0) return false;
    pos = [pos[0] + dir[0] * best, pos[1] + dir[1] * best];
    travelled += best;
    bounces += 1;
    if (hit(pos, travelled, bounces, which)) return true;
    dir = [dir[0] - 2 * dn * mirror.n[0], dir[1] - 2 * dn * mirror.n[1]];
    last = which;
  }
  return false;
}

/** 가운데 줄 위의 눈을 옆으로 shift만큼 옮긴 자리 */
function eyeAt(angle, distance, shift) {
  const b = (angle / 2) * RAD;
  return [distance * Math.cos(b) - shift * Math.sin(b), distance * Math.sin(b) + shift * Math.cos(b)];
}

/** 진짜 물고기의 자리: 가 거울 쪽은 각의 5분의 1, 가운데는 2분의 1, 나 거울 쪽은 5분의 4 */
const PART = { low: 0.2, mid: 0.5, high: 0.8 };

/**
 * 눈에 보이는 거울 속 물고기들(진짜는 빼고). 경첩에서 본 자리(도, 0~360, 소수 넷째 자리까지)와 뒤집혔는지(비친 횟수가 홀수).
 * @param {number} angle 두 거울 사이의 각
 * @param {string} spot 'low' | 'mid' | 'high'
 * @param {{fish?: number, eye?: number}} options 경첩에서 물고기까지, 눈까지(거울 길이 1에 대해)
 */
export function bruteCopies(angle, spot, { fish = 0.5, eye = 0.85 } = {}) {
  const phi = angle * PART[spot] * RAD;
  const real = [fish * Math.cos(phi), fish * Math.sin(phi)];
  const found = new Map();
  for (const candidate of orbit(real, angle)) {
    const need = (from) => Math.hypot(candidate.point[0] - from[0], candidate.point[1] - from[1]);
    for (const shift of [1e-6, -1e-6]) {
      const from = eyeAt(angle, eye, shift);
      const goal = need(from);
      const seen = trace(angle, from, candidate.point, {
        pass(pos, dir, best, travelled, bounces) {
          if (bounces === 0) return false;
          const wx = real[0] - pos[0];
          const wy = real[1] - pos[1];
          const along = wx * dir[0] + wy * dir[1];
          const off = Math.abs(wx * dir[1] - wy * dir[0]);
          return along > 1e-9 && along < best && off < 1e-7 && Math.abs(travelled + along - goal) < 1e-6;
        },
      });
      if (seen) {
        const at = (((Math.atan2(candidate.point[1], candidate.point[0]) / RAD) % 360) + 360) % 360;
        found.set(keyOf(candidate.point), { at: Math.round(at * 1e4) / 1e4, flip: candidate.odd });
        break;
      }
    }
  }
  return [...found.values()].sort((a, b) => a.at - b.at);
}

/** 눈에 보이는 물고기는 모두 몇 마리인가(진짜 포함, 광선 추적) */
export const bruteCount = (angle, spot, options) => bruteCopies(angle, spot, options).length + 1;

/**
 * 눈에 보이는 거울의 비친 모습(진짜 거울 둘은 빼고): 두 거울 위의 한 점(경첩에서 0.5)을 거울의 직선에 거듭 비춘 점들 가운데,
 * 눈에서 그 점 쪽으로 쏜 빛이 진짜 거울의 그 점에 그만큼의 길이로 닿는 것. 경첩에서 본 자리(도, 정수로 반올림)로 적는다.
 */
export function bruteLines(angle) {
  const t = angle * RAD;
  const marks = [
    [0.5, 0],
    [0.5 * Math.cos(t), 0.5 * Math.sin(t)],
  ];
  const lines = new Set();
  for (const mark of marks) {
    for (const candidate of orbit(mark, angle)) {
      const at = Math.round(((((Math.atan2(candidate.point[1], candidate.point[0]) / RAD) % 360) + 360) % 360) * 1e4) / 1e4;
      // 진짜 거울 위의 점(다른 거울의 점이 비쳐 진짜 거울에 겹친 것)은 뺀다
      if (Math.abs(at) < 1e-6 || Math.abs(at - 360) < 1e-6 || Math.abs(at - angle) < 1e-6) continue;
      for (const shift of [1e-6, -1e-6]) {
        const from = eyeAt(angle, 0.85, shift);
        const goal = Math.hypot(candidate.point[0] - from[0], candidate.point[1] - from[1]);
        const seen = trace(angle, from, candidate.point, {
          hit(pos, travelled) {
            return marks.some((point) => Math.hypot(pos[0] - point[0], pos[1] - point[1]) < 1e-6) && Math.abs(travelled - goal) < 1e-6;
          },
        });
        if (seen) {
          lines.add(Math.round(at));
          break;
        }
      }
    }
  }
  return [...lines].sort((a, b) => a - b);
}
