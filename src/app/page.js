'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { db } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';

const DEMO_FLASHCARDS = [
  {
    word: 'negotiate',
    ipa: '/nɪˈɡoʊ.ʃi.eɪt/',
    pos: 'v.',
    meaning: 'đàm phán, thương lượng',
    example: 'Both companies agreed to negotiate a new supply contract next week.',
  },
  {
    word: 'itinerary',
    ipa: '/aɪˈtɪn.ə.rer.i/',
    pos: 'n.',
    meaning: 'lịch trình chuyến đi',
    example: 'Please review the attached travel itinerary before booking your flight.',
  },
  {
    word: 'reimbursement',
    ipa: '/ˌriː.ɪmˈbɝːs.mənt/',
    pos: 'n.',
    meaning: 'sự hoàn trả chi phí',
    example: 'Employees must submit receipts within 14 days for travel reimbursement.',
  },
  {
    word: 'mandatory',
    ipa: '/ˈmæn.də.tɔːr.i/',
    pos: 'adj.',
    meaning: 'bắt buộc, có tính quy định',
    example: 'Attendance at tomorrow’s safety training session is mandatory for all staff.',
  },
  {
    word: 'merchandise',
    ipa: '/ˈmɝː.tʃən.daɪs/',
    pos: 'n.',
    meaning: 'hàng hóa, sản phẩm bày bán',
    example: 'All seasonal merchandise will be discounted by 30 percent this weekend.',
  },
];

