'use client';

import React, { Suspense, useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Roboto } from 'next/font/google';
import { db } from '@/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import Papa from 'papaparse';

const roboto = Roboto({
  weight: ['400', '500', '700', '900'],
  subsets: ['vietnamese'],
  display: 'swap',
});

const LISTENING_PARTS_NAV = [
  { key: 'dictation_p1', label: 'Part 1', icon: '🖼️' },
  { key: 'dictation_p2', label: 'Part 2', icon: '🗣️' },
  { key: 'dictation_p3', label: 'Part 3', icon: '👥' },
  { key: 'dictation_p4', label: 'Part 4', icon: '🎙️' },
];

const READING_PARTS_NAV = [
  { key: 'test_p5', label: 'Part 5', icon: '✍️' },
  { key: 'test_p6', label: 'Part 6', icon: '📄' },
  { key: 'test_p7', label: 'Part 7', icon: '📰' },
];

const GRAMMAR_TITLES = {
  1: 'Từ loại',
  2: 'Từ hạn định & Mạo từ',
  3: 'Các Thì',
  4: 'Đại từ',
  5: 'Câu bị động',
  6: 'Câu tường thuật',
  7: 'Câu điều kiện',
  8: 'Mệnh đề quan hệ',
  9: 'Giới từ',
  10: 'Liên từ',
  11: 'Cấu tạo câu',
  12: 'Hòa hợp chủ vị',
  13: 'Các loại so sánh',
};

function ExerciseContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  let partKey = searchParams.get('part') || 'dictation_p1';
  const isResume = searchParams.get('resume') === 'true';
  const CURRENT_USER_ID = typeof window !== 'undefined' ? localStorage.getItem('userId') : null;

  if (partKey.includes('quiz_')) {
    partKey = partKey.replace('quiz_', 'test_');
  }

  const [darkMode, setDarkMode] = useState(true);
  const [data, setData] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showResult, setShowResult] = useState(false);
  const [questionStatusMap, setQuestionStatusMap] = useState({}); // { [idx]: 'correct' | 'wrong' }

  // Audio Studio states (Part 1 - Part 4)
  const audioRef = useRef(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);

  // States các phần Part 1-6
  const [userInput, setUserInput] = useState('');
  const [inputQ, setInputQ] = useState('');
  const [inputA, setInputA] = useState('');
  const [inputB, setInputB] = useState('');
  const [inputC, setInputC] = useState('');
  const [part3Inputs, setPart3Inputs] = useState([]);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [streak, setStreak] = useState(0);
  const [part6Answers, setPart6Answers] = useState({ 1: '', 2: '', 3: '', 4: '' });
  const [totalScore, setTotalScore] = useState(0);
  const [showTranslation, setShowTranslation] = useState(true);

  // States cho Part 7
  const [activeTab, setActiveTab] = useState(1);
  const [currentQIndexP7, setCurrentQIndexP7] = useState(1);
  const [part7Answers, setPart7Answers] = useState({ 1: null, 2: null, 3: null, 4: null, 5: null });

  // States cho chế độ Ngữ pháp Sinh tồn (Time Attack)
  const [timeLeft, setTimeLeft] = useState(60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [survivalGameOver, setSurvivalGameOver] = useState(false);
  const [survivalGameWon, setSurvivalGameWon] = useState(false);
  const [flashState, setFlashState] = useState(null);

  // Modal hoàn thành đồng bộ với Vocabulary
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [completedScoreDisplay, setCompletedScoreDisplay] = useState(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('homeDarkMode');
      if (savedTheme !== null) setDarkMode(savedTheme === 'true');
    }
  }, []);

  // NẠP DỮ LIỆU TỪ FIREBASE VÀ GOOGLE SHEETS CSV
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setData([]);
      setCurrentIndex(0);
      setShowResult(false);
      setQuestionStatusMap({});
      setUserInput('');
      setInputQ('');
      setInputA('');
      setInputB('');
      setInputC('');
      setPart3Inputs([]);
      setSelectedAnswer(null);
      setStreak(0);
      setPart6Answers({ 1: '', 2: '', 3: '', 4: '' });
      setPart7Answers({ 1: null, 2: null, 3: null, 4: null, 5: null });
      setActiveTab(1);
      setCurrentQIndexP7(1);
      setTotalScore(0);
      setIsTimerRunning(false);
      setSurvivalGameOver(false);
      setSurvivalGameWon(false);
      setShowCompleteModal(false);
      setIsPlayingAudio(false);
      setAudioProgress(0);

      try {
        const docSnap = await getDoc(doc(db, 'exercise_lessons', partKey));
        if (docSnap.exists()) {
          const rawUrl = docSnap.data().exerciseUrl;
          if (!rawUrl) throw new Error('Chưa có link dữ liệu');

          let exportCsvUrl = rawUrl;
          if (rawUrl.includes('/pubhtml')) {
            exportCsvUrl = rawUrl.replace('/pubhtml', '/pub?output=csv');
          } else if (rawUrl.includes('/edit')) {
            exportCsvUrl = rawUrl.split('/edit')[0] + '/export?format=csv';
          } else if (rawUrl.includes('/d/') && !rawUrl.includes('/export') && !rawUrl.includes('/pub')) {
            const match = rawUrl.match(/\/d\/(?!e\/)([a-zA-Z0-9-_]+)/);
            if (match && match[1]) {
              exportCsvUrl = `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv`;
            }
          }

          const response = await fetch(exportCsvUrl);
          const csvText = await response.text();

          Papa.parse(csvText, {
            header: true,
            skipEmptyLines: true,
            complete: async (results) => {
              const normalizedData = results.data.map((row) => {
                const newRow = {};
                Object.keys(row).forEach((key) => {
                  newRow[key.trim().toLowerCase()] = row[key];
                });
                return newRow;
              });

              const validData = normalizedData.filter(
                (r) => r.id || r.question || r.transcript || r.maskedsentence || r.content || r.content_1
              );

              if (validData.length > 0) {
                setData(validData);
                let savedIndex = 0;
                let savedScore = 0;
                if (CURRENT_USER_ID && isResume) {
                  const progressSnap = await getDoc(doc(db, 'users', CURRENT_USER_ID, 'progress', `exercise_${partKey}`));
                  if (progressSnap.exists()) {
                    const progData = progressSnap.data();
                    if (progData.currentIndex) savedIndex = progData.currentIndex;
                    if (progData.score) savedScore = progData.score;
                  }
                }
                setCurrentIndex(savedIndex);
                setTotalScore(savedScore);
              }
              setLoading(false);
            },
            error: () => {
              setLoading(false);
            },
          });
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error(err);
        setLoading(false);
      }
    }
    loadData();
  }, [partKey, isResume, CURRENT_USER_ID]);

  // LƯU TIẾN TRÌNH (IN PROGRESS) TỰ ĐỘNG
  useEffect(() => {
    async function saveProgress() {
      if (!CURRENT_USER_ID || loading || data.length === 0) return;
      if (currentIndex > 0 && currentIndex < data.length - 1) {
        try {
          await setDoc(
            doc(db, 'users', CURRENT_USER_ID, 'progress', `exercise_${partKey}`),
            {
              status: 'in_progress',
              currentIndex: currentIndex,
              score: totalScore,
              totalQuestions: data.length,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        } catch (error) {
          console.error('Lỗi khi lưu tiến trình:', error);
        }
      }
    }
    saveProgress();
  }, [currentIndex, CURRENT_USER_ID, partKey, loading, data.length, totalScore]);

  // ENGINE ĐẾM NGƯỢC CHO CHẾ ĐỘ SINH TỒN
  useEffect(() => {
    if (!isTimerRunning || survivalGameOver || survivalGameWon) return;

    if (timeLeft <= 0) {
      setIsTimerRunning(false);
      setSurvivalGameOver(true);
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, isTimerRunning, survivalGameOver, survivalGameWon]);

  // Áp dụng tốc độ phát Audio khi thay đổi
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, currentIndex]);

  // Phím tắt bàn phím cho Part 5 (1-4 / A-D chọn đáp án, Enter qua bài) & Ctrl+Space phát Audio
  useEffect(() => {
    if (loading || data.length === 0 || showCompleteModal) return;

    const handleGlobalKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'Space') {
        e.preventDefault();
        toggleAudioPlay();
        return;
      }

      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

      const pKeyLower = partKey.toLowerCase();
      if (pKeyLower.includes('p5')) {
        const keyUpper = e.key.toUpperCase();
        const mapOpt = { '1': 'A', A: 'A', '2': 'B', B: 'B', '3': 'C', C: 'C', '4': 'D', D: 'D' };
        if (!showResult && mapOpt[keyUpper]) {
          e.preventDefault();
          handleSelectPart5(mapOpt[keyUpper]);
        } else if (showResult && (e.key === 'Enter' || e.key === 'ArrowRight')) {
          e.preventDefault();
          handleNext();
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [loading, data, currentIndex, showResult, partKey, showCompleteModal]);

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

  // KẾT THÚC BÀI (COMPLETED)
  const handleFinishExercise = async (finalScore = null) => {
    const scoreToSave = finalScore !== null ? finalScore : totalScore;
    setCompletedScoreDisplay({ score: scoreToSave, total: data.length });

    if (CURRENT_USER_ID) {
      try {
        await setDoc(
          doc(db, 'users', CURRENT_USER_ID, 'progress', `exercise_${partKey}`),
          {
            status: 'completed',
            currentIndex: 0,
            score: scoreToSave,
            totalQuestions: data.length,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch (err) {
        console.error(err);
      }
    }
    setShowCompleteModal(true);
  };

  const getVocabList = (vocabString) => {
    if (!vocabString) return [];
    return vocabString
      .split('|')
      .map((item) => {
        const [word, mean] = item.split(':');
        return { word: word?.trim(), mean: mean?.trim() };
      })
      .filter((v) => v.word);
  };

  const handleSwitchPart = (newPartKey) => {
    router.replace(`/exercise?part=${newPartKey}`);
  };

  const handleExit = () => {
    router.push('/home');
  };

  const surfaceCard = darkMode
    ? 'bg-slate-900/80 border-white/10 text-slate-100 backdrop-blur-xl'
    : 'bg-white/95 border-slate-200/90 text-slate-800 backdrop-blur-md';
  const subText = darkMode ? 'text-slate-400' : 'text-slate-500';
  const headingText = darkMode ? 'text-white' : 'text-slate-800';

  if (loading) {
    return (
      <div className={`${roboto.className} min-h-screen flex flex-col items-center justify-center gap-3 text-xs font-bold ${darkMode ? 'bg-[#060b14] text-slate-400' : 'bg-[#f4f7f9] text-slate-500'}`}>
        <div className="w-9 h-9 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin" />
        <span>Đang nạp dữ liệu luyện tập từ Google Sheets...</span>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className={`${roboto.className} min-h-screen flex flex-col items-center justify-center p-6 text-center gap-4 ${darkMode ? 'bg-[#060b14] text-slate-200' : 'bg-[#f4f7f9] text-slate-800'}`}>
        <span className="text-4xl">⚠️</span>
        <h3 className="text-lg font-black">Không tìm thấy dữ liệu bài tập cho mục này</h3>
        <p className={`text-xs max-w-md ${subText}`}>Vui lòng kiểm tra cấu hình link Google Sheets trong Firestore (`exercise_lessons/{partKey}`).</p>
        <button onClick={handleExit} className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer">
          ← Quay lại Trang chủ
        </button>
      </div>
    );
  }

  const currentQ = data[currentIndex] || {};
  const normalizedQ = currentQ;
  const vocabList = getVocabList(normalizedQ.vocabulary);

  // XÁC ĐỊNH CHẾ ĐỘ HOẶC PART BÀI TẬP
  let currentPart = 'PART 1';
  const pKey = partKey.toLowerCase();

  if (pKey.includes('grammar')) currentPart = 'GRAMMAR_SURVIVAL';
  else if (pKey.includes('p7')) currentPart = 'PART 7';
  else if (pKey.includes('p6')) currentPart = 'PART 6';
  else if (pKey.includes('p5')) currentPart = 'PART 5';
  else if (pKey.includes('p4')) currentPart = 'PART 4';
  else if (pKey.includes('p3')) currentPart = 'PART 3';
  else if (pKey.includes('p2')) currentPart = 'PART 2';

  const isListeningMode = ['PART 1', 'PART 2', 'PART 3', 'PART 4'].includes(currentPart);
  const isReadingMode = ['PART 5', 'PART 6', 'PART 7'].includes(currentPart);
  const grammarTopicId = currentPart === 'GRAMMAR_SURVIVAL' ? partKey.replace('grammar_practice_', '') : null;

  const checkMatch = (val, ans) => (val || '').trim().toLowerCase() === (ans || '').trim().toLowerCase();

  const goToQuestion = (index) => {
    setUserInput('');
    setInputQ('');
    setInputA('');
    setInputB('');
    setInputC('');
    setPart3Inputs([]);
    setSelectedAnswer(null);
    setPart6Answers({ 1: '', 2: '', 3: '', 4: '' });
    setPart7Answers({ 1: null, 2: null, 3: null, 4: null, 5: null });
    setActiveTab(1);
    setCurrentQIndexP7(1);
    setShowResult(false);
    setIsPlayingAudio(false);
    setAudioProgress(0);
    setCurrentIndex(index);
  };

  const handleCheckDictation = () => {
    setShowResult(true);
    let isRight = false;

    if (currentPart === 'PART 1') {
      isRight = checkMatch(userInput, normalizedQ.correctanswer);
    } else if (currentPart === 'PART 2') {
      isRight =
        checkMatch(inputQ, normalizedQ.question) &&
        checkMatch(inputA, normalizedQ.optiona) &&
        checkMatch(inputB, normalizedQ.optionb) &&
        checkMatch(inputC, normalizedQ.optionc);
    } else if (currentPart === 'PART 3' || currentPart === 'PART 4') {
      const blanks = (normalizedQ.transcript || '').match(/\[(.*?)\]/g) || [];
      if (blanks.length > 0) {
        const cleanAnswers = blanks.map((b) => b.replace(/^\[|\]$/g, ''));
        isRight = cleanAnswers.every((ans, idx) => checkMatch(part3Inputs[idx], ans));
      }
    }

    if (isRight) setTotalScore((p) => p + 1);
    setQuestionStatusMap((prev) => ({ ...prev, [currentIndex]: isRight ? 'correct' : 'wrong' }));
  };

  const handleSelectPart5 = (option) => {
    if (showResult) return;
    setSelectedAnswer(option);
    setShowResult(true);
    const correctAns = (normalizedQ.correctoption || '').trim().toUpperCase();
    const isRight = option === correctAns;
    if (isRight) {
      setStreak((prev) => prev + 1);
      setTotalScore((prev) => prev + 1);
    } else {
      setStreak(0);
    }
    setQuestionStatusMap((prev) => ({ ...prev, [currentIndex]: isRight ? 'correct' : 'wrong' }));
  };

  // XỬ LÝ LỰA CHỌN TRONG CHẾ ĐỘ SINH TỒN
  const handleSelectSurvival = (option) => {
    if (survivalGameOver || survivalGameWon || flashState) return;
    const correctAns = (normalizedQ.correctoption || '').trim().toUpperCase();
    if (option === correctAns) {
      setFlashState('correct');
      setTimeLeft((prev) => prev + 3);
      setTotalScore((prev) => prev + 1);
      setStreak((prev) => prev + 1);
    } else {
      setFlashState('wrong');
      setTimeLeft((prev) => Math.max(0, prev - 5));
      setStreak(0);
    }
    setTimeout(() => {
      setFlashState(null);
      if (currentIndex < data.length - 1) {
        setCurrentIndex((prev) => prev + 1);
      } else {
        setIsTimerRunning(false);
        setSurvivalGameWon(true);
      }
    }, 450);
  };

  const startSurvivalGame = () => {
    setTimeLeft(60);
    setCurrentIndex(0);
    setTotalScore(0);
    setStreak(0);
    setSurvivalGameOver(false);
    setSurvivalGameWon(false);
    setIsTimerRunning(true);
  };

  const handleSubmitPart6 = () => {
    setShowResult(true);
    let correctCount = 0;
    [1, 2, 3, 4].forEach((qNum) => {
      const correctLetter = (normalizedQ[`q${qNum}_correct`] || '').trim().toUpperCase();
      if (part6Answers[qNum] === correctLetter) correctCount++;
    });
    setTotalScore((prev) => prev + correctCount);
    setQuestionStatusMap((prev) => ({ ...prev, [currentIndex]: correctCount >= 3 ? 'correct' : 'wrong' }));
  };

  const getP7OptionsList = (optStr) => {
    if (!optStr) return [];
    return optStr.split('|').map((o) => o.trim());
  };

  const getP7AvailableQuestionsCount = () => {
    let count = 0;
    for (let i = 1; i <= 5; i++) {
      if (normalizedQ[`q${i}`] && normalizedQ[`q${i}`].trim() !== '') count++;
    }
    return count;
  };
  const availableQCount = getP7AvailableQuestionsCount();

  const handleSubmitPart7 = () => {
    setShowResult(true);
    let correctCount = 0;
    for (let i = 1; i <= availableQCount; i++) {
      const correctLetter = (normalizedQ[`q${i}_correct`] || '').trim().toUpperCase();
      if (part7Answers[i] === correctLetter) correctCount++;
    }
    setTotalScore((prev) => prev + correctCount);
    setQuestionStatusMap((prev) => ({ ...prev, [currentIndex]: correctCount === availableQCount ? 'correct' : 'wrong' }));
  };

  const handleNextP7Question = () => {
    if (currentQIndexP7 < availableQCount) setCurrentQIndexP7((prev) => prev + 1);
    else handleSubmitPart7();
  };

  const handleNext = () => {
    if (currentIndex < data.length - 1) goToQuestion(currentIndex + 1);
    else handleFinishExercise();
  };

  // HÀM RENDER Ô NHẬP LIỆU PART 2
  const renderPart2InputRow = (label, value, setValue, answer) => {
    const isCorrect = showResult && checkMatch(value, answer);
    const isWrong = showResult && !checkMatch(value, answer);
    return (
      <div className="mb-3.5" key={label}>
        <div className="flex items-center gap-3">
          <span
            className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0 ${
              label === 'Q'
                ? 'bg-sky-500/20 text-sky-400 border border-sky-400/30'
                : darkMode
                ? 'bg-white/10 text-slate-300'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {label}
          </span>
          <input
            type="text"
            className={`flex-1 p-3.5 rounded-2xl border-2 outline-none transition-all font-bold text-sm ${
              !showResult
                ? darkMode
                  ? 'bg-slate-950/80 border-white/15 text-white focus:border-sky-400 placeholder-slate-600'
                  : 'bg-white border-slate-200 text-slate-900 focus:border-sky-500 placeholder-slate-400'
                : ''
            } ${isCorrect ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400' : ''} ${
              isWrong ? 'bg-rose-500/15 border-rose-500 text-rose-400' : ''
            }`}
            placeholder={`Chép nội dung ${label === 'Q' ? 'câu hỏi' : 'đáp án ' + label}...`}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={showResult}
          />
        </div>
        {isWrong && (
          <p className="text-xs text-rose-400 font-semibold mt-1.5 ml-11">
            Đáp án đúng: <span className="font-black text-rose-300">{answer}</span>
          </p>
        )}
      </div>
    );
  };

  const renderClozeTest = () => {
    if (!normalizedQ.transcript) {
      return (
        <div className={`p-6 text-center border-2 border-dashed rounded-2xl text-xs font-bold ${subText} ${darkMode ? 'border-white/10' : 'border-slate-200'}`}>
          Không tìm thấy Transcript cho bài nghe này.
        </div>
      );
    }
    const parts = normalizedQ.transcript.split(/\[(.*?)\]/);
    return (
      <div
        className={`p-6 rounded-3xl border mb-6 leading-loose text-base sm:text-lg ${
          darkMode ? 'bg-slate-950/70 border-white/10 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
        }`}
      >
        {parts.map((part, index) => {
          if (index % 2 === 0) {
            return (
              <span key={index}>
                {part.split('<br>').map((line, i, arr) => (
                  <React.Fragment key={i}>
                    {line}
                    {i !== arr.length - 1 && <br />}
                  </React.Fragment>
                ))}
              </span>
            );
          } else {
            const blankIndex = Math.floor(index / 2);
            const isCorrect = showResult && checkMatch(part3Inputs[blankIndex], part);
            const isWrong = showResult && !checkMatch(part3Inputs[blankIndex], part);
            return (
              <span key={index} className="inline-flex items-center mx-1.5 align-middle">
                <input
                  type="text"
                  placeholder={`(${blankIndex + 1})`}
                  className={`px-3 py-1 text-center border-b-2 outline-none font-black transition-all w-32 sm:w-36 rounded-t-lg ${
                    !showResult
                      ? darkMode
                        ? 'border-emerald-400/50 bg-white/5 text-white focus:border-emerald-400 focus:bg-emerald-500/10'
                        : 'border-slate-400 bg-white text-slate-900 focus:border-emerald-500'
                      : ''
                  } ${isCorrect ? 'border-emerald-400 text-emerald-400 bg-emerald-500/15 rounded-lg' : ''} ${
                    isWrong ? 'border-rose-400 text-rose-400 bg-rose-500/15 rounded-lg' : ''
                  }`}
                  value={part3Inputs[blankIndex] || ''}
                  onChange={(e) => {
                    const newInputs = [...part3Inputs];
                    newInputs[blankIndex] = e.target.value;
                    setPart3Inputs(newInputs);
                  }}
                  disabled={showResult}
                />
                {isWrong && (
                  <span className="ml-2 text-xs text-rose-300 font-black bg-rose-500/20 px-2.5 py-1 rounded-lg border border-rose-400/30">
                    {part}
                  </span>
                )}
              </span>
            );
          }
        })}
      </div>
    );
  };
  const renderPart6Document = () => {
    if (!normalizedQ.content) {
      return (
        <div className={`p-6 text-center border-2 border-dashed rounded-2xl text-xs font-bold ${subText} ${darkMode ? 'border-white/10' : 'border-slate-200'}`}>
          Không tìm thấy Đoạn văn cho bài tập này.
        </div>
      );
    }
    const parts = normalizedQ.content.split(/(\[\d+\])/g);
    const docType = (normalizedQ.type || 'Notice').trim().toUpperCase();

    return (
      <div
        className={`p-6 md:p-8 rounded-3xl border shadow-inner mb-6 text-base sm:text-lg leading-relaxed whitespace-pre-line ${
          darkMode ? 'bg-slate-950/75 border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        <div className="mb-4 pb-3 border-b border-slate-500/15 flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-400/30">
            📄 {docType} • Điền từ vào đoạn văn
          </span>
          <span className={`text-xs font-semibold ${subText}`}>Chọn đáp án cho 4 vị trí [1]–[4]</span>
        </div>

        <p>
          {parts.map((part, index) => {
            const match = part.match(/^\[(\d+)\]$/);
            if (match) {
              const qNum = match[1];
              const optKey = `q${qNum}_options`;
              const correctKey = `q${qNum}_correct`;
              const expKey = `q${qNum}_exp`;
              const options = getP7OptionsList(normalizedQ[optKey]);
              const selected = part6Answers[qNum] || '';
              const correctLetter = (normalizedQ[correctKey] || '').trim().toUpperCase();
              const isCorrect = showResult && selected === correctLetter;
              const isWrong = showResult && selected !== correctLetter;
              const correctFullText = options.find((opt) => opt.toUpperCase().startsWith(`${correctLetter}.`)) || correctLetter;

              return (
                <span key={index} className="inline-block mx-1 align-middle relative group z-10">
                  <select
                    className={`px-3 py-1 font-extrabold border-2 rounded-xl outline-none transition-all cursor-pointer text-xs sm:text-sm max-w-xs md:max-w-md appearance-none text-center shadow-sm ${
                      !showResult
                        ? darkMode
                          ? 'bg-amber-500/15 border-amber-400/40 text-amber-300 hover:border-emerald-400'
                          : 'bg-amber-50 border-amber-300 text-amber-900 hover:border-emerald-500'
                        : ''
                    } ${isCorrect ? 'bg-emerald-500/20 border-emerald-400 text-emerald-400' : ''} ${
                      isWrong ? 'bg-rose-500/20 border-rose-400 text-rose-400' : ''
                    }`}
                    value={selected}
                    onChange={(e) => {
                      if (showResult) return;
                      setPart6Answers((prev) => ({ ...prev, [qNum]: e.target.value }));
                    }}
                    disabled={showResult}
                  >
                    <option value="" className="text-slate-900 bg-white">
                      👉 Vị trí [{qNum}]
                    </option>
                    {options.map((opt, i) => {
                      const letter = opt.substring(0, 1).toUpperCase();
                      return (
                        <option key={i} value={letter} className="text-slate-900 bg-white">
                          {opt}
                        </option>
                      );
                    })}
                  </select>
                  {isWrong && normalizedQ[expKey] && (
                    <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block z-50 bg-rose-600 text-white text-xs font-semibold p-3.5 rounded-2xl shadow-2xl w-64 text-center leading-normal">
                      <span className="block font-black border-b border-rose-400 pb-1 mb-1">
                        CÂU {qNum} ĐÁP ÁN ĐÚNG:
                        <br />
                        {correctFullText}
                      </span>
                      <span className="block pt-1">{normalizedQ[expKey]}</span>
                    </div>
                  )}
                </span>
              );
            } else {
              return <span key={index}>{part}</span>;
            }
          })}
        </p>

        {/* Hiện giải thích tổng hợp bên dưới sau khi nộp Part 6 để học sinh dễ đọc trên cả điện thoại */}
        {showResult && (
          <div className="mt-6 pt-5 border-t border-slate-500/15 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {[1, 2, 3, 4].map((qNum) => {
              const correctLetter = (normalizedQ[`q${qNum}_correct`] || '').trim().toUpperCase();
              const isRight = part6Answers[qNum] === correctLetter;
              const exp = normalizedQ[`q${qNum}_exp`];
              return (
                <div
                  key={qNum}
                  className={`p-3.5 rounded-2xl border ${
                    isRight
                      ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-400'
                      : 'bg-rose-500/10 border-rose-400/30 text-rose-300'
                  }`}
                >
                  <div className="font-black">
                    {isRight ? '✅' : '❌'} Vị trí [{qNum}]: Đáp án {correctLetter}
                  </div>
                  {exp && <p className={`mt-1 leading-relaxed ${subText}`}>{exp}</p>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderPart7 = () => {
    if (!normalizedQ.content_1) {
      return (
        <div className={`p-6 text-center border-2 border-dashed rounded-2xl text-xs font-bold ${subText} ${darkMode ? 'border-white/10' : 'border-slate-200'}`}>
          Không tìm thấy Tài liệu số 1 cho bài đọc hiểu này.
        </div>
      );
    }
    const hasDoc2 = normalizedQ.content_2 && normalizedQ.content_2.trim() !== '';
    const hasDoc3 = normalizedQ.content_3 && normalizedQ.content_3.trim() !== '';

    return (
      <div className="flex flex-col lg:flex-row gap-6 mb-6">
        {/* Cột Trái: Tài liệu đọc hiểu */}
        <div className={`w-full lg:w-3/5 rounded-3xl border flex flex-col overflow-hidden shadow-inner ${darkMode ? 'bg-slate-950/75 border-white/10' : 'bg-white border-slate-200'}`}>
          <div className={`flex border-b ${darkMode ? 'bg-slate-900 border-white/10' : 'bg-slate-100 border-slate-200'}`}>
            <button
              onClick={() => setActiveTab(1)}
              className={`flex-1 py-3 text-xs font-black uppercase transition-colors cursor-pointer ${
                activeTab === 1
                  ? 'bg-emerald-500/15 text-emerald-400 border-b-2 border-emerald-400'
                  : `${subText} hover:text-emerald-400`
              }`}
            >
              📄 Tài liệu 1
            </button>
            {hasDoc2 && (
              <button
                onClick={() => setActiveTab(2)}
                className={`flex-1 py-3 text-xs font-black uppercase transition-colors cursor-pointer ${
                  activeTab === 2
                    ? 'bg-emerald-500/15 text-emerald-400 border-b-2 border-emerald-400'
                    : `${subText} hover:text-emerald-400`
                }`}
              >
                📄 Tài liệu 2
              </button>
            )}
            {hasDoc3 && (
              <button
                onClick={() => setActiveTab(3)}
                className={`flex-1 py-3 text-xs font-black uppercase transition-colors cursor-pointer ${
                  activeTab === 3
                    ? 'bg-emerald-500/15 text-emerald-400 border-b-2 border-emerald-400'
                    : `${subText} hover:text-emerald-400`
                }`}
              >
                📄 Tài liệu 3
              </button>
            )}
          </div>
          <div className={`p-6 overflow-y-auto max-h-[580px] leading-relaxed whitespace-pre-line text-sm md:text-base ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
            {activeTab === 1 && normalizedQ.content_1}
            {activeTab === 2 && normalizedQ.content_2}
            {activeTab === 3 && normalizedQ.content_3}
          </div>
        </div>

        {/* Cột Phải: Câu hỏi trắc nghiệm đọc hiểu */}
        <div className="w-full lg:w-2/5 flex flex-col gap-4">
          {!showResult ? (
            <div className={`border rounded-3xl p-5 shadow-md ${surfaceCard}`}>
              <div className="flex justify-between items-center mb-4 pb-2.5 border-b border-slate-500/15">
                <span className="font-black text-xs uppercase tracking-wider text-emerald-500">
                  Câu hỏi {currentQIndexP7} / {availableQCount}
                </span>
                <div className="flex gap-1">
                  {Array.from({ length: availableQCount }).map((_, idx) => {
                    const qNum = idx + 1;
                    const answered = !!part7Answers[qNum];
                    return (
                      <button
                        key={qNum}
                        onClick={() => setCurrentQIndexP7(qNum)}
                        className={`w-6 h-6 rounded-lg text-[10px] font-black cursor-pointer ${
                          currentQIndexP7 === qNum
                            ? 'bg-emerald-500 text-slate-950'
                            : answered
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-slate-500/15 text-slate-400'
                        }`}
                      >
                        {qNum}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className={`font-bold text-sm sm:text-base mb-4 leading-snug ${headingText}`}>
                {normalizedQ[`q${currentQIndexP7}`]}
              </p>

              <div className="flex flex-col gap-2.5">
                {getP7OptionsList(normalizedQ[`q${currentQIndexP7}_options`]).map((opt) => {
                  const letter = opt.substring(0, 1).toUpperCase();
                  const isSelected = part7Answers[currentQIndexP7] === letter;
                  return (
                    <button
                      key={letter}
                      onClick={() => setPart7Answers((prev) => ({ ...prev, [currentQIndexP7]: letter }))}
                      className={`text-left p-3.5 border-2 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-sm'
                          : darkMode
                          ? 'bg-white/5 border-white/10 text-slate-200 hover:border-emerald-400/50'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              <div className="mt-5">
                <button
                  disabled={!part7Answers[currentQIndexP7]}
                  onClick={handleNextP7Question}
                  className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-black text-xs py-3.5 rounded-2xl transition shadow-md cursor-pointer"
                >
                  {currentQIndexP7 < availableQCount ? 'Lưu & Câu tiếp theo →' : 'Nộp bài & Chấm điểm ✔'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4 max-h-[580px] overflow-y-auto pr-1">
              {Array.from({ length: availableQCount }).map((_, idx) => {
                const qNum = idx + 1;
                const correctLetter = (normalizedQ[`q${qNum}_correct`] || '').trim().toUpperCase();
                const userLetter = part7Answers[qNum];
                const isCorrect = userLetter === correctLetter;

                return (
                  <div
                    key={qNum}
                    className={`p-4 rounded-2xl border ${
                      isCorrect
                        ? 'border-emerald-400/40 bg-emerald-500/10'
                        : 'border-rose-400/40 bg-rose-500/10'
                    }`}
                  >
                    <p className={`font-bold text-xs sm:text-sm mb-3 ${headingText}`}>
                      <span className={isCorrect ? 'text-emerald-400' : 'text-rose-400'}>{qNum}. </span>
                      {normalizedQ[`q${qNum}`]}
                    </p>
                    <div className="flex flex-col gap-2">
                      {getP7OptionsList(normalizedQ[`q${qNum}_options`]).map((opt) => {
                        const letter = opt.substring(0, 1).toUpperCase();
                        let style = darkMode
                          ? 'bg-white/5 border-white/5 text-slate-400 opacity-50'
                          : 'bg-white border-slate-200 text-slate-400 opacity-60';
                        if (letter === correctLetter) {
                          style = 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold';
                        } else if (letter === userLetter && !isCorrect) {
                          style = 'bg-rose-500/20 border-rose-400 text-rose-300 font-bold';
                        }
                        return (
                          <div key={letter} className={`text-left p-2.5 border rounded-xl text-xs transition-all ${style}`}>
                            {opt}
                          </div>
                        );
                      })}
                    </div>
                    {normalizedQ[`q${qNum}_exp`] && (
                      <div className={`mt-3 p-3 rounded-xl border text-xs ${darkMode ? 'bg-slate-950/70 border-white/10 text-slate-300' : 'bg-white border-slate-200 text-slate-700'}`}>
                        <span className="font-black text-amber-400 block mb-1">💡 Giải thích:</span>
                        <span className="leading-relaxed">{normalizedQ[`q${qNum}_exp`]}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderCompletePopup = () => {
    if (!showCompleteModal) return null;
    return (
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
            +80 XP Đã Cộng Vào Hồ Sơ
          </span>
          <h3 className="text-xl font-black mt-1">Hoàn thành xuất sắc {currentPart}!</h3>
          {completedScoreDisplay && (
            <p className="text-sm font-extrabold text-emerald-400 mt-1">
              Điểm ghi nhận: {completedScoreDisplay.score} / {completedScoreDisplay.total}
            </p>
          )}
          <p className={`text-xs sm:text-sm mt-2 leading-relaxed ${subText}`}>
            Tiến độ luyện tập của bạn đã được lưu tự động lên hệ thống.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 mt-6">
            <button
              onClick={() => setShowCompleteModal(false)}
              className={`flex-1 py-3 rounded-xl font-bold text-xs cursor-pointer ${
                darkMode ? 'bg-white/10 text-slate-300 hover:bg-white/20' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Xem lại bài
            </button>
            <button
              onClick={handleExit}
              className="flex-1 py-3 rounded-xl font-black text-xs bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:brightness-110 cursor-pointer"
            >
              Về trang chủ 🏠
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={`${roboto.className} min-h-screen flex flex-col antialiased relative overflow-x-hidden transition-colors duration-500 ${darkMode ? 'bg-[#060b14] text-slate-100' : 'bg-[#f4f7f9] text-slate-900'}`}>
      {/* LỚP NỀN LƯỚI TỌA ĐỘ & CỰC QUANG */}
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

      {/* FLOATING GLASS TOP BAR ĐỒNG BỘ VỚI TRANG TỪ VỰNG */}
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
              onClick={handleExit}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                darkMode
                  ? 'bg-white/10 border-white/10 text-slate-200 hover:bg-white/20'
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ← Thoát
            </button>

            <div className="flex items-center gap-2">
              <span className="text-lg">{isListeningMode ? '🎧' : currentPart === 'GRAMMAR_SURVIVAL' ? '⚡' : '📖'}</span>
              <div>
                <h2 className={`text-xs sm:text-sm font-black ${headingText}`}>
                  {currentPart === 'GRAMMAR_SURVIVAL'
                    ? `Ngữ pháp Sinh tồn • Chuyên đề ${grammarTopicId}: ${GRAMMAR_TITLES[grammarTopicId] || ''}`
                    : `${isListeningMode ? 'Kỹ năng Nghe' : 'Kỹ năng Đọc'} • ${currentPart}`}
                </h2>
                <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider">
                  Câu {currentIndex + 1}/{data.length} • Điểm: {totalScore}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
            {isListeningMode &&
              LISTENING_PARTS_NAV.map((item) => {
                const active = partKey === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => handleSwitchPart(item.key)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold transition shrink-0 flex items-center gap-1 cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-xs'
                        : darkMode
                        ? 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    <span>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}

            {isReadingMode &&
              READING_PARTS_NAV.map((item) => {
                const active = partKey === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => handleSwitchPart(item.key)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold transition shrink-0 flex items-center gap-1 cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-xs'
                        : darkMode
                        ? 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    <span>{item.icon}</span>
                    <span>{item.label}</span>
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

      <div className="relative z-10 max-w-7xl w-full mx-auto flex flex-col lg:flex-row gap-6 p-4 md:p-6 mt-2">
        {/* BẢNG CÂU HỎI BÊN TRÁI (ẨN NẾU ĐANG CHƠI SINH TỒN) */}
        {currentPart !== 'GRAMMAR_SURVIVAL' && (
          <div className={`w-full lg:w-72 p-5 rounded-3xl border shadow-xl h-fit shrink-0 ${surfaceCard}`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black uppercase text-xs tracking-wider text-emerald-500">
                🧭 Bảng Câu Hỏi ({data.length})
              </h3>
              <span className="text-xs font-black text-amber-400">★ {totalScore}</span>
            </div>
            <div className="grid grid-cols-5 gap-2 max-h-80 overflow-y-auto pr-1">
              {data.map((_, i) => {
                const st = questionStatusMap[i];
                const isCurrent = currentIndex === i;

                let btnCls = darkMode
                  ? 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/15'
                  : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200';

                if (st === 'correct') btnCls = 'bg-emerald-500/20 text-emerald-400 border-emerald-400/40';
                else if (st === 'wrong') btnCls = 'bg-rose-500/20 text-rose-400 border-rose-400/40';

                if (isCurrent) {
                  btnCls = 'bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 border-emerald-300 shadow-md scale-105 font-black';
                }

                return (
                  <button
                    key={i}
                    onClick={() => goToQuestion(i)}
                    className={`py-2 rounded-xl font-bold text-xs border transition-all cursor-pointer ${btnCls}`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* KHU VỰC CHÍNH HIỂN THỊ NỘI DUNG BÀI LÀM */}
        <div className={`flex-1 rounded-[2rem] border shadow-2xl p-6 sm:p-8 flex flex-col relative overflow-hidden ${surfaceCard}`}>
          <div className="flex flex-wrap justify-between items-center gap-2 mb-6">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-400/30">
                {currentPart === 'GRAMMAR_SURVIVAL' ? 'Đấu trường Thời gian 60s' : `${currentPart} • Câu ${currentIndex + 1}/${data.length}`}
              </span>
              {streak >= 2 && (
                <span className="text-xs font-black px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/40 animate-pulse">
                  🔥 Combo x{streak}
                </span>
              )}
            </div>

            {isListeningMode && (
              <span className={`hidden sm:inline text-[11px] font-semibold ${subText}`}>
                Phím tắt: <kbd className="px-1.5 py-0.5 rounded bg-slate-500/20 font-mono">Ctrl + Space</kbd> Phát / Tạm dừng
              </span>
            )}
            {currentPart === 'PART 5' && (
              <span className={`hidden sm:inline text-[11px] font-semibold ${subText}`}>
                Phím tắt: <kbd className="px-1.5 py-0.5 rounded bg-slate-500/20 font-mono">1–4</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-slate-500/20 font-mono">A–D</kbd> chọn nhanh
              </span>
            )}
          </div>

          {/* AUDIO RADAR STUDIO CHO CÁC PHẦN NGHE (PART 1 - PART 4) */}
          {isListeningMode && (
            <div
              className={`mb-6 p-4 sm:p-5 rounded-3xl border flex flex-col gap-3 ${
                darkMode ? 'bg-slate-950/75 border-white/10' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <audio
                ref={audioRef}
                key={normalizedQ.audiourl || currentIndex}
                src={normalizedQ.audiourl}
                onTimeUpdate={(e) => setAudioProgress(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => setAudioDuration(e.currentTarget.duration)}
                onEnded={() => setIsPlayingAudio(false)}
                onPlay={() => setIsPlayingAudio(true)}
                onPause={() => setIsPlayingAudio(false)}
                className="hidden"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={toggleAudioPlay}
                    className={`px-4 py-2.5 rounded-2xl font-black text-xs flex items-center gap-2 transition cursor-pointer shadow-md ${
                      isPlayingAudio
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:brightness-110'
                    }`}
                  >
                    <div className="flex items-end gap-0.5 h-3.5">
                      {[8, 14, 10, 14].map((h, idx) => (
                        <span
                          key={idx}
                          style={{ height: isPlayingAudio ? `${h}px` : '5px' }}
                          className={`w-1 rounded-full bg-current transition-all ${isPlayingAudio ? 'animate-pulse' : ''}`}
                        />
                      ))}
                    </div>
                    <span>{isPlayingAudio ? 'Tạm dừng' : 'Phát Audio'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => skipAudioSeconds(-5)}
                    className={`px-3 py-2.5 rounded-2xl text-xs font-extrabold border transition cursor-pointer ${
                      darkMode ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    ⏪ -5s
                  </button>

                  <button
                    type="button"
                    onClick={() => skipAudioSeconds(5)}
                    className={`px-3 py-2.5 rounded-2xl text-xs font-extrabold border transition cursor-pointer ${
                      darkMode ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    +5s ⏩
                  </button>
                </div>

                {/* Thanh chọn tốc độ đọc */}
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
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      {rate === 0.75 ? '🐢 0.75x' : `${rate}x`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Thanh tua tiến trình Audio */}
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

          {/* HIỂN THỊ THEO TỪNG CHẾ ĐỘ BÀI TẬP */}
          {currentPart === 'PART 1' && (
            <>
              <div className={`mb-5 p-5 rounded-2xl border ${darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                <p className={`font-bold text-base sm:text-lg ${headingText}`}>
                  {normalizedQ.maskedsentence || 'Nghe mô tả bức tranh và chép lại câu tiếng Anh chuẩn xác:'}
                </p>
                {normalizedQ.hint && normalizedQ.hint !== 'undefined' && (
                  <p className="text-xs text-emerald-400 mt-2.5 font-bold">💡 Gợi ý: {normalizedQ.hint}</p>
                )}
              </div>
              <textarea
                className={`w-full p-4 rounded-2xl border-2 mb-5 outline-none transition-all text-sm sm:text-base font-bold ${
                  !showResult
                    ? darkMode
                      ? 'bg-slate-950/80 border-white/15 text-white focus:border-emerald-400 placeholder-slate-600'
                      : 'bg-white border-slate-200 text-slate-900 focus:border-emerald-500 placeholder-slate-400'
                    : checkMatch(userInput, normalizedQ.correctanswer)
                    ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-400 text-rose-300'
                }`}
                rows="3"
                placeholder="Gõ câu mô tả bạn nghe được vào đây..."
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                disabled={showResult}
              />
              {showResult && (
                <div
                  className={`mb-5 p-5 rounded-2xl border ${
                    checkMatch(userInput, normalizedQ.correctanswer)
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-400/40'
                      : 'bg-rose-500/15 text-rose-300 border-rose-400/40'
                  }`}
                >
                  <p className="font-black text-sm">
                    {checkMatch(userInput, normalizedQ.correctanswer) ? '🎉 Chính xác tuyệt đối!' : '❌ Chưa khớp hoàn toàn:'}
                  </p>
                  <p className="text-sm sm:text-base mt-1.5 font-mono font-black text-white">{normalizedQ.correctanswer}</p>
                </div>
              )}
            </>
          )}

          {currentPart === 'PART 2' && (
            <div className={`p-5 sm:p-6 rounded-3xl border mb-6 ${darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
              <h3 className={`font-black text-sm uppercase tracking-wider mb-4 text-sky-400`}>
                🗣️ Nghe và chép lại Câu hỏi (Q) cùng 3 lựa chọn (A, B, C):
              </h3>
              {renderPart2InputRow('Q', inputQ, setInputQ, normalizedQ.question)}
              <hr className={`my-4 ${darkMode ? 'border-white/10' : 'border-slate-200'}`} />
              {renderPart2InputRow('A', inputA, setInputA, normalizedQ.optiona)}
              {renderPart2InputRow('B', inputB, setInputB, normalizedQ.optionb)}
              {renderPart2InputRow('C', inputC, setInputC, normalizedQ.optionc)}
            </div>
          )}

          {(currentPart === 'PART 3' || currentPart === 'PART 4') && renderClozeTest()}

          {currentPart === 'PART 5' && (
            <div className="mb-6">
              <div
                className={`p-6 sm:p-8 rounded-3xl border mb-6 shadow-inner ${
                  darkMode ? 'bg-slate-950/75 border-white/10' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <p className={`text-lg sm:text-xl font-bold leading-relaxed text-center ${headingText}`}>
                  {normalizedQ.question}
                </p>
              </div>

              {/* Lưới 4 đáp án 2x2 chấm tức thì */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {['A', 'B', 'C', 'D'].map((opt) => {
                  const isCorrectAns = (normalizedQ.correctoption || '').trim().toUpperCase() === opt;
                  const isSelected = selectedAnswer === opt;

                  let btnClass = darkMode
                    ? 'bg-slate-900/80 border-white/10 text-slate-100 hover:border-emerald-400/70 hover:bg-slate-800'
                    : 'bg-white border-slate-200 text-slate-800 hover:border-emerald-400 hover:shadow-md';

                  let badgeClass = darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600';

                  if (showResult) {
                    if (isCorrectAns) {
                      btnClass = 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold shadow-lg shadow-emerald-500/15';
                      badgeClass = 'bg-emerald-500 text-slate-950';
                    } else if (isSelected) {
                      btnClass = 'bg-rose-500/20 border-rose-400 text-rose-300';
                      badgeClass = 'bg-rose-500 text-white';
                    } else {
                      btnClass = 'opacity-45 border-white/5';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      onClick={() => handleSelectPart5(opt)}
                      disabled={showResult}
                      className={`p-4 sm:p-5 border-2 rounded-2xl text-left font-bold text-sm sm:text-base transition-all flex items-center gap-3.5 cursor-pointer ${btnClass}`}
                    >
                      <span className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0 ${badgeClass}`}>
                        {showResult && isCorrectAns ? '✓' : showResult && isSelected && !isCorrectAns ? '✕' : opt}
                      </span>
                      <span>{normalizedQ[`option${opt.toLowerCase()}`]}</span>
                    </button>
                  );
                })}
              </div>

              {showResult && normalizedQ.explanation && (
                <div className={`mt-6 p-5 rounded-2xl border ${darkMode ? 'bg-sky-500/10 border-sky-400/30 text-slate-200' : 'bg-sky-50 border-sky-200 text-slate-800'}`}>
                  <h4 className="font-black text-sky-400 text-xs uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                    <span>💡 Giải thích chi tiết</span>
                  </h4>
                  <p className="text-xs sm:text-sm leading-relaxed">{normalizedQ.explanation}</p>
                </div>
              )}
            </div>
          )}

          {currentPart === 'PART 6' && renderPart6Document()}
          {currentPart === 'PART 7' && renderPart7()}

          {/* GIAO DIỆN ĐẤU TRƯỜNG NGỮ PHÁP SINH TỒN (TIME ATTACK 60s) */}
          {currentPart === 'GRAMMAR_SURVIVAL' && (
            <div className="flex flex-col max-w-3xl mx-auto w-full">
              {!isTimerRunning && !survivalGameOver && !survivalGameWon ? (
                <div className={`text-center border p-8 sm:p-10 rounded-3xl shadow-xl ${darkMode ? 'bg-violet-500/10 border-violet-400/30' : 'bg-violet-50 border-violet-200'}`}>
                  <span className="inline-block text-xs font-black uppercase px-3 py-1 rounded-full bg-violet-500/20 text-violet-400 border border-violet-400/30 mb-3">
                    ⚡ Chuyên đề {grammarTopicId}: {GRAMMAR_TITLES[grammarTopicId] || 'Ngữ pháp'}
                  </span>
                  <h2 className="text-3xl sm:text-4xl font-black text-violet-400 mb-3">ĐẤU TRƯỜNG SINH TỒN</h2>
                  <p className={`text-xs sm:text-sm max-w-lg mx-auto leading-relaxed mb-8 ${subText}`}>
                    Bạn có <strong className="text-violet-400">60 giây</strong> ban đầu. Trả lời ĐÚNG được cộng{' '}
                    <strong className="text-emerald-400">+3 giây</strong>, trả lời SAI bị trừ{' '}
                    <strong className="text-rose-400">-5 giây</strong>. Vượt qua trọn vẹn{' '}
                    <strong className={headingText}>{data.length} câu hỏi</strong> để chiến thắng!
                  </p>
                  <button
                    onClick={startSurvivalGame}
                    className="bg-gradient-to-r from-violet-500 to-indigo-500 hover:brightness-110 text-white font-black text-base py-4 px-10 rounded-2xl shadow-lg shadow-violet-500/25 transition-transform hover:scale-105 cursor-pointer"
                  >
                    KÍCH HOẠT HỆ THỐNG 🚀
                  </button>
                </div>
              ) : survivalGameOver ? (
                <div className={`text-center border p-8 sm:p-10 rounded-3xl shadow-xl ${darkMode ? 'bg-rose-500/10 border-rose-400/30' : 'bg-rose-50 border-rose-200'}`}>
                  <h2 className="text-3xl sm:text-4xl font-black text-rose-400 mb-3">HẾT GIỜ! 💀</h2>
                  <p className={`text-sm mb-6 ${subText}`}>
                    Bạn đã hạ gục thành công <strong className="text-rose-400 text-2xl mx-1">{totalScore}</strong> / {data.length} bẫy ngữ pháp.
                  </p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      onClick={startSurvivalGame}
                      className="bg-rose-500 hover:bg-rose-600 text-white font-black text-xs py-3.5 px-7 rounded-2xl shadow-md transition cursor-pointer"
                    >
                      🔄 Chơi lại ngay
                    </button>
                    <button
                      onClick={() => handleFinishExercise(totalScore)}
                      className={`font-bold text-xs py-3.5 px-7 rounded-2xl border transition cursor-pointer ${
                        darkMode ? 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20' : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      Lưu kết quả & Thoát
                    </button>
                  </div>
                </div>
              ) : survivalGameWon ? (
                <div className={`text-center border p-8 sm:p-10 rounded-3xl shadow-xl ${darkMode ? 'bg-emerald-500/10 border-emerald-400/30' : 'bg-emerald-50 border-emerald-200'}`}>
                  <h2 className="text-3xl sm:text-4xl font-black text-emerald-400 mb-3">CHIẾN THẮNG! 🏆</h2>
                  <p className={`text-sm mb-6 ${subText}`}>
                    Xuất sắc! Bạn đã hoàn thành trọn vẹn <strong className="text-emerald-400">{data.length} câu hỏi</strong> với {timeLeft} giây còn lại!
                  </p>
                  <button
                    onClick={() => handleFinishExercise(totalScore)}
                    className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-sm py-3.5 px-8 rounded-2xl shadow-lg transition cursor-pointer"
                  >
                    Nhận +80 XP & Hoàn tất 🚀
                  </button>
                </div>
              ) : (
                <div className={`relative transition-all duration-200 ${flashState === 'correct' ? 'scale-[1.01]' : flashState === 'wrong' ? 'scale-[0.99]' : ''}`}>
                  <div
                    className={`flex justify-between items-center mb-5 p-4 px-6 rounded-2xl border ${
                      darkMode ? 'bg-slate-950/75 border-white/10' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`text-3xl font-black tracking-tight ${timeLeft <= 12 ? 'text-rose-500 animate-pulse' : 'text-violet-400'}`}>
                        {timeLeft}s
                      </span>
                      <span className={`text-[11px] font-bold uppercase tracking-wider ${subText}`}>Thời gian còn lại</span>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-black text-emerald-400 font-mono">
                        {totalScore} / {data.length}
                      </span>
                      <span className={`text-[11px] font-bold uppercase block tracking-wider ${subText}`}>Đã vượt qua</span>
                    </div>
                  </div>

                  {/* Thanh năng lượng thời gian */}
                  <div className="w-full h-2 rounded-full overflow-hidden bg-slate-500/20 mb-5">
                    <div
                      className={`h-full transition-all duration-500 ${timeLeft <= 12 ? 'bg-rose-500' : 'bg-gradient-to-r from-violet-400 to-emerald-400'}`}
                      style={{ width: `${Math.min(100, (timeLeft / 60) * 100)}%` }}
                    />
                  </div>

                  <div className={`p-6 sm:p-8 rounded-3xl border mb-6 shadow-inner text-center ${darkMode ? 'bg-violet-500/10 border-violet-400/25' : 'bg-violet-50/70 border-violet-200'}`}>
                    <p className={`text-lg sm:text-xl font-bold leading-relaxed ${headingText}`}>{normalizedQ.question}</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {['A', 'B', 'C', 'D'].map((opt) => {
                      const isCorrectAns = (normalizedQ.correctoption || '').trim().toUpperCase() === opt;
                      let btnClass = darkMode
                        ? 'bg-slate-900/85 border-white/10 text-slate-100 hover:border-violet-400 hover:bg-slate-800'
                        : 'bg-white border-slate-200 text-slate-800 hover:border-violet-400';

                      if (flashState) {
                        if (isCorrectAns) btnClass = 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold';
                        else btnClass = 'opacity-40 border-white/5';
                      }

                      return (
                        <button
                          key={opt}
                          onClick={() => handleSelectSurvival(opt)}
                          disabled={!!flashState}
                          className={`p-4 sm:p-5 border-2 rounded-2xl text-left font-bold text-sm sm:text-base transition-all flex items-center gap-3 cursor-pointer ${btnClass}`}
                        >
                          <span className="w-7 h-7 rounded-xl bg-white/10 text-xs font-black flex items-center justify-center shrink-0">
                            {opt}
                          </span>
                          <span>{normalizedQ[`option${opt.toLowerCase()}`]}</span>
                        </button>
                      );
                    })}
                  </div>

                  {flashState === 'correct' && (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-5xl font-black text-emerald-400 drop-shadow-lg z-50 animate-bounce pointer-events-none">
                      +3s
                    </div>
                  )}
                  {flashState === 'wrong' && (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-5xl font-black text-rose-500 drop-shadow-lg z-50 animate-bounce pointer-events-none">
                      -5s
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* BẢN DỊCH TIẾNG VIỆT CHO PART 6 / PART 7 */}
          {showResult && (currentPart === 'PART 6' || currentPart === 'PART 7') && normalizedQ.translation && (
            <div className={`mt-3 p-5 rounded-2xl border ${darkMode ? 'bg-slate-950/75 border-white/10 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-black text-emerald-400 text-xs uppercase tracking-wider">🇻🇳 Bản dịch Tiếng Việt toàn văn</h4>
                <button
                  onClick={() => setShowTranslation((p) => !p)}
                  className="text-[11px] font-bold text-cyan-400 hover:underline cursor-pointer"
                >
                  {showTranslation ? 'Thu gọn' : 'Mở rộng'}
                </button>
              </div>
              {showTranslation && (
                <p className="leading-relaxed text-xs sm:text-sm whitespace-pre-line border-t border-slate-500/15 pt-3">
                  {normalizedQ.translation}
                </p>
              )}
            </div>
          )}

          {/* THANH ĐIỀU HƯỚNG CHUNG CUỐI TRANG */}
          {currentPart !== 'GRAMMAR_SURVIVAL' && (
            <div className="flex gap-3 mt-auto pt-6">
              {currentIndex > 0 && (
                <button
                  onClick={() => goToQuestion(currentIndex - 1)}
                  className={`px-5 py-3.5 rounded-2xl font-extrabold text-xs border transition cursor-pointer ${
                    darkMode
                      ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15'
                      : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  ← Câu trước
                </button>
              )}

              {!showResult && currentPart !== 'PART 5' && currentPart !== 'PART 7' ? (
                <button
                  onClick={currentPart === 'PART 6' ? handleSubmitPart6 : handleCheckDictation}
                  className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 py-4 rounded-2xl font-black text-sm transition shadow-lg shadow-emerald-500/20 cursor-pointer"
                >
                  Kiểm tra đáp án ✔
                </button>
              ) : showResult ? (
                <button
                  onClick={handleNext}
                  className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 py-4 rounded-2xl font-black text-sm transition shadow-lg shadow-emerald-500/20 cursor-pointer"
                >
                  {currentIndex < data.length - 1 ? 'Bài tiếp theo →' : 'Hoàn thành & Lưu điểm 🏆'}
                </button>
              ) : (
                <div className="flex-1" />
              )}
            </div>
          )}
        </div>

        {/* CỘT PHẢI HIỂN THỊ BẢNG TỪ VỰNG CHUNG */}
        {showResult && vocabList.length > 0 && currentPart !== 'GRAMMAR_SURVIVAL' && (
          <div className={`w-full lg:w-80 p-5 rounded-3xl border shadow-xl h-fit shrink-0 ${surfaceCard}`}>
            <h3 className="font-black mb-3 uppercase text-xs tracking-wider text-center text-emerald-500">
              📚 Từ Vựng Trong Bài ({vocabList.length})
            </h3>
            <div className="divide-y divide-slate-500/15">
              {vocabList.map((item, i) => (
                <div key={i} className="py-3 flex flex-col gap-0.5">
                  <span className={`font-black text-sm ${headingText}`}>{item.word}</span>
                  <span className={`text-xs ${subText}`}>{item.mean}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {renderCompletePopup()}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center font-bold text-slate-400 text-xs">Đang khởi tạo...</div>}>
      <ExerciseContent />
    </Suspense>
  );
}