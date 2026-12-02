import type { LanguageCode } from '../types/carrom';

export interface TranslationStrings {
  appTitle: string;
  playNow: string;
  playAI: string;
  localPassPlay: string;
  onlineFriends: string;
  practiceTutorial: string;
  shop: string;
  inventory: string;
  settings: string;
  tutorial: string;
  leaderboard: string;
  dailyMissions: string;
  watchAd24h: string;
  reWatchAd24h: string;
  back: string;
  coins: string;
  startMatch: string;
  createRoom: string;
  joinRoom: string;
  roomCode: string;
  copyInvite: string;
  copied: string;
  ready: string;
  notReady: string;
  pause: string;
  resume: string;
  restart: string;
  quit: string;
  cancel: string;
  confirm: string;
  whiteTeam: string;
  blackTeam: string;
  queen: string;
  power: string;
  positionStriker: string;
  shoot: string;
  yourTurn: string;
  aiThinking: string;
  opponentTurn: string;
  matchResults: string;
  victory: string;
  defeat: string;
  watchAdDouble: string;
  playAgain: string;
  returnHome: string;
  free: string;
  unlocked: string;
  locked: string;
  equip: string;
  equipped: string;
  unlock: string;
  preview: string;
  musicVolume: string;
  sfxVolume: string;
  haptics: string;
  language: string;
  graphicsQuality: string;
  aimingGuide: string;
  cameraView: string;
}

const EN: TranslationStrings = {
  appTitle: 'Carrom Royale 3D',
  playNow: 'Play Match',
  playAI: 'Vs AI Robot',
  localPassPlay: 'Pass & Play',
  onlineFriends: 'Online Friends',
  practiceTutorial: 'Tutorial & Practice',
  shop: 'Skin Shop',
  inventory: 'Inventory',
  settings: 'Settings',
  tutorial: 'Tutorial',
  leaderboard: 'Leaderboard',
  dailyMissions: 'Daily Missions',
  watchAd24h: 'Ad · 24h',
  reWatchAd24h: 'Ad Again · 24h',
  back: 'Back',
  coins: 'Coins',
  startMatch: 'Start Match',
  createRoom: 'Create Room',
  joinRoom: 'Join Room',
  roomCode: 'Room Code',
  copyInvite: 'Copy Invite Link',
  copied: 'Copied',
  ready: 'Ready',
  notReady: 'Not Ready',
  pause: 'Pause',
  resume: 'Resume',
  restart: 'Restart',
  quit: 'Quit',
  cancel: 'Cancel',
  confirm: 'Confirm',
  whiteTeam: 'White Team',
  blackTeam: 'Black Team',
  queen: 'Queen',
  power: 'Power',
  positionStriker: 'Slide Striker',
  shoot: 'Strike',
  yourTurn: 'Your Turn',
  aiThinking: 'AI Aiming...',
  opponentTurn: 'Opponent Turn',
  matchResults: 'Match Results',
  victory: 'Victory!',
  defeat: 'Match Complete',
  watchAdDouble: 'Watch an ad to double your coins',
  playAgain: 'Play Again',
  returnHome: 'Home',
  free: 'Free',
  unlocked: 'Unlocked',
  locked: 'Locked',
  equip: 'Equip',
  equipped: 'Equipped',
  unlock: 'Unlock',
  preview: 'Preview',
  musicVolume: 'Music Volume',
  sfxVolume: 'Sound Effects',
  haptics: 'Haptic Feedback',
  language: 'Language',
  graphicsQuality: 'Graphics Quality',
  aimingGuide: 'Aiming Guide',
  cameraView: 'Camera Angle',
};

