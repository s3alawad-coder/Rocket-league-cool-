import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  KeyRound,
  LogIn,
  Play,
  RefreshCw,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { User } from '../firebase';
import { OnlineRoomSnapshot } from '../online/types';
import { OnlineServerStatus, fetchOnlineStatus } from '../online/onlineClient';
import {
  FriendEntryRecord,
  RoomInviteRecord,
  addFriendByCode,
  deleteRoomInvite,
  ensureFriendProfile,
  fetchFriends,
  fetchIncomingInvites,
  normalizeCode6,
  removeFriend,
  sendRoomInvite,
} from '../utils/friendsSync';

export type OnlineModalTab = 'public' | 'private' | 'friends';

interface OnlineModalProps {
  isAr: boolean;
  initialTab?: OnlineModalTab;
  playerName: string;
  authUser: User | null;
  room: OnlineRoomSnapshot | null;
  myPlayerId: string;
  onlineError: string | null;
  onClearError: () => void;
  onClose: () => void;
  onSignIn: () => void;
  onJoinPublic: () => void;
  onCreatePrivate: () => void;
  onJoinPrivate: (code: string) => void;
  onSwitchTeam: () => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
}

export function OnlineModal({
  isAr,
  initialTab = 'public',
  playerName,
  authUser,
  room,
  myPlayerId,
  onlineError,
  onClearError,
  onClose,
  onSignIn,
  onJoinPublic,
  onCreatePrivate,
  onJoinPrivate,
  onSwitchTeam,
  onStartMatch,
  onLeaveRoom,
}: OnlineModalProps) {
  const [tab, setTab] = useState<OnlineModalTab>(initialTab);
  const [joinCode, setJoinCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedFriendCode, setCopiedFriendCode] = useState(false);
  const [status, setStatus] = useState<OnlineServerStatus>({
    publicPlayers: 0,
    publicRooms: 0,
    privateRooms: 0,
    totalPlayers: 0,
  });

  // Friends state
  const [myFriendCode, setMyFriendCode] = useState('');
  const [friends, setFriends] = useState<FriendEntryRecord[]>([]);
  const [invites, setInvites] = useState<RoomInviteRecord[]>([]);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendMsg, setFriendMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [invitedUids, setInvitedUids] = useState<Set<string>>(new Set());

  const refreshStatus = async () => {
    const s = await fetchOnlineStatus();
    setStatus(s);
  };

  useEffect(() => {
    void refreshStatus();
    const timer = window.setInterval(() => {
      void refreshStatus();
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const refreshFriends = async () => {
    if (!authUser) return;
    setFriendBusy(true);
    try {
      const [profile, fList, iList] = await Promise.all([
        ensureFriendProfile(authUser.uid, playerName),
        fetchFriends(authUser.uid),
        fetchIncomingInvites(authUser.uid),
      ]);
      setMyFriendCode(profile.friendCode);
      setFriends(fList);
      setInvites(iList);
    } catch {
      setFriendMsg({
        text: isAr ? 'تعذر تحميل قائمة الأصدقاء حالياً.' : 'Could not load friends right now.',
        ok: false,
      });
    } finally {
      setFriendBusy(false);
    }
  };

  useEffect(() => {
    if (tab === 'friends' && authUser) {
      void refreshFriends();
    }
  }, [tab, authUser?.uid]);

  const handleCopy = (value: string, kind: 'room' | 'friend') => {
    void navigator.clipboard?.writeText(value);
    if (kind === 'room') {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } else {
      setCopiedFriendCode(true);
      window.setTimeout(() => setCopiedFriendCode(false), 1800);
    }
  };

  const handleAddFriend = async () => {
    if (!authUser) return;
    setFriendMsg(null);
    setFriendBusy(true);
    try {
      const res = await addFriendByCode(authUser.uid, friendCodeInput);
      if (res.ok) {
        setFriendCodeInput('');
        setFriendMsg({
          text: isAr
            ? `تمت إضافة ${res.friend.displayName} بنجاح!`
            : `Added ${res.friend.displayName}!`,
          ok: true,
        });
        await refreshFriends();
      } else {
        setFriendMsg({ text: isAr ? res.errorAr : res.errorEn, ok: false });
      }
    } catch {
      setFriendMsg({
        text: isAr ? 'حدث خطأ أثناء إضافة الصديق.' : 'Error while adding friend.',
        ok: false,
      });
    } finally {
      setFriendBusy(false);
    }
  };

  const handleRemoveFriend = async (friendUid: string) => {
    if (!authUser) return;
    try {
      await removeFriend(authUser.uid, friendUid);
      setFriends((prev) => prev.filter((f) => f.friendUid !== friendUid));
    } catch {
      setFriendMsg({
        text: isAr ? 'تعذر حذف الصديق.' : 'Could not remove friend.',
        ok: false,
      });
    }
  };

  const handleInviteFriend = async (friend: FriendEntryRecord) => {
    if (!authUser || !room) return;
    try {
      await sendRoomInvite(authUser.uid, playerName, friend.friendUid, room.code, room.mode);
      setInvitedUids((prev) => new Set(prev).add(friend.friendUid));
      setFriendMsg({
        text: isAr ? `تم إرسال دعوة إلى ${friend.displayName}` : `Invite sent to ${friend.displayName}`,
        ok: true,
      });
    } catch {
      setFriendMsg({
        text: isAr ? 'تعذر إرسال الدعوة.' : 'Could not send invite.',
        ok: false,
      });
    }
  };

  const handleAcceptInvite = async (inv: RoomInviteRecord) => {
    await deleteRoomInvite(inv.id).catch(() => {});
    setInvites((prev) => prev.filter((i) => i.id !== inv.id));
    onJoinPrivate(inv.roomCode);
  };

  const handleDismissInvite = async (inviteId: string) => {
    await deleteRoomInvite(inviteId).catch(() => {});
    setInvites((prev) => prev.filter((i) => i.id !== inviteId));
  };

  const isHost = room ? room.hostId === myPlayerId : false;
  const bluePlayers = room ? room.players.filter((p) => p.team === 'blue') : [];
  const orangePlayers = room ? room.players.filter((p) => p.team === 'orange') : [];
  const showLobby = room !== null && tab !== 'friends';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div
        className="w-full max-w-[680px] max-h-[92vh] overflow-y-auto border border-sky-300/55 shadow-2xl text-white"
        style={{ background: 'linear-gradient(180deg, #0f2c52 0%, #07162b 100%)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-sky-300/25 bg-[#061224]/70">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-sky-300" />
            <h2 className="font-display font-black text-lg tracking-wider uppercase">
              {isAr ? 'اللعب أونلاين والأصدقاء' : 'ONLINE & FRIENDS'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-sky-200 hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 border-b border-sky-300/20 bg-[#081a33]/80">
          {(
            [
              { id: 'public', labelAr: 'سيرفر عام', labelEn: 'PUBLIC', icon: Globe },
              { id: 'private', labelAr: 'سيرفر خاص بالكود', labelEn: 'PRIVATE CODE', icon: KeyRound },
              { id: 'friends', labelAr: 'الأصدقاء', labelEn: 'FRIENDS', icon: Users },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onClearError();
                  setTab(item.id);
                }}
                className={`py-2.5 px-2 flex items-center justify-center gap-1.5 text-xs font-display font-bold tracking-wider uppercase border-b-2 transition cursor-pointer ${
                  active
                    ? 'bg-sky-400/20 border-sky-300 text-white'
                    : 'border-transparent text-sky-200/70 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{isAr ? item.labelAr : item.labelEn}</span>
                {item.id === 'friends' && invites.length > 0 && (
                  <span className="px-1.5 py-0.2 bg-amber-400 text-[#07162b] font-mono-num text-[10px] font-black">
                    {invites.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Error banner */}
        {onlineError && (
          <div className="mx-5 mt-4 p-2.5 bg-red-500/20 border border-red-400/60 text-xs text-red-100 flex items-center justify-between gap-2">
            <span>{onlineError}</span>
            <button onClick={onClearError} className="text-red-200 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Body */}
        <div className="p-5">
          {/* === ACTIVE ROOM LOBBY VIEW === */}
          {showLobby && room ? (
            <div className="flex flex-col gap-4">
              <div className="p-3.5 bg-[#061529] border border-sky-300/35 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-display font-bold tracking-wider text-sky-300 uppercase">
                    {room.mode === 'public'
                      ? isAr
                        ? 'سيرفر عام (دخول مباشر)'
                        : 'PUBLIC SERVER'
                      : isAr
                      ? 'سيرفر خاص بالكود'
                      : 'PRIVATE SERVER'}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-sky-200/80">{isAr ? 'كود الغرفة:' : 'Room Code:'}</span>
                    <span className="font-mono-num font-black text-xl tracking-[0.2em] text-amber-300">
                      {room.code}
                    </span>
                    <button
                      onClick={() => handleCopy(room.code, 'room')}
                      className="px-2 py-1 text-[10px] bg-sky-500/25 hover:bg-sky-400/40 border border-sky-300/40 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedCode ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                      {copiedCode ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
                    </button>
                  </div>
                </div>
                <div className="text-xs font-mono-num text-sky-200">
                  {room.players.length}/8 {isAr ? 'لاعبين' : 'players'}
                </div>
              </div>

              {/* Teams Roster */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 bg-[#082246]/90 border border-sky-400/45">
                  <div className="text-xs font-display font-black tracking-wider text-sky-300 uppercase mb-2">
                    {isAr ? `الفريق الأزرق (${bluePlayers.length})` : `BLUE TEAM (${bluePlayers.length})`}
                  </div>
                  <div className="flex flex-col gap-1.5 min-h-[70px]">
                    {bluePlayers.map((p) => (
                      <div
                        key={p.id}
                        className="px-2.5 py-1.5 bg-[#061529] border border-sky-400/30 flex items-center justify-between text-xs"
                      >
                        <span className="font-bold text-white">
                          {p.name}
                          {p.id === myPlayerId ? (isAr ? ' (أنت)' : ' (You)') : ''}
                        </span>
                        {p.isHost && (
                          <span className="text-[10px] font-display font-bold text-amber-300">
                            {isAr ? 'المضيف' : 'HOST'}
                          </span>
                        )}
                      </div>
                    ))}
                    {bluePlayers.length === 0 && (
                      <div className="text-[11px] text-sky-200/50 py-2 text-center">
                        {isAr ? 'لا يوجد لاعبون بعد' : 'Empty'}
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-3 bg-[#361c0b]/85 border border-orange-400/45">
                  <div className="text-xs font-display font-black tracking-wider text-orange-300 uppercase mb-2">
                    {isAr ? `الفريق البرتقالي (${orangePlayers.length})` : `ORANGE TEAM (${orangePlayers.length})`}
                  </div>
                  <div className="flex flex-col gap-1.5 min-h-[70px]">
                    {orangePlayers.map((p) => (
                      <div
                        key={p.id}
                        className="px-2.5 py-1.5 bg-[#201007] border border-orange-400/30 flex items-center justify-between text-xs"
                      >
                        <span className="font-bold text-white">
                          {p.name}
                          {p.id === myPlayerId ? (isAr ? ' (أنت)' : ' (You)') : ''}
                        </span>
                        {p.isHost && (
                          <span className="text-[10px] font-display font-bold text-amber-300">
                            {isAr ? 'المضيف' : 'HOST'}
                          </span>
                        )}
                      </div>
                    ))}
                    {orangePlayers.length === 0 && (
                      <div className="text-[11px] text-orange-200/50 py-2 text-center">
                        {isAr ? 'لا يوجد لاعبون بعد' : 'Empty'}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Lobby Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sky-300/20">
                <div className="flex items-center gap-2">
                  <button
                    onClick={onSwitchTeam}
                    className="px-3.5 py-2 bg-[#102e54] hover:bg-sky-500/30 border border-sky-300/40 text-xs font-display font-bold uppercase cursor-pointer"
                  >
                    {isAr ? 'تبديل الفريق' : 'SWITCH TEAM'}
                  </button>
                  <button
                    onClick={() => setTab('friends')}
                    className="px-3.5 py-2 bg-[#102e54] hover:bg-amber-400/25 border border-amber-300/45 text-xs font-display font-bold uppercase text-amber-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    {isAr ? 'دعوة صديق' : 'INVITE FRIEND'}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={onLeaveRoom}
                    className="px-3.5 py-2 bg-red-500/20 hover:bg-red-500/35 border border-red-400/50 text-xs font-display font-bold uppercase text-red-100 cursor-pointer"
                  >
                    {isAr ? 'خروج' : 'LEAVE'}
                  </button>
                  {(isHost || room.mode === 'public') && (
                    <button
                      onClick={onStartMatch}
                      className="px-5 py-2 bg-gradient-to-r from-sky-300 to-cyan-300 hover:brightness-110 text-[#06182e] font-display font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {isAr ? 'ابدأ المباراة' : 'START MATCH'}
                    </button>
                  )}
                </div>
              </div>
              {!isHost && room.mode === 'private' && (
                <p className="text-[11px] text-center text-sky-200/75">
                  {isAr ? 'بانتظار المضيف لبدء المباراة...' : 'Waiting for host to start the match...'}
                </p>
              )}
            </div>
          ) : tab === 'public' ? (
            /* === TAB 1: PUBLIC SERVER (AUTO JOIN, NO CODE NEEDED) === */
            <div className="flex flex-col items-center text-center gap-4 py-3">
              <div className="w-16 h-16 rounded-full bg-sky-500/20 border-2 border-sky-300 flex items-center justify-center">
                <Globe className="w-8 h-8 text-sky-300" />
              </div>
              <div>
                <h3 className="font-display font-black text-xl text-white">
                  {isAr ? 'السيرفر العام — دخول مباشر بدون كود' : 'PUBLIC SERVER — INSTANT PLAY'}
                </h3>
                <p className="text-xs text-sky-200/80 mt-1 max-w-[440px]">
                  {isAr
                    ? 'اضغط دخول وسيتم تحويلك فوراً إلى غرفة عامة (تتسع حتى 8 لاعبين) مع لاعبين حقيقيين بدون الحاجة لأي كود.'
                    : 'Click Join to enter an open public room (up to 8 players) immediately with no code required.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 w-full max-w-[360px]">
                <div className="p-3 bg-[#061529] border border-sky-300/30">
                  <div className="font-mono-num font-black text-2xl text-emerald-300">
                    {status.publicPlayers}
                  </div>
                  <div className="text-[11px] text-sky-200/75">
                    {isAr ? 'لاعبون بالسيرفر العام' : 'Players Online'}
                  </div>
                </div>
                <div className="p-3 bg-[#061529] border border-sky-300/30">
                  <div className="font-mono-num font-black text-2xl text-sky-300">
                    {status.publicRooms}
                  </div>
                  <div className="text-[11px] text-sky-200/75">
                    {isAr ? 'غرف عامة مفتوحة' : 'Public Rooms'}
                  </div>
                </div>
              </div>

              <button
                onClick={onJoinPublic}
                className="w-full max-w-[340px] py-3.5 bg-gradient-to-r from-sky-400 via-cyan-300 to-sky-300 hover:brightness-110 text-[#05182d] font-display font-black text-base uppercase tracking-wider shadow-lg cursor-pointer"
              >
                {isAr ? 'دخول مباشر للسيرفر العام' : 'JOIN PUBLIC SERVER'}
              </button>
            </div>
          ) : tab === 'private' ? (
            /* === TAB 2: PRIVATE SERVER (CREATE OR JOIN BY CODE) === */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-1">
              <div className="p-4 bg-[#061529] border border-amber-300/45 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-amber-300 font-display font-black text-sm uppercase">
                    <KeyRound className="w-4 h-4" />
                    {isAr ? 'إنشاء سيرفر خاص' : 'CREATE PRIVATE ROOM'}
                  </div>
                  <p className="text-xs text-sky-100/80 mt-2 leading-relaxed">
                    {isAr
                      ? 'ينشئ لك غرفة خاصة (تتسع حتى 8 لاعبين) بكود مكوّن من 6 أحرف وأرقام، شاركه مع أصدقائك ليدخلوا معك.'
                      : 'Creates a private room (up to 8 players) with a 6-character code you can share with friends.'}
                  </p>
                </div>
                <button
                  onClick={onCreatePrivate}
                  className="w-full py-3 bg-gradient-to-r from-amber-400 to-orange-400 hover:brightness-110 text-[#0b1628] font-display font-black text-sm uppercase cursor-pointer"
                >
                  {isAr ? 'إنشاء غرفة بالكود' : 'CREATE ROOM'}
                </button>
              </div>

              <div className="p-4 bg-[#061529] border border-sky-300/45 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-sky-300 font-display font-black text-sm uppercase">
                    <LogIn className="w-4 h-4" />
                    {isAr ? 'دخول بسيرفر خاص' : 'JOIN WITH CODE'}
                  </div>
                  <p className="text-xs text-sky-100/80 mt-2">
                    {isAr ? 'أدخل كود الغرفة الخاصة للانضمام فوراً:' : 'Enter the 6-character room code:'}
                  </p>
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(normalizeCode6(e.target.value))}
                    placeholder="ABC123"
                    maxLength={6}
                    className="mt-2.5 w-full px-3 py-2.5 bg-[#0b1f3a] border border-sky-300/45 text-center font-mono-num font-black text-lg tracking-[0.25em] text-white uppercase outline-none focus:border-amber-300"
                  />
                </div>
                <button
                  onClick={() => onJoinPrivate(joinCode)}
                  disabled={joinCode.length < 6}
                  className="w-full py-3 bg-sky-300 hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed text-[#05182d] font-display font-black text-sm uppercase cursor-pointer"
                >
                  {isAr ? 'انضمام بالكود' : 'JOIN ROOM'}
                </button>
              </div>
            </div>
          ) : (
            /* === TAB 3: FRIENDS LIST (REAL FIRESTORE + INVITES) === */
            <div className="flex flex-col gap-4">
              {!authUser ? (
                <div className="p-6 bg-[#061529] border border-sky-300/35 text-center flex flex-col items-center gap-3">
                  <Users className="w-10 h-10 text-sky-300" />
                  <h3 className="font-display font-bold text-base text-white">
                    {isAr ? 'سجّل دخول لإضافة الأصدقاء وإرسال الدعوات' : 'Sign in to add friends & send invites'}
                  </h3>
                  <p className="text-xs text-sky-200/80 max-w-[380px]">
                    {isAr
                      ? 'يمكنك اللعب في السيرفر العام أو الخاص بدون تسجيل دخول. تسجيل الدخول يحفظ قائمة أصدقائك وكود الصداقة الخاص بك.'
                      : 'Public and private rooms work without signing in. Sign in to save your friend list and unique friend code.'}
                  </p>
                  <button
                    onClick={onSignIn}
                    className="px-6 py-2.5 bg-sky-300 hover:bg-white text-[#05182d] font-display font-black text-xs uppercase cursor-pointer"
                  >
                    {isAr ? 'تسجيل الدخول بحساب Google' : 'SIGN IN WITH GOOGLE'}
                  </button>
                </div>
              ) : (
                <>
                  {/* My Friend Code */}
                  <div className="p-3 bg-[#061529] border border-sky-300/35 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-sky-200/80">
                        {isAr ? 'كود الصداقة الخاص بك:' : 'Your Friend Code:'}
                      </div>
                      <div className="font-mono-num font-black text-lg tracking-[0.2em] text-amber-300">
                        {myFriendCode || '------'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {myFriendCode && (
                        <button
                          onClick={() => handleCopy(myFriendCode, 'friend')}
                          className="px-3 py-1.5 bg-sky-500/25 hover:bg-sky-400/40 border border-sky-300/40 text-xs font-display font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {copiedFriendCode ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedFriendCode ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ الكود' : 'Copy Code'}
                        </button>
                      )}
                      <button
                        onClick={() => void refreshFriends()}
                        disabled={friendBusy}
                        className="p-1.5 bg-[#0e2647] hover:bg-sky-500/30 border border-sky-300/35 cursor-pointer"
                        title={isAr ? 'تحديث' : 'Refresh'}
                      >
                        <RefreshCw className={`w-4 h-4 ${friendBusy ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Add Friend Input */}
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={friendCodeInput}
                      onChange={(e) => setFriendCodeInput(normalizeCode6(e.target.value))}
                      placeholder={isAr ? 'أدخل كود الصديق (6 أحرف)' : 'Enter 6-char friend code'}
                      maxLength={6}
                      className="flex-1 min-w-[180px] px-3 py-2 bg-[#0b1f3a] border border-sky-300/40 font-mono-num font-bold tracking-[0.2em] text-white uppercase outline-none focus:border-amber-300"
                    />
                    <button
                      onClick={() => void handleAddFriend()}
                      disabled={friendBusy || friendCodeInput.length < 6}
                      className="px-4 py-2 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 disabled:cursor-not-allowed text-[#05182d] font-display font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      {isAr ? 'إضافة صديق' : 'ADD FRIEND'}
                    </button>
                  </div>

                  {friendMsg && (
                    <div
                      className={`p-2 text-xs border ${
                        friendMsg.ok
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                          : 'bg-red-500/20 border-red-400/50 text-red-100'
                      }`}
                    >
                      {friendMsg.text}
                    </div>
                  )}

                  {/* Incoming Invites */}
                  {invites.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <div className="text-[11px] font-display font-bold text-amber-300 uppercase">
                        {isAr ? 'دعوات اللعب الواردة' : 'INCOMING INVITES'}
                      </div>
                      {invites.map((inv) => (
                        <div
                          key={inv.id}
                          className="p-2.5 bg-amber-500/15 border border-amber-300/45 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="text-xs">
                            <span className="font-bold text-white">{inv.fromName}</span>{' '}
                            <span className="text-amber-200/90">
                              {isAr ? `يدعوك إلى غرفة ${inv.roomCode}` : `invited you to room ${inv.roomCode}`}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => void handleAcceptInvite(inv)}
                              className="px-3 py-1 bg-amber-300 hover:bg-amber-200 text-[#07162b] font-display font-black text-[11px] uppercase cursor-pointer"
                            >
                              {isAr ? 'انضمام مباشر' : 'JOIN'}
                            </button>
                            <button
                              onClick={() => void handleDismissInvite(inv.id)}
                              className="px-2 py-1 bg-[#0b1f3a] hover:bg-red-500/30 border border-white/20 text-[11px] cursor-pointer"
                            >
                              {isAr ? 'حذف' : 'Ignore'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Friends List */}
                  <div className="flex flex-col gap-1.5">
                    <div className="text-[11px] font-display font-bold text-sky-300 uppercase">
                      {isAr ? `قائمة الأصدقاء (${friends.length})` : `YOUR FRIENDS (${friends.length})`}
                    </div>
                    {friends.length === 0 ? (
                      <div className="p-4 bg-[#061529]/70 border border-sky-300/20 text-center text-xs text-sky-200/70">
                        {isAr
                          ? 'لا يوجد أصدقاء بعد. شارك كود الصداقة أو أضف صديقاً بالكود أعلاه.'
                          : 'No friends added yet. Share your code or add a friend above.'}
                      </div>
                    ) : (
                      friends.map((f) => {
                        const invited = invitedUids.has(f.friendUid);
                        return (
                          <div
                            key={f.friendUid}
                            className="p-2.5 bg-[#061529] border border-sky-300/25 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div>
                              <div className="text-xs font-bold text-white">{f.displayName}</div>
                              <div className="font-mono-num text-[10px] text-sky-300/80">{f.friendCode}</div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {room && (
                                <button
                                  onClick={() => void handleInviteFriend(f)}
                                  disabled={invited}
                                  className="px-2.5 py-1 bg-sky-300 hover:bg-white disabled:opacity-60 text-[#05182d] font-display font-black text-[10px] uppercase flex items-center gap-1 cursor-pointer"
                                >
                                  <Send className="w-3 h-3" />
                                  {invited
                                    ? isAr
                                      ? 'تمت الدعوة'
                                      : 'INVITED'
                                    : isAr
                                    ? 'دعوة للغرفة'
                                    : 'INVITE'}
                                </button>
                              )}
                              <button
                                onClick={() => void handleRemoveFriend(f.friendUid)}
                                className="p-1.5 bg-red-500/20 hover:bg-red-500/35 border border-red-400/40 text-red-200 cursor-pointer"
                                title={isAr ? 'حذف الصديق' : 'Remove friend'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
