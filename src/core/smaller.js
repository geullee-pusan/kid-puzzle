// "더 작은 판": 하던 판과 규칙이 같고 눈에 띄게 작은 판을 내준다. 순수 함수만 둔다.
// 형식마다 함수가 하나씩 있다. (원래 판, 몇 번째로 여는 작은 판인지) → { board } 또는 null(더 작은 판이 없다).
//   원래 판(origin): { mode, board }. mode는 그 판의 종류(형식이 정한 것), board는 판의 처음 모습
//   차례(turn): 0부터. 같은 원래 판, 같은 차례에는 늘 같은 판이 나온다
// 지키는 것:
//   - 풀이 프로그램으로 확인한 판만 낸다.
//   - 원래 판이 되는 판이면 되는 판만 낸다. 원래 판이 안 되는 판이면 되는 판부터, 안 되는 판과 번갈아 낸다.
//     (안 되는 판부터 내면 첫 작은 판만 보고도 원래 판이 안 되는 판인 줄 알게 된다. 그래서 첫 판은 늘 되는 판이다.)
//   - 한 번에 끝나는 판은 피한다. 더 줄일 수 없으면 가장 작은 뜻 있는 판을 낸다.
//   - 원래 판이 이미 가장 작은 판이면 null을 낸다.
import { allPlacements as blockSpots, checkBoard as checkBlock, solve as solveBlock } from './block.js';
import { checkBoard as checkCode, isLieTable, solveLie, solveTable, universe } from './code.js';
import { makeLie, makeTable } from './code-ladder.js';
import { RULES, checkBoard as checkCoins, fromMask, headCount, solve as solveCoins } from './coins.js';
import { placeDown, solveOnce as solveCups } from './cups-ladder.js';
import { smallBoards as smallLampBoards } from './lamps-ladder.js';
import { smallBoards as smallMachineBoards } from './machine-ladder.js';
import { checkBoard as checkMachine } from './machine.js';
import { checkBoard as checkLamps } from './lamps.js';
import { RANGES as CUP_RANGES, checkBoard as checkCups, downCount, forcedColor } from './cups.js';
import { checkBoard as checkDandelion, smallBoards as smallDandelionBoards } from './dandelion.js';
import { checkBoard as checkDuel, smallBoards } from './duel.js';
import { boxBoards, oneDayBoards, smallFolkBoards, someBoards, usefulQuestions } from './logic-ladder.js';
import { checkBoard as checkLogic, solve as solveLogic } from './logic.js';
import { checkBoard as checkMaze, smallBoards as smallMazeBoards } from './maze.js';
import { createRng, randInt, seedFrom } from './rng.js';
import { checkBoard as checkRulehunt, smallBoards as smallRuleBoards } from './rulehunt.js';
import { smallBoards as smallRoomBoards } from './rooms-ladder.js';
import { checkBoard as checkRooms } from './rooms.js';
import { smallBoards as smallSplitBoards } from './split-ladder.js';
import { smallBoards as smallEyeBoards } from './eyeball-ladder.js';
import { checkBoard as checkEyeball, solve as solveEyeball } from './eyeball.js';
import { smallBoards as smallCutBoards } from './cutpaste-ladder.js';
import { checkBoard as checkCutpaste, solve as solveCutpaste } from './cutpaste.js';
import { smallBoards as smallFoldBoards } from './fold-ladder.js';
import { checkBoard as checkFold, solve as solveFold } from './fold.js';
import { checkBoard as checkDomino, playable as playableDomino, smallBoards as smallDominoBoards } from './domino.js';
import { checkBoard as checkPieces, smallBoards as smallPieceBoards } from './pieces.js';
import { checkBoard as checkMagic, smallLists as smallMagicLists, solve as solveMagic } from './magic.js';
import { checkBoard as checkApart, smallBoards as smallApartBoards } from './apart.js';
import { smallBoards as smallKeymazeBoards } from './keymaze-ladder.js';
import { checkBoard as checkKeymaze, solve as solveKeymaze } from './keymaze.js';
import { smallBoards as smallCipherBoards } from './cipher-ladder.js';
import { checkBoard as checkCipher } from './cipher.js';
import { smallBoards as smallSeqpathBoards } from './seqpath-ladder.js';
import { checkBoard as checkSeqpath } from './seqpath.js';
import { smallBoards as smallPancakeBoards } from './pancake-ladder.js';
import { checkBoard as checkPancake } from './pancake.js';
import { smallBoards as smallProductBoards } from './product-ladder.js';
import { checkBoard as checkProduct } from './product.js';
import { checkBoard as checkSim, smallBoards as smallSimBoards, solve as solveSim } from './sim.js';
import { smallBoards as smallMatchesBoards } from './matches-ladder.js';
import { checkBoard as checkMatches } from './matches.js';
import { smallBoards as smallFairBoards } from './fair-ladder.js';
import { checkBoard as checkFair } from './fair.js';
import { smallBoards as smallRowflipBoards } from './rowflip-ladder.js';
import { checkBoard as checkRowflip, solve as solveRowflip } from './rowflip.js';
import { checkBoard as checkFoxrabbit, smallBoards as smallFoxrabbitBoards } from './foxrabbit.js';
import { smallBoards as smallPinsBoards } from './pins-ladder.js';
import { checkBoard as checkPins } from './pins.js';
import { smallBoards as smallNetBoards } from './net-ladder.js';
import { checkBoard as checkNet } from './net.js';
import { smallBoards as smallRegionmapBoards } from './regionmap-ladder.js';
import { checkBoard as checkRegionmap } from './regionmap.js';
import { smallBoards as smallBlackholeBoards } from './blackhole-ladder.js';
import { checkBoard as checkBlackhole } from './blackhole.js';
import { smallBoards as smallTowerBoards } from './tower-ladder.js';
import { checkBoard as checkTower } from './tower.js';
import { smallBoards as smallRacetrackBoards } from './racetrack-ladder.js';
import { checkBoard as checkRacetrack } from './racetrack.js';
import { smallBoards as smallDiscpairBoards, solveOnce as solveDiscpair } from './discpair-ladder.js';
import { checkBoard as checkDiscpair } from './discpair.js';
import { smallBoards as smallTilingsBoards } from './tilings-ladder.js';
import { checkBoard as checkTilings, keysOf as keysOfTilings, strip as tilingsStrip } from './tilings.js';
import { smallBoards as smallFingersBoards } from './fingers-ladder.js';
import { checkBoard as checkFingers } from './fingers.js';
import { smallBoards as smallSignsBoards } from './signs-ladder.js';
import { checkBoard as checkSigns, solve as solveSigns } from './signs.js';
import { smallBoards as smallViewsBoards } from './views-ladder.js';
import { checkBoard as checkViews } from './views.js';
import { smallBoards as smallSlideBoards, solveOnce as solveSlide } from './slide-ladder.js';
import { checkBoard as checkSlide } from './slide.js';
import { smallBoards as smallFourdigitsBoards } from './fourdigits-ladder.js';
import { checkBoard as checkFourdigits } from './fourdigits.js';
import { possibleOf as possibleYesno, smallBoards as smallYesnoBoards } from './yesno-ladder.js';
import { checkBoard as checkYesno } from './yesno.js';
import { possibleOf as possibleDegree, smallBoards as smallDegreeBoards } from './degree-ladder.js';
import { checkBoard as checkDegree } from './degree.js';
import { possibleOf as possibleNopay, smallBoards as smallNopayBoards } from './nopay-ladder.js';
import { checkBoard as checkNopay } from './nopay.js';
import { smallBoards as smallPigBoards } from './pig-ladder.js';
import { checkBoard as checkPig } from './pig.js';
import { smallBoards as smallSeqgridBoards } from './seqgrid-ladder.js';
import { checkBoard as checkSeqgrid } from './seqgrid.js';
import { smallBoards as smallEraseBoards, solveOnce as solveErase } from './erase-ladder.js';
import { checkBoard as checkErase } from './erase.js';
import { smallBoards as smallRulerBoards } from './ruler-ladder.js';
import { checkBoard as checkRuler } from './ruler.js';
import { smallBoards as smallHatsBoards } from './hats-ladder.js';
import { checkBoard as checkHats } from './hats.js';
import { smallBoards as smallChordsBoards } from './chords-ladder.js';
import { checkBoard as checkChords } from './chords.js';
import { smallBoards as smallFlowerbedBoards, solveOnce as solveFlowerbed } from './flowerbed-ladder.js';
import { checkBoard as checkFlowerbed } from './flowerbed.js';
import { smallBoards as smallDiagonalBoards } from './diagonal-ladder.js';
import { checkBoard as checkDiagonal } from './diagonal.js';
import { smallBoards as smallTrainBoards } from './train-ladder.js';
import { checkBoard as checkTrain } from './train.js';
import { smallBoards as smallPizzaBoards } from './pizza-ladder.js';
import { checkBoard as checkPizza } from './pizza.js';
import { smallBoards as smallTetraBoards, solveOnce as solveTetra } from './tetra-ladder.js';
import { checkBoard as checkTetra } from './tetra.js';
import { smallBoards as smallBiggerBoards } from './bigger-ladder.js';
import { checkBoard as checkBigger } from './bigger.js';
import { smallBoards as smallRhymeBoards } from './rhyme-ladder.js';
import { checkBoard as checkRhyme } from './rhyme.js';
import { smallBoards as smallChangeBoards } from './change-ladder.js';
import { checkBoard as checkChange } from './change.js';
import { smallBoards as smallSquaresBoards } from './squares-ladder.js';
import { checkBoard as checkSquares } from './squares.js';
import { smallBoards as smallRandomBoards } from './random-ladder.js';
import { checkBoard as checkRandom } from './random.js';
import { smallBoards as smallBirdsBoards, solveOnce as solveBirds } from './birds-ladder.js';
import { checkBoard as checkBirds } from './birds.js';
import { smallBoards as smallPentoBoards, solveOnce as solvePento } from './pento-ladder.js';
import { checkBoard as checkPento } from './pento.js';
import { smallBoards as smallGuess3Boards } from './guess3-ladder.js';
import { checkBoard as checkGuess3 } from './guess3.js';
import { smallBoards as smallLineupBoards } from './lineup-ladder.js';
import { checkBoard as checkLineup } from './lineup.js';
import { smallBoards as smallDoorsBoards } from './doors-ladder.js';
import { checkBoard as checkDoors } from './doors.js';
import { smallBoards as smallPentogameBoards } from './pentogame-ladder.js';
import { checkBoard as checkPentogame } from './pentogame.js';
import { smallBoards as smallChairBoards, solveOnce as solveChair } from './chair-ladder.js';
import { checkBoard as checkChair } from './chair.js';
import { smallBoards as smallDframeBoards, solveOnce as solveDframe } from './dframe-ladder.js';
import { checkBoard as checkDframe } from './dframe.js';
import { smallBoards as smallSnakeBoards } from './snake-ladder.js';
import { checkBoard as checkSnake } from './snake.js';
import { smallBoards as smallPilesBoards, solveOnce as solvePiles } from './piles-ladder.js';
import { checkBoard as checkPiles } from './piles.js';
import { smallBoards as smallPouchBoards } from './pouch-ladder.js';
import { checkBoard as checkPouch } from './pouch.js';
import { smallBoards as smallVineBoards } from './vine-ladder.js';
import { checkBoard as checkVine } from './vine.js';
import { smallBoards as smallTwocolorBoards, solveOnce as solveTwocolor } from './twocolor-ladder.js';
import { checkBoard as checkTwocolor } from './twocolor.js';
import { smallBoards as smallFairruleBoards } from './fairrule-ladder.js';
import { checkBoard as checkFairrule, solve as solveFairrule } from './fairrule.js';
import { smallBoards as smallPegjumpBoards, solveOnce as solvePegjump } from './pegjump-ladder.js';
import { checkBoard as checkPegjump } from './pegjump.js';
import { smallBoards as smallOrchardBoards } from './orchard-ladder.js';
import { checkBoard as checkOrchard } from './orchard.js';
import { smallBoards as smallTwopieceBoards } from './twopiece-ladder.js';
import { checkBoard as checkTwopiece, solve as solveTwopiece } from './twopiece.js';
import { smallBoards as smallHundredBoards } from './hundred-ladder.js';
import { checkBoard as checkHundred } from './hundred.js';
import { smallBoards as smallCardgapBoards } from './cardgap-ladder.js';
import { checkBoard as checkCardgap, solve as solveCardgap } from './cardgap.js';
import { smallBoards as smallJugsBoards, solveOnce as solveJugs } from './jugs-ladder.js';
import { checkBoard as checkJugs } from './jugs.js';
import { smallBoards as smallNosquareBoards } from './nosquare-ladder.js';
import { checkBoard as checkNosquare } from './nosquare.js';
import { smallBoards as smallMirrorsBoards } from './mirrors-ladder.js';
import { checkBoard as checkMirrors } from './mirrors.js';
import { smallBoards as smallRemakeBoards, solveOnce as solveRemake } from './remake-ladder.js';
import { checkBoard as checkRemake } from './remake.js';
import { smallBoards as smallFarawayBoards } from './faraway-ladder.js';
import { checkBoard as checkFaraway } from './faraway.js';
import { smallBoards as smallBoxesBoards } from './boxes-ladder.js';
import { checkBoard as checkBoxes } from './boxes.js';
import { smallBoards as smallAllrectsBoards } from './allrects-ladder.js';
import { checkBoard as checkAllrects } from './allrects.js';
import { smallBoards as smallLinesplitBoards } from './linesplit-ladder.js';
import { checkBoard as checkLinesplit } from './linesplit.js';
import { smallBoards as smallSamecutBoards } from './samecut-ladder.js';
import { checkBoard as checkSamecut, solve as solveSamecut } from './samecut.js';
import { smallBoards as smallStakeBoards } from './stake-ladder.js';
import { checkBoard as checkStake } from './stake.js';
import { smallBoards as smallFourtriBoards } from './fourtri-ladder.js';
import { checkBoard as checkFourtri } from './fourtri.js';
import { smallBoards as smallRiddlesBoards } from './riddles-ladder.js';
import { checkBoard as checkRiddles } from './riddles.js';
import { checkTask as checkCorner, smallBoards as smallCornerBoards } from './corner-ladder.js';
import { smallBoards as smallLastdigitBoards } from './lastdigit-ladder.js';
import { checkBoard as checkLastdigit } from './lastdigit.js';
import { smallBoards as smallHatgameBoards } from './hatgame-ladder.js';
import { checkBoard as checkHatgame } from './hatgame.js';
import { smallBoards as smallLiftBoards } from './lift-ladder.js';
import { checkBoard as checkLift, solve as solveLift } from './lift.js';
import { smallBoards as smallGuessbigBoards } from './guessbig-ladder.js';
import { checkBoard as checkGuessbig } from './guessbig.js';
import { smallBoards as smallPetalsBoards } from './petals-ladder.js';
import { checkBoard as checkPetals } from './petals.js';
import { checkBoard as checkSplit, solve as solveSplit } from './split.js';
import { solveOnce as solveRiver } from './river-ladder.js';
import { castOf as castOfRiver, checkBoard as checkRiver } from './river.js';
import { checkBoard as checkSwap } from './swap.js';
import { solveOnce as solveSwapOnce } from './swap-ladder.js';
import { cardsUpTo, checkBoard as checkTax, plainN } from './tax.js';
import { MIN_SIZE, PIECES, checkBoard as checkTile, deadCells, solve as solveTile, solveWall as solveTileWall, xyOf } from './tile.js';
import { famousShape, plainBridges, randomBridges, randomFigure, randomTwin, tooPlain } from './trace-ladder.js';
import { checkFigure, fixesOf, solve as solveTrace } from './trace.js';
import { smallBoards as smallUntangleBoards } from './untangle-ladder.js';
import { checkBoard as checkUntangle, isPlanar } from './untangle.js';