const HI: TranslationStrings = {
  ...EN,
  playNow: 'मैच खेलें',
  playAI: 'AI के विरुद्ध',
  localPassPlay: 'लोकल पास एंड प्ले',
  onlineFriends: 'ऑनलाइन मित्र',
  practiceTutorial: 'ट्यूटोरियल और अभ्यास',
  shop: 'स्किन शॉप',
  inventory: 'इन्वेंटरी',
  settings: 'सेटिंग्स',
  tutorial: 'ट्यूटोरियल',
  back: 'वापस',
  coins: 'सिक्के',
  startMatch: 'मैच शुरू करें',
  createRoom: 'रूम बनाएं',
  joinRoom: 'रूम जुड़ें',
  pause: 'रोकें',
  resume: 'जारी रखें',
  restart: 'पुनः शुरू करें',
  quit: 'बाहर निकलें',
  cancel: 'रद्द करें',
  confirm: 'पुष्टि करें',
  yourTurn: 'आपकी बारी',
  victory: 'जीत!',
  watchAdDouble: 'सिक्के दोगुने करने के लिए विज्ञापन देखें',
  playAgain: 'फिर खेलें',
  returnHome: 'होम',
};

const ES: TranslationStrings = {
  ...EN,
  playNow: 'Jugar Partida',
  playAI: 'Contra IA',
  localPassPlay: 'Mismo Dispositivo',
  onlineFriends: 'Amigos Online',
  practiceTutorial: 'Tutorial y Práctica',
  shop: 'Tienda',
  inventory: 'Inventario',
  settings: 'Ajustes',
  tutorial: 'Tutorial',
  back: 'Volver',
  coins: 'Monedas',
  startMatch: 'Iniciar Partida',
  createRoom: 'Crear Sala',
  joinRoom: 'Unirse a Sala',
  pause: 'Pausa',
  resume: 'Reanudar',
  restart: 'Reiniciar',
  quit: 'Salir',
  cancel: 'Cancelar',
  confirm: 'Confirmar',
  yourTurn: 'Tu Turno',
  victory: '¡Victoria!',
  watchAdDouble: 'Ver anuncio para duplicar monedas',
  playAgain: 'Jugar de Nuevo',
  returnHome: 'Inicio',
};

const FR: TranslationStrings = {
  ...EN,
  playNow: 'Jouer',
  playAI: 'Contre IA',
  localPassPlay: 'Local Partagé',
  onlineFriends: 'Amis en Ligne',
  practiceTutorial: 'Tutoriel et Pratique',
  shop: 'Boutique',
  inventory: 'Inventaire',
  settings: 'Paramètres',
  tutorial: 'Tutoriel',
  back: 'Retour',
  coins: 'Pièces',
  startMatch: 'Lancer la Partie',
  createRoom: 'Créer un Salon',
  joinRoom: 'Rejoindre',
  pause: 'Pause',
  resume: 'Reprendre',
  restart: 'Recommencer',
  quit: 'Quitter',
  cancel: 'Annuler',
  confirm: 'Confirmer',
  yourTurn: 'À Vous de Jouer',
  victory: 'Victoire !',
  watchAdDouble: 'Regarder une pub pour doubler vos pièces',
  playAgain: 'Rejouer',
  returnHome: 'Accueil',
};

const AR: TranslationStrings = {
  ...EN,
  playNow: 'العب الآن',
  playAI: 'ضد الذكاء الاصطناعي',
  localPassPlay: 'لعب محلي',
  onlineFriends: 'أصدقاء أونلاين',
  practiceTutorial: 'التدريب والشرح',
  shop: 'المتجر',
  inventory: 'المقتنيات',
  settings: 'الإعدادات',
  tutorial: 'الشرح',
  back: 'رجوع',
  coins: 'عملات',
  startMatch: 'بدء المباراة',
  createRoom: 'إنشاء غرفة',
  joinRoom: 'انضمام لغرفة',
  pause: 'إيقاف مؤقت',
  resume: 'استئناف',
  restart: 'إعادة البدء',
  quit: 'خروج',
  cancel: 'إلغاء',
  confirm: 'تأكيد',
  yourTurn: 'دورك',
  victory: 'فوز!',
  watchAdDouble: 'شاهد إعلاناً لمضاعفة عملاتك',
  playAgain: 'العب مجدداً',
  returnHome: 'الرئيسية',
};

export const TRANSLATIONS: Record<LanguageCode, TranslationStrings> = {
  en: EN,
  hi: HI,
  es: ES,
  fr: FR,
  ar: AR,
};

export const LANGUAGE_LABELS: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'ar', label: 'العربية' },
];
