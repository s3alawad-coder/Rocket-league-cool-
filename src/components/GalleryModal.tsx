import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Cloud,
  Copy,
  Download,
  Globe,
  HardDrive,
  ImagePlus,
  LogIn,
  LogOut,
  Pencil,
  RefreshCw,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CommunityGalleryItem,
  SavedCarDesign,
  SavedCustomAsset,
  getDeduplicatedStorageStats,
  renderScaledThumbnail,
  resizeImageFileToDataUrl,
} from '../utils/customModelStore';

interface GalleryModalProps {
  language: 'en' | 'ar';
  initialTab?: 'saved' | 'balls' | 'arenas' | 'community';
  savedCars: SavedCarDesign[];
  savedBalls?: SavedCustomAsset[];
  savedArenas?: SavedCustomAsset[];
  hasActiveBallFile?: boolean;
  hasActiveArenaFile?: boolean;
  activeBallName?: string;
  activeArenaName?: string;
  galleryItems: CommunityGalleryItem[];
  userEmail?: string | null;
  userUid?: string | null;
  cloudSyncing?: boolean;
  onClose: () => void;
  onCaptureCurrentCar: () => string;
  onCapturePreview?: (target: 'car' | 'ball' | 'arena') => string;
  onSaveCarDesign: (name: string, thumbnailDataUrl: string) => void;
  onUpdateSavedCar?: (id: string, patch: { name?: string; thumbnailDataUrl?: string }) => void;
  onEquipSavedCar: (car: SavedCarDesign) => void;
  onDeleteSavedCar: (id: string) => void;
  onSaveBallAsset?: (name: string, thumbnailDataUrl: string) => void;
  onEquipSavedBall?: (item: SavedCustomAsset) => void;
  onUpdateSavedBall?: (id: string, patch: { name?: string; thumbnailDataUrl?: string }) => void;
  onDeleteSavedBall?: (id: string) => void;
  onSaveArenaAsset?: (name: string, thumbnailDataUrl: string) => void;
  onEquipSavedArena?: (item: SavedCustomAsset) => void;
  onUpdateSavedArena?: (id: string, patch: { name?: string; thumbnailDataUrl?: string }) => void;
  onDeleteSavedArena?: (id: string) => void;
  onPublishCar: (car: SavedCarDesign) => void;
  onDownloadGalleryItem: (item: CommunityGalleryItem) => void;
  onImportShareCode: (code: string) => boolean;
  onSignIn?: () => void;
  onSignOut?: () => void;
  onRefreshCommunity?: () => void;
  onDeleteCommunityItem?: (id: string) => void;
}

