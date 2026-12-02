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

const TARGET_OPTIONS = ['600+', '750+', '850+', '990'];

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
  const [targetBand, setTargetBand] = useState('750+');

  // State cho Vòng quay nhiệm vụ ngẫu nhiên
  const [randomMission, setRandomMission] = useState(null);
  const [isSpinningMission, setIsSpinningMission] = useState(false);

  const [currentUserId, setCurrentUserId] = useState('');
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const storedId = localStorage.getItem('userId');
    const savedBand = localStorage.getItem('targetBand');
    if (savedBand) setTargetBand(savedBand);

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

  // Khởi tạo sẵn 1 nhiệm vụ ngẫu nhiên sau khi tải xong progress
  useEffect(() => {
    if (!loadingProgress && !randomMission) {
      pickRandomMission(false);
    }
  }, [loadingProgress]);

  const handleChangeTargetBand = (newBand) => {
    setTargetBand(newBand);
    if (typeof window !== 'undefined') {
      localStorage.setItem('targetBand', newBand);
    }
  };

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

  // --- CÁC HÀM ĐIỀU HƯỚNG ---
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

  const handleResumeFromKey = (progressKey) => {
    if (progressKey.startsWith('vocab_')) {
      const parts = progressKey.split('_');
      router.push(`/vocabulary?mode=${parts[1]}&topic=${parts[2]}&resume=true`);
    } else if (progressKey.startsWith('grammar_')) {
      const parts = progressKey.split('_');
      router.push(`/grammar?mode=${parts[1]}&topic=${parts[2]}&resume=true`);
    } else if (progressKey.startsWith('exercise_')) {
      const partKey = progressKey.replace('exercise_', '');
      router.push(`/exercise?part=${partKey}&resume=true`);
    } else if (progressKey.startsWith('exam_')) {
      const parts = progressKey.split('_');
      setSelectedTest({ bookKey: parts[1], testId: parts[3] });
    }
  };

  // --- VÒNG QUAY NHIỆM VỤ NGẪU NHIÊN (SMART RANDOM MISSION) ---
  const pickRandomMission = (withAnimation = true) => {
    const pool = [];

    // 1. Gom các bài Từ vựng chưa xong
    VOCAB_TOPICS.forEach((t) => {
      const modes = [
        { key: 'flashcard', label: 'Flashcards' },
        { key: 'quiz', label: 'Trắc nghiệm' },
        { key: 'invaders', label: 'Vượt chướng ngại vật' },
      ];
      modes.forEach((m) => {
        const id = `vocab_${m.key}_${t.id}`;
        if (userProgress[id]?.status !== 'completed') {
          pool.push({
            category: 'Từ vựng',
            badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
            icon: '🔤',
            title: `${m.label}: ${t.title}`,
            desc: `Chủ đề ${t.id} (${t.subtitle}) • +50 XP`,
            action: () => handleVocabTopicNavigation(m.key, t.id),
          });
        }
      });
    });

    // 2. Gom các bài Ngữ pháp sinh tồn chưa xong
    GRAMMAR_TOPICS.forEach((g) => {
      const id = `exercise_grammar_practice_${g.id}`;
      if (userProgress[id]?.status !== 'completed') {
        pool.push({
          category: 'Ngữ pháp Sinh tồn',
          badgeColor: 'bg-violet-500/20 text-violet-300 border-violet-400/30',
          icon: '⚡',
          title: `Chuyên đề ${g.id}: ${g.title}`,
          desc: `${g.subtitle} • Đấu trường thời gian +80 XP`,
          action: () => handleNavigation('grammar_practice', g.id),
        });
      }
    });

    // 3. Gom các bài Luyện Part chưa xong
    [...EXERCISE_PARTS.listening, ...EXERCISE_PARTS.reading]
      .filter((p) => p.key !== 'grammar_list')
      .forEach((p) => {
        const id = `exercise_${p.key}`;
        if (userProgress[id]?.status !== 'completed') {
          pool.push({
            category: 'Luyện kỹ năng',
            badgeColor: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
            icon: '🎧',
            title: p.label,
            desc: `${p.detail} • +80 XP`,
            action: () => handleExerciseNavigation(p.key),
          });
        }
      });

    if (pool.length === 0) {
      setRandomMission({
        category: 'Đỉnh cao',
        badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
        icon: '🏆',
        title: 'Chinh phục Full-Test ETS 2026',
        desc: 'Bạn đã hoàn thành hầu hết bài lẻ! Hãy thử sức đề 200 câu.',
        action: () => setSelectedTest({ bookKey: 'ets2026', testId: 1 }),
      });
      return;
    }

    if (withAnimation) {
      setIsSpinningMission(true);
      let ticks = 0;
      const interval = setInterval(() => {
        const temp = pool[Math.floor(Math.random() * pool.length)];
        setRandomMission(temp);
        ticks++;
        if (ticks >= 8) {
          clearInterval(interval);
          setIsSpinningMission(false);
        }
      }, 90);
    } else {
      setRandomMission(pool[Math.floor(Math.random() * pool.length)]);
    }
  };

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

  // --- TÍNH TOÁN CẤP BẬC, XP & LỘ TRÌNH 4 TRẠM ---
  const getStudentRankInfo = (completedCount, streak) => {
    const totalXP = completedCount * 65 + streak * 20;
    if (completedCount >= 30) {
      return {
        title: 'Huyền Thoại 990',
        badge: '👑',
        color: 'text-amber-300',
        ringColor: '#fbbf24',
        nextTarget: 50,
        xp: totalXP,
      };
    }
    if (completedCount >= 16) {
      return {
        title: 'Cao Thủ Vàng',
        badge: '🥇',
        color: 'text-yellow-300',
        ringColor: '#facc15',
        nextTarget: 30,
        xp: totalXP,
      };
    }
    if (completedCount >= 6) {
      return {
        title: 'Chiến Binh Bạc',
        badge: '⚔️',
        color: 'text-cyan-300',
        ringColor: '#38bdf8',
        nextTarget: 16,
        xp: totalXP,
      };
    }
    return {
      title: 'Tân Binh Khởi Hành',
      badge: '🌱',
      color: 'text-emerald-300',
      ringColor: '#34d399',
      nextTarget: 6,
      xp: totalXP,
    };
  };

  const renderContent = () => {
    switch (activeMenu) {
      case 'Tổng quan': {
        const entries = Object.entries(userProgress);
        const completedEntries = entries.filter(([_, p]) => p.status === 'completed');
        const totalCompleted = completedEntries.length;

        const vocabDone = completedEntries.filter(([k]) => k.startsWith('vocab_')).length;
        const grammarDone = completedEntries.filter(([k]) => k.startsWith('grammar_')).length;
        const exerciseDone = completedEntries.filter(([k]) => k.startsWith('exercise_')).length;
        const examDone = completedEntries.filter(([k]) => k.startsWith('exam_')).length;

        const rankInfo = getStudentRankInfo(totalCompleted, userStreak);
        const progressPct = Math.min(100, Math.round((totalCompleted / rankInfo.nextTarget) * 100));
        const circleRadius = 42;
        const circleCircumference = 2 * Math.PI * circleRadius;
        const strokeDashoffset = circleCircumference - (progressPct / 100) * circleCircumference;

        // 3 Nhiệm vụ hàng ngày (Daily Quests)
        const dailyQuests = [
          {
            id: 'streak',
            title: 'Điểm danh giữ lửa Streak hôm nay',
            reward: '+30 XP',
            done: userStreak >= 1,
            actionLabel: 'Đã nhận',
            onAction: null,
          },
          {
            id: 'vocab',
            title: 'Hoàn thành ít nhất 1 chủ đề Từ vựng',
            reward: '+50 XP',
            done: vocabDone >= 1,
            actionLabel: 'Học ngay →',
            onAction: () => handleMenuClick('Từ vựng'),
          },
          {
            id: 'skill',
            title: 'Chinh phục 1 bài Luyện Part hoặc Ngữ pháp',
            reward: '+80 XP',
            done: exerciseDone >= 1,
            actionLabel: 'Chiến luôn →',
            onAction: () => handleMenuClick('Bài tập'),
          },
        ];

        const dailyDoneCount = dailyQuests.filter((q) => q.done).length;
        const dailyXpEarned = dailyQuests.reduce((sum, q) => sum + (q.done ? parseInt(q.reward.replace(/\D/g, '')) : 0), 0);

        // Bản đồ 4 trạm chinh phục
        const roadmapStages = [
          {
            step: 'TRẠM 1',
            title: 'Từ vựng cốt lõi',
            icon: '🔤',
            done: vocabDone,
            total: 91,
            accent: 'border-emerald-200 bg-emerald-50/50 text-emerald-700',
            bar: 'bg-emerald-500',
            onClick: () => handleMenuClick('Từ vựng'),
          },
          {
            step: 'TRẠM 2',
            title: 'Ngữ pháp trọng tâm',
            icon: '📐',
            done: grammarDone,
            total: 26,
            accent: 'border-sky-200 bg-sky-50/50 text-sky-700',
            bar: 'bg-sky-500',
            onClick: () => handleMenuClick('Ngữ pháp'),
          },
          {
            step: 'TRẠM 3',
            title: 'Luyện phản xạ Part',
            icon: '✍️',
            done: exerciseDone,
            total: 20,
            accent: 'border-amber-200 bg-amber-50/50 text-amber-700',
            bar: 'bg-amber-500',
            onClick: () => handleMenuClick('Bài tập'),
          },
          {
            step: 'TRẠM 4',
            title: 'Đấu trường Full-Test',
            icon: '🎯',
            done: examDone,
            total: 50,
            accent: 'border-violet-200 bg-violet-50/50 text-violet-700',
            bar: 'bg-violet-500',
            onClick: () => handleMenuClick('Luyện đề'),
          },
        ];

        const inProgressLessons = entries.filter(([_, p]) => p.status === 'in_progress');
        const recentIncomplete = inProgressLessons[0];

        const top3 = leaderboardData.slice(0, 3);
        const restRanks = leaderboardData.slice(3, 5);

        return (
          <div className="flex flex-col gap-6">
            {/* 1. HERO COMMAND CENTER: VÒNG TRÒN MỤC TIÊU + CẤP BẬC RANK + XP */}
            <div className="bg-slate-900 rounded-3xl p-6 md:p-8 text-white relative overflow-hidden shadow-xl border border-slate-800">
              <div className="absolute -top-24 -right-20 w-80 h-80 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 left-10 w-72 h-72 rounded-full bg-cyan-500/15 blur-3xl pointer-events-none" />

              <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-6">
                {/* Cột trái Hero: Lời chào + Cấp bậc + Chọn Target Band */}
                <div className="flex-1 text-center lg:text-left">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-extrabold mb-3">
                    <span>{rankInfo.badge}</span>
                    <span className={rankInfo.color}>{rankInfo.title}</span>
                    <span className="text-slate-400">•</span>
                    <span className="text-amber-300">{rankInfo.xp} XP</span>
                  </div>

                  <h2 className="text-2xl md:text-3xl font-black tracking-tight">
                    Sẵn sàng bứt phá chưa, <span className="text-emerald-400">{isMounted && currentUserId ? currentUserId : 'Sĩ tử'}</span>? 🔥
                  </h2>
                  <p className="text-xs md:text-sm text-slate-300 mt-2 max-w-xl leading-relaxed">
                    Hoàn thành thêm <strong className="text-white">{Math.max(0, rankInfo.nextTarget - totalCompleted)} bài học</strong> nữa để thăng hạng tiếp theo. Duy trì chuỗi học mỗi ngày nhé!
                  </p>

                  {/* Thanh chọn nhanh Target Band */}
                  <div className="mt-5 flex flex-wrap items-center justify-center lg:justify-start gap-2">
                    <span className="text-[11px] font-bold text-slate-400 uppercase mr-1">🎯 Mục tiêu của bạn:</span>
                    {TARGET_OPTIONS.map((band) => (
                      <button
                        key={band}
                        onClick={() => handleChangeTargetBand(band)}
                        className={`px-3 py-1 rounded-xl text-xs font-black transition cursor-pointer ${
                          targetBand === band
                            ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/30 scale-105'
                            : 'bg-white/10 text-slate-300 hover:bg-white/20'
                        }`}
                      >
                        {band === '990' ? '990 👑' : band}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Cột phải Hero: Vòng tròn tiến độ mục tiêu (Circular Gauge) + Streak */}
                <div className="flex items-center gap-5 bg-white/5 border border-white/10 backdrop-blur-md p-4 sm:p-5 rounded-3xl shrink-0">
                  <div className="relative w-28 h-28 flex items-center justify-center">
                    <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                      <circle
                        cx="50"
                        cy="50"
                        r={circleRadius}
                        stroke="rgba(255,255,255,0.1)"
                        strokeWidth="9"
                        fill="transparent"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r={circleRadius}
                        stroke={rankInfo.ringColor}
                        strokeWidth="9"
                        strokeLinecap="round"
                        fill="transparent"
                        strokeDasharray={circleCircumference}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all duration-1000 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Target</span>
                      <span className="text-lg font-black text-white leading-tight">{targetBand}</span>
                      <span className="text-[10px] font-extrabold text-emerald-400">{progressPct}% Rank</span>
                    </div>
                  </div>

                  <div className="space-y-2.5 pr-1">
                    <div className="bg-amber-500/15 border border-amber-400/30 px-3.5 py-2 rounded-2xl">
                      <div className="text-[10px] font-bold text-amber-200 uppercase">Chuỗi Streak</div>
                      <div className="text-base font-black text-amber-400">🔥 {userStreak} ngày</div>
                    </div>
                    <div className="bg-emerald-500/15 border border-emerald-400/30 px-3.5 py-2 rounded-2xl">
                      <div className="text-[10px] font-bold text-emerald-200 uppercase">Đã chinh phục</div>
                      <div className="text-base font-black text-emerald-300">✅ {totalCompleted} bài</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. BẢN ĐỒ LỘ TRÌNH 4 TRẠM CHINH PHỤC (VISUAL ROADMAP) */}
            <div className="bg-white border border-slate-200/80 rounded-3xl p-5 md:p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">🗺️ Bản Đồ Lộ Trình 4 Chặng</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Bấm vào từng trạm để tiếp tục hành trình luyện thi</p>
                </div>
                <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">
                  Tổng hoàn thành: {totalCompleted} bài
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 relative">
                {roadmapStages.map((stage) => {
                  const stagePct = Math.min(100, Math.round((stage.done / stage.total) * 100));
                  return (
                    <button
                      key={stage.step}
                      onClick={stage.onClick}
                      className="text-left p-4 rounded-2xl border border-slate-200/90 bg-slate-50/40 hover:bg-white hover:border-emerald-400 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2.5">
                          <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${stage.accent}`}>
                            {stage.step}
                          </span>
                          <span className="text-2xl group-hover:scale-110 transition-transform">{stage.icon}</span>
                        </div>
                        <h4 className="font-black text-slate-800 text-sm group-hover:text-emerald-600 transition-colors">
                          {stage.title}
                        </h4>
                        <p className="text-[11px] text-slate-500 font-semibold mt-1">
                          Đã xong: <strong className="text-slate-800">{stage.done}</strong>/{stage.total} bài
                        </p>
                      </div>

                      <div className="mt-4">
                        <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${stage.bar}`}
                            style={{ width: `${Math.max(stagePct, stage.done > 0 ? 6 : 0)}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. KHU VỰC TƯƠNG TÁC: NHIỆM VỤ HÀNG NGÀY + VÒNG QUAY NGẪU NHIÊN + BỤC VINH QUANG */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* CỘT TRÁI (7 PHẦN): DAILY QUESTS + RANDOM MISSION + BÀI ĐANG LÀM DỞ */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                {/* NHIỆM VỤ HÀNG NGÀY (DAILY QUESTS) */}
                <div className="bg-white border border-slate-200/80 rounded-3xl p-5 md:p-6 shadow-sm">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">⚡ Nhiệm Vụ Hàng Ngày</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Hoàn thành đủ 3 nhiệm vụ để tích lũy tối đa XP</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-black text-amber-600 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
                        {dailyDoneCount}/3 • {dailyXpEarned}/160 XP
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {dailyQuests.map((quest) => (
                      <div
                        key={quest.id}
                        className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition ${
                          quest.done
                            ? 'bg-emerald-50/60 border-emerald-200'
                            : 'bg-slate-50/70 border-slate-200/80'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                              quest.done
                                ? 'bg-emerald-500 text-white'
                                : 'bg-white border-2 border-slate-300 text-slate-400'
                            }`}
                          >
                            {quest.done ? '✓' : '•'}
                          </span>
                          <div className="min-w-0">
                            <p className={`text-xs sm:text-sm font-bold truncate ${quest.done ? 'text-emerald-900 line-through opacity-80' : 'text-slate-800'}`}>
                              {quest.title}
                            </p>
                            <span className="text-[11px] font-extrabold text-amber-600">{quest.reward}</span>
                          </div>
                        </div>

                        {quest.done ? (
                          <span className="text-[11px] font-black text-emerald-600 bg-white px-2.5 py-1 rounded-lg border border-emerald-200 shrink-0">
                            Hoàn thành
                          </span>
                        ) : (
                          <button
                            onClick={quest.onAction}
                            className="text-xs font-black bg-slate-900 hover:bg-emerald-600 text-white px-3.5 py-2 rounded-xl transition shrink-0 cursor-pointer"
                          >
                            {quest.actionLabel}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* VÒNG QUAY THỬ THÁCH NGẪU NHIÊN (SMART RANDOM MISSION) */}
                <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 rounded-3xl p-5 md:p-6 text-white shadow-lg border border-slate-800 relative overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">🎲</span>
                      <h3 className="text-xs font-black uppercase tracking-wider text-emerald-300">
                        Chưa biết học gì? Quay Thử Thách Ngay!
                      </h3>
                    </div>
                    <button
                      onClick={() => pickRandomMission(true)}
                      disabled={isSpinningMission}
                      className="text-xs font-black bg-white/10 hover:bg-white/20 text-white px-3.5 py-1.5 rounded-xl border border-white/15 transition active:scale-95 cursor-pointer disabled:opacity-50"
                    >
                      {isSpinningMission ? 'Đang xáo bài...' : 'Quay nhiệm vụ khác ↻'}
                    </button>
                  </div>

                  {randomMission && (
                    <div
                      className={`mt-3 p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
                        isSpinningMission ? 'scale-[0.98] opacity-75' : 'scale-100 opacity-100'
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-2xl shrink-0">
                          {randomMission.icon}
                        </div>
                        <div>
                          <span className={`inline-block text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border mb-1 ${randomMission.badgeColor}`}>
                            {randomMission.category}
                          </span>
                          <h4 className="font-black text-sm sm:text-base text-white">{randomMission.title}</h4>
                          <p className="text-xs text-slate-300 mt-0.5">{randomMission.desc}</p>
                        </div>
                      </div>

                      <button
                        onClick={randomMission.action}
                        disabled={isSpinningMission}
                        className="shrink-0 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs px-5 py-3 rounded-xl shadow-md transition active:scale-95 cursor-pointer"
                      >
                        Chiến luôn →
                      </button>
                    </div>
                  )}
                </div>

                {/* NHẮC NHỞ BÀI ĐANG LÀM DỞ */}
                {recentIncomplete && (
                  <div className="p-4 sm:p-5 rounded-2xl border border-amber-200 bg-amber-50/60 flex flex-wrap justify-between items-center gap-4">
                    <div>
                      <span className="text-[10px] font-black bg-amber-200/80 text-amber-900 px-2.5 py-0.5 rounded-full uppercase">⏳ Đang làm dở</span>
                      <h4 className="font-extrabold text-slate-800 text-sm mt-1.5">{formatReadableTitle(recentIncomplete[0])}</h4>
                    </div>
                    <button
                      onClick={() => handleResumeFromKey(recentIncomplete[0])}
                      className="bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-sm transition cursor-pointer"
                    >
                      Làm tiếp ngay →
                    </button>
                  </div>
                )}
              </div>

              {/* CỘT PHẢI (5 PHẦN): BỤC VINH QUANG TOP 1-2-3 (PODIUM LEADERBOARD) */}
              <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-3xl p-5 md:p-6 shadow-sm flex flex-col justify-between h-fit">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">🏆 Bục Vinh Quang Lớp Học</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">Xếp hạng theo tổng số bài hoàn thành</p>
                    </div>
                    <span className="text-[10px] font-black text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full">
                      TOP 5
                    </span>
                  </div>

                  {leaderboardData.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">Đang cập nhật bảng xếp hạng...</p>
                  ) : (
                    <>
                      {/* PODIUM TOP 3 (Hạng 2 - Hạng 1 - Hạng 3) */}
                      <div className="grid grid-cols-3 gap-2 items-end pt-4 pb-5 px-1 border-b border-slate-100">
                        {/* TOP 2 */}
                        {top3[1] ? (
                          <div className="flex flex-col items-center text-center">
                            <span className="text-lg mb-1">🥈</span>
                            <div className="w-10 h-10 rounded-full bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center mb-1.5 border-2 border-slate-300">
                              {top3[1].name.slice(0, 2).toUpperCase()}
                            </div>
                            <span className={`text-[11px] font-bold truncate w-full px-1 ${top3[1].name === currentUserId ? 'text-emerald-600 font-black' : 'text-slate-700'}`}>
                              {top3[1].name}
                            </span>
                            <div className="w-full h-16 mt-2 rounded-t-xl bg-gradient-to-b from-slate-200 to-slate-100 border-t-2 border-slate-300 flex flex-col items-center justify-center">
                              <span className="text-xs font-black text-slate-700">#2</span>
                              <span className="text-[10px] font-bold text-slate-500">{top3[1].count} bài</span>
                            </div>
                          </div>
                        ) : <div />}

                        {/* TOP 1 */}
                        {top3[0] ? (
                          <div className="flex flex-col items-center text-center">
                            <span className="text-2xl mb-1 animate-bounce">👑</span>
                            <div className="w-12 h-12 rounded-full bg-amber-400 text-slate-950 font-black text-sm flex items-center justify-center mb-1.5 border-2 border-amber-200 shadow-md shadow-amber-400/30">
                              {top3[0].name.slice(0, 2).toUpperCase()}
                            </div>
                            <span className={`text-xs font-black truncate w-full px-1 ${top3[0].name === currentUserId ? 'text-emerald-600' : 'text-slate-900'}`}>
                              {top3[0].name}
                            </span>
                            <div className="w-full h-24 mt-2 rounded-t-xl bg-gradient-to-b from-amber-300 to-amber-100 border-t-2 border-amber-400 flex flex-col items-center justify-center shadow-inner">
                              <span className="text-sm font-black text-amber-900">#1</span>
                              <span className="text-[11px] font-extrabold text-amber-800">{top3[0].count} bài</span>
                            </div>
                          </div>
                        ) : <div />}

                        {/* TOP 3 */}
                        {top3[2] ? (
                          <div className="flex flex-col items-center text-center">
                            <span className="text-lg mb-1">🥉</span>
                            <div className="w-10 h-10 rounded-full bg-orange-100 text-orange-800 font-black text-xs flex items-center justify-center mb-1.5 border-2 border-orange-300">
                              {top3[2].name.slice(0, 2).toUpperCase()}
                            </div>
                            <span className={`text-[11px] font-bold truncate w-full px-1 ${top3[2].name === currentUserId ? 'text-emerald-600 font-black' : 'text-slate-700'}`}>
                              {top3[2].name}
                            </span>
                            <div className="w-full h-12 mt-2 rounded-t-xl bg-gradient-to-b from-orange-200 to-orange-50 border-t-2 border-orange-300 flex flex-col items-center justify-center">
                              <span className="text-xs font-black text-orange-800">#3</span>
                              <span className="text-[10px] font-bold text-orange-700">{top3[2].count} bài</span>
                            </div>
                          </div>
                        ) : <div />}
                      </div>

                      {/* DANH SÁCH HẠNG 4 & 5 */}
                      {restRanks.length > 0 && (
                        <div className="mt-4 space-y-2">
                          {restRanks.map((student) => {
                            const isMe = student.name === currentUserId;
                            return (
                              <div
                                key={student.rank}
                                className={`flex items-center justify-between text-xs p-3 rounded-xl border ${
                                  isMe ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-100'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 font-black flex items-center justify-center text-[11px] shrink-0">
                                    {student.rank}
                                  </span>
                                  <span className={`truncate font-bold ${isMe ? 'text-emerald-700' : 'text-slate-700'}`}>
                                    {student.name} {isMe && '(Bạn)'}
                                  </span>
                                </div>
                                <span className="font-extrabold text-slate-600 shrink-0">{student.count} bài</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 text-center">
                  <p className="text-[11px] text-slate-400 font-medium">
                    Mẹo: Mỗi bài tập hoàn thành được cộng <strong className="text-emerald-600">+65 XP</strong> vào bảng xếp hạng!
                  </p>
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
            className="bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 font-bold text-xs px-3.5 py-2 rounded-xl transition duration-200 cursor-pointer"
          >
            Đăng xuất
          </button>
        </div>
      </header>

      {/* DRAWER MENU CHO ĐIỆN THOẠI */}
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