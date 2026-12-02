'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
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
  {
    id: 1,
    title: 'Hợp đồng & Đàm phán',
    subtitle: 'Contracts',
    icon: '🤝',
    wordsCount: '40 từ',
    sampleWords: 'abide by • agreement • stipulation',
  },
  {
    id: 2,
    title: 'Marketing & Quảng cáo',
    subtitle: 'Marketing',
    icon: '📢',
    wordsCount: '40 từ',
    sampleWords: 'attract • campaign • consumer',
  },
  {
    id: 3,
    title: 'Phát triển doanh nghiệp',
    subtitle: 'Business',
    icon: '📈',
    wordsCount: '40 từ',
    sampleWords: 'expand • merge • strategy',
  },
  {
    id: 4,
    title: 'Hội nghị & Sự kiện',
    subtitle: 'Conferences',
    icon: '🎤',
    wordsCount: '40 từ',
    sampleWords: 'accommodate • agenda • venue',
  },
  {
    id: 5,
    title: 'Tuyển dụng & Nhân sự',
    subtitle: 'Employment',
    icon: '👔',
    wordsCount: '40 từ',
    sampleWords: 'applicant • candidate • resume',
  },
  {
    id: 6,
    title: 'Mua sắm & Đặt hàng',
    subtitle: 'Purchasing',
    icon: '🛒',
    wordsCount: '40 từ',
    sampleWords: 'invoice • merchandise • shipment',
  },
  {
    id: 7,
    title: 'Ngân hàng & Tài chính',
    subtitle: 'Banking',
    icon: '🏦',
    wordsCount: '40 từ',
    sampleWords: 'dividend • mortgage • transaction',
  },
  {
    id: 8,
    title: 'Kế toán & Thuế',
    subtitle: 'Accounting',
    icon: '🧾',
    wordsCount: '40 từ',
    sampleWords: 'audit • budget • reconcile',
  },
  {
    id: 9,
    title: 'Quản lý văn phòng',
    subtitle: 'Office Corporate',
    icon: '🏢',
    wordsCount: '40 từ',
    sampleWords: 'allocate • inventory • procedure',
  },
  {
    id: 10,
    title: 'Quản lý nhân viên',
    subtitle: 'Personnel',
    icon: '👥',
    wordsCount: '40 từ',
    sampleWords: 'appraisal • incentive • supervise',
  },
  {
    id: 11,
    title: 'Du lịch & Khách sạn',
    subtitle: 'Travel',
    icon: '✈️',
    wordsCount: '40 từ',
    sampleWords: 'itinerary • reservation • departure',
  },
  {
    id: 12,
    title: 'Giải trí & Ăn uống',
    subtitle: 'Entertainment',
    icon: '🍽️',
    wordsCount: '40 từ',
    sampleWords: 'banquet • cuisine • refreshment',
  },
  {
    id: 13,
    title: 'Sức khỏe & Y tế',
    subtitle: 'Health',
    icon: '🏥',
    wordsCount: '40 từ',
    sampleWords: 'diagnose • prescription • symptom',
  },
];

const VOCAB_SUBMENU = [
  { key: 'learn', label: 'Học từ vựng', icon: '📖', glowRgb: '16, 185, 129', desc: 'Học nghĩa, phiên âm & phát âm chuẩn' },
  { key: 'flashcard', label: 'Flashcards', icon: '🃏', glowRgb: '56, 189, 248', desc: 'Lật thẻ ghi nhớ chủ động 2 mặt' },
  { key: 'quiz', label: 'Trắc nghiệm từ vựng', icon: '✏️', glowRgb: '245, 158, 11', desc: 'Kiểm tra phản xạ chọn nghĩa nhanh' },
  { key: 'match', label: 'Tìm cặp', icon: '🔗', glowRgb: '20, 184, 166', desc: 'Ghép đôi từ tiếng Anh và nghĩa Việt' },
  { key: 'listen', label: 'Nghe từ vựng', icon: '🎧', glowRgb: '14, 165, 233', desc: 'Luyện tai nghe & nhận diện mặt chữ' },
  { key: 'typer', label: 'Đua tốc độ phản xạ', icon: '⚡', glowRgb: '249, 115, 22', desc: 'Gõ phím tốc độ cao trước khi hết giờ' },
  { key: 'invaders', label: 'Vượt chướng ngại vật', icon: '🚀', glowRgb: '167, 139, 250', desc: 'Bắn hạ từ vựng rơi xuống bảo vệ trạm' },
];

const GRAMMAR_STAGES = [
  {
    key: 'stage1',
    badge: 'CHẶNG 1 • NỀN TẢNG CỐT LÕI',
    title: 'Xây Gốc Từ Loại & Thì Động Từ',
    desc: 'Nắm vững cấu trúc từ và cách chia thì chuẩn xác — chiếm 40% số câu ngữ pháp Part 5.',
    accent: 'text-emerald-500 bg-emerald-500/15 border-emerald-400/30',
    glowRgb: '16, 185, 129',
    ids: [1, 2, 3, 4],
  },
  {
    key: 'stage2',
    badge: 'CHẶNG 2 • CẤU TRÚC CÂU NÂNG CAO',
    title: 'Biến Đổi Câu & Mệnh Đề Phức',
    desc: 'Làm chủ câu bị động, tường thuật, điều kiện và mệnh đề quan hệ rút gọn.',
    accent: 'text-sky-500 bg-sky-500/15 border-sky-400/30',
    glowRgb: '56, 189, 248',
    ids: [5, 6, 7, 8],
  },
  {
    key: 'stage3',
    badge: 'CHẶNG 3 • MẢNH GHÉP ĂN ĐIỂM',
    title: 'Liên Kết Câu & Bẫy Chuyên Sâu',
    desc: 'Xử lý gọn các câu bẫy giới từ, liên từ, hòa hợp chủ vị và cấu trúc so sánh.',
    accent: 'text-violet-500 bg-violet-500/15 border-violet-400/30',
    glowRgb: '167, 139, 250',
    ids: [9, 10, 11, 12, 13],
  },
];

const GRAMMAR_TOPICS = [
  {
    id: 1,
    title: 'Từ loại',
    subtitle: 'Parts of Speech',
    icon: '🧩',
    freq: '~7 câu/đề',
    formula: 'a/an/the + Adv + Adj + Noun',
  },
  {
    id: 2,
    title: 'Từ hạn định & Mạo từ',
    subtitle: 'Determiners & Articles',
    icon: '🏷️',
    freq: '~3 câu/đề',
    formula: 'Each / Every + N(ít) ≠ Many + N(nhiều)',
  },
  {
    id: 3,
    title: 'Các Thì',
    subtitle: 'Tenses',
    icon: '⏳',
    freq: '~4 câu/đề',
    formula: 'have/has + V3/ed (since, recently...)',
  },
  {
    id: 4,
    title: 'Đại từ',
    subtitle: 'Pronouns',
    icon: '🪪',
    freq: '~3 câu/đề',
    formula: 'Possessive Adj + N ≠ Possessive Pronoun',
  },
  {
    id: 5,
    title: 'Câu bị động',
    subtitle: 'Passive Voice',
    icon: '🔄',
    freq: '~4 câu/đề',
    formula: 'S(vật) + be + V3/ed (+ giới từ)',
  },
  {
    id: 6,
    title: 'Câu tường thuật',
    subtitle: 'Reported Speech',
    icon: '💬',
    freq: '~2 câu/đề',
    formula: 'inform/notify + O + that/to V',
  },
  {
    id: 7,
    title: 'Câu điều kiện',
    subtitle: 'Conditional Sentences',
    icon: '🔀',
    freq: '~2 câu/đề',
    formula: 'Should + S + V0, S + will + V0',
  },
  {
    id: 8,
    title: 'Mệnh đề quan hệ',
    subtitle: 'Relative Clauses',
    icon: '🔗',
    freq: '~3 câu/đề',
    formula: 'Who + V | Whom + S + V | Whose + N',
  },
  {
    id: 9,
    title: 'Giới từ',
    subtitle: 'Prepositions',
    icon: '🧭',
    freq: '~5 câu/đề',
    formula: 'prior to / in charge of + N / V-ing',
  },
  {
    id: 10,
    title: 'Liên từ',
    subtitle: 'Conjunctions',
    icon: '🌉',
    freq: '~5 câu/đề',
    formula: 'Although + S + V ≠ Despite + N/V-ing',
  },
  {
    id: 11,
    title: 'Cấu tạo câu',
    subtitle: 'Sentence Structures',
    icon: '🏗️',
    freq: '~3 câu/đề',
    formula: '1 câu đơn = 1 V chính • Song song A & B',
  },
  {
    id: 12,
    title: 'Hòa hợp chủ vị',
    subtitle: 'Subject-Verb Agreement',
    icon: '⚖️',
    freq: '~2 câu/đề',
    formula: 'The number of + N(nhiều) + V(ít)',
  },
  {
    id: 13,
    title: 'Các loại so sánh',
    subtitle: 'Comparisons',
    icon: '📊',
    freq: '~2 câu/đề',
    formula: 'much / far + more Adj / Adj-er + than',
  },
];

const EXERCISE_SKILLS = [
  {
    key: 'listening',
    label: 'Kỹ năng Nghe',
    subtitle: 'Listening Comprehension',
    icon: '🎧',
    watermark: 'P1-4',
    glowRgb: '56, 189, 248',
    badge: '495 ĐIỂM TỐI ĐA',
    highlight: 'Dictation • Nghe chép chính tả phản xạ từng câu',
    totalItems: 4,
  },
  {
    key: 'reading',
    label: 'Kỹ năng Đọc',
    subtitle: 'Reading Comprehension',
    icon: '📖',
    watermark: 'P5-7',
    glowRgb: '16, 185, 129',
    badge: '495 ĐIỂM TỐI ĐA',
    highlight: 'Part 5, 6, 7 & Trọn bộ 13 chuyên đề Ngữ pháp',
    totalItems: 16,
  },
];

const EXERCISE_PARTS = {
  listening: [
    {
      key: 'dictation_p1',
      code: 'PART 01',
      label: 'Nghe chép chính tả Part 1',
      detail: 'Hình ảnh (Photographs)',
      icon: '🖼️',
      format: '6 câu/đề • Nghe mô tả hành động & trạng thái',
      glowRgb: '56, 189, 248',
    },
    {
      key: 'dictation_p2',
      code: 'PART 02',
      label: 'Nghe chép chính tả Part 2',
      detail: 'Hỏi & Đáp (Question - Response)',
      icon: '🗣️',
      format: '25 câu/đề • Bắt từ để hỏi Wh- & bẫy đồng âm',
      glowRgb: '14, 165, 233',
    },
    {
      key: 'dictation_p3',
      code: 'PART 03',
      label: 'Nghe chép chính tả Part 3',
      detail: 'Hội thoại ngắn (Short Conversations)',
      icon: '👥',
      format: '39 câu/đề • Nghe nắm bắt ý chính & suy luận',
      glowRgb: '6, 182, 212',
    },
    {
      key: 'dictation_p4',
      code: 'PART 04',
      label: 'Nghe chép chính tả Part 4',
      detail: 'Bài nói ngắn (Short Talks)',
      icon: '🎙️',
      format: '30 câu/đề • Thông báo, bản tin & hướng dẫn',
      glowRgb: '99, 102, 241',
    },
  ],
  reading: [
    {
      key: 'test_p5',
      code: 'PART 05',
      label: 'Trắc nghiệm Part 5',
      detail: 'Câu chưa hoàn chỉnh (Incomplete Sentences)',
      icon: '✍️',
      format: '30 câu/đề • Tốc độ vàng 15–20 giây/câu',
      glowRgb: '16, 185, 129',
    },
    {
      key: 'test_p6',
      code: 'PART 06',
      label: 'Trắc nghiệm Part 6',
      detail: 'Hoàn thành đoạn văn (Text Completion)',
      icon: '📄',
      format: '16 câu/đề • Ngữ pháp & điền câu vào đoạn',
      glowRgb: '20, 184, 166',
    },
    {
      key: 'test_p7',
      code: 'PART 07',
      label: 'Trắc nghiệm Part 7',
      detail: 'Đọc hiểu đoạn văn (Reading Comprehension)',
      icon: '📰',
      format: '54 câu/đề • Đoạn đơn, đoạn kép & đoạn ba',
      glowRgb: '245, 158, 11',
    },
    {
      key: 'grammar_list',
      code: 'ARENA 13',
      label: 'Luyện tập Ngữ pháp',
      detail: 'Trọn bộ 13 chuyên đề trọng tâm',
      icon: '⚡',
      format: 'Đấu trường Sinh tồn • Luyện từng chủ điểm',
      glowRgb: '167, 139, 250',
    }
  ]
};

const EXAM_BOOKS = [
  {
    key: 'ets2023',
    label: 'ETS 2023',
    icon: '📚',
    level: 'Chuẩn IIG',
    glowRgb: '16, 185, 129',
    desc: 'Bộ đề chuẩn quốc tế 2023 — nền tảng làm quen cấu trúc thi thật.',
    highlight: '10 Full Tests • 2,000 câu hỏi có giải thích',
  },
  {
    key: 'ets2024',
    label: 'ETS 2024',
    icon: '📗',
    level: 'Cập nhật mới',
    glowRgb: '56, 189, 248',
    desc: 'Cập nhật xu hướng ra đề 2024 với giọng đọc đa quốc gia.',
    highlight: '10 Full Tests • Giọng Anh - Mỹ - Úc - Canada',
  },
  {
    key: 'ets2026',
    label: 'ETS 2026',
    icon: '📘',
    level: 'HOT • Sát thi thật',
    glowRgb: '251, 191, 36',
    desc: 'Bộ đề mới nhất sát đề thi thật IIG hiện hành — bắt buộc phải cày!',
    highlight: '10 Full Tests • Bám sát ma trận đề 2026',
  },
  {
    key: 'hacker2',
    label: 'Hacker 2',
    icon: '📙',
    level: 'Nâng cao 750+',
    glowRgb: '249, 115, 22',
    desc: 'Luyện kỹ năng né bẫy nâng cao và tăng tốc độ đọc hiểu Part 7.',
    highlight: '10 Full Tests • Paraphrase chuyên sâu',
  },
  {
    key: 'hacker3',
    label: 'Hacker 3',
    icon: '📕',
    level: 'Siêu khó 850+',
    glowRgb: '244, 63, 94',
    desc: 'Độ khó cao dành cho sĩ tử chinh phục cột mốc 850 – 990 TOEIC.',
    highlight: '10 Full Tests • Thử thách giới hạn điểm số',
  },
];

const MENU_CONFIG = [
  { key: 'Tổng quan', icon: '🏠', short: 'Home' },
  { key: 'Ngữ pháp', icon: '📐', short: 'Grammar' },
  { key: 'Từ vựng', icon: '🔤', short: 'Vocab' },
  { key: 'Bài tập', icon: '✍️', short: 'Practice' },
  { key: 'Luyện đề', icon: '🎯', short: 'Exams' },
];