/** 한 판을 고르려고 다시 뽑아 보는 횟수의 위 끝. 실제로는 넘지 않는다(테스트로 확인한다). */
const MAX_TRIES = 3000;

function shuffled(rng, list) {
  const items = list.slice();
  for (let index = items.length - 1; index > 0; index--) {
    const other = randInt(rng, 0, index);
    [items[index], items[other]] = [items[other], items[index]];
  }
  return items;
}

/**
 * 되는 판의 목록(yes)과 안 되는 판의 목록(no)에서 이번 차례의 판을 고른다.
 * 원래 판이 되는 판이면 되는 판만 차례로 낸다. 안 되는 판이면 되는 판부터, 안 되는 판과 번갈아 낸다.
 * 첫 작은 판은 원래 판이 되든 안 되든 되는 판이다. 첫 판만 보고 원래 판의 답을 알 수 없게 하려는 것이다.
 * 한쪽 목록이 비어 있으면 다른 쪽만 차례로 낸다. 되는 판에서 안 되는 판만 남으면 내지 않는다.
 */
export function pickByTurn(lists, originPossible, turn) {
  const { yes, no } = lists;
  if (originPossible) return yes.length > 0 ? yes[turn % yes.length] : null;
  if (no.length === 0) return yes.length > 0 ? yes[turn % yes.length] : null;
  if (yes.length === 0) return no[turn % no.length];
  const at = Math.floor(turn / 2);
  return turn % 2 === 0 ? yes[at % yes.length] : no[at % no.length];
}

// ---- 동전 뒤집기: 같은 뒤집는 규칙과 모양, 동전을 둘 줄인 판 ----

/** 규칙마다 작은 판의 동전 수의 아래 끝. 이보다 적으면 한 번에 끝나는 판뿐이다 */
export const COIN_FLOOR = { any2: 3, any3: 4, adj3: 4 };

/** 동전이 n개인 판을 모두 풀어서 되는 판과 안 되는 판으로 가른다. 뻔하지 않은 판을 앞에 둔다. */
function coinLists(origin, n) {
  const { shape, rule } = origin.board;
  const rng = createRng(seedFrom('coins-smaller', JSON.stringify(origin.board), n));
  const groups = { yes: { good: [], plain: [] }, no: { good: [], plain: [] } };
  for (let mask = 1; mask < 1 << n; mask++) {
    const board = { n, shape, rule, coins: fromMask(mask, n) };
    const solution = solveCoins(board);
    const heads = headCount(board.coins);
    // 뻔한 판: 한 번에 끝나는 되는 판, 앞면이 하나뿐인 안 되는 판
    const good = solution.possible ? solution.min >= 2 : heads >= 2;
    groups[solution.possible ? 'yes' : 'no'][good ? 'good' : 'plain'].push(board);
  }
  const allHeads = origin.board.coins.every((coin) => coin === 1);
  const order = ({ good, plain }) => {
    const list = [...shuffled(rng, good), ...(good.length < 2 ? shuffled(rng, plain) : [])];
    // 모두 앞면인 판에서 왔으면 모두 앞면인 판을 맨 앞에 둔다.
    if (!allHeads) return list;
    const full = list.findIndex((board) => headCount(board.coins) === n);
    return full > 0 ? [list[full], ...list.slice(0, full), ...list.slice(full + 1)] : list;
  };
  return { yes: order(groups.yes), no: order(groups.no) };
}

export function smallerCoins(origin, turn = 0) {
  const { board } = origin;
  if (checkCoins(board) !== null) return null;
  const n = Math.max(board.n - 2, COIN_FLOOR[board.rule]);
  if (n >= board.n) return null;
  const possible = solveCoins(board).possible;
  const lists = coinLists(origin, n);
  // 안 되는 판에서 왔는데 그 크기에 안 되는 판이 없으면(작은 고리), 안 되는 판이 있는 더 작은 크기에서 찾는다.
  for (let size = n - 1; !possible && lists.no.length === 0 && size >= RULES[board.rule].count; size--) lists.no = coinLists(origin, size).no;
  const small = pickByTurn(lists, possible, turn);
  return small ? { board: small } : null;
}

// ---- 한붓그리기: 점이 넷이나 다섯인 그림. 시작점 고르기와 고치기는 같은 물음의 작은 그림 ----

export const TRACE_COUNTS = [4, 5];
const TRACE_GRID = [3, 3];
const TRACE_EXTRA = [1, 3];

function smallFigure(rng, counts, accept) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const figure = randomFigure(rng, counts[randInt(rng, 0, counts.length - 1)], TRACE_GRID, TRACE_EXTRA);
    if (!figure || tooPlain(figure)) continue;
    if (accept(figure, solveTrace(figure))) return figure;
  }
  return null;
}

/** 다리 건너기의 작은 판: 섬 셋이나 넷. 섬이 셋이면 늘 되는 판이다(안 되는 판에는 다리가 홀수 개 모인 섬이 넷 있어야 한다) */
export const BRIDGE_COUNTS = [3, 4];
const BRIDGE_GRID = [3, 2];
/** 닮은 두 그림의 작은 판: 한쪽 그림의 점이 다섯. 점이 넷인 그림으로는 하나만 되는 뻔하지 않은 두 그림을 거의 만들 수 없다 */
export const TWIN_COUNTS = [5];

function smallBridges(rng, counts, want) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const figure = randomBridges(rng, counts[randInt(rng, 0, counts.length - 1)], BRIDGE_GRID, [0, 1], [1, 2]);
    if (!figure || plainBridges(figure) || famousShape(figure)) continue;
    if (solveTrace(figure).possible === want) return figure;
  }
  return null;
}

export function smallerTrace(origin, turn = 0) {
  const { board, mode } = origin;
  if (checkFigure(board) !== null) return null;
  if (mode === 'bridge') {
    // 다리 건너기: 섬이 적은 다리 판. 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 안 되는 판과 번갈아 낸다.
    const counts = BRIDGE_COUNTS.filter((count) => count < board.points.length);
    if (counts.length === 0) return null;
    const want = solveTrace(board).possible || turn % 2 === 0;
    const rng = createRng(seedFrom('trace-smaller', mode, want ? 'yes' : 'no', JSON.stringify(board), turn));
    return wrap(smallBridges(rng, counts, want) ?? smallBridges(rng, counts, true));
  }
  if (mode === 'twin') {
    // 닮은 두 그림: 한쪽 그림의 점이 더 적은 닮은 두 그림
    const counts = TWIN_COUNTS.filter((count) => count < board.split);
    if (counts.length === 0) return null;
    const rng = createRng(seedFrom('trace-smaller', mode, JSON.stringify(board), turn));
    for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
      const made = randomTwin(rng, counts[randInt(rng, 0, counts.length - 1)], TRACE_GRID, TRACE_EXTRA);
      if (made) return { board: made.board };
    }
    return null;
  }
  const counts = TRACE_COUNTS.filter((count) => count < board.points.length);
  if (counts.length === 0) return null;
  const rngOf = (kind) => createRng(seedFrom('trace-smaller', mode, kind, JSON.stringify(board), turn));
  // 펜 몇 번 떼기: 한 번에 그을 수 없는 한 덩어리 그림
  if (mode === 'pen') return wrap(smallFigure(rngOf('pen'), counts, (_, solution) => !solution.possible && solution.pieces === 1));
  // 시작점 고르기: 시작할 수 있는 점이 꼭 둘인 그림. 고치기: 한 군데 고쳐서 되는 그림이 되는 안 되는 그림
  if (mode === 'start') return wrap(smallFigure(rngOf('start'), counts, (_, solution) => solution.possible && solution.starts.length === 2));
  if (mode === 'fix') return wrap(smallFigure(rngOf('fix'), counts, (figure, solution) => !solution.possible && fixesOf(figure).length > 0));
  const possible = solveTrace(board).possible;
  const want = possible || turn % 2 === 1;
  const found = smallFigure(rngOf(want ? 'yes' : 'no'), counts, (_, solution) => solution.possible === want);
  // 점이 넷인 그림에는 뻔하지 않은 안 되는 그림이 없다. 그때는 되는 그림을 낸다.
  return wrap(found ?? smallFigure(rngOf('yes'), counts, (_, solution) => solution.possible));
}

const wrap = (board) => (board ? { board } : null);

// ---- 숫자 추리: 숫자 1~4로 만든 두 자리 암호. 표만 보고 알아내기는 두 자리 표, 역할 바꾸기는 두 자리 ----
// 자리만 알려 주는 표와 한 번 거짓말하는 표도 두 자리 표, 카드 세 장 맞히기는 카드 1~5 가운데 두 장이다.

export const SMALL_CODE = { length: 2, digits: '1234', rows: [2, 3] };
/** 한 번 거짓말하는 표의 작은 판의 줄 수, 카드 맞히기의 작은 판의 카드(임시) */
export const SMALL_LIE_ROWS = [3, 4];
export const SMALL_CARDS = '12345';

export function smallerCode(origin, turn = 0) {
  const { board } = origin;
  if (checkCode(board) !== null) return null;
  const { length, digits, rows } = SMALL_CODE;
  if (board.length <= length) return null;
  const { mode } = board;
  if (mode === 'referee') return { board: { mode, length, digits } };
  if (mode === 'guess' || mode === 'cards') {
    // 암호(카드 묶음)는 원래 판마다 정해 둔 차례로 돈다. 그래서 이어서 여는 두 판의 암호는 늘 다르다.
    const cards = mode === 'cards' ? SMALL_CARDS : digits;
    const secrets = shuffled(createRng(seedFrom('code-smaller', JSON.stringify(board))), universe(mode, length, cards));
    return { board: { mode, length, digits: cards, secret: secrets[turn % secrets.length] } };
  }
  const rng = createRng(seedFrom('code-smaller', JSON.stringify(board), turn));
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    if (mode === 'lie') {
      const made = makeLie(rng, length, digits, SMALL_LIE_ROWS);
      if (made && isLieTable(length, digits, made.rows) && solveLie(length, digits, made.rows).secret === made.secret) return { board: { mode, length, digits, rows: made.rows } };
      continue;
    }
    const made = makeTable(rng, length, digits, rows, mode);
    if (!made) continue;
    // 풀이 프로그램으로 다시 확인한다: 모든 후보를 따져서 답이 꼭 하나다.
    const solved = solveTable(length, digits, made.rows);
    if (solved.count === 1 && solved.secret === made.secret) return { board: { mode, length, digits, rows: made.rows } };
  }
  return null;
}

// ---- 자리 바꾸기: 개구리는 양쪽에서 한 마리씩 줄인 판, 짝 짓기와 묶어 옮기기는 돌을 둘씩(셋씩 쌓기는 셋씩) 줄인 판 ----

export function smallerSwap(origin, turn = 0) {
  const { board } = origin;
  if (checkSwap(board) !== null) return null;
  if (board.kind === 'frogs') {
    const left = Math.max(1, board.left - 1);
    const right = Math.max(1, board.right - 1);
    if (left === board.left && right === board.right) return null;
    // 양쪽 수가 다른 판은 한 번씩 좌우를 뒤집어 낸다.
    return { board: turn % 2 === 1 ? { kind: 'frogs', left: right, right: left } : { kind: 'frogs', left, right } };
  }
  // 묶어 옮기기: 돌을 둘씩 줄인 판(모두 되는 판). 돌 6개(4번)가 되는 가장 작은 판이다.
  if (board.kind === 'carry') {
    const yes = [];
    for (let n = board.n - 2; n >= SWAP_CARRY_FLOOR; n -= 2) yes.push({ kind: 'carry', n });
    return wrap(pickByTurn({ yes, no: [] }, true, turn));
  }
  // 짝 짓기와 셋씩 쌓기: 돌이 건너뛸 수 있는 가장 작은 판(건너뛰는 수 + 2개)까지만 줄인다.
  const { skip } = board;
  const group = board.group ?? 2;
  const shape = (n) => (group === 3 ? { kind: 'pairs', n, skip, group } : { kind: 'pairs', n, skip });
  const possible = solveSwapOnce(board).possible;
  const lists = { yes: [], no: [] };
  for (let n = board.n - 1; n >= skip + 2; n--) {
    const small = shape(n);
    const works = solveSwapOnce(small).possible;
    // 같은 쪽(되는 판이면 되는 판)은 돌을 둘씩(셋씩 쌓기는 셋씩) 줄인 판만, 안 되는 판에서 견줘 볼 되는 판은 더 작은 판이면 어느 것이나
    if (works === possible ? (board.n - n) % group === 0 : works) lists[works ? 'yes' : 'no'].push(small);
  }
  return wrap(pickByTurn(lists, possible, turn));
}

/** 묶어 옮기기의 작은 판의 돌의 수의 아래 끝(4개는 안 되는 판이다) */
export const SWAP_CARRY_FLOOR = 6;

// ---- 조각 덮기: 같은 조각, 한 단 작은 판. 뺀 칸은 원래 판과 닮은 자리 ----

/** 한 변의 칸 수를 한 단 줄인다(8 → 5 → 4, 7 → 4, 6 → 4). 4칸과 3칸은 그대로다 */
export const TILE_DOWN = { 8: 5, 7: 4, 6: 4, 5: 4 };
/** 뺀 칸이 이보다 많은 판(직접 만든 판)은 작은 판을 내지 않는다. 따질 판이 너무 많아진다 */
const TILE_MAX_HOLES = 2;

function downSize(piece, w, h) {
  const next = [TILE_DOWN[w] ?? w, TILE_DOWN[h] ?? h];
  if (next[0] !== w || next[1] !== h) return next;
  // 도미노는 4×4에서 한 줄을 더 줄인다(4×3). 세 칸 조각은 4×4가 가장 작은 판이다.
  if (piece === 'domino' && w === 4 && h === 4) return [4, MIN_SIZE];
  return null;
}

/** 그 크기에서 칸을 count개 뺀 판을 모두 풀어서 되는 판과 안 되는 판으로 가른다. 한 번 구한 것은 적어 둔다. */
const tileMemo = new Map();
function tileLists(piece, w, h, count) {
  const key = `${piece}-${w}-${h}-${count}`;
  if (tileMemo.has(key)) return tileMemo.get(key);
  const lists = { yes: [], no: [] };
  const dead = [];
  const visit = (holes, from) => {
    if (holes.length === count) {
      const board = { w, h, piece, holes };
      const { possible } = solveTile(board);
      if (possible === true) lists.yes.push(holes);
      // 처음부터 조각이 들어갈 수 없는 빈칸이 보이는 판은 뒤로 미룬다(해 보지 않아도 알 수 있어서).
      else if (possible === false) (deadCells(board).length > 0 ? dead : lists.no).push(holes);
      return;
    }
    for (let cell = from; cell < w * h; cell++) visit([...holes, cell], cell + 1);
  };
  visit([], 0);
  if (lists.no.length === 0) lists.no = dead;
  tileMemo.set(key, lists);
  return lists;
}

/** 뺀 칸들이 원래 판의 뺀 칸(작은 판의 자리로 옮긴 것)에서 얼마나 떨어져 있는가 */
function holeDistance(shell, holes, targets) {
  const gap = (hole, [tx, ty]) => {
    const [x, y] = xyOf(shell, hole);
    return Math.hypot(x - tx, y - ty);
  };
  if (holes.length === 0) return 0;
  if (holes.length === 1) return gap(holes[0], targets[0]);
  return Math.min(gap(holes[0], targets[0]) + gap(holes[1], targets[1]), gap(holes[0], targets[1]) + gap(holes[1], targets[0]));
}

/**
 * 빠진 칸이 없는 네모 판(네 칸 조각 덮기, 금 없는 벽)의 작은 판: 가로와 세로가 원래 판보다 크지 않고 칸이 더 적은 판.
 * 가장 작은 판부터 줄 세우고(작은 판일수록 본 것을 원래 판에 가져가기 쉽다), 되는 판과 안 되는 판으로 갈라 차례로 낸다.
 * 칸 수만으로 갈리는 판(조각의 칸 수로 나누어떨어지지 않는 판)은 내지 않는다.
 */