const FLOATING_BADGES = [
  { text: '🎯 Target 990 TOEIC', pos: 'top-10 left-8', delay: '0s', duration: '6s' },
  { text: '🎧 Listening 495', pos: 'top-24 right-10', delay: '1.2s', duration: '7s' },
  { text: '📖 Reading 495', pos: 'bottom-28 left-10', delay: '0.6s', duration: '6.5s' },
  { text: '⚡ Active Recall', pos: 'bottom-14 right-12', delay: '1.8s', duration: '7.5s' },
];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [shakeForm, setShakeForm] = useState(false);
  const [loading, setLoading] = useState(false);

  // State cho thẻ Flashcard tương tác ở cột trái
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const router = useRouter();

  // Khôi phục tên tài khoản nếu trước đó đã chọn "Ghi nhớ đăng nhập"
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedLogin = localStorage.getItem('rememberedUser');
      if (savedLogin) {
        setEmail(savedLogin);
      }
    }
  }, []);

  const triggerShake = () => {
    setShakeForm(true);
    setTimeout(() => setShakeForm(false), 500);
  };

  const handleSpeakWord = (e, text) => {
    e.stopPropagation();
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  const handleNextDemoCard = (e) => {
    e.stopPropagation();
    setIsFlipped(false);
    setTimeout(() => {
      setCardIndex((prev) => (prev + 1) % DEMO_FLASHCARDS.length);
    }, 150);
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

  const currentDemoCard = DEMO_FLASHCARDS[cardIndex];

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-slate-50 overflow-hidden">
      {/* CSS Animations nhúng trực tiếp để không cần sửa globals.css */}
      <style jsx global>{`
        @keyframes floatSlow {
          0%, 100% {
            transform: translateY(0px) rotate(0deg);
          }
          50% {
            transform: translateY(-12px) rotate(1.5deg);
          }
        }
        @keyframes blobPulse {
          0%, 100% {
            transform: translate(0px, 0px) scale(1);
          }
          33% {
            transform: translate(25px, -20px) scale(1.08);
          }
          66% {
            transform: translate(-20px, 15px) scale(0.95);
          }
        }
        @keyframes shakeX {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-6px); }
          40%, 80% { transform: translateX(6px); }
        }
        .animate-float {
          animation: floatSlow ease-in-out infinite;
        }
        .animate-blob {
          animation: blobPulse 10s ease-in-out infinite;
        }
        .animate-blob-delay {
          animation: blobPulse 12s ease-in-out infinite reverse;
        }
        .animate-shake {
          animation: shakeX 0.45s ease-in-out;
        }
      `}</style>

      {/* CỘT TRÁI: KHÔNG GIAN HIỆU ỨNG ĐỘNG & FLASHCARD THỬ NGHIỆM */}
      <div className="relative lg:w-1/2 bg-slate-950 text-white flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-hidden select-none">
        {/* Hiệu ứng lưới tọa độ nền */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:36px_36px] opacity-25 pointer-events-none" />

        {/* Các khối ánh sáng Aurora chuyển động */}
        <div className="absolute -top-20 -left-20 w-80 h-80 bg-emerald-500/25 rounded-full blur-3xl animate-blob pointer-events-none" />
        <div className="absolute bottom-10 -right-16 w-96 h-96 bg-teal-400/20 rounded-full blur-3xl animate-blob-delay pointer-events-none" />

        {/* Các thẻ huy hiệu từ vựng & điểm số bay lơ lửng (chỉ hiện trên màn hình lớn) */}
        {FLOATING_BADGES.map((badge, idx) => (
          <div
            key={idx}
            style={{ animationDuration: badge.duration, animationDelay: badge.delay }}
            className={`hidden xl:flex items-center gap-2 absolute ${badge.pos} px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-md text-xs font-bold text-emerald-300 shadow-lg animate-float pointer-events-none`}
          >
            {badge.text}
          </div>
        ))}

        {/* Header Logo thương hiệu */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center font-black text-slate-950 text-base shadow-lg shadow-emerald-500/30">
            TB
          </div>
          <div>
            <span className="font-black text-lg tracking-tight text-white block leading-none">
              TOEIC <span className="text-emerald-400">Thầy Băng</span>
            </span>
            <span className="text-[11px] text-slate-400 font-medium">Luyện thi thực chiến • Chuẩn IIG</span>
          </div>
        </div>

        {/* Nội dung trung tâm + Thẻ Flashcard tương tác 3D */}
        <div className="relative z-10 my-8 lg:my-auto max-w-md mx-auto w-full">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-400/25 text-emerald-300 text-xs font-bold mb-4">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>40+ Bộ đề ETS & Hacker mới nhất</span>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-tight mb-3">
            Chinh phục <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-300">990 TOEIC</span> cùng khầy Băng =)
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm leading-relaxed mb-7">
            Hệ thống tích hợp Nghe chép chính tả, Ngữ pháp sinh tồn, 7 chế độ học từ vựng và Phòng thi thử mô phỏng chuẩn quốc tế.
          </p>

          {/* THẺ FLASHCARD MINI TƯƠNG TÁC NGAY TRÊN MÀN HÌNH LOGIN */}
          <div className="w-full">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 mb-2 px-1">
              <span>🃏 Thử khởi động 1 từ vựng TOEIC:</span>
              <span className="text-emerald-400">Bấm vào thẻ để lật</span>
            </div>

            <div
              onClick={() => setIsFlipped(!isFlipped)}
              className="w-full h-44 cursor-pointer [perspective:1000px] group"
            >
              <div
                className={`relative w-full h-full duration-500 [transform-style:preserve-3d] ${
                  isFlipped ? '[transform:rotateY(180deg)]' : ''
                }`}
              >
                {/* Mặt trước Flashcard */}
                <div className="absolute inset-0 w-full h-full rounded-2xl bg-white/5 border border-white/15 backdrop-blur-md p-5 flex flex-col justify-between [backface-visibility:hidden] group-hover:border-emerald-400/50 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                      Word #{cardIndex + 1} • ({currentDemoCard.pos})
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleSpeakWord(e, currentDemoCard.word)}
                      title="Nghe phát âm"
                      className="w-8 h-8 rounded-full bg-white/10 hover:bg-emerald-500 hover:text-slate-950 flex items-center justify-center text-sm transition"
                    >
                      🔊
                    </button>
                  </div>

                  <div className="text-center my-auto">
                    <div className="text-2xl sm:text-3xl font-black text-white tracking-wide">
                      {currentDemoCard.word}
                    </div>
                    <div className="text-xs font-mono text-emerald-300/80 mt-1">
                      {currentDemoCard.ipa}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Chạm để xem nghĩa ↻</span>
                    <button
                      type="button"
                      onClick={handleNextDemoCard}
                      className="text-emerald-400 hover:text-emerald-300 font-bold"
                    >
                      Đổi từ khác →
                    </button>
                  </div>
                </div>

                {/* Mặt sau Flashcard */}
                <div className="absolute inset-0 w-full h-full rounded-2xl bg-gradient-to-br from-emerald-600/90 to-teal-700/90 border border-emerald-400/40 backdrop-blur-md p-5 flex flex-col justify-between [backface-visibility:hidden] [transform:rotateY(180deg)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-100">
                      Nghĩa tiếng Việt
                    </span>
                    <button
                      type="button"
                      onClick={handleNextDemoCard}
                      className="text-xs font-bold bg-black/20 hover:bg-black/30 px-2.5 py-1 rounded-lg text-white transition"
                    >
                      Từ tiếp theo →
                    </button>
                  </div>

                  <div className="my-auto">
                    <div className="text-lg sm:text-xl font-black text-white">
                      {currentDemoCard.meaning}
                    </div>
                    <p className="text-xs text-emerald-50/90 italic mt-1.5 line-clamp-2 leading-relaxed">
                      "{currentDemoCard.example}"
                    </p>
                  </div>

                  <div className="text-[10px] text-emerald-200 text-right">
                    Chạm để lật lại ↺
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer nhỏ cột trái */}
        <div className="relative z-10 hidden lg:flex items-center justify-between text-xs text-slate-500 border-t border-white/10 pt-4">
          <span>© 2026 TOEIC Thầy Băng</span>
          <span>Học thông minh • Bứt phá điểm số</span>
        </div>
      </div>

      {/* CỘT PHẢI: KHUNG FORM ĐĂNG NHẬP */}
      <div className="flex-1 lg:w-1/2 flex flex-col items-center justify-center px-4 py-10 sm:px-8 bg-slate-50 relative">
        <div
          className={`w-full max-w-md rounded-3xl bg-white p-7 sm:p-10 shadow-xl shadow-slate-200/70 border border-slate-100 transition-transform ${
            shakeForm ? 'animate-shake border-rose-300' : ''
          }`}
        >
          <div className="mb-7">
            <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full mb-2">
              Cổng học viên
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-800">
              Đăng Nhập
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-400 font-medium">
              Nhập tài khoản được cấp để đồng bộ tiến trình học tập của bạn.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-2xl bg-rose-50 p-3.5 text-xs sm:text-sm font-bold text-rose-600 border border-rose-200 flex items-center gap-2.5">
              <span className="text-base">⚠️</span>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Tên tài khoản
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
                  👤
                </span>
                <input
                  type="text"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Nhập tên tài khoản của bạn"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 py-3.5 text-sm font-medium text-slate-900 placeholder-slate-400 transition focus:bg-white focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Mật khẩu
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
                  🔒
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 pl-11 pr-12 py-3.5 text-sm font-medium text-slate-900 placeholder-slate-400 transition focus:bg-white focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold px-1.5 py-1 rounded-lg"
                  title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? 'Ẩn' : 'Hiện'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-semibold pt-1">
              <label className="flex items-center text-slate-500 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="mr-2 w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/20 accent-emerald-600"
                />
                Ghi nhớ tài khoản
              </label>
              <span className="text-slate-400">Quên mật khẩu? Liên hệ thầy Băng</span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 py-3.5 text-sm font-black text-white shadow-lg shadow-emerald-600/25 transition-all active:scale-[0.99] focus:outline-none focus:ring-4 focus:ring-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Đang xác thực...</span>
                </>
              ) : (
                <>
                  <span>Vào phòng luyện thi</span>
                  <span>→</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-8 pt-5 border-t border-slate-100 text-center">
            <p className="text-xs font-medium text-slate-500">
              Chưa có tài khoản học viên?{' '}
              <span className="font-bold text-emerald-600">
                Đăng ký trực tiếp với khầy Băng nhé!
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}