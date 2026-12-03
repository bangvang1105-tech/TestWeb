'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Roboto } from 'next/font/google';
import { db } from '@/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { soundEngine } from '@/utils/soundEffects';

const roboto = Roboto({
  weight: ['400', '500', '700', '900'],
  subsets: ['vietnamese'],
  display: 'swap',
});

const GRAMMAR_TOPICS = [
  {
    id: 1,
    title: 'Từ loại',
    subtitle: 'Parts of Speech',
    cheatSheet: [
      { tag: 'Danh từ (N)', rule: 'Đứng sau mạo từ (a/an/the), tính từ sở hữu (my, his, their) và giới từ. Đuôi: -tion, -ment, -ness, -ity.' },
      { tag: 'Tính từ (Adj)', rule: 'Đứng trước Danh từ bổ nghĩa hoặc đứng sau động từ nối (be, become, seem, remain). Đuôi: -able, -ive, -ous, -al.' },
      { tag: 'Trạng từ (Adv)', rule: 'Bổ nghĩa cho Động từ, Tính từ hoặc cả câu (đứng đầu câu trước dấu phẩy). Thường có đuôi -ly.' },
      { tag: '⚠️ Bẫy TOEIC', rule: 'Cẩn thận danh từ ghép (N + N): trước một danh từ vẫn có thể điền một danh từ khác nếu tạo thành cụm cố định.' },
    ],
  },
  {
    id: 2,
    title: 'Từ hạn định & Mạo từ',
    subtitle: 'Determiners & Articles',
    cheatSheet: [
      { tag: 'A / An / The', rule: 'A/An + danh từ đếm được số ít chưa xác định. The + danh từ đã xác định hoặc duy nhất.' },
      { tag: 'Lượng từ số ít', rule: 'Each, Every, Another + Danh từ đếm được số ít + Động từ chia số ít.' },
      { tag: 'Lượng từ số nhiều', rule: 'Many, Several, Both, A few, Other + Danh từ đếm được số nhiều.' },
      { tag: '⚠️ Bẫy TOEIC', rule: 'Another + N số ít ≠ Other + N số nhiều/không đếm được. Không dùng mạo từ trước tên công ty, quốc gia số ít.' },
    ],
  },
  {
    id: 3,
    title: 'Các Thì',
    subtitle: 'Tenses',
    cheatSheet: [
      { tag: 'Hiện tại đơn', rule: 'Diễn tả lịch trình, quy định, sự thật hiển nhiên. Dấu hiệu: regularly, annually, every month.' },
      { tag: 'Hiện tại hoàn thành', rule: 'have/has + V3/ed. Dấu hiệu vàng: since, for, recently, lately, over the past/last + thời gian.' },
      { tag: 'Quá khứ đơn', rule: 'V2/ed. Dấu hiệu: yesterday, last week, ago, in + năm quá khứ (in 2022).' },
      { tag: '⚠️ Bẫy TOEIC', rule: 'Trong mệnh đề trạng ngữ chỉ thời gian (when, once, as soon as, before), dùng Hiện tại đơn thay cho Tương lai đơn.' },
    ],
  },
  {
    id: 4,
    title: 'Đại từ',
    subtitle: 'Pronouns',
    cheatSheet: [
      { tag: 'Đại từ nhân xưng', rule: 'Chủ ngữ (I, he, she, they) đứng đầu câu trước V; Tân ngữ (me, him, her, them) đứng sau V hoặc giới từ.' },
      { tag: 'Tính từ sở hữu', rule: 'My, your, his, her, its, our, their + BẮT BUỘC có Danh từ đi kèm phía sau.' },
      { tag: 'Đại từ sở hữu', rule: 'Mine, yours, his, hers, ours, theirs = Tính từ sở hữu + N (đứng độc lập, không có N theo sau).' },
      { tag: '⚠️ Bẫy TOEIC', rule: 'Đại từ phản thân (myself, himself, themselves) dùng để nhấn mạnh (by + oneself = tự mình làm) hoặc khi S và O là một.' },
    ],
  },
  {
    id: 5,
    title: 'Câu bị động',
    subtitle: 'Passive Voice',
    cheatSheet: [
      { tag: 'Công thức chuẩn', rule: 'S + be + V3/ed (+ by O). Chia thì dựa vào động từ "be".' },
      { tag: 'Dấu hiệu nhận biết', rule: 'Chủ ngữ là vật/sự việc + phía sau chỗ trống KHÔNG có tân ngữ (thường là giới từ: in, at, by, for...).' },
      { tag: 'Cụm bị động cố định', rule: 'be required to V, be scheduled to V, be equipped with, be attached to, be pleased to V.' },
      { tag: '⚠️ Bẫy TOEIC', rule: 'Nội động từ (occur, happen, arrive, exist, expire) KHÔNG bao giờ chia ở dạng bị động.' },
    ],
  },
  {
    id: 6,
    title: 'Câu tường thuật',
    subtitle: 'Reported Speech',
    cheatSheet: [
      { tag: 'Động từ dẫn', rule: 'tell/inform/notify + O + that/to V; say/announce/state + that + S + V (không có O trực tiếp).' },
      { tag: 'Lùi thì cơ bản', rule: 'Hiện tại đơn → Quá khứ đơn; Hiện tại hoàn thành → Quá khứ hoàn thành; will → would; can → could.' },
      { tag: 'Câu mệnh lệnh', rule: 'ask / advise / remind / instruct + O + (not) to V.' },
      { tag: '⚠️ Bẫy TOEIC', rule: 'Phân biệt Say vs. Tell: Sau "tell" phải có tân ngữ chỉ người (told us), sau "say" không có tân ngữ trực tiếp (said that).' },
    ],
  },
  {
    id: 7,
    title: 'Câu điều kiện',
    subtitle: 'Conditional Sentences',
    cheatSheet: [
      { tag: 'Loại 1 (Có thật)', rule: 'If + S + V(s/es), S + will/can/may + V0 (hoặc câu mệnh lệnh).' },
      { tag: 'Loại 2 (Trái hiện tại)', rule: 'If + S + V2/ed (were), S + would/could + V0.' },
      { tag: 'Loại 3 (Trái quá khứ)', rule: 'If + S + had + V3/ed, S + would/could + have + V3/ed.' },
      { tag: '⚠️ Đảo ngữ cực hay gặp', rule: 'Should + S + V0 (Loại 1) | Were + S + (to V) (Loại 2) | Had + S + V3/ed (Loại 3).' },
    ],
  },
  {
    id: 8,
    title: 'Mệnh đề quan hệ',
    subtitle: 'Relative Clauses',
    cheatSheet: [
      { tag: 'Who / Whom / Whose', rule: 'Who + V (chỉ người); Whom + S + V (tân ngữ người); Whose + N (sở hữu).' },
      { tag: 'Which / That', rule: 'Which thay cho vật; That thay cho người/vật (không dùng sau dấu phẩy và giới từ).' },
      { tag: 'Rút gọn chủ động', rule: 'Lược đại từ quan hệ, chuyển động từ thành V-ing.' },
      { tag: 'Rút gọn bị động', rule: 'Lược đại từ quan hệ + be, chỉ giữ lại V3/ed.' },
    ],
  },
  {
    id: 9,
    title: 'Giới từ',
    subtitle: 'Prepositions',
    cheatSheet: [
      { tag: 'Giới từ thời gian', rule: 'In (tháng, năm, mùa) | On (ngày, thứ) | At (giờ cụ thể) | By (trước hạn chót) | Until (kéo dài đến).' },
      { tag: 'Giới từ nơi chốn', rule: 'In (thành phố, quốc gia, không gian kín) | On (bề mặt, tầng lầu) | At (địa điểm cụ thể).' },
      { tag: 'Cụm giới từ hay thi', rule: 'in charge of, on behalf of, prior to, due to, in accordance with, regardless of.' },
      { tag: '⚠️ Bẫy TOEIC', rule: 'Sau giới từ luôn là Danh từ, Cụm danh từ hoặc V-ing (không dùng mệnh đề S + V).' },
    ],
  },
  {
    id: 10,
    title: 'Liên từ',
    subtitle: 'Conjunctions',
    cheatSheet: [
      { tag: 'Liên từ kết hợp', rule: 'FANBOYS (For, And, Nor, But, Or, Yet, So) nối 2 thành phần tương đương.' },
      { tag: 'Liên từ tương quan', rule: 'Both A and B | Either A or B | Neither A nor B | Not only A but also B.' },
      { tag: 'Liên từ phụ thuộc', rule: 'Although/Even though (mặc dù), Because/Since (bởi vì), While/Whereas (trong khi) + S + V.' },
      { tag: '⚠️ Bẫy TOEIC', rule: 'Phân biệt Liên từ (+ S + V) với Giới từ: Although ≠ Despite/In spite of; Because ≠ Because of/Due to.' },
    ],
  },
  {
    id: 11,
    title: 'Cấu tạo câu',
    subtitle: 'Sentence Structures',
    cheatSheet: [
      { tag: 'Nguyên tắc 1 động từ', rule: 'Một câu đơn chỉ có 1 động từ chính chia theo thì; các động từ khác phải ở dạng to V, V-ing hoặc trong MĐQH.' },
      { tag: 'Cấu trúc song song', rule: 'Các từ nối bằng and, or, but phải cùng từ loại (N and N, V-ing and V-ing, Adj and Adj).' },
      { tag: 'Động từ + V-ing', rule: 'enjoy, avoid, consider, suggest, postpone, delay, recommend + V-ing.' },
      { tag: 'Động từ + to V', rule: 'agree, decide, expect, plan, refuse, afford, manage + to V.' },
    ],
  },
  {
    id: 12,
    title: 'Hòa hợp chủ vị',
    subtitle: 'Subject-Verb Agreement',
    cheatSheet: [
      { tag: 'Chủ ngữ chia số ít', rule: 'V-ing/To V làm chủ ngữ, Đại từ bất định (everyone, anything, nobody), Each/Every + N số ít.' },
      { tag: 'Cụm danh từ có giới từ', rule: 'N1 + giới từ + N2 → Động từ chia theo N1 đứng trước giới từ.' },
      { tag: 'A number of vs The number of', rule: 'A number of + N số nhiều + V số nhiều ≠ The number of + N số nhiều + V số ít.' },
      { tag: '⚠️ Bẫy TOEIC', rule: 'Either A or B / Neither A nor B → Động từ chia theo chủ ngữ B gần động từ nhất.' },
    ],
  },
  {
    id: 13,
    title: 'Các loại so sánh',
    subtitle: 'Comparisons',
    cheatSheet: [
      { tag: 'So sánh bằng', rule: 'as + Adj/Adv + as (phủ định: not so/as + Adj/Adv + as).' },
      { tag: 'So sánh hơn', rule: 'Tính từ ngắn + -er + than | more + Tính từ dài + than.' },
      { tag: 'So sánh nhất', rule: 'the + Tính từ ngắn + -est | the most + Tính từ dài.' },
      { tag: '⚠️ Từ nhấn mạnh so sánh hơn', rule: 'Dùng much, far, a lot, significantly, even đứng trước so sánh hơn (KHÔNG dùng "very").' },
    ],
  },
];

