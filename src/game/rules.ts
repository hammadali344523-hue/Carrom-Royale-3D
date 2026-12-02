import { getBaselinePose } from './constants';
import {
  createInitialPieces,
  createTutorialPieces,
  findNearestValidStrikerOffset,
  findOpenCenterSpot,
  powerToSpeed,
} from './physics';
import type {
  BoardRulesState,
  CoinType,
  MatchConfig,
  PieceState,
  PocketEvent,
  SeatIndex,
  TeamId,
} from '../types/carrom';

export function getTeamForSeat(seat: SeatIndex): TeamId {
  return (seat % 2) as TeamId;
}

export function getNextSeat(seat: SeatIndex, format: MatchConfig['format']): SeatIndex {
  if (format === '1v1') {
    return seat === 0 ? 2 : 0;
  }
  return ((seat + 1) % 4) as SeatIndex;
}

export function createInitialBoardRules(config: MatchConfig, boardNumber = 1, scores: [number, number] = [0, 0], boardsWon: [number, number] = [0, 0]): {
  rules: BoardRulesState;
  pieces: PieceState[];
} {
  const pieces =
    config.mode === 'tutorial'
      ? createTutorialPieces(0)
      : createInitialPieces();

  const startingSeat: SeatIndex =
    config.mode === 'tutorial' || config.mode === 'practice'
      ? 0
      : boardNumber % 2 === 1
        ? 0
        : config.format === '1v1'
          ? 2
          : 1;

  const placement = findNearestValidStrikerOffset(pieces, startingSeat, 0);
  const striker: PieceState = {
    id: 'striker',
    type: 'striker',
    x: placement.x,
    z: placement.z,
    vx: 0,
    vz: 0,
    spin: 0,
    pocketed: false,
    dropProgress: 0,
    pocketIndex: null,
  };
  pieces.push(striker);

  const rules: BoardRulesState = {
    format: config.format,
    matchLength: config.matchLength,
    mode: config.mode,
    difficulty: config.difficulty,
    boardNumber,
    scores: [...scores] as [number, number],
    boardsWon: [...boardsWon] as [number, number],
    activeSeat: startingSeat,
    turnPhase: 'placing',
    queenState: 'on_board',
    queenHolderTeam: null,
    dueCoins: [0, 0],
    pocketedCounts: [0, 0],
    lastEventMessage: config.mode === 'tutorial' ? 'Slide striker and pocket a White coin!' : 'Break shot! Aim and strike.',
    strikerOffset: placement.offset,
    winnerTeam: null,
    boardWinnerTeam: null,
    boardPointsAwarded: 0,
    turnNumber: 1,
    tutorialStep: 0,
  };

  return { rules, pieces };
}

export function positionStriker(
  rules: BoardRulesState,
  pieces: PieceState[],
  offsetNormalized: number,
): boolean {
  const clamped = Math.max(-1, Math.min(1, offsetNormalized));
  const pose = getBaselinePose(rules.activeSeat, clamped);
  let striker = pieces.find((p) => p.type === 'striker');
  if (!striker) {
    striker = {
      id: 'striker',
      type: 'striker',
      x: pose.x,
      z: pose.z,
      vx: 0,
      vz: 0,
      spin: 0,
      pocketed: false,
      dropProgress: 0,
      pocketIndex: null,
    };
    pieces.push(striker);
  }
  striker.pocketed = false;
  striker.dropProgress = 0;
  striker.pocketIndex = null;
  striker.vx = 0;
  striker.vz = 0;
  striker.x = pose.x;
  striker.z = pose.z;
  rules.strikerOffset = clamped;
  return true;
}

export function executeShot(
  rules: BoardRulesState,
  pieces: PieceState[],
  offsetNormalized: number,
  angle: number,
  power: number,
): boolean {
  positionStriker(rules, pieces, offsetNormalized);
  const striker = pieces.find((p) => p.type === 'striker');
  if (!striker) return false;

  const speed = powerToSpeed(power);
  striker.vx = Math.cos(angle) * speed;
  striker.vz = Math.sin(angle) * speed;
  rules.turnPhase = 'shooting';
  return true;
}

