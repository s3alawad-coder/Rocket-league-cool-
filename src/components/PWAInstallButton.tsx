import { useState } from 'react';
import { Download, MoreVertical, PlusSquare, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  language: 'en' | 'ar';
}

export function PWAInstallButton({ language }: PWAInstallButtonProps) {
  const { canPromptNatively, isStandalone, isIOS, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isStandalone) return null;

  const isAr = language === 'ar';

  const handleClick = async () => {
    if (canPromptNatively) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-display font-bold uppercase tracking-wider text-sky-950 bg-gradient-to-r from-sky-300 to-cyan-200 border border-white/80 hover:brightness-110 transition cursor-pointer shadow"
        title={isAr ? 'تثبيت كتطبيق على الجوال' : 'Install as Mobile App'}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{isAr ? 'تثبيت التطبيق' : 'INSTALL APP'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto"
          onClick={() => setShowGuide(false)}
        >
          <div
            dir={isAr ? 'rtl' : 'ltr'}
            className="w-full max-w-[390px] border border-sky-300/60 p-5 text-white shadow-2xl relative"
            style={{
              background: 'linear-gradient(180deg, #0f2c56 0%, #051124 100%)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="absolute top-3 right-3 p-1 text-sky-200 hover:text-white cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <img
                src="/pwa-192x192.png"
                alt="Rocket League"
                className="w-12 h-12 rounded-xl border border-sky-300/50 shadow"
              />
              <div>
                <h3 className="font-display font-black text-base tracking-wide text-white leading-tight">
                  {isAr ? 'تثبيت Rocket League على جوالك' : 'Install Rocket League'}
                </h3>
                <p className="text-[11px] text-sky-200/85 mt-0.5">
                  {isAr
                    ? 'تطبيق كامل الشاشة بأيقونة مستقلة — بدون متجر'
                    : 'Full-screen app with its own home screen icon'}
                </p>
              </div>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-xs bg-[#071a34]/90 border border-sky-400/30 p-3.5">
                <div className="flex items-center gap-2 font-display font-bold text-sky-300 text-[11px] uppercase tracking-wider">
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'آيفون (Safari)' : 'iPhone / iPad (Safari)'}</span>
                </div>
                <div className="flex items-start gap-2.5 text-slate-100">
                  <Share className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? '1. افتح اللعبة في متصفح Safari ثم اضغط زر «مشاركة».'
                      : '1. Open this game in Safari and tap the Share button.'}
                  </span>
                </div>
                <div className="flex items-start gap-2.5 text-slate-100">
                  <PlusSquare className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? '2. مرر للأسفل واختر «إضافة إلى الشاشة الرئيسية».'
                      : '2. Scroll down and tap "Add to Home Screen".'}
                  </span>
                </div>
                <div className="text-sky-100/90 pt-1">
                  {isAr
                    ? '3. اضغط «إضافة» وستظهر اللعبة كتطبيق مستقل بشاشة كاملة.'
                    : '3. Tap "Add" and launch it straight from your home screen.'}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs bg-[#071a34]/90 border border-sky-400/30 p-3.5">
                <div className="flex items-center gap-2 font-display font-bold text-sky-300 text-[11px] uppercase tracking-wider">
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'أندرويد (Chrome)' : 'Android (Chrome)'}</span>
                </div>
                <div className="flex items-start gap-2.5 text-slate-100">
                  <MoreVertical className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? '1. افتح اللعبة في متصفح Chrome ثم اضغط قائمة النقاط الثلاث (⋮).'
                      : '1. Open this game in Chrome and tap the menu icon (⋮).'}
                  </span>
                </div>
                <div className="flex items-start gap-2.5 text-slate-100">
                  <Download className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? '2. اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'
                      : '2. Tap "Install app" or "Add to Home screen".'}
                  </span>
                </div>
                <div className="text-sky-200/80 pt-1 border-t border-sky-400/20 mt-2">
                  {isAr
                    ? 'للآيفون (Safari): اضغط زر المشاركة ← إضافة إلى الشاشة الرئيسية.'
                    : 'On iPhone (Safari): Tap Share → Add to Home Screen.'}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full py-2 text-xs font-display font-bold uppercase tracking-wider bg-sky-300 text-[#051830] border border-white hover:brightness-110 cursor-pointer"
            >
              {isAr ? 'حسناً، فهمت' : 'GOT IT'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator({ language }: { language: 'en' | 'ar' }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  const isAr = language === 'ar';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed top-2 left-1/2 -translate-x-1/2 z-[80] flex items-center gap-2 px-3 py-1 bg-amber-950/95 border border-amber-400/60 text-amber-100 text-[11px] font-display font-bold shadow-lg pointer-events-none"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
      <span>
        {isAr
          ? 'بدون إنترنت — الأطوار المحلية والتدريب تعمل بشكل طبيعي'
          : 'Offline — Local modes & training ready'}
      </span>
    </div>
  );
}