const TARGET_OPTIONS = ['600+', '750+', '850+', '990'];

const BAND_AMBIENT_THEMES = {
  '600+': {
    rgb: '16, 185, 129',
    orb1: 'bg-emerald-400/25',
    orb2: 'bg-teal-400/20',
    spotlightDark: 'rgba(16, 185, 129, 0.14)',
    spotlightLight: 'rgba(16, 185, 129, 0.12)',
    ringBorder: 'border-emerald-400/30',
  },
  '750+': {
    rgb: '56, 189, 248',
    orb1: 'bg-cyan-400/25',
    orb2: 'bg-sky-500/20',
    spotlightDark: 'rgba(56, 189, 248, 0.14)',
    spotlightLight: 'rgba(14, 165, 233, 0.11)',
    ringBorder: 'border-cyan-400/30',
  },
  '850+': {
    rgb: '167, 139, 250',
    orb1: 'bg-violet-500/25',
    orb2: 'bg-fuchsia-500/20',
    spotlightDark: 'rgba(139, 92, 246, 0.16)',
    spotlightLight: 'rgba(139, 92, 246, 0.11)',
    ringBorder: 'border-violet-400/30',
  },
  '990': {
    rgb: '251, 191, 36',
    orb1: 'bg-amber-400/30',
    orb2: 'bg-orange-500/20',
    spotlightDark: 'rgba(251, 191, 36, 0.16)',
    spotlightLight: 'rgba(245, 158, 11, 0.13)',
    ringBorder: 'border-amber-400/40',
  },
};

const PARALLAX_ICONS = [
  { label: '990', pos: 'top-28 left-[22%]', depth: 24, size: 'text-2xl font-black' },
  { label: '🏆', pos: 'top-40 right-[10%]', depth: -30, size: 'text-3xl' },
  { label: '🎧', pos: 'top-[52%] left-[20%]', depth: -18, size: 'text-2xl' },
  { label: '⚡', pos: 'top-[58%] right-[8%]', depth: 28, size: 'text-3xl' },
  { label: 'A+', pos: 'bottom-28 left-[25%]', depth: 20, size: 'text-xl font-black' },
  { label: '🔥', pos: 'bottom-24 right-[16%]', depth: -24, size: 'text-2xl' },
  { label: 'ETS', pos: 'top-24 left-[58%]', depth: 16, size: 'text-sm font-black tracking-widest' },
];

// COMPONENT KHUNG THẺ 3D TILT DÙNG CHUNG CHO TOÀN BỘ HỆ THỐNG
function Interactive3DCard({
  children,
  glowRgb = '16, 185, 129',
  isHighlighted = false,
  darkMode = false,
  className = '',
  onClick,
}) {
  const cardRef = useRef(null);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glowX: 50, glowY: 50, hovered: false });

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const rotateX = ((y - centerY) / centerY) * -5;
    const rotateY = ((x - centerX) / centerX) * 5;
    const glowX = (x / rect.width) * 100;
    const glowY = (y / rect.height) * 100;

    setTilt({ rotateX, rotateY, glowX, glowY, hovered: true });
  };

  const handleMouseLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0, glowX: 50, glowY: 50, hovered: false });
  };

  return (
    <div
      ref={cardRef}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`,
        transition: tilt.hovered ? 'transform 0.1s ease-out' : 'transform 0.35s ease-out',
      }}
      className={`relative rounded-3xl border overflow-hidden shadow-md transition-colors duration-300 group ${
        isHighlighted
          ? darkMode
            ? 'bg-gradient-to-br from-slate-900/90 via-slate-900/80 to-emerald-950/40 border-emerald-400/50 shadow-emerald-500/10'
            : 'bg-gradient-to-br from-white via-emerald-50/40 to-teal-50/50 border-emerald-400/70 shadow-emerald-200/40'
          : darkMode
          ? 'bg-slate-900/75 border-white/10 hover:border-emerald-400/50 backdrop-blur-xl'
          : 'bg-white/90 border-slate-200/90 hover:border-emerald-400 backdrop-blur-md'
      } ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: tilt.hovered ? 1 : 0,
          background: `radial-gradient(280px circle at ${tilt.glowX}% ${tilt.glowY}%, rgba(${glowRgb}, 0.18), transparent 70%)`,
        }}
      />
      {children}
    </div>
  );
}

