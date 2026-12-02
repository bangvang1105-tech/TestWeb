'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Roboto } from 'next/font/google';
import { db } from '@/firebase';
import { collection, getDocs, doc, getDoc, setDoc, query, orderBy, limit } from 'firebase/firestore';

const roboto = Roboto({
  weight: ['400', '500', '700', '900'],
  subsets: ['vietnamese'],
  display: 'swap',
});

const VOCAB_TOPICS = [
  { id: 1, title: 'Hợp đồng & Đàm phán', subtitle: 'Contracts' },
  { id: 2, title: 'Marketing & Quảng cáo', subtitle: 'Marketing' },
  { id: 3, title: 'Phát triển doanh nghiệp', subtitle: 'Business' },
  { id: 4, title: 'Hội nghị & Sự kiện', subtitle: 'Conferences' },
  { id: 5, title: 'Tuyển dụng & Nhân sự', subtitle: 'Employment' },
  { id: 6, title: 'Mua sắm & Đặt hàng', subtitle: 'Purchasing' },
  { id: 7, title: 'Ngân hàng & Tài chính', subtitle: 'Banking' },
  { id: 8, title: 'Kế toán & Thuế', subtitle: 'Accounting' },
  { id: 9, title: 'Quản lý văn phòng', subtitle: 'Office Corporate' },
  { id: 10, title: 'Quản lý nhân viên', subtitle: 'Personnel' },
  { id: 11, title: 'Du lịch & Khách sạn', subtitle: 'Travel' },
  { id: 12, title: 'Giải trí & Ăn uống', subtitle: 'Entertainment' },
  { id: 13, title: 'Sức khỏe & Y tế', subtitle: 'Health' },
];

const VOCAB_SUBMENU = [
  { key: 'learn', label: 'Học từ vựng', icon: '📖' },
  { key: 'flashcard', label: 'Flashcards', icon: '🃏' },
  { key: 'quiz', label: 'Trắc nghiệm từ vựng', icon: '✏️' },
  { key: 'match', label: 'Tìm cặp', icon: '🔗' },
  { key: 'listen', label: 'Nghe từ vựng', icon: '🎧' },
  { key: 'typer', label: 'Đua tốc độ phản xạ', icon: '⚡' },
  { key: 'invaders', label: 'Vượt chướng ngại vật', icon: '🚀' },
];

const GRAMMAR_SUBMENU = [
  { key: 'video', label: 'Video bài giảng', icon: '📺' },
  { key: 'slide', label: 'Slide bài giảng', icon: '📊' },
];

const GRAMMAR_TOPICS = [
  { id: 1, title: 'Từ loại', subtitle: 'Parts of Speech' },
  { id: 2, title: 'Từ hạn định & Mạo từ', subtitle: 'Determiners & Articles' },
  { id: 3, title: 'Các Thì', subtitle: 'Tenses' },
  { id: 4, title: 'Đại từ', subtitle: 'Pronouns' },
  { id: 5, title: 'Câu bị động', subtitle: 'Passive Voice' },
  { id: 6, title: 'Câu tường thuật', subtitle: 'Reported Speech' },
  { id: 7, title: 'Câu điều kiện', subtitle: 'Conditional Sentences' },
  { id: 8, title: 'Mệnh đề quan hệ', subtitle: 'Relative Clauses' },
  { id: 9, title: 'Giới từ', subtitle: 'Prepositions' },
  { id: 10, title: 'Liên từ', subtitle: 'Conjunctions' },
  { id: 11, title: 'Cấu tạo câu', subtitle: 'Sentence Structures' },
  { id: 12, title: 'Hòa hợp chủ vị', subtitle: 'Subject-Verb Agreement' },
  { id: 13, title: 'Các loại so sánh', subtitle: 'Comparisons' },
];

const EXERCISE_SKILLS = [
  { key: 'listening', label: 'Kỹ năng Nghe', icon: '🎧' },
  { key: 'reading', label: 'Kỹ năng Đọc', icon: '📖' },
];

const EXERCISE_PARTS = {
  listening: [
    { key: 'dictation_p1', label: 'Nghe chép chính tả Part 1', detail: 'Hình ảnh (Photos)' },
    { key: 'dictation_p2', label: 'Nghe chép chính tả Part 2', detail: 'Hỏi & Đáp (Question - Response)' },
    { key: 'dictation_p3', label: 'Nghe chép chính tả Part 3', detail: 'Hội thoại ngắn (Short Conversations)' },
    { key: 'dictation_p4', label: 'Nghe chép chính tả Part 4', detail: 'Bài nói ngắn (Short Talks)' },
  ],
  reading: [
    { key: 'test_p5', label: 'Trắc nghiệm Part 5', detail: 'Câu chưa hoàn chỉnh' },
    { key: 'test_p6', label: 'Trắc nghiệm Part 6', detail: 'Hoàn thành đoạn văn' },
    { key: 'test_p7', label: 'Trắc nghiệm Part 7', detail: 'Đọc hiểu đoạn văn' },
    { key: 'grammar_list', label: 'Luyện tập Ngữ pháp', detail: 'Trọn bộ 13 chuyên đề trọng tâm' }
  ]
};

const EXAM_BOOKS = [
  { key: 'ets2023', label: 'ETS 2023', icon: '📚', desc: 'Bộ đề chuẩn quốc tế 2023' },
  { key: 'ets2024', label: 'ETS 2024', icon: '📗', desc: 'Cập nhật xu hướng ra đề 2024' },
  { key: 'ets2026', label: 'ETS 2026', icon: '📘', desc: 'Bộ đề mới nhất sát thi thật' },
  { key: 'hacker2', label: 'Hacker 2', icon: '📙', desc: 'Luyện kỹ năng bẫy nâng cao' },
  { key: 'hacker3', label: 'Hacker 3', icon: '📕', desc: 'Độ khó cao chinh phục 850+' },
];

const MENU_CONFIG = [
  { key: 'Tổng quan', icon: '🏠' },
  { key: 'Ngữ pháp', icon: '📐' },
  { key: 'Từ vựng', icon: '🔤' },
  { key: 'Bài tập', icon: '✍️' },
  { key: 'Luyện đề', icon: '🎯' },
];