const QUICK_NOTE_CHIPS = ['S + V + O', 'be + V3/ed', 'to V', 'V-ing', '⚠️ Bẫy TOEIC: ', '📌 Ghi nhớ: '];

function GrammarContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') || 'video';
  const topicId = searchParams.get('topic') || '1';

  const [activeMode, setActiveMode] = useState(initialMode);
  const [lessonContent, setLessonContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [iframeLoading, setIframeLoading] = useState(true);

  const [darkMode, setDarkMode] = useState(true);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [rightTab, setRightTab] = useState('cheatsheet'); // 'cheatsheet' | 'notes'
  const [noteText, setNoteText] = useState('');
  const [noteSavedBadge, setNoteSavedBadge] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);

  const topic = GRAMMAR_TOPICS.find((t) => String(t.id) === String(topicId)) || GRAMMAR_TOPICS[0];
  const currentIdx = GRAMMAR_TOPICS.findIndex((t) => String(t.id) === String(topic.id));
  const prevTopic = currentIdx > 0 ? GRAMMAR_TOPICS[currentIdx - 1] : null;
  const nextTopic = currentIdx < GRAMMAR_TOPICS.length - 1 ? GRAMMAR_TOPICS[currentIdx + 1] : null;

  const CURRENT_USER_ID = typeof window !== 'undefined' ? localStorage.getItem('userId') : null;

  useEffect(() => {
    setActiveMode(searchParams.get('mode') || 'video');
  }, [searchParams]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('homeDarkMode');
      if (savedTheme !== null) setDarkMode(savedTheme === 'true');

      const savedNote = localStorage.getItem(`grammar_note_${topic.id}`) || '';
      setNoteText(savedNote);
    }
  }, [topic.id]);

  useEffect(() => {
    if (!topicId) return;
    async function fetchLessonData() {
      try {
        setLoading(true);
        setIframeLoading(true);
        const docSnap = await getDoc(doc(db, 'grammar_lessons', String(topicId)));
        if (docSnap.exists()) {
          setLessonContent(docSnap.data());
        } else {
          setLessonContent(null);
        }
      } catch (err) {
        console.error('Lỗi nạp link bài học ngữ pháp: ', err);
      } finally {
        setLoading(false);
      }
    }
    fetchLessonData();
  }, [topicId]);

  useEffect(() => {
    async function markInProgress() {
      if (!CURRENT_USER_ID || loading) return;
      try {
        const progressRef = doc(db, 'users', CURRENT_USER_ID, 'progress', `grammar_${activeMode}_${topicId}`);
        const progressSnap = await getDoc(progressRef);
        if (!progressSnap.exists() || progressSnap.data().status !== 'completed') {
          await setDoc(
            progressRef,
            {
              status: 'in_progress',
              score: 0,
              totalQuestions: 1,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        }
      } catch (error) {
        console.error('Lỗi khi lưu tiến trình tạm thời:', error);
      }
    }
    markInProgress();
  }, [CURRENT_USER_ID, activeMode, topicId, loading]);

  const handleNoteChange = (val) => {
    setNoteText(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem(`grammar_note_${topic.id}`, val);
      setNoteSavedBadge(true);
      setTimeout(() => setNoteSavedBadge(false), 1200);
    }
  };

  const handleInsertChip = (chip) => {
    soundEngine.playFlip();
    const updated = noteText ? `${noteText}${noteText.endsWith('\n') || noteText.endsWith(' ') ? '' : ' '}${chip}` : chip;
    handleNoteChange(updated);
  };

  const handleSwitchTopic = (newTopicId) => {
    soundEngine.playFlip();
    router.push(`/grammar?mode=${activeMode}&topic=${newTopicId}`);
  };

  const handleSwitchMode = (newMode) => {
    soundEngine.playFlip();
    setActiveMode(newMode);
    setIframeLoading(true);
    router.replace(`/grammar?mode=${newMode}&topic=${topic.id}`);
  };

  const handleFinishLesson = async () => {
    if (CURRENT_USER_ID) {
      try {
        await setDoc(
          doc(db, 'users', CURRENT_USER_ID, 'progress', `grammar_${activeMode}_${topicId}`),
          {
            status: 'completed',
            score: 1,
            totalQuestions: 1,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch (err) {
        console.error(err);
      }
    }
    soundEngine.playVictory();
    setShowCompleteModal(true);
  };

  const goToSurvivalPractice = () => {
    router.push(`/exercise?part=grammar_practice_${topic.id}`);
  };
  const surfaceCard = darkMode
    ? 'bg-slate-900/80 border-white/10 text-slate-100 backdrop-blur-xl'
    : 'bg-white/95 border-slate-200/90 text-slate-800 backdrop-blur-md';

  const mutedText = darkMode ? 'text-slate-400' : 'text-slate-500';

  return (
    <div
      className={`${roboto.className} min-h-screen flex flex-col relative overflow-x-hidden transition-colors duration-300 ${
        darkMode ? 'bg-[#060b14] text-slate-100' : 'bg-[#f4f7f9] text-slate-900'
      }`}
    >
      {/* LỚP NỀN LƯỚI TỌA ĐỘ & CỰC QUANG ĐỒNG BỘ TOÀN HỆ THỐNG */}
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

      {/* FLOATING GLASS HEADER PHÒNG HỌC THÔNG MINH */}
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
                  : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
              }`}
            >
              ← Trang chủ
            </button>

            <div className="hidden sm:block h-5 w-px bg-slate-400/30" />

            {/* Dropdown chọn nhanh 13 chuyên đề */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black uppercase px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 border border-emerald-400/25">
                Bài {topic.id}/13
              </span>
              <select
                value={topic.id}
                onChange={(e) => handleSwitchTopic(e.target.value)}
                className={`text-xs sm:text-sm font-black rounded-xl px-3 py-1.5 border outline-none cursor-pointer transition ${
                  darkMode
                    ? 'bg-slate-950/90 border-white/15 text-white focus:border-emerald-400'
                    : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-emerald-500'
                }`}
              >
                {GRAMMAR_TOPICS.map((t) => (
                  <option key={t.id} value={t.id}>
                    Bài {t.id}: {t.title} ({t.subtitle})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* CỤM ĐIỀU KHIỂN: CHUYỂN VIDEO/SLIDE + CINEMA MODE + DARK MODE */}
          <div className="flex items-center gap-2">
            <div className={`flex p-1 rounded-xl border ${darkMode ? 'bg-slate-950/70 border-white/10' : 'bg-slate-100 border-slate-200'}`}>
              <button
                onClick={() => handleSwitchMode('video')}
                className={`px-3 py-1 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                  activeMode === 'video'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-xs'
                    : darkMode
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                📺 Video
              </button>
              <button
                onClick={() => handleSwitchMode('slide')}
                className={`px-3 py-1 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                  activeMode === 'slide'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-xs'
                    : darkMode
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                📊 Slide
              </button>
            </div>

            <button
              onClick={() => {
                soundEngine.playFlip();
                setCinemaMode(!cinemaMode);
              }}
              title="Phóng rộng màn hình trình chiếu"
              className={`hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                cinemaMode
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-400'
                  : darkMode
                  ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>🎬</span>
              <span>{cinemaMode ? 'Thu gọn' : 'Cinema Mode'}</span>
            </button>

            <button
              onClick={() => {
                const next = !darkMode;
                setDarkMode(next);
                localStorage.setItem('homeDarkMode', String(next));
              }}
              className={`p-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                darkMode
                  ? 'bg-white/10 border-white/15 text-amber-300'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
              title="Đổi giao diện Sáng / Đêm"
            >
              {darkMode ? '☀️' : '🌙'}
            </button>
          </div>
        </div>
      </header>

      {/* KHÔNG GIAN HỌC TẬP CHÍNH */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 mt-2 flex flex-col gap-5">
        <div className={`grid grid-cols-1 ${cinemaMode ? 'lg:grid-cols-1' : 'lg:grid-cols-12'} gap-6 items-start`}>
          {/* CỘT TRÁI: MÀN HÌNH TRÌNH CHIẾU BÀI GIẢNG */}
          <div className={`${cinemaMode ? 'lg:col-span-12' : 'lg:col-span-8'} flex flex-col gap-4`}>
            <div className={`rounded-3xl border p-3 sm:p-4 shadow-xl transition-all ${surfaceCard}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-3">
                <div>
                  <h1 className="text-base sm:text-lg font-black tracking-tight">
                    {activeMode === 'video' ? '📺 Video bài giảng' : '📊 Slide bài giảng'} — {topic.title}
                  </h1>
                  <p className={`text-xs font-medium ${mutedText}`}>Chuyên đề tiếng Anh TOEIC: {topic.subtitle}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    disabled={!prevTopic}
                    onClick={() => prevTopic && handleSwitchTopic(prevTopic.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition disabled:opacity-40 cursor-pointer ${
                      darkMode ? 'border-white/10 bg-white/5 hover:bg-white/10' : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    ← Bài trước
                  </button>
                  <button
                    disabled={!nextTopic}
                    onClick={() => nextTopic && handleSwitchTopic(nextTopic.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition disabled:opacity-40 cursor-pointer ${
                      darkMode ? 'border-white/10 bg-white/5 hover:bg-white/10' : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    Bài sau →
                  </button>
                </div>
              </div>

              <div className={`w-full rounded-2xl overflow-hidden bg-slate-950 relative ${cinemaMode ? 'h-[520px] sm:h-[620px]' : 'h-[360px] sm:h-[480px]'}`}>
                {loading ? (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-slate-400 text-xs font-bold">
                    <div className="w-9 h-9 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                    <span>Đang tải tư liệu bài giảng từ hệ thống...</span>
                  </div>
                ) : activeMode === 'video' ? (
                  lessonContent?.videoUrl ? (
                    <iframe
                      src={lessonContent.videoUrl}
                      className="w-full h-full border-none absolute inset-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs font-semibold p-6 text-center gap-3">
                      <span className="text-3xl">📺</span>
                      <p>Chưa có liên kết Video cho chuyên đề này. Bạn có thể chuyển sang tab Slide bên trên!</p>
                      <button
                        onClick={() => handleSwitchMode('slide')}
                        className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        Mở Slide bài giảng →
                      </button>
                    </div>
                  )
                ) : lessonContent?.slideUrl ? (
                  <div className="w-full h-full absolute inset-0 bg-white">
                    {iframeLoading && (
                      <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center gap-2 text-slate-300 text-xs font-semibold z-10">
                        <div className="w-7 h-7 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                        <span>Đang tối ưu hiển thị slide tài liệu...</span>
                      </div>
                    )}
                    <iframe
                      src={lessonContent.slideUrl}
                      className="w-full h-full border-0 absolute inset-0 bg-white"
                      allow="autoplay; encrypted-media"
                      allowFullScreen
                      onLoad={() => setIframeLoading(false)}
                    />
                  </div>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs font-semibold p-6 text-center gap-3">
                    <span className="text-3xl">📊</span>
                    <p>Chưa có liên kết Slide bài giảng cho chuyên đề này.</p>
                  </div>
                )}
              </div>
            </div>

            {/* THANH HÀNH ĐỘNG HOÀN THÀNH BÀI HỌC */}
            <div className={`rounded-3xl border p-5 flex flex-col sm:flex-row gap-4 items-center justify-between shadow-md ${surfaceCard}`}>
              <div className="text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-500 bg-emerald-500/15 px-2.5 py-0.5 rounded-full mb-1">
                  <span>⚡ Bước tiếp theo</span>
                </div>
                <h4 className="font-black text-sm sm:text-base">Đã nắm vững lý thuyết Bài {topic.id}?</h4>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  Xác nhận hoàn thành để nhận <strong className="text-amber-500">+50 XP</strong> và bước vào Đấu trường Sinh tồn!
                </p>
              </div>

              <div className="flex gap-2.5 w-full sm:w-auto shrink-0">
                <button
                  onClick={goToSurvivalPractice}
                  className={`flex-1 sm:flex-none font-bold text-xs py-3 px-4 rounded-xl border transition cursor-pointer ${
                    darkMode
                      ? 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Luyện tập ngay
                </button>
                <button
                  onClick={handleFinishLesson}
                  className="flex-1 sm:flex-none bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-xs py-3 px-5 rounded-xl shadow-lg shadow-emerald-500/20 transition active:scale-95 cursor-pointer"
                >
                  Hoàn thành (+50 XP) 🚀
                </button>
              </div>
            </div>
          </div>

          {/* CỘT PHẢI: STUDY DOCK (TÓM TẮT CÔNG THỨC + SỔ TAY GHI CHÚ) */}
          <div className={`${cinemaMode ? 'lg:col-span-12' : 'lg:col-span-4'} rounded-3xl border p-5 shadow-xl flex flex-col gap-4 ${surfaceCard}`}>
            <div className={`grid grid-cols-2 p-1 rounded-2xl border ${darkMode ? 'bg-slate-950/70 border-white/10' : 'bg-slate-100 border-slate-200'}`}>
              <button
                onClick={() => {
                  soundEngine.playFlip();
                  setRightTab('cheatsheet');
                }}
                className={`py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                  rightTab === 'cheatsheet'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-xs'
                    : mutedText
                }`}
              >
                🧠 Công thức vàng
              </button>
              <button
                onClick={() => {
                  soundEngine.playFlip();
                  setRightTab('notes');
                }}
                className={`py-2 rounded-xl text-xs font-black transition cursor-pointer ${
                  rightTab === 'notes'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-xs'
                    : mutedText
                }`}
              >
                📝 Sổ tay ghi chú
              </button>
            </div>

            {rightTab === 'cheatsheet' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-extrabold uppercase tracking-wider ${mutedText}`}>
                    Tóm tắt trọng tâm Bài {topic.id}
                  </span>
                  <span className="text-[10px] font-bold text-emerald-500 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                    Khầy Băng Note
                  </span>
                </div>

                <div className={`grid grid-cols-1 ${cinemaMode ? 'md:grid-cols-2' : ''} gap-3`}>
                  {topic.cheatSheet.map((item, idx) => {
                    const isTrap = item.tag.includes('⚠️');
                    return (
                      <div
                        key={idx}
                        className={`p-3.5 rounded-2xl border text-xs leading-relaxed ${
                          isTrap
                            ? darkMode
                              ? 'bg-amber-500/10 border-amber-400/30'
                              : 'bg-amber-50/80 border-amber-200'
                            : darkMode
                            ? 'bg-white/5 border-white/10'
                            : 'bg-slate-50/80 border-slate-200/80'
                        }`}
                      >
                        <span
                          className={`inline-block font-black text-[11px] mb-1 ${
                            isTrap ? 'text-amber-500' : 'text-emerald-500'
                          }`}
                        >
                          {item.tag}
                        </span>
                        <p className={darkMode ? 'text-slate-200' : 'text-slate-700'}>{item.rule}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-extrabold uppercase tracking-wider ${mutedText}`}>
                    Ghi chú riêng cho Bài {topic.id}
                  </span>
                  {noteSavedBadge && (
                    <span className="text-[11px] font-bold text-emerald-500 animate-pulse">
                      ✓ Đã tự động lưu
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_NOTE_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => handleInsertChip(chip)}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                        darkMode
                          ? 'bg-white/5 border-white/10 text-emerald-300 hover:bg-white/10'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      + {chip.trim()}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={11}
                  value={noteText}
                  onChange={(e) => handleNoteChange(e.target.value)}
                  placeholder={`Ghi lại công thức, ví dụ hoặc mẹo giải nhanh của Bài ${topic.id}: ${topic.title} tại đây...\n(Hệ thống tự động lưu trên trình duyệt của bạn)`}
                  className={`w-full rounded-2xl border p-3.5 text-xs sm:text-sm leading-relaxed outline-none transition resize-none ${
                    darkMode
                      ? 'bg-slate-950/80 border-white/10 text-slate-100 placeholder-slate-600 focus:border-emerald-400'
                      : 'bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400 focus:bg-white focus:border-emerald-500'
                  }`}
                />
              </div>
            )}
          </div>
        </div>
      </main>

      {/* POPUP CHÚC MỪNG HOÀN THÀNH (+50 XP) */}
      {showCompleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div
            className={`max-w-md w-full rounded-3xl p-7 text-center border shadow-2xl relative ${
              darkMode ? 'bg-slate-900 border-emerald-400/30 text-white' : 'bg-white border-slate-100 text-slate-800'
            }`}
          >
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-3xl mx-auto mb-4 animate-bounce">
              🎉
            </div>
            <span className="inline-block text-xs font-black uppercase px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/30 mb-2">
              +50 XP Đã Cộng Vào Hồ Sơ
            </span>
            <h3 className="text-xl font-black mt-1">Tuyệt vời! Bạn đã xong Bài {topic.id}</h3>
            <p className={`text-xs sm:text-sm mt-2 leading-relaxed ${mutedText}`}>
              Lý thuyết chuyên đề <strong>{topic.title}</strong> đã được đánh dấu hoàn thành. Sẵn sàng thử thách phản xạ ở vòng Sinh tồn chưa?
            </p>

            <div className="flex flex-col sm:flex-row gap-3 mt-6">
              <button
                onClick={() => setShowCompleteModal(false)}
                className={`flex-1 py-3 rounded-xl font-bold text-xs transition cursor-pointer ${
                  darkMode ? 'bg-white/10 text-slate-300 hover:bg-white/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Ở lại xem tiếp
              </button>
              <button
                onClick={goToSurvivalPractice}
                className="flex-1 py-3 rounded-xl font-black text-xs bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:brightness-110 shadow-lg shadow-emerald-500/25 transition cursor-pointer"
              >
                Vào Vòng Sinh Tồn ⚡
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function GrammarPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-slate-400 text-xs font-bold">
          Đang nạp phòng học ngữ pháp thông minh...
        </div>
      }
    >
      <GrammarContent />
    </Suspense>
  );
}