function smallerPlain(board, works, possible, turn) {
  const size = PIECES[board.piece];
  const lists = { yes: [], no: [] };
  const sizes = [];
  for (let w = MIN_SIZE; w <= board.w; w++) {
    for (let h = MIN_SIZE; h <= board.h; h++) if (w * h < board.w * board.h && (w * h) % size === 0) sizes.push([w, h]);
  }
  // 칸이 적은 판부터, 같으면 원래 판과 꼴이 닮은 판(가로와 세로의 차이가 원래 판과 가까운 판)부터
  const shape = board.w - board.h;
  sizes.sort((a, b) => a[0] * a[1] - b[0] * b[1] || Math.abs(a[0] - a[1] - shape) - Math.abs(b[0] - b[1] - shape) || a[0] - b[0]);
  for (const [w, h] of sizes) {
    const small = { w, h, piece: board.piece, holes: [] };
    const result = works(small);
    if (result === true) lists.yes.push(small);
    else if (result === false) lists.no.push(small);
  }
  return wrap(pickByTurn(lists, possible, turn));
}

export function smallerTile(origin, turn = 0) {
  const { board } = origin;
  if (checkTile(board) !== null || board.holes.length > TILE_MAX_HOLES) return null;
  // 금 없는 벽: 도미노, 빠진 칸이 없는 작은 네모 판
  if (origin.mode === 'wall') {
    const works = (item) => solveTileWall(item).possible;
    return smallerPlain(board, works, works(board), turn);
  }
  // 되는 자리 고르기: 한 단 작은 정사각형 판(늘 되는 자리가 있다). 4×4가 가장 작은 판이다
  if (origin.mode === 'pick') {
    const side = TILE_DOWN[board.w];
    return side && board.w === board.h ? { board: { w: side, h: side, piece: board.piece, holes: [] } } : null;
  }
  // 네 칸 조각: 같은 조각, 빠진 칸이 없는 작은 네모 판
  if (PIECES[board.piece] === 4 && board.holes.length === 0) {
    const works = (item) => solveTile(item).possible;
    return smallerPlain(board, works, works(board), turn);
  }
  const solution = solveTile(board);
  if (solution.possible === null) return null;
  const { piece } = board;
  for (let size = downSize(piece, board.w, board.h); size !== null; size = downSize(piece, ...size)) {
    const [w, h] = size;
    const shell = { w, h };
    // 원래 판의 뺀 칸을 작은 판의 자리로 옮긴다(구석은 구석으로 간다).
    const targets = board.holes.map((hole) => {
      const [x, y] = xyOf(board, hole);
      return [(x * (w - 1)) / (board.w - 1), (y * (h - 1)) / (board.h - 1)];
    });
    const near = (list) =>
      list
        .map((holes) => ({ holes, far: holeDistance(shell, holes, targets) }))
        // 거리가 같으면 칸 번호가 작은 것부터(늘 같은 차례가 되게)
        .sort((a, b) => a.far - b.far || (a.holes[0] ?? 0) - (b.holes[0] ?? 0) || (a.holes[1] ?? 0) - (b.holes[1] ?? 0))
        .map((item) => item.holes);
    const all = tileLists(piece, w, h, board.holes.length);
    const holes = pickByTurn({ yes: near(all.yes), no: near(all.no) }, solution.possible, turn);
    if (holes) return { board: { w, h, piece, holes: holes.slice() } };
  }
  return null;
}

// ---- 누가 이길까: 같은 게임의 가장 작은 판들을 작은 것부터 차례로 ----

export function smallerDuel(origin, turn = 0) {
  if (checkDuel(origin.board) !== null) return null;
  const list = smallBoards(origin.board);
  return list.length > 0 ? { board: list[turn % list.length] } : null;
}

// ---- 약수 세금: 카드가 넷에서 여섯 장인 판 ----

/** 작은 판의 카드 수. 이 차례대로 낸다(원래 판보다 적은 것만) */
export const TAX_SIZES = [6, 4, 5];

export function smallerTax(origin, turn = 0) {
  if (checkTax(origin.board) !== null) return null;
  // 카드를 골라 놓은 판(직접 만든 판)에는 "같은 식의 더 작은 판"이 없다.
  const n = plainN(origin.board);
  if (n === null) return null;
  const sizes = TAX_SIZES.filter((size) => size < n);
  return sizes.length > 0 ? { board: { cards: cardsUpTo(sizes[turn % sizes.length]) } } : null;
}

// ---- 참말 섬: 주민 셋은 주민 둘로, 상자 셋은 상자 둘로, "적어도 한 명"의 말 둘은 말 하나로,
//      요일 섬의 주민 둘은 주민 하나로, 질문 넷은 질문 둘로. 1단계(주민 둘)의 판과 이미 가장 작은 판에는 없다 ----

/** 작은 판의 주민 수와 상자 수, 요일 판의 주민 수, 질문 판의 질문 수 */
export const LOGIC_SMALL = { people: 2, boxes: 2, dayPeople: 1, questions: 2 };

export function smallerLogic(origin, turn = 0) {
  const { board } = origin;
  if (checkLogic(board) !== null) return null;
  // 원래 판마다 정해 둔 차례로 돈다. 같은 원래 판, 같은 차례에는 늘 같은 판이 나온다.
  const rng = createRng(seedFrom('logic-smaller', JSON.stringify(board)));
  if (board.kind === 'question') {
    // 쓸모 있는 질문 하나와 쓸모없는 질문 하나. 쓸모없는 질문은 차례대로 바꾼다. 질문의 차례는 원래 판과 같다.
    if (board.questions.length <= LOGIC_SMALL.questions) return null;
    const useful = usefulQuestions(board);
    const useless = board.questions.map((_, at) => at).filter((at) => !useful.includes(at));
    if (useful.length === 0 || useless.length === 0) return null;
    const keep = [useful[turn % useful.length], shuffled(rng, useless)[turn % useless.length]].sort((a, b) => a - b);
    return { board: { kind: 'question', people: board.people.slice(), questions: keep.map((at) => board.questions[at]), ask: 'question' } };
  }
  if (board.kind === 'day') {
    // 같은 동물, 같은 거짓말 요일의 주민 하나가 말 한두 개를 한다.
    if (board.people.length <= LOGIC_SMALL.dayPeople) return null;
    const list = shuffled(rng, oneDayBoards(board.lies[0]));
    if (list.length === 0) return null;
    return { board: { kind: 'day', people: board.people.slice(0, 1), lies: [board.lies[0]], says: list[turn % list.length], ask: 'day' } };
  }
  if (origin.mode === 'some') {
    // 5단계(주민 둘, "적어도 한 명"): 같은 주민들의 말 하나뿐인 판. 말이 하나뿐인 판에는 없다.
    if (board.says.length <= 1) return null;
    const list = shuffled(
      rng,
      someBoards().filter((item) => item.says.length === 1),
    );
    return { board: { kind: 'folk', people: board.people.slice(), says: list[turn % list.length].says, ask: 'kinds' } };
  }
  if (board.kind === 'box') {
    if (board.labels.length <= LOGIC_SMALL.boxes) return null;
    // 원래 판의 글과 같은 꼴의 글로만 된 판을 앞에 둔다. 상자 둘에서는 "참인 글은 둘"이나 "거짓인 글은 둘"이어야 답이 하나로 정해진다.
    const types = new Set(board.labels.map((label) => label.t));
    const pool = boxBoards(LOGIC_SMALL.boxes);
    const alike = (item) => item.labels.every((label) => types.has(label.t));
    const list = [...shuffled(rng, pool.filter(alike)), ...shuffled(rng, pool.filter((item) => !alike(item)))];
    const chosen = list[turn % list.length];
    return { board: { kind: 'box', labels: chosen.labels, rule: chosen.rule, ask: 'box' } };
  }
  if (board.people.length <= LOGIC_SMALL.people) return null;
  const road = board.kind === 'road';
  const lists = smallFolkBoards(road);
  // 원래 판이 남는 배정이 없는 판이면, 하나로 정해지는 판부터 남는 배정이 없는 판과 번갈아 낸다. 갈림길 판은 길이 정해지는 판만 낸다.
  const says = pickByTurn({ yes: shuffled(rng, lists.yes), no: shuffled(rng, lists.no) }, solveLogic(board).possible !== false, turn);
  if (!says) return null;
  const people = board.people.slice(0, LOGIC_SMALL.people);
  return { board: road ? { kind: 'road', people, says, ask: 'road' } : { kind: 'folk', people, says, ask: 'kinds' } };
}

// ---- 조각 못 들어가게 막기: 같은 조각, 칸 수가 절반 이하인 네모 판 ----

/** 작은 판의 칸 수는 원래 판의 이만큼 이하다(눈에 띄게 작게) */
export const BLOCK_SHRINK = 1 / 2;

/**
 * 같은 조각의 더 작은 네모 판들. 가로와 세로가 원래 판을 넘지 않고, 칸 수는 절반 이하다.
 * 가로가 긴 판에서는 가로가 긴 판만(세로가 긴 판에서는 세로가 긴 판만) 낸다.
 * 한 칸만 막으면 끝나는 판은 뺀다. 큰 것부터, 같으면 정사각형에 가까운 것부터 줄 세운다.
 */
export function smallBlockBoards(board) {
  const found = [];
  const wide = board.w >= board.h;
  for (let w = 2; w <= board.w; w++) {
    for (let h = 2; h <= board.h; h++) {
      if (w * h > board.w * board.h * BLOCK_SHRINK || (wide ? w < h : w > h)) continue;
      const small = { w, h, piece: board.piece, holes: [] };
      if (blockSpots(small).length === 0) continue;
      const solution = solveBlock(small);
      if (solution.exact && solution.best >= 2) found.push(small);
    }
  }
  return found.sort((a, b) => b.w * b.h - a.w * a.h || Math.abs(a.w - a.h) - Math.abs(b.w - b.h) || b.w - a.w);
}

export function smallerBlock(origin, turn = 0) {
  if (checkBlock(origin.board) !== null) return null;
  const list = smallBlockBoards(origin.board);
  return list.length > 0 ? { board: list[turn % list.length] } : null;
}

// ---- 강 건너기: 같은 종류의 판에서 동물을 줄인 판(코끼리나 생쥐를 줄이고, 할머니와 함께 건너는 동물을 빼고, 엄마와 아기를 한 쌍씩 줄인다) ----

/**
 * 원래 판보다 동물이 적은 같은 종류의 판들. 배는 같다(엄마와 아기는 섬도 같다).
 * 배를 한 번만 보내면 끝나는 판은 뺀다. 원래 판에 가까운 것(동물이 많은 것)부터 줄 세운다.
 */
