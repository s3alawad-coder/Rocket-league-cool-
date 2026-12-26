import { useState } from 'react';
import { CheckCircle2, Volume2, VolumeX } from 'lucide-react';
import { CareerStats, GameOptions, MatchConfig, Screen } from '../types';
import { BottomBar } from './BottomBar';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuProps {
  stats: CareerStats;
  options: GameOptions;
  onNavigate: (screen: Screen) => void;
  onQuickFreePlay: (cfg: MatchConfig) => void;
  onToggleMute: () => void;
  onToggleLanguage: () => void;
  onTogglePartyBot: () => void;
  onOpenChallenges: () => void;
  onOpenNews: () => void;
  onClaimChallenge: (id: string, credits: number, xp: number) => void;
  onOpenFriends: () => void;
  onOpenRings?: () => void;
  onOpenGallery?: (tab?: 'saved' | 'community') => void;
  onOpenOnline?: (tab?: 'public' | 'private' | 'friends') => void;
}

const DiamondDot = () => (
  <span
    className="w-3.5 h-3.5 flex items-center justify-center shrink-0"
    style={{
      transform: 'rotate(45deg)',
      background: 'linear-gradient(135deg, #facc15 0%, #f59e0b 100%)',
      boxShadow: '0 0 6px rgba(250,204,21,0.55)',
    }}
  >
    <span className="w-1.5 h-1.5 bg-white/90" />
  </span>
);

