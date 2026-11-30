// 모자 퍼즐을 풀이 프로그램과 다른 방법으로 따진다. src/core/hats.js의 함수는 쓰지 않는다.
// 풀이 프로그램은 "모두가 아는 남은 그림"을 하나 들고 가며 대답마다 줄인다. 여기서는 그림마다 지금까지의 대답을 글자로 적어 두고,
// 친구 i가 그림 w에서 아는지는 "i가 보는 모자가 w와 같고, 지금까지의 대답 글자가 w와 같은 모든 그림"에서 i의 모자가 같은지로 본다.
// 그림은 0과 1의 줄(1이 빨간 모자)이다. 줄은 0번이 맨 뒤, 끝 번이 맨 앞이고 모두 앞을 본다.

/** 알림에 맞는가(빨간 모자 수로) */
export function bruteAllows(say, n, reds) {
  switch (say.kind) {
    case 'least':
      return reds >= say.k;
    case 'exact':
      return reds === say.k;
    case 'box':
      return reds <= say.red && n - reds <= say.blue;
    default:
      return true;
  }
}

/** 알림에 맞는 그림을 모두(0과 1의 줄) */
export function bruteWorlds(n, say) {
  const worlds = [];
  const walk = (prefix) => {
    if (prefix.length === n) {
      const reds = prefix.filter((hat) => hat === 1).length;
      if (bruteAllows(say, n, reds)) worlds.push(prefix);
      return;
    }
    walk([...prefix, 0]);
    walk([...prefix, 1]);
  };
  walk([]);
  return worlds;
}

/** i가 j의 모자를 보는가 */
const sees = (shape, i, j) => i !== j && (shape === 'circle' || j > i);
/** step번째 물음에 i가 대답하는가 */
const speaks = (shape, n, step, i) => shape === 'circle' || (step - 1) % n === i;
/** i에게 u와 w가 같게 보이는가 */
const sameView = (shape, u, w, i) => u.every((hat, j) => !sees(shape, i, j) || hat === w[j]);

/**
 * 그림마다 steps번의 대답 글자(물음마다 친구 수만큼의 글자: K 알아요, - 몰라요, . 대답하지 않음)
 * @returns {{worlds: number[][], talk: string[][]}}
 */
export function bruteTalk(shape, n, say, steps) {
  const worlds = bruteWorlds(n, say);
  const talk = worlds.map(() => []);
  for (let step = 1; step <= steps; step++) {
    const sofar = talk.map((lines) => lines.join('|'));
    const now = worlds.map((w, wi) =>
      w
        .map((hat, i) => {
          if (!speaks(shape, n, step, i)) return '.';
          const sure = worlds.every((u, ui) => sofar[ui] !== sofar[wi] || !sameView(shape, u, w, i) || u[i] === hat);
          return sure ? 'K' : '-';
        })
        .join(''),
    );
    now.forEach((line, wi) => talk[wi].push(line));
  }
  return { worlds, talk };
}

const indexOf = (worlds, hats) => worlds.findIndex((w) => w.every((hat, i) => hat === hats[i]));

/** 실제 그림 hats의 대답 글자 steps번 */
export function bruteReplies(shape, hats, say, steps) {
  const { worlds, talk } = bruteTalk(shape, hats.length, say, steps);
  return talk[indexOf(worlds, hats)];
}

/** 친구마다 처음 "알아요"라고 한 물음(steps번 안에 없으면 null) */
export function bruteFirst(shape, hats, say, steps) {
  const lines = bruteReplies(shape, hats, say, steps);
  return hats.map((_, i) => {
    const at = lines.findIndex((line) => line[i] === 'K');
    return at < 0 ? null : at + 1;
  });
}

/** 그림마다 실제 그림과 대답이 처음 달라지는 물음(steps번 안에 같으면 null). 그림은 0과 1의 줄을 글자로 이은 것 */
export function bruteGone(shape, hats, say, steps) {
  const { worlds, talk } = bruteTalk(shape, hats.length, say, steps);
  const mine = talk[indexOf(worlds, hats)];
  const gone = new Map();
  worlds.forEach((w, wi) => {
    const at = talk[wi].findIndex((line, s) => line !== mine[s]);
    gone.set(w.join(''), at < 0 ? null : at + 1);
  });
  return gone;
}

/**
 * 아이가 아는 것(알림, 가려지지 않은 모자, 처음 shown번의 대답)에 맞는 그림들
 * @param {{shape: string, hats: number[], say: object, hidden: number[], shown: number}} board
 */
export function bruteCandidates(board) {
  const { shape, hats, say, hidden, shown } = board;
  const { worlds, talk } = bruteTalk(shape, hats.length, say, shown);
  const mine = talk[indexOf(worlds, hats)].join('|');
  return worlds.filter((w, wi) => w.every((hat, i) => hidden.includes(i) || hat === hats[i]) && talk[wi].join('|') === mine);
}

/**
 * 한 친구(who)가 되어 shown번의 대답을 들은 뒤 자기 모자 색을 아는가, 안다면 무슨 색인가
 */
export function bruteKnowsAfter(shape, hats, say, who, shown) {
  const { worlds, talk } = bruteTalk(shape, hats.length, say, shown);
  const mine = talk[indexOf(worlds, hats)].join('|');
  const colors = new Set(worlds.filter((w, wi) => sameView(shape, w, hats, who) && talk[wi].join('|') === mine).map((w) => w[who]));
  return colors.size === 1 ? [...colors][0] : null;
}