export function GalleryModal({
  language,
  initialTab = 'saved',
  savedCars,
  savedBalls = [],
  savedArenas = [],
  hasActiveBallFile = false,
  hasActiveArenaFile = false,
  activeBallName = '',
  activeArenaName = '',
  galleryItems,
  userEmail,
  userUid,
  cloudSyncing,
  onClose,
  onCaptureCurrentCar,
  onCapturePreview,
  onSaveCarDesign,
  onUpdateSavedCar,
  onEquipSavedCar,
  onDeleteSavedCar,
  onSaveBallAsset,
  onEquipSavedBall,
  onUpdateSavedBall,
  onDeleteSavedBall,
  onSaveArenaAsset,
  onEquipSavedArena,
  onUpdateSavedArena,
  onDeleteSavedArena,
  onPublishCar,
  onDownloadGalleryItem,
  onImportShareCode,
  onSignIn,
  onSignOut,
  onRefreshCommunity,
  onDeleteCommunityItem,
}: GalleryModalProps) {
  const isAr = language === 'ar';
  const [tab, setTab] = useState<'saved' | 'balls' | 'arenas' | 'community'>(initialTab);
  const [newCarName, setNewCarName] = useState('');
  const [previewImg, setPreviewImg] = useState('');
  const [previewZoom, setPreviewZoom] = useState(1);
  const [previewFit, setPreviewFit] = useState<'cover' | 'contain'>('cover');
  const [newAssetName, setNewAssetName] = useState('');
  const [assetPreviewImg, setAssetPreviewImg] = useState('');
  const [assetZoom, setAssetZoom] = useState(1);
  const [assetFit, setAssetFit] = useState<'cover' | 'contain'>('cover');
  const [editing, setEditing] = useState<{
    kind: 'car' | 'ball' | 'arena';
    id: string;
    name: string;
    thumb: string;
    zoom: number;
    fit: 'cover' | 'contain';
  } | null>(null);
  const [shareCodeInput, setShareCodeInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [storageInfo, setStorageInfo] = useState<{ uniqueFiles: number; totalBytes: number }>({
    uniqueFiles: 0,
    totalBytes: 0,
  });
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const assetImgInputRef = useRef<HTMLInputElement | null>(null);
  const editImgInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    getDeduplicatedStorageStats().then(setStorageInfo).catch(() => {});
  }, [savedCars.length, savedBalls.length, savedArenas.length]);

  useEffect(() => {
    if (!previewImg) {
      const cap = onCaptureCurrentCar();
      if (cap) setPreviewImg(cap);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2600);
  };

  const handleUploadThumb = async (file: File) => {
    const url = await resizeImageFileToDataUrl(file);
    if (url) setPreviewImg(url);
  };

  const handleSave = async () => {
    const name = newCarName.trim() || (isAr ? `سيارة ${savedCars.length + 1}` : `Car ${savedCars.length + 1}`);
    const rawThumb = previewImg || onCaptureCurrentCar();
    const thumb = rawThumb ? await renderScaledThumbnail(rawThumb, previewZoom, previewFit) : '';
    onSaveCarDesign(name, thumb);
    setNewCarName('');
    setPreviewZoom(1);
    flash(isAr ? 'تم حفظ السيارة بصورتها في الكراج (أوفلاين بدون تكرار)' : 'Saved to Garage offline (deduplicated)');
  };

  const handleSaveExtraAsset = async (kind: 'ball' | 'arena') => {
    const fallbackName =
      kind === 'ball'
        ? activeBallName || (isAr ? `كورة ${savedBalls.length + 1}` : `Ball ${savedBalls.length + 1}`)
        : activeArenaName || (isAr ? `مرحلة ${savedArenas.length + 1}` : `Stage ${savedArenas.length + 1}`);
    const name = newAssetName.trim() || fallbackName;
    const rawThumb = assetPreviewImg || onCapturePreview?.(kind) || onCaptureCurrentCar();
    const thumb = rawThumb ? await renderScaledThumbnail(rawThumb, assetZoom, assetFit) : '';
    if (kind === 'ball' && onSaveBallAsset) {
      onSaveBallAsset(name, thumb);
      flash(isAr ? `تم حفظ الكورة "${name}" في الكراج بصورتها` : `Saved ball "${name}"`);
    } else if (kind === 'arena' && onSaveArenaAsset) {
      onSaveArenaAsset(name, thumb);
      flash(isAr ? `تم حفظ المرحلة "${name}" في الكراج بصورتها` : `Saved stage "${name}"`);
    }
    setNewAssetName('');
    setAssetPreviewImg('');
    setAssetZoom(1);
  };

  const copyShareCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      flash(isAr ? 'تم نسخ كود المشاركة!' : 'Share code copied!');
    } catch {
      flash(code.slice(0, 28) + '...');
    }
  };

  const sizeMb = (storageInfo.totalBytes / (1024 * 1024)).toFixed(2);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 pointer-events-auto select-none"
    >
      <input
        ref={imgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleUploadThumb(file);
          e.target.value = '';
        }}
      />
      <input
        ref={assetImgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) {
            const url = await resizeImageFileToDataUrl(file);
            if (url) setAssetPreviewImg(url);
          }
          e.target.value = '';
        }}
      />
      <input
        ref={editImgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file && editing) {
            const url = await resizeImageFileToDataUrl(file);
            if (url) setEditing((prev) => (prev ? { ...prev, thumb: url } : prev));
          }
          e.target.value = '';
        }}
      />

      <div className="w-full max-w-[920px] max-h-[90vh] bg-[#081a36] border-2 border-sky-300/70 shadow-[0_0_55px_rgba(14,165,233,0.35)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-[#051226] border-b border-sky-300/35 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-sky-300" />
            <div>
              <h2 className="font-display font-black text-lg tracking-wider text-white leading-none">
                {isAr ? 'الكراج المحفوظ ومعرض المشاركة' : 'SAVED GARAGE & COMMUNITY GALLERY'}
              </h2>
              <p className="text-[10px] text-emerald-300 flex items-center gap-1.5 mt-1">
                <HardDrive className="w-3 h-3" />
                {isAr
                  ? `يعمل بدون إنترنت · ملفات فريدة بدون تكرار: ${storageInfo.uniqueFiles} (${sizeMb} MB)`
                  : `Offline Ready · Unique Deduplicated Files: ${storageInfo.uniqueFiles} (${sizeMb} MB)`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {userEmail ? (
              <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 bg-emerald-950/70 border border-emerald-400/50 text-[10px] text-emerald-200">
                <Cloud className="w-3.5 h-3.5" />
                <span className="max-w-[140px] truncate">{userEmail}</span>
                {onSignOut && (
                  <button
                    onClick={onSignOut}
                    title={isAr ? 'تسجيل الخروج' : 'Sign Out'}
                    className="text-rose-300 hover:text-white cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" />
                  </button>
                )}
              </div>
            ) : (
              onSignIn && (
                <button
                  onClick={onSignIn}
                  className="px-3 py-1.5 bg-sky-200 hover:bg-white text-[#07203d] font-display font-black text-[10px] flex items-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {isAr ? 'تسجيل الدخول' : 'SIGN IN'}
                </button>
              )
            )}
            <button
              onClick={onClose}
              aria-label="Close"
              className="w-8 h-8 flex items-center justify-center bg-slate-900 hover:bg-rose-700 border border-white/20 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-sky-300/30 bg-[#06152c]">
          <button
            onClick={() => {
              setTab('saved');
              setEditing(null);
            }}
            className={`h-11 font-display font-bold text-xs tracking-wider uppercase border-b-2 cursor-pointer transition ${
              tab === 'saved'
                ? 'bg-sky-200 text-[#07203d] border-white'
                : 'text-sky-100/80 border-transparent hover:bg-white/10'
            }`}
          >
            {isAr ? `سياراتي (${savedCars.length})` : `CARS (${savedCars.length})`}
          </button>
          <button
            onClick={() => {
              setTab('balls');
              setEditing(null);
              setAssetPreviewImg('');
              setNewAssetName(activeBallName || '');
            }}
            className={`h-11 font-display font-bold text-xs tracking-wider uppercase border-b-2 cursor-pointer transition ${
              tab === 'balls'
                ? 'bg-sky-200 text-[#07203d] border-white'
                : 'text-sky-100/80 border-transparent hover:bg-white/10'
            }`}
          >
            {isAr ? `الكور (${savedBalls.length})` : `BALLS (${savedBalls.length})`}
          </button>
          <button
            onClick={() => {
              setTab('arenas');
              setEditing(null);
              setAssetPreviewImg('');
              setNewAssetName(activeArenaName || '');
            }}
            className={`h-11 font-display font-bold text-xs tracking-wider uppercase border-b-2 cursor-pointer transition ${
              tab === 'arenas'
                ? 'bg-sky-200 text-[#07203d] border-white'
                : 'text-sky-100/80 border-transparent hover:bg-white/10'
            }`}
          >
            {isAr ? `المراحل (${savedArenas.length})` : `STAGES (${savedArenas.length})`}
          </button>
          <button
            onClick={() => {
              setTab('community');
              setEditing(null);
            }}
            className={`h-11 font-display font-bold text-xs tracking-wider uppercase border-b-2 cursor-pointer transition ${
              tab === 'community'
                ? 'bg-sky-200 text-[#07203d] border-white'
                : 'text-sky-100/80 border-transparent hover:bg-white/10'
            }`}
          >
            {isAr ? `المعرض (${galleryItems.length})` : `GALLERY (${galleryItems.length})`}
          </button>
        </div>

        {statusMsg && (
          <div className="px-4 py-2 bg-emerald-900/90 border-b border-emerald-400/50 text-xs text-emerald-100 font-display font-bold flex items-center gap-2">
            <Check className="w-4 h-4" />
            {statusMsg}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* SAVED GARAGE CARS TAB */}
          {tab === 'saved' && (
            <>
              {/* Save Current Car Form with Image Capture / Upload + Size Control */}
              <div className="border border-emerald-400/45 bg-emerald-950/30 p-3.5 grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-3.5 items-center">
                <div className="space-y-1.5">
                  <div className="relative h-[104px] bg-[#040e1f] border border-white/25 overflow-hidden flex items-center justify-center">
                    {previewImg ? (
                      <img
                        src={previewImg}
                        alt="Car preview"
                        className={`w-full h-full ${previewFit === 'contain' ? 'object-contain' : 'object-cover'}`}
                        style={{ transform: `scale(${previewZoom})` }}
                      />
                    ) : (
                      <span className="text-[10px] text-slate-400">
                        {isAr ? 'صورة السيارة' : 'Car Preview'}
                      </span>
                    )}
                    <div className="absolute bottom-1 inset-x-1 flex gap-1 z-10">
                      <button
                        onClick={() => setPreviewImg(onCaptureCurrentCar())}
                        className="flex-1 py-1 bg-black/75 hover:bg-sky-700 text-[9px] font-bold text-white flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Camera className="w-3 h-3" /> {isAr ? 'التقاط' : 'SNAP'}
                      </button>
                      <button
                        onClick={() => imgInputRef.current?.click()}
                        className="flex-1 py-1 bg-black/75 hover:bg-emerald-700 text-[9px] font-bold text-white flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <ImagePlus className="w-3 h-3" /> {isAr ? 'صورة' : 'UPLOAD'}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-[9px] text-sky-100">
                    <span>{isAr ? 'الحجم' : 'Size'}</span>
                    <input
                      type="range"
                      min={0.5}
                      max={2.5}
                      step={0.05}
                      value={previewZoom}
                      onChange={(e) => setPreviewZoom(parseFloat(e.target.value))}
                      className="flex-1 accent-emerald-400 cursor-pointer"
                    />
                    <span className="font-mono-num w-8 text-center">{Math.round(previewZoom * 100)}%</span>
                    <button
                      type="button"
                      onClick={() => setPreviewFit((f) => (f === 'cover' ? 'contain' : 'cover'))}
                      className="px-1.5 py-0.5 bg-[#0b2a52] border border-sky-300/40 text-white cursor-pointer"
                    >
                      {previewFit === 'cover' ? (isAr ? 'ملء' : 'FILL') : (isAr ? 'كامل' : 'FIT')}
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="font-display font-bold text-xs tracking-wider text-emerald-200 uppercase">
                    {isAr
                      ? 'احفظ تصميم سيارتك الحالية في الكراج (تظهر لك بصورتها ويمكن تعيينها لأي روبوت)'
                      : 'SAVE CURRENT CAR DESIGN TO GARAGE (WITH IMAGE — USABLE FOR PLAYER & BOTS)'}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newCarName}
                      onChange={(e) => setNewCarName(e.target.value)}
                      maxLength={28}
                      placeholder={isAr ? 'اسم السيارة (مثال: سيارتي البرتقالية)...' : 'Car name...'}
                      className="flex-1 h-10 px-3 bg-[#020a18] border border-sky-300/45 text-white text-sm outline-none focus:border-white"
                    />
                    <button
                      onClick={() => void handleSave()}
                      className="px-5 h-10 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-black text-xs tracking-wider uppercase cursor-pointer shrink-0"
                    >
                      {isAr ? 'حفظ في الكراج' : 'SAVE TO GARAGE'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Saved Cars Grid */}
              {savedCars.length === 0 ? (
                <div className="border border-white/10 bg-[#051226]/70 p-8 text-center text-xs text-sky-200/75">
                  {isAr
                    ? 'لا توجد سيارات محفوظة بعد. احفظ سيارتك بالأعلى مع صورتها لتستخدمها في أي وقت أو تضعها للروبوتات.'
                    : 'No saved cars yet. Save your current car above with a preview image to reuse it anytime or assign it to bots.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {savedCars.map((car) => {
                    const isEditing = editing && editing.kind === 'car' && editing.id === car.id;
                    return (
                      <div
                        key={car.id}
                        className="border border-sky-300/40 bg-[#051226] overflow-hidden flex flex-col"
                      >
                        <div className="relative h-[126px] bg-[#020a18] overflow-hidden">
                          {(isEditing ? editing.thumb : car.thumbnailDataUrl) ? (
                            <img
                              src={isEditing ? editing.thumb : car.thumbnailDataUrl}
                              alt={car.name}
                              className={`w-full h-full ${isEditing && editing.fit === 'contain' ? 'object-contain' : 'object-cover'}`}
                              style={isEditing ? { transform: `scale(${editing.zoom})` } : undefined}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                              {car.loadout.body.toUpperCase()}
                            </div>
                          )}
                          <div className="absolute top-1.5 left-1.5 px-2 py-0.5 bg-black/75 text-[9px] font-display font-bold text-sky-200 uppercase z-10">
                            {car.customFileName ? '3D' : car.loadout.body.toUpperCase()}
                          </div>
                          {isEditing && (
                            <button
                              type="button"
                              onClick={() => editImgInputRef.current?.click()}
                              className="absolute bottom-1.5 left-1.5 px-2 py-1 bg-emerald-600 text-white text-[9px] font-bold flex items-center gap-1 cursor-pointer z-10"
                            >
                              <ImagePlus className="w-3 h-3" />
                              {isAr ? 'تغيير الصورة' : 'Image'}
                            </button>
                          )}
                          <div className="absolute bottom-1.5 right-1.5 flex gap-1 z-10">
                            <span
                              className="w-4 h-4 rounded-full border border-white/70"
                              style={{ backgroundColor: car.loadout.bluePrimary }}
                            />
                            <span
                              className="w-4 h-4 rounded-full border border-white/70"
                              style={{ backgroundColor: car.loadout.orangePrimary }}
                            />
                          </div>
                        </div>

                        <div className="p-2.5 flex flex-col gap-2">
                          {isEditing ? (
                            <>
                              <input
                                type="text"
                                value={editing.name}
                                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                                maxLength={32}
                                className="w-full h-8 px-2 bg-[#020a18] border border-sky-300/50 text-white text-xs outline-none"
                              />
                              <div className="flex items-center gap-1.5 text-[9px] text-sky-100">
                                <span>{isAr ? 'الحجم' : 'Size'}</span>
                                <input
                                  type="range"
                                  min={0.5}
                                  max={2.5}
                                  step={0.05}
                                  value={editing.zoom}
                                  onChange={(e) =>
                                    setEditing({ ...editing, zoom: parseFloat(e.target.value) })
                                  }
                                  className="flex-1 accent-emerald-400 cursor-pointer"
                                />
                                <span className="font-mono-num w-8 text-center">
                                  {Math.round(editing.zoom * 100)}%
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditing({
                                      ...editing,
                                      fit: editing.fit === 'cover' ? 'contain' : 'cover',
                                    })
                                  }
                                  className="px-1.5 py-0.5 bg-[#0b2a52] border border-sky-300/40 text-white cursor-pointer"
                                >
                                  {editing.fit === 'cover'
                                    ? isAr ? 'ملء' : 'FILL'
                                    : isAr ? 'كامل' : 'FIT'}
                                </button>
                              </div>
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const baked = editing.thumb
                                      ? await renderScaledThumbnail(
                                          editing.thumb,
                                          editing.zoom,
                                          editing.fit
                                        )
                                      : '';
                                    onUpdateSavedCar?.(car.id, {
                                      name: editing.name.trim() || car.name,
                                      thumbnailDataUrl: baked,
                                    });
                                    setEditing(null);
                                    flash(isAr ? 'تم تحديث الاسم والصورة!' : 'Updated!');
                                  }}
                                  className="flex-1 py-1.5 bg-emerald-500 text-slate-950 font-display font-black text-[10px] cursor-pointer"
                                >
                                  {isAr ? 'حفظ' : 'SAVE'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditing(null)}
                                  className="px-3 py-1.5 bg-slate-700 text-white text-[10px] cursor-pointer"
                                >
                                  {isAr ? 'إلغاء' : 'CANCEL'}
                                </button>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="font-display font-bold text-sm text-white truncate">
                                {car.name}
                              </div>
                              <div className="flex gap-1.5">
                                <button
                                  onClick={() => {
                                    onEquipSavedCar(car);
                                    flash(isAr ? `تم تجهيز: ${car.name}` : `Equipped: ${car.name}`);
                                  }}
                                  className="flex-1 py-1.5 bg-sky-200 hover:bg-white text-[#07203d] font-display font-black text-[10px] uppercase cursor-pointer"
                                >
                                  {isAr ? 'تجهيز' : 'EQUIP'}
                                </button>
                                {onUpdateSavedCar && (
                                  <button
                                    onClick={() =>
                                      setEditing({
                                        kind: 'car',
                                        id: car.id,
                                        name: car.name,
                                        thumb: car.thumbnailDataUrl,
                                        zoom: 1,
                                        fit: 'cover',
                                      })
                                    }
                                    className="px-2 py-1.5 bg-[#0b2a52] hover:bg-sky-600 text-white cursor-pointer"
                                    title={isAr ? 'تعديل الاسم والصورة' : 'Edit name & image'}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  onClick={() => {
                                    onPublishCar(car);
                                    setTab('community');
                                    flash(isAr ? 'تم نشر السيارة في المعرض!' : 'Published to Gallery!');
                                  }}
                                  className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                                  title={isAr ? 'نشر في المعرض' : 'Publish to Gallery'}
                                >
                                  <Share2 className="w-3 h-3" />
                                  {isAr ? 'نشر' : 'SHARE'}
                                </button>
                                <button
                                  onClick={() => onDeleteSavedCar(car.id)}
                                  className="px-2 py-1.5 bg-rose-900/80 hover:bg-rose-700 text-white cursor-pointer"
                                  title={isAr ? 'حذف' : 'Delete'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* SAVED BALLS & SAVED ARENAS TABS */}
          {(tab === 'balls' || tab === 'arenas') && (() => {
            const kind: 'ball' | 'arena' = tab === 'balls' ? 'ball' : 'arena';
            const list = kind === 'ball' ? savedBalls : savedArenas;
            const hasActiveFile = kind === 'ball' ? hasActiveBallFile : hasActiveArenaFile;
            const onEquip = kind === 'ball' ? onEquipSavedBall : onEquipSavedArena;
            const onUpdate = kind === 'ball' ? onUpdateSavedBall : onUpdateSavedArena;
            const onDelete = kind === 'ball' ? onDeleteSavedBall : onDeleteSavedArena;
            return (
              <>
                <div className="border border-emerald-400/45 bg-emerald-950/30 p-3.5 grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-3.5 items-center">
                  <div className="space-y-1.5">
                    <div className="relative h-[104px] bg-[#040e1f] border border-white/25 overflow-hidden flex items-center justify-center">
                      {assetPreviewImg ? (
                        <img
                          src={assetPreviewImg}
                          alt="Preview"
                          className={`w-full h-full ${assetFit === 'contain' ? 'object-contain' : 'object-cover'}`}
                          style={{ transform: `scale(${assetZoom})` }}
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400">
                          {kind === 'ball'
                            ? isAr ? 'صورة الكورة' : 'Ball Preview'
                            : isAr ? 'صورة المرحلة' : 'Stage Preview'}
                        </span>
                      )}
                      <div className="absolute bottom-1 inset-x-1 flex gap-1 z-10">
                        <button
                          type="button"
                          onClick={() =>
                            setAssetPreviewImg(onCapturePreview?.(kind) || onCaptureCurrentCar())
                          }
                          className="flex-1 py-1 bg-black/75 hover:bg-sky-700 text-[9px] font-bold text-white flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Camera className="w-3 h-3" /> {isAr ? 'التقاط' : 'SNAP'}
                        </button>
                        <button
                          type="button"
                          onClick={() => assetImgInputRef.current?.click()}
                          className="flex-1 py-1 bg-black/75 hover:bg-emerald-700 text-[9px] font-bold text-white flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <ImagePlus className="w-3 h-3" /> {isAr ? 'صورة' : 'UPLOAD'}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-[9px] text-sky-100">
                      <span>{isAr ? 'الحجم' : 'Size'}</span>
                      <input
                        type="range"
                        min={0.5}
                        max={2.5}
                        step={0.05}
                        value={assetZoom}
                        onChange={(e) => setAssetZoom(parseFloat(e.target.value))}
                        className="flex-1 accent-emerald-400 cursor-pointer"
                      />
                      <span className="font-mono-num w-8 text-center">{Math.round(assetZoom * 100)}%</span>
                      <button
                        type="button"
                        onClick={() => setAssetFit((f) => (f === 'cover' ? 'contain' : 'cover'))}
                        className="px-1.5 py-0.5 bg-[#0b2a52] border border-sky-300/40 text-white cursor-pointer"
                      >
                        {assetFit === 'cover' ? (isAr ? 'ملء' : 'FILL') : (isAr ? 'كامل' : 'FIT')}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <div className="font-display font-bold text-xs tracking-wider text-emerald-200 uppercase">
                      {kind === 'ball'
                        ? isAr
                          ? 'احفظ الكورة الحالية في الكراج باسم وصورة مخصصة'
                          : 'SAVE ACTIVE BALL TO GARAGE WITH NAME & IMAGE'
                        : isAr
                          ? 'احفظ المرحلة الحالية في الكراج باسم وصورة مخصصة'
                          : 'SAVE ACTIVE STAGE TO GARAGE WITH NAME & IMAGE'}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={newAssetName}
                        onChange={(e) => setNewAssetName(e.target.value)}
                        maxLength={32}
                        placeholder={
                          kind === 'ball'
                            ? isAr ? 'اسم الكورة...' : 'Ball name...'
                            : isAr ? 'اسم المرحلة...' : 'Stage name...'
                        }
                        className="flex-1 h-10 px-3 bg-[#020a18] border border-sky-300/45 text-white text-sm outline-none focus:border-white"
                      />
                      <button
                        type="button"
                        disabled={!hasActiveFile}
                        onClick={() => void handleSaveExtraAsset(kind)}
                        className={`px-5 h-10 font-display font-black text-xs tracking-wider uppercase shrink-0 ${
                          hasActiveFile
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 border border-white/10 cursor-not-allowed'
                        }`}
                      >
                        {isAr ? 'حفظ في الكراج' : 'SAVE TO GARAGE'}
                      </button>
                    </div>
                    {!hasActiveFile && (
                      <div className="text-[10px] text-sky-200/75">
                        {kind === 'ball'
                          ? isAr
                            ? 'ارفع ملف 3D للكورة من استوديو 3D أولاً ثم احفظها هنا باسمها وصورتها.'
                            : 'Upload a 3D ball file in 3D Studio first, then save it here with name & image.'
                          : isAr
                            ? 'ارفع ملف 3D للمرحلة من استوديو 3D أولاً ثم احفظها هنا باسمها وصورتها.'
                            : 'Upload a 3D stage file in 3D Studio first, then save it here with name & image.'}
                      </div>
                    )}
                  </div>
                </div>

                {list.length === 0 ? (
                  <div className="border border-white/10 bg-[#051226]/70 p-8 text-center text-xs text-sky-200/75">
                    {kind === 'ball'
                      ? isAr ? 'لا توجد كور محفوظة بعد.' : 'No saved balls yet.'
                      : isAr ? 'لا توجد مراحل محفوظة بعد.' : 'No saved stages yet.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {list.map((item) => {
                      const isEditing =
                        editing && editing.kind === kind && editing.id === item.id;
                      return (
                        <div
                          key={item.id}
                          className="border border-sky-300/40 bg-[#051226] overflow-hidden flex flex-col"
                        >
                          <div className="relative h-[126px] bg-[#020a18] overflow-hidden flex items-center justify-center">
                            {(isEditing ? editing.thumb : item.thumbnailDataUrl) ? (
                              <img
                                src={isEditing ? editing.thumb : item.thumbnailDataUrl}
                                alt={item.name}
                                className={`w-full h-full ${isEditing && editing.fit === 'contain' ? 'object-contain' : 'object-cover'}`}
                                style={isEditing ? { transform: `scale(${editing.zoom})` } : undefined}
                              />
                            ) : (
                              <span className="text-xs text-slate-500 uppercase">
                                {kind === 'ball' ? 'BALL 3D' : 'STAGE 3D'}
                              </span>
                            )}
                            {isEditing && (
                              <button
                                type="button"
                                onClick={() => editImgInputRef.current?.click()}
                                className="absolute bottom-1.5 left-1.5 px-2 py-1 bg-emerald-600 text-white text-[9px] font-bold flex items-center gap-1 cursor-pointer z-10"
                              >
                                <ImagePlus className="w-3 h-3" />
                                {isAr ? 'تغيير الصورة' : 'Image'}
                              </button>
                            )}
                          </div>
                          <div className="p-2.5 flex flex-col gap-2">
                            {isEditing ? (
                              <>
                                <input
                                  type="text"
                                  value={editing.name}
                                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                                  maxLength={32}
                                  className="w-full h-8 px-2 bg-[#020a18] border border-sky-300/50 text-white text-xs outline-none"
                                />
                                <div className="flex items-center gap-1.5 text-[9px] text-sky-100">
                                  <span>{isAr ? 'الحجم' : 'Size'}</span>
                                  <input
                                    type="range"
                                    min={0.5}
                                    max={2.5}
                                    step={0.05}
                                    value={editing.zoom}
                                    onChange={(e) =>
                                      setEditing({ ...editing, zoom: parseFloat(e.target.value) })
                                    }
                                    className="flex-1 accent-emerald-400 cursor-pointer"
                                  />
                                  <span className="font-mono-num w-8 text-center">
                                    {Math.round(editing.zoom * 100)}%
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditing({
                                        ...editing,
                                        fit: editing.fit === 'cover' ? 'contain' : 'cover',
                                      })
                                    }
                                    className="px-1.5 py-0.5 bg-[#0b2a52] border border-sky-300/40 text-white cursor-pointer"
                                  >
                                    {editing.fit === 'cover'
                                      ? isAr ? 'ملء' : 'FILL'
                                      : isAr ? 'كامل' : 'FIT'}
                                  </button>
                                </div>
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const baked = editing.thumb
                                        ? await renderScaledThumbnail(
                                            editing.thumb,
                                            editing.zoom,
                                            editing.fit
                                          )
                                        : '';
                                      onUpdate?.(item.id, {
                                        name: editing.name.trim() || item.name,
                                        thumbnailDataUrl: baked,
                                      });
                                      setEditing(null);
                                      flash(isAr ? 'تم تحديث الاسم والصورة!' : 'Updated!');
                                    }}
                                    className="flex-1 py-1.5 bg-emerald-500 text-slate-950 font-display font-black text-[10px] cursor-pointer"
                                  >
                                    {isAr ? 'حفظ' : 'SAVE'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditing(null)}
                                    className="px-3 py-1.5 bg-slate-700 text-white text-[10px] cursor-pointer"
                                  >
                                    {isAr ? 'إلغاء' : 'CANCEL'}
                                  </button>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="font-display font-bold text-sm text-white truncate">
                                  {item.name}
                                </div>
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onEquip?.(item);
                                      flash(isAr ? `تم تجهيز: ${item.name}` : `Equipped: ${item.name}`);
                                    }}
                                    className="flex-1 py-1.5 bg-sky-200 hover:bg-white text-[#07203d] font-display font-black text-[10px] uppercase cursor-pointer"
                                  >
                                    {isAr ? 'تجهيز' : 'EQUIP'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditing({
                                        kind,
                                        id: item.id,
                                        name: item.name,
                                        thumb: item.thumbnailDataUrl,
                                        zoom: 1,
                                        fit: 'cover',
                                      })
                                    }
                                    className="px-2 py-1.5 bg-[#0b2a52] hover:bg-sky-600 text-white cursor-pointer"
                                    title={isAr ? 'تعديل الاسم والصورة' : 'Edit name & image'}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDelete?.(item.id)}
                                    className="px-2 py-1.5 bg-rose-900/80 hover:bg-rose-700 text-white cursor-pointer"
                                    title={isAr ? 'حذف' : 'Delete'}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}

          {/* COMMUNITY GALLERY TAB */}
          {tab === 'community' && (
            <>
              {/* Cloud account sync banner */}
              <div className="border border-sky-300/35 bg-[#092144]/85 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-sky-100">
                  <Cloud className={`w-4 h-4 shrink-0 ${userEmail ? 'text-emerald-300' : 'text-sky-300'}`} />
                  <span>
                    {userEmail
                      ? isAr
                        ? 'متصل بحسابك السحابي — تُحفظ سياراتك في حسابك وتُنشر في المعرض العام ليحملها الجميع بصورها.'
                        : 'Connected to your cloud account — saved cars sync & published items appear publicly.'
                      : isAr
                        ? 'سجّل الدخول بحساب Google لحفظ سياراتك في حسابك ونشرها في الموقع العام ليحملها الناس بصورها.'
                        : 'Sign in with Google to save cars to your account and publish publicly to the online gallery.'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onRefreshCommunity && (
                    <button
                      onClick={onRefreshCommunity}
                      disabled={cloudSyncing}
                      className="px-2.5 py-1.5 bg-[#0b2a52] hover:bg-sky-700 border border-sky-300/40 text-white text-[10px] font-display font-bold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3 h-3 ${cloudSyncing ? 'animate-spin' : ''}`} />
                      {isAr ? 'تحديث' : 'REFRESH'}
                    </button>
                  )}
                  {!userEmail && onSignIn && (
                    <button
                      onClick={onSignIn}
                      className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-black text-[10px] flex items-center gap-1 cursor-pointer"
                    >
                      <LogIn className="w-3 h-3" />
                      {isAr ? 'دخول Google' : 'GOOGLE LOGIN'}
                    </button>
                  )}
                </div>
              </div>

              {/* Import by share code */}
              <div className="border border-white/15 bg-[#051226] p-3 flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={shareCodeInput}
                  onChange={(e) => setShareCodeInput(e.target.value)}
                  placeholder={isAr ? 'الصق كود المشاركة (RL-...) هنا لتحميل السيارة...' : 'Paste share code (RL-...) to import...'}
                  className="flex-1 h-9 px-3 bg-[#020a18] border border-sky-300/40 text-white text-xs outline-none focus:border-white"
                />
                <button
                  onClick={() => {
                    const ok = onImportShareCode(shareCodeInput);
                    if (ok) {
                      setShareCodeInput('');
                      flash(isAr ? 'تم تحميل السيارة إلى كراجك!' : 'Imported into your Garage!');
                    } else {
                      flash(isAr ? 'كود المشاركة غير صحيح' : 'Invalid share code');
                    }
                  }}
                  className="px-4 h-9 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {isAr ? 'استيراد الكود' : 'IMPORT'}
                </button>
              </div>

              {/* Published Cards */}
              {galleryItems.length === 0 ? (
                <div className="border border-white/10 bg-[#051226]/70 p-8 text-center text-xs text-sky-200/75">
                  {isAr
                    ? 'انشر أي سيارة من تبويب "سياراتي المحفوظة" لتظهر هنا بصورتها وكود تحميلها للآخرين.'
                    : 'Publish any car from "My Saved Cars" to showcase it here with an image and downloadable share code.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {galleryItems.map((item) => (
                    <div
                      key={item.id}
                      className="border border-amber-300/40 bg-[#051226] overflow-hidden flex flex-col"
                    >
                      <div className="relative h-[126px] bg-[#020a18]">
                        {item.thumbnailDataUrl ? (
                          <img
                            src={item.thumbnailDataUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                            {item.loadout.body.toUpperCase()}
                          </div>
                        )}
                        <div className="absolute top-1.5 right-1.5 px-2 py-0.5 bg-amber-500 text-slate-950 text-[9px] font-black">
                          {item.downloads} ↓
                        </div>
                      </div>

                      <div className="p-2.5 flex flex-col gap-2">
                        <div>
                          <div className="font-display font-bold text-sm text-white truncate">
                            {item.name}
                          </div>
                          <div className="text-[10px] text-sky-300/80">
                            {isAr ? `بواسطة: ${item.authorName}` : `By: ${item.authorName}`}
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => {
                              onDownloadGalleryItem(item);
                              flash(isAr ? `تم تحميل وتجهيز: ${item.name}` : `Downloaded: ${item.name}`);
                            }}
                            className="flex-1 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-black text-[10px] uppercase flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            {isAr ? 'تحميل' : 'DOWNLOAD'}
                          </button>
                          <button
                            onClick={() => copyShareCode(item.shareCode)}
                            className="px-2.5 py-1.5 bg-[#0b2a52] hover:bg-sky-600 border border-sky-300/40 text-white text-[10px] font-display font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            {isAr ? 'كود' : 'CODE'}
                          </button>
                          {onDeleteCommunityItem && userUid && item.ownerId === userUid && (
                            <button
                              onClick={() => onDeleteCommunityItem(item.id)}
                              className="px-2 py-1.5 bg-rose-900/80 hover:bg-rose-700 text-white cursor-pointer"
                              title={isAr ? 'حذف من المعرض' : 'Delete from gallery'}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-[#051226] border-t border-sky-300/30 flex items-center justify-between">
          <span className="text-[10px] text-sky-200/75">
            {isAr
              ? 'كل ملف ثلاثي الأبعاد يُحفظ ببصمة SHA-256 مرة واحدة فقط على جهازك.'
              : 'Every 3D file is hashed via SHA-256 and stored offline only once.'}
          </span>
          <button
            onClick={onClose}
            className="px-5 py-1.5 bg-white text-[#07203d] font-display font-black text-xs uppercase cursor-pointer"
          >
            {isAr ? 'تم' : 'DONE'}
          </button>
        </div>
      </div>
    </div>
  );
}