// COMPONENT THẺ BÀI KỸ NĂNG NGỮ PHÁP 3D
function GrammarSkillCard({
  topic,
  stageGlowRgb,
  darkMode,
  onOpenVideo,
  onOpenSlide,
  onOpenPractice,
}) {
  const masteryPct =
    (topic.videoStatus === 'completed' ? 30 : topic.videoStatus === 'in_progress' ? 10 : 0) +
    (topic.slideStatus === 'completed' ? 30 : topic.slideStatus === 'in_progress' ? 10 : 0) +
    (topic.practiceStatus === 'completed' ? 40 : topic.practiceStatus === 'in_progress' ? 15 : 0);

  const isMastered = masteryPct === 100;
  const formattedNum = String(topic.id).padStart(2, '0');

  return (
    <Interactive3DCard
      glowRgb={isMastered ? '251, 191, 36' : stageGlowRgb}
      isHighlighted={isMastered}
      darkMode={darkMode}
      className="p-5 flex flex-col justify-between gap-4"
    >
      <span
        className={`pointer-events-none absolute -right-2 -top-4 text-7xl font-black tracking-tighter select-none transition-transform duration-300 group-hover:scale-110 ${
          isMastered
            ? darkMode
              ? 'text-amber-400/[0.08]'
              : 'text-amber-500/[0.10]'
            : darkMode
            ? 'text-white/[0.04]'
            : 'text-slate-900/[0.045]'
        }`}
      >
        {formattedNum}
      </span>

      <div className="relative z-10">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl shadow-inner border shrink-0 transition-transform duration-300 group-hover:scale-110 ${
                isMastered
                  ? 'bg-amber-400/20 border-amber-400/40'
                  : darkMode
                  ? 'bg-white/5 border-white/10'
                  : 'bg-slate-100/90 border-slate-200/80'
              }`}
            >
              {topic.icon}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
                  MODULE {formattedNum}
                </span>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                    darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {topic.freq}
                </span>
              </div>
              <h4
                className={`font-black text-base mt-0.5 leading-snug ${
                  darkMode ? 'text-white' : 'text-slate-800'
                }`}
              >
                {topic.title}
              </h4>
              <p className={`text-xs font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {topic.subtitle}
              </p>
            </div>
          </div>

          {isMastered && (
            <span className="shrink-0 text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-400 border border-amber-400/40">
              👑 Mastered
            </span>
          )}
        </div>

        <div
          className={`mt-2 px-3 py-2 rounded-xl border font-mono text-[11px] font-bold flex items-center justify-between gap-2 ${
            darkMode
              ? 'bg-slate-950/70 border-white/10 text-emerald-300'
              : 'bg-slate-50 border-slate-200/80 text-emerald-700'
          }`}
        >
          <span className="truncate">{topic.formula}</span>
          <span className="text-[9px] uppercase tracking-wider opacity-60 shrink-0">Key</span>
        </div>

        <div className="mt-3.5">
          <div className="flex items-center justify-between text-[11px] font-extrabold mb-1">
            <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>Độ tinh thông</span>
            <span className={isMastered ? 'text-amber-400' : 'text-emerald-500'}>
              {masteryPct}%
            </span>
          </div>
          <div
            className={`w-full h-1.5 rounded-full overflow-hidden ${
              darkMode ? 'bg-white/10' : 'bg-slate-200/80'
            }`}
          >
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                isMastered
                  ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400'
                  : 'bg-gradient-to-r from-emerald-500 to-cyan-400'
              }`}
              style={{ width: `${Math.max(masteryPct, masteryPct > 0 ? 8 : 0)}%` }}
            />
          </div>
        </div>
      </div>

      <div
        className={`relative z-10 pt-3 border-t grid grid-cols-3 gap-2 ${
          darkMode ? 'border-white/10' : 'border-slate-100'
        }`}
      >
        <button
          onClick={onOpenVideo}
          className={`py-2 px-2 rounded-xl font-extrabold text-xs transition flex items-center justify-center gap-1 cursor-pointer ${
            topic.videoStatus === 'completed'
              ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-400/30 hover:bg-emerald-500 hover:text-slate-950'
              : darkMode
              ? 'bg-white/10 text-slate-100 hover:bg-emerald-500 hover:text-slate-950'
              : 'bg-slate-100 text-slate-700 hover:bg-emerald-600 hover:text-white'
          }`}
        >
          <span>{topic.videoStatus === 'completed' ? '✓' : '📺'}</span>
          <span>Video</span>
        </button>

        <button
          onClick={onOpenSlide}
          className={`py-2 px-2 rounded-xl font-extrabold text-xs transition flex items-center justify-center gap-1 cursor-pointer ${
            topic.slideStatus === 'completed'
              ? 'bg-sky-500/15 text-sky-400 border border-sky-400/30 hover:bg-sky-500 hover:text-slate-950'
              : darkMode
              ? 'bg-white/10 text-slate-100 hover:bg-sky-500 hover:text-slate-950'
              : 'bg-slate-100 text-slate-700 hover:bg-sky-600 hover:text-white'
          }`}
        >
          <span>{topic.slideStatus === 'completed' ? '✓' : '📊'}</span>
          <span>Slide</span>
        </button>

        <button
          onClick={onOpenPractice}
          className={`py-2 px-2 rounded-xl font-black text-xs shadow-xs transition flex items-center justify-center gap-1 cursor-pointer ${
            topic.practiceStatus === 'completed'
              ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 hover:brightness-110'
              : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:brightness-110'
          }`}
        >
          <span>{topic.practiceStatus === 'completed' ? '✓' : '⚡'}</span>
          <span>Sinh tồn</span>
        </button>
      </div>
    </Interactive3DCard>
  );
}

// COMPONENT THẺ CHỦ ĐỀ TỪ VỰNG 3D
function VocabTopicDeckCard({
  topic,
  modeInfo,
  darkMode,
  onStart,
  onResume,
  onRestart,
  onViewResult,
}) {
  const isCompleted = topic.status === 'completed';
  const isInProgress = topic.status === 'in_progress';

  const scorePct = useMemo(() => {
    if (isCompleted) {
      const s = topic.progressData?.score;
      const t = topic.progressData?.totalQuestions;
      if (s !== undefined && t && t > 0) {
        return Math.min(100, Math.round((s / t) * 100));
      }
      return 100;
    }
    if (isInProgress) return 45;
    return 0;
  }, [isCompleted, isInProgress, topic.progressData]);

  const formattedNum = String(topic.id).padStart(2, '0');
  const glowRgb = modeInfo?.glowRgb || '16, 185, 129';

  return (
    <Interactive3DCard
      glowRgb={glowRgb}
      isHighlighted={isCompleted}
      darkMode={darkMode}
      className="p-5 flex flex-col justify-between gap-4"
    >
      <span
        className={`pointer-events-none absolute -right-2 -top-4 text-7xl font-black tracking-tighter select-none transition-transform duration-300 group-hover:scale-110 ${
          isCompleted
            ? darkMode
              ? 'text-emerald-400/[0.08]'
              : 'text-emerald-500/[0.10]'
            : darkMode
            ? 'text-white/[0.04]'
            : 'text-slate-900/[0.045]'
        }`}
      >
        {formattedNum}
      </span>

      <div className="relative z-10">
        <div className="flex items-start justify-between gap-2.5 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl shadow-inner border shrink-0 transition-transform duration-300 group-hover:scale-110 ${
                isCompleted
                  ? 'bg-emerald-500/20 border-emerald-400/40'
                  : isInProgress
                  ? 'bg-amber-500/15 border-amber-400/30'
                  : darkMode
                  ? 'bg-white/5 border-white/10'
                  : 'bg-slate-100/90 border-slate-200/80'
              }`}
            >
              {topic.icon}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
                  DECK {formattedNum}
                </span>
                <span
                  className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md ${
                    darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {topic.wordsCount}
                </span>
              </div>
              <h4
                className={`font-black text-sm sm:text-base mt-0.5 truncate ${
                  darkMode ? 'text-white' : 'text-slate-800'
                }`}
              >
                {topic.title}
              </h4>
              <p className={`text-xs font-medium truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {topic.subtitle}
              </p>
            </div>
          </div>

          {isCompleted && (
            <span className="shrink-0 text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-400/40">
              ✓ Done
            </span>
          )}
          {isInProgress && (
            <span className="shrink-0 text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/40 animate-pulse">
              ⏳ Dở
            </span>
          )}
        </div>

        <div
          className={`mt-2 px-3 py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-between gap-2 ${
            darkMode
              ? 'bg-slate-950/70 border-white/10 text-cyan-300/90'
              : 'bg-slate-50 border-slate-200/80 text-slate-600'
          }`}
        >
          <span className="truncate">{topic.sampleWords}</span>
          <span className="text-[9px] font-black uppercase tracking-wider opacity-50 shrink-0">Words</span>
        </div>

        <div className="mt-3.5">
          <div className="flex items-center justify-between text-[11px] font-extrabold mb-1">
            <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
              {isCompleted ? 'Độ chính xác' : isInProgress ? 'Tiến trình' : 'Trạng thái'}
            </span>
            <span
              className={
                isCompleted
                  ? 'text-emerald-500'
                  : isInProgress
                  ? 'text-amber-400'
                  : darkMode
                  ? 'text-slate-500'
                  : 'text-slate-400'
              }
            >
              {isCompleted ? `${scorePct}%` : isInProgress ? 'Đang học...' : 'Sẵn sàng'}
            </span>
          </div>
          <div
            className={`w-full h-1.5 rounded-full overflow-hidden ${
              darkMode ? 'bg-white/10' : 'bg-slate-200/80'
            }`}
          >
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                isCompleted
                  ? 'bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400'
                  : isInProgress
                  ? 'bg-amber-400'
                  : 'bg-transparent'
              }`}
              style={{ width: `${scorePct}%` }}
            />
          </div>
        </div>
      </div>

      <div
        className={`relative z-10 pt-3 border-t ${
          darkMode ? 'border-white/10' : 'border-slate-100'
        }`}
      >
        {topic.status === 'not_started' && (
          <button
            onClick={onStart}
            className="w-full py-2.5 px-3 rounded-xl font-black text-xs bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 shadow-xs transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{modeInfo?.icon || '🚀'}</span>
            <span>Bắt đầu ngay</span>
          </button>
        )}

        {topic.status === 'in_progress' && (
          <div className="flex gap-2">
            <button
              onClick={onResume}
              className="flex-1 py-2.5 px-2 rounded-xl font-black text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 transition active:scale-95 cursor-pointer"
            >
              Tiếp tục →
            </button>
            <button
              onClick={onRestart}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs transition cursor-pointer ${
                darkMode
                  ? 'bg-white/10 text-slate-200 hover:bg-white/20'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Làm lại
            </button>
          </div>
        )}

        {topic.status === 'completed' && (
          <div className="flex gap-2">
            <button
              onClick={onViewResult}
              className={`flex-1 py-2.5 px-2 rounded-xl font-extrabold text-xs border transition cursor-pointer ${
                darkMode
                  ? 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/15'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              📊 Kết quả
            </button>
            <button
              onClick={onRestart}
              className="flex-1 py-2.5 px-2 rounded-xl font-black text-xs bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 transition active:scale-95 cursor-pointer"
            >
              🔄 Ôn lại
            </button>
          </div>
        )}
      </div>
    </Interactive3DCard>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [activeMenu, setActiveMenu] = useState('Tổng quan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef(null);
  const searchContainerRef = useRef(null);

  const [vocabSubMenu, setVocabSubMenu] = useState(null);
  const [vocabFilter, setVocabFilter] = useState('all');
  const [grammarFilter, setGrammarFilter] = useState('all');
  const [exerciseSkill, setExerciseSkill] = useState(null);
  const [exercisePart, setExercisePart] = useState(null);
  const [examBook, setExamBook] = useState(null);
  const [examFilter, setExamFilter] = useState('all');

  const [selectedTest, setSelectedTest] = useState(null);
  const [historyModalData, setHistoryModalData] = useState(null);

  const [userProgress, setUserProgress] = useState({});
  const [loadingProgress, setLoadingProgress] = useState(true);
  const [userStreak, setUserStreak] = useState(1);
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [targetBand, setTargetBand] = useState('750+');

  const [darkMode, setDarkMode] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 500, y: 300, normX: 0, normY: 0 });

  const laserCanvasRef = useRef(null);
  const trailPointsRef = useRef([]);
  const ripplesRef = useRef([]);
  const sparksRef = useRef([]);
  const pointerRef = useRef({ x: -1000, y: -1000 });
  const themeRgbRef = useRef('56, 189, 248');
  const darkModeRef = useRef(false);

  const [randomMission, setRandomMission] = useState(null);
  const [isSpinningMission, setIsSpinningMission] = useState(false);

  const [currentUserId, setCurrentUserId] = useState('');
  const [isMounted, setIsMounted] = useState(false);

  const ambientTheme = BAND_AMBIENT_THEMES[targetBand] || BAND_AMBIENT_THEMES['750+'];

  useEffect(() => {
    themeRgbRef.current = ambientTheme.rgb;
  }, [ambientTheme]);

  useEffect(() => {
    darkModeRef.current = darkMode;
  }, [darkMode]);

  useEffect(() => {
    setIsMounted(true);
    const storedId = localStorage.getItem('userId');
    const savedBand = localStorage.getItem('targetBand');
    const savedTheme = localStorage.getItem('homeDarkMode');
    const savedCollapse = localStorage.getItem('sidebarCollapsed');
    if (savedBand) setTargetBand(savedBand);
    if (savedTheme === 'true') setDarkMode(true);
    if (savedCollapse === 'true') setSidebarCollapsed(true);

    if (!storedId) {
      router.push('/');
    } else {
      setCurrentUserId(storedId);
    }
  }, [router]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 50);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // ENGINE CANVAS: DẢI LASER ĐUỔI CHUỘT + SÓNG XUNG KÍCH CLICK + HẠT NĂNG LƯỢNG NỀN
  useEffect(() => {
    const canvas = laserCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;
    let width = 0;
    let height = 0;
    let ambientParticles = [];

    const initParticles = () => {
      const count = Math.min(45, Math.floor((width * height) / 28000));
      ambientParticles = Array.from({ length: Math.max(18, count) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        size: Math.random() * 2 + 1,
      }));
    };

    const handleResize = () => {
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles();
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    const renderLoop = () => {
      ctx.clearRect(0, 0, width, height);
      const rgb = themeRgbRef.current;
      const isDark = darkModeRef.current;
      const now = performance.now();

      const px = pointerRef.current.x;
      const py = pointerRef.current.y;

      for (let i = 0; i < ambientParticles.length; i++) {
        const p = ambientParticles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        const dx = p.x - px;
        const dy = p.y - py;
        const dist = Math.sqrt(dx * dx + dy * dy);
        let boost = 0;

        if (dist < 130 && dist > 0) {
          boost = 1 - dist / 130;
          p.x += (dx / dist) * boost * 1.4;
          p.y += (dy / dist) * boost * 1.4;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + boost * 1.8, 0, Math.PI * 2);
        const baseAlpha = isDark ? 0.25 : 0.18;
        ctx.fillStyle = `rgba(${rgb}, ${baseAlpha + boost * 0.55})`;
        ctx.fill();
      }

      trailPointsRef.current = trailPointsRef.current.filter((pt) => now - pt.time < 320);
      const pts = trailPointsRef.current;

      if (pts.length > 1) {
        for (let i = 1; i < pts.length; i++) {
          const p1 = pts[i - 1];
          const p2 = pts[i];
          const ageRatio = 1 - (now - p2.time) / 320;
          if (ageRatio <= 0) continue;

          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = `rgba(${rgb}, ${ageRatio * (isDark ? 0.45 : 0.35)})`;
          ctx.lineWidth = ageRatio * 10;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = isDark
            ? `rgba(255, 255, 255, ${ageRatio * 0.85})`
            : `rgba(${rgb}, ${ageRatio * 0.9})`;
          ctx.lineWidth = ageRatio * 2.6;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        const head = pts[pts.length - 1];
        const glowGrad = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 18);
        glowGrad.addColorStop(0, `rgba(${rgb}, 0.8)`);
        glowGrad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      ripplesRef.current = ripplesRef.current.filter((r) => now - r.start < 650);
      ripplesRef.current.forEach((r) => {
        const progress = (now - r.start) / 650;
        const radius = 8 + progress * 75;
        const alpha = (1 - progress) * (isDark ? 0.65 : 0.45);

        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
        ctx.lineWidth = (1 - progress) * 3;
        ctx.stroke();
      });

      sparksRef.current = sparksRef.current.filter((s) => now - s.start < 450);
      sparksRef.current.forEach((s) => {
        const progress = (now - s.start) / 450;
        s.x += s.vx;
        s.y += s.vy;
        const alpha = 1 - progress;

        ctx.beginPath();
        ctx.arc(s.x, s.y, (1 - progress) * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
        ctx.fill();
      });

      animId = requestAnimationFrame(renderLoop);
    };

    renderLoop();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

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

  useEffect(() => {
    if (!loadingProgress && !randomMission) {
      pickRandomMission(false);
    }
  }, [loadingProgress]);

  const handleToggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('homeDarkMode', String(next));
    }
  };

  const handleToggleSidebarCollapse = () => {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('sidebarCollapsed', String(next));
    }
  };

  const handleChangeTargetBand = (newBand) => {
    setTargetBand(newBand);
    if (typeof window !== 'undefined') {
      localStorage.setItem('targetBand', newBand);
    }
  };

  const handleGlobalMouseMove = (e) => {
    const { clientX, clientY } = e;
    const normX = (clientX / window.innerWidth - 0.5) * 2;
    const normY = (clientY / window.innerHeight - 0.5) * 2;
    setMousePos({ x: clientX, y: clientY, normX, normY });

    pointerRef.current = { x: clientX, y: clientY };
    trailPointsRef.current.push({ x: clientX, y: clientY, time: performance.now() });
    if (trailPointsRef.current.length > 28) {
      trailPointsRef.current.shift();
    }
  };

  const handleGlobalClick = (e) => {
    const { clientX, clientY } = e;
    const now = performance.now();
    ripplesRef.current.push({ x: clientX, y: clientY, start: now });

    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const speed = 1.8 + Math.random() * 2.5;
      sparksRef.current.push({
        x: clientX,
        y: clientY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        start: now,
      });
    }
  };

  const handleLogout = () => {
    if (typeof window !== 'undefined') localStorage.removeItem('userId');
    router.push('/');
  };

  const handleMenuClick = (item) => {
    setActiveMenu(item);
    setMobileMenuOpen(false);
    if (item !== 'Từ vựng') {
      setVocabSubMenu(null);
      setVocabFilter('all');
    }
    if (item !== 'Bài tập') {
      setExerciseSkill(null);
      setExercisePart(null);
    }
    if (item !== 'Luyện đề') {
      setExamBook(null);
      setExamFilter('all');
    }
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

  const searchableItems = useMemo(() => {
    const list = [];

    GRAMMAR_TOPICS.forEach((g) => {
      list.push({
        id: `g_${g.id}`,
        tag: 'Ngữ pháp',
        icon: g.icon,
        title: `Bài ${g.id}: ${g.title}`,
        sub: `${g.subtitle} • ${g.formula}`,
        onSelect: () => handleGrammarTopicNavigation('video', g.id),
      });
    });

    VOCAB_TOPICS.forEach((v) => {
      list.push({
        id: `v_${v.id}`,
        tag: 'Từ vựng',
        icon: v.icon,
        title: `Topic ${v.id}: ${v.title}`,
        sub: `${v.subtitle} • ${v.sampleWords}`,
        onSelect: () => handleVocabTopicNavigation('learn', v.id),
      });
    });

    [...EXERCISE_PARTS.listening, ...EXERCISE_PARTS.reading]
      .filter((p) => p.key !== 'grammar_list')
      .forEach((p) => {
        list.push({
          id: `ex_${p.key}`,
          tag: 'Bài tập',
          icon: p.icon,
          title: p.label,
          sub: p.detail,
          onSelect: () => handleExerciseNavigation(p.key),
        });
      });

    EXAM_BOOKS.forEach((b) => {
      list.push({
        id: `book_${b.key}`,
        tag: 'Bộ đề',
        icon: b.icon,
        title: `Bộ đề ${b.label}`,
        sub: b.desc,
        onSelect: () => {
          setActiveMenu('Luyện đề');
          setExamBook(b.key);
          setExamFilter('all');
        },
      });
    });

    return list;
  }, []);

  const filteredSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return searchableItems.slice(0, 6);
    return searchableItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.sub.toLowerCase().includes(q) ||
          item.tag.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [searchQuery, searchableItems]);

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

  const pickRandomMission = (withAnimation = true) => {
    const pool = [];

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
            icon: t.icon,
            title: `${m.label}: ${t.title}`,
            desc: `Chủ đề ${t.id} (${t.subtitle}) • +50 XP`,
            action: () => handleVocabTopicNavigation(m.key, t.id),
          });
        }
      });
    });

    GRAMMAR_TOPICS.forEach((g) => {
      const id = `exercise_grammar_practice_${g.id}`;
      if (userProgress[id]?.status !== 'completed') {
        pool.push({
          category: 'Ngữ pháp Sinh tồn',
          badgeColor: 'bg-violet-500/20 text-violet-300 border-violet-400/30',
          icon: g.icon,
          title: `Chuyên đề ${g.id}: ${g.title}`,
          desc: `${g.subtitle} • Đấu trường thời gian +80 XP`,
          action: () => handleNavigation('grammar_practice', g.id),
        });
      }
    });

    [...EXERCISE_PARTS.listening, ...EXERCISE_PARTS.reading]
      .filter((p) => p.key !== 'grammar_list')
      .forEach((p) => {
        const id = `exercise_${p.key}`;
        if (userProgress[id]?.status !== 'completed') {
          pool.push({
            category: 'Luyện kỹ năng',
            badgeColor: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
            icon: p.icon,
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
      if (status === 'not_started') return <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-500'}`}><span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>Chưa thi</span>;
      if (status === 'in_progress') return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-500 border border-sky-400/30"><span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse"></span>Đang thi dở</span>;
      if (status === 'completed') return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-400/30"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Đã thi xong</span>;
    } else {
      if (status === 'not_started') return <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-500'}`}><span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>Chưa học</span>;
      if (status === 'in_progress') return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-500 border border-amber-400/30"><span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>Đang làm dở</span>;
      if (status === 'completed') return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-400/30"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Đã hoàn thành</span>;
    }
    return null;
  };

  const cardSurface = darkMode
    ? 'bg-slate-900/75 border-white/10 text-slate-100 backdrop-blur-xl hover:border-emerald-400/60'
    : 'bg-white/85 border-slate-200/80 text-slate-800 backdrop-blur-md hover:border-emerald-400';

  const subTextClass = darkMode ? 'text-slate-400' : 'text-slate-500';
  const headingTextClass = darkMode ? 'text-white' : 'text-slate-800';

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

  const totalCompletedGlobal = useMemo(
    () => Object.values(userProgress).filter((p) => p.status === 'completed').length,
    [userProgress]
  );
  const globalRankInfo = useMemo(
    () => getStudentRankInfo(totalCompletedGlobal, userStreak),
    [totalCompletedGlobal, userStreak]
  );
  const globalRankPct = Math.min(100, Math.round((totalCompletedGlobal / globalRankInfo.nextTarget) * 100));

  // --- POPUP CHỌN CHẾ ĐỘ THI ---
  const renderExamModePopup = () => {
    if (!selectedTest) return null;

    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
        <div className={`rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl relative border ${darkMode ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-100 text-slate-800'}`}>
          <button onClick={() => setSelectedTest(null)} className={`absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full transition ${darkMode ? 'bg-white/10 text-slate-300 hover:bg-white/20' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>✕</button>
          <div className="text-center mb-6">
            <span className="inline-flex items-center justify-center w-14 h-14 bg-emerald-500/15 text-emerald-500 rounded-2xl text-2xl mb-3 shadow-inner">🎯</span>
            <h3 className="text-xl font-black">Chọn chế độ phòng thi</h3>
            <p className="text-xs text-emerald-500 mt-1 uppercase font-extrabold tracking-widest">{selectedTest.bookKey} • TEST {selectedTest.testId}</p>
          </div>
          <div className="flex flex-col gap-3.5">
            <button
              onClick={() => handleExamNavigation(selectedTest.bookKey, selectedTest.testId, 'full')}
              className={`text-left p-4 rounded-2xl border-2 transition group cursor-pointer ${darkMode ? 'border-rose-500/30 bg-white/5 hover:border-rose-400 hover:bg-rose-500/10' : 'border-rose-100 hover:border-rose-400 bg-white hover:bg-rose-50/50'}`}
            >
              <div className="flex items-center gap-3 mb-1">
                <span className="text-xl group-hover:scale-110 transition-transform">🔥</span>
                <span className="font-bold">Thi Thật (Full Test - 120 phút)</span>
              </div>
              <p className={`text-xs pl-8 leading-relaxed ${subTextClass}`}>Mô phỏng áp lực phòng thi chuẩn IIG. Đếm ngược 120 phút liên tục.</p>
            </button>
            <button
              onClick={() => handleExamNavigation(selectedTest.bookKey, selectedTest.testId, 'practice')}
              className={`text-left p-4 rounded-2xl border-2 transition group cursor-pointer ${darkMode ? 'border-emerald-500/30 bg-white/5 hover:border-emerald-400 hover:bg-emerald-500/10' : 'border-emerald-100 hover:border-emerald-400 bg-white hover:bg-emerald-50/50'}`}
            >
              <div className="flex items-center gap-3 mb-1">
                <span className="text-xl group-hover:scale-110 transition-transform">🌱</span>
                <span className="font-bold">Luyện Tập Tự Do (Practice)</span>
              </div>
              <p className={`text-xs pl-8 leading-relaxed ${subTextClass}`}>Tự do chọn từng Part muốn giải và xem đáp án, giải thích chi tiết.</p>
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
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
        <div className={`rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl relative border ${darkMode ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-100 text-slate-800'}`}>
          <button onClick={() => setHistoryModalData(null)} className={`absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full transition ${darkMode ? 'bg-white/10 text-slate-300 hover:bg-white/20' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>✕</button>
          <div className="text-center mb-5">
            <span className="inline-flex items-center justify-center w-14 h-14 bg-emerald-500/15 text-emerald-500 rounded-2xl text-2xl mb-3">📊</span>
            <h3 className="text-lg font-black">{historyModalData.title}</h3>
            <p className={`text-xs font-semibold mt-0.5 ${subTextClass}`}>{historyModalData.subtitle}</p>
          </div>

          <div className={`rounded-2xl p-5 border mb-6 space-y-3 ${darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-100'}`}>
            <div className="flex justify-between items-center">
              <span className={`text-xs font-bold uppercase ${subTextClass}`}>Kết quả đạt được</span>
              <span className="text-lg font-black text-emerald-500">{historyModalData.score} / {historyModalData.totalQuestions}</span>
            </div>
            <div className={`w-full h-2.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
              <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }}></div>
            </div>
            <div className={`flex justify-between items-center text-xs pt-1 ${subTextClass}`}>
              <span>Độ chính xác: <strong className={headingTextClass}>{pct}%</strong></span>
              {historyModalData.updatedAt && (
                <span>Lần cuối: <strong className={headingTextClass}>{new Date(historyModalData.updatedAt).toLocaleDateString('vi-VN')}</strong></span>
              )}
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={() => setHistoryModalData(null)} className={`flex-1 py-3 rounded-xl font-bold text-xs transition ${darkMode ? 'bg-white/10 text-slate-300 hover:bg-white/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>Đóng</button>
            <button
              onClick={() => {
                const retryFn = historyModalData.onRetry;
                setHistoryModalData(null);
                retryFn();
              }}
              className="flex-1 py-3 rounded-xl font-bold text-xs bg-emerald-600 text-white hover:bg-emerald-500 transition shadow-md shadow-emerald-600/20"
            >
              Ôn luyện lại ngay 🚀
            </button>
          </div>
        </div>
      </div>
    );
  };

  // --- CÂY KỸ NĂNG NGỮ PHÁP 13 CHUYÊN ĐỀ CHIA 3 CHẶNG ---
  const renderGrammarSkillTree = () => {
    if (loadingProgress) return <LoadingSkeleton darkMode={darkMode} />;

    const enrichedTopics = GRAMMAR_TOPICS.map((topic) => {
      const videoStatus = userProgress[`grammar_video_${topic.id}`]?.status || 'not_started';
      const slideStatus = userProgress[`grammar_slide_${topic.id}`]?.status || 'not_started';
      const practiceStatus = userProgress[`exercise_grammar_practice_${topic.id}`]?.status || 'not_started';

      const anyCompleted =
        videoStatus === 'completed' || slideStatus === 'completed' || practiceStatus === 'completed';
      const anyStarted =
        videoStatus !== 'not_started' || slideStatus !== 'not_started' || practiceStatus !== 'not_started';

      let overallStatus = 'not_started';
      if (anyCompleted) overallStatus = 'completed';
      else if (anyStarted) overallStatus = 'in_progress';

      return {
        ...topic,
        videoStatus,
        slideStatus,
        practiceStatus,
        overallStatus,
      };
    });

    const completedCount = enrichedTopics.filter((t) => t.overallStatus === 'completed').length;
    const totalPct = Math.round((completedCount / GRAMMAR_TOPICS.length) * 100);

    const filterTabs = [
      { key: 'all', label: `Tất cả (${enrichedTopics.length})` },
      { key: 'not_started', label: `Chưa học (${enrichedTopics.filter((t) => t.overallStatus === 'not_started').length})` },
      { key: 'in_progress', label: `Đang học (${enrichedTopics.filter((t) => t.overallStatus === 'in_progress').length})` },
      { key: 'completed', label: `Đã xong (${completedCount})` },
    ];

    return (
      <div className="flex flex-col gap-6">
        <div className={`rounded-3xl border p-5 md:p-6 shadow-sm ${cardSurface}`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-500 bg-emerald-500/15 px-2.5 py-0.5 rounded-full mb-1.5">
                <span>📐 Lộ trình 13 Chuyên Đề</span>
              </div>
              <h2 className={`text-xl md:text-2xl font-black tracking-tight ${headingTextClass}`}>
                Cây Kỹ Năng Ngữ Pháp TOEIC
              </h2>
              <p className={`text-xs md:text-sm mt-1 ${subTextClass}`}>
                Chọn xem Video, Slide tóm tắt hoặc vào thẳng Đấu trường Sinh tồn trên từng chuyên đề.
              </p>
            </div>

            <div className="min-w-[210px]">
              <div className="flex justify-between items-center text-xs font-extrabold mb-1.5">
                <span className={subTextClass}>Tiến độ hoàn thành</span>
                <span className="text-emerald-500">
                  {completedCount}/13 ({totalPct}%)
                </span>
              </div>
              <div className={`w-full h-2.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-700"
                  style={{ width: `${Math.max(totalPct, completedCount > 0 ? 6 : 0)}%` }}
                />
              </div>
            </div>
          </div>

          <div className={`flex flex-wrap gap-2 mt-5 pt-4 border-t ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
            {filterTabs.map((tab) => {
              const isActive = grammarFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setGrammarFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : darkMode
                      ? 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {GRAMMAR_STAGES.map((stage) => {
          const stageTopics = enrichedTopics.filter(
            (t) =>
              stage.ids.includes(t.id) &&
              (grammarFilter === 'all' || t.overallStatus === grammarFilter)
          );

          if (stageTopics.length === 0) return null;

          return (
            <section key={stage.key} id={`grammar-${stage.key}`} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                <div>
                  <span className={`inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border mb-1 ${stage.accent}`}>
                    {stage.badge}
                  </span>
                  <h3 className={`text-base md:text-lg font-black ${headingTextClass}`}>{stage.title}</h3>
                  <p className={`text-xs ${subTextClass}`}>{stage.desc}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {stageTopics.map((topic) => (
                  <GrammarSkillCard
                    key={topic.id}
                    topic={topic}
                    stageGlowRgb={stage.glowRgb}
                    darkMode={darkMode}
                    onOpenVideo={() => handleGrammarTopicNavigation('video', topic.id)}
                    onOpenSlide={() => handleGrammarTopicNavigation('slide', topic.id)}
                    onOpenPractice={() => handleNavigation('grammar_practice', topic.id)}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    );
  };

  // --- 13 CHUYÊN ĐỀ LUYỆN TẬP NGỮ PHÁP TRONG MỤC BÀI TẬP ---
  const renderGrammarExerciseCards = () => {
    if (loadingProgress) return <LoadingSkeleton darkMode={darkMode} />;
    const dataList = buildDisplayData(GRAMMAR_TOPICS, 'grammar_practice');

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4 w-full">
        {dataList.map((item) => {
          const isCompleted = item.status === 'completed';
          const isInProgress = item.status === 'in_progress';
          const formattedNum = String(item.id).padStart(2, '0');
          const scorePct =
            isCompleted && item.progressData?.totalQuestions > 0
              ? Math.min(100, Math.round(((item.progressData.score ?? 0) / item.progressData.totalQuestions) * 100))
              : isCompleted
              ? 100
              : isInProgress
              ? 45
              : 0;

          return (
            <Interactive3DCard
              key={item.id}
              glowRgb="167, 139, 250"
              isHighlighted={isCompleted}
              darkMode={darkMode}
              className="p-5 flex flex-col justify-between gap-4"
            >
              <span
                className={`pointer-events-none absolute -right-2 -top-4 text-7xl font-black tracking-tighter select-none transition-transform duration-300 group-hover:scale-110 ${
                  darkMode ? 'text-white/[0.04]' : 'text-slate-900/[0.045]'
                }`}
              >
                {formattedNum}
              </span>

              <div className="relative z-10">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center text-lg border shrink-0 ${
                        isCompleted
                          ? 'bg-emerald-500/20 border-emerald-400/40'
                          : darkMode
                          ? 'bg-white/5 border-white/10'
                          : 'bg-slate-100 border-slate-200/80'
                      }`}
                    >
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-black uppercase tracking-widest text-violet-400">
                        ARENA {formattedNum} • {item.freq}
                      </span>
                      <h3 className={`font-black text-sm mt-0.5 truncate ${headingTextClass}`}>{item.title}</h3>
                      <p className={`text-xs truncate ${subTextClass}`}>{item.subtitle}</p>
                    </div>
                  </div>
                </div>

                <div
                  className={`px-3 py-1.5 rounded-xl border font-mono text-[11px] font-bold truncate ${
                    darkMode
                      ? 'bg-slate-950/70 border-white/10 text-violet-300'
                      : 'bg-slate-50 border-slate-200/80 text-violet-700'
                  }`}
                >
                  {item.formula}
                </div>

                <div className="mt-3">
                  <div className="flex justify-between text-[10px] font-extrabold mb-1">
                    <span className={subTextClass}>{isCompleted ? 'Điểm kỷ lục' : 'Trạng thái'}</span>
                    <span className={isCompleted ? 'text-emerald-500' : isInProgress ? 'text-amber-400' : subTextClass}>
                      {isCompleted ? `${scorePct}%` : isInProgress ? 'Đang làm dở' : 'Chưa luyện'}
                    </span>
                  </div>
                  <div className={`w-full h-1.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        isCompleted ? 'bg-emerald-400' : isInProgress ? 'bg-amber-400' : 'bg-transparent'
                      }`}
                      style={{ width: `${scorePct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className={`relative z-10 pt-3 border-t ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
                {item.status === 'not_started' && (
                  <button
                    onClick={() => handleNavigation('grammar_practice', item.id)}
                    className="w-full py-2.5 rounded-xl font-black text-xs bg-gradient-to-r from-violet-500 to-indigo-500 hover:brightness-110 text-white shadow-xs transition active:scale-95 cursor-pointer"
                  >
                    ⚡ Vào vòng Sinh tồn
                  </button>
                )}
                {item.status === 'in_progress' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleNavigation('grammar_practice', item.id, '&resume=true')}
                      className="flex-1 py-2.5 rounded-xl font-black text-xs bg-amber-500 text-slate-950 hover:bg-amber-400 transition cursor-pointer"
                    >
                      Tiếp tục →
                    </button>
                    <button
                      onClick={() => handleNavigation('grammar_practice', item.id, '&restart=true')}
                      className={`py-2.5 px-3 rounded-xl font-bold text-xs transition cursor-pointer ${
                        darkMode ? 'bg-white/10 text-slate-200 hover:bg-white/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Làm lại
                    </button>
                  </div>
                )}
                {item.status === 'completed' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() =>
                        openHistoryModal(
                          `Ngữ pháp: ${item.title}`,
                          item.subtitle,
                          item.targetLessonId,
                          () => handleNavigation('grammar_practice', item.id, '&restart=true')
                        )
                      }
                      className={`flex-1 py-2.5 rounded-xl font-extrabold text-xs border transition cursor-pointer ${
                        darkMode ? 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/15' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      📊 Kết quả
                    </button>
                    <button
                      onClick={() => handleNavigation('grammar_practice', item.id, '&restart=true')}
                      className="flex-1 py-2.5 rounded-xl font-black text-xs bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:brightness-110 transition cursor-pointer"
                    >
                      🔄 Ôn lại
                    </button>
                  </div>
                )}
              </div>
            </Interactive3DCard>
          );
        })}
      </div>
    );
  };

  // --- DANH SÁCH 13 THẺ CHỦ ĐỀ TỪ VỰNG 3D (VOCAB DECK CARDS) ---
  const renderVocabTopicCards = (mode) => {
    if (loadingProgress) return <LoadingSkeleton darkMode={darkMode} />;
    const dataList = buildDisplayData(VOCAB_TOPICS, `vocab_${mode}`);
    const modeInfo = VOCAB_SUBMENU.find((s) => s.key === mode);

    const completedCount = dataList.filter((t) => t.status === 'completed').length;
    const inProgressCount = dataList.filter((t) => t.status === 'in_progress').length;
    const notStartedCount = dataList.filter((t) => t.status === 'not_started').length;
    const totalPct = Math.round((completedCount / VOCAB_TOPICS.length) * 100);

    const filterTabs = [
      { key: 'all', label: `Tất cả (${dataList.length})` },
      { key: 'not_started', label: `Chưa học (${notStartedCount})` },
      { key: 'in_progress', label: `Đang làm dở (${inProgressCount})` },
      { key: 'completed', label: `Đã xong (${completedCount})` },
    ];

    const filteredList = dataList.filter(
      (item) => vocabFilter === 'all' || item.status === vocabFilter
    );

    return (
      <div className="flex flex-col gap-5">
        <div className={`rounded-3xl border p-5 shadow-sm ${cardSurface}`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <button
                  onClick={() => {
                    setVocabSubMenu(null);
                    setVocabFilter('all');
                  }}
                  className={`text-xs font-extrabold hover:text-emerald-500 transition cursor-pointer ${subTextClass}`}
                >
                  ← Chọn chế độ khác
                </button>
                <span className="text-xs opacity-40">/</span>
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-500">
                  {modeInfo?.label}
                </span>
              </div>
              <h2 className={`text-xl md:text-2xl font-black tracking-tight flex items-center gap-2 ${headingTextClass}`}>
                <span>{modeInfo?.icon}</span>
                <span>{modeInfo?.label} — 13 Chủ Đề</span>
              </h2>
              <p className={`text-xs mt-1 ${subTextClass}`}>{modeInfo?.desc}</p>
            </div>

            <div className="min-w-[200px]">
              <div className="flex justify-between items-center text-xs font-extrabold mb-1.5">
                <span className={subTextClass}>Hoàn thành chế độ này</span>
                <span className="text-emerald-500">
                  {completedCount}/13 ({totalPct}%)
                </span>
              </div>
              <div className={`w-full h-2.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full transition-all duration-700"
                  style={{ width: `${Math.max(totalPct, completedCount > 0 ? 6 : 0)}%` }}
                />
              </div>
            </div>
          </div>

          <div className={`flex flex-wrap gap-2 mt-4 pt-4 border-t ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
            {filterTabs.map((tab) => {
              const isActive = vocabFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setVocabFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : darkMode
                      ? 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredList.length === 0 ? (
          <div className={`rounded-3xl border p-10 text-center ${cardSurface}`}>
            <p className={`text-sm font-bold ${subTextClass}`}>
              Không có chủ đề nào trong mục lọc này!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full">
            {filteredList.map((topic) => (
              <VocabTopicDeckCard
                key={topic.id}
                topic={topic}
                modeInfo={modeInfo}
                darkMode={darkMode}
                onStart={() => handleVocabTopicNavigation(mode, topic.id)}
                onResume={() => handleVocabTopicNavigation(mode, topic.id, '&resume=true')}
                onRestart={() => handleVocabTopicNavigation(mode, topic.id, '&restart=true')}
                onViewResult={() =>
                  openHistoryModal(
                    `${modeInfo?.label || 'Từ vựng'}: ${topic.title}`,
                    topic.subtitle,
                    topic.targetLessonId,
                    () => handleVocabTopicNavigation(mode, topic.id, '&restart=true')
                  )
                }
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  // --- DANH SÁCH THẺ TỪNG PART TRONG MỤC BÀI TẬP ---
  const renderExercisePartCards = (skillKey) => {
    if (loadingProgress) return <LoadingSkeleton darkMode={darkMode} />;
    const parts = EXERCISE_PARTS[skillKey] || [];
    const dataList = buildDisplayData(parts, 'exercise');

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-4 w-full">
        {dataList.map((part, idx) => {
          const isGrammarHub = part.key === 'grammar_list';
          const isCompleted = !isGrammarHub && part.status === 'completed';
          const isInProgress = !isGrammarHub && part.status === 'in_progress';

          // Nếu là mục Luyện tập Ngữ pháp, tính số bài đã xong trong 13 chuyên đề
          const grammarDoneCount = isGrammarHub
            ? GRAMMAR_TOPICS.filter((g) => userProgress[`exercise_grammar_practice_${g.id}`]?.status === 'completed').length
            : 0;

          const pct = isGrammarHub
            ? Math.round((grammarDoneCount / 13) * 100)
            : isCompleted
            ? 100
            : isInProgress
            ? 45
            : 0;

          return (
            <Interactive3DCard
              key={part.key}
              glowRgb={part.glowRgb}
              isHighlighted={isCompleted || (isGrammarHub && grammarDoneCount === 13)}
              darkMode={darkMode}
              className="p-6 flex flex-col justify-between gap-4"
            >
              <span
                className={`pointer-events-none absolute -right-2 -top-4 text-7xl font-black tracking-tighter select-none transition-transform duration-300 group-hover:scale-110 ${
                  darkMode ? 'text-white/[0.04]' : 'text-slate-900/[0.045]'
                }`}
              >
                0{idx + 1}
              </span>

              <div className="relative z-10">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl border shrink-0 transition-transform duration-300 group-hover:scale-110 ${
                        isCompleted
                          ? 'bg-emerald-500/20 border-emerald-400/40'
                          : darkMode
                          ? 'bg-white/5 border-white/10'
                          : 'bg-slate-100 border-slate-200/80'
                      }`}
                    >
                      {part.icon}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
                          {part.code}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {skillKey === 'listening' ? 'Listening' : 'Reading'}
                        </span>
                      </div>
                      <h3 className={`font-black text-base sm:text-lg mt-0.5 ${headingTextClass}`}>
                        {part.label}
                      </h3>
                      <p className={`text-xs font-medium ${subTextClass}`}>{part.detail}</p>
                    </div>
                  </div>

                  {!isGrammarHub && renderStatusLabel(part.status, 'lesson')}
                </div>

                <div
                  className={`mt-2 px-3.5 py-2 rounded-xl border text-xs font-semibold ${
                    darkMode
                      ? 'bg-slate-950/70 border-white/10 text-slate-300'
                      : 'bg-slate-50 border-slate-200/80 text-slate-600'
                  }`}
                >
                  {part.format}
                </div>

                <div className="mt-4">
                  <div className="flex justify-between text-[11px] font-extrabold mb-1">
                    <span className={subTextClass}>
                      {isGrammarHub ? 'Chinh phục chuyên đề' : 'Tiến độ luyện tập'}
                    </span>
                    <span className="text-emerald-500">
                      {isGrammarHub ? `${grammarDoneCount}/13 bài (${pct}%)` : `${pct}%`}
                    </span>
                  </div>
                  <div className={`w-full h-1.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-700"
                      style={{ width: `${Math.max(pct, pct > 0 ? 6 : 0)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className={`relative z-10 pt-3 border-t ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
                {isGrammarHub ? (
                  <button
                    onClick={() => handleExerciseNavigation(part.key)}
                    className="w-full py-3 rounded-xl font-black text-xs bg-gradient-to-r from-violet-500 to-indigo-500 hover:brightness-110 text-white shadow-sm transition active:scale-95 cursor-pointer"
                  >
                    ⚡ Mở 13 chuyên đề Sinh tồn →
                  </button>
                ) : part.status === 'not_started' ? (
                  <button
                    onClick={() => handleExerciseNavigation(part.key)}
                    className="w-full py-3 rounded-xl font-black text-xs bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 shadow-sm transition active:scale-95 cursor-pointer"
                  >
                    🚀 Bắt đầu luyện tập
                  </button>
                ) : part.status === 'in_progress' ? (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleExerciseNavigation(part.key, '&resume=true')}
                      className="flex-1 py-3 rounded-xl font-black text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 transition cursor-pointer"
                    >
                      Tiếp tục làm →
                    </button>
                    <button
                      onClick={() => handleExerciseNavigation(part.key, '&restart=true')}
                      className={`py-3 px-4 rounded-xl font-bold text-xs transition cursor-pointer ${
                        darkMode ? 'bg-white/10 text-slate-200 hover:bg-white/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Làm lại
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() =>
                        openHistoryModal(part.label, part.detail, part.targetLessonId, () =>
                          handleExerciseNavigation(part.key, '&restart=true')
                        )
                      }
                      className={`flex-1 py-3 rounded-xl font-extrabold text-xs border transition cursor-pointer ${
                        darkMode ? 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/15' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      📊 Xem kết quả
                    </button>
                    <button
                      onClick={() => handleExerciseNavigation(part.key, '&restart=true')}
                      className="flex-1 py-3 rounded-xl font-black text-xs bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 transition cursor-pointer"
                    >
                      🔄 Ôn luyện lại
                    </button>
                  </div>
                )}
              </div>
            </Interactive3DCard>
          );
        })}
      </div>
    );
  };

  // --- DANH SÁCH 10 ĐỀ THI THỬ TRONG TỪNG BỘ SÁCH ---
  const renderExamTestCards = (bookKey) => {
    if (loadingProgress) return <LoadingSkeleton darkMode={darkMode} />;

    const bookInfo = EXAM_BOOKS.find((b) => b.key === bookKey);
    const tests = Array.from({ length: 10 }, (_, i) => ({
      id: i + 1,
      key: `${bookKey}_test_${i + 1}`,
    }));

    const dataList = buildDisplayData(tests, 'exam');
    const completedCount = dataList.filter((t) => t.status === 'completed').length;
    const inProgressCount = dataList.filter((t) => t.status === 'in_progress').length;
    const notStartedCount = dataList.filter((t) => t.status === 'not_started').length;
    const totalPct = Math.round((completedCount / 10) * 100);

    const filterTabs = [
      { key: 'all', label: `Tất cả (10)` },
      { key: 'not_started', label: `Chưa thi (${notStartedCount})` },
      { key: 'in_progress', label: `Đang thi (${inProgressCount})` },
      { key: 'completed', label: `Đã xong (${completedCount})` },
    ];

    const filteredTests = dataList.filter(
      (t) => examFilter === 'all' || t.status === examFilter
    );

    return (
      <div className="flex flex-col gap-5">
        {/* HEADER TIẾN ĐỘ BỘ ĐỀ + BỘ LỌC */}
        <div className={`rounded-3xl border p-5 shadow-sm ${cardSurface}`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <button
                  onClick={() => {
                    setExamBook(null);
                    setExamFilter('all');
                  }}
                  className={`text-xs font-extrabold hover:text-emerald-500 transition cursor-pointer ${subTextClass}`}
                >
                  ← Quay lại danh sách Bộ đề
                </button>
                <span className="text-xs opacity-40">/</span>
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-500">
                  {bookInfo?.level}
                </span>
              </div>
              <h2 className={`text-xl md:text-2xl font-black tracking-tight flex items-center gap-2 ${headingTextClass}`}>
                <span>{bookInfo?.icon}</span>
                <span>Bộ đề {bookInfo?.label} — Phòng Thi Chuẩn IIG</span>
              </h2>
              <p className={`text-xs mt-1 ${subTextClass}`}>{bookInfo?.desc}</p>
            </div>

            <div className="min-w-[200px]">
              <div className="flex justify-between items-center text-xs font-extrabold mb-1.5">
                <span className={subTextClass}>Đã hoàn thành bộ đề</span>
                <span className="text-emerald-500">
                  {completedCount}/10 đề ({totalPct}%)
                </span>
              </div>
              <div className={`w-full h-2.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 rounded-full transition-all duration-700"
                  style={{ width: `${Math.max(totalPct, completedCount > 0 ? 8 : 0)}%` }}
                />
              </div>
            </div>
          </div>

          <div className={`flex flex-wrap gap-2 mt-4 pt-4 border-t ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
            {filterTabs.map((tab) => {
              const isActive = examFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setExamFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : darkMode
                      ? 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* LƯỚI 10 THẺ ĐỀ THI THỬ 3D */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full">
          {filteredTests.map((test) => {
            const isCompleted = test.status === 'completed';
            const isInProgress = test.status === 'in_progress';
            const formattedNum = String(test.id).padStart(2, '0');
            const rawScore = test.progressData?.score ?? 0;
            const estToeic = isCompleted ? Math.min(990, Math.round((rawScore / 200) * 990 / 5) * 5) : 0;
            const scorePct = isCompleted ? Math.min(100, Math.round((rawScore / 200) * 100)) : isInProgress ? 40 : 0;

            return (
              <Interactive3DCard
                key={test.key}
                glowRgb={isCompleted ? '251, 191, 36' : bookInfo?.glowRgb || '16, 185, 129'}
                isHighlighted={isCompleted}
                darkMode={darkMode}
                className="p-5 flex flex-col justify-between gap-4"
              >
                <span
                  className={`pointer-events-none absolute -right-2 -top-4 text-7xl font-black tracking-tighter select-none transition-transform duration-300 group-hover:scale-110 ${
                    isCompleted
                      ? darkMode
                        ? 'text-amber-400/[0.08]'
                        : 'text-amber-500/[0.10]'
                      : darkMode
                      ? 'text-white/[0.04]'
                      : 'text-slate-900/[0.045]'
                  }`}
                >
                  {formattedNum}
                </span>

                <div className="relative z-10">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl border shrink-0 transition-transform duration-300 group-hover:scale-110 ${
                          isCompleted
                            ? 'bg-amber-400/20 border-amber-400/40'
                            : darkMode
                            ? 'bg-white/5 border-white/10'
                            : 'bg-slate-100 border-slate-200/80'
                        }`}
                      >
                        {isCompleted ? '🏆' : '🎯'}
                      </div>
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
                          {bookInfo?.label} • TEST {formattedNum}
                        </span>
                        <h3 className={`font-black text-base mt-0.5 ${headingTextClass}`}>
                          Đề thi thử số {test.id}
                        </h3>
                        <p className={`text-[11px] font-semibold ${subTextClass}`}>
                          200 câu • 120 phút • Listening & Reading
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Khung hiển thị điểm số / quy đổi điểm TOEIC */}
                  <div
                    className={`mt-2 px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-between ${
                      isCompleted
                        ? darkMode
                          ? 'bg-amber-500/10 border-amber-400/30 text-amber-300'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                        : darkMode
                        ? 'bg-slate-950/70 border-white/10 text-slate-400'
                        : 'bg-slate-50 border-slate-200/80 text-slate-500'
                    }`}
                  >
                    {isCompleted ? (
                      <>
                        <span>Đúng: {rawScore}/200 câu</span>
                        <span className="font-black text-emerald-400">~{estToeic} / 990</span>
                      </>
                    ) : isInProgress ? (
                      <span className="text-sky-400">⏳ Đang làm dở bài thi...</span>
                    ) : (
                      <span>Sẵn sàng • Chế độ Full Test / Practice</span>
                    )}
                  </div>

                  {/* Thanh đo kết quả */}
                  <div className="mt-3.5">
                    <div className="flex justify-between text-[11px] font-extrabold mb-1">
                      <span className={subTextClass}>{isCompleted ? 'Tỷ lệ chính xác' : 'Trạng thái'}</span>
                      <span className={isCompleted ? 'text-amber-400' : isInProgress ? 'text-sky-400' : subTextClass}>
                        {isCompleted ? `${scorePct}%` : isInProgress ? 'Đang thi' : 'Chưa thi'}
                      </span>
                    </div>
                    <div className={`w-full h-1.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          isCompleted
                            ? 'bg-gradient-to-r from-amber-400 to-emerald-400'
                            : isInProgress
                            ? 'bg-sky-400'
                            : 'bg-transparent'
                        }`}
                        style={{ width: `${scorePct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className={`relative z-10 pt-3 border-t ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
                  <button
                    onClick={() => setSelectedTest({ bookKey, testId: test.id })}
                    className={`w-full py-2.5 rounded-xl font-black text-xs shadow-xs transition active:scale-95 cursor-pointer ${
                      isCompleted
                        ? 'bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 hover:brightness-110'
                        : isInProgress
                        ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:brightness-110'
                    }`}
                  >
                    {isCompleted ? '🔄 Thi lại đề này' : isInProgress ? '▶️ Tiếp tục thi' : '🚀 Bắt đầu làm đề'}
                  </button>
                </div>
              </Interactive3DCard>
            );
          })}
        </div>
      </div>
    );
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

        const rankInfo = globalRankInfo;
        const progressPct = globalRankPct;
        const circleRadius = 42;
        const circleCircumference = 2 * Math.PI * circleRadius;
        const strokeDashoffset = circleCircumference - (progressPct / 100) * circleCircumference;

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

        const roadmapStages = [
          {
            step: 'TRẠM 1',
            title: 'Từ vựng cốt lõi',
            icon: '🔤',
            done: vocabDone,
            total: 91,
            accent: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-500',
            bar: 'bg-emerald-500',
            onClick: () => handleMenuClick('Từ vựng'),
          },
          {
            step: 'TRẠM 2',
            title: 'Ngữ pháp trọng tâm',
            icon: '📐',
            done: grammarDone,
            total: 26,
            accent: 'border-sky-400/40 bg-sky-500/15 text-sky-500',
            bar: 'bg-sky-500',
            onClick: () => handleMenuClick('Ngữ pháp'),
          },
          {
            step: 'TRẠM 3',
            title: 'Luyện phản xạ Part',
            icon: '✍️',
            done: exerciseDone,
            total: 20,
            accent: 'border-amber-400/40 bg-amber-500/15 text-amber-500',
            bar: 'bg-amber-500',
            onClick: () => handleMenuClick('Bài tập'),
          },
          {
            step: 'TRẠM 4',
            title: 'Đấu trường Full-Test',
            icon: '🎯',
            done: examDone,
            total: 50,
            accent: 'border-violet-400/40 bg-violet-500/15 text-violet-500',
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
            {/* 1. HERO COMMAND CENTER */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 rounded-3xl p-6 md:p-8 text-white relative overflow-hidden shadow-xl border border-white/10">
              <div className="absolute -top-24 -right-20 w-80 h-80 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 left-10 w-72 h-72 rounded-full bg-cyan-500/15 blur-3xl pointer-events-none" />

              <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-6">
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

            {/* 2. BẢN ĐỒ LỘ TRÌNH 4 TRẠM CHINH PHỤC */}
            <div className={`border rounded-3xl p-5 md:p-6 shadow-sm transition-colors ${cardSurface}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className={`text-xs font-black uppercase tracking-wider ${headingTextClass}`}>🗺️ Bản Đồ Lộ Trình 4 Chặng</h3>
                  <p className={`text-xs mt-0.5 ${subTextClass}`}>Bấm vào từng trạm để tiếp tục hành trình luyện thi</p>
                </div>
                <span className="text-[11px] font-bold text-emerald-500 bg-emerald-500/15 px-3 py-1 rounded-full">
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
                      className={`text-left p-4 rounded-2xl border transition-all group flex flex-col justify-between cursor-pointer ${
                        darkMode
                          ? 'border-white/10 bg-white/5 hover:bg-white/10 hover:border-emerald-400/60'
                          : 'border-slate-200/90 bg-slate-50/60 hover:bg-white hover:border-emerald-400 hover:shadow-md'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2.5">
                          <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${stage.accent}`}>
                            {stage.step}
                          </span>
                          <span className="text-2xl group-hover:scale-110 transition-transform">{stage.icon}</span>
                        </div>
                        <h4 className={`font-black text-sm group-hover:text-emerald-500 transition-colors ${headingTextClass}`}>
                          {stage.title}
                        </h4>
                        <p className={`text-[11px] font-semibold mt-1 ${subTextClass}`}>
                          Đã xong: <strong className={headingTextClass}>{stage.done}</strong>/{stage.total} bài
                        </p>
                      </div>

                      <div className="mt-4">
                        <div className={`w-full h-2 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200/80'}`}>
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

            {/* 3. NHIỆM VỤ HÀNG NGÀY + VÒNG QUAY NGẪU NHIÊN + BỤC VINH QUANG */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 flex flex-col gap-6">
                <div className={`border rounded-3xl p-5 md:p-6 shadow-sm transition-colors ${cardSurface}`}>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className={`text-xs font-black uppercase tracking-wider ${headingTextClass}`}>⚡ Nhiệm Vụ Hàng Ngày</h3>
                      <p className={`text-xs mt-0.5 ${subTextClass}`}>Hoàn thành đủ 3 nhiệm vụ để tích lũy tối đa XP</p>
                    </div>
                    <span className="text-xs font-black text-amber-500 bg-amber-500/15 border border-amber-400/30 px-3 py-1 rounded-full">
                      {dailyDoneCount}/3 • {dailyXpEarned}/160 XP
                    </span>
                  </div>

                  <div className="space-y-3">
                    {dailyQuests.map((quest) => (
                      <div
                        key={quest.id}
                        className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition ${
                          quest.done
                            ? darkMode
                              ? 'bg-emerald-500/10 border-emerald-400/30'
                              : 'bg-emerald-50/70 border-emerald-200'
                            : darkMode
                            ? 'bg-white/5 border-white/10'
                            : 'bg-slate-50/70 border-slate-200/80'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                              quest.done
                                ? 'bg-emerald-500 text-white'
                                : darkMode
                                ? 'bg-white/10 border border-white/20 text-slate-400'
                                : 'bg-white border-2 border-slate-300 text-slate-400'
                            }`}
                          >
                            {quest.done ? '✓' : '•'}
                          </span>
                          <div className="min-w-0">
                            <p className={`text-xs sm:text-sm font-bold truncate ${quest.done ? 'text-emerald-500 line-through opacity-80' : headingTextClass}`}>
                              {quest.title}
                            </p>
                            <span className="text-[11px] font-extrabold text-amber-500">{quest.reward}</span>
                          </div>
                        </div>

                        {quest.done ? (
                          <span className={`text-[11px] font-black text-emerald-500 px-2.5 py-1 rounded-lg border shrink-0 ${darkMode ? 'bg-emerald-500/10 border-emerald-400/30' : 'bg-white border-emerald-200'}`}>
                            Hoàn thành
                          </span>
                        ) : (
                          <button
                            onClick={quest.onAction}
                            className={`text-xs font-black px-3.5 py-2 rounded-xl transition shrink-0 cursor-pointer ${darkMode ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400' : 'bg-slate-900 hover:bg-emerald-600 text-white'}`}
                          >
                            {quest.actionLabel}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 rounded-3xl p-5 md:p-6 text-white shadow-lg border border-white/10 relative overflow-hidden">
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

                {recentIncomplete && (
                  <div className={`p-4 sm:p-5 rounded-2xl border flex flex-wrap justify-between items-center gap-4 ${darkMode ? 'border-amber-400/30 bg-amber-500/10' : 'border-amber-200 bg-amber-50/80'}`}>
                    <div>
                      <span className="text-[10px] font-black bg-amber-500/20 text-amber-500 px-2.5 py-0.5 rounded-full uppercase">⏳ Đang làm dở</span>
                      <h4 className={`font-extrabold text-sm mt-1.5 ${headingTextClass}`}>{formatReadableTitle(recentIncomplete[0])}</h4>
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

              {/* BỤC VINH QUANG TOP 1-2-3 */}
              <div className={`lg:col-span-5 border rounded-3xl p-5 md:p-6 shadow-sm flex flex-col justify-between h-fit transition-colors ${cardSurface}`}>
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <h3 className={`text-xs font-black uppercase tracking-wider ${headingTextClass}`}>🏆 Bục Vinh Quang Lớp Học</h3>
                      <p className={`text-[11px] mt-0.5 ${subTextClass}`}>Xếp hạng theo tổng số bài hoàn thành</p>
                    </div>
                    <span className="text-[10px] font-black text-amber-500 bg-amber-500/15 px-2.5 py-1 rounded-full">
                      TOP 5
                    </span>
                  </div>

                  {leaderboardData.length === 0 ? (
                    <p className={`text-xs text-center py-8 ${subTextClass}`}>Đang cập nhật bảng xếp hạng...</p>
                  ) : (
                    <>
                      <div className={`grid grid-cols-3 gap-2 items-end pt-4 pb-5 px-1 border-b ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
                        {top3[1] ? (
                          <div className="flex flex-col items-center text-center">
                            <span className="text-lg mb-1">🥈</span>
                            <div className={`w-10 h-10 rounded-full font-black text-xs flex items-center justify-center mb-1.5 border-2 ${darkMode ? 'bg-slate-800 text-slate-200 border-slate-600' : 'bg-slate-200 text-slate-700 border-slate-300'}`}>
                              {top3[1].name.slice(0, 2).toUpperCase()}
                            </div>
                            <span className={`text-[11px] font-bold truncate w-full px-1 ${top3[1].name === currentUserId ? 'text-emerald-500 font-black' : headingTextClass}`}>
                              {top3[1].name}
                            </span>
                            <div className={`w-full h-16 mt-2 rounded-t-xl border-t-2 flex flex-col items-center justify-center ${darkMode ? 'bg-slate-800/80 border-slate-500' : 'bg-gradient-to-b from-slate-200 to-slate-100 border-slate-300'}`}>
                              <span className={`text-xs font-black ${headingTextClass}`}>#2</span>
                              <span className={`text-[10px] font-bold ${subTextClass}`}>{top3[1].count} bài</span>
                            </div>
                          </div>
                        ) : <div />}

                        {top3[0] ? (
                          <div className="flex flex-col items-center text-center">
                            <span className="text-2xl mb-1 animate-bounce">👑</span>
                            <div className="w-12 h-12 rounded-full bg-amber-400 text-slate-950 font-black text-sm flex items-center justify-center mb-1.5 border-2 border-amber-200 shadow-md shadow-amber-400/30">
                              {top3[0].name.slice(0, 2).toUpperCase()}
                            </div>
                            <span className={`text-xs font-black truncate w-full px-1 ${top3[0].name === currentUserId ? 'text-emerald-500' : headingTextClass}`}>
                              {top3[0].name}
                            </span>
                            <div className={`w-full h-24 mt-2 rounded-t-xl border-t-2 border-amber-400 flex flex-col items-center justify-center shadow-inner ${darkMode ? 'bg-gradient-to-b from-amber-500/30 to-amber-500/10' : 'bg-gradient-to-b from-amber-300 to-amber-100'}`}>
                              <span className={`text-sm font-black ${darkMode ? 'text-amber-300' : 'text-amber-900'}`}>#1</span>
                              <span className={`text-[11px] font-extrabold ${darkMode ? 'text-amber-200' : 'text-amber-800'}`}>{top3[0].count} bài</span>
                            </div>
                          </div>
                        ) : <div />}

                        {top3[2] ? (
                          <div className="flex flex-col items-center text-center">
                            <span className="text-lg mb-1">🥉</span>
                            <div className={`w-10 h-10 rounded-full font-black text-xs flex items-center justify-center mb-1.5 border-2 ${darkMode ? 'bg-orange-500/20 text-orange-300 border-orange-500/40' : 'bg-orange-100 text-orange-800 border-orange-300'}`}>
                              {top3[2].name.slice(0, 2).toUpperCase()}
                            </div>
                            <span className={`text-[11px] font-bold truncate w-full px-1 ${top3[2].name === currentUserId ? 'text-emerald-500 font-black' : headingTextClass}`}>
                              {top3[2].name}
                            </span>
                            <div className={`w-full h-12 mt-2 rounded-t-xl border-t-2 flex flex-col items-center justify-center ${darkMode ? 'bg-orange-500/15 border-orange-500/40' : 'bg-gradient-to-b from-orange-200 to-orange-50 border-orange-300'}`}>
                              <span className={`text-xs font-black ${darkMode ? 'text-orange-300' : 'text-orange-800'}`}>#3</span>
                              <span className={`text-[10px] font-bold ${darkMode ? 'text-orange-200' : 'text-orange-700'}`}>{top3[2].count} bài</span>
                            </div>
                          </div>
                        ) : <div />}
                      </div>

                      {restRanks.length > 0 && (
                        <div className="mt-4 space-y-2">
                          {restRanks.map((student) => {
                            const isMe = student.name === currentUserId;
                            return (
                              <div
                                key={student.rank}
                                className={`flex items-center justify-between text-xs p-3 rounded-xl border ${
                                  isMe
                                    ? 'bg-emerald-500/15 border-emerald-400/40'
                                    : darkMode
                                    ? 'bg-white/5 border-white/10'
                                    : 'bg-slate-50 border-slate-100'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className={`w-6 h-6 rounded-full font-black flex items-center justify-center text-[11px] shrink-0 ${darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-200 text-slate-600'}`}>
                                    {student.rank}
                                  </span>
                                  <span className={`truncate font-bold ${isMe ? 'text-emerald-500' : headingTextClass}`}>
                                    {student.name} {isMe && '(Bạn)'}
                                  </span>
                                </div>
                                <span className={`font-extrabold shrink-0 ${subTextClass}`}>{student.count} bài</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className={`mt-5 pt-4 border-t text-center ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
                  <p className={`text-[11px] font-medium ${subTextClass}`}>
                    Mẹo: Mỗi bài tập hoàn thành được cộng <strong className="text-emerald-500">+65 XP</strong> vào bảng xếp hạng!
                  </p>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'Ngữ pháp':
        return renderGrammarSkillTree();

      case 'Từ vựng':
        if (!vocabSubMenu) {
          return (
            <div>
              <h2 className={`text-xl font-black mb-1 ${headingTextClass}`}>Từ vựng TOEIC (Vocabulary)</h2>
              <p className={`text-xs md:text-sm mb-6 ${subTextClass}`}>Chọn phương pháp học và trò chơi tương tác để ghi nhớ từ vựng.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {VOCAB_SUBMENU.map((sub, idx) => (
                  <Interactive3DCard
                    key={sub.key}
                    glowRgb={sub.glowRgb}
                    darkMode={darkMode}
                    onClick={() => {
                      setVocabSubMenu(sub.key);
                      setVocabFilter('all');
                    }}
                    className="p-5 flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <span
                      className={`pointer-events-none absolute -right-2 -top-4 text-7xl font-black tracking-tighter select-none transition-transform duration-300 group-hover:scale-110 ${
                        darkMode ? 'text-white/[0.04]' : 'text-slate-900/[0.045]'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <div className="relative z-10">
                      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-2xl border mb-3 group-hover:scale-110 transition-transform ${darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-100 border-slate-200/80'}`}>
                        {sub.icon}
                      </div>
                      <span className={`font-black text-base block ${headingTextClass}`}>{sub.label}</span>
                      <span className={`text-xs mt-1 block ${subTextClass}`}>{sub.desc}</span>
                    </div>
                    <div className="relative z-10 pt-2 flex items-center justify-between text-[11px] font-extrabold text-emerald-500">
                      <span>13 chủ đề thiết yếu</span>
                      <span>Mở chế độ →</span>
                    </div>
                  </Interactive3DCard>
                ))}
              </div>
            </div>
          );
        } else {
          return renderVocabTopicCards(vocabSubMenu);
        }

      case 'Bài tập':
        if (!exerciseSkill) {
          return (
            <div className="flex flex-col gap-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-500 bg-emerald-500/15 px-2.5 py-0.5 rounded-full mb-1.5">
                  <span>✍️ Luyện Chuyên Sâu Từng Phần</span>
                </div>
                <h2 className={`text-xl md:text-2xl font-black ${headingTextClass}`}>
                  Luyện tập theo kỹ năng (Exercises)
                </h2>
                <p className={`text-xs md:text-sm mt-1 ${subTextClass}`}>
                  Chọn kỹ năng Nghe hoặc Đọc để rèn luyện phản xạ từng Part chuẩn cấu trúc TOEIC.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {EXERCISE_SKILLS.map((skill) => {
                  const doneCount =
                    skill.key === 'listening'
                      ? EXERCISE_PARTS.listening.filter(
                          (p) => userProgress[`exercise_${p.key}`]?.status === 'completed'
                        ).length
                      : EXERCISE_PARTS.reading
                          .filter((p) => p.key !== 'grammar_list')
                          .filter((p) => userProgress[`exercise_${p.key}`]?.status === 'completed').length +
                        GRAMMAR_TOPICS.filter(
                          (g) => userProgress[`exercise_grammar_practice_${g.id}`]?.status === 'completed'
                        ).length;

                  const pct = Math.min(100, Math.round((doneCount / skill.totalItems) * 100));

                  return (
                    <Interactive3DCard
                      key={skill.key}
                      glowRgb={skill.glowRgb}
                      darkMode={darkMode}
                      onClick={() => setExerciseSkill(skill.key)}
                      className="p-6 sm:p-7 flex flex-col justify-between gap-5 cursor-pointer"
                    >
                      <span
                        className={`pointer-events-none absolute -right-2 -top-4 text-7xl font-black tracking-tighter select-none transition-transform duration-300 group-hover:scale-110 ${
                          darkMode ? 'text-white/[0.04]' : 'text-slate-900/[0.045]'
                        }`}
                      >
                        {skill.watermark}
                      </span>

                      <div className="relative z-10">
                        <div className="flex items-center gap-3.5 mb-4">
                          <div
                            className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl border shrink-0 group-hover:scale-110 transition-transform ${
                              darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-100 border-slate-200/80'
                            }`}
                          >
                            {skill.icon}
                          </div>
                          <div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
                              {skill.badge}
                            </span>
                            <h3 className={`font-black text-xl mt-0.5 ${headingTextClass}`}>{skill.label}</h3>
                            <p className={`text-xs font-medium ${subTextClass}`}>{skill.subtitle}</p>
                          </div>
                        </div>

                        <div
                          className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
                            darkMode
                              ? 'bg-slate-950/70 border-white/10 text-slate-300'
                              : 'bg-slate-50 border-slate-200/80 text-slate-600'
                          }`}
                        >
                          {skill.highlight}
                        </div>

                        <div className="mt-4">
                          <div className="flex justify-between text-xs font-extrabold mb-1.5">
                            <span className={subTextClass}>Tiến độ hoàn thành</span>
                            <span className="text-emerald-500">
                              {doneCount}/{skill.totalItems} mục ({pct}%)
                            </span>
                          </div>
                          <div className={`w-full h-2 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-700"
                              style={{ width: `${Math.max(pct, doneCount > 0 ? 6 : 0)}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className={`relative z-10 pt-3 border-t flex items-center justify-between text-xs font-black text-emerald-500 ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
                        <span>Chọn Part luyện tập</span>
                        <span className="group-hover:translate-x-1 transition-transform">Vào luyện ngay →</span>
                      </div>
                    </Interactive3DCard>
                  );
                })}
              </div>
            </div>
          );
        } else {
          const skillInfo = EXERCISE_SKILLS.find(s => s.key === exerciseSkill);
          return (
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <button onClick={() => { setExerciseSkill(null); setExercisePart(null); }} className={`text-xs font-bold hover:text-emerald-500 transition cursor-pointer ${subTextClass}`}>← Quay lại Bài tập</button>
                <span className="text-xs text-slate-400">/</span>
                <button onClick={() => setExercisePart(null)} className="text-xs font-bold text-emerald-500 hover:underline cursor-pointer">{skillInfo?.label}</button>
                {exercisePart === 'grammar_list' && (
                  <>
                    <span className="text-xs text-slate-400">/</span>
                    <span className="text-xs font-bold text-emerald-500">Luyện tập Ngữ pháp</span>
                  </>
                )}
              </div>
              <h2 className={`text-xl font-black mb-1 ${headingTextClass}`}>{skillInfo?.icon} {skillInfo?.label}</h2>
              <p className={`text-xs md:text-sm mb-4 ${subTextClass}`}>Chọn phần luyện tập bạn muốn làm.</p>
              {exercisePart === 'grammar_list' ? renderGrammarExerciseCards() : renderExercisePartCards(exerciseSkill)}
            </div>
          );
        }

      case 'Luyện đề':
        if (!examBook) {
          return (
            <div className="flex flex-col gap-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-500 bg-emerald-500/15 px-2.5 py-0.5 rounded-full mb-1.5">
                  <span>🎯 50 Đề Thi Thử Full-Test 200 Câu</span>
                </div>
                <h2 className={`text-xl md:text-2xl font-black ${headingTextClass}`}>
                  Phòng thi thử chuẩn IIG (Full-Test)
                </h2>
                <p className={`text-xs md:text-sm mt-1 ${subTextClass}`}>
                  Chọn bộ đề thi thử gồm đầy đủ 200 câu Nghe & Đọc có giải thích chi tiết và quy đổi điểm 990.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {EXAM_BOOKS.map((book, idx) => {
                  const doneInBook = Array.from({ length: 10 }, (_, i) => i + 1).filter(
                    (id) => userProgress[`exam_${book.key}_test_${id}`]?.status === 'completed'
                  ).length;
                  const pct = Math.round((doneInBook / 10) * 100);

                  return (
                    <Interactive3DCard
                      key={book.key}
                      glowRgb={book.glowRgb}
                      isHighlighted={doneInBook === 10}
                      darkMode={darkMode}
                      onClick={() => {
                        setExamBook(book.key);
                        setExamFilter('all');
                      }}
                      className="p-5 flex flex-col justify-between gap-4 cursor-pointer"
                    >
                      <span
                        className={`pointer-events-none absolute -right-2 -top-4 text-7xl font-black tracking-tighter select-none transition-transform duration-300 group-hover:scale-110 ${
                          darkMode ? 'text-white/[0.04]' : 'text-slate-900/[0.045]'
                        }`}
                      >
                        0{idx + 1}
                      </span>

                      <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-3">
                          <div
                            className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl border shrink-0 group-hover:scale-110 transition-transform ${
                              darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-100 border-slate-200/80'
                            }`}
                          >
                            {book.icon}
                          </div>
                          <div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
                              {book.level}
                            </span>
                            <h3 className={`font-black text-lg mt-0.5 ${headingTextClass}`}>{book.label}</h3>
                          </div>
                        </div>

                        <p className={`text-xs leading-relaxed ${subTextClass}`}>{book.desc}</p>

                        <div
                          className={`mt-3 px-3 py-1.5 rounded-xl border text-[11px] font-bold ${
                            darkMode
                              ? 'bg-slate-950/70 border-white/10 text-slate-300'
                              : 'bg-slate-50 border-slate-200/80 text-slate-600'
                          }`}
                        >
                          {book.highlight}
                        </div>

                        <div className="mt-3.5">
                          <div className="flex justify-between text-[11px] font-extrabold mb-1">
                            <span className={subTextClass}>Tiến độ bộ sách</span>
                            <span className="text-emerald-500">
                              {doneInBook}/10 đề ({pct}%)
                            </span>
                          </div>
                          <div className={`w-full h-1.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-all duration-700"
                              style={{ width: `${Math.max(pct, doneInBook > 0 ? 8 : 0)}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className={`relative z-10 pt-3 border-t flex items-center justify-between text-xs font-black text-emerald-500 ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
                        <span>10 Full Tests</span>
                        <span className="group-hover:translate-x-1 transition-transform">Mở bộ đề →</span>
                      </div>
                    </Interactive3DCard>
                  );
                })}
              </div>
            </div>
          );
        } else {
          return renderExamTestCards(examBook);
        }

      default:
        return null;
    }
  };

  return (
    <div
      onMouseMove={handleGlobalMouseMove}
      onClick={handleGlobalClick}
      className={`min-h-screen flex flex-col pb-16 md:pb-0 relative overflow-x-hidden transition-colors duration-500 ${
        darkMode ? 'bg-[#060b14] text-slate-100' : 'bg-[#f4f7f9] text-slate-900'
      } ${roboto.className}`}
    >
      <style jsx global>{`
        @keyframes auroraFloat {
          0%, 100% { transform: translate(0px, 0px) scale(1); }
          50% { transform: translate(30px, -25px) scale(1.08); }
        }
        .animate-aurora {
          animation: auroraFloat 11s ease-in-out infinite;
        }
        .animate-aurora-reverse {
          animation: auroraFloat 14s ease-in-out infinite reverse;
        }
      `}</style>

      {/* LỚP NỀN ĐA TẦNG */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div
          className={`absolute inset-0 bg-[size:36px_36px] ${
            darkMode
              ? 'bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)]'
              : 'bg-[linear-gradient(to_right,rgba(15,23,42,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.045)_1px,transparent_1px)]'
          }`}
        />

        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            background: `radial-gradient(450px circle at ${mousePos.x}px ${mousePos.y}px, ${
              darkMode ? ambientTheme.spotlightDark : ambientTheme.spotlightLight
            }, transparent 75%)`,
          }}
        />

        <div
          className={`absolute -top-24 left-1/4 w-[420px] h-[420px] rounded-full blur-3xl animate-aurora transition-colors duration-700 ${ambientTheme.orb1}`}
        />
        <div
          className={`absolute bottom-0 right-10 w-[460px] h-[460px] rounded-full blur-3xl animate-aurora-reverse transition-colors duration-700 ${ambientTheme.orb2}`}
        />

        {PARALLAX_ICONS.map((item, idx) => (
          <div
            key={idx}
            style={{
              transform: `translate3d(${mousePos.normX * item.depth}px, ${mousePos.normY * item.depth}px, 0)`,
              transition: 'transform 0.25s ease-out',
            }}
            className={`hidden md:block absolute ${item.pos} ${item.size} select-none ${
              darkMode ? 'text-white/[0.06]' : 'text-slate-900/[0.06]'
            }`}
          >
            {item.label}
          </div>
        ))}
      </div>

      {/* LỚP CANVAS LASER TRAIL + CLICK SHOCKWAVE */}
      <canvas
        ref={laserCanvasRef}
        className="hidden md:block fixed inset-0 pointer-events-none z-30"
      />

      {/* FLOATING GLASS COMMAND HEADER */}
      <header className="fixed top-3 left-3 right-3 md:left-4 md:right-4 z-40">
        <div
          className={`h-14 rounded-2xl border px-3.5 md:px-5 flex items-center justify-between gap-3 backdrop-blur-2xl shadow-lg transition-all ${
            darkMode
              ? `bg-slate-900/75 ${ambientTheme.ringBorder} shadow-black/30`
              : 'bg-white/85 border-slate-200/90 shadow-slate-200/50'
          }`}
        >
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className={`md:hidden p-2 rounded-xl transition ${darkMode ? 'text-slate-300 hover:bg-white/10' : 'text-slate-600 hover:bg-slate-100'}`}
              aria-label="Mở menu"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <div
              onClick={() => handleMenuClick('Tổng quan')}
              className="flex items-center gap-2.5 cursor-pointer group"
            >
              <div className="relative">
                <div className="absolute -inset-0.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 blur opacity-50 group-hover:opacity-90 transition" />
                <span className="relative w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-black flex items-center justify-center text-sm shadow-sm">
                  TB
                </span>
              </div>
              <div className="leading-none">
                <span className={`font-black text-sm md:text-base tracking-tight block ${headingTextClass}`}>
                  TOEIC <span className="text-emerald-500">Thầy Băng</span>
                </span>
                <span className="hidden sm:inline-block text-[10px] font-bold text-emerald-500/90 tracking-wider uppercase mt-0.5">
                  Arena 990
                </span>
              </div>
            </div>
          </div>

          <div ref={searchContainerRef} className="relative flex-1 max-w-md mx-2 hidden sm:block">
            <div
              onClick={() => {
                setSearchOpen(true);
                setTimeout(() => searchInputRef.current?.focus(), 20);
              }}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs transition cursor-text ${
                searchOpen
                  ? darkMode
                    ? 'bg-slate-950 border-emerald-400/60 ring-2 ring-emerald-500/20'
                    : 'bg-white border-emerald-500 ring-2 ring-emerald-500/15'
                  : darkMode
                  ? 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-400'
                  : 'bg-slate-100/80 border-slate-200/80 hover:bg-slate-100 text-slate-500'
              }`}
            >
              <span>🔍</span>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Tìm nhanh chuyên đề, từ vựng, bộ đề..."
                className={`w-full bg-transparent outline-none font-medium ${
                  darkMode ? 'text-white placeholder-slate-400' : 'text-slate-800 placeholder-slate-400'
                }`}
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchQuery('');
                  }}
                  className="text-slate-400 hover:text-emerald-500 font-bold"
                >
                  ✕
                </button>
              ) : (
                <kbd
                  className={`hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-black rounded border shrink-0 ${
                    darkMode ? 'bg-white/10 border-white/15 text-slate-300' : 'bg-white border-slate-200 text-slate-400'
                  }`}
                >
                  Ctrl K
                </kbd>
              )}
            </div>

            {searchOpen && (
              <div
                className={`absolute left-0 right-0 mt-2 rounded-2xl border shadow-2xl overflow-hidden z-50 backdrop-blur-2xl ${
                  darkMode
                    ? 'bg-slate-900/95 border-white/15 text-slate-100'
                    : 'bg-white/95 border-slate-200 text-slate-800'
                }`}
              >
                <div className={`px-3.5 py-2 text-[10px] font-black uppercase tracking-wider border-b flex justify-between ${darkMode ? 'border-white/10 text-slate-400' : 'border-slate-100 text-slate-400'}`}>
                  <span>{searchQuery.trim() ? 'Kết quả tìm kiếm' : 'Gợi ý truy cập nhanh'}</span>
                  <span>Bấm để mở ngay ↵</span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-500/10">
                  {filteredSearchResults.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-400">
                      Không tìm thấy nội dung khớp với &ldquo;{searchQuery}&rdquo;
                    </div>
                  ) : (
                    filteredSearchResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchQuery('');
                          item.onSelect();
                        }}
                        className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition cursor-pointer ${
                          darkMode ? 'hover:bg-white/10' : 'hover:bg-emerald-50/70'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-base shrink-0">{item.icon}</span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold truncate">{item.title}</div>
                            <div className={`text-[11px] truncate ${subTextClass}`}>{item.sub}</div>
                          </div>
                        </div>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-500 shrink-0">
                          {item.tag}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`hidden xl:flex items-center gap-2 px-3 py-1 rounded-xl border text-[11px] font-black ${
                darkMode
                  ? 'bg-white/5 border-white/10 text-slate-200'
                  : 'bg-slate-50 border-slate-200/80 text-slate-700'
              }`}
            >
              <span className="text-amber-500">🔥 {userStreak}d</span>
              <span className="opacity-30">|</span>
              <span className="text-emerald-500">⚡ {globalRankInfo.xp} XP</span>
              <span className="opacity-30">|</span>
              <span className="text-cyan-500">🎯 {targetBand}</span>
            </div>

            <button
              onClick={handleToggleDarkMode}
              title={darkMode ? 'Chuyển sang giao diện Ban ngày' : 'Chuyển sang Đấu trường Đêm'}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                darkMode
                  ? 'bg-white/10 border-white/15 text-amber-300 hover:bg-white/15'
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              <span>{darkMode ? '☀️' : '🌙'}</span>
              <span className="hidden lg:inline">{darkMode ? 'Ban ngày' : 'Đêm'}</span>
            </button>

            <div className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border ${darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-100/80 border-slate-200/70'}`}>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className={`text-xs font-extrabold max-w-[90px] truncate ${darkMode ? 'text-slate-200' : 'text-slate-700'}`}>
                {isMounted ? currentUserId : 'Học viên'}
              </span>
            </div>

            <button
              onClick={handleLogout}
              title="Đăng xuất"
              className={`font-bold text-xs px-3 py-1.5 rounded-xl border transition duration-200 cursor-pointer ${
                darkMode
                  ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-rose-500/20 hover:border-rose-400/40 hover:text-rose-300'
                  : 'bg-slate-100 border-slate-200/80 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 text-slate-600'
              }`}
            >
              Thoát
            </button>
          </div>
        </div>
      </header>

      {/* DRAWER MENU CHO ĐIỆN THOẠI */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <div className={`relative w-72 max-w-[80vw] h-full shadow-2xl flex flex-col justify-between p-5 z-10 overflow-y-auto ${darkMode ? 'bg-slate-900 text-white' : 'bg-white text-slate-800'}`}>
            <div>
              <div className={`flex items-center justify-between pb-4 border-b mb-4 ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
                <span className="font-black text-base">TOEIC <span className="text-emerald-500">Thầy Băng</span></span>
                <button onClick={() => setMobileMenuOpen(false)} className={`w-8 h-8 rounded-full flex items-center justify-center ${darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-500'}`}>✕</button>
              </div>
              <div className="flex flex-col gap-1.5">
                {MENU_CONFIG.map((item) => (
                  <button
                    key={item.key}
                    onClick={() => handleMenuClick(item.key)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition ${
                      activeMenu === item.key
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : darkMode
                        ? 'text-slate-300 hover:bg-white/10'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span>{item.icon}</span>
                    <span>{item.key}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className={`mt-6 p-4 rounded-2xl border ${darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200/80'}`}>
              <div className="flex items-center gap-2.5 mb-2">
                <span className="text-xl">{globalRankInfo.badge}</span>
                <div>
                  <div className="text-xs font-black">{globalRankInfo.title}</div>
                  <div className="text-[11px] text-amber-500 font-bold">{globalRankInfo.xp} XP • 🔥 {userStreak} ngày</div>
                </div>
              </div>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  pickRandomMission(false);
                  setActiveMenu('Tổng quan');
                }}
                className="w-full mt-2 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs"
              >
                ⚡ Quay thử thách ngay
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-1 pt-20 relative z-10">
        {/* FLOATING GLASS SIDEBAR */}
        <aside
          className={`fixed left-4 top-20 bottom-4 z-30 hidden md:flex flex-col justify-between rounded-3xl border backdrop-blur-2xl shadow-xl transition-all duration-300 ${
            sidebarCollapsed ? 'w-[76px] px-2.5 py-4' : 'w-60 px-3.5 py-4'
          } ${
            darkMode
              ? `bg-slate-900/75 ${ambientTheme.ringBorder} shadow-black/30`
              : 'bg-white/85 border-slate-200/90 shadow-slate-200/60'
          }`}
        >
          <div className="flex flex-col gap-1.5 overflow-y-auto pr-0.5">
            <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-2'} mb-2`}>
              {!sidebarCollapsed && (
                <span className={`text-[10px] font-black uppercase tracking-widest ${subTextClass}`}>
                  Điều hướng
                </span>
              )}
              <button
                onClick={handleToggleSidebarCollapse}
                title={sidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
                className={`w-7 h-7 rounded-xl border flex items-center justify-center text-xs font-black transition cursor-pointer ${
                  darkMode
                    ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15'
                    : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {sidebarCollapsed ? '▶' : '◀'}
              </button>
            </div>

            {MENU_CONFIG.map((item) => {
              const isActive = activeMenu === item.key;
              return (
                <div key={item.key}>
                  <button
                    onClick={() => handleMenuClick(item.key)}
                    title={sidebarCollapsed ? item.key : undefined}
                    className={`relative w-full rounded-2xl text-xs font-extrabold transition-all duration-200 flex items-center ${
                      sidebarCollapsed ? 'justify-center py-3 px-0' : 'justify-between px-3.5 py-2.5'
                    } cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-md shadow-emerald-500/25'
                        : darkMode
                        ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-base leading-none">{item.icon}</span>
                      {!sidebarCollapsed && <span>{item.key}</span>}
                    </div>
                    {!sidebarCollapsed && isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-950" />
                    )}
                  </button>

                  {!sidebarCollapsed && item.key === 'Ngữ pháp' && isActive && (
                    <div className={`mt-1 ml-3 pl-2 border-l-2 flex flex-col gap-0.5 ${darkMode ? 'border-emerald-500/30' : 'border-emerald-200'}`}>
                      {GRAMMAR_STAGES.map((st, idx) => (
                        <button
                          key={st.key}
                          onClick={() => {
                            setGrammarFilter('all');
                            document.getElementById(`grammar-${st.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className={`text-left w-full px-3 py-1.5 rounded-lg text-[11px] font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                            darkMode ? 'text-slate-400 hover:bg-white/5 hover:text-emerald-400' : 'text-slate-500 hover:bg-slate-50 hover:text-emerald-600'
                          }`}
                        >
                          <span>🚩</span>
                          <span className="truncate">Chặng {idx + 1} (Bài {st.ids[0]}–{st.ids[st.ids.length - 1]})</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {!sidebarCollapsed && item.key === 'Từ vựng' && isActive && (
                    <div className={`mt-1 ml-3 pl-2 border-l-2 flex flex-col gap-0.5 ${darkMode ? 'border-emerald-500/30' : 'border-emerald-200'}`}>
                      {VOCAB_SUBMENU.map((sub) => (
                        <button
                          key={sub.key}
                          onClick={() => {
                            setVocabSubMenu(sub.key);
                            setVocabFilter('all');
                          }}
                          className={`text-left w-full px-3 py-1.5 rounded-lg text-[11px] transition flex items-center gap-
                            vocabSubMenu === sub.key
                              ? 'bg-emerald-500/15 text-emerald-500 font-bold'
                              : darkMode
                              ? 'text-slate-400 hover:bg-white/5'
                              : 'text-slate-500 hover:bg-slate-50'
                          }`}
                        >
                          <span>{sub.icon}</span>
                          <span className="truncate">{sub.label}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {!sidebarCollapsed && item.key === 'Bài tập' && isActive && (
                    <div className={`mt-1 ml-3 pl-2 border-l-2 flex flex-col gap-0.5 ${darkMode ? 'border-emerald-500/30' : 'border-emerald-200'}`}>
                      {EXERCISE_SKILLS.map((skill) => (
                        <div key={skill.key} className="flex flex-col">
                          <button
                            onClick={() => { setExerciseSkill(skill.key); setExercisePart(null); }}
                            className={`text-left w-full px-3 py-1.5 rounded-lg text-[11px] transition flex items-center gap-1.5 cursor-pointer ${
                              exerciseSkill === skill.key
                                ? 'bg-emerald-500/15 text-emerald-500 font-bold'
                                : darkMode
                                ? 'text-slate-400 hover:bg-white/5'
                                : 'text-slate-500 hover:bg-slate-50'
                            }`}
                          >
                            <span>{skill.icon}</span>
                            <span>{skill.label}</span>
                          </button>
                          {exerciseSkill === skill.key && (
                            <div className={`mt-0.5 ml-3 pl-2 border-l flex flex-col gap-0.5 ${darkMode ? 'border-white/10' : 'border-slate-200'}`}>
                              {EXERCISE_PARTS[skill.key].map((part) => (
                                <button
                                  key={part.key}
                                  onClick={() => { setExercisePart(part.key); handleExerciseNavigation(part.key); }}
                                  className={`text-left w-full py-1 px-2 rounded-md text-[11px] transition line-clamp-1 cursor-pointer ${
                                    exercisePart === part.key
                                      ? 'text-emerald-500 font-bold bg-emerald-500/10'
                                      : darkMode
                                      ? 'text-slate-500 hover:text-slate-200'
                                      : 'text-slate-400 hover:text-slate-700'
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

                  {!sidebarCollapsed && item.key === 'Luyện đề' && isActive && (
                    <div className={`mt-1 ml-3 pl-2 border-l-2 flex flex-col gap-0.5 ${darkMode ? 'border-emerald-500/30' : 'border-emerald-200'}`}>
                      {EXAM_BOOKS.map((book) => (
                        <button
                          key={book.key}
                          onClick={() => {
                            setExamBook(book.key);
                            setExamFilter('all');
                          }}
                          className={`text-left w-full px-3 py-1.5 rounded-lg text-[11px] transition flex items-center gap-1.5 cursor-pointer ${
                            examBook === book.key
                              ? 'bg-emerald-500/15 text-emerald-500 font-bold'
                              : darkMode
                              ? 'text-slate-400 hover:bg-white/5'
                              : 'text-slate-500 hover:bg-slate-50'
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
          </div>

          {sidebarCollapsed ? (
            <div className="flex flex-col items-center gap-2.5 pt-3 border-t border-slate-500/15">
              <div
                title={`${globalRankInfo.title} • ${globalRankInfo.xp} XP`}
                className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 font-black text-xs flex items-center justify-center shadow-sm"
              >
                {isMounted && currentUserId ? currentUserId.slice(0, 2).toUpperCase() : 'HV'}
              </div>
              <button
                onClick={() => {
                  if (randomMission?.action) randomMission.action();
                  else pickRandomMission(false);
                }}
                title="Chiến ngay 1 bài ngẫu nhiên"
                className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/30 text-amber-400 hover:bg-amber-500 hover:text-slate-950 flex items-center justify-center text-base transition cursor-pointer"
              >
                ⚡
              </button>
            </div>
          ) : (
            <div
              className={`mt-3 p-3.5 rounded-2xl border transition-colors ${
                darkMode
                  ? 'bg-gradient-to-br from-white/5 to-emerald-500/10 border-white/10'
                  : 'bg-gradient-to-br from-slate-50 to-emerald-50/70 border-slate-200/80'
              }`}
            >
              <div className="flex items-center gap-2.5 mb-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 font-black text-xs flex items-center justify-center shrink-0 shadow-xs">
                  {isMounted && currentUserId ? currentUserId.slice(0, 2).toUpperCase() : 'HV'}
                </div>
                <div className="min-w-0">
                  <div className={`text-xs font-black truncate ${headingTextClass}`}>
                    {isMounted && currentUserId ? currentUserId : 'Học viên'}
                  </div>
                  <div className="text-[10px] font-extrabold text-emerald-500 truncate">
                    {globalRankInfo.badge} {globalRankInfo.title}
                  </div>
                </div>
              </div>

              <div className="mb-3">
                <div className="flex justify-between text-[10px] font-bold mb-1">
                  <span className={subTextClass}>Cấp tiếp theo</span>
                  <span className="text-emerald-500">{globalRankPct}%</span>
                </div>
                <div className={`w-full h-1.5 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 rounded-full transition-all duration-700"
                    style={{ width: `${Math.max(globalRankPct, 8)}%` }}
                  />
                </div>
              </div>

              <button
                onClick={() => {
                  if (randomMission?.action) randomMission.action();
                  else {
                    setActiveMenu('Tổng quan');
                    pickRandomMission(true);
                  }
                }}
                className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-[11px] shadow-sm transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>⚡</span>
                <span>Luyện ngẫu nhiên</span>
              </button>
            </div>
          )}
        </aside>

        {/* MAIN CONTENT */}
        <main
          className={`flex-1 p-4 md:p-8 ml-0 transition-all duration-300 w-full overflow-x-hidden ${
            sidebarCollapsed ? 'md:ml-[96px]' : 'md:ml-[264px]'
          }`}
        >
          <div className="max-w-5xl mx-auto">
            {/* BREADCRUMB */}
            <div className={`flex items-center flex-wrap gap-1.5 text-[11px] mb-4 font-bold ${subTextClass}`}>
              <span onClick={() => handleMenuClick('Tổng quan')} className="cursor-pointer hover:text-emerald-500">Trang chủ</span>
              <span>/</span>
              <span className="text-emerald-500">{activeMenu}</span>
              {vocabSubMenu && activeMenu === 'Từ vựng' && <><span>/</span><span>{VOCAB_SUBMENU.find(s => s.key === vocabSubMenu)?.label}</span></>}
              {exerciseSkill && activeMenu === 'Bài tập' && <><span>/</span><span>{EXERCISE_SKILLS.find(s => s.key === exerciseSkill)?.label}</span></>}
              {examBook && activeMenu === 'Luyện đề' && <><span>/</span><span>{EXAM_BOOKS.find(b => b.key === examBook)?.label}</span></>}
            </div>

            {renderContent()}
          </div>
        </main>
      </div>

      {/* BOTTOM NAVIGATION BAR CHO MOBILE */}
      <nav
        className={`md:hidden fixed bottom-0 left-0 right-0 border-t flex justify-around items-center py-1.5 z-40 shadow-lg backdrop-blur-xl ${
          darkMode ? 'bg-slate-950/90 border-white/10' : 'bg-white/95 border-slate-200'
        }`}
      >
        {MENU_CONFIG.map((item) => {
          const isActive = activeMenu === item.key;
          return (
            <button
              key={item.key}
              onClick={() => handleMenuClick(item.key)}
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition ${
                isActive ? 'text-emerald-500 font-black' : 'text-slate-400 font-medium'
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

function LoadingSkeleton({ darkMode }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-4">
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <div
          key={n}
          className={`h-40 rounded-2xl border p-5 animate-pulse flex flex-col justify-between ${
            darkMode ? 'bg-slate-900/60 border-white/10' : 'bg-white/80 border-slate-100'
          }`}
        >
          <div className="space-y-2">
            <div className={`h-4 w-20 rounded ${darkMode ? 'bg-white/10' : 'bg-slate-100'}`}></div>
            <div className={`h-4 w-3/4 rounded ${darkMode ? 'bg-white/10' : 'bg-slate-100'}`}></div>
          </div>
          <div className={`h-9 w-full rounded-xl ${darkMode ? 'bg-white/10' : 'bg-slate-100'}`}></div>
        </div>
      ))}
    </div>
  );
}