export function MainMenu({
  stats,
  options,
  onNavigate,
  onToggleMute,
  onToggleLanguage,
  onTogglePartyBot,
  onOpenChallenges,
  onOpenNews,
  onClaimChallenge,
  onOpenFriends,
  onOpenRings,
  onOpenGallery,
  onOpenOnline,
}: MainMenuProps) {
  const [selectedIdx, setSelectedIdx] = useState(1); // PLAY highlighted by default
  const [quitPrompt, setQuitPrompt] = useState(false);
  const [promoSlide, setPromoSlide] = useState(0);

  const isAr = options.language === 'ar';
  const claimed = stats.claimedChallenges || [];
  const rivalryProgress = stats.rivalryProgress ?? 4;

  const menuItems: {
    id: string;
    label: string;
    subtitle?: string;
    accent?: 'event' | 'shop' | 'play';
    diamond?: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'event',
      label: 'ROCKET LEAGUE',
      accent: 'event',
      onClick: () => onNavigate('event'),
    },
    {
      id: 'play',
      label: isAr ? 'العب' : 'PLAY',
      subtitle: isAr ? 'ادخل الملعب' : 'HIT THE FIELD',
      accent: 'play',
      diamond: true,
      onClick: () => onNavigate('play'),
    },
    {
      id: 'online',
      label: isAr ? 'لعب أونلاين' : 'ONLINE PLAY',
      subtitle: isAr ? 'عام • خاص بالكود • أصدقاء' : 'PUBLIC • PRIVATE • FRIENDS',
      diamond: true,
      onClick: () => onOpenOnline?.('public'),
    },
    {
      id: 'shop',
      label: isAr ? 'متجر العناصر' : 'ITEM SHOP',
      accent: 'shop',
      diamond: true,
      onClick: () => onNavigate('shop'),
    },
    {
      id: 'pass',
      label: isAr ? 'روكيت باس' : 'ROCKET PASS',
      diamond: true,
      onClick: () => onNavigate('pass'),
    },
    {
      id: 'garage',
      label: isAr ? 'الجراج' : 'GARAGE',
      diamond: true,
      onClick: () => onNavigate('garage'),
    },
    {
      id: 'club',
      label: stats.clubName ? stats.clubName.toUpperCase() : isAr ? 'إنشاء نادي' : 'CREATE A CLUB',
      onClick: () => onNavigate('club'),
    },
    {
      id: 'career',
      label: isAr ? 'الملف الشخصي' : 'PROFILE',
      diamond: true,
      onClick: () => onNavigate('career'),
    },
    {
      id: 'options',
      label: isAr ? 'الإعدادات' : 'SETTINGS',
      onClick: () => onNavigate('options'),
    },
    {
      id: 'quit',
      label: isAr ? 'خروج' : 'QUIT',
      onClick: () => setQuitPrompt(true),
    },
  ];

  const c3Claimed = claimed.includes('play_5_online');

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Subtle top-right install / audio / language utility chips (kept compact & clean) */}
      <div className="fixed top-3 right-3 z-30 flex items-center gap-1.5 pointer-events-auto">
        <PWAInstallButton language={options.language} />
        <button
          onClick={onToggleLanguage}
          className="px-2.5 py-1 text-[10px] font-display font-bold uppercase tracking-wider text-sky-100 bg-[#081529]/85 border border-sky-400/35 hover:border-white cursor-pointer"
        >
          {options.language === 'en' ? 'AR' : 'EN'}
        </button>
        <button
          onClick={onToggleMute}
          className="p-1.5 text-sky-100 bg-[#081529]/85 border border-sky-400/35 hover:border-white cursor-pointer"
          title="Audio"
        >
          {options.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* === LEFT COLUMN: ROCKET LEAGUE Logo + Exact 9 Menu Items === */}
      <div className="fixed left-4 sm:left-6 top-7 flex flex-col w-[225px] sm:w-[248px] pointer-events-auto">
        {/* Golden-Blue Event Logo matching IMG_1200 */}
        <button
          onClick={() => onNavigate('event')}
          className="relative mb-2.5 mx-auto flex flex-col items-center cursor-pointer group"
        >
          <div
            className="relative px-4 py-2 border-2 border-amber-300/80 shadow-lg overflow-hidden"
            style={{
              background:
                'linear-gradient(135deg, #071e3d 0%, #154c8f 42%, #0a1f3d 75%, #b45309 100%)',
              transform: 'skewX(-6deg)',
              boxShadow: '0 0 22px rgba(56,189,248,0.45), inset 0 0 12px rgba(250,204,21,0.35)',
            }}
          >
            <div
              className="flex flex-col items-center"
              style={{ transform: 'skewX(6deg)' }}
            >
              <span className="font-display font-black text-base tracking-[0.14em] leading-none text-white drop-shadow">
                ROCKET <span className="text-sky-300">LEAGUE</span>
              </span>
            </div>
          </div>
          <div className="h-[3px] w-40 mt-1 bg-gradient-to-r from-sky-400 via-amber-300 to-orange-500" />
        </button>

        {/* Exact 9-row skewed vertical navigation stack */}
        <nav className="flex flex-col gap-[3px]">
          {menuItems.map((item, idx) => {
            const isSelected = selectedIdx === idx;
            const isPlay = item.accent === 'play';
            const isShop = item.accent === 'shop';

            let bg = 'linear-gradient(90deg, rgba(8,19,38,0.92) 0%, rgba(12,26,49,0.82) 100%)';
            let border = '1px solid rgba(56,189,248,0.22)';
            let textColor = 'text-slate-100';

            if (isSelected && isPlay) {
              bg = 'linear-gradient(90deg, #f8fbff 0%, #c8e9ff 52%, #6ec5f2 100%)';
              border = '1.5px solid #ffffff';
              textColor = 'text-[#08213d]';
            } else if (isSelected) {
              bg = 'linear-gradient(90deg, #e0f2fe 0%, #7dd3fc 70%, #0ea5e9 100%)';
              border = '1.5px solid #ffffff';
              textColor = 'text-[#08213d]';
            } else if (isShop) {
              bg = 'linear-gradient(90deg, rgba(72,42,10,0.94) 0%, rgba(36,24,14,0.88) 100%)';
              border = '1px solid rgba(251,191,36,0.45)';
              textColor = 'text-amber-100';
            } else if (item.accent === 'event') {
              bg = 'linear-gradient(90deg, rgba(9,23,46,0.95) 0%, rgba(28,36,56,0.88) 100%)';
              border = '1px solid rgba(250,204,21,0.35)';
            }

            return (
              <button
                key={item.id}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => {
                  setSelectedIdx(idx);
                  item.onClick();
                }}
                className={`group relative w-full text-left px-4 flex items-center justify-between transition-all duration-100 cursor-pointer ${
                  isPlay ? 'py-2.5' : 'py-[7px]'
                }`}
                style={{
                  background: bg,
                  border,
                  transform: 'skewX(-10deg)',
                  boxShadow: isSelected ? '0 0 18px rgba(125,211,252,0.55)' : 'none',
                }}
              >
                <div style={{ transform: 'skewX(10deg)' }} className="flex flex-col leading-none">
                  <span
                    className={`font-display font-bold uppercase tracking-[0.09em] ${
                      isPlay ? 'text-[17px]' : 'text-[13.5px]'
                    } ${textColor}`}
                  >
                    {item.label}
                  </span>
                  {item.subtitle && (
                    <span
                      className={`text-[9px] font-display font-bold tracking-[0.16em] mt-0.5 ${
                        isSelected ? 'text-sky-900' : 'text-sky-300/85'
                      }`}
                    >
                      {item.subtitle}
                    </span>
                  )}
                </div>

                {item.diamond && (
                  <div style={{ transform: 'skewX(10deg)' }}>
                    <DiamondDot />
                  </div>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* === RIGHT COLUMN: Event Promo Card + TRAINING CHALLENGES Card + Vertical NEWS Tab === */}
      <div className="fixed right-7 sm:right-9 top-14 w-[228px] sm:w-[248px] flex flex-col gap-2.5 pointer-events-auto">
        {/* Top Event Promo Banner Card (4/6 progress bar + carousel dots) */}
        <div
          onClick={() => onNavigate('event')}
          className="relative h-[126px] border border-sky-300/45 overflow-hidden cursor-pointer group"
          style={{
            background:
              promoSlide === 0
                ? 'linear-gradient(135deg, #06223d 0%, #0b4c7d 48%, #f59e0b 100%)'
                : 'linear-gradient(135deg, #0e1e40 0%, #1d4ed8 55%, #38bdf8 100%)',
          }}
        >
          {/* Decorative stylized car silhouette matching IMG_1200 top-right promo card */}
          <svg
            viewBox="0 0 260 110"
            className="absolute right-0 top-1 w-56 h-24 opacity-85 group-hover:scale-105 transition-transform"
          >
            <defs>
              <linearGradient id="promoCarGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ff9500" />
                <stop offset="100%" stopColor="#c2410c" />
              </linearGradient>
            </defs>
            <path
              d="M45 64 L68 48 L112 30 L162 28 L196 46 L232 52 L238 68 L220 74 L58 76 Z"
              fill="url(#promoCarGrad)"
              stroke="#1e293b"
              strokeWidth="4"
            />
            <path d="M115 35 L154 33 L176 47 L110 49 Z" fill="#0f172a" opacity="0.85" />
            <circle cx="88" cy="72" r="15" fill="#0f172a" stroke="#fb923c" strokeWidth="3" />
            <circle cx="195" cy="72" r="16" fill="#0f172a" stroke="#fb923c" strokeWidth="3" />
            <path d="M210 46 L234 24 L242 26 L220 50 Z" fill="#1e293b" />
            <rect x="220" y="20" width="28" height="6" transform="rotate(-12 220 20)" fill="#ff7b00" />
          </svg>

          <div className="absolute top-2 left-2.5 text-[10px] font-display font-bold tracking-widest uppercase text-amber-200">
            {promoSlide === 0 ? 'ROCKET LEAGUE' : 'CHAMPIONS FIELD'}
          </div>

          {/* Bottom progress strip (4/6) */}
          <div className="absolute inset-x-0 bottom-0 px-2.5 pt-2 pb-1.5 bg-[#040d1b]/90 border-t border-sky-400/25">
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-blue-500"
                  style={{ width: `${Math.min(100, (rivalryProgress / 6) * 100)}%` }}
                />
              </div>
              <span className="font-mono-num text-[10px] font-bold text-white">
                {rivalryProgress}/6
              </span>
            </div>
            {/* Carousel dots */}
            <div className="mt-1.5 flex items-center justify-center gap-1.5">
              {[0, 1, 2, 3, 4].map((d) => (
                <button
                  key={d}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPromoSlide(d % 2);
                  }}
                  className={`h-1 transition-all cursor-pointer ${
                    d === promoSlide ? 'w-5 bg-white' : 'w-2 bg-white/35'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* TRAINING CHALLENGES Card (Exact 3 items from IMG_1200) */}
        <div
          className="border border-sky-300/45 overflow-hidden shadow-xl"
          style={{
            background:
              'linear-gradient(180deg, rgba(20,58,108,0.94) 0%, rgba(11,32,64,0.95) 100%)',
          }}
        >
          <div className="py-2 px-3 text-center border-b border-sky-300/25">
            <div className="font-display font-black text-base tracking-[0.14em] text-sky-100 leading-none">
              {isAr ? 'التدريب' : 'TRAINING'}
            </div>
            <div className="font-display font-semibold text-[10px] tracking-[0.22em] text-sky-300/90 leading-tight mt-0.5">
              {isAr ? 'التحديات' : 'CHALLENGES'}
            </div>
          </div>

          <div className="p-2.5 flex flex-col gap-2 text-[10.5px] leading-snug text-slate-100">
            <button
              onClick={onOpenRings}
              className="w-full py-2 px-2 bg-gradient-to-r from-cyan-500 to-sky-400 hover:brightness-110 text-[#04182f] font-display font-black text-[11px] tracking-wider uppercase cursor-pointer shadow"
            >
              {isAr ? 'مرحلة الحلقات (100 مستوى)' : 'RINGS MODE (100 LEVELS)'}
            </button>

            <button
              onClick={() => onOpenGallery?.('community')}
              className="w-full py-1.5 px-2 bg-amber-500/90 hover:bg-amber-400 text-slate-950 font-display font-black text-[10.5px] tracking-wider uppercase cursor-pointer"
            >
              {isAr ? 'معرض السيارات / الموقع' : 'COMMUNITY GALLERY'}
            </button>

            {/* Challenge 1 */}
            <div>
              <p>{isAr ? 'أكمل التدريب الأساسي' : 'Complete the Basic Tutorial in the Training Playlist'}</p>
              <div className="mt-1 flex items-center gap-1.5">
                <div className="flex-1 h-1.5 bg-slate-950/70">
                  <div
                    className="h-full bg-sky-400"
                    style={{ width: stats.tutorialBasicDone ? '100%' : '0%' }}
                  />
                </div>
                <span className="font-mono-num text-[9.5px] text-sky-200">
                  {stats.tutorialBasicDone ? '1/1' : '0/1'}
                </span>
              </div>
            </div>

            {/* Challenge 3 */}
            <button
              onClick={() => {
                if (!c3Claimed) onClaimChallenge('play_5_online', 250, 500);
              }}
              className="text-left group cursor-pointer"
            >
              <p className="group-hover:text-white transition">
                {isAr ? 'العب 5 مباريات في طور 2v2 أو 3v3' : 'Play 5 Online Matches in the 2v2 or 3v3 Playlist'}
              </p>
              <div className="mt-1 flex items-center gap-1 text-[9.5px] font-display font-bold tracking-wider uppercase">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className={c3Claimed ? 'text-sky-300' : 'text-emerald-300'}>
                  {c3Claimed
                    ? isAr
                      ? 'تم الاستلام (+250)'
                      : 'CLAIMED (+250 CR)'
                    : isAr
                    ? 'جاهز للاستلام'
                    : 'READY TO CLAIM'}
                </span>
              </div>
            </button>

            <button
              onClick={onOpenChallenges}
              className="mt-0.5 w-full py-1.5 bg-[#0e2a4f] hover:bg-sky-500/40 border border-sky-300/40 hover:border-white text-[10.5px] font-display font-bold tracking-[0.16em] uppercase text-white transition cursor-pointer"
            >
              {isAr ? 'عرض التحديات' : 'VIEW CHALLENGES'}
            </button>
          </div>
        </div>
      </div>

      {/* Far-Right Vertical NEWS Tab attached to screen edge */}
      <button
        onClick={onOpenNews}
        className="fixed right-0 top-[300px] z-30 w-6 py-4 flex flex-col items-center justify-center gap-1 border-y border-l border-amber-300/50 hover:bg-sky-500/30 transition pointer-events-auto cursor-pointer"
        style={{
          background: 'linear-gradient(180deg, #0b1c36 0%, #102a52 100%)',
        }}
      >
        <span
          className="font-display font-black text-[11px] tracking-[0.22em] text-amber-200 uppercase"
          style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
        >
          {isAr ? 'الأخبار' : 'NEWS'}
        </span>
      </button>

      {/* Quit Confirmation Overlay (graceful browser handler for QUIT item) */}
      {quitPrompt && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center pointer-events-auto">
          <div
            className="w-[340px] border border-sky-300/50 p-5 text-center shadow-2xl"
            style={{
              background: 'linear-gradient(180deg, #102e59 0%, #07152b 100%)',
            }}
          >
            <h3 className="font-display font-bold text-lg tracking-widest uppercase text-white">
              {isAr ? 'العودة إلى القائمة؟' : 'EXIT TO TITLE?'}
            </h3>
            <p className="text-xs text-sky-200/80 mt-2">
              {isAr
                ? 'تم حفظ جميع بياناتك وسيارتك تلقائياً.'
                : 'Your car preset, stats, and credits are saved locally.'}
            </p>
            <div className="flex gap-3 mt-5 justify-center">
              <button
                onClick={() => setQuitPrompt(false)}
                className="px-5 py-1.5 text-xs font-display font-bold uppercase tracking-wider bg-sky-200 text-[#07203d] border border-white cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'CANCEL'}
              </button>
              <button
                onClick={() => {
                  setQuitPrompt(false);
                  onNavigate('menu');
                }}
                className="px-5 py-1.5 text-xs font-display font-bold uppercase tracking-wider bg-[#0b2548] text-white border border-sky-300/40 hover:border-white cursor-pointer"
              >
                {isAr ? 'تأكيد' : 'OK'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Persistent bottom player bar */}
      <BottomBar
        stats={stats}
        onTogglePartyBot={onTogglePartyBot}
        onOpenFriends={onOpenFriends}
      />
    </div>
  );
}
