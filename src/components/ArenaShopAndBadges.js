'use client';

import { useState, useMemo } from 'react';
import { db } from '@/firebase';
import { doc, setDoc } from 'firebase/firestore';

export const LASER_SKINS = [
  {
    id: 'default',
    name: 'Tia Chuẩn Target Band',
    desc: 'Tự động đổi màu theo mục tiêu điểm (600+ đến 990).',
    price: 0,
    icon: '🎯',
    previewBg: 'from-cyan-400 to-emerald-400',
  },
  {
    id: 'emerald_matrix',
    name: 'Hào Quang Lục Bảo',
    desc: 'Tia laser xanh ngọc bích sắc nét chuẩn phòng thí nghiệm.',
    price: 120,
    icon: '❇️',
    previewBg: 'from-emerald-400 to-teal-500',
  },
  {
    id: 'cyber_violet',
    name: 'Tia Sét Tím Cyberpunk',
    desc: 'Vệt sáng plasma tím neon đầy mê hoặc khi di chuột.',
    price: 250,
    icon: '⚡',
    previewBg: 'from-purple-400 to-fuchsia-500',
  },
  {
    id: 'phoenix_fire',
    name: 'Lửa Phượng Hoàng',
    desc: 'Hiệu ứng vệt lửa rực cháy mang năng lượng bứt phá.',
    price: 400,
    icon: '🔥',
    previewBg: 'from-amber-400 to-orange-600',
  },
  {
    id: 'rainbow_990',
    name: 'Cầu Vồng Huyền Thoại 990',
    desc: 'Dải quang phổ tự động biến đổi 7 sắc màu liên tục!',
    price: 750,
    icon: '🌈',
    previewBg: 'from-rose-400 via-amber-300 to-cyan-400',
  },
];

export const AVATAR_FRAMES = [
  {
    id: 'none',
    name: 'Khung Tân Binh',
    desc: 'Khung hiển thị tiêu chuẩn của học viên.',
    price: 0,
    icon: '🛡️',
    ringClass: 'ring-2 ring-emerald-400/50',
    badgeTag: '',
  },
  {
    id: 'neon_cyan',
    name: 'Vòng Sáng Plasma',
    desc: 'Viền xanh cyan phát sáng nổi bật trên thanh hồ sơ.',
    price: 150,
    icon: '💠',
    ringClass: 'ring-2 ring-cyan-400 shadow-[0_0_14px_rgba(56,189,248,0.75)]',
    badgeTag: '💠 Plasma',
  },
  {
    id: 'royal_gold',
    name: 'Vương Miện Hoàng Kim',
    desc: 'Khung vàng rực rỡ dành cho sĩ tử săn điểm 850+.',
    price: 350,
    icon: '👑',
    ringClass: 'ring-2 ring-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.85)]',
    badgeTag: '👑 Royal',
  },
  {
    id: 'dragon_crimson',
    name: 'Huyết Long Chiến Thần',
    desc: 'Viền đỏ rực uy lực biểu trưng cho sự bứt phá.',
    price: 550,
    icon: '🐉',
    ringClass: 'ring-2 ring-rose-500 shadow-[0_0_16px_rgba(244,63,94,0.85)]',
    badgeTag: '🐉 Dragon',
  },
];