function returnCoinToCenter(pieces: PieceState[], type: CoinType): boolean {
  const candidate = pieces.find((p) => p.type === type && p.pocketed);
  if (!candidate) return false;
  const spot = findOpenCenterSpot(pieces);
  candidate.pocketed = false;
  candidate.dropProgress = 0;
  candidate.pocketIndex = null;
  candidate.vx = 0;
  candidate.vz = 0;
  candidate.x = spot.x;
  candidate.z = spot.z;
  return true;
}

export function countRemainingCoins(pieces: PieceState[]): { white: number; black: number; queenOnBoard: boolean } {
  let white = 0;
  let black = 0;
  let queenOnBoard = false;
  for (const p of pieces) {
    if (p.pocketed) continue;
    if (p.type === 'white') white++;
    else if (p.type === 'black') black++;
    else if (p.type === 'queen') queenOnBoard = true;
  }
  return { white, black, queenOnBoard };
}

export function resolveTurnAfterStop(
  rules: BoardRulesState,
  pieces: PieceState[],
  pocketedInTurn: PocketEvent[],
): {
  boardEnded: boolean;
  matchEnded: boolean;
  foul: boolean;
  message: string;
} {
  const team = getTeamForSeat(rules.activeSeat);
  const ownType: CoinType = team === 0 ? 'white' : 'black';
  const oppType: CoinType = team === 0 ? 'black' : 'white';

  const strikerPocketed = pocketedInTurn.some((e) => e.type === 'striker');
  const ownPocketed = pocketedInTurn.filter((e) => e.type === ownType).length;
  const oppPocketed = pocketedInTurn.filter((e) => e.type === oppType).length;
  const queenPocketed = pocketedInTurn.some((e) => e.type === 'queen');

  let message = '';
  const foul = strikerPocketed;

  // Practice & Tutorial special handling
  if (rules.mode === 'practice') {
    const counts = countRemainingCoins(pieces);
    if (counts.white === 0 && counts.black === 0 && !counts.queenOnBoard) {
      rules.turnPhase = 'board_over';
      rules.boardWinnerTeam = 0;
      rules.winnerTeam = 0;
      return { boardEnded: true, matchEnded: true, foul, message: 'Board cleared in Practice!' };
    }
    const placement = findNearestValidStrikerOffset(pieces, 0, 0);
    positionStriker(rules, pieces, placement.offset);
    rules.turnPhase = 'placing';
    message = strikerPocketed
      ? 'Striker fouled! Practice continues.'
      : ownPocketed + oppPocketed > 0 || queenPocketed
        ? 'Great shot! Aim again.'
        : 'Try another angle!';
    rules.lastEventMessage = message;
    return { boardEnded: false, matchEnded: false, foul, message };
  }

  if (rules.mode === 'tutorial') {
    const counts = countRemainingCoins(pieces);
    if (rules.tutorialStep === 0 && counts.white === 0) {
      rules.tutorialStep = 1;
      const nextPieces = createTutorialPieces(1);
      pieces.length = 0;
      pieces.push(...nextPieces);
      const placement = findNearestValidStrikerOffset(pieces, 0, 0);
      positionStriker(rules, pieces, placement.offset);
      rules.turnPhase = 'placing';
      rules.lastEventMessage = 'Step 2: Pocket the Red Queen, then cover it with a White coin!';
      return { boardEnded: false, matchEnded: false, foul: false, message: rules.lastEventMessage };
    }
    if (rules.tutorialStep === 1 && !counts.queenOnBoard && counts.white < 2) {
      rules.turnPhase = 'match_over';
      rules.boardWinnerTeam = 0;
      rules.winnerTeam = 0;
      rules.scores[0] = 5;
      rules.boardsWon[0] = 1;
      rules.lastEventMessage = 'Tutorial Complete! Ready for real matches.';
      return { boardEnded: true, matchEnded: true, foul: false, message: rules.lastEventMessage };
    }
    if (strikerPocketed && rules.tutorialStep === 1 && !counts.queenOnBoard) {
      returnCoinToCenter(pieces, 'queen');
    }
    const placement = findNearestValidStrikerOffset(pieces, 0, 0);
    positionStriker(rules, pieces, placement.offset);
    rules.turnPhase = 'placing';
    rules.lastEventMessage = strikerPocketed
      ? 'Watch out! Avoid pocketing the striker.'
      : 'Keep going — pocket the highlighted target coins!';
    return { boardEnded: false, matchEnded: false, foul, message: rules.lastEventMessage };
  }

  // Authentic Carrom Queen resolution
  const wasPendingCover = rules.queenState === 'pending_cover' && rules.queenHolderTeam === team;

  if (queenPocketed) {
    if (strikerPocketed) {
      returnCoinToCenter(pieces, 'queen');
      rules.queenState = 'on_board';
      rules.queenHolderTeam = null;
      message = 'Foul! Striker pocketed — Queen returned to center.';
    } else if (ownPocketed > 0) {
      rules.queenState = team === 0 ? 'covered_team_0' : 'covered_team_1';
      rules.queenHolderTeam = team;
      message = 'Queen pocketed & covered!';
    } else {
      rules.queenState = 'pending_cover';
      rules.queenHolderTeam = team;
      message = 'Queen pocketed! Pocket your coin next shot to cover it.';
    }
  } else if (wasPendingCover) {
    if (!strikerPocketed && ownPocketed > 0) {
      rules.queenState = team === 0 ? 'covered_team_0' : 'covered_team_1';
      message = 'Queen covered!';
    } else {
      returnCoinToCenter(pieces, 'queen');
      rules.queenState = 'on_board';
      rules.queenHolderTeam = null;
      message = 'Queen not covered — returned to center.';
    }
  }

  // Update pocketed counts (before penalty returns)
  rules.pocketedCounts[team] += ownPocketed;
  const oppTeam: TeamId = team === 0 ? 1 : 0;
  rules.pocketedCounts[oppTeam] += oppPocketed;

  // Handle striker foul penalty
  if (strikerPocketed) {
    const returned = returnCoinToCenter(pieces, ownType);
    if (returned) {
      rules.pocketedCounts[team] = Math.max(0, rules.pocketedCounts[team] - 1);
      if (!message) message = 'Foul! Striker pocketed — 1 coin returned.';
    } else {
      rules.dueCoins[team] += 1;
      if (!message) message = 'Foul! Striker pocketed — 1 penalty coin due.';
    }
  } else if (ownPocketed > 0 && rules.dueCoins[team] > 0) {
    // Repay any owed due coins
    while (rules.dueCoins[team] > 0 && rules.pocketedCounts[team] > 0) {
      if (returnCoinToCenter(pieces, ownType)) {
        rules.pocketedCounts[team] -= 1;
        rules.dueCoins[team] -= 1;
      } else {
        break;
      }
    }
  }

  // Check if board has a winner
  const counts = countRemainingCoins(pieces);
  let boardWinner: TeamId | null = null;
  if (counts.white === 0 && counts.black === 0) {
    boardWinner = strikerPocketed ? oppTeam : team;
  } else if (counts.white === 0) {
    boardWinner = 0;
  } else if (counts.black === 0) {
    boardWinner = 1;
  }

  if (boardWinner !== null) {
    // If Queen is still pending cover on the winning shot (meaning player cleared their last coin & Queen was pending/on-shot)
    if (rules.queenState === 'pending_cover' && rules.queenHolderTeam === boardWinner && !strikerPocketed) {
      rules.queenState = boardWinner === 0 ? 'covered_team_0' : 'covered_team_1';
    } else if (rules.queenState === 'pending_cover') {
      rules.queenState = 'on_board';
      rules.queenHolderTeam = null;
    }

    const loserRemaining = boardWinner === 0 ? counts.black : counts.white;
    const queenBonus =
      (boardWinner === 0 && rules.queenState === 'covered_team_0') ||
      (boardWinner === 1 && rules.queenState === 'covered_team_1')
        ? 3
        : 0;
    const points = Math.max(1, loserRemaining) + queenBonus;

    rules.scores[boardWinner] += points;
    rules.boardsWon[boardWinner] += 1;
    rules.boardWinnerTeam = boardWinner;
    rules.boardPointsAwarded = points;

    let matchEnded = false;
    if (rules.matchLength === '1-board') {
      matchEnded = true;
    } else if (rules.matchLength === '3-boards') {
      matchEnded = rules.boardsWon[0] >= 2 || rules.boardsWon[1] >= 2 || rules.boardNumber >= 3;
    } else if (rules.matchLength === '25-points') {
      matchEnded = rules.scores[0] >= 25 || rules.scores[1] >= 25;
    }

    if (matchEnded) {
      rules.winnerTeam = rules.scores[0] >= rules.scores[1] ? 0 : 1;
      if (rules.matchLength === '3-boards') {
        rules.winnerTeam = rules.boardsWon[0] >= rules.boardsWon[1] ? 0 : 1;
      }
      rules.turnPhase = 'match_over';
    } else {
      rules.turnPhase = 'board_over';
    }

    const teamLabel = boardWinner === 0 ? 'White Team' : 'Black Team';
    rules.lastEventMessage = `${teamLabel} wins Board ${rules.boardNumber} (+${points} pts)!`;
    return {
      boardEnded: true,
      matchEnded,
      foul,
      message: rules.lastEventMessage,
    };
  }

  // Decide turn continuation
  const keepTurn =
    !strikerPocketed &&
    (ownPocketed > 0 || (queenPocketed && rules.queenState === 'pending_cover'));

  if (!keepTurn) {
    rules.activeSeat = getNextSeat(rules.activeSeat, rules.format);
    if (!message) {
      message = oppPocketed > 0 ? 'Opponent coin pocketed — turn passes.' : 'Turn passes.';
    }
  } else if (!message) {
    message = ownPocketed > 1 ? `Double pocket! Shoot again.` : `Nice shot! Shoot again.`;
  }

  rules.turnNumber += 1;
  const placement = findNearestValidStrikerOffset(pieces, rules.activeSeat, 0);
  positionStriker(rules, pieces, placement.offset);
  rules.turnPhase = 'placing';
  rules.lastEventMessage = message;

  return {
    boardEnded: false,
    matchEnded: false,
    foul,
    message,
  };
}

export function calculateMatchRewards(params: {
  mode: MatchConfig['mode'];
  difficulty: MatchConfig['difficulty'];
  playerWon: boolean;
  playerScore: number;
  queenCapturedByPlayer: boolean;
}): {
  baseCoins: number;
  queenBonus: number;
  totalBaseCoins: number;
} {
  if (params.mode === 'tutorial') {
    return { baseCoins: 60, queenBonus: 0, totalBaseCoins: 60 };
  }
  if (params.mode === 'practice') {
    return { baseCoins: 25, queenBonus: 0, totalBaseCoins: 25 };
  }

  const diffMultiplier =
    params.mode === 'ai'
      ? params.difficulty === 'hard'
        ? 1.6
        : params.difficulty === 'medium'
          ? 1.25
          : 1.0
      : params.mode === 'online'
        ? 1.5
        : 1.1;

  const baseRaw = params.playerWon ? 80 + params.playerScore * 4 : 25 + params.playerScore * 2;
  const baseCoins = Math.round(baseRaw * diffMultiplier);
  const queenBonus = params.queenCapturedByPlayer ? 35 : 0;

  return {
    baseCoins,
    queenBonus,
    totalBaseCoins: baseCoins + queenBonus,
  };
}
