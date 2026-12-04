'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState, useRef, Suspense } from 'react';
import { Roboto } from 'next/font/google';
import { db } from '@/firebase';
import { collection, getDocs, doc, getDoc, query, setDoc } from 'firebase/firestore';
import { soundEngine } from '@/utils/soundEffects';
import ScorecardModal from '@/components/ScorecardModal';

const roboto = Roboto({
  weight: ['400', '500', '700', '900'],
  subsets: ['vietnamese'],
  display: 'swap',
});

const getPartByQuestionId = (id) => {
  const numId = parseInt(id);
  if (numId >= 1 && numId <= 6) return 1;
  if (numId >= 7 && numId <= 31) return 2;
  if (numId >= 32 && numId <= 70) return 3;
  if (numId >= 71 && numId <= 100) return 4;
  if (numId >= 101 && numId <= 130) return 5;
  if (numId >= 131 && numId <= 146) return 6;
  if (numId >= 147 && numId <= 200) return 7;
  return 1;
};

// Quy đổi số câu đúng sang điểm TOEIC ước tính (thang 5 - 495 mỗi kỹ năng)
const estimateSkillScore = (correctCount) => {
  if (correctCount <= 0) return 5;
  const raw = Math.round(((correctCount / 100) * 490 + 5) / 5) * 5;
  return Math.min(495, Math.max(5, raw));
};

function ExamContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const book = searchParams.get('book');
  const testId = searchParams.get('test');
  const mode = searchParams.get('mode') || 'practice';

  const [darkMode, setDarkMode] = useState(true);
  const [testInfo, setTestInfo] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activePart, setActivePart] = useState(1);
  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState({});
  const [timeLeft, setTimeLeft] = useState(7200);
  const [paletteFilter, setPaletteFilter] = useState('all'); // 'all' | 'unanswered' | 'flagged'

  // Audio Studio states (Part 1 - Part 4)
  const audioRef = useRef(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);

  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [scoreResult, setScoreResult] = useState(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showScorecardModal, setShowScorecardModal] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('homeDarkMode');
      if (savedTheme !== null) setDarkMode(savedTheme === 'true');
    }
  }, []);

  useEffect(() => {
    if (!book || !testId) return;

    async function loadTestData() {
      try {
        setLoading(true);

        let upperBook = book.toUpperCase();
        if (upperBook === 'HACKER2') upperBook = 'HACKER 2';
        if (upperBook === 'HACKER3') upperBook = 'HACKER 3';

        const formattedTestId = testId.padStart(2, '0');
        let docId = `${upperBook}_${formattedTestId}`;

        let testRef = doc(db, 'toeic_tests', docId);
        let testSnap = await getDoc(testRef);

        if (!testSnap.exists()) {
          docId = `${upperBook}_${testId}`;
          testRef = doc(db, 'toeic_tests', docId);
          testSnap = await getDoc(testRef);
        }

        if (testSnap.exists()) {
          setTestInfo(testSnap.data());

          const qRef = collection(db, `toeic_tests/${docId}/questions`);
          const querySnapshot = await getDocs(query(qRef));

          const data = querySnapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
          data.sort((a, b) => parseInt(a.id) - parseInt(b.id));
          setQuestions(data);

          try {
            const userId = localStorage.getItem('userId');
            if (userId) {
              const targetLessonId = `exam_${book}_test_${testId}`;
              const progressRef = doc(db, 'users', userId, 'progress', targetLessonId);
              const pSnap = await getDoc(progressRef);

              if (!pSnap.exists() || pSnap.data().status !== 'completed') {
                await setDoc(
                  progressRef,
                  {
                    status: 'in_progress',
                    startedAt: new Date().toISOString(),
                  },
                  { merge: true }
                );
              }
            }
          } catch (e) {
            console.error('Lỗi khi lưu trạng thái đang thi:', e);
          }
        } else {
          console.error('Không tìm thấy đề thi với ID:', docId);
        }
      } catch (err) {
        console.error('Lỗi khi load đề:', err);
      } finally {
        setLoading(false);
      }
    }
    loadTestData();
  }, [book, testId]);

  useEffect(() => {
    if (loading || timeLeft <= 0 || isSubmitted) return;
    const timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [loading, timeLeft, isSubmitted]);

  useEffect(() => {
    if (timeLeft === 0 && !isSubmitted) {
      calculateAndSubmit();
    }
  }, [timeLeft]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const toggleAudioPlay = () => {
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      audioRef.current.play().catch(() => {});
      setIsPlayingAudio(true);
    } else {
      audioRef.current.pause();
      setIsPlayingAudio(false);
    }
  };

  const skipAudioSeconds = (delta) => {
    if (!audioRef.current) return;
    const nextTime = Math.max(0, Math.min(audioRef.current.duration || 0, audioRef.current.currentTime + delta));
    audioRef.current.currentTime = nextTime;
    setAudioProgress(nextTime);
  };

  const formatAudioTime = (sec) => {
    if (!sec || Number.isNaN(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60)
      .toString()
      .padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  };

  const handleSelectOption = (questionId, option) => {
    if (!isSubmitted) {
      soundEngine.playFlip();
      setAnswers((prev) => ({ ...prev, [questionId]: option }));
    }
  };

  const toggleFlag = (id) => {
    soundEngine.playFlip();
    setFlagged((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const scrollToQuestion = (id) => {
    const partOfQuestion = getPartByQuestionId(id);
    if (activePart !== partOfQuestion) {
      setActivePart(partOfQuestion);
      setTimeout(() => {
        document.getElementById(`question-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
    } else {
      document.getElementById(`question-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const calculateAndSubmit = async () => {
    let listeningCorrect = 0;
    let readingCorrect = 0;
    let partsAccuracy = {
      1: { c: 0, t: 6 },
      2: { c: 0, t: 25 },
      3: { c: 0, t: 39 },
      4: { c: 0, t: 30 },
      5: { c: 0, t: 30 },
      6: { c: 0, t: 16 },
      7: { c: 0, t: 54 },
    };

    questions.forEach((q) => {
      const correctAns = (q.correct_answer || q.correctOption || '').trim().toUpperCase();
      const userAns = answers[q.id];
      const part = getPartByQuestionId(q.id);

      if (userAns === correctAns) {
        if (part <= 4) listeningCorrect++;
        else readingCorrect++;
        partsAccuracy[part].c++;
      }
    });

    const totalCorrect = listeningCorrect + readingCorrect;
    const listeningScore = estimateSkillScore(listeningCorrect);
    const readingScore = estimateSkillScore(readingCorrect);
    const totalToeicScore = listeningScore + readingScore;

    setScoreResult({
      totalCorrect,
      listeningCorrect,
      readingCorrect,
      listeningScore,
      readingScore,
      totalToeicScore,
      partsAccuracy,
    });
    setIsSubmitted(true);
    setShowSubmitModal(false);
    setShowReportModal(true);
    soundEngine.playVictory();

    try {
      const userId = localStorage.getItem('userId');
      if (userId) {
        const targetLessonId = `exam_${book}_test_${testId}`;
        const progressRef = doc(db, 'users', userId, 'progress', targetLessonId);
        await setDoc(
          progressRef,
          {
            status: 'completed',
            score: totalCorrect,
            estimatedToeic: totalToeicScore,
            partsAccuracy,
            totalQuestions: 200,
            completedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      }
    } catch (error) {
      console.error('Lỗi khi lưu kết quả hoàn thành:', error);
    }
  };
  const surfaceCard = darkMode
    ? 'bg-slate-900/80 border-white/10 text-slate-100 backdrop-blur-xl'
    : 'bg-white/95 border-slate-200/90 text-slate-800 backdrop-blur-md';
  const subText = darkMode ? 'text-slate-400' : 'text-slate-500';
  const headingText = darkMode ? 'text-white' : 'text-slate-800';

  if (loading) {
    return (
      <div className={`${roboto.className} h-screen flex flex-col items-center justify-center gap-3 ${darkMode ? 'bg-[#060b14] text-slate-300' : 'bg-[#f4f7f9] text-slate-600'}`}>
        <div className="w-11 h-11 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-black tracking-widest uppercase">Đang nạp phòng thi chuẩn IIG...</p>
      </div>
    );
  }

  const currentQuestions = questions.filter((q) => getPartByQuestionId(q.id) === activePart);
  const groupedQuestions = [];
  let currentGroup = null;

  currentQuestions.forEach((q) => {
    const gId = q.group_id || `single_${q.id}`;

    if (!currentGroup || currentGroup.groupId !== gId) {
      if (currentGroup) groupedQuestions.push(currentGroup);
      currentGroup = {
        groupId: gId,
        passageContent: q.passage_content || '',
        imageUrl: q.image_url || '',
        questions: [],
      };
    }
    if (!currentGroup.passageContent && q.passage_content) currentGroup.passageContent = q.passage_content;
    if (!currentGroup.imageUrl && q.image_url) currentGroup.imageUrl = q.image_url;
    currentGroup.questions.push(q);
  });
  if (currentGroup) groupedQuestions.push(currentGroup);

  const answeredCount = Object.keys(answers).length;
  const flaggedCount = Object.values(flagged).filter(Boolean).length;

  const filterQuestionBubble = (id) => {
    if (paletteFilter === 'unanswered') return !answers[id];
    if (paletteFilter === 'flagged') return !!flagged[id];
    return true;
  };

  return (
    <div className={`${roboto.className} h-screen flex flex-col relative overflow-hidden transition-colors duration-300 ${darkMode ? 'bg-[#060b14] text-slate-100' : 'bg-[#f4f7f9] text-slate-900'}`}>
      {/* LỚP NỀN LƯỚI TỌA ĐỘ & CỰC QUANG */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div
          className={`absolute inset-0 bg-[size:36px_36px] ${
            darkMode
              ? 'bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)]'
              : 'bg-[linear-gradient(to_right,rgba(15,23,42,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.045)_1px,transparent_1px)]'
          }`}
        />
        <div className="absolute -top-24 left-1/4 w-[420px] h-[420px] rounded-full blur-3xl bg-emerald-400/15" />
        <div className="absolute bottom-0 right-10 w-[440px] h-[440px] rounded-full blur-3xl bg-cyan-400/15" />
      </div>

      {/* FLOATING GLASS HEADER PHÒNG THI */}
      <header className="relative z-20 shrink-0 px-3 pt-3 md:px-5">
        <div
          className={`h-15 rounded-2xl border px-3.5 md:px-5 py-2 flex items-center justify-between gap-3 backdrop-blur-2xl shadow-lg ${
            darkMode
              ? 'bg-slate-900/85 border-emerald-400/25 shadow-black/30'
              : 'bg-white/90 border-slate-200/90 shadow-slate-200/50'
          }`}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.back()}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                darkMode
                  ? 'bg-white/10 border-white/10 text-slate-200 hover:bg-white/20'
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ← Thoát
            </button>

            <div className="hidden sm:block h-5 w-px bg-slate-400/30" />

            <div className="hidden sm:block">
              <h1 className={`font-black text-xs lg:text-sm uppercase tracking-tight ${headingText}`}>
                🎯 {book} — TEST {testId}
              </h1>
              {isSubmitted ? (
                <p className="text-[10px] text-emerald-400 font-black uppercase">✅ CHẾ ĐỘ XEM LẠI & GIẢI THÍCH</p>
              ) : (
                <p className="text-[10px] text-cyan-400 font-extrabold uppercase">
                  {mode === 'full' ? '🔥 Thi Thật 120 Phút' : '🌱 Luyện Tập Tự Do'}
                </p>
              )}
            </div>
          </div>

          {/* Thanh chuyển Part 1 - Part 7 */}
          <div className={`hidden md:flex p-1 rounded-xl border gap-1 ${darkMode ? 'bg-slate-950/70 border-white/10' : 'bg-slate-100 border-slate-200'}`}>
            {[1, 2, 3, 4, 5, 6, 7].map((part) => (
              <button
                key={part}
                onClick={() => setActivePart(part)}
                className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-all cursor-pointer ${
                  activePart === part
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-xs'
                    : darkMode
                    ? 'text-slate-400 hover:text-white hover:bg-white/5'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Part {part}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`flex items-center gap-1.5 border px-3 py-1.5 rounded-xl ${
                timeLeft < 300 && !isSubmitted
                  ? 'bg-rose-500/20 text-rose-400 border-rose-400/40 animate-pulse'
                  : darkMode
                  ? 'bg-white/5 text-slate-200 border-white/10'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <span className="text-sm hidden sm:inline">⏱️</span>
              <span className="font-mono font-black text-sm lg:text-base tracking-wider">{formatTime(timeLeft)}</span>
            </div>

            <button
              onClick={() => {
                const next = !darkMode;
                setDarkMode(next);
                localStorage.setItem('homeDarkMode', String(next));
              }}
              className={`p-2 rounded-xl border text-xs transition cursor-pointer ${
                darkMode ? 'bg-white/10 border-white/15 text-amber-300' : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
              title="Đổi giao diện Sáng / Đêm"
            >
              {darkMode ? '☀️' : '🌙'}
            </button>

            {!isSubmitted ? (
              <button
                onClick={() => setShowSubmitModal(true)}
                className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-xs lg:text-sm px-4 py-2 rounded-xl shadow-md shadow-emerald-500/20 transition cursor-pointer"
              >
                Nộp Bài ✔
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowScorecardModal(true)}
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-3 py-2 rounded-xl shadow-md transition cursor-pointer"
                >
                  📸 Phiếu điểm
                </button>
                <button
                  onClick={() => setShowReportModal(true)}
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-3 py-2 rounded-xl shadow-md transition cursor-pointer"
                >
                  📊 Kết quả
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Thanh chuyển Part cho thiết bị di động */}
        <div className="flex md:hidden gap-1.5 overflow-x-auto py-2">
          {[1, 2, 3, 4, 5, 6, 7].map((part) => (
            <button
              key={part}
              onClick={() => setActivePart(part)}
              className={`px-3 py-1 rounded-xl text-xs font-extrabold shrink-0 border ${
                activePart === part
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : darkMode
                  ? 'bg-slate-900/80 border-white/10 text-slate-300'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              Part {part}
            </button>
          ))}
        </div>
      </header>

      {/* WORKSPACE CHÍNH */}
      <div className="relative z-10 flex-1 flex overflow-hidden mt-2">
        <div className="flex-1 flex flex-col overflow-y-auto p-4 lg:p-6">
          <div className="max-w-6xl mx-auto w-full">
            {/* TRÌNH PHÁT AUDIO PHÒNG THI CHO PART 1 - PART 4 */}
            {activePart <= 4 && testInfo?.full_audio_url && (
              <div className={`p-4 lg:p-5 rounded-3xl border shadow-xl mb-6 sticky top-0 z-20 ${surfaceCard}`}>
                <audio
                  ref={audioRef}
                  key={testInfo.full_audio_url}
                  src={testInfo.full_audio_url.replace(/\s+/g, '')}
                  onTimeUpdate={(e) => setAudioProgress(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => setAudioDuration(e.currentTarget.duration)}
                  onEnded={() => setIsPlayingAudio(false)}
                  onPlay={() => setIsPlayingAudio(true)}
                  onPause={() => setIsPlayingAudio(false)}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={toggleAudioPlay}
                      className={`px-4 py-2 rounded-xl font-black text-xs flex items-center gap-2 transition cursor-pointer shadow-sm ${
                        isPlayingAudio
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:brightness-110'
                      }`}
                    >
                      <span>{isPlayingAudio ? '⏸️ Tạm dừng' : '▶️ Nghe Audio Đề Thi'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => skipAudioSeconds(-5)}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        darkMode ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15' : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      ⏪ -5s
                    </button>

                    <button
                      type="button"
                      onClick={() => skipAudioSeconds(5)}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        darkMode ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15' : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      +5s ⏩
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {[0.75, 1, 1.2].map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setPlaybackRate(rate)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                          playbackRate === rate
                            ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-400'
                            : darkMode
                            ? 'bg-white/5 border-white/10 text-slate-400'
                            : 'bg-slate-100 border-slate-200 text-slate-600'
                        }`}
                      >
                        {rate === 0.75 ? '🐢 0.75x' : `${rate}x`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3 text-[11px] font-mono">
                  <span className={subText}>{formatAudioTime(audioProgress)}</span>
                  <input
                    type="range"
                    min={0}
                    max={audioDuration || 100}
                    step={0.1}
                    value={audioProgress}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      setAudioProgress(t);
                      if (audioRef.current) audioRef.current.currentTime = t;
                    }}
                    className="flex-1 accent-emerald-400 cursor-pointer h-1.5 rounded-lg"
                  />
                  <span className={subText}>{formatAudioTime(audioDuration)}</span>
                </div>
              </div>
            )}

            <div className="mb-5 flex flex-wrap justify-between items-center gap-2">
              <div className="flex items-center gap-3">
                <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-500 border border-emerald-400/30">
                  PART {activePart}
                </span>
                <h2 className={`text-lg sm:text-xl font-black ${headingText}`}>
                  {activePart <= 4 ? 'Listening Comprehension' : 'Reading Comprehension'}
                </h2>
              </div>
              {isSubmitted && (
                <span className="text-xs font-black text-emerald-400 bg-emerald-500/15 px-3 py-1.5 rounded-xl border border-emerald-400/30">
                  💡 Đang hiển thị đáp án & giải thích chi tiết
                </span>
              )}
            </div>

            {groupedQuestions.map((group) => {
              const isListeningWithText = activePart === 3 || activePart === 4;
              const showPassage = group.passageContent && (activePart >= 5 || (isListeningWithText && isSubmitted));
              const showImage = !!group.imageUrl;
              const hasContext = showPassage || showImage;

              return (
                <div
                  key={group.groupId}
                  className={`rounded-3xl border shadow-xl mb-7 overflow-hidden flex flex-col ${hasContext ? 'lg:flex-row' : ''} ${surfaceCard}`}
                >
                  {hasContext && (
                    <div
                      className={`w-full lg:w-1/2 p-6 lg:p-7 border-b lg:border-b-0 lg:border-r flex flex-col justify-start ${
                        darkMode ? 'bg-slate-950/65 border-white/10' : 'bg-slate-50/90 border-slate-200'
                      }`}
                    >
                      {showImage && (
                        <div className="flex flex-col gap-5">
                          {group.imageUrl.split(/[|\n,]+/).map((imgUrl, idx) => {
                            const cleanUrl = imgUrl.trim();
                            if (!cleanUrl) return null;
                            return (
                              <img
                                key={idx}
                                src={cleanUrl}
                                alt={`TOEIC Resource ${idx + 1}`}
                                className="max-w-full rounded-2xl shadow-md border border-slate-500/20 mx-auto"
                              />
                            );
                          })}
                        </div>
                      )}

                      {showPassage && (
                        <div className={`${showImage ? 'mt-5 pt-5 border-t border-dashed border-slate-500/25' : ''}`}>
                          {isListeningWithText && isSubmitted && (
                            <div className="text-[11px] font-black text-cyan-400 uppercase mb-2 tracking-widest">
                              🎧 Transcript / Audio Script
                            </div>
                          )}
                          <div
                            className={`prose max-w-none text-sm lg:text-base leading-loose whitespace-pre-wrap ${
                              darkMode ? 'text-slate-200' : 'text-slate-800'
                            }`}
                            dangerouslySetInnerHTML={{ __html: group.passageContent }}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className={`w-full p-6 lg:p-7 ${hasContext ? 'lg:w-1/2' : ''}`}>
                    {group.questions.map((q, idx) => {
                      const isListeningNoText = (activePart === 1 || activePart === 2) && !isSubmitted;
                      const optionKeys = activePart === 2 ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];

                      const correctAns = (q.correct_answer || q.correctOption || '').trim().toUpperCase();
                      const userAns = answers[q.id];
                      const isCorrect = userAns === correctAns;

                      return (
                        <div
                          key={q.id}
                          id={`question-${q.id}`}
                          className={`relative group ${idx !== 0 ? 'mt-8 pt-8 border-t border-dashed border-slate-500/25' : ''}`}
                        >
                          {!isSubmitted && (
                            <button
                              onClick={() => toggleFlag(q.id)}
                              title="Cắm cờ xem lại"
                              className={`absolute top-0 right-0 px-2.5 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                                flagged[q.id]
                                  ? 'bg-amber-500/20 text-amber-400 border border-amber-400/40'
                                  : 'opacity-40 hover:opacity-100'
                              }`}
                            >
                              🚩
                            </button>
                          )}

                          <div className="flex gap-3 mb-4 pr-10">
                            <span
                              className={`w-8 h-8 shrink-0 font-black rounded-xl flex items-center justify-center text-xs shadow-sm ${
                                isSubmitted
                                  ? isCorrect
                                    ? 'bg-emerald-500 text-slate-950'
                                    : 'bg-rose-500 text-white'
                                  : 'bg-gradient-to-br from-emerald-500 to-teal-500 text-slate-950'
                              }`}
                            >
                              {q.id}
                            </span>
                            <p
                              className={`font-bold text-sm lg:text-base leading-relaxed mt-1 ${
                                isListeningNoText ? `${subText} italic` : headingText
                              }`}
                            >
                              {isListeningNoText ? 'Mark your answer on your answer sheet.' : q.question || `Question ${q.id}`}
                            </p>
                          </div>

                          <div className={`pl-11 ${isListeningNoText ? 'flex flex-wrap gap-3.5' : 'grid grid-cols-1 gap-2.5'}`}>
                            {optionKeys.map((opt) => {
                              const optionText = q[`option${opt}`] || q[`option_${opt.toLowerCase()}`];
                              if (!isListeningNoText && !optionText) return null;

                              const isSelected = userAns === opt;
                              const isTrueOption = correctAns === opt;

                              let btnClass = darkMode
                                ? 'border-white/10 bg-white/5 hover:border-emerald-400/60 hover:bg-white/10 text-slate-200'
                                : 'border-slate-200 bg-white hover:border-emerald-400 hover:bg-slate-50 text-slate-700';
                              let badgeClass = darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600';

                              if (isSubmitted) {
                                if (isTrueOption) {
                                  btnClass = 'border-emerald-400 bg-emerald-500/20 text-emerald-300 font-bold shadow-md';
                                  badgeClass = 'bg-emerald-500 text-slate-950';
                                } else if (isSelected && !isTrueOption) {
                                  btnClass = 'border-rose-400 bg-rose-500/20 text-rose-300 line-through font-semibold';
                                  badgeClass = 'bg-rose-500 text-white';
                                } else {
                                  btnClass = 'border-white/5 opacity-50';
                                }
                              } else if (isSelected) {
                                btnClass = 'border-emerald-400 bg-emerald-500/15 text-emerald-300 shadow-sm';
                                badgeClass = 'bg-emerald-500 text-slate-950';
                              }

                              if (isListeningNoText) {
                                return (
                                  <button
                                    key={opt}
                                    onClick={() => handleSelectOption(q.id, opt)}
                                    disabled={isSubmitted}
                                    className={`w-12 h-12 shrink-0 flex items-center justify-center border-2 rounded-2xl font-black text-base transition-all cursor-pointer ${
                                      isSubmitted ? '' : 'hover:scale-105'
                                    } ${btnClass}`}
                                  >
                                    {opt}
                                  </button>
                                );
                              }

                              return (
                                <button
                                  key={opt}
                                  onClick={() => handleSelectOption(q.id, opt)}
                                  disabled={isSubmitted}
                                  className={`flex items-start gap-3 p-3.5 border-2 rounded-2xl transition-all text-left cursor-pointer ${btnClass}`}
                                >
                                  <span
                                    className={`w-6 h-6 shrink-0 flex items-center justify-center rounded-lg text-xs font-black transition-colors ${badgeClass}`}
                                  >
                                    {opt}
                                  </span>
                                  <span className="leading-relaxed text-xs lg:text-sm font-medium" dangerouslySetInnerHTML={{ __html: optionText }} />
                                </button>
                              );
                            })}
                          </div>

                          {isSubmitted && q.explanation && (
                            <div className="pl-11 mt-4">
                              <div
                                className={`p-4 rounded-2xl border ${
                                  darkMode ? 'border-emerald-400/30 bg-emerald-500/10 text-slate-200' : 'border-emerald-200 bg-emerald-50 text-slate-800'
                                }`}
                              >
                                <div className="text-[11px] font-black text-emerald-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                                  <span>💡</span> GIẢI THÍCH CHI TIẾT
                                </div>
                                <div className="text-xs sm:text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: q.explanation }} />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* SIDEBAR BẢNG TRẢ LỜI 200 CÂU */}
        <aside
          className={`hidden lg:flex w-80 border-l flex-col shrink-0 z-20 backdrop-blur-2xl ${
            darkMode ? 'bg-slate-900/85 border-white/10' : 'bg-white/95 border-slate-200'
          }`}
        >
          <div className={`p-4 border-b ${darkMode ? 'border-white/10 bg-slate-950/40' : 'border-slate-100 bg-slate-50'}`}>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className={`font-black text-sm uppercase tracking-wider ${headingText}`}>🧭 Phiếu Trả Lời</h3>
              <span className="text-xs font-black text-emerald-500">{answeredCount}/200</span>
            </div>

            {!isSubmitted ? (
              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-extrabold">
                <button
                  onClick={() => setPaletteFilter('all')}
                  className={`py-1.5 rounded-lg border cursor-pointer ${
                    paletteFilter === 'all' ? 'bg-emerald-500 text-slate-950 border-emerald-400' : `${subText} border-transparent`
                  }`}
                >
                  Tất cả
                </button>
                <button
                  onClick={() => setPaletteFilter('unanswered')}
                  className={`py-1.5 rounded-lg border cursor-pointer ${
                    paletteFilter === 'unanswered' ? 'bg-cyan-400 text-slate-950 border-cyan-300' : `${subText} border-transparent`
                  }`}
                >
                  Chưa làm ({200 - answeredCount})
                </button>
                <button
                  onClick={() => setPaletteFilter('flagged')}
                  className={`py-1.5 rounded-lg border cursor-pointer ${
                    paletteFilter === 'flagged' ? 'bg-amber-400 text-slate-950 border-amber-300' : `${subText} border-transparent`
                  }`}
                >
                  🚩 ({flaggedCount})
                </button>
              </div>
            ) : (
              <div className="flex justify-between text-xs font-black p-2 rounded-xl bg-emerald-500/10 border border-emerald-400/25">
                <span className="text-emerald-400">✅ {scoreResult?.totalCorrect} Đúng</span>
                <span className="text-rose-400">❌ {200 - (scoreResult?.totalCorrect || 0)} Sai/Bỏ</span>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <h4 className="text-[10px] font-black text-cyan-400 uppercase tracking-widest mb-2.5">🎧 LISTENING (1–100)</h4>
            <div className="grid grid-cols-5 gap-1.5 mb-6">
              {[...Array(100)].map((_, i) => {
                const id = i + 1;
                if (!filterQuestionBubble(id)) return null;
                const userAns = answers[id];

                let bubbleClass = darkMode
                  ? 'border-white/10 bg-white/5 text-slate-400 hover:border-emerald-400'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400';

                if (isSubmitted) {
                  const q = questions.find((q) => parseInt(q.id) === id);
                  const isCorrect = q && userAns === (q.correct_answer || q.correctOption || '').trim().toUpperCase();
                  if (isCorrect) bubbleClass = 'bg-emerald-500/25 border-emerald-400 text-emerald-300';
                  else bubbleClass = 'bg-rose-500/25 border-rose-400 text-rose-300';
                } else if (userAns) {
                  bubbleClass = 'bg-emerald-500 text-slate-950 border-emerald-400 font-black';
                }

                return (
                  <button
                    key={id}
                    onClick={() => scrollToQuestion(id)}
                    className={`aspect-square border rounded-xl flex flex-col items-center justify-center transition-all relative cursor-pointer ${bubbleClass}`}
                  >
                    <span className="text-[11px] font-bold">{id}</span>
                    {userAns && <span className="text-[9px] font-black leading-none">{userAns}</span>}
                    {flagged[id] && !isSubmitted && (
                      <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 rounded-full" />
                    )}
                  </button>
                );
              })}
            </div>

            <h4 className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-2.5">📖 READING (101–200)</h4>
            <div className="grid grid-cols-5 gap-1.5 pb-10">
              {[...Array(100)].map((_, i) => {
                const id = i + 101;
                if (!filterQuestionBubble(id)) return null;
                const userAns = answers[id];

                let bubbleClass = darkMode
                  ? 'border-white/10 bg-white/5 text-slate-400 hover:border-emerald-400'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400';

                if (isSubmitted) {
                  const q = questions.find((q) => parseInt(q.id) === id);
                  const isCorrect = q && userAns === (q.correct_answer || q.correctOption || '').trim().toUpperCase();
                  if (isCorrect) bubbleClass = 'bg-emerald-500/25 border-emerald-400 text-emerald-300';
                  else bubbleClass = 'bg-rose-500/25 border-rose-400 text-rose-300';
                } else if (userAns) {
                  bubbleClass = 'bg-cyan-400 text-slate-950 border-cyan-300 font-black';
                }

                return (
                  <button
                    key={id}
                    onClick={() => scrollToQuestion(id)}
                    className={`aspect-square border rounded-xl flex flex-col items-center justify-center transition-all relative cursor-pointer ${bubbleClass}`}
                  >
                    <span className="text-[10px] font-bold">{id}</span>
                    {userAns && <span className="text-[9px] font-black leading-none">{userAns}</span>}
                    {flagged[id] && !isSubmitted && (
                      <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 rounded-full" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* POPUP XÁC NHẬN NỘP BÀI */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className={`rounded-3xl p-7 max-w-sm w-full border shadow-2xl text-center ${darkMode ? 'bg-slate-900 border-white/15 text-white' : 'bg-white border-slate-100 text-slate-800'}`}>
            <div className="w-16 h-16 bg-amber-500/20 text-amber-400 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4">
              🤔
            </div>
            <h3 className="text-xl font-black mb-2">Xác nhận nộp bài thi?</h3>
            <p className={`text-xs sm:text-sm mb-6 leading-relaxed ${subText}`}>
              Bạn đã hoàn thành <strong className="text-emerald-400">{answeredCount}/200</strong> câu hỏi.
              <br />
              Vẫn còn <strong className="text-rose-400">{200 - answeredCount}</strong> câu chưa chọn đáp án.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowSubmitModal(false)}
                className={`flex-1 py-3 font-bold text-xs rounded-xl transition cursor-pointer ${
                  darkMode ? 'bg-white/10 text-slate-300 hover:bg-white/20' : 'bg-slate-100 text-slate-600'
                }`}
              >
                Làm tiếp
              </button>
              <button
                onClick={calculateAndSubmit}
                className="flex-1 py-3 font-black text-xs text-slate-950 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 rounded-xl transition shadow-md cursor-pointer"
              >
                Nộp bài ngay 🚀
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MÀN HÌNH BÁO CÁO ĐIỂM SỐ QUY ĐỔI 990 */}
      {showReportModal && scoreResult && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-md p-4 overflow-y-auto">
          <div className="text-center mb-6">
            <span className="inline-block text-xs font-black uppercase px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/30 mb-2">
              🏆 Bảng Phân Tích Kết Quả Chuẩn IIG
            </span>
            <h1 className="text-3xl md:text-5xl font-black text-white tracking-tight uppercase">Hoàn Thành Đề Thi</h1>
          </div>

          <div className={`rounded-3xl p-6 sm:p-8 max-w-2xl w-full border shadow-2xl flex flex-col md:flex-row gap-7 items-center relative overflow-hidden ${darkMode ? 'bg-slate-900 border-emerald-400/30 text-white' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-emerald-400 via-cyan-400 to-amber-400" />

            <div className="flex-1 text-center border-b md:border-b-0 md:border-r border-slate-500/20 pb-6 md:pb-0 md:pr-7">
              <div className={`text-xs font-black uppercase tracking-widest mb-1 ${subText}`}>Điểm Quy Đổi Ước Tính</div>
              <div className="text-5xl sm:text-6xl font-black text-emerald-400 mb-1">
                {scoreResult.totalToeicScore}
                <span className="text-xl text-slate-400">/990</span>
              </div>
              <p className={`text-xs font-bold mb-4 ${subText}`}>
                Số câu đúng: <strong className={headingText}>{scoreResult.totalCorrect}/200 câu</strong>
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs font-black">
                <div className="bg-cyan-500/15 text-cyan-400 border border-cyan-400/30 px-3 py-2 rounded-xl">
                  🎧 LC: {scoreResult.listeningScore} ({scoreResult.listeningCorrect}/100)
                </div>
                <div className="bg-emerald-500/15 text-emerald-400 border border-emerald-400/30 px-3 py-2 rounded-xl">
                  📖 RC: {scoreResult.readingScore} ({scoreResult.readingCorrect}/100)
                </div>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3.5">
              <h4 className={`text-xs font-black uppercase tracking-widest ${subText}`}>Hiệu suất theo từng Part</h4>
              {[1, 2, 3, 4, 5, 6, 7].map((part) => {
                const stat = scoreResult.partsAccuracy[part];
                const percent = Math.round((stat.c / stat.t) * 100);
                const barColor = percent >= 80 ? 'bg-emerald-400' : percent >= 50 ? 'bg-amber-400' : 'bg-rose-400';
                return (
                  <div key={part} className="flex items-center gap-3">
                    <span className={`text-[10px] font-black w-12 ${subText}`}>PART {part}</span>
                    <div className="flex-1 h-2 bg-slate-500/20 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${percent}%` }} />
                    </div>
                    <span className="text-[11px] font-mono font-bold w-10 text-right">
                      {stat.c}/{stat.t}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => router.push('/home')}
              className="px-6 py-3 font-bold text-xs text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition shadow-lg cursor-pointer"
            >
              ← Về trang chủ
            </button>
            <button
              onClick={() => setShowScorecardModal(true)}
              className="px-6 py-3 font-black text-xs text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition shadow-lg cursor-pointer"
            >
              📸 Xuất ảnh bảng điểm
            </button>
            <button
              onClick={() => setShowReportModal(false)}
              className="px-7 py-3 font-black text-xs text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-110 rounded-xl transition shadow-lg cursor-pointer"
            >
              Xem giải thích chi tiết 🔍
            </button>
          </div>
        </div>
      )}

      {/* MODAL XUẤT ẢNH PHIẾU BÁO ĐIỂM */}
      <ScorecardModal
        isOpen={showScorecardModal}
        onClose={() => setShowScorecardModal(false)}
        studentName={typeof window !== 'undefined' ? localStorage.getItem('userId') || 'Học viên' : 'Học viên'}
        bookName={book}
        testId={testId}
        scoreResult={scoreResult}
      />
    </div>
  );
}

export default function ExamPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-[#060b14] text-slate-400 text-xs font-bold">
          Đang khởi tạo phòng thi...
        </div>
      }
    >
      <ExamContent />
    </Suspense>
  );
}