export default function ArenaShopAndBadgesModal({
  isOpen,
  onClose,
  darkMode,
  currentUserId,
  totalEarnedXp,
  userStoreData,
  onUpdateStoreData,
  userProgress,
  userStreak,
}) {
  const [activeTab, setActiveTab] = useState('shop'); // 'shop' | 'badges'
  const [isSaving, setIsSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const spentXp = userStoreData?.spentXp || 0;
  const availableXp = Math.max(0, totalEarnedXp - spentXp);
  const unlockedSkins = userStoreData?.unlockedSkins || ['default'];
  const equippedSkin = userStoreData?.equippedSkin || 'default';
  const unlockedFrames = userStoreData?.unlockedFrames || ['none'];
  const equippedFrame = userStoreData?.equippedFrame || 'none';
  const streakFreezes = userStoreData?.streakFreezes || 0;

  const triggerToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2600);
  };

  // Tính toán 8 Huy hiệu Thành Tựu tự động từ tiến độ thực tế
  const achievements = useMemo(() => {
    const entries = Object.entries(userProgress || {});
    const completed = entries.filter(([_, p]) => p.status === 'completed');
    const vocabDone = completed.filter(([k]) => k.startsWith('vocab_')).length;
    const grammarDone = completed.filter(([k]) => k.startsWith('grammar_') || k.includes('grammar_practice')).length;
    const exerciseDone = completed.filter(([k]) => k.startsWith('exercise_')).length;
    const examDone = completed.filter(([k]) => k.startsWith('exam_')).length;

    return [
      {
        id: 'first_step',
        icon: '🚀',
        title: 'Khởi Hành Chinh Phục',
        desc: 'Hoàn thành bài học đầu tiên trên hệ thống.',
        unlocked: completed.length >= 1,
        progressText: `${Math.min(1, completed.length)}/1 bài`,
      },
      {
        id: 'streak_3',
        icon: '🔥',
        title: 'Ngọn Lửa Bền Bỉ',
        desc: 'Duy trì chuỗi học liên tiếp từ 3 ngày trở lên.',
        unlocked: userStreak >= 3,
        progressText: `${userStreak}/3 ngày`,
      },
      {
        id: 'streak_7',
        icon: '☄️',
        title: 'Chiến Binh Kỷ Luật 7 Ngày',
        desc: 'Chạm mốc chuỗi học 7 ngày liên tiếp không nghỉ.',
        unlocked: userStreak >= 7,
        progressText: `${userStreak}/7 ngày`,
      },
      {
        id: 'vocab_master',
        icon: '🔤',
        title: 'Kho Tàng Từ Vựng',
        desc: 'Hoàn thành ít nhất 5 chủ đề / minigame Từ vựng.',
        unlocked: vocabDone >= 5,
        progressText: `${vocabDone}/5 mục`,
      },
      {
        id: 'grammar_knight',
        icon: '📐',
        title: 'Hiệp Sĩ Ngữ Pháp',
        desc: 'Chinh phục ít nhất 5 bài giảng hoặc đấu trường Ngữ pháp.',
        unlocked: grammarDone >= 5,
        progressText: `${grammarDone}/5 mục`,
      },
      {
        id: 'practice_pro',
        icon: '🎧',
        title: 'Chuyên Gia Luyện Part',
        desc: 'Hoàn thành từ 5 bài luyện kỹ năng Nghe / Đọc trở lên.',
        unlocked: exerciseDone >= 5,
        progressText: `${exerciseDone}/5 bài`,
      },
      {
        id: 'exam_challenger',
        icon: '🏆',
        title: 'Thí Sinh Phòng Thi Thật',
        desc: 'Hoàn thành ít nhất 1 đề thi thử Full-Test 200 câu.',
        unlocked: examDone >= 1,
        progressText: `${examDone}/1 đề`,
      },
      {
        id: 'legend_25',
        icon: '👑',
        title: 'Huyền Thoại Arena 990',
        desc: 'Tích lũy hoàn thành tổng cộng 25 bài học & đề thi.',
        unlocked: completed.length >= 25,
        progressText: `${completed.length}/25 bài`,
      },
    ];
  }, [userProgress, userStreak]);

  const unlockedBadgesCount = achievements.filter((a) => a.unlocked).length;

  const persistStorePatch = async (patch) => {
    const nextData = { ...userStoreData, ...patch };
    onUpdateStoreData(nextData);

    if (patch.equippedSkin && typeof window !== 'undefined') {
      localStorage.setItem('equippedLaserSkin', patch.equippedSkin);
    }
    if (patch.equippedFrame && typeof window !== 'undefined') {
      localStorage.setItem('equippedAvatarFrame', patch.equippedFrame);
    }

    if (currentUserId) {
      try {
        setIsSaving(true);
        await setDoc(doc(db, 'users', currentUserId), { store: nextData }, { merge: true });
      } catch (err) {
        console.error('Lỗi lưu Cửa hàng XP:', err);
      } finally {
        setIsSaving(false);
      }
    }
  };

  const handleBuyOrEquipSkin = async (skin) => {
    const isOwned = unlockedSkins.includes(skin.id);
    if (isOwned) {
      await persistStorePatch({ equippedSkin: skin.id });
      triggerToast(`✨ Đã trang bị hiệu ứng "${skin.name}"!`);
      return;
    }
    if (availableXp < skin.price) {
      triggerToast('⚠️ Bạn chưa đủ XP để mở khóa hiệu ứng này!');
      return;
    }
    await persistStorePatch({
      spentXp: spentXp + skin.price,
      unlockedSkins: [...unlockedSkins, skin.id],
      equippedSkin: skin.id,
    });
    triggerToast(`🎉 Mở khóa & trang bị thành công "${skin.name}"!`);
  };

  const handleBuyOrEquipFrame = async (frame) => {
    const isOwned = unlockedFrames.includes(frame.id);
    if (isOwned) {
      await persistStorePatch({ equippedFrame: frame.id });
      triggerToast(`✨ Đã trang bị "${frame.name}"!`);
      return;
    }
    if (availableXp < frame.price) {
      triggerToast('⚠️ Bạn chưa đủ XP để mở khóa khung này!');
      return;
    }
    await persistStorePatch({
      spentXp: spentXp + frame.price,
      unlockedFrames: [...unlockedFrames, frame.id],
      equippedFrame: frame.id,
    });
    triggerToast(`🎉 Mở khóa & trang bị "${frame.name}"!`);
  };

  const handleBuyStreakFreeze = async () => {
    const price = 180;
    if (availableXp < price) {
      triggerToast('⚠️ Cần 180 XP để mua Thẻ Đóng Băng Streak!');
      return;
    }
    await persistStorePatch({
      spentXp: spentXp + price,
      streakFreezes: streakFreezes + 1,
    });
    triggerToast('🧊 Đã mua +1 Thẻ Đóng Băng Chuỗi Streak!');
  };

  if (!isOpen) return null;

  const modalBg = darkMode
    ? 'bg-slate-900/95 border-white/15 text-slate-100'
    : 'bg-white border-slate-200 text-slate-800';
  const cardBg = darkMode
    ? 'bg-white/5 border-white/10 hover:border-emerald-400/50'
    : 'bg-slate-50 border-slate-200/90 hover:border-emerald-400';
  const subText = darkMode ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-3 sm:p-5">
      <div className={`max-w-4xl w-full max-h-[90vh] rounded-[2rem] border shadow-2xl flex flex-col overflow-hidden relative ${modalBg}`}>
        {/* Toast thông báo */}
        {toastMsg && (
          <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[120] px-5 py-2.5 rounded-2xl bg-slate-950 text-emerald-300 border border-emerald-400/40 font-black text-xs shadow-2xl animate-bounce">
            {toastMsg}
          </div>
        )}

        {/* Header Cửa hàng */}
        <div className={`p-5 sm:p-6 border-b flex flex-wrap items-center justify-between gap-4 ${darkMode ? 'border-white/10 bg-slate-950/50' : 'border-slate-100 bg-slate-50/70'}`}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center text-2xl shadow-lg">
              🛒
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black tracking-tight">Trạm Đổi Thưởng & Huy Hiệu Arena</h2>
              <p className={`text-xs ${subText}`}>Dùng điểm XP học tập để mở khóa hiệu ứng Laser & Khung Avatar độc quyền</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-4 py-2 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-right">
              <span className="text-[10px] font-black uppercase text-amber-400 block">Ví XP Khả Dụng</span>
              <span className="text-base font-black text-amber-300">⚡ {availableXp} XP</span>
            </div>

            <button
              onClick={onClose}
              className={`w-9 h-9 rounded-full flex items-center justify-center font-bold transition cursor-pointer ${
                darkMode ? 'bg-white/10 text-slate-300 hover:bg-white/20' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
              }`}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Thanh chuyển Tab */}
        <div className={`px-6 pt-3 border-b flex gap-2 ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
          <button
            onClick={() => setActiveTab('shop')}
            className={`px-4 py-2.5 rounded-t-2xl text-xs font-black border-b-2 transition cursor-pointer ${
              activeTab === 'shop'
                ? 'border-emerald-400 text-emerald-400 bg-emerald-500/10'
                : `border-transparent ${subText} hover:text-emerald-400`
            }`}
          >
            ✨ Cửa hàng Trang bị XP
          </button>
          <button
            onClick={() => setActiveTab('badges')}
            className={`px-4 py-2.5 rounded-t-2xl text-xs font-black border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'badges'
                ? 'border-amber-400 text-amber-400 bg-amber-500/10'
                : `border-transparent ${subText} hover:text-amber-400`
            }`}
          >
            <span>🏅 Tủ Huy Hiệu Thành Tựu</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/20 text-amber-400">
              {unlockedBadgesCount}/{achievements.length}
            </span>
          </button>
        </div>

        {/* Nội dung cuộn */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-7">
          {activeTab === 'shop' ? (
            <>
              {/* 1. GIAN HÀNG HIỆU ỨNG CON CHUỘT LASER */}
              <section>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-emerald-400">
                    🪄 Hiệu Ứng Con Chuột Laser (Đổi màu trực tiếp toàn web)
                  </h3>
                  {isSaving && <span className="text-[11px] text-emerald-400 animate-pulse">Đang lưu...</span>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {LASER_SKINS.map((skin) => {
                    const owned = unlockedSkins.includes(skin.id);
                    const equipped = equippedSkin === skin.id;
                    return (
                      <div key={skin.id} className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition ${cardBg}`}>
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className={`w-10 h-10 rounded-xl bg-gradient-to-br ${skin.previewBg} text-slate-950 flex items-center justify-center text-lg shadow-md`}>
                              {skin.icon}
                            </span>
                            {equipped ? (
                              <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-400/40">
                                ✓ Đang dùng
                              </span>
                            ) : owned ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-slate-300">
                                Đã sở hữu
                              </span>
                            ) : (
                              <span className="text-xs font-black text-amber-400">⚡ {skin.price} XP</span>
                            )}
                          </div>
                          <h4 className="font-black text-sm">{skin.name}</h4>
                          <p className={`text-xs mt-1 leading-relaxed ${subText}`}>{skin.desc}</p>
                        </div>

                        <button
                          onClick={() => handleBuyOrEquipSkin(skin)}
                          disabled={equipped}
                          className={`w-full py-2.5 rounded-xl font-black text-xs transition cursor-pointer ${
                            equipped
                              ? 'bg-emerald-500/20 text-emerald-400 cursor-default'
                              : owned
                              ? 'bg-white/15 hover:bg-emerald-500 hover:text-slate-950'
                              : 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 hover:brightness-110'
                          }`}
                        >
                          {equipped ? 'Đang trang bị' : owned ? 'Trang bị ngay' : `Mở khóa (${skin.price} XP)`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 2. GIAN HÀNG KHUNG VIỀN AVATAR */}
              <section>
                <h3 className="text-xs font-black uppercase tracking-wider text-cyan-400 mb-3">
                  🖼️ Khung Viền Avatar Hồ Sơ
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {AVATAR_FRAMES.map((frame) => {
                    const owned = unlockedFrames.includes(frame.id);
                    const equipped = equippedFrame === frame.id;
                    return (
                      <div key={frame.id} className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition ${cardBg}`}>
                        <div className="flex flex-col items-center text-center">
                          <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 font-black flex items-center justify-center text-sm mb-2.5 ${frame.ringClass}`}>
                            {currentUserId ? currentUserId.slice(0, 2).toUpperCase() : 'TB'}
                          </div>
                          <h4 className="font-black text-xs sm:text-sm">{frame.name}</h4>
                          <p className={`text-[11px] mt-1 ${subText}`}>{frame.desc}</p>
                        </div>

                        <button
                          onClick={() => handleBuyOrEquipFrame(frame)}
                          disabled={equipped}
                          className={`w-full py-2 rounded-xl font-black text-xs transition cursor-pointer ${
                            equipped
                              ? 'bg-emerald-500/20 text-emerald-400 cursor-default'
                              : owned
                              ? 'bg-white/15 hover:bg-cyan-400 hover:text-slate-950'
                              : 'bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 hover:brightness-110'
                          }`}
                        >
                          {equipped ? '✓ Đang dùng' : owned ? 'Trang bị' : `⚡ ${frame.price} XP`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 3. VẬT PHẨM BẢO VỆ STREAK */}
              <section>
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-400 mb-3">
                  🧊 Vật Phẩm Hỗ Trợ Học Tập
                </h3>
                <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4 ${cardBg}`}>
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-400/30 text-2xl flex items-center justify-center shrink-0">
                      🧊
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-black text-sm">Thẻ Đóng Băng Chuỗi Streak</h4>
                        <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-400">
                          Đang có: {streakFreezes} thẻ
                        </span>
                      </div>
                      <p className={`text-xs mt-0.5 ${subText}`}>
                        Tự động giữ nguyên chuỗi ngày học nếu bạn lỡ bận rộn bỏ lỡ 1 ngày.
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={handleBuyStreakFreeze}
                    className="shrink-0 px-5 py-3 rounded-xl font-black text-xs bg-gradient-to-r from-sky-400 to-cyan-500 text-slate-950 hover:brightness-110 transition cursor-pointer"
                  >
                    Mua +1 Thẻ (180 XP)
                  </button>
                </div>
              </section>
            </>
          ) : (
            /* TAB 2: TỦ HUY HIỆU THÀNH TỰU */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {achievements.map((badge) => (
                <div
                  key={badge.id}
                  className={`p-5 rounded-3xl border text-center flex flex-col items-center justify-between gap-3 transition ${
                    badge.unlocked
                      ? darkMode
                        ? 'bg-gradient-to-b from-amber-500/15 to-slate-900 border-amber-400/40 shadow-lg shadow-amber-500/10'
                        : 'bg-gradient-to-b from-amber-50 to-white border-amber-300 shadow-md'
                      : `${cardBg} opacity-55 grayscale`
                  }`}
                >
                  <div className="w-14 h-14 rounded-2xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center text-3xl">
                    {badge.icon}
                  </div>
                  <div>
                    <h4 className="font-black text-sm">{badge.title}</h4>
                    <p className={`text-xs mt-1 leading-relaxed ${subText}`}>{badge.desc}</p>
                  </div>
                  <span
                    className={`text-[11px] font-black px-3 py-1 rounded-full ${
                      badge.unlocked
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-400/30'
                        : 'bg-slate-500/15 text-slate-400'
                    }`}
                  >
                    {badge.unlocked ? '✓ Đã mở khóa' : `Tiến độ: ${badge.progressText}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}