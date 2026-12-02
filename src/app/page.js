'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { db } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';

const QUICK_CHALLENGES = [
  {
    tag: 'Part 5 • Từ loại',
    question: 'All employees are required to submit their expense reports _______ Friday afternoon.',
    options: ['A. by', 'B. until', 'C. since', 'D. within'],
    correct: 0,
    tip: 'Dùng "by + mốc thời gian" để chỉ hạn chót (trước hoặc muộn nhất là chiều thứ Sáu).',
  },
  {
    tag: 'Part 5 • Từ vựng',
    question: 'The marketing director _______ a detailed proposal for the upcoming product launch.',
    options: ['A. attended', 'B. submitted', 'C. expired', 'D. hesitated'],
    correct: 1,
    tip: 'Submit a proposal = nộp bản đề xuất. Cụm collocation kinh điển trong TOEIC!',
  },
  {
    tag: 'Part 5 • Ngữ pháp',
    question: 'Ms. Tanaka was promoted because of her _______ performance over the past year.',
    options: ['A. exception', 'B. exceptionally', 'C. exceptional', 'D. exceptions'],
    correct: 2,
    tip: 'Sau tính từ sở hữu "her" và trước danh từ "performance" cần một Tính từ (exceptional).',
  },
  {
    tag: 'Part 5 • Liên từ',
    question: '_______ the heavy rain, the outdoor company picnic proceeded as scheduled.',
    options: ['A. Although', 'B. Despite', 'C. Because', 'D. Unless'],
    correct: 1,
    tip: 'Sau chỗ trống là cụm danh từ "the heavy rain" → chọn giới từ Despite (mặc dù).',
  },
];

const MARQUEE_ROW_1 = [
  'negotiate (v): đàm phán',
  'itinerary (n): lịch trình',
  'reimbursement (n): hoàn phí',
  'mandatory (adj): bắt buộc',
  'complimentary (adj): miễn phí',
  'tentative (adj): dự kiến',
];

const MARQUEE_ROW_2 = [
  '🔥 Minh Anh vừa đạt 865 TOEIC',
  '⚡ Hoàng Nam: Chuỗi 14 ngày',
  '🎯 Thảo Vy: 95/100 Listening',
  '🏆 Gia Huy: Top 1 Bảng Vàng',
  '🚀 Khánh Linh vừa xong ETS 2026',
];