export default function HomePage() {
  const router = useRouter();
  const [activeMenu, setActiveMenu] = useState('Tổng quan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [vocabSubMenu, setVocabSubMenu] = useState(null);
  const [grammarSubMenu, setGrammarSubMenu] = useState(null);
  const [exerciseSkill, setExerciseSkill] = useState(null);
  const [exercisePart, setExercisePart] = useState(null);
  const [examBook, setExamBook] = useState(null);

  const [selectedTest, setSelectedTest] = useState(null);
  const [historyModalData, setHistoryModalData] = useState(null);

  const [userProgress, setUserProgress] = useState({});
  const [loadingProgress, setLoadingProgress] = useState(true);
  const [userStreak, setUserStreak] = useState(1);
  const [leaderboardData, setLeaderboardData] = useState([]);

  const [currentUserId, setCurrentUserId] = useState('');
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const storedId = localStorage.getItem('userId');
    if (!storedId) {
      router.push('/');
    } else {
      setCurrentUserId(storedId);
    }
  }, [router]);

  useEffect(() => {
    if (!currentUserId) return;

    async function initializeDashboardData() {
      try {
        setLoadingProgress(true);
        const querySnapshot = await getDocs(collection(db, 'users', currentUserId, 'progress'));
        const progressMap = {};
        let completedCounter = 0;
        querySnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          progressMap[docSnap.id] = data;
          if (data.status === 'completed') completedCounter++;
        });
        setUserProgress(progressMap);

        const todayStr = new Date().toLocaleDateString('sv-SE');
        const userRef = doc(db, 'users', currentUserId);
        const userSnap = await getDoc(userRef);

        let currentStreak = 1;
        if (userSnap.exists()) {
          const userData = userSnap.data();
          const lastActive = userData.lastActiveDate;
          currentStreak = userData.streak || 1;

          if (lastActive && lastActive !== todayStr) {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const yesterdayStr = yesterday.toLocaleDateString('sv-SE');

            if (lastActive === yesterdayStr) {
              currentStreak += 1;
            } else {
              currentStreak = 1;
            }
          }
        }
        setUserStreak(currentStreak);

        await setDoc(userRef, {
          streak: currentStreak,
          lastActiveDate: todayStr,
          completedCount: completedCounter
        }, { merge: true });

        const usersQuery = query(collection(db, 'users'), orderBy('completedCount', 'desc'), limit(5));
        const usersSnapshot = await getDocs(usersQuery);
        const ranks = [];
        let index = 1;
        usersSnapshot.forEach((uSnap) => {
          const uData = uSnap.data();
          ranks.push({ rank: index++, name: uSnap.id, count: uData.completedCount || 0 });
        });
        setLeaderboardData(ranks);

      } catch (err) {
        console.error(err);
      } finally {
        setLoadingProgress(false);
      }
    }
    initializeDashboardData();
  }, [activeMenu, currentUserId]);

  const handleLogout = () => {
    if (typeof window !== 'undefined') localStorage.removeItem('userId');
    router.push('/');
  };

  const handleMenuClick = (item) => {
    setActiveMenu(item);
    setMobileMenuOpen(false);
    if (item !== 'Từ vựng') setVocabSubMenu(null);
    if (item !== 'Ngữ pháp') setGrammarSubMenu(null);
    if (item !== 'Bài tập') {
      setExerciseSkill(null);
      setExercisePart(null);
    }
    if (item !== 'Luyện đề') setExamBook(null);
  };

  // --- CÁC HÀM ĐIỀU HƯỚNG CHUẨN XÁC (ĐÃ FIX LỖI 404) ---
  const handleNavigation = (type, id, params = '') => {
    if (type === 'grammar_practice') {
      router.push(`/exercise?part=${type}_${id}${params}`);
    }
  };

  const handleVocabTopicNavigation = (mode, topicId, params = '') => {
    router.push(`/vocabulary?mode=${mode}&topic=${topicId}${params}`);
  };

  const handleGrammarTopicNavigation = (mode, topicId, params = '') => {
    router.push(`/grammar?mode=${mode}&topic=${topicId}${params}`);
  };

  const handleExerciseNavigation = (partKey, params = '') => {
    if (partKey === 'grammar_list') {
      setExercisePart(partKey);
      return;
    }
    router.push(`/exercise?part=${partKey}${params}`);
  };

  const handleExamNavigation = (bookKey, testId, mode = 'practice') => {
    router.push(`/exam?book=${bookKey}&test=${testId}&mode=${mode}`);
  };

  // Tự động phân giải key bài học dở để điều hướng về đúng trang
  const handleResumeFromKey = (progressKey) => {
    if (progressKey.startsWith('vocab_')) {
      const parts = progressKey.split('_'); // vocab_{mode}_{topicId}
      router.push(`/vocabulary?mode=${parts[1]}&topic=${parts[2]}&resume=true`);
    } else if (progressKey.startsWith('grammar_')) {
      const parts = progressKey.split('_'); // grammar_{mode}_{topicId}
      router.push(`/grammar?mode=${parts[1]}&topic=${parts[2]}&resume=true`);
    } else if (progressKey.startsWith('exercise_')) {
      const partKey = progressKey.replace('exercise_', '');
      router.push(`/exercise?part=${partKey}&resume=true`);
    } else if (progressKey.startsWith('exam_')) {
      const parts = progressKey.split('_'); // exam_{book}_test_{id}
      setSelectedTest({ bookKey: parts[1], testId: parts[3] });
    }
  };

  // Mở Modal Lịch sử chi tiết thay vì nhảy sang trang /history chưa có
  const openHistoryModal = (title, subtitle, progressKey, onRetry) => {
    const record = userProgress[progressKey] || {};
    setHistoryModalData({
      title,
      subtitle,
      score: record.score ?? 0,
      totalQuestions: record.totalQuestions ?? 1,
      updatedAt: record.updatedAt || record.completedAt || null,
      onRetry,
    });
  };

  const formatReadableTitle = (key) => {
    if (key.startsWith('vocab_')) {
      const [, mode, id] = key.split('_');
      const topic = VOCAB_TOPICS.find(t => String(t.id) === id);
      const modeObj = VOCAB_SUBMENU.find(m => m.key === mode);
      return `Từ vựng (${modeObj?.label || mode}) - Chủ đề ${id}: ${topic?.title || ''}`;
    }
    if (key.startsWith('grammar_')) {
      const [, mode, id] = key.split('_');
      const topic = GRAMMAR_TOPICS.find(t => String(t.id) === id);
      return `Ngữ pháp (${mode === 'video' ? 'Video' : 'Slide'}) - Bài ${id}: ${topic?.title || ''}`;
    }
    if (key.startsWith('exercise_')) {
      const partKey = key.replace('exercise_', '');
      if (partKey.startsWith('grammar_practice_')) {
        const id = partKey.replace('grammar_practice_', '');
        const topic = GRAMMAR_TOPICS.find(t => String(t.id) === id);
        return `Luyện tập Ngữ pháp - Bài ${id}: ${topic?.title || ''}`;
      }
      const allParts = [...EXERCISE_PARTS.listening, ...EXERCISE_PARTS.reading];
      const found = allParts.find(p => p.key === partKey);
      return found ? found.label : partKey.toUpperCase();
    }
    if (key.startsWith('exam_')) {
      const parts = key.split('_');
      return `Đề thi thử ${parts[1]?.toUpperCase()} - Test ${parts[3]}`;
    }
    return key;
  };

  const buildDisplayData = (rawData, prefixType) => {
    return rawData.map(item => {
      let targetLessonId;
      if (prefixType === 'exercise') {
        targetLessonId = `exercise_${item.key}`;
      } else if (prefixType === 'grammar_practice') {
        targetLessonId = `exercise_grammar_practice_${item.id}`;
      } else if (prefixType === 'exam') {
        targetLessonId = `exam_${item.key}`;
      } else {
        targetLessonId = `${prefixType}_${item.id || item.key}`;
      }

      const progress = userProgress[targetLessonId];
      let status = 'not_started';

      if (progress) {
        if (progress.status === 'completed') status = 'completed';
        else if (progress.status === 'in_progress') status = 'in_progress';
      }
      return { ...item, status, targetLessonId, progressData: progress };
    });
  };

  const renderStatusLabel = (status, type = 'lesson') => {
    if (type === 'exam') {
      if (status === 'not_started') return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500"><span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>Chưa thi</span>;
      if (status === 'in_progress') return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-600 border border-sky-200"><span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse"></span>Đang thi dở</span>;
      if (status === 'completed') return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Đã thi xong</span>;
    } else {
      if (status === 'not_started') return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500"><span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>Chưa học</span>;
      if (status === 'in_progress') return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200"><span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>Đang làm dở</span>;
      if (status === 'completed') return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Đã hoàn thành</span>;
    }
    return null;
  };

  // --- POPUP CHỌN CHẾ ĐỘ THI ---
  const renderExamModePopup = () => {
    if (!selectedTest) return null;

    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
        <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl relative border border-slate-100">
          <button onClick={() => setSelectedTest(null)} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 transition">✕</button>
          <div className="text-center mb-6">
            <span className="inline-flex items-center justify-center w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl text-2xl mb-3 shadow-inner">🎯</span>
            <h3 className="text-xl font-black text-slate-800">Chọn chế độ phòng thi</h3>
            <p className="text-xs text-emerald-600 mt-1 uppercase font-extrabold tracking-widest">{selectedTest.bookKey} • TEST {selectedTest.testId}</p>
          </div>
          <div className="flex flex-col gap-3.5">
            <button
              onClick={() => handleExamNavigation(selectedTest.bookKey, selectedTest.testId, 'full')}
              className="text-left p-4 rounded-2xl border-2 border-rose-100 hover:border-rose-400 bg-white hover:bg-rose-50/50 transition group"
            >
              <div className="flex items-center gap-3 mb-1">
                <span className="text-xl group-hover:scale-110 transition-transform">🔥</span>
                <span className="font-bold text-slate-800">Thi Thật (Full Test - 120 phút)</span>
              </div>
              <p className="text-xs text-slate-500 pl-8 leading-relaxed">Mô phỏng áp lực phòng thi chuẩn IIG. Đếm ngược 120 phút liên tục.</p>
            </button>
            <button
              onClick={() => handleExamNavigation(selectedTest.bookKey, selectedTest.testId, 'practice')}
              className="text-left p-4 rounded-2xl border-2 border-emerald-100 hover:border-emerald-400 bg-white hover:bg-emerald-50/50 transition group"
            >
              <div className="flex items-center gap-3 mb-1">
                <span className="text-xl group-hover:scale-110 transition-transform">🌱</span>
                <span className="font-bold text-slate-800">Luyện Tập Tự Do (Practice)</span>
              </div>
              <p className="text-xs text-slate-500 pl-8 leading-relaxed">Tự do chọn từng Part muốn giải và xem đáp án, giải thích chi tiết.</p>
            </button>
          </div>
        </div>
      </div>
    );
  };

  // --- POPUP XEM LỊCH SỬ / KẾT QUẢ ---
  const renderHistoryModal = () => {
    if (!historyModalData) return null;
    const pct = historyModalData.totalQuestions > 0
      ? Math.min(100, Math.round((historyModalData.score / historyModalData.totalQuestions) * 100))
      : 100;

    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
        <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl relative border border-slate-100">
          <button onClick={() => setHistoryModalData(null)} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 transition">✕</button>
          <div className="text-center mb-5">
            <span className="inline-flex items-center justify-center w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl text-2xl mb-3">📊</span>
            <h3 className="text-lg font-black text-slate-800">{historyModalData.title}</h3>
            <p className="text-xs text-slate-400 font-semibold mt-0.5">{historyModalData.subtitle}</p>
          </div>

          <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 mb-6 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-slate-500 uppercase">Kết quả đạt được</span>
              <span className="text-lg font-black text-emerald-600">{historyModalData.score} / {historyModalData.totalQuestions}</span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }}></div>
            </div>
            <div className="flex justify-between items-center text-xs text-slate-500 pt-1">
              <span>Độ chính xác: <strong className="text-slate-800">{pct}%</strong></span>
              {historyModalData.updatedAt && (
                <span>Lần cuối: <strong className="text-slate-700">{new Date(historyModalData.updatedAt).toLocaleDateString('vi-VN')}</strong></span>
              )}
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={() => setHistoryModalData(null)} className="flex-1 py-3 rounded-xl font-bold text-xs bg-slate-100 text-slate-600 hover:bg-slate-200 transition">Đóng</button>
            <button
              onClick={() => {
                const retryFn = historyModalData.onRetry;
                setHistoryModalData(null);
                retryFn();
              }}
              className="flex-1 py-3 rounded-xl font-bold text-xs bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-md shadow-emerald-600/20"
            >
              Ôn luyện lại ngay 🚀
            </button>
          </div>
        </div>
      </div>
    );
  };

  // --- CÁC HÀM RENDER DANH SÁCH THẺ ---
  const renderGrammarExerciseCards = () => {
    if (loadingProgress) return <LoadingSkeleton />;
    const dataList = buildDisplayData(GRAMMAR_TOPICS, 'grammar_practice');

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-4 w-full">
        {dataList.map((item) => (
          <div key={item.id} className="w-full min-h-[165px] rounded-2xl border border-slate-200/80 bg-white shadow-sm p-5 flex flex-col justify-between hover:border-emerald-400 hover:shadow-md transition duration-200">
            <div className="mb-3">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded uppercase">Chuyên đề {item.id}</span>
                {renderStatusLabel(item.status, 'lesson')}
              </div>
              <h3 className="font-bold text-slate-800 text-sm mt-2 line-clamp-1">{item.title}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{item.subtitle}</p>
            </div>
            <div className="mt-auto pt-3 border-t border-slate-50 flex flex-col gap-2">
              {item.status === 'not_started' && (
                <button onClick={() => handleNavigation('grammar_practice', item.id)} className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-900 text-white hover:bg-emerald-600 transition-all">Làm bài</button>
              )}
              {item.status === 'in_progress' && (
                <div className="flex gap-2">
                  <button onClick={() => handleNavigation('grammar_practice', item.id, '&resume=true')} className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-amber-500 text-white hover:bg-amber-600 transition-all">Tiếp tục</button>
                  <button onClick={() => handleNavigation('grammar_practice', item.id, '&restart=true')} className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all">Làm lại</button>
                </div>
              )}
              {item.status === 'completed' && (
                <div className="flex gap-2">
                  <button onClick={() => openHistoryModal(`Ngữ pháp: ${item.title}`, item.subtitle, item.targetLessonId, () => handleNavigation('grammar_practice', item.id, '&restart=true'))} className="flex-1 py-2.5 rounded-xl font-bold text-xs border border-slate-200 text-slate-600 hover:bg-slate-50 transition-all">Kết quả</button>
                  <button onClick={() => handleNavigation('grammar_practice', item.id, '&restart=true')} className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 text-white hover:bg-emerald-700 transition-all">Ôn lại</button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderVocabTopicCards = (mode) => {
    if (loadingProgress) return <LoadingSkeleton />;
    const dataList = buildDisplayData(VOCAB_TOPICS, `vocab_${mode}`);

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-4 w-full">
        {dataList.map((topic) => (
          <div key={topic.id} className="w-full min-h-[165px] rounded-2xl border border-slate-200/80 bg-white shadow-sm p-5 flex flex-col justify-between hover:border-emerald-400 hover:shadow-md transition duration-200">
            <div className="mb-3">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded uppercase">Topic {topic.id}</span>
                {renderStatusLabel(topic.status, 'lesson')}
              </div>
              <h3 className="font-bold text-slate-800 text-sm mt-2 line-clamp-1">{topic.title}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{topic.subtitle}</p>
            </div>
            <div className="mt-auto pt-3 border-t border-slate-50 flex flex-col gap-2">
              {topic.status === 'not_started' && (
                <button onClick={() => handleVocabTopicNavigation(mode, topic.id)} className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-900 text-white hover:bg-emerald-600 transition-all">Bắt đầu học</button>
              )}
              {topic.status === 'in_progress' && (
                <div className="flex gap-2">
                  <button onClick={() => handleVocabTopicNavigation(mode, topic.id, '&resume=true')} className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-amber-500 text-white hover:bg-amber-600 transition-all">Tiếp tục</button>
                  <button onClick={() => handleVocabTopicNavigation(mode, topic.id, '&restart=true')} className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all">Làm lại</button>
                </div>
              )}
              {topic.status === 'completed' && (
                <div className="flex gap-2">
                  <button onClick={() => openHistoryModal(`Từ vựng: ${topic.title}`, topic.subtitle, topic.targetLessonId, () => handleVocabTopicNavigation(mode, topic.id, '&restart=true'))} className="flex-1 py-2.5 rounded-xl font-bold text-xs border border-slate-200 text-slate-600 hover:bg-slate-50 transition-all">Kết quả</button>
                  <button onClick={() => handleVocabTopicNavigation(mode, topic.id, '&restart=true')} className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 text-white hover:bg-emerald-700 transition-all">Ôn lại</button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderGrammarTopicCards = (mode) => {
    if (loadingProgress) return <LoadingSkeleton />;
    const dataList = buildDisplayData(GRAMMAR_TOPICS, `grammar_${mode}`);

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-4 w-full">
        {dataList.map((topic) => (
          <div key={topic.id} className="w-full min-h-[165px] rounded-2xl border border-slate-200/80 bg-white shadow-sm p-5 flex flex-col justify-between hover:border-emerald-400 hover:shadow-md transition duration-200">
            <div className="mb-3">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded uppercase">Bài {topic.id}</span>
                {renderStatusLabel(topic.status, 'lesson')}
              </div>
              <h3 className="font-bold text-slate-800 text-sm mt-2 line-clamp-1">{topic.title}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{topic.subtitle}</p>
            </div>
            <div className="mt-auto pt-3 border-t border-slate-50 flex flex-col gap-2">
              {topic.status === 'not_started' && (
                <button onClick={() => handleGrammarTopicNavigation(mode, topic.id)} className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-900 text-white hover:bg-emerald-600 transition-all">Vào học</button>
              )}
              {topic.status === 'in_progress' && (
                <div className="flex gap-2">
                  <button onClick={() => handleGrammarTopicNavigation(mode, topic.id, '&resume=true')} className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-amber-500 text-white hover:bg-amber-600 transition-all">Tiếp tục</button>
                  <button onClick={() => handleGrammarTopicNavigation(mode, topic.id, '&restart=true')} className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all">Học lại</button>
                </div>
              )}
              {topic.status === 'completed' && (
                <div className="flex gap-2">
                  <button onClick={() => openHistoryModal(`Bài ${topic.id}: ${topic.title}`, topic.subtitle, topic.targetLessonId, () => handleGrammarTopicNavigation(mode, topic.id, '&restart=true'))} className="flex-1 py-2.5 rounded-xl font-bold text-xs border border-slate-200 text-slate-600 hover:bg-slate-50 transition-all">Trạng thái</button>
                  <button onClick={() => handleGrammarTopicNavigation(mode, topic.id, '&restart=true')} className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 text-white hover:bg-emerald-700 transition-all">Xem lại</button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderExercisePartCards = (skillKey) => {
    if (loadingProgress) return <LoadingSkeleton />;
    const parts = EXERCISE_PARTS[skillKey] || [];
    const dataList = buildDisplayData(parts, 'exercise');

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-4 w-full">
        {dataList.map((part) => (
          <div key={part.key} className="w-full min-h-[165px] rounded-2xl border border-slate-200/80 bg-white shadow-sm p-5 flex flex-col justify-between hover:border-emerald-400 hover:shadow-md transition duration-200">
            <div className="mb-3">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded uppercase">
                  {skillKey === 'listening' ? 'Listening' : 'Reading'}
                </span>
                {part.key !== 'grammar_list' && renderStatusLabel(part.status, 'lesson')}
              </div>
              <h3 className="font-bold text-slate-800 text-base mt-2">{part.label}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{part.detail}</p>
            </div>
            <div className="mt-auto pt-3 border-t border-slate-50 flex flex-col gap-2">
              {part.key === 'grammar_list' ? (
                <button onClick={() => handleExerciseNavigation(part.key)} className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-900 text-white hover:bg-emerald-600 transition-all">Mở danh sách 13 chuyên đề →</button>
              ) : part.status === 'not_started' ? (
                <button onClick={() => handleExerciseNavigation(part.key)} className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-900 text-white hover:bg-emerald-600 transition-all">Làm bài</button>
              ) : part.status === 'in_progress' ? (
                <div className="flex gap-2">
                  <button onClick={() => handleExerciseNavigation(part.key, '&resume=true')} className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-amber-500 text-white hover:bg-amber-600 transition-all">Tiếp tục làm</button>
                  <button onClick={() => handleExerciseNavigation(part.key, '&restart=true')} className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all">Làm lại</button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button onClick={() => openHistoryModal(part.label, part.detail, part.targetLessonId, () => handleExerciseNavigation(part.key, '&restart=true'))} className="flex-1 py-2.5 rounded-xl font-bold text-xs border border-slate-200 text-slate-600 hover:bg-slate-50 transition-all">Kết quả</button>
                  <button onClick={() => handleExerciseNavigation(part.key, '&restart=true')} className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 text-white hover:bg-emerald-700 transition-all">Ôn lại</button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderExamTestCards = (bookKey) => {
    if (loadingProgress) return <LoadingSkeleton />;

    const tests = Array.from({ length: 10 }, (_, i) => ({
      id: i + 1,
      key: `${bookKey}_test_${i + 1}`
    }));

    const dataList = buildDisplayData(tests, 'exam');

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-4 w-full">
        {dataList.map((test) => (
          <div key={test.key} className="w-full min-h-[165px] rounded-2xl border border-slate-200/80 bg-white shadow-sm p-5 flex flex-col justify-between hover:border-emerald-400 hover:shadow-lg transition duration-200 group">
            <div className="mb-3">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-black bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded uppercase">{bookKey}</span>
                {renderStatusLabel(test.status, 'exam')}
              </div>
              <h3 className="font-black text-slate-800 text-base mt-2.5">Đề thi thử số {test.id}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5 font-semibold">200 câu • 120 phút • Chuẩn IIG</p>
              {test.status === 'completed' && test.progressData?.score !== undefined && (
                <p className="text-xs font-extrabold text-emerald-600 mt-1.5">
                  Điểm lần gần nhất: {test.progressData.score}/200 câu đúng
                </p>
              )}
            </div>

            <div className="mt-auto pt-3 border-t border-slate-50">
              <button
                onClick={() => setSelectedTest({ bookKey, testId: test.id })}
                className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-900 text-white hover:bg-emerald-600 transition-all shadow-sm active:scale-95"
              >
                {test.status === 'completed' ? 'Thi lại đề này' : test.status === 'in_progress' ? 'Tiếp tục thi' : 'Bắt đầu làm đề'}
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  // --- TÍNH TOÁN THỐNG KÊ CHO BIỂU ĐỒ TỔNG QUAN ---
  const computeCategoryStats = () => {
    const entries = Object.entries(userProgress);
    const countDone = (prefix) => entries.filter(([k, v]) => k.startsWith(prefix) && v.status === 'completed').length;

    const grammarDone = countDone('grammar_');
    const vocabDone = countDone('vocab_');
    const exerciseDone = countDone('exercise_');
    const examDone = countDone('exam_');

    return [
      { label: 'Ngữ pháp', done: grammarDone, total: 26, color: 'bg-sky-500', text: 'text-sky-600' },
      { label: 'Từ vựng', done: vocabDone, total: 91, color: 'bg-emerald-500', text: 'text-emerald-600' },
      { label: 'Bài tập Part', done: exerciseDone, total: 20, color: 'bg-amber-500', text: 'text-amber-600' },
      { label: 'Full Test', done: examDone, total: 50, color: 'bg-violet-500', text: 'text-violet-600' },
    ];
  };

  const renderContent = () => {
    switch (activeMenu) {
      case 'Tổng quan': {
        const completedLessons = Object.values(userProgress).filter(p => p.status === 'completed');
        const totalCompleted = completedLessons.length;

        let averageScorePct = 0;
        if (totalCompleted > 0) {
          const totalPct = completedLessons.reduce((acc, curr) => {
            const totalQ = curr.totalQuestions || 10;
            return acc + Math.min(100, ((curr.score || 0) / totalQ) * 100);
          }, 0);
          averageScorePct = Math.round(totalPct / totalCompleted);
        }

        const inProgressLessons = Object.entries(userProgress).filter(([_, p]) => p.status === 'in_progress');
        const recentIncomplete = inProgressLessons[0];
        const categoryStats = computeCategoryStats();

        return (
          <div className="flex flex-col gap-6">
            {/* BANNER CHÀO MỪNG */}
            <div className="bg-gradient-to-br from-emerald-600 via-emerald-500 to-teal-600 rounded-2xl p-6 md:p-8 text-white flex flex-wrap justify-between items-center gap-5 shadow-lg shadow-emerald-600/15 relative overflow-hidden">
              <div className="absolute w-56 h-56 rounded-full bg-white/10 -top-16 -right-10 pointer-events-none"></div>
              <div className="absolute w-32 h-32 rounded-full bg-black/5 -bottom-10 left-1/3 pointer-events-none"></div>
              <div className="z-10">
                <span className="inline-block text-[10px] font-black uppercase tracking-widest bg-white/20 px-3 py-1 rounded-full mb-2">
                  Lộ trình 990 TOEIC
                </span>
                <h2 className="text-xl md:text-2xl font-black tracking-tight">
                  Chào {isMounted && currentUserId ? currentUserId : 'Học viên'}! 👋
                </h2>
                <p className="text-xs md:text-sm mt-1.5 text-emerald-50 font-medium max-w-xl leading-relaxed">
                  Mỗi ngày một bước tiến nhỏ. Hãy duy trì chuỗi học tập để bứt phá điểm số cùng Thầy Băng nhé!
                </p>
              </div>
              <div className="bg-white/15 backdrop-blur-md px-4 py-2.5 rounded-2xl text-xs font-extrabold border border-white/25 shadow-sm z-10 flex items-center gap-2">
                <span className="text-base">🔥</span>
                <div>
                  <div className="text-[10px] text-emerald-100 uppercase">Chuỗi học tập</div>
                  <div className="text-sm font-black">{userStreak} ngày liên tục</div>
                </div>
              </div>
            </div>

            {/* 3 THẺ CHỈ SỐ NHANH */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-5">
              <div className="border border-slate-100 bg-white rounded-2xl p-5 flex items-center gap-4 shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-2xl shrink-0">🎯</div>
                <div>
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Đã hoàn thành</div>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-2xl font-black text-slate-800">{totalCompleted}</span>
                    <span className="text-xs text-slate-400 font-semibold">bài học</span>
                  </div>
                </div>
              </div>

              <div className="border border-slate-100 bg-white rounded-2xl p-5 flex items-center gap-4 shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center text-2xl shrink-0">📈</div>
                <div>
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Độ chính xác TB</div>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-2xl font-black text-sky-600">{averageScorePct}%</span>
                    <span className="text-xs text-slate-400 font-semibold">trên các bài xong</span>
                  </div>
                </div>
              </div>

              <div className="border border-slate-100 bg-white rounded-2xl p-5 flex items-center gap-4 shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center text-2xl shrink-0">⏳</div>
                <div>
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Đang học dở</div>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-2xl font-black text-amber-600">{inProgressLessons.length}</span>
                    <span className="text-xs text-slate-400 font-semibold">nội dung</span>
                  </div>
                </div>
              </div>
            </div>

            {/* BIỂU ĐỒ TIẾN ĐỘ TỪNG KỸ NĂNG & LỊCH TRÌNH */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* CỘT TRÁI (7 PHẦN): BIỂU ĐỒ THỐNG KÊ + BÀI HỌC DỞ */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                {/* BIỂU ĐỒ TIẾN ĐỘ */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 md:p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">📊 Biểu đồ tiến độ luyện tập</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">Tỷ lệ hoàn thành theo từng chuyên mục trên hệ thống</p>
                    </div>
                  </div>

                  <div className="space-y-4 mt-2">
                    {categoryStats.map((cat) => {
                      const pct = Math.min(100, Math.round((cat.done / cat.total) * 100));
                      return (
                        <div key={cat.label}>
                          <div className="flex justify-between items-center text-xs mb-1.5">
                            <span className="font-bold text-slate-700">{cat.label}</span>
                            <span className={`font-extrabold ${cat.text}`}>
                              {cat.done}/{cat.total} <span className="text-slate-400 font-medium">({pct}%)</span>
                            </span>
                          </div>
                          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-700 ${cat.color}`}
                              style={{ width: `${Math.max(pct, cat.done > 0 ? 4 : 0)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* BÀI HỌC DỞ GẦN NHẤT */}
                {recentIncomplete ? (
                  <div className="p-5 rounded-2xl border border-amber-200 bg-amber-50/40 flex flex-wrap justify-between items-center gap-4">
                    <div>
                      <span className="text-[10px] font-black bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full uppercase">Đang làm dở</span>
                      <h4 className="font-extrabold text-slate-800 text-sm mt-2">{formatReadableTitle(recentIncomplete[0])}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">Tiếp tục ngay để không bị gián đoạn tiến độ.</p>
                    </div>
                    <button
                      onClick={() => handleResumeFromKey(recentIncomplete[0])}
                      className="bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs px-5 py-3 rounded-xl shadow-sm transition"
                    >
                      Làm tiếp ngay →
                    </button>
                  </div>
                ) : (
                  <div className="p-6 rounded-2xl border border-dashed border-slate-200 text-center text-slate-400 text-xs font-semibold bg-white">
                    🎉 Bạn không có bài nào đang làm dở. Hãy chọn chuyên mục bên dưới để luyện tập!
                  </div>
                )}

                {/* LỐI TẮT TRUY CẬP NHANH */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <button onClick={() => handleMenuClick('Ngữ pháp')} className="p-3.5 text-left border border-slate-100 bg-white hover:border-emerald-300 rounded-2xl shadow-sm transition group">
                    <span className="text-xl">📐</span>
                    <div className="font-bold text-slate-700 text-xs mt-2 group-hover:text-emerald-600">Ngữ pháp</div>
                  </button>
                  <button onClick={() => handleMenuClick('Từ vựng')} className="p-3.5 text-left border border-slate-100 bg-white hover:border-emerald-300 rounded-2xl shadow-sm transition group">
                    <span className="text-xl">🔤</span>
                    <div className="font-bold text-slate-700 text-xs mt-2 group-hover:text-emerald-600">Từ vựng</div>
                  </button>
                  <button onClick={() => handleMenuClick('Bài tập')} className="p-3.5 text-left border border-slate-100 bg-white hover:border-emerald-300 rounded-2xl shadow-sm transition group">
                    <span className="text-xl">✍️</span>
                    <div className="font-bold text-slate-700 text-xs mt-2 group-hover:text-emerald-600">Luyện Part</div>
                  </button>
                  <button onClick={() => handleMenuClick('Luyện đề')} className="p-3.5 text-left border border-slate-100 bg-white hover:border-emerald-300 rounded-2xl shadow-sm transition group">
                    <span className="text-xl">🎯</span>
                    <div className="font-bold text-slate-700 text-xs mt-2 group-hover:text-emerald-600">Thi thử 990</div>
                  </button>
                </div>
              </div>

              {/* CỘT PHẢI (5 PHẦN): BẢNG XẾP HẠNG */}
              <div className="lg:col-span-5 border border-slate-100 bg-white rounded-2xl p-5 md:p-6 shadow-sm h-fit">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">🏆 Bảng Vàng Chăm Chỉ</h3>
                  <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full">Top 5</span>
                </div>
                <div className="flex flex-col gap-3">
                  {leaderboardData.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">Đang cập nhật bảng xếp hạng...</p>
                  ) : (
                    leaderboardData.map((student) => {
                      const isMe = student.name === currentUserId;
                      return (
                        <div
                          key={student.rank}
                          className={`flex items-center justify-between text-xs p-3 rounded-xl border ${
                            isMe ? 'bg-emerald-50/70 border-emerald-200' : 'bg-slate-50/50 border-slate-100'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-7 h-7 shrink-0 rounded-full font-black flex items-center justify-center text-xs ${
                                student.rank === 1
                                  ? 'bg-amber-400 text-white shadow-sm'
                                  : student.rank === 2
                                  ? 'bg-slate-400 text-white'
                                  : student.rank === 3
                                  ? 'bg-amber-700 text-white'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {student.rank}
                            </span>
                            <span className={`truncate font-bold ${isMe ? 'text-emerald-700' : 'text-slate-700'}`}>
                              {student.name} {isMe && '(Bạn)'}
                            </span>
                          </div>
                          <span className="font-extrabold text-slate-700 shrink-0 ml-2">
                            {student.count} bài {student.rank === 1 ? '🥇' : student.rank === 2 ? '🥈' : student.rank === 3 ? '🥉' : ''}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'Ngữ pháp':
        if (!grammarSubMenu) {
          return (
            <div>
              <h2 className="text-xl font-black text-slate-800 mb-1">Ngữ pháp trọng tâm (Grammar)</h2>
              <p className="text-slate-500 text-xs md:text-sm mb-6">Chọn hình thức tiếp cận lý thuyết 13 chuyên đề ngữ pháp TOEIC.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 max-w-2xl">
                {GRAMMAR_SUBMENU.map((sub) => (
                  <button key={sub.key} onClick={() => setGrammarSubMenu(sub.key)} className="flex flex-col items-start gap-2 p-6 rounded-2xl border border-slate-200 bg-white shadow-sm hover:border-emerald-400 hover:shadow-md transition duration-200 text-left group">
                    <span className="text-3xl group-hover:scale-110 transition-transform">{sub.icon}</span>
                    <span className="font-bold text-slate-800 text-base mt-1">{sub.label}</span>
                    <span className="text-xs text-slate-400">13 chủ đề từ cơ bản đến nâng cao</span>
                  </button>
                ))}
              </div>
            </div>
          );
        } else {
          const subInfo = GRAMMAR_SUBMENU.find(s => s.key === grammarSubMenu);
          return (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <button onClick={() => setGrammarSubMenu(null)} className="text-xs font-bold text-slate-400 hover:text-emerald-600 transition">← Quay lại Ngữ pháp</button>
                <span className="text-xs text-slate-300">/</span>
                <span className="text-xs font-bold text-emerald-600">{subInfo?.label}</span>
              </div>
              <h2 className="text-xl font-black text-slate-800 mb-1">{subInfo?.icon} {subInfo?.label}</h2>
              <p className="text-slate-500 text-xs md:text-sm mb-4">Chọn chuyên đề bạn muốn xem bài giảng.</p>
              {renderGrammarTopicCards(grammarSubMenu)}
            </div>
          );
        }

      case 'Từ vựng':
        if (!vocabSubMenu) {
          return (
            <div>
              <h2 className="text-xl font-black text-slate-800 mb-1">Từ vựng TOEIC (Vocabulary)</h2>
              <p className="text-slate-500 text-xs md:text-sm mb-6">Chọn phương pháp học và trò chơi tương tác để ghi nhớ từ vựng.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {VOCAB_SUBMENU.map((sub) => (
                  <button key={sub.key} onClick={() => setVocabSubMenu(sub.key)} className="flex flex-col items-start gap-2 p-5 rounded-2xl border border-slate-200 bg-white shadow-sm hover:border-emerald-400 hover:shadow-md transition duration-200 text-left group">
                    <span className="text-2xl group-hover:scale-110 transition-transform">{sub.icon}</span>
                    <span className="font-bold text-slate-800 text-sm mt-1">{sub.label}</span>
                    <span className="text-xs text-slate-400">13 chủ đề thiết yếu</span>
                  </button>
                ))}
              </div>
            </div>
          );
        } else {
          const subInfo = VOCAB_SUBMENU.find(s => s.key === vocabSubMenu);
          return (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <button onClick={() => setVocabSubMenu(null)} className="text-xs font-bold text-slate-400 hover:text-emerald-600 transition">← Quay lại Từ vựng</button>
                <span className="text-xs text-slate-300">/</span>
                <span className="text-xs font-bold text-emerald-600">{subInfo?.label}</span>
              </div>
              <h2 className="text-xl font-black text-slate-800 mb-1">{subInfo?.icon} {subInfo?.label}</h2>
              <p className="text-slate-500 text-xs md:text-sm mb-4">Chọn chủ đề từ vựng để bắt đầu.</p>
              {renderVocabTopicCards(vocabSubMenu)}
            </div>
          );
        }

      case 'Bài tập':
        if (!exerciseSkill) {
          return (
            <div>
              <h2 className="text-xl font-black text-slate-800 mb-1">Luyện tập theo kỹ năng (Exercises)</h2>
              <p className="text-slate-500 text-xs md:text-sm mb-6">Rèn luyện chuyên sâu từng Part của bài thi TOEIC.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 max-w-2xl">
                {EXERCISE_SKILLS.map((skill) => (
                  <button key={skill.key} onClick={() => setExerciseSkill(skill.key)} className="flex flex-col items-start gap-2 p-6 rounded-2xl border border-slate-200 bg-white shadow-sm hover:border-emerald-400 hover:shadow-md transition duration-200 text-left group">
                    <span className="text-3xl group-hover:scale-110 transition-transform">{skill.icon}</span>
                    <span className="font-bold text-slate-800 text-base mt-1">{skill.label}</span>
                    <span className="text-xs text-slate-400">
                      {skill.key === 'listening' ? 'Nghe chép chính tả Part 1 - 4' : 'Trắc nghiệm Part 5 - 7 & Ngữ pháp'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        } else {
          const skillInfo = EXERCISE_SKILLS.find(s => s.key === exerciseSkill);
          return (
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <button onClick={() => { setExerciseSkill(null); setExercisePart(null); }} className="text-xs font-bold text-slate-400 hover:text-emerald-600 transition">← Quay lại Bài tập</button>
                <span className="text-xs text-slate-300">/</span>
                <button onClick={() => setExercisePart(null)} className="text-xs font-bold text-emerald-600 hover:underline">{skillInfo?.label}</button>
                {exercisePart === 'grammar_list' && (
                  <>
                    <span className="text-xs text-slate-300">/</span>
                    <span className="text-xs font-bold text-emerald-700">Luyện tập Ngữ pháp</span>
                  </>
                )}
              </div>
              <h2 className="text-xl font-black text-slate-800 mb-1">{skillInfo?.icon} {skillInfo?.label}</h2>
              <p className="text-slate-500 text-xs md:text-sm mb-4">Chọn phần luyện tập bạn muốn làm.</p>
              {exercisePart === 'grammar_list' ? renderGrammarExerciseCards() : renderExercisePartCards(exerciseSkill)}
            </div>
          );
        }

      case 'Luyện đề':
        if (!examBook) {
          return (
            <div>
              <h2 className="text-xl font-black text-slate-800 mb-1">Phòng thi thử chuẩn IIG (Full-Test)</h2>
              <p className="text-slate-500 text-xs md:text-sm mb-6">Chọn bộ đề thi thử gồm đầy đủ 200 câu Nghe & Đọc có giải thích chi tiết.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {EXAM_BOOKS.map((book) => (
                  <button key={book.key} onClick={() => setExamBook(book.key)} className="flex flex-col items-start gap-2 p-5 rounded-2xl border border-slate-200 bg-white shadow-sm hover:border-emerald-400 hover:shadow-md transition duration-200 text-left group">
                    <span className="text-3xl group-hover:scale-110 transition-transform">{book.icon}</span>
                    <span className="font-black text-slate-800 text-base mt-1">{book.label}</span>
                    <span className="text-xs text-slate-400">{book.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        } else {
          const bookInfo = EXAM_BOOKS.find(b => b.key === examBook);
          return (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <button onClick={() => setExamBook(null)} className="text-xs font-bold text-slate-400 hover:text-emerald-600 transition">← Quay lại Bộ đề</button>
                <span className="text-xs text-slate-300">/</span>
                <span className="text-xs font-bold text-emerald-600">{bookInfo?.label}</span>
              </div>
              <h2 className="text-xl font-black text-slate-800 mb-1">{bookInfo?.icon} Bộ đề {bookInfo?.label}</h2>
              <p className="text-slate-500 text-xs md:text-sm mb-4">Chọn đề khảo sát để vào phòng thi.</p>
              {renderExamTestCards(examBook)}
            </div>
          );
        }

      default:
        return null;
    }
  };

  return (
    <div className={`min-h-screen bg-slate-50 flex flex-col pb-16 md:pb-0 ${roboto.className}`}>
      {/* HEADER CỐ ĐỊNH */}
      <header className="h-14 bg-white border-b border-slate-200/80 px-4 md:px-6 flex items-center justify-between fixed top-0 left-0 right-0 z-40 shadow-xs">
        <div className="flex items-center gap-3">
          {/* Nút mở Drawer Menu trên Mobile */}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition"
            aria-label="Mở menu"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div
            onClick={() => handleMenuClick('Tổng quan')}
            className="flex items-center gap-2 cursor-pointer"
          >
            <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white font-black flex items-center justify-center text-sm shadow-sm">
              TB
            </span>
            <span className="text-slate-800 font-black text-base md:text-lg tracking-tight">
              TOEIC <span className="text-emerald-600">Thầy Băng</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span className="text-slate-700 text-xs font-bold">{isMounted ? currentUserId : 'Học viên'}</span>
          </div>
          <button
            onClick={handleLogout}
            className="bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 font-bold text-xs px-3.5 py-2 rounded-xl transition duration-200"
          >
            Đăng xuất
          </button>
        </div>
      </header>

      {/* DRAWER MENU CHO ĐIỆN THOẠI (MOBILE) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[80vw] bg-white h-full shadow-2xl flex flex-col p-5 z-10 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <span className="font-black text-slate-800 text-base">TOEIC <span className="text-emerald-600">Thầy Băng</span></span>
              <button onClick={() => setMobileMenuOpen(false)} className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center">✕</button>
            </div>
            <div className="flex flex-col gap-1.5">
              {MENU_CONFIG.map((item) => (
                <button
                  key={item.key}
                  onClick={() => handleMenuClick(item.key)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition ${
                    activeMenu === item.key
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>{item.icon}</span>
                  <span>{item.key}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-1 pt-14">
        {/* SIDEBAR DESKTOP */}
        <aside className="w-56 bg-white border-r border-slate-200/80 flex-col py-5 px-3 gap-1 fixed left-0 top-14 bottom-0 overflow-y-auto hidden md:flex">
          {MENU_CONFIG.map((item) => {
            const isActive = activeMenu === item.key;
            return (
              <div key={item.key}>
                <button
                  onClick={() => handleMenuClick(item.key)}
                  className={`text-left w-full px-3.5 py-2.5 rounded-xl text-xs font-bold transition duration-150 flex items-center gap-2.5 ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span className="text-base">{item.icon}</span>
                  <span>{item.key}</span>
                </button>

                {item.key === 'Ngữ pháp' && isActive && (
                  <div className="mt-1 ml-3 pl-2 border-l-2 border-emerald-100 flex flex-col gap-0.5">
                    {GRAMMAR_SUBMENU.map((sub) => (
                      <button
                        key={sub.key}
                        onClick={() => setGrammarSubMenu(sub.key)}
                        className={`text-left w-full px-3 py-2 rounded-lg text-xs transition flex items-center gap-1.5 ${
                          grammarSubMenu === sub.key ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        <span>{sub.icon}</span>
                        <span>{sub.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {item.key === 'Từ vựng' && isActive && (
                  <div className="mt-1 ml-3 pl-2 border-l-2 border-emerald-100 flex flex-col gap-0.5">
                    {VOCAB_SUBMENU.map((sub) => (
                      <button
                        key={sub.key}
                        onClick={() => setVocabSubMenu(sub.key)}
                        className={`text-left w-full px-3 py-2 rounded-lg text-xs transition flex items-center gap-1.5 ${
                          vocabSubMenu === sub.key ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        <span>{sub.icon}</span>
                        <span className="truncate">{sub.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {item.key === 'Bài tập' && isActive && (
                  <div className="mt-1 ml-3 pl-2 border-l-2 border-emerald-100 flex flex-col gap-0.5">
                    {EXERCISE_SKILLS.map((skill) => (
                      <div key={skill.key} className="flex flex-col">
                        <button
                          onClick={() => { setExerciseSkill(skill.key); setExercisePart(null); }}
                          className={`text-left w-full px-3 py-2 rounded-lg text-xs transition flex items-center gap-1.5 ${
                            exerciseSkill === skill.key ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-500 hover:bg-slate-50'
                          }`}
                        >
                          <span>{skill.icon}</span>
                          <span>{skill.label}</span>
                        </button>
                        {exerciseSkill === skill.key && (
                          <div className="mt-0.5 ml-3 pl-2 border-l border-slate-200 flex flex-col gap-0.5">
                            {EXERCISE_PARTS[skill.key].map((part) => (
                              <button
                                key={part.key}
                                onClick={() => { setExercisePart(part.key); handleExerciseNavigation(part.key); }}
                                className={`text-left w-full py-1.5 px-2 rounded-md text-[11px] transition line-clamp-1 ${
                                  exercisePart === part.key ? 'text-emerald-700 font-bold bg-emerald-50/50' : 'text-slate-400 hover:text-slate-700'
                                }`}
                              >
                                {part.key === 'grammar_list' ? 'Ngữ pháp (13 bài)' : `Part ${part.key.split('_p')[1]?.toUpperCase()}`}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {item.key === 'Luyện đề' && isActive && (
                  <div className="mt-1 ml-3 pl-2 border-l-2 border-emerald-100 flex flex-col gap-0.5">
                    {EXAM_BOOKS.map((book) => (
                      <button
                        key={book.key}
                        onClick={() => setExamBook(book.key)}
                        className={`text-left w-full px-3 py-2 rounded-lg text-xs transition flex items-center gap-1.5 ${
                          examBook === book.key ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        <span>{book.icon}</span>
                        <span>{book.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </aside>

        {/* MAIN CONTENT */}
        <main className="flex-1 p-4 md:p-8 ml-0 md:ml-56 w-full overflow-x-hidden">
          <div className="max-w-5xl mx-auto">
            {/* BREADCRUMB */}
            <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-slate-400 mb-4 font-bold">
              <span onClick={() => handleMenuClick('Tổng quan')} className="cursor-pointer hover:text-emerald-600">Trang chủ</span>
              <span>/</span>
              <span className="text-emerald-600">{activeMenu}</span>
              {grammarSubMenu && activeMenu === 'Ngữ pháp' && <><span>/</span><span>{GRAMMAR_SUBMENU.find(s => s.key === grammarSubMenu)?.label}</span></>}
              {vocabSubMenu && activeMenu === 'Từ vựng' && <><span>/</span><span>{VOCAB_SUBMENU.find(s => s.key === vocabSubMenu)?.label}</span></>}
              {exerciseSkill && activeMenu === 'Bài tập' && <><span>/</span><span>{EXERCISE_SKILLS.find(s => s.key === exerciseSkill)?.label}</span></>}
              {examBook && activeMenu === 'Luyện đề' && <><span>/</span><span>{EXAM_BOOKS.find(b => b.key === examBook)?.label}</span></>}
            </div>

            {renderContent()}
          </div>
        </main>
      </div>

      {/* BOTTOM NAVIGATION BAR CHO MOBILE */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around items-center py-1.5 z-40 shadow-lg">
        {MENU_CONFIG.map((item) => {
          const isActive = activeMenu === item.key;
          return (
            <button
              key={item.key}
              onClick={() => handleMenuClick(item.key)}
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition ${
                isActive ? 'text-emerald-600 font-black' : 'text-slate-400 font-medium'
              }`}
            >
              <span className="text-lg leading-none mb-1">{item.icon}</span>
              <span className="text-[10px]">{item.key}</span>
            </button>
          );
        })}
      </nav>

      {/* POPUPS */}
      {renderExamModePopup()}
      {renderHistoryModal()}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-4">
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <div key={n} className="h-40 rounded-2xl bg-white border border-slate-100 p-5 animate-pulse flex flex-col justify-between">
          <div className="space-y-2">
            <div className="h-4 w-20 bg-slate-100 rounded"></div>
            <div className="h-4 w-3/4 bg-slate-100 rounded"></div>
          </div>
          <div className="h-9 w-full bg-slate-100 rounded-xl"></div>
        </div>
      ))}
    </div>
  );
}