export function smallRiverBoards(board) {
  const found = [];
  if (board.kind === 'weight') {
    for (let heavy = board.heavy; heavy >= 1; heavy--) {
      for (let light = board.light; light >= 1; light--) {
        if (heavy + light < board.heavy + board.light) found.push({ kind: 'weight', heavy, light });
      }
    }
  } else if (board.kind === 'pets') {
    for (let mask = 1; mask < 1 << board.pets.length; mask++) {
      const pets = board.pets.filter((_, index) => mask & (1 << index));
      if (pets.length < board.pets.length) found.push({ kind: 'pets', pets, seats: board.seats });
    }
  } else {
    for (let pairs = board.pairs - 1; pairs >= RIVER_FLOOR; pairs--) found.push({ kind: 'pairs', pairs, seats: board.seats, island: board.island });
  }
  const size = (item) => castOfRiver(item).length;
  return found
    .filter((item) => checkRiver(item) === null && (solveRiver(item).min ?? 2) >= 2)
    .sort((a, b) => size(b) - size(a) || JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

/** 엄마와 아기 판의 작은 판은 두 쌍까지 줄인다 */
export const RIVER_FLOOR = 2;

export function smallerRiver(origin, turn = 0) {
  if (!origin.board || checkRiver(origin.board) !== null) return null;
  const lists = { yes: [], no: [] };
  for (const board of smallRiverBoards(origin.board)) lists[solveRiver(board).possible ? 'yes' : 'no'].push(board);
  return wrap(pickByTurn(lists, solveRiver(origin.board).possible, turn));
}

// ---- 컵 뒤집기와 세 색 무리: 같은 종류에서 컵이나 방울이를 줄인 판 ----

/** 작은 컵 판의 컵 수는 원래보다 하나나 둘 적게, 한 번에 뒤집는 수보다는 많게 둔다(모두 한 번에 뒤집는 판은 내지 않는다) */
export const CUPS_SHRINK = 2;
/** 작은 방울이 판(셋이 하나로도)의 마릿수는 원래보다 하나에서 셋 적게, 셋 아래로는 줄이지 않는다 */
export const COLORS_SHRINK = 3;
export const COLORS_FLOOR = 3;

/**
 * 원래 판보다 작은 같은 종류의 판들. 컵 판은 한 번에 뒤집는 수가 같다.
 * 한 번에 끝나는 되는 판은 뺀다. 원래 판에 가까운 것(컵이나 방울이가 많은 것)부터 줄 세운다.
 */
export function smallCupsBoards(board) {
  const found = [];
  if (board.kind === 'cups') {
    const floor = Math.max(CUP_RANGES.n[0], board.k + 1);
    const want = downCount(board.cups);
    for (let n = board.n - 1; n >= Math.max(floor, board.n - CUPS_SHRINK); n--) {
      // 엎어진 컵 수는 원래 판의 수에 가까운 것부터
      const downs = Array.from({ length: n }, (_, index) => index + 1).sort((a, b) => Math.abs(a - want) - Math.abs(b - want) || b - a);
      for (const down of downs) {
        const rng = createRng(seedFrom('cups-smaller', JSON.stringify(board), n, down));
        found.push({ kind: 'cups', n, k: board.k, cups: placeDown(n, down, rng) });
      }
    }
  } else {
    const total = board.counts.reduce((sum, count) => sum + count, 0);
    for (let size = total - 1; size >= Math.max(COLORS_FLOOR, total - COLORS_SHRINK); size--) {
      const here = [];
      for (let red = 0; red <= size; red++) {
        for (let blue = 0; blue <= size - red; blue++) {
          const counts = [red, blue, size - red - blue];
          if (counts.filter((count) => count > 0).length < 2) continue;
          // 셋이 하나로는 원래 판처럼 남는 색이 정해진 판만, 같은 색을 남기는 물음으로 낸다.
          if (board.kind === 'merge' && forcedColor(counts) === null) continue;
          // 원래 판과 마릿수가 가까운 것부터
          const far = counts.reduce((sum, count, color) => sum + Math.abs(count - board.counts[color]), 0);
          here.push({ far, board: board.kind === 'merge' ? { kind: 'merge', counts, target: board.target } : { kind: 'colors', counts } });
        }
      }
      here.sort((a, b) => a.far - b.far || a.board.counts.join(',').localeCompare(b.board.counts.join(',')));
      found.push(...here.map((item) => item.board));
    }
  }
  return found.filter((item) => {
    if (checkCups(item) !== null) return false;
    const solved = solveCups(item);
    return solved.possible ? solved.min >= 2 : true;
  });
}

export function smallerCups(origin, turn = 0) {
  if (!origin.board || checkCups(origin.board) !== null) return null;
  const lists = { yes: [], no: [] };
  for (const board of smallCupsBoards(origin.board)) lists[solveCups(board).possible ? 'yes' : 'no'].push(board);
  // 가장 적게 뒤집는 판(모두 되는 판)에서는 되는 판만 낸다.
  const possible = origin.mode === 'fewest' || solveCups(origin.board).possible;
  return wrap(pickByTurn(lists, possible, turn));
}

// ---- 민들레와 바람: 같은 방향 수의, 칸이 더 적은 판 ----

/**
 * 게임은 잘 두었을 때 이기는 쪽이 원래 판과 같은 판(아이가 선 쪽이 그대로 이기거나 진다), 혼자 덮기는 같은 바람 차례로 덮을 수 있는 판.
 * 원래 판에 가까운 것(칸이 많은 것)부터 차례로 낸다. 그런 판이 없으면 null이다.
 */
export function smallerDandelion(origin, turn = 0) {
  if (!origin.board || checkDandelion(origin.board) !== null) return null;
  const list = smallDandelionBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 주사위 미로와 길 세기: 같은 종류에서 갈림길의 줄을 줄인 판 ----

/**
 * 실험 판은 줄을 줄이고(2줄까지), 짝수 판은 3줄까지 줄인다. 표시한 출구가 있는 판은 출구의 자리를 비슷하게 옮긴다(길이 둘 이상인 출구).
 * 막힌 갈림길이 있던 판은 작은 판에도 막힌 갈림길이 남아 길의 수를 바꾸는 판만 낸다.
 * 원래 판에 가까운 것(줄이 많은 것)부터 차례로 낸다. 그런 판이 없으면 null이다.
 */
export function smallerMaze(origin, turn = 0) {
  if (!origin.board || checkMaze(origin.board) !== null) return null;
  const list = smallMazeBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 숨은 규칙 찾기: 같은 숨은 규칙을 더 좁은 범위에서 ----

/**
 * 수 판은 범위를 30, 20, 10으로, 세 수 판은 10으로 줄인다(원래보다 좁은 것만, 넓은 것부터).
 * 처음 받은 것은 그 범위에 드는 것만 남기고, 숨은 규칙이 그 범위에서 돼요와 안 돼요가 둘 이상씩 있는 판만 낸다.
 * 범위가 좁으면 견주어 볼 후보 규칙(크다·작다의 경계)도 줄어든다. 그런 판이 없으면 null이다.
 */
export function smallerRulehunt(origin, turn = 0) {
  if (!origin.board || checkRulehunt(origin.board) !== null) return null;
  const list = smallRuleBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 엉킨 그림 풀기: 점이 더 적은 같은 종류의 그림 ----

/**
 * 풀 수 있는 그림은 점이 하나에서 셋 적은 풀 수 있는 그림을 낸다(점이 넷이면 더 줄이지 않는다).
 * 풀 수 없는 그림은 뼈대(점 다섯을 모두 잇는 그림이나 집 셋과 우물 셋)에서 선 하나를 뺀 그림(되는 판)부터, 뼈대(안 되는 판)와 번갈아 낸다.
 * 원래 판이 이미 뼈대 그대로면 하나 작은 꼴(점 넷을 모두 잇는 그림, 집 둘과 우물 셋)을 낸다.
 * 이야기 판은 같은 옷의 더 작은 판을, 가장 적게 빼기 판은 둘 이상 빼야 하는 그림이면 그 뼈대를 낸다. 그런 판이 없으면 null이다.
 */
export function smallerUntangle(origin, turn = 0) {
  if (!origin.board || checkUntangle(origin.board) !== null) return null;
  const lists = smallUntangleBoards(origin);
  const { board } = origin;
  const possible = origin.mode === 'record' || (board.bridges ?? 0) > 0 || isPlanar(board.points.length, board.edges);
  return wrap(pickByTurn(lists, possible, turn));
}

// ---- 켜고 끄기와 숫자 마술: 불(카드)이 하나 적은 판, 두 자리 숫자 마술 ----

/**
 * 적힌 수 판은 가장 큰 불을 빼고(불 셋까지) 남은 불로 되는 적힌 수를 둔다. 어디까지 될까와 불 하나 더 달기는 가장 큰 불을 뺀다(불 둘까지).
 * 카드는 한 장씩 뺀다(석 장까지). 세 자리 숫자 마술은 두 자리로 한다. 원래 판에 가까운 것(불이 많은 것)부터 차례로 낸다. 그런 판이 없으면 null이다.
 * 이 형식에는 안 되는 판이 없다(모든 판이 끝까지 할 수 있는 판이다).
 */
export function smallerLamps(origin, turn = 0) {
  if (!origin.board || checkLamps(origin.board) !== null) return null;
  const list = smallLampBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 방 한 번씩 돌기: 답의 종류가 같은 더 작은 집 ----

/**
 * 되는 집이면 더 작은 되는 집, 안 되는 집이면 같은 까닭(색이면 맞지 않는 것까지, 문이 하나뿐인 방, 지나면 나뉘는 방)으로 안 되는 더 작은 집을 낸다.
 * 이 형식은 "작은 판에서 본 까닭을 큰 판에 쓰기"가 목적이라, 틀의 다른 형식과 달리 첫 작은 판부터 원래 판과 답의 종류가 같다.
 * 수가 적힌 집은 더 작은 수가 적힌 집, 가려 내기는 더 작은 꼴의 집 셋. 더 줄일 수 없는 크기(3×3)와 모든 길을 따져야만 아는 집은 null이다.
 */
export function smallerRooms(origin, turn = 0) {
  if (!origin.board || checkRooms(origin.board) !== null) return null;
  const list = smallRoomBoards(origin);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 규칙 기계와 규칙이 깨지는 판: 칸이 적거나, 맞힐 칸이 가깝거나, 고를 수가 작거나, 점이 적거나, 더 일찍 깨지는 판 ----

/**
 * 같은 종류의 더 작은 판을 낸다(src/core/machine-ladder.js의 smallBoards). 채울 칸이 둘 적은 판, 넣을 수가 1~20인 판(넣은 수가 없는 판이면 없는 판),
 * 맞힐 물음표가 하나인 상자, 30번째·25번째 칸, 고를 수의 끝이 작은 줄, 점이 하나 적은 원, 더 일찍 깨지는 차림표. 더 줄일 수 없으면 null이다.
 * 이 형식에는 안 되는 판이 없어서(거꾸로 찾기의 "없는" 판도 답이 정해진 판이다) 차례대로 낸다.
 */
export function smallerMachine(origin, turn = 0) {
  if (!origin.board || checkMachine(origin.board) !== null) return null;
  const list = smallMachineBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 똑같이 섞이게 자르기: 조각 수와 섞인 꼴이 같은 더 작은 판 ----

/**
 * 원래 판보다 칸이 적은(4분의 3 이하) 판을 낸다(src/core/split-ladder.js의 smallBoards). 조각 수와 섞인 꼴은 원래 판을 따른다.
 * 되는 판에서 왔으면 되는 판만(모두 찾기 판이면 자르는 방법이 둘이나 셋인 판), 안 되는 판에서 왔으면 되는 판부터 같은 까닭의 안 되는 판과 번갈아 낸다.
 * 더 줄일 수 없으면 null이다.
 */
export function smallerSplit(origin, turn = 0) {
  if (!origin.board || checkSplit(origin.board) !== null) return null;
  return wrap(pickByTurn(smallSplitBoards(origin), solveSplit(origin.board).possible, turn));
}

// ---- 눈대중: 칸이 적은 얼룩, 짧은 선과 수 하나, 수가 둘이거나 작은 어림 ----

/**
 * 원래 판보다 작은 판을 낸다(src/core/eyeball-ladder.js의 smallBoards). 얼룩은 칸이 4분의 3 이하인 판(덮기는 직사각형 수가 같다),
 * 선은 찍을 수가 하나뿐이고 가운데 눈금이 보이는 짧은 선, 어림은 수가 둘인 판이나 더 작은 수의 판이다.
 * 어림에서 알 수 없는 판에서 왔으면 정해지는 판부터 알 수 없는 판과 번갈아 낸다(만들 수 있을 때). 더 줄일 수 없으면 null이다.
 */
export function smallerEyeball(origin, turn = 0) {
  if (!origin.board || checkEyeball(origin.board) !== null) return null;
  return wrap(pickByTurn(smallEyeBoards(origin), solveEyeball(origin.board).possible, turn));
}

// ---- 자르고 붙이기: 칸이 적은 도형, 조각 넷의 그림자, 빵이나 사람이 적은 나누기 ----

/**
 * 원래 판보다 작은 판을 낸다(src/core/cutpaste-ladder.js의 smallBoards). 잘라 옮겨 네모는 칸이 3분의 2 이하이고 자르는 수가 같은 되는 도형,
 * 가짜 그림자는 조각 넷의 그림자(채울 수 없는 그림자에서 왔으면 채울 수 있는 그림자부터 번갈아), 나누기는 빵이나 사람이 적은 판이다.
 * 더 줄일 수 없으면 null이다.
 */
export function smallerCutpaste(origin, turn = 0) {
  if (!origin.board || checkCutpaste(origin.board) !== null) return null;
  return wrap(pickByTurn(smallCutBoards(origin), solveCutpaste(origin.board).possible, turn));
}

// ---- 접히는 모양 가리기: 다섯 칸 모양, 셋 가운데 고르기, 네 칸 한 줄의 맞은편, 주사위 하나 적게, 네 칸이 놓인 모눈 ----

/**
 * 원래 판보다 작은 판을 낸다(src/core/fold-ladder.js의 smallBoards). 모양 하나는 다섯 칸 모양(뚜껑 없는 상자가 될까.
 * 안 되는 모양에서 왔으면 되는 모양부터 번갈아), 여럿 고르기는 모양 셋, 맞은편은 네 칸이 한 줄인 모양에서 그 줄의 칸,
 * 주사위는 하나 적게, 모두 찾기는 네 칸 한 줄이 놓인 4×3 모눈이다. 더 줄일 수 없으면 null이다.
 */
export function smallerFold(origin, turn = 0) {
  if (!origin.board || checkFold(origin.board) !== null) return null;
  return wrap(pickByTurn(smallFoldBoards(origin), solveFold(origin.board).possible, turn));
}

// ---- 도미노 가로세로: 빈칸이 더 적고, 잘 두면 이기는 꼴이 같은 판 ----

/**
 * 원래 판에서 잘라 낸 판(구멍은 그대로)을 빈칸이 많은 것부터, 그다음에 정해 둔 작은 판들을 낸다(src/core/domino.js의 smallBoards).
 * 잘 두면 이기는 꼴(먼저 두는 쪽, 나중, 늘 세로, 늘 가로)이 같아서 아이가 서 있던 자리는 작은 판에서도 이기거나 지는 것이 같다.
 * 그런 판이 없으면 null이다.
 */
export function smallerDomino(origin, turn = 0) {
  if (!origin.board || checkDomino(origin.board) !== null || !playableDomino(origin.board)) return null;
  const list = smallDominoBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 조각 가짓수 찾기: 같은 약속(같은 줄)으로 칸이 하나, 둘 적은 조각 ----

/**
 * 원래 판보다 칸이 적은 조각을 찾는 판을 낸다(src/core/pieces.js의 smallBoards). 같은 조각의 약속과 가장 긴 줄, 가짓수를 알려 주는지는 그대로다.
 * 찾을 조각이 둘 이상인 판만 내고, 칸이 하나 적은 것부터 차례로 낸다. 그런 판이 없으면(세 칸 조각 등) null이다.
 */
export function smallerPieces(origin, turn = 0) {
  if (!origin.board || checkPieces(origin.board) !== null) return null;
  const list = smallPieceBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 마법 네모와 겹친 칸: 줄이 적거나 카드가 적은 판 ----

/**
 * 원래 판보다 줄이나 카드가 적은 판을 낸다(src/core/magic.js의 smallLists). 마법 네모는 가로와 세로, 가운데 네 줄, 가로 줄만의 판(같은 카드),
 * 가로 줄만의 판은 줄이 짧거나 적은 판, 겹친 칸은 줄이 하나, 둘 적은 판이다(합을 정한 판이면 그 카드로 만들 수 있는 합들).
 * 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 안 되는 판과 번갈아 낸다. 줄 둘이 만나는 판과 2×2 판에는 더 작은 판이 없다.
 */
export function smallerMagic(origin, turn = 0) {
  if (!origin.board || checkMagic(origin.board) !== null) return null;
  return wrap(pickByTurn(smallMagicLists(origin.board), solveMagic(origin.board).possible, turn));
}

// ---- 닿지 않게 놓기와 구역 긋기: 같은 약속의 작은 네모 판 ----

/**
 * 원래 판보다 작은 같은 약속(변만, 변과 꼭짓점)의 네모 판을 낸다(src/core/apart.js의 smallBoards). 칸 수가 원래 판의 3분의 2 이하이고
 * 구슬을 둘 이상 놓을 수 있는 판을 큰 것부터 차례로 낸다. 구역을 그어 둔 판이면 작은 판에도 가장 적은 구역을 그어 둔다.
 * 안 되는 판이 없는 형식이라 되는 판만 낸다. 그런 판이 없으면(2×3보다 작은 판) null이다.
 */
export function smallerApart(origin, turn = 0) {
  if (!origin.board || checkApart(origin.board) !== null) return null;
  const list = smallApartBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 열쇠 미로: 열쇠 약속과 문 종류가 같은 더 작은 미로 ----

/**
 * 원래 판과 열쇠 약속, 문 종류(한쪽 문, 잠긴 문, 열쇠)가 같고 방이 원래 판의 3분의 2 이하인 미로를 낸다(src/core/keymaze-ladder.js의 smallBoards).
 * 나갈 수 있는 판이면 나갈 수 있는 미로만, 나갈 수 없는 판이면 나갈 수 있는 미로부터 까닭이 같은 나갈 수 없는 미로와 번갈아 낸다.
 * 방이 다섯 개보다 적은 판(2×2)에는 없다. 그보다 큰 판에서도 그런 미로를 찾지 못하면 없다.
 */
export function smallerKeymaze(origin, turn = 0) {
  if (!origin.board || checkKeymaze(origin.board) !== null) return null;
  return wrap(pickByTurn(smallKeymazeBoards(origin), solveKeymaze(origin.board).possible, turn));
}

// ---- 암호 놀이: 같은 종류의 더 짧은 글(같은 열쇠)이나 두 자리 세로셈 ----

/**
 * 원래 판과 같은 종류의 더 작은 판을 낸다(src/core/cipher-ladder.js의 smallBoards). 판의 글은 대본의 글 묶음(book)에서 고른다.
 * 미는 암호 풀기와 직접 만든 판은 같은 열쇠의 더 짧은 글, 숫자 판은 세 자리, 열쇠 찾기는 더 짧은 글, 글자를 수로는 같은 표의 더 짧은 글,
 * 자주 나오는 글자는 더 짧은 세 문장 글, 달아난 숫자는 같은 셈의 두 자리 세로셈. 모두 되는 판이다.
 * 더 짧은 글이 없는 판(가장 짧은 글, 세 자리 숫자, 두 자리 세로셈)에는 없다.
 */
export function smallerCipher(origin, turn = 0) {
  if (!origin.board || checkCipher(origin.board) !== null || !origin.book) return null;
  return wrap(pickByTurn(smallCipherBoards(origin, origin.book), true, turn));
}

// ---- 수열 길 퍼즐: 같은 종류(뛰는 크기의 후보, 모든 길이 같은 간격인지)의 더 작은 판 ----

/**
 * 원래 판과 같은 종류의 더 작은 판을 낸다(src/core/seqpath-ladder.js의 smallBoards). 칸 수가 원래 판의 3분의 2 이하이고,
 * 길을 잇는 방법이 꼭 하나인 판만 낸다(사다리에 길을 이을 수 없는 판이 없으므로 작은 판도 모두 되는 판이다).
 * 직접 만든 판은 그 판의 수 사이의 차에서 뛰는 크기를 고른다. 3×3 판처럼 더 줄일 수 없는 판에는 없다.
 */
export function smallerSeqpath(origin, turn = 0) {
  if (!origin.board || checkSeqpath(origin.board) !== null) return null;
  return wrap(pickByTurn(smallSeqpathBoards(origin), true, turn));
}

// ---- 팬케이크 뒤집기: 탄 면이 있는지가 같고 장 수가 적은 더미 ----

/**
 * 원래 판과 같은 종류(탄 면이 있는지, 판의 종류)로 장 수가 적은 더미를 낸다(src/core/pancake-ladder.js의 smallBoards).
 * 다섯 장까지는 한 장, 여섯 장부터는 두 장 적다. 가장 적은 횟수가 둘 이상이고 원래 판보다 많지 않다. 모든 더미는 다 쌓을 수 있다.
 * 탄 면이 없는 세 장 더미와 탄 면이 있는 두 장 더미에는 없다(더 줄이면 한 번에 끝난다).
 */
export function smallerPancake(origin, turn = 0) {
  if (!origin.board || checkPancake(origin.board) !== null) return null;
  return wrap(pickByTurn(smallPancakeBoards(origin), true, turn));
}

// ---- 곱 단서 퍼즐: 한 줄이 적고 답이 하나뿐인 판 ----

/**
 * 한 줄이 적은 판을 낸다(4×4 → 3×3, 5×5 → 4×4. src/core/product-ladder.js의 smallBoards). 답이 하나뿐인 판만 낸다.
 * 원래 판에 숨은 단서가 있으면 작은 판도 가로줄 하나와 세로줄 하나의 단서를 숨긴다. 3×3 판에는 더 작은 판이 없다.
 */
export function smallerProduct(origin, turn = 0) {
  if (!origin.board || checkProduct(origin.board) !== null) return null;
  return wrap(pickByTurn(smallProductBoards(origin), true, turn));
}

// ---- 세모 피하기: 점이 하나(게임은 둘까지) 적은 판 ----

/**
 * 점이 적은 판을 낸다(src/core/sim.js의 smallBoards). 게임 판은 점이 하나 적은 판, 그다음 둘 적은 판이다(넷까지).
 * 칠하기 판은 점 하나를 뺀 판이다. 원래 판이 되는 판이면 되는 판만, 안 되는 판이면 되는 판부터 안 되는 판(아이가 볼 수 있는 까닭이 있는 판)과 번갈아 낸다.
 * 점이 넷인 판에는 더 작은 판이 없다.
 */
export function smallerSim(origin, turn = 0) {
  if (!origin.board || checkSim(origin.board) !== null) return null;
  const possible = origin.board.kind === 'game' || solveSim(origin.board).possible;
  return wrap(pickByTurn(smallSimBoards(origin.board), possible, turn));
}

// ---- 성냥개비: 같은 할 일의 더 작은 모눈 ----

/**
 * 같은 할 일(빼기 또는 옮기기, "성냥은 모두 정사각형의 변" 약속)의 더 작은 모눈의 판을 낸다(src/core/matches-ladder.js의 smallBoards).
 * 사다리와 같은 잣대로 골라서 할 일대로 되는 방법이 있는 판만 낸다. 2×2 판에는 더 작은 판이 없다.
 */
export function smallerMatches(origin, turn = 0) {
  if (!origin.board || checkMatches(origin.board) !== null) return null;
  return wrap(pickByTurn(smallMatchesBoards(origin), true, turn));
}

// ---- 공정한 게임일까: 경우가 더 적은 던지는 것의 판 ----

/**
 * 같은 종류(공정한지 고르기, 규칙 고치기)에서 경우가 더 적은 던지는 것의 판을 낸다(src/core/fair-ladder.js의 smallBoards).
 * 주사위 둘 → 주사위 하나나 동전 둘, 주사위 하나와 동전 셋 → 동전 둘. 동전 둘의 판에는 더 작은 판이 없다.
 */
export function smallerFair(origin, turn = 0) {
  if (!origin.board || checkFair(origin.board) !== null) return null;
  return wrap(pickByTurn(smallFairBoards(origin), true, turn));
}

// ---- 줄 뒤집기 판: 판의 한 구석을 잘라 낸 판 ----

/**
 * 가로와 세로를 한 칸씩 줄인 판을 낸다(src/core/rowflip-ladder.js의 smallBoards). 원래 판의 네 구석을 잘라 낸 되는 판이 먼저이고,
 * 그런 판이 없으면 그 크기의 되는 판을 만든다. 안 되는 판이면 되는 판부터, 검은 칸이 홀수 개인 2×2 덩이를 잘라 낸 판과 번갈아 낸다
 * (큰 판의 한 구석이 작은 판과 같다). 2×2 판에는 더 작은 판이 없다.
 */
export function smallerRowflip(origin, turn = 0) {
  if (!origin.board || checkRowflip(origin.board) !== null) return null;
  return wrap(pickByTurn(smallRowflipBoards(origin), solveRowflip(origin.board).possible, turn));
}

// ---- 여우와 토끼: 여우와 토끼가 모두 들어가게 잘라 낸 판 ----

/**
 * 칸이 더 적고, 둘이 같은 색 칸인지와 먼저 움직이는 쪽이 같은 판을 낸다(src/core/foxrabbit.js의 smallBoards).
 * 그래서 잘 하면 이기는 쪽도 같다. 원래 판에서 여우와 토끼가 모두 들어가게 잘라 낸 판(칸이 많은 것부터)이 먼저이고,
 * 그다음에 정해 둔 3×3 판을 낸다. 첫 수에 바로 끝나는 판은 내지 않는다. 3×3 판에는 더 작은 판이 없다.
 */
export function smallerFoxrabbit(origin, turn = 0) {
  if (!origin.board || checkFoxrabbit(origin.board) !== null) return null;
  const list = smallFoxrabbitBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 핀에 실 감기: 핀이 더 적은 판 ----

/**
 * 칸 수가 정해진 판은 핀이 더 적고 실 가닥 수가 같은 판(한 가닥의 핀 수는 줄어든다)을 낸다(src/core/pins-ladder.js의 smallBoards).
 * 같은 칸 수의 판이 먼저이고, 핀이 적은 것부터다. 칸 수를 아이가 고르는 판은 핀이 더 적은 같은 종류의 판이고,
 * 맞히기 판은 어느 칸 수로도 한 가닥인지가 같은 판이다. 더 줄일 수 없으면 없다.
 */
export function smallerPins(origin, turn = 0) {
  if (!origin.board || checkPins(origin.board) !== null) return null;
  const list = smallPinsBoards(origin);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 그물 끊기: 매듭이 더 적은 그물 ----

/**
 * 한 그물 판은 매듭이 더 적은 그물(같은 종류의 그림이 먼저)을, 두 그물 견주기는 그물마다 매듭이 더 적은 두 그물을,
 * 두 조각 그물은 매듭이 더 적고 처음 조각 수가 같은 판을 낸다(src/core/net-ladder.js의 smallBoards). 모두 끊을 줄이 있다. 더 줄일 수 없으면 없다.
 */
export function smallerNet(origin, turn = 0) {
  if (!origin.board || checkNet(origin.board) !== null) return null;
  const list = smallNetBoards(origin);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 구역 지도 맞히기: 구역의 수가 같고 가로세로가 더 작은 지도 ----

/**
 * 가로와 세로가 한 칸씩 작은 판, 그다음 두 칸씩(안 되면 가로 한 칸, 세로 두 칸) 작은 판을 낸다(src/core/regionmap-ladder.js의 smallBoards).
 * 구역의 수와 이름은 원래 판과 같고, 구역마다 2칸 이상이다. 더 줄일 수 없으면 없다.
 */
export function smallerRegionmap(origin, turn = 0) {
  if (!origin.board || checkRegionmap(origin.board) !== null) return null;
  const list = smallRegionmapBoards(origin);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 블랙홀: 종류가 같고 칸이 더 적은 판 ----

/**
 * 종류(먼저 둘지 고르는 판, 빈 판에서 아이가 먼저, 수가 놓인 판에서 아이 차례 등)가 같고 열린 칸이 더 적은 판을 낸다(src/core/blackhole-ladder.js의 smallBoards).
 * 칸이 많은 것부터(9칸, 7칸, 5칸)이고, 가장 작은 판이면 같은 판에 수를 두 개 더 놓은 판(빈칸이 둘 적다)을 낸다. 더 줄일 수 없으면 없다.
 */
export function smallerBlackhole(origin, turn = 0) {
  if (!origin.board || checkBlackhole(origin.board) !== null) return null;
  const list = smallBlackholeBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 탑 옮기기: 종류가 같고 원판이 하나 적은 판 ----

/**
 * 종류가 같고 원판이 하나 적은 판을 낸다(src/core/tower-ladder.js의 smallBoards). 탑은 원판이 하나 적은 같은 탑(원판 2개까지),
 * 표 만들기는 원판 3개까지의 표(원판 3개 표가 가장 작다), 몇 번째 판은 원판이 하나 적은 탑에서 그 탑 안의 차례를 묻는다(원판 3개까지),
 * 흩어진 탑은 가장 큰 원판이나 가장 작은 원판을 뺀 판이다(가장 적은 횟수가 2번 이상인 판만). 더 줄일 수 없으면 없다.
 */
export function smallerTower(origin, turn = 0) {
  if (!origin.board || checkTower(origin.board) !== null) return null;
  const list = smallTowerBoards(origin);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}
// ---- 모눈 자동차 경주: 같은 종류로 크기가 작은 길 ----

/**
 * 같은 종류(곧은 길, ㄱ자 길과 ㄷ자 길, 깃발 판, ㄹ자 길이면 ㄱ자 길과 ㄷ자 길)로 크기가 작고 가장 적은 움직임 수가 적은 판을 낸다
 * (src/core/racetrack-ladder.js의 smallBoards). 곧은 길(3번이면 넘는다)처럼 더 줄일 수 없으면 없다.
 */
export function smallerRacetrack(origin, turn = 0) {
  if (!origin.board || checkRacetrack(origin.board) !== null) return null;
  const list = smallRacetrackBoards(origin);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}
// ---- 원판 둘씩 옮기기: 칸이 적거나 원판이 적은 같은 종류의 고리 ----

/**
 * 칸 수의 홀짝과 원판 수의 홀짝이 같고 칸이 적거나 원판이 적은 판을 낸다(src/core/discpair-ladder.js의 smallBoards).
 * 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 안 되는 판과 번갈아 낸다. 네 칸에 원판 둘인 판처럼 더 줄일 수 없으면 없다.
 */
export function smallerDiscpair(origin, turn = 0) {
  if (!origin.board || checkDiscpair(origin.board) !== null) return null;
  return wrap(pickByTurn(smallDiscpairBoards(origin), solveDiscpair(origin.board).possible, turn));
}
// ---- 도미노 깔기 모두 찾기: 오른쪽 열을 뗀 짧은 띠, 칸이 적은 계단 ----

/**
 * 같은 줄 수로 가로가 한 칸이나 두 칸 짧은 띠(표 만들기는 지금 세는 띠보다 짧은 2줄 띠), 칸이 적은 계단을 낸다(src/core/tilings-ladder.js의 smallBoards).
 * 덮을 수 있는 판에서는 방법이 더 적은 판만, 덮을 수 없는 판(칸이 홀수 개인 세 줄 판)에서는 덮을 수 있는 판부터 덮을 수 없는 판과 번갈아 낸다.
 * 2×1 띠, 3×1 띠, 3×2 띠, 계단 1칸처럼 더 줄일 수 없으면 없다.
 */
export function smallerTilings(origin, turn = 0) {
  if (!origin.board || checkTilings(origin.board) !== null) return null;
  const base = origin.board.table ? tilingsStrip(2, origin.size ?? 1) : origin.board;
  const possible = base.shape === 'stairs' || keysOfTilings(base).length > 0;
  return wrap(pickByTurn(smallTilingsBoards(origin), possible, turn));
}

// ---- 손가락 더하기: 빠지는 수가 적은 판, 끝에 더 가까운 판 ----

/**
 * 손가락 하나씩에서 시작하는 판과 먼저 칠지 고르는 판은 같은 규칙으로 빠지는 수가 하나, 둘 적은 판(셋까지)을 낸다.
 * 먼저 칠 쪽은 아이 자리에서 본 끝이 원래 판과 같게 고른다. 손가락이 펴진 판에서 아이가 이기는 판은 끝까지 남은 칠 수가 더 적은 판을 낸다
 * (src/core/fingers-ladder.js의 smallBoards). 그런 판이 없으면 두 번 더 친 판, 그것도 없으면 없다.
 */
export function smallerFingers(origin, turn = 0) {
  if (!origin.board || checkFingers(origin.board) !== null) return null;
  const list = smallFingersBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 부호 넣어 수 만들기: 맨 앞의 수(뛰는 횟수)가 하나, 둘 적은 같은 종류의 판 ----

/**
 * 줄과 메뚜기는 목표 수(닿을 곳)를 원래 판과 가장 가깝게 고른 판이다. 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 안 되는 판과 번갈아 낸다.
 * 모두 찾기와 가장 큰 수는 줄이 짧은 판을 차례로 낸다(src/core/signs-ladder.js의 smallBoards).
 * 수 셋인 줄과 모두 찾기, 두 번 뛰는 메뚜기, 수 다섯인 가장 큰 수처럼 더 줄일 수 없으면 없다.
 */
export function smallerSigns(origin, turn = 0) {
  if (!origin.board || checkSigns(origin.board) !== null) return null;
  const lists = smallSignsBoards(origin.board);
  if (lists.list) return lists.list.length > 0 ? wrap(lists.list[turn % lists.list.length]) : null;
  return wrap(pickByTurn(lists, solveSigns(origin.board).possible, turn));
}

// ---- 세 방향에서 본 그림: 가장자리의 세로줄이나 가로줄을 덜어 낸 같은 종류의 판 ----

/**
 * 판의 쌓기(보기 판은 보여 준 쌓기, 다른 판은 그림대로 가장 많이 쌓은 것)에서 가장자리의 세로줄이나 가로줄(오른쪽, 뒤, 왼쪽, 앞, 둘씩)을 덜어 낸 쌓기로
 * 같은 종류의 판을 차례로 낸다(src/core/views-ladder.js의 smallBoards). 모든 판이 되는 판이라 되는 판과 안 되는 판을 번갈아 낼 것이 없다.
 * 2×2 판처럼 더 줄일 수 없으면 없다.
 */
export function smallerViews(origin, turn = 0) {
  if (!origin.board || checkViews(origin.board) !== null) return null;
  const list = smallViewsBoards(origin.board, { custom: origin.mode === 'made' });
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 번호 말 제자리 찾기: 말이 적은 줄, 2×3 판, 제자리에 더 가까운 같은 판 ----

/**
 * 맞바꾸기 줄은 가장 큰 말을 하나(둘) 뺀 줄을, 밀기 3×3 판은 2×3 판을, 밀기 2×3 판은 가장 적게 미는 방법을 따라 몇 번 민 판(제자리에 더 가까운 판)을 낸다
 * (src/core/slide-ladder.js의 smallBoards). 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 말 둘만 바뀐 안 되는 2×3 판과 번갈아 낸다.
 * 말이 셋인 줄, 가장 적게 2번 안쪽인 되는 2×3 판에는 더 작은 판이 없다.
 */
export function smallerSlide(origin, turn = 0) {
  if (!origin.board || checkSlide(origin.board) !== null) return null;
  return wrap(pickByTurn(smallSlideBoards(origin), solveSlide(origin.board).possible, turn));
}

// ---- 숫자 넷으로 수 만들기: 숫자 카드를 하나 뺀 판 ----

/**
 * 숫자 카드를 하나 뺀 같은 종류의 판을 차례로 낸다(src/core/fourdigits-ladder.js의 smallBoards). 사다리에는 안 되는 판이 없어서 되는 판과 안 되는 판을 번갈아 낼 것이 없다.
 * 목표 수 판은 숫자 둘인 판까지, 1부터 차례로는 숫자 셋인 판까지 줄인다(숫자 셋으로 1부터 차례로 할 수 없으면 숫자 셋의 목표 수 판). 더 줄일 수 없으면 없다.
 */
export function smallerFourdigits(origin, turn = 0) {
  if (!origin.board || checkFourdigits(origin.board) !== null) return null;
  const list = smallFourdigitsBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 질문으로 맞히기: 숨길 수의 끝이 더 작은 판 ----

/**
 * 숨길 수의 끝이 더 작은 판을 차례로 낸다(src/core/yesno-ladder.js의 smallBoards).
 * 되는 판에서는 되는 판만, 안 되는 판(언제나 맞힐 수는 없는 판)에서는 되는 판부터 안 되는 판과 번갈아 낸다. 더 줄일 수 없으면 없다.
 */
export function smallerYesno(origin, turn = 0) {
  if (!origin.board || checkYesno(origin.board) !== null) return null;
  return wrap(pickByTurn(smallYesnoBoards(origin), possibleYesno(origin.board), turn));
}
// ---- 조건 맞춰 잇기: 점이 더 적은 같은 종류의 판 ----

/**
 * 점이 하나, 둘 적은 같은 종류의 판을 차례로 낸다(src/core/degree-ladder.js의 smallBoards).
 * 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 까닭이 같은 안 되는 판과 번갈아 낸다. 더 줄일 수 없으면(점 넷) 없다.
 */
export function smallerDegree(origin, turn = 0) {
  if (!origin.board || checkDegree(origin.board) !== null) return null;
  return wrap(pickByTurn(smallDegreeBoards(origin), possibleDegree(origin.board), turn));
}

// ---- 낼 수 없는 금액: 동전 값이 더 작은 같은 종류의 판 ----

/**
 * 동전 값이 더 작은 같은 종류의 판을 차례로 낸다(src/core/nopay-ladder.js의 smallBoards).
 * 끝이 있는 판에서는 끝이 있는 판만, 끝이 없는 판에서는 끝이 있는 판부터 끝이 없는 판과 번갈아 낸다. 2원과 3원처럼 더 줄일 수 없으면 없다.
 */
export function smallerNopay(origin, turn = 0) {
  if (!origin.board || checkNopay(origin.board) !== null) return null;
  return wrap(pickByTurn(smallNopayBoards(origin.board), possibleNopay(origin.board), turn));
}

// ---- 돼지 주사위: 같은 물음의 더 작거나 쉬운 판 ----

/**
 * 목표를 줄인 겨루기, 견줄 멈추는 수를 셋으로 줄인 실험, 목표가 20개인 같은 두 규칙의 겨루기(더 자주 먼저 모으는 쪽이 같을 때만),
 * 셈이 크게 갈리는 바구니(주사위 둘이면 같은 바구니의 주사위 하나부터)를 차례로 낸다(src/core/pig-ladder.js의 smallBoards).
 * 정해진 답이 없는 겨루기와 실험도 늘 되는 판이라 되는 판만 낸다. 더 줄일 수 없으면 없다.
 */
export function smallerPig(origin, turn = 0) {
  if (!origin.board || checkPig(origin.board) !== null) return null;
  return wrap(pickByTurn({ yes: smallPigBoards(origin.board), no: [] }, true, turn));
}
// ---- 가로세로 수열 퍼즐: 같은 걸음이 나오는 더 작은 판 ----

/**
 * 5×5 판은 4×4 판(처음에 한 줄만 보고 정해지는 칸이 없는 판), 4×4 판은 3×3 판(가장 작거나 큰 수가 빈칸인 판),
 * 빈칸이 셋 이상인 3×3 판은 빈칸이 둘인 3×3 판을 낸다(src/core/seqgrid-ladder.js의 smallBoards). 모두 답이 하나뿐이고 한 칸씩 차례로 정해진다.
 * 빈칸이 둘 이하인 3×3 판에는 더 작은 판이 없다.
 */
export function smallerSeqgrid(origin, turn = 0) {
  if (!origin.board || checkSeqgrid(origin.board) !== null) return null;
  return wrap(pickByTurn(smallSeqgridBoards(origin), true, turn));
}
// ---- 지우고 쓰기 예언: 같은 규칙과 같은 물음의 수가 적은 칠판 ----

/**
 * 수가 하나나 둘 적은 칠판(긴 칠판과 수가 여덟 이상인 칠판은 수가 다섯이나 여섯인 칠판)을 낸다(src/core/erase-ladder.js의 smallBoards).
 * 0을 남길 수 있을까에서 남길 수 있는 칠판이면 남길 수 있는 칠판만, 남길 수 없는 칠판(합이 홀수)이면 남길 수 있는 칠판부터 합이 홀수인 칠판과 번갈아 낸다.
 * 수가 셋 이하인 칠판에는 더 작은 판이 없다(수가 둘이면 한 번에 끝난다).
 */
export function smallerErase(origin, turn = 0) {
  if (!origin.board || checkErase(origin.board) !== null) return null;
  const possible = origin.mode !== 'zero' || solveErase(origin.board).zero === true;
  return wrap(pickByTurn(smallEraseBoards(origin), possible, turn));
}

// ---- 눈금이 가장 적은 자: 같은 종류의 더 짧은 자 ----

/**
 * 짧은 자(길이가 하나에서 셋 짧은 자, 길이 11 이상이면 9, 8, 7), 첫 자가 짧은 이어지는 자 셋, 눈금이 하나 적은 같은 길이를 두 번 재지 않는 자(src/core/ruler-ladder.js의 smallBoards).
 * 모든 판에 답이 있어서 늘 되는 판만 낸다. 길이 3인 자, 눈금 3개인 자에는 더 작은 판이 없다.
 */
export function smallerRuler(origin, turn = 0) {
  if (!origin.board || checkRuler(origin.board) !== null) return null;
  return wrap(pickByTurn(smallRulerBoards(origin), true, turn));
}

// ---- 모자 퍼즐: 친구가 하나 적은 같은 꼴, 같은 물음의 판 ----

/**
 * 친구를 하나 뺀 판(src/core/hats-ladder.js의 smallBoards). 묻는 친구와 줄의 맨 앞(맨 앞의 모자 색을 묻는 판)은 빼지 않고,
 * 뺀 판도 답이 하나로 정해지는 판만 낸다. 모든 판에 답이 있어서 늘 되는 판만 낸다. 친구가 둘인 판에는 더 작은 판이 없다.
 */
export function smallerHats(origin, turn = 0) {
  if (!origin.board || checkHats(origin.board) !== null) return null;
  return wrap(pickByTurn(smallHatsBoards(origin), true, turn));
}

// ---- 원 위 점 잇기: 점이 적은 같은 규칙의 판 ----

/**
 * 점을 하나씩 뺀 같은 규칙의 판(src/core/chords-ladder.js의 smallBoards). 차례마다 하나 적은 판, 둘 적은 판, … 차례로 낸다.
 * 표 판은 맞힐 점의 수가 하나씩 적은 판이다. 점이 3개인 판(표 판은 맞힐 점이 5개인 판)에는 더 작은 판이 없다.
 */
export function smallerChords(origin, turn = 0) {
  if (!origin.board || checkChords(origin.board) !== null) return null;
  return wrap(pickByTurn({ yes: smallChordsBoards(origin), no: [] }, true, turn));
}

// ---- 짝수 화단: 한 칸 줄인 화단(같은 화단에 더 적은 꽃)에서 같은 물음 ----

/**
 * 한 칸 줄인 화단에서 원래 수를 넘지 않는 되는 수, 같은 화단에 더 적은 되는 수를 낸다(src/core/flowerbed-ladder.js의 smallBoards).
 * 안 되는 판에서는 되는 판부터, 같은 까닭으로 안 되는 판과 번갈아 낸다. "몇 송이까지" 판은 한 칸 줄인 화단의 "몇 송이까지" 판이다.
 * 돌이 없는 3×3 화단의 4송이("몇 송이까지" 판은 3×3 화단)에는 더 작은 판이 없다.
 */
export function smallerFlowerbed(origin, turn = 0) {
  if (!origin.board || checkFlowerbed(origin.board) !== null) return null;
  const possible = origin.board.goal === null || solveFlowerbed(origin.board).possible;
  return wrap(pickByTurn(smallFlowerbedBoards(origin), possible, turn));
}

// ---- 대각선이 지나는 칸: 같은 꼴의 더 작은 크기를 칸 누르기로 ----

/**
 * 같은 꼴의 더 작은 크기를 칸 누르기 판으로 낸다(src/core/diagonal-ladder.js의 smallBoards). 모두 되는 판이다.
 *   한 줄 띠는 한 칸 짧은 띠, 정사각형은 한 칸 작은 정사각형, 함께 나누어떨어지지 않는 판은 더 작은 그런 판,
 *   꼭짓점을 지나는 판은 가로와 세로를 함께 나눈 가장 작은 판과 그 두 배. 큰 판과 같은 수 찾기는 그 판(기준 판)의 작은 크기, 표 만들기는 짐작할 크기의 작은 크기.
 * 3×2, 2×2, 1×2처럼 더 줄일 수 없는 판에는 더 작은 판이 없다.
 */
export function smallerDiagonal(origin, turn = 0) {
  if (!origin.board || checkDiagonal(origin.board) !== null) return null;
  return wrap(pickByTurn(smallDiagonalBoards(origin), true, turn));
}

// ---- 기차 비켜 가기: 같은 종류로 칸이 하나 적은 판 ----

/**
 * 같은 종류로 칸이 하나 적은 판을 낸다(src/core/train-ladder.js의 smallBoards). 두 기차가 비켜 가는 판은 칸이 있는 기차에서 칸 하나를 빼고
 * 큰길을 한 칸 줄인 판, 기관차 하나로 옮기는 판은 번호가 가장 큰 칸을 뺀 판이다. 되는 판이고 가장 적은 횟수가 원래 판보다 많지 않은 판만 낸다.
 * 기관차만 있는 판과 칸이 하나뿐인 판(기관차 하나로 옮기는 판)에는 더 작은 판이 없다.
 */
export function smallerTrain(origin, turn = 0) {
  if (!origin.board || checkTrain(origin.board) !== null) return null;
  const list = smallTrainBoards(origin);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 직선으로 피자 자르기: 같은 종류로 자르는 횟수가 적은 판 ----

/**
 * 같은 종류로 자르는 횟수가 적은 판을 낸다(src/core/pizza-ladder.js의 smallBoards). 가장 많이 자르기와 꼭 맞게 자르기는 한 번, 두 번 적게(2번까지),
 * 표 만들기는 마지막 줄이나 두 줄을 뺀 표(3줄까지), 몇 조각일까요?는 그어 둔 선을 하나나 둘 뺀 판(선 2개까지)이다. 모두 되는 판이다.
 * 2번 자르는 판, 3줄인 표, 선이 2개인 판에는 더 작은 판이 없다.
 */
export function smallerPizza(origin, turn = 0) {
  if (!origin.board || checkPizza(origin.board) !== null) return null;
  return wrap(pickByTurn(smallPizzaBoards(origin), true, turn));
}
// ---- 네 칸 다섯 가지를 한 번씩: 조각 두세 개로 덮는 더 작은 모양 ----

/**
 * 조각 두세 개로 덮는 더 작은 모양에서 같은 물음을 낸다(src/core/tetra-ladder.js의 smallBoards).
 * 덮이는 판에서는 그 판의 한 가지 덮는 법에서 조각 셋이나 둘로 된 이어진 부분, 조각 하나 바꾸기 판에서는 조각 셋의 작은 직사각형에서 바꾸기,
 * 안 되는 판에서는 덮이는 작은 판부터, 같은 까닭으로 안 되는 작은 판과 번갈아 낸다. 조각이 셋 이하인 판에는 더 작은 판이 없다.
 */
export function smallerTetra(origin, turn = 0) {
  if (!origin.board || checkTetra(origin.board) !== null) return null;
  return wrap(pickByTurn(smallTetraBoards(origin), solveTetra(origin.board).possible, turn));
}
// ---- 어느 쪽이 클까: 곱하는 수는 그대로, 횟수를 줄인 같은 답의 물음 ----

/**
 * 곱하는 수는 그대로 두고 횟수를 줄인 물음들의 판을 낸다(src/core/bigger-ladder.js의 smallBoards). 고르기는 큰 쪽(또는 같아요)이 그대로이고,
 * 두 횟수를 함께 나누는 수가 있으면 그 수로 나눈 꼴(2를 100번과 3을 60번 → 2를 5번과 3을 3번)부터, 숫자 세기는 횟수를 10번, 20번 줄인 꼴이다.
 * 모두 답이 있는 판이다. 더 작은 꼴이 없는 물음은 빼고, 남는 물음이 없으면(1단계의 판은 대개 그렇다) 더 작은 판이 없다.
 */
export function smallerBigger(origin, turn = 0) {
  if (!origin.board || checkBigger(origin.board) !== null) return null;
  return wrap(pickByTurn(smallBiggerBoards(origin), true, turn));
}

// ---- 세는 노래: 친구가 적거나 노래가 짧은 원 ----

/**
 * 원마다 더 작은 꼴을 낸다(src/core/rhyme-ladder.js의 smallBoards). 노래가 원보다 길면 같은 원에서 바퀴를 덜어 낸 노래(시작할 친구가 같다),
 * 그 밖에는 친구가 하나나 둘 적은 원(바퀴 수와 남는 낱말 수는 그대로), 빼기 판은 친구가 적거나 낱말이 하나 적은 원이다.
 * 모두 되는 판이다. 더 작은 꼴이 없는 원은 빼고, 남는 원이 없으면 더 작은 판이 없다.
 */
export function smallerRhyme(origin, turn = 0) {
  if (!origin.board || checkRhyme(origin.board) !== null) return null;
  return wrap(pickByTurn(smallRhymeBoards(origin), true, turn));
}

// ---- 거스름돈: 같은 가게에서 동전 하나를 빼거나 작은 동전으로 바꾼 판 ----

/**
 * 같은 가게, 같은 먼저 내는 쪽에서 지갑의 동전 하나를 빼거나 더 작은 동전으로 바꾼 판(아이 자리에서 본 끝이 원래 판과 같은 판만),
 * 혼자 하는 판은 더 작은 동전 한 닢(src/core/change-ladder.js의 smallBoards). 그런 판이 없으면 없다.
 */
export function smallerChange(origin, turn = 0) {
  if (!origin.board || checkChange(origin.board) !== null) return null;
  const list = smallChangeBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 판 속 정사각형 세기: 한두 칸 작은 같은 종류의 판 ----

/**
 * 같은 종류(금 판, 점 판)에서 한 칸이나 두 칸 작은 정사각형 판, 직사각형 판은 한쪽을 한 칸 줄인 판(src/core/squares-ladder.js의 smallBoards).
 * 모두 짐작도 자물쇠도 없는 "모두 찾기" 판이다. 그런 판이 없으면 없다.
 */
export function smallerSquares(origin, turn = 0) {
  if (!origin.board || checkSquares(origin.board) !== null) return null;
  const list = smallSquaresBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 아무렇게나 누르기: 같은 종류에서 누를 수(줄의 길이, 던질 수)가 적은 판 ----

/**
 * 누르기 판은 같은 목표로 덜 누르는 판(40번 → 30, 20번, 30번 → 20, 12번), 던지기 판은 덜 던지는 판(100번 → 50, 30번),
 * 진짜 동전 찾기는 20개, 12개짜리 두 줄(직접 만든 줄은 앞에서부터 자른다)이다(src/core/random-ladder.js의 smallBoards). 더 줄일 수 없으면 없다.
 */
export function smallerRandom(origin, turn = 0) {
  if (!origin.board || checkRandom(origin.board) !== null) return null;
  const list = smallRandomBoards(origin.board);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 새 모으기: 나무가 적거나 새가 적은 같은 종류의 판 ----

/**
 * 한 그루에 한 마리 판은 나무가 더 적은 한 그루에 한 마리 판, 그 밖의 판은 나무나 새를 하나둘 줄여 새를 다시 앉힌 판이다(src/core/birds-ladder.js의 smallBoards).
 * 되는 판에서는 가장 적은 수가 많지 않은 되는 판만, 안 되는 판에서는 되는 판부터 같은 종류의 안 되는 판과 번갈아 낸다.
 * 나무 3그루에 한 마리씩인 판처럼 더 줄일 수 없으면 없다.
 */
export function smallerBirds(origin, turn = 0) {
  if (!origin.board || checkBirds(origin.board) !== null) return null;
  return wrap(pickByTurn(smallBirdsBoards(origin), solveBirds(origin.board).possible, turn));
}

// ---- 다섯 칸 조각으로 직사각형: 쟁반의 조각이 하나둘 적은 같은 판 ----

/**
 * 되는 판은 그 판의 한 가지 덮는 법에서 조각 하나(남는 조각이 넷 이상이면 둘까지)를 더 미리 놓아 둔 같은 판(src/core/pento-ladder.js의 smallBoards).
 * 안 되는 판에서는 되는 작은 판(세 조각 판에서 한 조각을 미리 놓아 둔 판)부터, 막힌 빈칸 덩어리로 안 되는 작은 판과 번갈아 낸다.
 * 쟁반의 조각이 둘 이하인 판은 더 줄일 수 없어서 없다.
 */
export function smallerPento(origin, turn = 0) {
  if (!origin.board || checkPento(origin.board) !== null) return null;
  return wrap(pickByTurn(smallPentoBoards(origin), solvePento(origin.board).possible, turn));
}

// ---- 세 자리 맞히기: 자리나 숫자가 적은 같은 종류의 판 ----

/**
 * 적힌 줄만 보고 맞히는 판은 네 자리면 세 자리(숫자 1~4), 숫자가 넷보다 많은 세 자리는 숫자 1~4, 숫자 1~4의 세 자리는 두 자리 판
 * (숨은 줄이 하나뿐이고 모든 줄이 꼭 필요하다. 0자리 줄이 없는 판에서 왔으면 0자리 줄이 없다). 물을 줄 고르기는 두 자리의 물을 줄 고르기 판.
 * 모두 되는 판이다(src/core/guess3-ladder.js의 smallBoards). 두 자리 판은 더 줄일 수 없어서 없다.
 */
export function smallerGuess3(origin, turn = 0) {
  if (!origin.board || checkGuess3(origin.board) !== null) return null;
  return wrap(pickByTurn(smallGuess3Boards(origin), true, turn));
}
// ---- 한 줄 세우기: 팀이 적은 같은 종류의 판 ----

/**
 * 빈 줄에서 세우는 판은 같은 결과에서 두 팀을 뺀 판(세 팀까지), 모두 찾기 판은 한 팀을 뺀 판,
 * 끼워 넣기 판은 이 판의 팀 넷으로 만든 끼워 넣기 판(src/core/lineup-ladder.js의 smallBoards).
 * 어느 판이나 세울 수 있으니 모두 되는 판이다. 세 팀 판은 더 줄일 수 없어서 없다.
 */
export function smallerLineup(origin, turn = 0) {
  if (!origin.board || checkLineup(origin.board) !== null) return null;
  return wrap(pickByTurn(smallLineupBoards(origin), true, turn));
}
// ---- 문지기와 문: 문이 적은 같은 종류의 판, 더 작은 문 ----

/**
 * 문지기가 되어 보는 판, 가린 판, 열린 문의 수를 맞히는 판은 같은 문지기로 문이 적은 같은 종류의 판(10, 20, 6, 30개 가운데 지금보다 적은 것 둘까지),
 * 이 문은 누가 만질까요?는 더 작은 문(같은 수를 두 번 곱한 문이면 그런 문, 아니면 그렇지 않은 문). src/core/doors-ladder.js의 smallBoards.
 * 어느 판이나 끝이 있으니 모두 되는 판이다. 문 여섯 개 판과 4번 문, 6번 문은 더 줄일 수 없어서 없다.
 */
export function smallerDoors(origin, turn = 0) {
  if (!origin.board || checkDoors(origin.board) !== null) return null;
  return wrap(pickByTurn(smallDoorsBoards(origin), true, turn));
}

// ---- 번갈아 놓기 게임: 잘 두면 이기는 쪽이 같은 더 작은 판, 한 수로 끝내는 수가 있는 더 작은 판 ----

/**
 * 게임 판(번갈아 놓기, 먼저 할까 나중에 할까, 가운데 먼저 놓기, 큰 판, 직접 만든 판)은 빈칸이 더 적고 잘 두면 이기는 쪽(먼저, 나중)이 같은 판,
 * 한 수로 끝내기는 한 수로 끝내는 수가 있는 더 작은 판(src/core/pentogame-ladder.js의 smallBoards). 모두 되는 판이다.
 * 가로 5칸 세로 2칸 판(어디에 놓아도 이기는 판)과 가장 작은 한 수로 끝내기 판은 더 줄일 수 없어서 없다.
 */
export function smallerPentogame(origin, turn = 0) {
  if (!origin.board || checkPentogame(origin.board) !== null) return null;
  const list = smallPentogameBoards(origin);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 의자 돌리기: 방이 더 작은 같은 종류의 판 ----

/**
 * 방의 가로나 세로를 하나둘 줄여 의자와 점선 자리(상자가 있는 판은 상자도)를 다시 놓은 판이다(src/core/chair-ladder.js의 smallBoards).
 * 되는 판에서는 가장 적은 수가 많지 않은 되는 판만, 안 되는 판에서는 되는 판부터 같은 까닭(짝이 다르다, 상자가 막았다)의 안 되는 판과 번갈아 낸다.
 * 칸 두 개인 방처럼 더 줄일 수 없으면 없다.
 */
export function smallerChair(origin, turn = 0) {
  if (!origin.board || checkChair(origin.board) !== null) return null;
  return wrap(pickByTurn(smallChairBoards(origin), solveChair(origin.board).possible, turn));
}

// ---- 도미노 창문: 점이 작은 도미노, 고를 도미노가 적은 판, 한 칸 작은 창틀 ----

/**
 * 3×3 창틀에 네 장인 판은 점이 0~4인 도미노로 만든 같은 종류의 판(미리 놓은 판은 한 장 더 놓아 둔다), 고르는 판은 다섯 장에서 네 장,
 * 큰 창틀은 한 칸 작은 창틀의 같은 종류의 판이다(src/core/dframe-ladder.js의 smallBoards).
 * 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 같은 까닭(정한 수가 너무 크다, 너무 작다)의 안 되는 판과 번갈아 낸다.
 */
export function smallerDframe(origin, turn = 0) {
  if (!origin.board || checkDframe(origin.board) !== null) return null;
  return wrap(pickByTurn(smallDframeBoards(origin), solveDframe(origin.board).possible, turn));
}

// ---- 제 몸에 닿지 않는 가장 긴 뱀: 빈칸이 더 적은 같은 종류의 판 ----

/**
 * 가로나 세로를 줄인 같은 종류의 판(줄 판은 더 짧은 줄 판, 출발 칸이 정해진 판은 같은 갈래의 출발 칸, 돌이 있는 판은 돌이 있는 판).
 * 빈칸이 다섯 칸보다 적은 판은 내지 않는다(src/core/snake-ladder.js의 smallBoards). 안 되는 판이 없는 형식이라 되는 판만 낸다.
 */
export function smallerSnake(origin, turn = 0) {
  if (!origin.board || checkSnake(origin.board) !== null) return null;
  return wrap(pickByTurn(smallSnakeBoards(origin), true, turn));
}

// ---- 있는 만큼 받기: 그릇 수가 같고 구슬이 더 적은 판 ----

/**
 * 그릇 수가 같고 구슬이 더 적은 판(src/core/piles-ladder.js의 smallBoards). 되는 판에서는 가장 적은 수가 많지 않은 되는 판만,
 * 안 되는 판에서는 되는 판부터 같은 까닭으로 안 되는 판과 번갈아 낸다. 그릇 셋에 구슬 6개인 판처럼 더 줄일 수 없으면 없다.
 */
export function smallerPiles(origin, turn = 0) {
  if (!origin.board || checkPiles(origin.board) !== null) return null;
  return wrap(pickByTurn(smallPilesBoards(origin), solvePiles(origin.board).possible, turn));
}

// ---- 가장 나쁜 주머니: 물음의 종류가 같고 색이 하나 적거나, 물음의 수가 하나 적거나, 구슬이 반쯤인 판 ----

/**
 * 물음의 종류가 같고 가장 적은 수가 원래 판보다 크지 않은 작은 판(src/core/pouch-ladder.js의 smallBoards). 모든 판이 "반드시"가 있는 판이다.
 * 빨강 2개, 파랑 2개에서 같은 색 둘처럼 더 줄일 수 없으면 없다.
 */
export function smallerPouch(origin, turn = 0) {
  if (!origin.board || checkPouch(origin.board) !== null) return null;
  return wrap(pickByTurn(smallPouchBoards(origin), true, turn));
}

// ---- 숫자 덩굴: 같은 규칙에서 빈칸이 더 적고 같은 꼴(누가 이기는가)인 판 ----

/**
 * 덩굴 키우기와 큰 판은 아이가 먼저 두어 잘 두면 이기는 판, 어디로 뻗을까는 이기는 칸이 꼭 하나인 더 작은 자리,
 * 돌려도 같은 판은 반 바퀴 돌려도 같고 한가운데 칸이 열려 있지 않은 판, 두 번씩 두기와 직접 만든 판은 먼저 둘 때와 나중에 둘 때의 값이 같은 판이다
 * (src/core/vine-ladder.js의 smallBoards). 가로 3칸 세로 2칸 판처럼 더 줄일 수 없으면 없다. 작은 판이 하나뿐이면 "작은 판 하나 더"는 없다.
 */
export function smallerVine(origin, turn = 0) {
  if (!origin.board || checkVine(origin.board) !== null) return null;
  const list = smallVineBoards(origin);
  // 작은 판이 하나뿐이면 같은 판을 또 내지 않는다(둘 이상이면 차례로 돈다)
  if (list.length === 0 || (list.length === 1 && turn > 0)) return null;
  return wrap(list[turn % list.length]);
}

// ---- 두 색 칠하기: 선(또는 동그라미) 하나를 뺀 판 ----

/**
 * 같은 종이에서 선이나 동그라미 하나를 뺀 판이다(src/core/twocolor-ladder.js의 smallBoards). 선 하나 더 판은 새 선을 그대로 두고 옛 직선 하나를 뺀다.
 * 끝이 떠 버리는 선이 생기는 판, 누를 자리가 좁아지는 판은 내지 않는다.
 * 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 안 되는 판과 번갈아 낸다. 선이 하나뿐이라 더 줄일 수 없으면 없다.
 */
export function smallerTwocolor(origin, turn = 0) {
  if (!origin.board || checkTwocolor(origin.board) !== null) return null;
  return wrap(pickByTurn(smallTwocolorBoards(origin), solveTwocolor(origin.board).possible, turn));
}

// ---- 공평한 규칙 만들기: 색을 하나 줄이거나 칸이 더 적은 것의 판 ----

/**
 * 같은 것에서 색을 하나 줄인 판(빨강의 몫은 그대로)과, 칸이 더 적은 것(주사위 두 번 → 동전과 주사위, 주사위 하나 / 돌림판은 칸 하나나 둘 적은 것)에 같은 색과 몫의 판이다
 * (src/core/fairrule-ladder.js의 smallBoards). 다시 굴리기 판은 다시 하는 칸이 하나 이상 있어야 하는 판만 낸다.
 * 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 안 되는 판과 번갈아 낸다. 더 줄일 수 없으면(동전 둘을 두 색에) 없다.
 */
export function smallerFairrule(origin, turn = 0) {
  if (!origin.board || checkFairrule(origin.board) !== null) return null;
  return wrap(pickByTurn(smallFairruleBoards(origin), solveFairrule(origin.board).possible, turn));
}

// ---- 뛰어넘어 없애기: 같은 종류의 판 모음에서 구멍(1단계는 말)이 더 적은 판 ----

/**
 * 같은 종류(1단계는 한 줄과 세 줄, 2단계는 작은 모양, 고르는 판, 깃발 구멍이 있는 판, 어디든 하나만 남기는 판)의 판 모음에서
 * 구멍이 더 적은 판(1단계는 말이 더 적은 판)을 원래 판보다 조금 작은 것부터 낸다(src/core/pegjump-ladder.js의 smallBoards).
 * 되는 판에서는 되는 판만, 안 되는 판에서는 되는 판부터 세 가지 무늬로 안 되는 판과 번갈아 낸다. 더 줄일 수 없으면 없다.
 */
export function smallerPegjump(origin, turn = 0) {
  if (!origin.board || checkPegjump(origin.board) !== null) return null;
  return wrap(pickByTurn(smallPegjumpBoards(origin), solvePegjump(origin.board).possible, turn));
}

// ---- 몇 줄에 몇 개씩: 한 줄에 설 나무 수가 같고 밭이 작거나 나무가 적은 판 ----

/**
 * 한 줄에 설 나무 수는 같고, 밭이 작거나 나무가 적은 밭을 원래 밭에서 조금 줄인 것부터 낸다(src/core/orchard-ladder.js의 smallBoards).
 * 점 사이를 건너뛰는 줄이 꼭 필요한 밭이면 작은 밭도 그런 밭이다. 안 되는 판이 없는 형식이다. 더 줄일 수 없으면 없다.
 */
export function smallerOrchard(origin, turn = 0) {
  if (!origin.board || checkOrchard(origin.board) !== null) return null;
  return wrap(pickByTurn(smallOrchardBoards(origin), true, turn));
}

// ---- 두 조각으로 가르기: 그림의 종류나 칸이 더 적은 판 ----

/**
 * 종류 하나를 빼거나, 바깥 줄 하나를 떼어 내거나, 가로나 세로가 하나 작은 판에 같은 종류를 새로 놓은 판을 낸다(src/core/twopiece-ladder.js의 smallBoards).
 * 원래 판이 안 되는 판이면 가장자리에 짝 셋이 저마다 나란히 붙은 작은 판과 번갈아 낸다. 더 줄일 수 없으면 없다.
 */
export function smallerTwopiece(origin, turn = 0) {
  if (!origin.board || checkTwopiece(origin.board) !== null) return null;
  return wrap(pickByTurn(smallTwopieceBoards(origin), solveTwopiece(origin.board).possible, turn));
}

// ---- 백을 넘으면 끝: 굴리는 수와 목표가 더 작은 판, 견줄 규칙이 더 적은 판 ----

/**
 * 손으로 하기는 네 번에 50, 세 번에 30인 판(원래 판보다 작은 것만), 규칙 견주기는 견줄 규칙을 셋이나 둘로 줄인 판
 * (셈으로 가장 많이 모으는 규칙은 남긴다), 가장 좋은 규칙과 견주기는 굴리는 수를 줄인 판을 낸다(src/core/hundred-ladder.js의 smallBoards).
 */
export function smallerHundred(origin, turn = 0) {
  if (!origin.board || checkHundred(origin.board) !== null) return null;
  return wrap(pickByTurn({ yes: smallHundredBoards(origin.board), no: [] }, true, turn));
}

// ---- 같은 수 카드 사이에 끼워 넣기: 쌍이 더 적은 판 ----

/**
 * 같은 규칙에 쌍이 더 적은 빈 판을 낸다. 안 되는 판에서는 같은 까닭으로 안 되는 더 작은 판도(무늬로 안 되는 쌍의 수,
 * 또는 가장 큰 수를 가운데에 미리 놓은 판) 번갈아 낸다(src/core/cardgap-ladder.js의 smallBoards).
 */
export function smallerCardgap(origin, turn = 0) {
  if (!origin.board || checkCardgap(origin.board) !== null) return null;
  return wrap(pickByTurn(smallCardgapBoards(origin), solveCardgap(origin.board).possible, turn));
}

// ---- 통 세 개로 물 재기: 통이 더 작은 같은 종류의 판 ----

/**
 * 수도가 있는지와 통 수가 같고 통이 더 작은 판(src/core/jugs-ladder.js의 smallBoards). 되는 판에서는 가장 적은 붓기 수가 많지 않은 되는 판만,
 * 안 되는 판에서는 되는 판부터 같은 까닭으로 안 되는 판과 번갈아 낸다.
 */
export function smallerJugs(origin, turn = 0) {
  if (!origin.board || checkJugs(origin.board) !== null) return null;
  return wrap(pickByTurn(smallJugsBoards(origin), solveJugs(origin.board).possible, turn));
}

// ---- 점 지워 네모 없애기: 반듯한 것만 세거나 한 줄이 작은 판 ----

/**
 * 비스듬한 것도 세는 판이면 반듯한 것만 세는 같은 판, 한 줄이 작은 판(src/core/nosquare-ladder.js의 smallBoards).
 * 가장 적게 지우는 수가 원래 판보다 많지 않은 판만 낸다. 안 되는 판이 없는 형식이다.
 */
export function smallerNosquare(origin, turn = 0) {
  if (!origin.board || checkNosquare(origin.board) !== null) return null;
  return wrap(pickByTurn(smallNosquareBoards(origin), true, turn));
}

// ---- 두 거울: 보이는 물고기가 더 적은 판 ----

/**
 * 같은 물고기 자리에서 맞출 수가 더 적은 판, 표는 줄이 적은 판, 모두 찾기는 그렇게 되는 각이 더 적은 판(src/core/mirrors-ladder.js의 smallBoards).
 * 안 되는 판이 없는 형식이다.
 */
export function smallerMirrors(origin, turn = 0) {
  if (!origin.board || checkMirrors(origin.board) !== null) return null;
  return wrap(pickByTurn(smallMirrorsBoards(origin), true, turn));
}

// ---- 같은 모양 다시 만들기: 같은 모양에서 고를 조각이 더 적은 판 ----

/**
 * 같은 모양에서 고를 조각이 더 적은 판(src/core/remake-ladder.js의 smallBoards). 둘 고르기는 꼭 쓸 조각을 정한 쟁반, 그다음 정해 준 두 조각,
 * 짝 찾기는 정해 준 두 조각, 모두 찾기는 찾을 짝이 더 적은 쟁반이다. 새 조각 둘은 더 작은 판이 없다.
 * 될까요 판이 안 되는 판이면 되는 판부터, 한 조각이 어디에도 들어가지 않는 판과 번갈아 낸다.
 */
export function smallerRemake(origin, turn = 0) {
  if (!origin.board || checkRemake(origin.board) !== null) return null;
  return wrap(pickByTurn(smallRemakeBoards(origin), solveRemake(origin.board).possible, turn));
}

// ---- 별까지 몇 년: 탈것과 단위는 그대로, 더 가까운 곳의 물음 ----

/**
 * 탈것, 단위, 빠르기의 배는 그대로 두고 더 가까운 곳으로 바꾼 물음들의 판을 낸다(src/core/faraway-ladder.js의 smallBoards).
 * 바꾼 물음의 칸은 원래보다 낮다(0이 더 적다). 모두 답이 있는 판이다. 더 가까운 곳이 없는 물음은 빼고, 남는 물음이 없으면 더 작은 판이 없다.
 */
export function smallerFaraway(origin, turn = 0) {
  if (!origin.board || checkFaraway(origin.board) !== null) return null;
  return wrap(pickByTurn(smallFarawayBoards(origin), true, turn));
}

// ---- 선 그어 칸 차지: 같은 단계에서 긋지 않은 선이 더 적은 판 ----

/**
 * 같은 단계의 판(작은 판 포함) 가운데 긋지 않은 선이 더 적은 판을 차례로 낸다(src/core/boxes-ladder.js의 smallBoards).
 * 같은 단계의 판은 아이의 자리가 이기는 판이거나 고르는 판이라 종류가 같다. 직접 만든 판은 더 작은 빈 판(두기 전에 고른다)이다.
 * 칸 하나짜리 판처럼 더 줄일 수 없으면 없다.
 */
export function smallerBoxes(origin, turn = 0) {
  if (!origin.board || checkBoxes(origin.board) !== null) return null;
  const list = smallBoxesBoards(origin);
  return list.length > 0 ? wrap(list[turn % list.length]) : null;
}

// ---- 서로 다른 직사각형으로 나누기: 가로나 세로를 한 칸 줄인 판 ----

/**
 * 가로를 한 칸 줄인 판, 세로를 한 칸 줄인 판을 차례로 낸다(src/core/allrects-ladder.js의 smallBoards). 할 일은 그대로다.
 * 놓인 조각은 줄인 판에 다 들어가는 것만 둔다. 서로 다른 조각 둘 이상으로 나눌 수 있는 판만 낸다. 안 되는 판이 없는 형식이다.
 */
export function smallerAllrects(origin, turn = 0) {
  if (!origin.board || checkAllrects(origin.board) !== null) return null;
  return wrap(pickByTurn(smallAllrectsBoards(origin), true, turn));
}

// ---- 직선으로 가르기: 점 하나를 뺀 판 ----

/**
 * 마지막 점을 뺀 판부터 거꾸로, 가장 적은 직선의 수가 아래 끝과 같은 판을 둘까지 낸다(src/core/linesplit-ladder.js의 smallBoards).
 * 안 되는 판이 없는 형식이다. 점이 둘뿐인 판은 더 줄일 수 없다.
 */
export function smallerLinesplit(origin, turn = 0) {
  if (!origin.board || checkLinesplit(origin.board) !== null) return null;
  return wrap(pickByTurn(smallLinesplitBoards(origin), true, turn));
}

// ---- 격자 따라 똑같이 자르기: 칸이나 조각이나 그림이 더 적은 판 ----

/**
 * 그림을 뺀 판, 맞게 자른 한 가지에서 조각 하나를 떼어 낸 판, 같은 조각 수로 칸이 적은 새 판을 낸다(src/core/samecut-ladder.js의 smallBoards).
 * 원래 판이 안 되는 판이면 같은 까닭(칸 수 또는 돌)으로 안 되는 작은 판과 번갈아 낸다. 더 줄일 수 없으면 없다.
 */
export function smallerSamecut(origin, turn = 0) {
  if (!origin.board || checkSamecut(origin.board) !== null) return null;
  return wrap(pickByTurn(smallSamecutBoards(origin), solveSamecut(origin.board).possible, turn));
}

// ---- 끊긴 내기 나누기: 앞으로 더 이겨야 하는 판이 더 적은 판 ----

/**
 * 더 많이 남은 사람의 판을 하나 줄인 판, 두 사람 모두 하나씩 줄인 판을 차례로 낸다(src/core/stake-ladder.js의 smallBoards).
 * 두 사람 모두 한 판씩만 남은 판에는 더 작은 판이 없다.
 */
export function smallerStake(origin, turn = 0) {
  if (!origin.board || checkStake(origin.board) !== null) return null;
  return wrap(pickByTurn({ yes: smallStakeBoards(origin.board), no: [] }, true, turn));
}

// ---- 삼각형 네 개 놓기: 삼각형이 더 작은 판 ----

/**
 * 긴 변을 한 칸 줄인 판, 짧은 변을 한 칸 줄인 판을 차례로 낸다(src/core/fourtri-ladder.js의 smallBoards). 만들 빈 곳의 모양은 같다.
 * 짧은 두 변이 1칸씩인 판에는 더 작은 판이 없다.
 */
export function smallerFourtri(origin, turn = 0) {
  if (!origin.board || checkFourtri(origin.board) !== null) return null;
  return wrap(pickByTurn({ yes: smallFourtriBoards(origin.board), no: [] }, true, turn));
}

// ---- 수수께끼 묶음: 지금 푸는 수수께끼를 수를 줄인 판 ----

/**
 * 지금 푸는 수수께끼(origin.at번째) 하나를 수를 줄여 낸다(src/core/riddles-ladder.js의 smallBoards). 가장 작은 것부터 두 가지를 차례로.
 * 수가 없는 이야기는 그 수를 적은 물음("세 명이 …")이 된다.
 */
export function smallerRiddles(origin, turn = 0) {
  if (!origin.board || checkRiddles(origin.board) !== null) return null;
  return wrap(pickByTurn({ yes: smallRiddlesBoards(origin.board, origin.at ?? 0), no: [] }, true, turn));
}

// ---- 구석으로 가는 말: 칸이 더 적은 판 ----

/**
 * 같은 단계, 같은 가는 법의 판 가운데 칸이 더 적은 판을 칸이 많은 것부터 차례로 낸다(src/core/corner-ladder.js의 smallBoards).
 * 할 일(두기, 칠하기)은 원래 판을 따른다. 직접 만든 판은 같은 가는 법의 더 작은 빈 판이다. 가장 작은 판에는 더 작은 판이 없다.
 */
export function smallerCorner(origin, turn = 0) {
  if (!origin.board || checkCorner(origin.board) !== null) return null;
  return wrap(pickByTurn({ yes: smallCornerBoards(origin), no: [] }, true, turn));
}

// ---- 끝자리의 되풀이: 더 적게 곱하는 판 ----

/**
 * 같은 물음을 더 작게 낸다(src/core/lastdigit-ladder.js의 smallBoards): 끝자리를 묻는 판의 여러 자리 수는 먼저 끝자리가 같은 한 자리 수,
 * 그다음 같은 수를 13번, 9번, 6번 곱하는 판(원래 횟수보다 적은 것만). 판의 갈래는 그대로다. 6번 이하로 곱하는 판에는 더 작은 판이 없다.
 */
export function smallerLastdigit(origin, turn = 0) {
  if (!origin.board || checkLastdigit(origin.board) !== null) return null;
  return wrap(pickByTurn({ yes: smallLastdigitBoards(origin.board), no: [] }, true, turn));
}

// ---- 모자 게임: 친구가 더 적은 판, 한 친구의 표만 바꾸는 판 ----

/**
 * 같은 놀이를 더 작게 낸다(src/core/hatgame-ladder.js의 smallBoards): 작전 보고 세기는 같은 작전을 친구 둘이 하는 판,
 * 바꿀 표가 둘 이상인 판은 한 친구의 표만 바꾸고 나머지는 가장 많이 이기는 작전의 표로 정해 둔 판, 그다음 친구가 하나씩 적은 판. 판의 갈래는 그대로다.
 * 친구가 둘이고 바꿀 표가 하나인 판에는 더 작은 판이 없다.
 */
export function smallerHatgame(origin, turn = 0) {
  if (!origin.board || checkHatgame(origin.board) !== null) return null;
  return wrap(pickByTurn({ yes: smallHatgameBoards(origin.board), no: [] }, true, turn));
}

// ---- 두 단추 승강기: 건물이 낮거나 두 수가 작은 판 ----

/**
 * 같은 할 일을 더 작게 낸다(src/core/lift-ladder.js의 smallBoards): 층 수와 두 수의 합이 작은 판. 함께 나누는 수가 1보다 큰지와
 * 건물이 넉넉히 높은지는 원래 판과 같다. 가기 판은 가장 적게 누르는 횟수가 원래 판보다 많지 않다.
 * 못 가는 층을 묻는 판에서는 갈 수 있는 작은 판부터, 같은 까닭으로 못 가는 작은 판과 번갈아 낸다.
 */
export function smallerLift(origin, turn = 0) {
  if (!origin.board || checkLift(origin.board) !== null) return null;
  return wrap(pickByTurn(smallLiftBoards(origin.board), solveLift(origin.board).possible, turn));
}

// ---- 어림 수수께끼: 지금 푸는 수수께끼를 수를 줄인 판 ----

/**
 * 지금 푸는 수수께끼(origin.at번째) 하나를 같은 종류에서 수를 줄여 낸다(src/core/guessbig-ladder.js의 smallBoards). 큰 것부터 두 가지를 차례로.
 * 고를 것은 서로 먼 셋이다. 더 줄일 수 없는 수수께끼에는 없다.
 */
export function smallerGuessbig(origin, turn = 0) {
  if (!origin.board || checkGuessbig(origin.board) !== null) return null;
  return wrap(pickByTurn({ yes: smallGuessbigBoards(origin.board, origin.at ?? 0), no: [] }, true, turn));
}

// ---- 꽃잎 뜯기: 꽃잎이 더 적은 판 ----

/**
 * 같은 단계, 같은 꼴(꽃, 줄기)의 판 가운데 꽃잎이 더 적은 판을 꽃잎이 많은 것부터 차례로 낸다(src/core/petals-ladder.js의 smallBoards).
 * 먼저 뜯을 쪽을 고르는 판이면 작은 판도 고른다. 직접 만든 판은 같은 꼴의 더 작은 빈 자리 없는 판이다. 가장 작은 판에는 더 작은 판이 없다.
 */
export function smallerPetals(origin, turn = 0) {
  if (!origin.board || checkPetals(origin.board) !== null) return null;
  return wrap(pickByTurn({ yes: smallPetalsBoards(origin), no: [] }, true, turn));
}

export const SMALLER = { coins: smallerCoins, trace: smallerTrace, code: smallerCode, swap: smallerSwap, tile: smallerTile, duel: smallerDuel, tax: smallerTax, logic: smallerLogic, block: smallerBlock, river: smallerRiver, cups: smallerCups, dandelion: smallerDandelion, maze: smallerMaze, rulehunt: smallerRulehunt, untangle: smallerUntangle, lamps: smallerLamps, rooms: smallerRooms, machine: smallerMachine, split: smallerSplit, eyeball: smallerEyeball, cutpaste: smallerCutpaste, fold: smallerFold, domino: smallerDomino, pieces: smallerPieces, magic: smallerMagic, apart: smallerApart, keymaze: smallerKeymaze, cipher: smallerCipher, seqpath: smallerSeqpath, pancake: smallerPancake, product: smallerProduct, sim: smallerSim, matches: smallerMatches, fair: smallerFair, rowflip: smallerRowflip, foxrabbit: smallerFoxrabbit, pins: smallerPins, net: smallerNet, regionmap: smallerRegionmap, blackhole: smallerBlackhole, tower: smallerTower, racetrack: smallerRacetrack, discpair: smallerDiscpair, tilings: smallerTilings, fingers: smallerFingers, signs: smallerSigns, views: smallerViews, slide: smallerSlide, fourdigits: smallerFourdigits, yesno: smallerYesno, degree: smallerDegree, nopay: smallerNopay, pig: smallerPig, seqgrid: smallerSeqgrid, erase: smallerErase, ruler: smallerRuler, hats: smallerHats, chords: smallerChords, flowerbed: smallerFlowerbed, diagonal: smallerDiagonal, train: smallerTrain, pizza: smallerPizza, tetra: smallerTetra, bigger: smallerBigger, rhyme: smallerRhyme, change: smallerChange, squares: smallerSquares, random: smallerRandom, birds: smallerBirds, pento: smallerPento, guess3: smallerGuess3, lineup: smallerLineup, doors: smallerDoors, pentogame: smallerPentogame, chair: smallerChair, dframe: smallerDframe, snake: smallerSnake, piles: smallerPiles, pouch: smallerPouch, vine: smallerVine, twocolor: smallerTwocolor, fairrule: smallerFairrule, pegjump: smallerPegjump, orchard: smallerOrchard, twopiece: smallerTwopiece, hundred: smallerHundred, cardgap: smallerCardgap, jugs: smallerJugs, nosquare: smallerNosquare, mirrors: smallerMirrors, remake: smallerRemake, faraway: smallerFaraway, boxes: smallerBoxes, allrects: smallerAllrects, linesplit: smallerLinesplit, samecut: smallerSamecut, stake: smallerStake, fourtri: smallerFourtri, riddles: smallerRiddles, corner: smallerCorner, lastdigit: smallerLastdigit, hatgame: smallerHatgame, lift: smallerLift, guessbig: smallerGuessbig, petals: smallerPetals };