const TYPEWRITER_PHRASES = [
  'chinh phục 800+ TOEIC thực chiến.',
  'cày nát 40 bộ đề ETS & Hacker.',
  'nghe chép chính tả phản xạ cực nhanh.',
  'cán mốc 990 cùng khầy Băng =)',
];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [shakeForm, setShakeForm] = useState(false);
  const [loading, setLoading] = useState(false);

  // Typewriter state
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  // Mini-game state
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState(null);
  const [miniStreak, setMiniStreak] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);

  // 3D Tilt state cho thẻ game
  const cardRef = useRef(null);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glowX: 50, glowY: 50 });

  const router = useRouter();

  // Khôi phục tài khoản đã lưu
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedLogin = localStorage.getItem('rememberedUser');
      if (savedLogin) setEmail(savedLogin);
    }
  }, []);

  // Hiệu ứng gõ chữ Typewriter
  useEffect(() => {
    const currentPhrase = TYPEWRITER_PHRASES[phraseIdx];
    const speed = isDeleting ? 35 : 65;

    const timer = setTimeout(() => {
      if (!isDeleting && charIdx < currentPhrase.length) {
        setCharIdx((prev) => prev + 1);
      } else if (!isDeleting && charIdx === currentPhrase.length) {
        setTimeout(() => setIsDeleting(true), 1600);
      } else if (isDeleting && charIdx > 0) {
        setCharIdx((prev) => prev - 1);
      } else if (isDeleting && charIdx === 0) {
        setIsDeleting(false);
        setPhraseIdx((prev) => (prev + 1) % TYPEWRITER_PHRASES.length);
      }
    }, speed);

    return () => clearTimeout(timer);
  }, [charIdx, isDeleting, phraseIdx]);

  // Xử lý hiệu ứng nghiêng 3D theo chuột
  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const rotateX = ((y - centerY) / centerY) * -7;
    const rotateY = ((x - centerX) / centerX) * 7;
    const glowX = (x / rect.width) * 100;
    const glowY = (y / rect.height) * 100;

    setTilt({ rotateX, rotateY, glowX, glowY });
  };

  const handleMouseLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0, glowX: 50, glowY: 50 });
  };

  const handleSelectChallengeOption = (idx) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(idx);
    const isRight = idx === QUICK_CHALLENGES[challengeIdx].correct;
    if (isRight) {
      setMiniStreak((prev) => prev + 1);
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 1400);
    } else {
      setMiniStreak(0);
    }
  };

  const handleNextChallenge = () => {
    setSelectedOpt(null);
    setChallengeIdx((prev) => (prev + 1) % QUICK_CHALLENGES.length);
  };

  const triggerShake = () => {
    setShakeForm(true);
    setTimeout(() => setShakeForm(false), 500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const loginKey = email.trim();
      const userRef = doc(db, 'users', loginKey);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        setError('Tài khoản không tồn tại trên hệ thống!');
        triggerShake();
        setLoading(false);
        return;
      }

      const userData = userSnap.data();

      if (userData.matKhau !== password) {
        setError('Mật khẩu chưa chính xác, kiểm tra lại nhé!');
        triggerShake();
        setLoading(false);
        return;
      }

      if (rememberMe) {
        localStorage.setItem('rememberedUser', loginKey);
      } else {
        localStorage.removeItem('rememberedUser');
      }

      localStorage.setItem('userId', loginKey);
      router.push('/home');
    } catch (err) {
      setError('Không thể kết nối máy chủ, vui lòng thử lại.');
      triggerShake();
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const currentChallenge = QUICK_CHALLENGES[challengeIdx];

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#060b14] text-white overflow-hidden">
      <style jsx global>{`
        @keyframes marqueeLeft {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        @keyframes marqueeRight {
          0% { transform: translateX(-50%); }
          100% { transform: translateX(0%); }
        }
        @keyframes shimmerSweep {
          0% { transform: translateX(-100%) skewX(-20deg); }
          100% { transform: translateX(250%) skewX(-20deg); }
        }
        @keyframes confettiPop {
          0% { opacity: 1; transform: translateY(0) scale(0.6); }
          100% { opacity: 0; transform: translateY(-70px) scale(1.3); }
        }
        @keyframes shakeX {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-6px); }
          40%, 80% { transform: translateX(6px); }
        }
        .animate-marquee-left {
          display: flex;
          width: max-content;
          animation: marqueeLeft 28s linear infinite;
        }
        .animate-marquee-right {
          display: flex;
          width: max-content;
          animation: marqueeRight 32s linear infinite;
        }
        .animate-shimmer {
          animation: shimmerSweep 2.8s infinite;
        }
        .animate-confetti {
          animation: confettiPop 1.2s ease-out forwards;
        }
        .animate-shake {
          animation: shakeX 0.45s ease-in-out;
        }
      `}</style>

      {/* CỘT TRÁI: SÂN CHƠI TƯƠNG TÁC 3D + MARQUEE CHUYỂN ĐỘNG */}
      <div className="relative lg:w-[54%] flex flex-col justify-between p-6 sm:p-10 lg:p-12 overflow-hidden border-b lg:border-b-0 lg:border-r border-white/10">
        {/* Nền Gradient đa tầng + Lưới phát sáng */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(16,185,129,0.22),transparent_45%),radial-gradient(circle_at_80%_80%,rgba(56,189,248,0.18),transparent_45%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />

        {/* TOP BAR: LOGO & LIVE STATUS */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-400 to-cyan-500 flex items-center justify-center font-black text-slate-950 text-lg shadow-lg shadow-emerald-500/30">
              TB
            </div>
            <div>
              <div className="font-black text-lg tracking-tight flex items-center gap-2">
                <span>TOEIC Thầy Băng</span>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  PRO 2026
                </span>
              </div>
              <p className="text-xs text-slate-400">Học là dính • Thi là đậu</p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 bg-white/5 border border-white/10 px-3.5 py-1.5 rounded-full text-xs font-bold text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>Phòng thi đang mở</span>
          </div>
        </div>

        {/* TRUNG TÂM: TIÊU ĐỀ TYPEWRITER + THẺ MINI-GAME 3D */}
        <div className="relative z-10 my-8 lg:my-auto max-w-xl mx-auto w-full">
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-snug mb-2">
            Sẵn sàng để
            <span className="block text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 min-h-[1.4em]">
              {TYPEWRITER_PHRASES[phraseIdx].slice(0, charIdx)}
              <span className="inline-block w-0.5 h-7 sm:h-8 bg-emerald-400 ml-1 align-middle animate-pulse" />
            </span>
          </h1>

          <p className="text-slate-400 text-xs sm:text-sm mb-6">
            Khởi động nhẹ 1 câu TOEIC trước khi vào lớp nhé — chọn thử đáp án bên dưới:
          </p>

          {/* THẺ MINI-GAME TƯƠNG TÁC 3D TILT */}
          <div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{
              transform: `perspective(1000px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`,
              transition: 'transform 0.15s ease-out',
            }}
            className="relative rounded-3xl bg-slate-900/80 border border-white/15 p-5 sm:p-6 shadow-2xl backdrop-blur-xl overflow-hidden"
          >
            {/* Vệt sáng phản chiếu theo con trỏ chuột */}
            <div
              className="pointer-events-none absolute inset-0 opacity-40 transition-opacity duration-300"
              style={{
                background: `radial-gradient(circle at ${tilt.glowX}% ${tilt.glowY}%, rgba(52, 211, 153, 0.25), transparent 60%)`,
              }}
            />

            {/* Hiệu ứng pháo giấy khi chọn đúng */}
            {showConfetti && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
                <span className="text-4xl animate-confetti">🎉🔥✨🎯</span>
              </div>
            )}

            {/* Header của thẻ Mini-game */}
            <div className="relative z-10 flex items-center justify-between gap-2 mb-4">
              <span className="text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/25">
                {currentChallenge.tag}
              </span>
              <div className="flex items-center gap-2">
                {miniStreak > 0 && (
                  <span className="text-xs font-black bg-amber-500/20 text-amber-300 border border-amber-400/30 px-2.5 py-1 rounded-full animate-bounce">
                    🔥 Chuỗi {miniStreak} câu đúng!
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleNextChallenge}
                  className="text-xs font-bold text-slate-300 hover:text-emerald-300 bg-white/5 hover:bg-white/10 px-3 py-1 rounded-full transition"
                >
                  Đổi câu ↻
                </button>
              </div>
            </div>

            {/* Nội dung câu hỏi */}
            <p className="relative z-10 text-sm sm:text-base font-bold text-white leading-relaxed mb-4">
              {currentChallenge.question}
            </p>

            {/* 4 Đáp án bấm trực tiếp */}
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {currentChallenge.options.map((opt, idx) => {
                const isPicked = selectedOpt === idx;
                const isAnswer = idx === currentChallenge.correct;

                let style = 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10 hover:border-emerald-400/50';
                if (selectedOpt !== null) {
                  if (isAnswer) {
                    style = 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-black shadow-md shadow-emerald-500/10';
                  } else if (isPicked && !isAnswer) {
                    style = 'bg-rose-500/25 border-rose-400 text-rose-200 line-through opacity-80';
                  } else {
                    style = 'bg-white/5 border-white/5 text-slate-500 opacity-50';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectChallengeOption(idx)}
                    className={`text-left px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all active:scale-[0.98] ${style}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {/* Giải thích ngắn khi đã chọn */}
            {selectedOpt !== null && (
              <div className="relative z-10 mt-4 p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/30 text-xs text-emerald-200 flex items-start justify-between gap-3">
                <div>
                  <span className="font-black text-emerald-400 block mb-0.5">
                    {selectedOpt === currentChallenge.correct ? '✅ Chuẩn không cần chỉnh!' : '💡 Mẹo nhớ nhanh từ khầy Băng:'}
                  </span>
                  <span>{currentChallenge.tip}</span>
                </div>
                <button
                  type="button"
                  onClick={handleNextChallenge}
                  className="shrink-0 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-3 py-1.5 rounded-xl text-xs transition"
                >
                  Câu tiếp →
                </button>
              </div>
            )}
          </div>
        </div>

        {/* BĂNG CHUYỀN TỪ VỰNG & BẢNG VINH DANH CHẠY VÔ TẬN */}
        <div className="relative z-10 space-y-2.5 pt-2">
          <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
            <div className="animate-marquee-left gap-3">
              {[...MARQUEE_ROW_1, ...MARQUEE_ROW_1].map((item, i) => (
                <span
                  key={i}
                  className="px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold text-slate-300 whitespace-nowrap"
                >
                  📘 {item}
                </span>
              ))}
            </div>
          </div>

          <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
            <div className="animate-marquee-right gap-3">
              {[...MARQUEE_ROW_2, ...MARQUEE_ROW_2].map((item, i) => (
                <span
                  key={i}
                  className="px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/20 text-[11px] font-bold text-emerald-300 whitespace-nowrap"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* CỘT PHẢI: KHUNG ĐĂNG NHẬP GLASSMORPHISM HIỆN ĐẠI */}
      <div className="flex-1 lg:w-[46%] flex flex-col items-center justify-center px-5 py-10 sm:px-10 bg-slate-950 relative">
        <div className="absolute w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div
          className={`relative z-10 w-full max-w-md rounded-3xl bg-slate-900/90 backdrop-blur-2xl p-7 sm:p-10 shadow-2xl border border-white/10 transition-transform ${
            shakeForm ? 'animate-shake border-rose-500/60' : ''
          }`}
        >
          <div className="mb-7">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-400/20 px-3 py-1 rounded-full mb-3">
              <span>🚀</span>
              <span>Student Portal</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Đăng Nhập Lớp Học
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-400">
              Nhập tài khoản học viên để mở khóa kho đề và lưu bảng điểm.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-2xl bg-rose-500/15 p-3.5 text-xs sm:text-sm font-bold text-rose-300 border border-rose-500/30 flex items-center gap-2.5">
              <span className="text-base">⚠️</span>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Tên tài khoản
              </label>
              <div className="relative group">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-400 transition-colors">
                  👤
                </span>
                <input
                  type="text"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ví dụ: hocvien01"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 pl-11 pr-4 py-3.5 text-sm font-semibold text-white placeholder-slate-500 transition focus:bg-white/10 focus:outline-none focus:border-emerald-400 focus:ring-4 focus:ring-emerald-400/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Mật khẩu
              </label>
              <div className="relative group">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-400 transition-colors">
                  🔒
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 pl-11 pr-14 py-3.5 text-sm font-semibold text-white placeholder-slate-500 transition focus:bg-white/10 focus:outline-none focus:border-emerald-400 focus:ring-4 focus:ring-emerald-400/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-300 text-xs font-bold px-2 py-1 rounded-lg transition"
                >
                  {showPassword ? 'Ẩn' : 'Hiện'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-semibold pt-1">
              <label className="flex items-center text-slate-400 hover:text-slate-200 cursor-pointer select-none transition">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="mr-2 w-4 h-4 rounded border-white/20 bg-white/10 accent-emerald-500"
                />
                Ghi nhớ tài khoản
              </label>
              <span className="text-slate-500">Quên mật khẩu? Nhắn khầy Băng</span>
            </div>

            {/* NÚT BẤM CÓ HIỆU ỨNG ÁNH SÁNG QUÉT NGANG (SHIMMER) */}
            <button
              type="submit"
              disabled={loading}
              className="relative overflow-hidden w-full rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 hover:brightness-110 py-4 text-sm font-black text-slate-950 shadow-lg shadow-emerald-500/25 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-white/40 blur-sm animate-shimmer" />
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Đang mở cửa phòng thi...</span>
                </>
              ) : (
                <>
                  <span>Bắt đầu chinh phục TOEIC</span>
                  <span className="text-base">🚀</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-8 pt-5 border-t border-white/10 text-center">
            <p className="text-xs text-slate-400">
              Chưa có tài khoản học viên?{' '}
              <span className="font-bold text-emerald-400">
                Liên hệ khầy Băng để nhận tài khoản nhé!
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}