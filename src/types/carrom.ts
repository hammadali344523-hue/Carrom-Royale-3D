export type GameMode = 'ai' | 'local' | 'online' | 'practice' | 'tutorial';
export type MatchFormat = '1v1' | '2v2';
export type AIDifficulty = 'easy' | 'medium' | 'hard';
export type MatchLength = '1-board' | '3-boards' | '25-points';
export type CoinType = 'white' | 'black' | 'queen' | 'striker';
export type TeamId = 0 | 1; // 0 = White team (bottom/top), 1 = Black team (top or right/left)
export type SeatIndex = 0 | 1 | 2 | 3; // 0: Bottom, 1: Right, 2: Top, 3: Left

export type ScreenId =
  | 'home'
  | 'modes'
  | 'lobby'
  | 'room'
  | 'game'
  | 'results'
  | 'shop'
  | 'inventory'
  | 'leaderboard'
  | 'missions'
  | 'settings'
  | 'tutorial';

export type LanguageCode = 'en' | 'hi' | 'es' | 'fr' | 'ar';
export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface Vec2 {
  x: number;
  z: number;
}

export interface PieceState {
  id: string;
  type: CoinType;
  x: number;
  z: number;
  vx: number;
  vz: number;
  spin: number;
  pocketed: boolean;
  dropProgress: number; // 0 on board, >0..1 dropping into pocket
  pocketIndex: number | null;
}

export interface PocketDef {
  index: number;
  x: number;
  z: number;
}

export interface CollisionEvent {
  aId: string;
  bId: string; // 'cushion' if wall hit
  speed: number;
  x: number;
  z: number;
}

export interface PocketEvent {
  pieceId: string;
  type: CoinType;
  pocketIndex: number;
}

export interface AimPreview {
  valid: boolean;
  start: Vec2;
  end: Vec2;
  bounceEnd: Vec2 | null;
  hitPieceId: string | null;
  hitPoint: Vec2 | null;
}

export interface PlayerSeatInfo {
  seat: SeatIndex;
  team: TeamId;
  name: string;
  isAI: boolean;
  strikerSkinId: string;
  connected?: boolean;
  ready?: boolean;
}

export type TurnPhase = 'placing' | 'aiming' | 'shooting' | 'settling' | 'ai_thinking' | 'board_over' | 'match_over';

export interface BoardRulesState {
  format: MatchFormat;
  matchLength: MatchLength;
  mode: GameMode;
  difficulty: AIDifficulty;
  boardNumber: number;
  scores: [number, number];
  boardsWon: [number, number];
  activeSeat: SeatIndex;
  turnPhase: TurnPhase;
  queenState: 'on_board' | 'pending_cover' | 'covered_team_0' | 'covered_team_1';
  queenHolderTeam: TeamId | null;
  dueCoins: [number, number]; // Penalty coins owed to center when striker pocketed before any own coin
  pocketedCounts: [number, number]; // Own coins currently pocketed on this board
  lastEventMessage: string;
  strikerOffset: number; // [-1, 1] normalized along active baseline
  winnerTeam: TeamId | null;
  boardWinnerTeam: TeamId | null;
  boardPointsAwarded: number;
  turnNumber: number;
  tutorialStep: number;
}

export interface MatchConfig {
  mode: GameMode;
  format: MatchFormat;
  difficulty: AIDifficulty;
  matchLength: MatchLength;
  roomCode?: string;
  localSeat?: SeatIndex;
  seats?: PlayerSeatInfo[];
}

export interface MatchResultSummary {
  mode: GameMode;
  format: MatchFormat;
  difficulty: AIDifficulty;
  winnerTeam: TeamId | null;
  playerWon: boolean;
  scores: [number, number];
  boardsWon: [number, number];
  queenCapturedByPlayer: boolean;
  playerCoinsPocketed: number;
  baseCoinsEarned: number;
  bonusCoinsEarned: number;
  totalCoinsAwarded: number;
  adDoubled: boolean;
  adAttempted: boolean;
  adStatusMessage: string | null;
  matchConfig: MatchConfig;
}

export type SkinCategory = 'board' | 'striker' | 'background';

export interface BoardSkin {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  tier: 'free' | 'classic' | 'artisan' | 'royal';
  surfaceHex: string;
  surfaceSecondaryHex: string;
  frameHex: string;
  frameAccentHex: string;
  inlayHex: string;
  ringHex: string;
  pocketHex: string;
  pattern: 'classic' | 'lotus' | 'compass' | 'lattice' | 'sunburst' | 'minimal';
}

export interface StrikerSkin {
  id: string;
  name: string;
  title: string;
  price: number;
  tier: 'free' | 'pro' | 'master' | 'legend';
  primaryHex: string;
  secondaryHex: string;
  rimHex: string;
  emblem: 'star' | 'crown' | 'lotus' | 'bolt' | 'shield' | 'flame' | 'moon' | 'compass';
  avatarBgHex: string;
}

export interface BackgroundSkin {
  id: string;
  name: string;
  ambience: string;
  price: number;
  tier: 'free' | 'studio' | 'lounge' | 'grand';
  skyHex: string;
  fogHex: string;
  tableHex: string;
  accentLightHex: string;
  keyIntensity: number;
}

export interface SettingsState {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  hapticsEnabled: boolean;
  language: LanguageCode;
  graphicsQuality: GraphicsQuality;
  aimGuideEnabled: boolean;
  cameraPreset: 'angled' | 'topdown';
  confirmExitAdEnabled: boolean;
}

export type DailyMissionId = 'play_matches' | 'win_match' | 'pocket_coins' | 'cover_queen';

export interface DailyMissionItem {
  id: DailyMissionId;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
}

export interface DailyMissionsState {
  dateKey: string;
  items: DailyMissionItem[];
}

export interface TemporarySkinUnlock {
  category: SkinCategory;
  skinId: string;
  unlockedAt: number;
  expiresAt: number;
}

export interface ExpiredSkinNotice {
  category: SkinCategory;
  skinId: string;
  expiredAt: number;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  wins: number;
  matchesPlayed: number;
  totalEarnings: number;
  queensCovered: number;
  isLocalPlayer: boolean;
  updatedAt: number;
}

export interface PlayerProfileState {
  playerName: string;
  coins: number;
  totalEarnings: number;
  unlockedBoards: string[];
  unlockedStrikers: string[];
  unlockedBackgrounds: string[];
  temporaryUnlocks: TemporarySkinUnlock[];
  expiredSkinNotices: ExpiredSkinNotice[];
  equippedBoard: string;
  equippedStriker: string;
  equippedBackground: string;
  matchesPlayed: number;
  matchesWon: number;
  queensCovered: number;
  tutorialCompleted: boolean;
  dailyMissions: DailyMissionsState;
  settings: SettingsState;
}

export interface RoomSeat {
  seat: SeatIndex;
  team: TeamId;
  clientId: string | null;
  name: string;
  strikerSkinId: string;
  ready: boolean;
  isAI: boolean;
}

export interface MultiplayerRoomState {
  code: string;
  format: MatchFormat;
  matchLength: MatchLength;
  hostClientId: string;
  status: 'waiting' | 'playing' | 'finished';
  seats: RoomSeat[];
  boardSkinId: string;
  createdAt: number;
}
