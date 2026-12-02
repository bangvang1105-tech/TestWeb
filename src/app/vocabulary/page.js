'use client';

import { Suspense, useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Roboto } from 'next/font/google';
import { db } from '@/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const roboto = Roboto({
  weight: ['400', '500', '700', '900'],
  subsets: ['vietnamese'],
  display: 'swap',
});

const VOCAB_TOPIC_NAMES = {
  1: { title: 'Hợp đồng & Đàm phán', sub: 'Contracts', icon: '🤝' },
  2: { title: 'Marketing & Quảng cáo', sub: 'Marketing', icon: '📢' },
  3: { title: 'Phát triển doanh nghiệp', sub: 'Business', icon: '📈' },
  4: { title: 'Hội nghị & Sự kiện', sub: 'Conferences', icon: '🎤' },
  5: { title: 'Tuyển dụng & Nhân sự', sub: 'Employment', icon: '👔' },
  6: { title: 'Mua sắm & Đặt hàng', sub: 'Purchasing', icon: '🛒' },
  7: { title: 'Ngân hàng & Tài chính', sub: 'Banking', icon: '🏦' },
  8: { title: 'Kế toán & Thuế', sub: 'Accounting', icon: '🧾' },
  9: { title: 'Quản lý văn phòng', sub: 'Office Corporate', icon: '🏢' },
  10: { title: 'Quản lý nhân viên', sub: 'Personnel', icon: '👥' },
  11: { title: 'Du lịch & Khách sạn', sub: 'Travel', icon: '✈️' },
  12: { title: 'Giải trí & Ăn uống', sub: 'Entertainment', icon: '🍽️' },
  13: { title: 'Sức khỏe & Y tế', sub: 'Health', icon: '🏥' },
};

const GAME_MODES = [
  { key: 'learn', label: 'Danh sách từ', icon: '📖' },
  { key: 'flashcard', label: 'Flashcards', icon: '🃏' },
  { key: 'quiz', label: 'Trắc nghiệm', icon: '✏️' },
  { key: 'match', label: 'Tìm cặp', icon: '🔗' },
  { key: 'listen', label: 'Nghe từ', icon: '🎧' },
  { key: 'typer', label: 'Đua tốc độ', icon: '⚡' },
  { key: 'invaders', label: 'Vượt chướng ngại', icon: '🚀' },
];

const FALLBACK_WORDS = [
  { word: 'Agreement', ipa: '/əˈɡriː.mənt/', meaning: 'Hợp đồng, sự thỏa thuận', example: 'The two companies signed a formal agreement yesterday.' },
  { word: 'Contract', ipa: '/ˈkɒn.trækt/', meaning: 'Hợp đồng, giao kèo', example: 'Please read the contract carefully before signing.' },
  { word: 'Negotiate', ipa: '/nəˈɡəʊ.ʃi.eɪt/', meaning: 'Đàm phán, thương lượng', example: 'We need to negotiate a better price for the raw materials.' },
  { word: 'Abide by', ipa: '/əˈbaɪd baɪ/', meaning: 'Tuân theo, tôn trọng', example: 'All members must abide by the rules of the organization.' },
  { word: 'Assurance', ipa: '/əˈʃɔː.rəns/', meaning: 'Sự bảo đảm, sự cam đoan', example: 'He gave us his assurance that the project would be completed on schedule.' },
  { word: 'Cancel', ipa: '/ˈkæn.səl/', meaning: 'Hủy bỏ', example: 'The meeting was canceled because the manager was ill.' },
];

function VocabularyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const mode = searchParams.get('mode') || 'learn';
  const topicId = searchParams.get('topic') || '1';

  const [words, setWords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(true);

  // State cho chế độ Học từ vựng (Interactive Vocab Studio)
  const [searchTerm, setSearchTerm] = useState('');
  const [blurMeanings, setBlurMeanings] = useState(false);
  const [revealedIndices, setRevealedIndices] = useState({});
  const [masteredWords, setMasteredWords] = useState({});
  const [filterMastered, setFilterMastered] = useState('all'); // 'all' | 'unmastered' | 'mastered'
  const [speakingId, setSpeakingId] = useState(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const autoPlayAbortRef = useRef(false);

  // State cho các chế độ Game / Quiz / Flashcard nhanh
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [score, setScore] = useState(0);
  const [gameCompleted, setGameCompleted] = useState(false);
  const [typedInput, setTypedInput] = useState('');
  const [showCompleteModal, setShowCompleteModal] = useState(false);

  const topicInfo = VOCAB_TOPIC_NAMES[Number(topicId)] || VOCAB_TOPIC_NAMES[1];
  const CURRENT_USER_ID = typeof window !== 'undefined' ? localStorage.getItem('userId') : null;

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('homeDarkMode');
      if (savedTheme !== null) setDarkMode(savedTheme === 'true');

      const savedMastered = localStorage.getItem(`vocab_mastered_topic_${topicId}`);
      if (savedMastered) {
        try {
          setMasteredWords(JSON.parse(savedMastered));
        } catch {
          setMasteredWords({});
        }
      } else {
        setMasteredWords({});
      }
    }
  }, [topicId]);

  // Nạp danh sách từ vựng từ Firestore
  useEffect(() => {
    async function loadVocab() {
      try {
        setLoading(true);
        const snap = await getDoc(doc(db, 'vocabulary', String(topicId)));
        if (snap.exists() && Array.isArray(snap.data().words) && snap.data().words.length > 0) {
          setWords(snap.data().words);
        } else {
          setWords(FALLBACK_WORDS);
        }
      } catch (err) {
        console.error('Lỗi tải từ vựng:', err);
        setWords(FALLBACK_WORDS);
      } finally {
        setLoading(false);
      }
    }
    loadVocab();
  }, [topicId]);

  // Dừng phát âm tự động khi rời trang hoặc đổi chế độ
  useEffect(() => {
    return () => {
      autoPlayAbortRef.current = true;
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [mode, topicId]);

  const speakText = (text, idKey = null, rate = 0.92, onEndCallback = null) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      if (onEndCallback) onEndCallback();
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = rate;
    if (idKey) setSpeakingId(idKey);
    utter.onend = () => {
      setSpeakingId(null);
      if (onEndCallback) onEndCallback();
    };
    utter.onerror = () => {
      setSpeakingId(null);
      if (onEndCallback) onEndCallback();
    };
    window.speechSynthesis.speak(utter);
  };

  const handleToggleAutoPlay = () => {
    if (isAutoPlaying) {
      autoPlayAbortRef.current = true;
      setIsAutoPlaying(false);
      setSpeakingId(null);
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      return;
    }

    if (filteredWords.length === 0) return;
    autoPlayAbortRef.current = false;
    setIsAutoPlaying(true);

    const playStep = (index) => {
      if (autoPlayAbortRef.current || index >= filteredWords.length) {
        setIsAutoPlaying(false);
        setSpeakingId(null);
        return;
      }
      const item = filteredWords[index];
      const el = document.getElementById(`vocab-card-${item.word}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });

      speakText(item.word, `word_${item.word}`, 0.88, () => {
        if (autoPlayAbortRef.current) return;
        setTimeout(() => {
          playStep(index + 1);
        }, 650);
      });
    };

    playStep(0);
  };

  const toggleMasteredWord = (wordKey) => {
    setMasteredWords((prev) => {
      const updated = { ...prev, [wordKey]: !prev[wordKey] };
      if (!updated[wordKey]) delete updated[wordKey];
      if (typeof window !== 'undefined') {
        localStorage.setItem(`vocab_mastered_topic_${topicId}`, JSON.stringify(updated));
      }
      return updated;
    });
  };

  const toggleRevealCard = (idx) => {
    if (!blurMeanings) return;
    setRevealedIndices((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const filteredWords = useMemo(() => {
    return words.filter((w) => {
      const q = searchTerm.trim().toLowerCase();
      const matchQuery =
        !q ||
        w.word?.toLowerCase().includes(q) ||
        w.meaning?.toLowerCase().includes(q) ||
        w.example?.toLowerCase().includes(q);

      const isMastered = !!masteredWords[w.word];
      if (filterMastered === 'mastered') return matchQuery && isMastered;
      if (filterMastered === 'unmastered') return matchQuery && !isMastered;
      return matchQuery;
    });
  }, [words, searchTerm, masteredWords, filterMastered]);

  const masteredCount = useMemo(
    () => words.filter((w) => !!masteredWords[w.word]).length,
    [words, masteredWords]
  );
  const masteredPct = words.length > 0 ? Math.round((masteredCount / words.length) * 100) : 0;

  const handleCompleteTopic = async (finalScore = words.length) => {
    if (CURRENT_USER_ID) {
      try {
        await setDoc(
          doc(db, 'users', CURRENT_USER_ID, 'progress', `vocab_${mode}_${topicId}`),
          {
            status: 'completed',
            score: finalScore,
            totalQuestions: words.length || 1,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch (err) {
        console.error('Lỗi lưu tiến trình từ vựng:', err);
      }
    }
    setShowCompleteModal(true);
  };

  const handleSwitchMode = (newMode) => {
    setCurrentIdx(0);
    setFlipped(false);
    setSelectedChoice(null);
    setScore(0);
    setGameCompleted(false);
    setTypedInput('');
    router.replace(`/vocabulary?mode=${newMode}&topic=${topicId}`);
  };

  const surfaceCard = darkMode
    ? 'bg-slate-900/80 border-white/10 text-slate-100 backdrop-blur-xl'
    : 'bg-white/90 border-slate-200/90 text-slate-800 backdrop-blur-md';
  const subText = darkMode ? 'text-slate-400' : 'text-slate-500';
  const headingText = darkMode ? 'text-white' : 'text-slate-800';
  // --- RENDER CHẾ ĐỘ HỌC TỪ VỰNG (INTERACTIVE VOCAB STUDIO) ---
  const renderLearnStudio = () => {
    return (
      <div className="flex flex-col gap-5">
        {/* BẢNG ĐIỀU KHIỂN STUDIO: TÌM TỪ + CHE NGHĨA + AUTO-PLAY + LỌC */}
        <div className={`rounded-3xl border p-5 shadow-lg ${surfaceCard}`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-500 bg-emerald-500/15 px-2.5 py-0.5 rounded-full mb-1.5">
                <span>{topicInfo.icon} TOPIC {String(topicId).padStart(2, '0')} • {topicInfo.sub}</span>
              </div>
              <h1 className={`text-xl md:text-2xl font-black tracking-tight ${headingText}`}>
                Danh Sách Từ Vựng Cốt Lõi — {topicInfo.title}
              </h1>
              <p className={`text-xs mt-1 ${subText}`}>
                Nghe phát âm chuẩn từ & câu ví dụ, bật chế độ Che nghĩa để tự kiểm tra trí nhớ trước khi chơi Game.
              </p>
            </div>

            {/* Thanh tiến độ đánh dấu Đã thuộc */}
            <div className="min-w-[210px]">
              <div className="flex justify-between text-xs font-extrabold mb-1.5">
                <span className={subText}>Đã đánh dấu thuộc</span>
                <span className="text-emerald-500">
                  {masteredCount}/{words.length} từ ({masteredPct}%)
                </span>
              </div>
              <div className={`w-full h-2.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 rounded-full transition-all duration-700"
                  style={{ width: `${Math.max(masteredPct, masteredCount > 0 ? 6 : 0)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Thanh công cụ tương tác */}
          <div className={`mt-5 pt-4 border-t flex flex-wrap items-center justify-between gap-3 ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
            {/* Ô tìm kiếm từ vựng nhanh */}
            <div
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs flex-1 min-w-[200px] max-w-xs ${
                darkMode
                  ? 'bg-slate-950/70 border-white/10 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <span>🔍</span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Lọc từ tiếng Anh hoặc nghĩa Việt..."
                className="w-full bg-transparent outline-none font-medium"
              />
              {searchTerm && (
                <button onClick={() => setSearchTerm('')} className="text-slate-400 hover:text-emerald-500 font-bold">
                  ✕
                </button>
              )}
            </div>

            {/* Cụm nút chức năng: Che nghĩa + Nghe toàn bộ + Bộ lọc */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setBlurMeanings(!blurMeanings);
                  setRevealedIndices({});
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition flex items-center gap-1.5 cursor-pointer ${
                  blurMeanings
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-400'
                    : darkMode
                    ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <span>{blurMeanings ? '🙈' : '👁️'}</span>
                <span>{blurMeanings ? 'Đang che nghĩa' : 'Che nghĩa tự ôn'}</span>
              </button>

              <button
                onClick={handleToggleAutoPlay}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition flex items-center gap-1.5 cursor-pointer ${
                  isAutoPlaying
                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-400 animate-pulse'
                    : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-500 hover:bg-emerald-500 hover:text-slate-950'
                }`}
              >
                <span>{isAutoPlaying ? '⏹️' : '▶️'}</span>
                <span>{isAutoPlaying ? 'Dừng đọc' : 'Nghe toàn bộ'}</span>
              </button>

              <div className={`flex p-1 rounded-xl border ${darkMode ? 'bg-slate-950/60 border-white/10' : 'bg-slate-100 border-slate-200'}`}>
                {[
                  { key: 'all', label: 'Tất cả' },
                  { key: 'unmastered', label: 'Chưa thuộc' },
                  { key: 'mastered', label: 'Đã thuộc' },
                ].map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setFilterMastered(f.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${
                      filterMastered === f.key
                        ? 'bg-emerald-600 text-white'
                        : subText
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* LƯỚI THẺ TỪ VỰNG 3D HIỆN ĐẠI */}
        {filteredWords.length === 0 ? (
          <div className={`rounded-3xl border p-10 text-center ${surfaceCard}`}>
            <p className={`text-sm font-bold ${subText}`}>Không tìm thấy từ vựng nào phù hợp với bộ lọc hiện tại.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredWords.map((item, idx) => {
              const isMastered = !!masteredWords[item.word];
              const isWordSpeaking = speakingId === `word_${item.word}`;
              const isExSpeaking = speakingId === `ex_${item.word}`;
              const isBlurred = blurMeanings && !revealedIndices[idx];
              const numLabel = String(idx + 1).padStart(2, '0');

              return (
                <div
                  key={`${item.word}_${idx}`}
                  id={`vocab-card-${item.word}`}
                  onClick={() => toggleRevealCard(idx)}
                  className={`relative rounded-3xl border p-5 overflow-hidden transition-all duration-300 flex flex-col justify-between gap-3.5 group ${
                    blurMeanings ? 'cursor-pointer' : ''
                  } ${
                    isWordSpeaking || isExSpeaking
                      ? 'border-emerald-400 ring-2 ring-emerald-400/30 scale-[1.01]'
                      : isMastered
                      ? darkMode
                        ? 'bg-gradient-to-br from-slate-900/90 to-emerald-950/40 border-emerald-400/45'
                        : 'bg-gradient-to-br from-white to-emerald-50/60 border-emerald-400/70'
                      : darkMode
                      ? 'bg-slate-900/75 border-white/10 hover:border-emerald-400/50 backdrop-blur-xl'
                      : 'bg-white/95 border-slate-200/90 hover:border-emerald-400 shadow-sm'
                  }`}
                >
                  {/* Watermark số thứ tự từ */}
                  <span
                    className={`pointer-events-none absolute -right-2 -top-4 text-7xl font-black tracking-tighter select-none ${
                      isMastered
                        ? 'text-emerald-400/[0.08]'
                        : darkMode
                        ? 'text-white/[0.035]'
                        : 'text-slate-900/[0.04]'
                    }`}
                  >
                    {numLabel}
                  </span>

                  {/* Hàng 1: Từ vựng + Phiên âm + Nút loa & Nút Đã thuộc */}
                  <div className="relative z-10 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className={`text-lg sm:text-xl font-black tracking-tight ${headingText}`}>
                          {item.word}
                        </h3>
                        {item.ipa && (
                          <span
                            className={`text-xs font-mono font-semibold px-2.5 py-0.5 rounded-lg border ${
                              darkMode
                                ? 'bg-white/5 border-white/10 text-cyan-300'
                                : 'bg-slate-100 border-slate-200 text-slate-600'
                            }`}
                          >
                            {item.ipa}
                          </span>
                        )}
                      </div>

                      {/* Nghĩa tiếng Việt (Hỗ trợ che mờ Active Recall) */}
                      <div className="mt-2">
                        <p
                          className={`text-sm font-extrabold transition-all duration-200 ${
                            isBlurred
                              ? 'blur-sm select-none opacity-60 bg-slate-500/20 rounded-lg px-2 py-0.5 inline-block'
                              : 'text-emerald-500'
                          }`}
                        >
                          {item.meaning}
                        </p>
                        {isBlurred && (
                          <span className="ml-2 text-[10px] font-bold text-amber-400">
                            (Bấm thẻ để hiện nghĩa)
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Cụm nút Loa phát âm từ + Đánh dấu thuộc */}
                    <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => speakText(item.word, `word_${item.word}`, 0.92)}
                        title="Nghe phát âm từ vựng"
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center text-base border transition cursor-pointer ${
                          isWordSpeaking
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400 scale-110'
                            : darkMode
                            ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-600 hover:bg-emerald-600 hover:text-white'
                        }`}
                      >
                        🔊
                      </button>

                      <button
                        onClick={() => toggleMasteredWord(item.word)}
                        title={isMastered ? 'Bỏ đánh dấu đã thuộc' : 'Đánh dấu đã thuộc từ này'}
                        className={`px-2.5 h-10 rounded-2xl text-xs font-black border transition flex items-center gap-1 cursor-pointer ${
                          isMastered
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-xs'
                            : darkMode
                            ? 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
                            : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        <span>✓</span>
                        <span className="hidden sm:inline">{isMastered ? 'Thuộc' : 'Lưu'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Hàng 2: Khung câu ví dụ thực tế + Nút nghe cả câu */}
                  {item.example && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={`relative z-10 p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                        darkMode
                          ? 'bg-slate-950/65 border-white/10 text-slate-300'
                          : 'bg-slate-50/90 border-slate-200/80 text-slate-600'
                      }`}
                    >
                      <p className="text-xs italic leading-relaxed">&ldquo;{item.example}&rdquo;</p>
                      <button
                        onClick={() => speakText(item.example, `ex_${item.word}`, 0.95)}
                        title="Nghe đọc cả câu ví dụ"
                        className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
                          isExSpeaking
                            ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                            : darkMode
                            ? 'bg-white/5 border-white/10 text-cyan-300 hover:bg-white/15'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        💬 Nghe câu
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* THANH HOÀN THÀNH BÀI HỌC TỪ VỰNG */}
        <div className={`rounded-3xl border p-5 md:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md ${surfaceCard}`}>
          <div className="text-center sm:text-left">
            <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 mb-1">
              🎯 Hoàn tất bước 1
            </span>
            <h3 className={`text-base sm:text-lg font-black ${headingText}`}>
              Đã nắm vững bộ từ vựng {topicInfo.title}?
            </h3>
            <p className={`text-xs mt-0.5 ${subText}`}>
              Xác nhận hoàn thành để nhận <strong className="text-amber-500">+50 XP</strong> hoặc chuyển thẳng sang luyện Flashcards!
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 w-full sm:w-auto justify-center">
            <button
              onClick={() => handleSwitchMode('flashcard')}
              className={`px-4 py-3 rounded-xl font-extrabold text-xs border transition cursor-pointer ${
                darkMode
                  ? 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/15'
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
            >
              🃏 Luyện Flashcards
            </button>
            <button
              onClick={() => handleCompleteTopic(words.length)}
              className="px-5 py-3 rounded-xl font-black text-xs bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 shadow-lg shadow-emerald-500/20 transition active:scale-95 cursor-pointer"
            >
              Hoàn thành (+50 XP) 🚀
            </button>
          </div>
        </div>
      </div>
    );
  };

  // --- RENDER CHẾ ĐỘ FLASHCARD / QUIZ / LUYỆN TẬP TƯƠNG TÁC ---
  const renderInteractivePractice = () => {
    if (words.length === 0) return null;
    const currentWord = words[currentIdx] || words[0];

    // Tạo 4 lựa chọn cho Quiz / Listen
    const choices = useMemo(() => {
      const others = words.filter((w) => w.word !== currentWord.word);
      const shuffledOthers = [...others].sort(() => 0.5 - Math.random()).slice(0, 3);
      return [currentWord, ...shuffledOthers].sort(() => 0.5 - Math.random());
    }, [currentIdx, words]);

    const handleNextStep = (isCorrect = true) => {
      const nextScore = isCorrect ? score + 1 : score;
      if (isCorrect) setScore(nextScore);

      if (currentIdx + 1 < words.length) {
        setCurrentIdx(currentIdx + 1);
        setFlipped(false);
        setSelectedChoice(null);
        setTypedInput('');
      } else {
        setGameCompleted(true);
        handleCompleteTopic(nextScore);
      }
    };

    return (
      <div className="max-w-2xl mx-auto flex flex-col gap-5">
        <div className={`rounded-3xl border p-6 md:p-8 shadow-xl ${surfaceCard}`}>
          <div className="flex items-center justify-between text-xs font-extrabold mb-4">
            <span className="text-emerald-500 uppercase tracking-wider">
              Câu {currentIdx + 1} / {words.length}
            </span>
            <span className="text-amber-400">Điểm: {score}</span>
          </div>

          <div className={`w-full h-2 rounded-full overflow-hidden mb-6 ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
            <div
              className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
              style={{ width: `${((currentIdx + 1) / words.length) * 100}%` }}
            />
          </div>

          {mode === 'flashcard' ? (
            <div className="flex flex-col items-center">
              <div
                onClick={() => setFlipped(!flipped)}
                className={`w-full min-h-[240px] rounded-3xl border-2 p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                  flipped
                    ? 'border-emerald-400 bg-emerald-500/10'
                    : darkMode
                    ? 'border-white/15 bg-slate-950/60 hover:border-emerald-400/50'
                    : 'border-slate-200 bg-slate-50 hover:border-emerald-400'
                }`}
              >
                {!flipped ? (
                  <>
                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500 mb-2">
                      Mặt trước • Bấm để lật
                    </span>
                    <h2 className={`text-3xl font-black ${headingText}`}>{currentWord.word}</h2>
                    {currentWord.ipa && <p className="text-sm font-mono text-cyan-400 mt-1">{currentWord.ipa}</p>}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakText(currentWord.word);
                      }}
                      className="mt-4 px-3.5 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-400 text-xs font-extrabold cursor-pointer"
                    >
                      🔊 Nghe phát âm
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 mb-2">
                      Nghĩa tiếng Việt
                    </span>
                    <h3 className="text-2xl font-black text-emerald-400">{currentWord.meaning}</h3>
                    {currentWord.example && (
                      <p className={`text-xs italic mt-3 max-w-md ${subText}`}>&ldquo;{currentWord.example}&rdquo;</p>
                    )}
                  </>
                )}
              </div>

              <div className="flex gap-3 w-full mt-6">
                <button
                  onClick={() => handleNextStep(false)}
                  className={`flex-1 py-3 rounded-xl font-bold text-xs cursor-pointer ${
                    darkMode ? 'bg-white/10 text-slate-300 hover:bg-white/20' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  Chưa nhớ lắm ↻
                </button>
                <button
                  onClick={() => handleNextStep(true)}
                  className="flex-1 py-3 rounded-xl font-black text-xs bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  Đã thuộc từ này ✓
                </button>
              </div>
            </div>
          ) : mode === 'typer' || mode === 'invaders' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const ok = typedInput.trim().toLowerCase() === currentWord.word.trim().toLowerCase();
                handleNextStep(ok);
              }}
              className="flex flex-col items-center text-center gap-4"
            >
              <span className="text-xs font-black uppercase text-amber-400">Gõ lại từ tiếng Anh tương ứng</span>
              <h3 className={`text-2xl font-black ${headingText}`}>{currentWord.meaning}</h3>
              {currentWord.ipa && <p className="text-xs font-mono text-cyan-400">{currentWord.ipa}</p>}
              <input
                type="text"
                autoFocus
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder="Nhập từ tiếng Anh..."
                className={`w-full max-w-sm text-center text-lg font-black px-4 py-3 rounded-2xl border outline-none ${
                  darkMode
                    ? 'bg-slate-950 border-white/15 text-white focus:border-emerald-400'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-emerald-500'
                }`}
              />
              <button
                type="submit"
                className="px-6 py-3 rounded-xl font-black text-xs bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer"
              >
                Kiểm tra & Tiếp tục →
              </button>
            </form>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="text-center py-4">
                {mode === 'listen' ? (
                  <button
                    onClick={() => speakText(currentWord.word)}
                    className="w-16 h-16 rounded-3xl bg-emerald-500/20 border border-emerald-400/40 text-3xl mx-auto flex items-center justify-center hover:scale-110 transition cursor-pointer"
                  >
                    🔊
                  </button>
                ) : (
                  <h2 className={`text-2xl sm:text-3xl font-black ${headingText}`}>{currentWord.word}</h2>
                )}
                <p className={`text-xs mt-2 ${subText}`}>Chọn đáp án đúng nhất bên dưới</p>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {choices.map((c, i) => {
                  const isPicked = selectedChoice === c.word;
                  const isRight = c.word === currentWord.word;
                  return (
                    <button
                      key={i}
                      disabled={!!selectedChoice}
                      onClick={() => {
                        setSelectedChoice(c.word);
                        setTimeout(() => handleNextStep(isRight), 650);
                      }}
                      className={`p-3.5 rounded-2xl border text-left text-xs sm:text-sm font-bold transition cursor-pointer ${
                        selectedChoice
                          ? isRight
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-400'
                            : isPicked
                            ? 'bg-rose-500/20 border-rose-400 text-rose-400'
                            : 'opacity-50 border-white/10'
                          : darkMode
                          ? 'bg-white/5 border-white/10 hover:border-emerald-400/60 hover:bg-white/10'
                          : 'bg-slate-50 border-slate-200 hover:border-emerald-400'
                      }`}
                    >
                      {c.meaning}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className={`${roboto.className} min-h-screen flex flex-col relative overflow-x-hidden transition-colors duration-500 ${
        darkMode ? 'bg-[#060b14] text-slate-100' : 'bg-[#f4f7f9] text-slate-900'
      }`}
    >
      {/* LỚP NỀN LƯỚI TỌA ĐỘ & CỰC QUANG ĐỒNG BỘ */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div
          className={`absolute inset-0 bg-[size:36px_36px] ${
            darkMode
              ? 'bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)]'
              : 'bg-[linear-gradient(to_right,rgba(15,23,42,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.045)_1px,transparent_1px)]'
          }`}
        />
        <div className="absolute -top-24 left-1/4 w-[420px] h-[420px] rounded-full blur-3xl bg-emerald-400/20" />
        <div className="absolute bottom-0 right-10 w-[440px] h-[440px] rounded-full blur-3xl bg-cyan-400/15" />
      </div>

      {/* FLOATING GLASS TOP BAR */}
      <header className="sticky top-3 mx-3 md:mx-6 z-40">
        <div
          className={`rounded-2xl border px-3.5 md:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 backdrop-blur-2xl shadow-lg ${
            darkMode
              ? 'bg-slate-900/80 border-emerald-400/25 shadow-black/30'
              : 'bg-white/90 border-slate-200/90 shadow-slate-200/50'
          }`}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/home')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                darkMode
                  ? 'bg-white/10 border-white/10 text-slate-200 hover:bg-white/20'
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ← Thoát
            </button>

            <div className="flex items-center gap-2">
              <span className="text-lg">{topicInfo.icon}</span>
              <div>
                <h2 className={`text-xs sm:text-sm font-black ${headingText}`}>
                  Topic {topicId}: {topicInfo.title}
                </h2>
                <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider">
                  Vocab Studio • {words.length} từ cốt lõi
                </span>
              </div>
            </div>
          </div>

          {/* Dải chuyển nhanh 7 chế độ học & game */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
            {GAME_MODES.map((m) => {
              const active = mode === m.key;
              return (
                <button
                  key={m.key}
                  onClick={() => handleSwitchMode(m.key)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold transition shrink-0 flex items-center gap-1 cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-xs'
                      : darkMode
                      ? 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  <span>{m.icon}</span>
                  <span className="hidden sm:inline">{m.label}</span>
                </button>
              );
            })}

            <button
              onClick={() => {
                const next = !darkMode;
                setDarkMode(next);
                localStorage.setItem('homeDarkMode', String(next));
              }}
              className={`ml-1 p-2 rounded-xl border text-xs transition cursor-pointer ${
                darkMode
                  ? 'bg-white/10 border-white/15 text-amber-300'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
              title="Đổi giao diện Sáng / Đêm"
            >
              {darkMode ? '☀️' : '🌙'}
            </button>
          </div>
        </div>
      </header>

      {/* NỘI DUNG CHÍNH */}
      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto p-4 md:p-6 mt-2">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className={`h-36 rounded-3xl border p-5 animate-pulse ${
                  darkMode ? 'bg-slate-900/60 border-white/10' : 'bg-white/80 border-slate-200'
                }`}
              />
            ))}
          </div>
        ) : mode === 'learn' ? (
          renderLearnStudio()
        ) : (
          renderInteractivePractice()
        )}
      </main>

      {/* POPUP CHÚC MỪNG HOÀN THÀNH (+50 XP) */}
      {showCompleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div
            className={`max-w-md w-full rounded-3xl p-7 text-center border shadow-2xl ${
              darkMode ? 'bg-slate-900 border-emerald-400/30 text-white' : 'bg-white border-slate-100 text-slate-800'
            }`}
          >
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-3xl mx-auto mb-4 animate-bounce">
              🎉
            </div>
            <span className="inline-block text-xs font-black uppercase px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/30 mb-2">
              +50 XP Đã Cộng Vào Hồ Sơ
            </span>
            <h3 className="text-xl font-black mt-1">Xuất sắc! Hoàn thành Topic {topicId}</h3>
            <p className={`text-xs sm:text-sm mt-2 leading-relaxed ${subText}`}>
              Tiến độ chủ đề <strong>{topicInfo.title}</strong> đã được lưu lên hệ thống. Tiếp tục thử sức với các trò chơi phản xạ nhé!
            </p>
            <div className="flex flex-col sm:flex-row gap-3 mt-6">
              <button
                onClick={() => setShowCompleteModal(false)}
                className={`flex-1 py-3 rounded-xl font-bold text-xs cursor-pointer ${
                  darkMode ? 'bg-white/10 text-slate-300 hover:bg-white/20' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Ở lại ôn tiếp
              </button>
              <button
                onClick={() => router.push('/home')}
                className="flex-1 py-3 rounded-xl font-black text-xs bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:brightness-110 cursor-pointer"
              >
                Về trang chủ 🏠
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VocabularyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-slate-400 text-xs font-bold">
          Đang nạp phòng Lab Từ vựng...
        </div>
      }
    >
      <VocabularyContent />
    </Suspense>
  );
}