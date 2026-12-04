'use client';

import { Suspense, useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Roboto } from 'next/font/google';
import { db } from '@/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { soundEngine } from '@/utils/soundEffects';
import { ConfettiBurst, FloatingXpBadge } from '@/components/CelebrationOverlay';

const roboto = Roboto({
  weight: ['400', '500', '700', '900'],
  subsets: ['vietnamese'],
  display: 'swap',
});

const VOCAB_TOPICS = [
  { id: 1, title: 'Hợp đồng & Đàm phán', subtitle: 'Contracts', icon: '🤝' },
  { id: 2, title: 'Marketing & Quảng cáo', subtitle: 'Marketing', icon: '📢' },
  { id: 3, title: 'Phát triển doanh nghiệp', subtitle: 'Business', icon: '📈' },
  { id: 4, title: 'Hội nghị & Sự kiện', subtitle: 'Conferences', icon: '🎤' },
  { id: 5, title: 'Tuyển dụng & Nhân sự', subtitle: 'Employment', icon: '👔' },
  { id: 6, title: 'Mua sắm & Đặt hàng', subtitle: 'Purchasing', icon: '🛒' },
  { id: 7, title: 'Ngân hàng & Tài chính', subtitle: 'Banking', icon: '🏦' },
  { id: 8, title: 'Kế toán & Thuế', subtitle: 'Accounting', icon: '🧾' },
  { id: 9, title: 'Quản lý văn phòng', subtitle: 'Office Corporate', icon: '🏢' },
  { id: 10, title: 'Quản lý nhân viên', subtitle: 'Personnel', icon: '👥' },
  { id: 11, title: 'Du lịch & Khách sạn', subtitle: 'Travel', icon: '✈️' },
  { id: 12, title: 'Giải trí & Ăn uống', subtitle: 'Entertainment', icon: '🍽️' },
  { id: 13, title: 'Sức khỏe & Y tế', subtitle: 'Health', icon: '🏥' },
];

const GAME_MODES = [
  { key: 'learn', label: 'Học từ vựng', icon: '📖' },
  { key: 'flashcard', label: 'Flashcards', icon: '🃏' },
  { key: 'quiz', label: 'Trắc nghiệm', icon: '✏️' },
  { key: 'match', label: 'Tìm cặp', icon: '🔗' },
  { key: 'listen', label: 'Nghe từ', icon: '🎧' },
  { key: 'typer', label: 'Đua tốc độ', icon: '⚡' },
  { key: 'invaders', label: 'Bắn từ', icon: '🚀' },
];

function parseCSVToJSON(csvText) {
  const lines = csvText.split(/\r?\n/);
  const result = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const row = [];
    let insideQuote = false;
    let currentCell = '';

    for (let j = 0; j < line.length; j++) {
      const char = line[j];
      if (char === '"') {
        insideQuote = !insideQuote;
      } else if (char === ',' && !insideQuote) {
        row.push(currentCell.trim());
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
    row.push(currentCell.trim());

    if (row.length >= 3) {
      const clean = (val) => (val ? val.replace(/^"|"$/g, '').replace(/""/g, '"').trim() : '');
      result.push({
        word: clean(row[0]),
        ipa: clean(row[1]),
        meaning: clean(row[2]),
        example: clean(row[3]) || 'Chưa có câu ví dụ minh họa.',
      });
    }
  }
  return result;
}

function shuffleArray(array) {
  let m = array.length,
    t,
    i;
  while (m) {
    i = Math.floor(Math.random() * m--);
    t = array[m];
    array[m] = array[i];
    array[i] = t;
  }
  return array;
}

function generateMatchCardsForRound(fullPool, roundIndex, itemsPerRound = 10) {
  const start = roundIndex * itemsPerRound;
  const end = start + itemsPerRound;
  const roundWords = fullPool.slice(start, end);

  let generatedCards = [];
  roundWords.forEach((item, index) => {
    const globalId = start + index;
    generatedCards.push({ uniqueId: `w_${roundIndex}_${index}`, pairId: globalId, content: item.word, type: 'word' });
    generatedCards.push({ uniqueId: `m_${roundIndex}_${index}`, pairId: globalId, content: item.meaning, type: 'meaning' });
  });
  return shuffleArray(generatedCards);
}

function renderHighlightedExample(sentence, targetWord, onLightBg = false) {
  if (!sentence || !targetWord) return sentence;
  const escaped = targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped}\\w*)`, 'gi');
  const parts = sentence.split(regex);
  return parts.map((part, i) =>
    part.toLowerCase().startsWith(targetWord.toLowerCase()) ? (
      <span
        key={i}
        className={`font-black underline decoration-2 underline-offset-4 px-1.5 py-0.5 rounded ${
          onLightBg
            ? 'text-amber-200 decoration-amber-200/70 bg-black/20'
            : 'text-emerald-400 decoration-emerald-400/50 bg-emerald-500/15'
        }`}
      >
        {part}
      </span>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

function VocabularyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const mode = searchParams.get('mode') || 'learn';
  const topicId = searchParams.get('topic') || '1';
  const isResume = searchParams.get('resume') === 'true';

  const topic = VOCAB_TOPICS.find((t) => String(t.id) === String(topicId)) || VOCAB_TOPICS[0];

  const [darkMode, setDarkMode] = useState(true);
  const [shuffledPool, setShuffledPool] = useState([]);
  const [words, setWords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // States cho Sân Khấu Tiêu Điểm (Spotlight Stage - mode === 'learn')
  const [learnViewMode, setLearnViewMode] = useState('stage');
  const [stageIndex, setStageIndex] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [blurMeanings, setBlurMeanings] = useState(false);
  const [stageRevealed, setStageRevealed] = useState(false);
  const [masteredWords, setMasteredWords] = useState({});
  const [speakingId, setSpeakingId] = useState(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const autoPlayAbortRef = useRef(false);

  // States cho Smart Flashcards 3D
  const [fcDeck, setFcDeck] = useState([]);
  const [fcPos, setFcPos] = useState(0);
  const [fcRatings, setFcRatings] = useState({});
  const [fcCombo, setFcCombo] = useState(0);
  const [fcMaxCombo, setFcMaxCombo] = useState(0);
  const [fcReverse, setFcReverse] = useState(false);
  const [fcSwipeDir, setFcSwipeDir] = useState(null);

  // States cho Quiz Arena (mode === 'quiz')
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null);
  const [quizChecked, setQuizChecked] = useState(false);
  const [quizScore, setQuizScore] = useState(0);
  const [quizResults, setQuizResults] = useState({});
  const [quizCombo, setQuizCombo] = useState(0);
  const [quizXp, setQuizXp] = useState(0);
  const [eliminatedOptions, setEliminatedOptions] = useState([]);
  const [fiftyFiftyLeft, setFiftyFiftyLeft] = useState(2);
  const [audioHintLeft, setAudioHintLeft] = useState(2);

  // States cho Tìm Cặp (Match Arena)
  const [matchCards, setMatchCards] = useState([]);
  const [selectedCards, setSelectedCards] = useState([]);
  const [matchedCards, setMatchedCards] = useState([]);
  const [wrongCards, setWrongCards] = useState([]);
  const [correctCards, setCorrectCards] = useState([]);
  const [isChecking, setIsChecking] = useState(false);
  const [matchRoundCompletion, setMatchRoundCompletion] = useState([]);
  const [matchElapsed, setMatchElapsed] = useState(0);
  const [matchBestTimes, setMatchBestTimes] = useState({});
  const [matchCombo, setMatchCombo] = useState(0);
  const [lastMatchTimestamp, setLastMatchTimestamp] = useState(0);
  const [matchHintPairIds, setMatchHintPairIds] = useState([]);

  // States cho Nghe Từ (Audio Radar Studio)
  const [userAnswer, setUserAnswer] = useState('');
  const [listenChecked, setListenChecked] = useState(false);
  const [listenResult, setListenResult] = useState(null);
  const [voiceAccent, setVoiceAccent] = useState('en-US');
  const [listenResultsMap, setListenResultsMap] = useState({});
  const [listenCombo, setListenCombo] = useState(0);
  const [listenHintCount, setListenHintCount] = useState(0);
  const [autoPlayOnNextListen, setAutoPlayOnNextListen] = useState(true);
  const listenInputRef = useRef(null);

  // States cho các chế độ khác
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const [typerInput, setTyperInput] = useState('');
  const [typerScore, setTyperScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [isTyperFinished, setIsTyperFinished] = useState(false);

  const [gameInput, setGameInput] = useState('');
  const [gameScore, setGameScore] = useState(0);
  const [gameHealth, setGameHealth] = useState(3);
  const [wordYPos, setWordYPos] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [laserEffect, setLaserEffect] = useState(false);

  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [completedScoreDisplay, setCompletedScoreDisplay] = useState(null);
  const [floatingXpText, setFloatingXpText] = useState('');

  const triggerFloatingXp = (label) => {
    setFloatingXpText(label);
    setTimeout(() => setFloatingXpText(''), 950);
  };

  const CURRENT_USER_ID = typeof window !== 'undefined' ? localStorage.getItem('userId') : null;

  const gameLoopRef = useRef(null);
  const gameIndexRef = useRef(currentIndex);
  const shuffledPoolRef = useRef(shuffledPool);

  useEffect(() => {
    gameIndexRef.current = currentIndex;
  }, [currentIndex]);
  useEffect(() => {
    shuffledPoolRef.current = shuffledPool;
  }, [shuffledPool]);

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

      const savedBest = localStorage.getItem(`vocab_match_best_topic_${topicId}`);
      if (savedBest) {
        try {
          setMatchBestTimes(JSON.parse(savedBest));
        } catch {
          setMatchBestTimes({});
        }
      } else {
        setMatchBestTimes({});
      }

      if (window.speechSynthesis) {
        window.speechSynthesis.getVoices();
      }
    }
  }, [topicId]);

  useEffect(() => {
    return () => {
      autoPlayAbortRef.current = true;
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [mode, topicId]);

  useEffect(() => {
    if (!topicId) return;

    async function fetchAndParseExcelData() {
      try {
        setLoading(true);
        setError(null);

        setIsFlipped(false);
        setCurrentIndex(0);
        setStageIndex(0);
        setStageRevealed(false);
        setFcDeck([]);
        setFcPos(0);
        setFcRatings({});
        setFcCombo(0);
        setFcMaxCombo(0);
        setFcSwipeDir(null);
        setUserAnswer('');
        setListenChecked(false);
        setListenResult(null);
        setListenResultsMap({});
        setListenCombo(0);
        setListenHintCount(0);
        setSelectedOption(null);
        setQuizChecked(false);
        setQuizScore(0);
        setQuizResults({});
        setQuizCombo(0);
        setQuizXp(0);
        setEliminatedOptions([]);
        setFiftyFiftyLeft(2);
        setAudioHintLeft(2);
        setTyperInput('');
        setTyperScore(0);
        setTimeLeft(15);
        setIsTyperFinished(false);
        setGameInput('');
        setGameScore(0);
        setGameHealth(3);
        setWordYPos(0);
        setIsGameOver(false);
        setLaserEffect(false);
        setSelectedCards([]);
        setMatchedCards([]);
        setMatchRoundCompletion([]);
        setMatchElapsed(0);
        setMatchCombo(0);
        setMatchHintPairIds([]);
        setShowCompleteModal(false);

        const docSnap = await getDoc(doc(db, 'vocab_lessons', String(topicId)));
        if (!docSnap.exists()) throw new Error('Chưa cấu hình dữ liệu bài học trong vocab_lessons.');

        const data = docSnap.data();
        let rawUrl = data.vocabUrl;
        if (!rawUrl) throw new Error('Đường dẫn trích xuất file Google Sheets đang trống.');

        let exportCsvUrl = rawUrl;
        if (rawUrl.includes('/edit')) {
          exportCsvUrl = rawUrl.split('/edit')[0] + '/export?format=csv';
        } else if (!rawUrl.includes('/export')) {
          const match = rawUrl.match(/\/d\/([a-zA-Z0-9-_]+)/);
          if (match && match[1]) {
            exportCsvUrl = `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv`;
          }
        }

        const response = await fetch(exportCsvUrl);
        const csvText = await response.text();
        const parsedData = parseCSVToJSON(csvText);

        if (parsedData.length === 0) throw new Error('File tài liệu từ vựng rỗng.');

        setWords(parsedData);
        setFcDeck(parsedData.map((_, idx) => idx));
        const randomizedPool = shuffleArray([...parsedData]);
        setShuffledPool(randomizedPool);

        let savedIndex = 0;
        let savedScore = 0;
        if (CURRENT_USER_ID && isResume) {
          const progressSnap = await getDoc(doc(db, 'users', CURRENT_USER_ID, 'progress', `vocab_${mode}_${topicId}`));
          if (progressSnap.exists()) {
            const progData = progressSnap.data();
            if (progData.currentIndex) savedIndex = progData.currentIndex;
            if (progData.score) savedScore = progData.score;
          }
        }
        setCurrentIndex(savedIndex);
        if (mode === 'flashcard') setFcPos(Math.min(savedIndex, parsedData.length - 1));
        if (mode === 'quiz') setQuizScore(savedScore);
        if (mode === 'typer') setTyperScore(savedScore);
        if (mode === 'invaders') setGameScore(savedScore);

        if (mode === 'match') {
          let prevCompletions = [];
          for (let i = 0; i < savedIndex; i++) prevCompletions.push(i);
          setMatchRoundCompletion(prevCompletions);
          setMatchCards(generateMatchCardsForRound(randomizedPool, savedIndex));
        }

        if (mode === 'quiz') {
          const generatedQuestions = randomizedPool.map((item) => {
            const distractors = parsedData.filter((w) => w.word !== item.word);
            const randomDistractors = shuffleArray(distractors).slice(0, 3);
            const optionObjects = shuffleArray([
              { word: item.word, meaning: item.meaning, ipa: item.ipa },
              ...randomDistractors.map((d) => ({ word: d.word, meaning: d.meaning, ipa: d.ipa })),
            ]);
            const escaped = item.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return {
              correctAnswer: item.word,
              ipa: item.ipa,
              meaning: item.meaning,
              example: item.example,
              maskedSentence: item.example.replace(new RegExp(`\\b${escaped}\\w*\\b`, 'gi'), '_____'),
              options: optionObjects,
            };
          });
          setQuizQuestions(generatedQuestions);
        }
      } catch (err) {
        console.error(err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchAndParseExcelData();
  }, [topicId, mode, isResume, CURRENT_USER_ID]);

  useEffect(() => {
    if (mode !== 'match' || loading || showCompleteModal || matchCards.length === 0) return;
    if (matchedCards.length === matchCards.length) return;

    const timer = setInterval(() => {
      setMatchElapsed((prev) => prev + 1);
    }, 100);
    return () => clearInterval(timer);
  }, [mode, loading, showCompleteModal, matchCards, matchedCards]);

  useEffect(() => {
    if (mode !== 'listen' || loading || shuffledPool.length === 0 || !autoPlayOnNextListen) return;
    const item = shuffledPool[currentIndex];
    if (!item || listenChecked) return;

    const t = setTimeout(() => {
      playAudio(item.word, 'word', 'listen_wave');
      listenInputRef.current?.focus();
    }, 220);
    return () => clearTimeout(t);
  }, [mode, currentIndex, loading, shuffledPool, autoPlayOnNextListen]);

  useEffect(() => {
    if (mode !== 'learn' || learnViewMode !== 'stage' || words.length === 0) return;

    const handleKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setStageRevealed(false);
        setStageIndex((prev) => (prev + 1 < words.length ? prev + 1 : 0));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStageRevealed(false);
        setStageIndex((prev) => (prev - 1 >= 0 ? prev - 1 : words.length - 1));
      } else if (e.code === 'Space') {
        e.preventDefault();
        const w = words[stageIndex];
        if (w) playAudio(w.word, 'word', 'stage_us', null, 'en-US');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const w = words[stageIndex];
        if (w && !masteredWords[w.word]) {
          toggleMasteredWord(w.word);
        }
        setStageRevealed(false);
        setStageIndex((prev) => (prev + 1 < words.length ? prev + 1 : prev));
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mode, learnViewMode, words, stageIndex, masteredWords]);

  useEffect(() => {
    if (mode !== 'flashcard' || fcDeck.length === 0 || showCompleteModal) return;

    const handleFcKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((prev) => {
          const next = !prev;
          soundEngine.playFlip();
          const origIdx = fcDeck[fcPos] ?? 0;
          if (next && words[origIdx]?.word) {
            playAudio(words[origIdx].word, 'word');
          }
          return next;
        });
      } else if (e.key === '1') {
        e.preventDefault();
        handleRateFlashcard('again');
      } else if (e.key === '2') {
        e.preventDefault();
        handleRateFlashcard('hard');
      } else if (e.key === '3') {
        e.preventDefault();
        handleRateFlashcard('known');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (fcPos > 0) {
          soundEngine.playFlip();
          setIsFlipped(false);
          setFcPos((p) => p - 1);
        }
      }
    };

    window.addEventListener('keydown', handleFcKey);
    return () => window.removeEventListener('keydown', handleFcKey);
  }, [mode, fcDeck, fcPos, showCompleteModal, fcRatings, fcCombo, words]);

  useEffect(() => {
    if (mode !== 'quiz' || quizQuestions.length === 0 || showCompleteModal) return;

    const handleQuizKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const q = quizQuestions[currentIndex];
      if (!q) return;

      const keyUpper = e.key.toUpperCase();
      const mapIdx = { '1': 0, A: 0, '2': 1, B: 1, '3': 2, C: 2, '4': 3, D: 3 };

      if (!quizChecked && mapIdx[keyUpper] !== undefined) {
        const chosen = q.options[mapIdx[keyUpper]];
        if (chosen && !eliminatedOptions.includes(chosen.word)) {
          e.preventDefault();
          handleInstantQuizSelect(chosen.word);
        }
      } else if (quizChecked && (e.key === 'Enter' || e.key === 'ArrowRight')) {
        e.preventDefault();
        if (currentIndex < quizQuestions.length - 1) {
          goToQuiz(currentIndex + 1);
        } else {
          handleFinishSession(quizScore);
        }
      }
    };

    window.addEventListener('keydown', handleQuizKey);
    return () => window.removeEventListener('keydown', handleQuizKey);
  }, [mode, quizQuestions, currentIndex, quizChecked, eliminatedOptions, showCompleteModal, quizScore]);

  useEffect(() => {
    async function saveProgress() {
      if (!CURRENT_USER_ID || loading || words.length === 0) return;

      const totalElements = mode === 'match' ? Math.ceil(words.length / 10) : words.length;
      const activeIdx = mode === 'flashcard' ? fcPos : currentIndex;

      if (activeIdx > 0 && activeIdx < totalElements - 1) {
        let currentScore = 0;
        if (mode === 'flashcard') currentScore = Object.values(fcRatings).filter((r) => r === 'known').length;
        if (mode === 'quiz') currentScore = quizScore;
        if (mode === 'typer') currentScore = typerScore;
        if (mode === 'invaders') currentScore = gameScore;
        if (mode === 'match') currentScore = matchRoundCompletion.length * 10;

        try {
          await setDoc(
            doc(db, 'users', CURRENT_USER_ID, 'progress', `vocab_${mode}_${topicId}`),
            {
              status: 'in_progress',
              currentIndex: activeIdx,
              score: currentScore,
              totalQuestions: totalElements,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        } catch (error) {
          console.error('Lỗi khi lưu tiến trình tạm thời:', error);
        }
      }
    }
    saveProgress();
  }, [currentIndex, fcPos, fcRatings, CURRENT_USER_ID, mode, topicId, loading, words.length, quizScore, typerScore, gameScore, matchRoundCompletion]);

  useEffect(() => {
    if (mode !== 'typer' || isTyperFinished || loading || shuffledPool.length === 0) return;
    if (timeLeft === 0) {
      soundEngine.playWrong();
      handleNextTyperWord();
      return;
    }
    const timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [timeLeft, mode, isTyperFinished, loading, shuffledPool]);

  useEffect(() => {
    if (mode !== 'invaders' || isGameOver || loading || shuffledPool.length === 0) return;
    const speedFactor = 0.5 + gameScore * 0.05;
    gameLoopRef.current = setInterval(() => {
      setWordYPos((prevY) => {
        if (prevY >= 78) {
          handleWordCrash();
          return 0;
        }
        return prevY + speedFactor;
      });
    }, 160);
    return () => clearInterval(gameLoopRef.current);
  }, [mode, isGameOver, loading, shuffledPool, currentIndex, gameScore]);

  const handleWordCrash = () => {
    soundEngine.playWrong();
    setGameHealth((prevHealth) => {
      const nextHealth = prevHealth - 1;
      if (nextHealth <= 0) {
        setIsGameOver(true);
        clearInterval(gameLoopRef.current);
        setTimeout(() => {
          handleFinishSession(gameScore);
        }, 600);
      }
      return nextHealth;
    });
    setGameInput('');
    setWordYPos(0);
    goToNextInvadersWord();
  };

  const goToNextInvadersWord = () => {
    const currentIndexVal = gameIndexRef.current;
    if (currentIndexVal < shuffledPoolRef.current.length - 1) setCurrentIndex((prev) => prev + 1);
    else {
      setIsGameOver(true);
      clearInterval(gameLoopRef.current);
      handleFinishSession(gameScore);
    }
  };

  const handleInvadersInputChange = (e) => {
    const val = e.target.value;
    setGameInput(val);
    const target = shuffledPool[currentIndex]?.word.toLowerCase().trim();
    if (val.toLowerCase().trim() === target) {
      soundEngine.playCorrect(gameScore + 1);
      triggerFloatingXp('+10 XP 🎯');
      setLaserEffect(true);
      setGameScore((p) => p + 1);
      setTimeout(() => {
        setLaserEffect(false);
        setWordYPos(0);
        setGameInput('');
        goToNextInvadersWord();
      }, 250);
    }
  };

  const playAudio = (text, type = 'word', idKey = null, onEndCallback = null, customAccent = null, customRate = null) => {
    if (typeof window === 'undefined' || !window.speechSynthesis || !text) {
      if (onEndCallback) onEndCallback();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const targetLang = customAccent || voiceAccent || 'en-US';
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLang;
      utterance.volume = 1;
      utterance.rate = customRate || (type === 'word' ? 0.92 : 0.88);

      const voices = window.speechSynthesis.getVoices();
      if (voices && voices.length > 0) {
        const exactVoice =
          voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en'));
        if (exactVoice) utterance.voice = exactVoice;
      }

      if (idKey) setSpeakingId(idKey);
      utterance.onend = () => {
        setSpeakingId(null);
        if (onEndCallback) onEndCallback();
      };
      utterance.onerror = () => {
        setSpeakingId(null);
        if (onEndCallback) onEndCallback();
      };
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeakingId(null);
      if (onEndCallback) onEndCallback();
    }
  };

  const filteredWords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return words;
    return words.filter(
      (w) =>
        w.word?.toLowerCase().includes(q) ||
        w.meaning?.toLowerCase().includes(q) ||
        w.example?.toLowerCase().includes(q)
    );
  }, [words, searchTerm]);

  const masteredCount = useMemo(() => words.filter((w) => !!masteredWords[w.word]).length, [words, masteredWords]);
  const masteredPct = words.length > 0 ? Math.round((masteredCount / words.length) * 100) : 0;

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

    if (words.length === 0) return;
    autoPlayAbortRef.current = false;
    setIsAutoPlaying(true);

    const playStep = (index) => {
      if (autoPlayAbortRef.current || index >= words.length) {
        setIsAutoPlaying(false);
        setSpeakingId(null);
        return;
      }
      setStageIndex(index);
      setStageRevealed(false);
      const item = words[index];

      playAudio(item.word, 'word', 'stage_us', () => {
        if (autoPlayAbortRef.current) return;
        setTimeout(() => {
          playStep(index + 1);
        }, 850);
      }, 'en-US');
    };

    playStep(stageIndex);
  };

  const toggleMasteredWord = (wordKey) => {
    soundEngine.playCorrect(1);
    triggerFloatingXp('✓ Đã thuộc +5 XP');
    setMasteredWords((prev) => {
      const updated = { ...prev, [wordKey]: !prev[wordKey] };
      if (!updated[wordKey]) delete updated[wordKey];
      if (typeof window !== 'undefined') {
        localStorage.setItem(`vocab_mastered_topic_${topicId}`, JSON.stringify(updated));
      }
      return updated;
    });
  };

  const handleRateFlashcard = (rating) => {
    if (fcDeck.length === 0) return;
    const origIdx = fcDeck[fcPos];
    const updatedRatings = { ...fcRatings, [origIdx]: rating };
    setFcRatings(updatedRatings);

    const wordObj = words[origIdx];
    if (wordObj && rating === 'known' && !masteredWords[wordObj.word]) {
      toggleMasteredWord(wordObj.word);
    }

    if (rating === 'known') {
      soundEngine.playCorrect(fcCombo + 1);
      triggerFloatingXp('+10 XP 🔥');
      const nextCombo = fcCombo + 1;
      setFcCombo(nextCombo);
      if (nextCombo > fcMaxCombo) setFcMaxCombo(nextCombo);
      setFcSwipeDir('right');
    } else if (rating === 'hard') {
      soundEngine.playFlip();
      setFcCombo(0);
      setFcSwipeDir('left');
    } else {
      soundEngine.playWrong();
      setFcCombo(0);
      setFcSwipeDir('left');
    }

    setTimeout(() => {
      setFcSwipeDir(null);
      setIsFlipped(false);

      let nextDeck = [...fcDeck];
      if (rating === 'again') {
        nextDeck.push(origIdx);
        setFcDeck(nextDeck);
      }

      if (fcPos + 1 < nextDeck.length) {
        setFcPos(fcPos + 1);
      } else {
        const knownTotal = Object.values(updatedRatings).filter((r) => r === 'known').length;
        handleFinishSession(knownTotal);
      }
    }, 220);
  };

  const handleShuffleFlashcards = () => {
    soundEngine.playFlip();
    const shuffled = shuffleArray(words.map((_, i) => i));
    setFcDeck(shuffled);
    setFcPos(0);
    setIsFlipped(false);
    setFcCombo(0);
  };

  const handleReviewUnlearnedFlashcards = () => {
    soundEngine.playFlip();
    const unlearnedIndices = words.map((_, i) => i).filter((i) => fcRatings[i] !== 'known');
    if (unlearnedIndices.length === 0) return;
    setFcDeck(shuffleArray(unlearnedIndices));
    setFcPos(0);
    setIsFlipped(false);
  };

  const handleInstantQuizSelect = (chosenWord) => {
    if (quizChecked) return;
    const currentQ = quizQuestions[currentIndex];
    if (!currentQ) return;

    const isRight = chosenWord === currentQ.correctAnswer;
    setSelectedOption(chosenWord);
    setQuizChecked(true);

    setQuizResults((prev) => ({
      ...prev,
      [currentIndex]: { selected: chosenWord, isCorrect: isRight },
    }));

    if (isRight) {
      soundEngine.playCorrect(quizCombo + 1);
      const nextCombo = quizCombo + 1;
      const multiplier = nextCombo >= 5 ? 3 : nextCombo >= 3 ? 2 : 1;
      const earned = 15 * multiplier;
      triggerFloatingXp(`+${earned} XP ⚡`);
      setQuizScore((p) => p + 1);
      setQuizCombo(nextCombo);
      setQuizXp((p) => p + earned);
    } else {
      soundEngine.playWrong();
      setQuizCombo(0);
    }

    if (currentQ.example && currentQ.example !== 'Chưa có câu ví dụ minh họa.') {
      playAudio(currentQ.example, 'example', 'quiz_sentence');
    } else {
      playAudio(currentQ.correctAnswer, 'word', 'quiz_sentence');
    }
  };

  const handleUseFiftyFifty = () => {
    if (fiftyFiftyLeft <= 0 || quizChecked) return;
    soundEngine.playFlip();
    const currentQ = quizQuestions[currentIndex];
    if (!currentQ) return;

    const wrongWords = currentQ.options.filter((opt) => opt.word !== currentQ.correctAnswer).map((opt) => opt.word);
    const twoToRemove = shuffleArray(wrongWords).slice(0, 2);
    setEliminatedOptions(twoToRemove);
    setFiftyFiftyLeft((p) => p - 1);
  };

  const handleUseAudioHint = () => {
    if (audioHintLeft <= 0) return;
    const currentQ = quizQuestions[currentIndex];
    if (!currentQ) return;
    playAudio(currentQ.correctAnswer, 'word', 'quiz_hint');
    setAudioHintLeft((p) => p - 1);
  };

  const handleReviewWrongQuiz = () => {
    soundEngine.playFlip();
    const wrongQuestions = quizQuestions.filter((_, idx) => quizResults[idx] && !quizResults[idx].isCorrect);
    if (wrongQuestions.length === 0) return;
    setQuizQuestions(shuffleArray(wrongQuestions));
    setCurrentIndex(0);
    setSelectedOption(null);
    setQuizChecked(false);
    setQuizResults({});
    setQuizScore(0);
    setQuizCombo(0);
    setEliminatedOptions([]);
  };

  const handleTriggerMatchHint = () => {
    soundEngine.playFlip();
    const remaining = matchCards.filter((c) => !matchedCards.includes(c.uniqueId));
    if (remaining.length < 2) return;
    const targetPairId = remaining[0].pairId;
    const pairIds = remaining.filter((c) => c.pairId === targetPairId).map((c) => c.uniqueId);
    setMatchHintPairIds(pairIds);
    setTimeout(() => setMatchHintPairIds([]), 1500);
  };

  const handleShuffleMatchBoard = () => {
    soundEngine.playFlip();
    setSelectedCards([]);
    setMatchCards((prev) => shuffleArray([...prev]));
  };

  const handleFinishSession = async (finalScore = null) => {
    const totalElements = mode === 'match' ? Math.ceil(words.length / 10) : words.length;
    const scoreToSave = finalScore !== null ? finalScore : totalElements;
    setCompletedScoreDisplay({ score: scoreToSave, total: totalElements });
    soundEngine.playVictory();

    if (CURRENT_USER_ID) {
      try {
        await setDoc(
          doc(db, 'users', CURRENT_USER_ID, 'progress', `vocab_${mode}_${topicId}`),
          {
            status: 'completed',
            currentIndex: 0,
            score: scoreToSave,
            totalQuestions: totalElements,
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
  const goToListen = (idx) => {
    setCurrentIndex(idx);
    const prevStatus = listenResultsMap[idx];
    if (prevStatus) {
      setUserAnswer(shuffledPool[idx]?.word || '');
      setListenChecked(true);
      setListenResult(prevStatus);
    } else {
      setUserAnswer('');
      setListenChecked(false);
      setListenResult(null);
    }
    setListenHintCount(0);
  };

  const goToQuiz = (idx) => {
    setCurrentIndex(idx);
    const prevRes = quizResults[idx];
    if (prevRes) {
      setSelectedOption(prevRes.selected);
      setQuizChecked(true);
    } else {
      setSelectedOption(null);
      setQuizChecked(false);
    }
    setEliminatedOptions([]);
  };

  const goToMatchRound = (roundIdx) => {
    setCurrentIndex(roundIdx);
    setSelectedCards([]);
    setMatchedCards([]);
    setMatchElapsed(0);
    setMatchCombo(0);
    setMatchHintPairIds([]);
    setMatchCards(generateMatchCardsForRound(shuffledPool, roundIdx));
  };

  const handleCheckListenAnswer = () => {
    if (!userAnswer.trim() || listenChecked) return;
    const correctAnswer = shuffledPool[currentIndex]?.word.toLowerCase().trim();
    const isRight = userAnswer.toLowerCase().trim() === correctAnswer;
    const resStr = isRight ? 'correct' : 'wrong';

    setListenChecked(true);
    setListenResult(resStr);
    setListenResultsMap((prev) => ({ ...prev, [currentIndex]: resStr }));

    if (isRight) {
      soundEngine.playCorrect(listenCombo + 1);
      triggerFloatingXp('+15 XP 🎧');
      setListenCombo((p) => p + 1);
      playAudio(shuffledPool[currentIndex]?.word, 'word', 'listen_wave');
    } else {
      soundEngine.playWrong();
      setListenCombo(0);
    }
  };

  const handleRevealListenLetter = () => {
    if (listenChecked) return;
    soundEngine.playFlip();
    const targetWord = shuffledPool[currentIndex]?.word || '';
    if (!targetWord) return;
    const nextHint = Math.min(targetWord.length, listenHintCount + 1);
    setListenHintCount(nextHint);
    setUserAnswer(targetWord.slice(0, nextHint));
    listenInputRef.current?.focus();
  };

  const handleTyperInputChange = (e) => {
    const val = e.target.value;
    setTyperInput(val);
    const target = shuffledPool[currentIndex]?.word.toLowerCase().trim();
    if (val.toLowerCase().trim() === target) {
      soundEngine.playCorrect(typerScore + 1);
      triggerFloatingXp('+10 XP ⚡');
      setTyperScore((p) => p + 1);
      handleNextTyperWord();
    }
  };

  const handleNextTyperWord = () => {
    setTyperInput('');
    setTimeLeft(15);
    if (currentIndex < shuffledPool.length - 1) setCurrentIndex((p) => p + 1);
    else handleFinishSession(typerScore + 1);
  };

  const handleCardClick = (card) => {
    if (isChecking || matchedCards.includes(card.uniqueId) || selectedCards.some((c) => c.uniqueId === card.uniqueId)) return;

    soundEngine.playFlip();
    if (card.type === 'word') {
      playAudio(card.content, 'word', `match_${card.uniqueId}`);
    }

    const newSelection = [...selectedCards, card];
    setSelectedCards(newSelection);

    if (newSelection.length === 2) {
      setIsChecking(true);
      const [first, second] = newSelection;

      if (first.pairId === second.pairId && first.type !== second.type) {
        soundEngine.playCorrect(matchCombo + 1);
        triggerFloatingXp('+10 XP 🔗');
        const now = Date.now();
        if (now - lastMatchTimestamp <= 3500) {
          setMatchCombo((p) => p + 1);
        } else {
          setMatchCombo(1);
        }
        setLastMatchTimestamp(now);

        setCorrectCards([first.uniqueId, second.uniqueId]);
        setTimeout(() => {
          setMatchedCards((prev) => {
            const updated = [...prev, first.uniqueId, second.uniqueId];

            if (updated.length === matchCards.length) {
              const finishedSec = Number((matchElapsed / 10).toFixed(1));
              setMatchBestTimes((prevBest) => {
                const oldBest = prevBest[currentIndex];
                if (!oldBest || finishedSec < oldBest) {
                  const nextBest = { ...prevBest, [currentIndex]: finishedSec };
                  if (typeof window !== 'undefined') {
                    localStorage.setItem(`vocab_match_best_topic_${topicId}`, JSON.stringify(nextBest));
                  }
                  return nextBest;
                }
                return prevBest;
              });

              if (!matchRoundCompletion.includes(currentIndex)) {
                setMatchRoundCompletion((prevComp) => [...prevComp, currentIndex]);
              }

              const nextRoundIndex = currentIndex + 1;
              const totalRounds = Math.ceil(shuffledPool.length / 10);

              setTimeout(() => {
                if (nextRoundIndex < totalRounds) {
                  goToMatchRound(nextRoundIndex);
                } else {
                  handleFinishSession(totalRounds);
                }
              }, 600);
            }
            return updated;
          });
          setSelectedCards([]);
          setCorrectCards([]);
          setIsChecking(false);
        }, 280);
      } else {
        soundEngine.playWrong();
        setMatchCombo(0);
        setWrongCards([first.uniqueId, second.uniqueId]);
        setTimeout(() => {
          setSelectedCards([]);
          setWrongCards([]);
          setIsChecking(false);
        }, 650);
      }
    }
  };

  const handleSwitchMode = (newMode) => {
    soundEngine.playFlip();
    router.replace(`/vocabulary?mode=${newMode}&topic=${topicId}`);
  };

  const handleExit = () => {
    router.push('/home');
  };

  const surfaceCard = darkMode
    ? 'bg-slate-900/80 border-white/10 text-slate-100 backdrop-blur-xl'
    : 'bg-white/95 border-slate-200/90 text-slate-800 backdrop-blur-md';
  const subText = darkMode ? 'text-slate-400' : 'text-slate-500';
  const headingText = darkMode ? 'text-white' : 'text-slate-800';

  const renderFloatingTopBar = (subtitleBadge = null) => (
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
            <span className="text-lg">{topic.icon}</span>
            <div>
              <h2 className={`text-xs sm:text-sm font-black ${headingText}`}>
                Topic {topicId}: {topic.title}
              </h2>
              <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider">
                {subtitleBadge || `${words.length} từ cốt lõi • ${topic.subtitle}`}
              </span>
            </div>
          </div>
        </div>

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
  );

  const renderCompletePopup = () => (
    <>
      <ConfettiBurst active={showCompleteModal} />
      <FloatingXpBadge text={floatingXpText} />
      {showCompleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div
            className={`max-w-md w-full rounded-3xl p-7 text-center border shadow-2xl animate-arena-in ${
              darkMode ? 'bg-slate-900 border-emerald-400/30 text-white' : 'bg-white border-slate-100 text-slate-800'
            }`}
          >
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-3xl mx-auto mb-4 animate-bounce">
              🎉
            </div>
            <span className="inline-block text-xs font-black uppercase px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/30 mb-2">
              +50 XP Đã Cộng Vào Hồ Sơ
            </span>
            <h3 className="text-xl font-black mt-1">Hoàn thành Topic {topicId}!</h3>
            {completedScoreDisplay && (
              <p className="text-sm font-extrabold text-emerald-400 mt-1">
                Kết quả: {completedScoreDisplay.score} / {completedScoreDisplay.total}
              </p>
            )}
            <p className={`text-xs sm:text-sm mt-2 leading-relaxed ${subText}`}>
              Tiến độ chủ đề <strong>{topic.title}</strong> đã được lưu lên hệ thống.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 mt-6">
              <button
                onClick={() => setShowCompleteModal(false)}
                className={`flex-1 py-3 rounded-xl font-bold text-xs cursor-pointer ${
                  darkMode ? 'bg-white/10 text-slate-300 hover:bg-white/20' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Ở lại trang này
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
      )}
    </>
  );

  if (loading) {
    return (
      <div className={`${roboto.className} min-h-screen flex flex-col items-center justify-center gap-3 text-xs font-bold ${darkMode ? 'bg-[#060b14] text-slate-400' : 'bg-[#f4f7f9] text-slate-500'}`}>
        <div className="w-9 h-9 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin" />
        <span>Đang nạp dữ liệu từ vựng từ Google Sheets...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${roboto.className} min-h-screen flex flex-col items-center justify-center p-6 text-center gap-4 ${darkMode ? 'bg-[#060b14] text-slate-200' : 'bg-[#f4f7f9] text-slate-800'}`}>
        <span className="text-4xl">⚠️</span>
        <h3 className="text-lg font-black">Không thể tải danh sách từ vựng</h3>
        <p className={`text-xs max-w-md ${subText}`}>{error}</p>
        <button onClick={handleExit} className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer">
          ← Quay lại Trang chủ
        </button>
      </div>
    );
  }

  switch (mode) {
    case 'flashcard': {
      const currentOrigIdx = fcDeck[fcPos] ?? 0;
      const currentCard = words[currentOrigIdx] || words[0];
      const currentRating = fcRatings[currentOrigIdx];

      const knownCount = Object.values(fcRatings).filter((r) => r === 'known').length;
      const hardCount = Object.values(fcRatings).filter((r) => r === 'hard').length;
      const againCount = Object.values(fcRatings).filter((r) => r === 'again').length;
      const deckPct = fcDeck.length > 0 ? Math.min(100, Math.round(((fcPos + 1) / fcDeck.length) * 100)) : 0;

      return (
        <div className={`${roboto.className} min-h-screen flex flex-col antialiased relative overflow-x-hidden transition-colors duration-500 ${darkMode ? 'bg-[#060b14] text-slate-100' : 'bg-[#f4f7f9] text-slate-900'}`}>
          <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            <div
              className={`absolute inset-0 bg-[size:36px_36px] ${
                darkMode
                  ? 'bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)]'
                  : 'bg-[linear-gradient(to_right,rgba(15,23,42,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.045)_1px,transparent_1px)]'
              }`}
            />
            <div className="absolute -top-24 left-1/4 w-[420px] h-[420px] rounded-full blur-3xl bg-sky-400/20" />
            <div className="absolute bottom-0 right-10 w-[440px] h-[440px] rounded-full blur-3xl bg-emerald-400/15" />
          </div>

          {renderFloatingTopBar(`Smart Flashcards • Thẻ ${fcPos + 1}/${fcDeck.length}`)}

          <div className="flex-1 flex flex-col lg:flex-row p-4 md:p-6 max-w-6xl w-full mx-auto gap-6 items-start justify-center mt-2 relative z-10 animate-arena-in">
            <div className={`w-full lg:w-80 p-5 rounded-3xl border shadow-xl h-fit flex flex-col gap-4 ${surfaceCard}`}>
              <div className="flex items-center justify-between">
                <h3 className="font-black uppercase text-xs tracking-wider text-emerald-500">🧭 Bản Đồ Bộ Bài ({words.length})</h3>
                {fcCombo >= 2 && (
                  <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/40 animate-pulse">
                    🔥 Combo x{fcCombo}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className={`p-2 rounded-2xl border ${darkMode ? 'bg-emerald-500/10 border-emerald-400/30' : 'bg-emerald-50 border-emerald-200'}`}>
                  <div className="text-sm font-black text-emerald-400">{knownCount}</div>
                  <div className="text-[10px] font-bold text-emerald-500">Đã thuộc</div>
                </div>
                <div className={`p-2 rounded-2xl border ${darkMode ? 'bg-amber-500/10 border-amber-400/30' : 'bg-amber-50 border-amber-200'}`}>
                  <div className="text-sm font-black text-amber-400">{hardCount}</div>
                  <div className="text-[10px] font-bold text-amber-500">Hơi nhớ</div>
                </div>
                <div className={`p-2 rounded-2xl border ${darkMode ? 'bg-rose-500/10 border-rose-400/30' : 'bg-rose-50 border-rose-200'}`}>
                  <div className="text-sm font-black text-rose-400">{againCount}</div>
                  <div className="text-[10px] font-bold text-rose-500">Chưa nhớ</div>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2 max-h-64 overflow-y-auto pr-1">
                {words.map((w, origIdx) => {
                  const rating = fcRatings[origIdx];
                  const isCurrent = origIdx === currentOrigIdx;

                  let tileCls = darkMode
                    ? 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/15'
                    : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200';

                  if (rating === 'known') tileCls = 'bg-emerald-500/20 text-emerald-400 border-emerald-400/40';
                  else if (rating === 'hard') tileCls = 'bg-amber-500/20 text-amber-400 border-amber-400/40';
                  else if (rating === 'again') tileCls = 'bg-rose-500/20 text-rose-400 border-rose-400/40';

                  if (isCurrent) {
                    tileCls = 'bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 border-emerald-300 shadow-md scale-105 font-black';
                  }

                  return (
                    <button
                      key={origIdx}
                      title={w.word}
                      onClick={() => {
                        soundEngine.playFlip();
                        const foundPos = fcDeck.findIndex((dIdx) => dIdx === origIdx);
                        setIsFlipped(false);
                        if (foundPos >= 0) {
                          setFcPos(foundPos);
                        } else {
                          const newDeck = [...fcDeck, origIdx];
                          setFcDeck(newDeck);
                          setFcPos(newDeck.length - 1);
                        }
                      }}
                      className={`py-2 rounded-xl font-bold text-xs border transition-all cursor-pointer ${tileCls}`}
                    >
                      {origIdx + 1}
                    </button>
                  );
                })}
              </div>

              <div className={`pt-3 border-t flex flex-col gap-2 ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleShuffleFlashcards}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-extrabold border transition cursor-pointer flex items-center justify-center gap-1 ${
                      darkMode ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/15' : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span>🔀</span>
                    <span>Xáo trộn</span>
                  </button>

                  <button
                    onClick={() => {
                      soundEngine.playFlip();
                      setIsFlipped(false);
                      setFcReverse((prev) => !prev);
                    }}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-extrabold border transition cursor-pointer flex items-center justify-center gap-1 ${
                      fcReverse
                        ? 'bg-sky-500/20 border-sky-400/40 text-sky-400'
                        : darkMode
                        ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/15'
                        : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span>🔄</span>
                    <span>{fcReverse ? 'Việt → Anh' : 'Anh → Việt'}</span>
                  </button>
                </div>

                {knownCount < words.length && (hardCount > 0 || againCount > 0) && (
                  <button
                    onClick={handleReviewUnlearnedFlashcards}
                    className="w-full py-2 px-3 rounded-xl text-[11px] font-black bg-amber-500/20 border border-amber-400/40 text-amber-400 hover:bg-amber-500 hover:text-slate-950 transition cursor-pointer"
                  >
                    🔁 Ôn tập trung {words.length - knownCount} từ chưa thuộc
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 w-full max-w-xl flex flex-col gap-5">
              <div className={`px-4 py-3 rounded-2xl border flex items-center justify-between gap-4 ${surfaceCard}`}>
                <div className="flex items-center gap-2 text-xs font-extrabold">
                  <span className="text-emerald-500">Tiến trình phiên:</span>
                  <span className={headingText}>
                    {fcPos + 1} / {fcDeck.length} thẻ
                  </span>
                </div>
                <div className="flex-1 max-w-[180px] h-2 rounded-full overflow-hidden bg-slate-500/20">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 rounded-full transition-all duration-300"
                    style={{ width: `${deckPct}%` }}
                  />
                </div>
                <span className={`hidden sm:inline text-[11px] font-semibold ${subText}`}>
                  Phím: <kbd className="px-1.5 py-0.5 rounded bg-slate-500/20 font-mono">Space</kbd> lật •{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-500/20 font-mono">1-2-3</kbd> chọn
                </span>
              </div>

              <div className="relative pt-3 pb-2">
                <div
                  className={`absolute inset-x-8 top-0 h-80 rounded-[2rem] border transition-all duration-300 ${
                    darkMode ? 'bg-slate-900/40 border-white/5' : 'bg-white/50 border-slate-200/60'
                  } scale-[0.92] -translate-y-2 pointer-events-none`}
                />
                <div
                  className={`absolute inset-x-4 top-1.5 h-80 rounded-[2rem] border transition-all duration-300 ${
                    darkMode ? 'bg-slate-900/65 border-white/10' : 'bg-white/75 border-slate-200/80'
                  } scale-[0.96] -translate-y-1 pointer-events-none`}
                />

                <div
                  onClick={() => {
                    const nextFlip = !isFlipped;
                    setIsFlipped(nextFlip);
                    soundEngine.playFlip();
                    if (nextFlip && currentCard?.word) {
                      playAudio(currentCard.word, 'word');
                    }
                  }}
                  style={{
                    transform:
                      fcSwipeDir === 'right'
                        ? 'translateX(42px) rotate(5deg)'
                        : fcSwipeDir === 'left'
                        ? 'translateX(-42px) rotate(-5deg)'
                        : 'translateX(0) rotate(0deg)',
                    opacity: fcSwipeDir ? 0.45 : 1,
                  }}
                  className="relative w-full h-80 sm:h-[340px] cursor-pointer [perspective:1100px] select-none transition-all duration-200"
                >
                  <div className={`relative w-full h-full duration-500 [transform-style:preserve-3d] ${isFlipped ? '[transform:rotateY(180deg)]' : ''}`}>
                    <div
                      className={`absolute inset-0 w-full h-full rounded-[2rem] border-2 shadow-2xl p-7 flex flex-col items-center justify-between text-center [backface-visibility:hidden] ${
                        currentRating === 'known'
                          ? darkMode
                            ? 'bg-slate-900/95 border-emerald-400/50'
                            : 'bg-white border-emerald-400'
                          : surfaceCard
                      }`}
                    >
                      <span className={`pointer-events-none absolute -right-3 -top-6 text-[8rem] font-black tracking-tighter select-none leading-none ${darkMode ? 'text-white/[0.035]' : 'text-slate-900/[0.04]'}`}>
                        {String(currentOrigIdx + 1).padStart(2, '0')}
                      </span>

                      <div className="w-full flex items-center justify-between text-[11px] font-extrabold relative z-10">
                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500 uppercase tracking-wider">
                          {fcReverse ? 'Mặt trước • Nghĩa Việt' : 'Mặt trước • Từ vựng'}
                        </span>
                        {currentRating && (
                          <span
                            className={`px-2.5 py-1 rounded-full uppercase ${
                              currentRating === 'known'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : currentRating === 'hard'
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-rose-500/20 text-rose-400'
                            }`}
                          >
                            {currentRating === 'known' ? '✓ Đã thuộc' : currentRating === 'hard' ? '⚡ Hơi nhớ' : '↻ Cần ôn'}
                          </span>
                        )}
                      </div>

                      <div className="relative z-10 flex flex-col items-center my-auto px-2">
                        {!fcReverse ? (
                          <>
                            <h2 className={`text-3xl sm:text-5xl font-black tracking-tight ${headingText}`}>{currentCard?.word}</h2>
                            {currentCard?.ipa && (
                              <p className={`text-sm sm:text-base font-mono font-bold mt-2.5 px-3.5 py-1 rounded-xl border ${darkMode ? 'bg-white/5 border-white/10 text-cyan-300' : 'bg-slate-100 border-slate-200 text-slate-600'}`}>
                                {currentCard.ipa}
                              </p>
                            )}
                            <div className="flex items-center gap-2 mt-4" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => playAudio(currentCard?.word, 'word', 'fc_us', null, 'en-US')}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                                  speakingId === 'fc_us'
                                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                    : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950'
                                }`}
                              >
                                🇺🇸 US
                              </button>
                              <button
                                type="button"
                                onClick={() => playAudio(currentCard?.word, 'word', 'fc_uk', null, 'en-GB')}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                                  speakingId === 'fc_uk'
                                    ? 'bg-sky-400 text-slate-950 border-sky-300'
                                    : 'bg-sky-500/15 border-sky-400/30 text-sky-400 hover:bg-sky-400 hover:text-slate-950'
                                }`}
                              >
                                🇬🇧 UK
                              </button>
                            </div>
                          </>
                        ) : (
                          <h2 className="text-2xl sm:text-3xl font-black text-emerald-400 leading-snug">{currentCard?.meaning}</h2>
                        )}
                      </div>

                      <span className={`text-[11px] font-bold relative z-10 ${subText}`}>👆 Chạm vào thẻ hoặc nhấn Space để lật & nghe phát âm</span>
                    </div>

                    <div className="absolute inset-0 w-full h-full rounded-[2rem] bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 text-white shadow-2xl p-7 flex flex-col items-center justify-between text-center [backface-visibility:hidden] [transform:rotateY(180deg)] border-2 border-emerald-300/40">
                      <div className="w-full flex items-center justify-between text-[11px] font-extrabold">
                        <span className="px-2.5 py-1 rounded-full bg-black/20 uppercase tracking-wider">
                          {fcReverse ? 'Đáp án Tiếng Anh' : 'Nghĩa & Ngữ cảnh TOEIC'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playAudio(currentCard?.word, 'word');
                          }}
                          className="px-3 py-1 rounded-full bg-white/20 hover:bg-white/30 text-xs font-black cursor-pointer"
                        >
                          🔊 Nghe từ
                        </button>
                      </div>

                      <div className="my-auto px-2">
                        {fcReverse ? (
                          <>
                            <h3 className="text-3xl sm:text-4xl font-black tracking-tight">{currentCard?.word}</h3>
                            <p className="text-sm font-mono text-emerald-100 mt-1">{currentCard?.ipa}</p>
                          </>
                        ) : (
                          <h3 className="text-2xl sm:text-3xl font-black px-2 leading-snug">{currentCard?.meaning}</h3>
                        )}

                        {currentCard?.example && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-4 p-3.5 rounded-2xl bg-black/20 border border-white/15 text-xs sm:text-sm italic leading-relaxed max-w-md mx-auto"
                          >
                            &ldquo;{renderHighlightedExample(currentCard.example, currentCard.word, true)}&rdquo;
                            <button
                              type="button"
                              onClick={() => playAudio(currentCard.example, 'example')}
                              className="mt-2 mx-auto block px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 not-italic font-extrabold text-[11px] cursor-pointer"
                            >
                              💬 Nghe cả câu ví dụ
                            </button>
                          </div>
                        )}
                      </div>

                      <span className="text-[11px] font-bold text-emerald-100/90">Đánh giá mức độ ghi nhớ của bạn ở bên dưới 👇</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => handleRateFlashcard('again')}
                  className={`p-3.5 rounded-2xl border-2 font-black text-xs flex flex-col items-center gap-1 transition active:scale-95 cursor-pointer ${
                    darkMode
                      ? 'bg-rose-500/15 border-rose-400/40 text-rose-300 hover:bg-rose-500 hover:text-white'
                      : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-500 hover:text-white'
                  }`}
                >
                  <span className="text-base">🔴</span>
                  <span>Chưa nhớ (1)</span>
                  <span className="text-[10px] font-semibold opacity-75">Lặp lại sau</span>
                </button>

                <button
                  onClick={() => handleRateFlashcard('hard')}
                  className={`p-3.5 rounded-2xl border-2 font-black text-xs flex flex-col items-center gap-1 transition active:scale-95 cursor-pointer ${
                    darkMode
                      ? 'bg-amber-500/15 border-amber-400/40 text-amber-300 hover:bg-amber-500 hover:text-slate-950'
                      : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-500 hover:text-white'
                  }`}
                >
                  <span className="text-base">🟡</span>
                  <span>Hơi nhớ (2)</span>
                  <span className="text-[10px] font-semibold opacity-75">Đánh dấu vàng</span>
                </button>

                <button
                  onClick={() => handleRateFlashcard('known')}
                  className="p-3.5 rounded-2xl border-2 border-emerald-400/50 bg-gradient-to-br from-emerald-500 to-teal-500 text-slate-950 font-black text-xs flex flex-col items-center gap-1 shadow-lg shadow-emerald-500/20 hover:brightness-110 transition active:scale-95 cursor-pointer"
                >
                  <span className="text-base">🟢</span>
                  <span>Đã thuộc (3)</span>
                  <span className="text-[10px] font-bold opacity-80">+1 Combo</span>
                </button>
              </div>
            </div>
          </div>
          {renderCompletePopup()}
        </div>
      );
    }

    case 'listen': {
      const currentListenWord = shuffledPool[currentIndex];
      const escapedTarget = currentListenWord?.word ? currentListenWord.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';
      const maskedExample = escapedTarget
        ? currentListenWord.example.replace(new RegExp(`\\b${escapedTarget}\\w*\\b`, 'gi'), '[...]')
        : currentListenWord?.example;
      const isWaveActive = speakingId === 'listen_wave' || speakingId === 'listen_slow' || speakingId === 'listen_sentence';
      const correctListenCount = Object.values(listenResultsMap).filter((v) => v === 'correct').length;

      return (
        <div className={`${roboto.className} min-h-screen flex flex-col antialiased relative overflow-x-hidden transition-colors duration-500 ${darkMode ? 'bg-[#060b14] text-slate-100' : 'bg-[#f4f7f9] text-slate-900'}`}>
          <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            <div
              className={`absolute inset-0 bg-[size:36px_36px] ${
                darkMode
                  ? 'bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)]'
                  : 'bg-[linear-gradient(to_right,rgba(15,23,42,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.045)_1px,transparent_1px)]'
              }`}
            />
            <div className="absolute -top-24 left-1/4 w-[420px] h-[420px] rounded-full blur-3xl bg-sky-400/20" />
            <div className="absolute bottom-0 right-10 w-[440px] h-[440px] rounded-full blur-3xl bg-emerald-400/15" />
          </div>

          {renderFloatingTopBar(`Audio Radar Studio • Đúng ${correctListenCount}/${shuffledPool.length}`)}

          <div className="flex-1 flex flex-col lg:flex-row p-4 md:p-6 max-w-6xl w-full mx-auto gap-6 items-start justify-center mt-2 relative z-10 animate-arena-in">
            <div className={`w-full lg:w-80 p-5 rounded-3xl border shadow-xl h-fit flex flex-col gap-4 ${surfaceCard}`}>
              <div className="flex items-center justify-between">
                <h3 className="font-black uppercase text-xs tracking-wider text-emerald-500">🎧 Danh Sách Câu ({shuffledPool.length})</h3>
                {listenCombo >= 2 && (
                  <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/40 animate-pulse">
                    🔥 x{listenCombo}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-5 gap-2 max-h-72 overflow-y-auto pr-1">
                {shuffledPool.map((_, i) => {
                  const st = listenResultsMap[i];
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
                      onClick={() => goToListen(i)}
                      className={`py-2 rounded-xl font-bold text-xs border transition-all cursor-pointer ${btnCls}`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>

              <div className={`pt-3 border-t flex items-center justify-between text-xs ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
                <span className={`font-bold ${subText}`}>Tự động phát khi qua câu</span>
                <button
                  onClick={() => setAutoPlayOnNextListen((p) => !p)}
                  className={`px-3 py-1 rounded-xl font-black text-[11px] border transition cursor-pointer ${
                    autoPlayOnNextListen
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-400'
                      : darkMode
                      ? 'bg-white/5 border-white/10 text-slate-400'
                      : 'bg-slate-100 border-slate-200 text-slate-500'
                  }`}
                >
                  {autoPlayOnNextListen ? 'BẬT' : 'TẮT'}
                </button>
              </div>
            </div>

            <div className="flex-1 max-w-xl w-full flex flex-col items-center gap-5">
              <div className={`w-full rounded-[2rem] border shadow-2xl p-6 sm:p-8 flex flex-col items-center gap-5 text-center relative overflow-hidden ${surfaceCard}`}>
                <span className={`pointer-events-none absolute -right-2 -top-5 text-7xl font-black tracking-tighter select-none ${darkMode ? 'text-white/[0.035]' : 'text-slate-900/[0.04]'}`}>
                  L{String(currentIndex + 1).padStart(2, '0')}
                </span>

                <div className="flex flex-col items-center gap-3 relative z-10">
                  <button
                    onClick={() => playAudio(currentListenWord?.word, 'word', 'listen_wave')}
                    className={`w-24 h-24 rounded-3xl flex flex-col items-center justify-center gap-1.5 border-2 cursor-pointer transition-all active:scale-95 shadow-lg ${
                      isWaveActive
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-emerald-500/30 scale-105'
                        : darkMode
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-400/35 hover:bg-emerald-500 hover:text-slate-950'
                        : 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-600 hover:text-white'
                    }`}
                  >
                    <div className="flex items-end gap-1 h-7">
                      {[14, 24, 18, 26, 12].map((h, barIdx) => (
                        <span
                          key={barIdx}
                          style={{ height: isWaveActive ? `${h}px` : '8px' }}
                          className={`w-1.5 rounded-full bg-current transition-all duration-200 ${
                            isWaveActive ? 'animate-pulse' : 'opacity-70'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-wider">Nghe từ</span>
                  </button>

                  <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setVoiceAccent('en-US');
                        playAudio(currentListenWord?.word, 'word', 'listen_wave', null, 'en-US');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                        voiceAccent === 'en-US'
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-400'
                          : darkMode
                          ? 'bg-white/5 border-white/10 text-slate-400'
                          : 'bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                    >
                      🇺🇸 Giọng Mỹ
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setVoiceAccent('en-GB');
                        playAudio(currentListenWord?.word, 'word', 'listen_wave', null, 'en-GB');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                        voiceAccent === 'en-GB'
                          ? 'bg-sky-500/20 border-sky-400/50 text-sky-400'
                          : darkMode
                          ? 'bg-white/5 border-white/10 text-slate-400'
                          : 'bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                    >
                      🇬🇧 Giọng Anh
                    </button>

                    <button
                      type="button"
                      onClick={() => playAudio(currentListenWord?.word, 'word', 'listen_slow', null, voiceAccent, 0.65)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                        speakingId === 'listen_slow'
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : darkMode
                          ? 'bg-white/5 border-white/10 text-amber-300 hover:bg-white/15'
                          : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                      }`}
                    >
                      🐢 Chậm 0.7x
                    </button>

                    <button
                      type="button"
                      onClick={() => playAudio(currentListenWord?.example, 'example', 'listen_sentence')}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                        speakingId === 'listen_sentence'
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : darkMode
                          ? 'bg-white/5 border-white/10 text-cyan-300 hover:bg-white/15'
                          : 'bg-cyan-50 border-cyan-200 text-cyan-700 hover:bg-cyan-100'
                      }`}
                    >
                      💬 Nghe cả câu
                    </button>
                  </div>
                </div>

                <div className={`w-full rounded-2xl p-4 border relative z-10 ${darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="text-sm sm:text-base font-black text-emerald-400">{currentListenWord?.meaning}</div>
                  <div className={`text-[11px] font-mono font-bold mt-1 ${subText}`}>
                    Độ dài: {currentListenWord?.word.length} chữ cái
                    {listenChecked && currentListenWord?.ipa ? ` • ${currentListenWord.ipa}` : ''}
                  </div>
                </div>

                <p className={`italic text-xs sm:text-sm leading-relaxed relative z-10 ${subText}`}>
                  &ldquo;
                  {listenChecked
                    ? renderHighlightedExample(currentListenWord?.example, currentListenWord?.word)
                    : maskedExample}
                  &rdquo;
                </p>

                <div className="w-full flex flex-col gap-2.5 relative z-10">
                  <input
                    ref={listenInputRef}
                    type="text"
                    value={userAnswer}
                    disabled={listenChecked}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (!listenChecked) handleCheckListenAnswer();
                        else if (currentIndex < shuffledPool.length - 1) goToListen(currentIndex + 1);
                        else handleFinishSession(correctListenCount);
                      }
                    }}
                    placeholder="Gõ từ tiếng Anh nghe được (nhấn Enter)..."
                    className={`w-full p-4 border-2 outline-none rounded-2xl text-center font-black text-xl tracking-wide transition-all shadow-inner ${
                      !listenChecked
                        ? darkMode
                          ? 'bg-slate-950 text-white border-white/15 focus:border-emerald-400'
                          : 'bg-slate-50 text-slate-900 border-slate-200 focus:border-emerald-500 focus:bg-white'
                        : ''
                    } ${listenChecked && listenResult === 'correct' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500' : ''} ${
                      listenChecked && listenResult === 'wrong' ? 'bg-rose-500/15 text-rose-400 border-rose-500' : ''
                    }`}
                  />

                  {!listenChecked && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleRevealListenLetter}
                        className={`px-3 py-1 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
                          darkMode
                            ? 'bg-amber-500/15 border-amber-400/30 text-amber-300 hover:bg-amber-500 hover:text-slate-950'
                            : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                        }`}
                      >
                        ✨ Gợi ý 1 chữ cái ({listenHintCount}/{currentListenWord?.word.length || 0})
                      </button>
                    </div>
                  )}
                </div>

                {listenChecked && listenResult === 'correct' && (
                  <div className="w-full p-3 bg-emerald-500/15 border border-emerald-400/30 rounded-2xl text-xs font-black text-emerald-400">
                    🎯 Chính xác tuyệt đối! ({currentListenWord?.word} — {currentListenWord?.ipa})
                  </div>
                )}

                {listenChecked && listenResult === 'wrong' && (
                  <div className="w-full p-3 bg-rose-500/15 border border-rose-400/30 rounded-2xl">
                    <p className="text-xs text-rose-400 font-bold mb-0.5">Đáp án đúng là:</p>
                    <p className="text-lg font-black text-rose-300 tracking-wide">
                      {currentListenWord?.word} <span className="text-xs font-mono opacity-80">{currentListenWord?.ipa}</span>
                    </p>
                  </div>
                )}
              </div>

              <div className="flex gap-3 w-full">
                {currentIndex > 0 && (
                  <button
                    onClick={() => goToListen(currentIndex - 1)}
                    className={`px-5 py-4 border font-bold text-xs rounded-2xl shadow-sm transition cursor-pointer ${
                      darkMode ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    ← Trở lại
                  </button>
                )}
                <button
                  onClick={() => {
                    if (!listenChecked) handleCheckListenAnswer();
                    else {
                      if (currentIndex < shuffledPool.length - 1) goToListen(currentIndex + 1);
                      else handleFinishSession(correctListenCount);
                    }
                  }}
                  className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-sm p-4 rounded-2xl shadow-lg shadow-emerald-500/20 border-none cursor-pointer transition active:scale-95"
                >
                  {!listenChecked
                    ? 'Kiểm tra đáp án (Enter) ✔'
                    : currentIndex < shuffledPool.length - 1
                    ? 'Từ tiếp theo (Enter) →'
                    : 'Hoàn thành bài tập 🎉'}
                </button>
              </div>
            </div>
          </div>
          {renderCompletePopup()}
        </div>
      );
    }

    case 'quiz': {
      if (quizQuestions.length === 0) return null;
      const currentQuestion = quizQuestions[currentIndex];
      const letters = ['A', 'B', 'C', 'D'];
      const wrongCount = Object.values(quizResults).filter((r) => !r.isCorrect).length;
      const multiplier = quizCombo >= 5 ? 3 : quizCombo >= 3 ? 2 : 1;

      return (
        <div className={`${roboto.className} min-h-screen flex flex-col antialiased relative overflow-x-hidden transition-colors duration-500 ${darkMode ? 'bg-[#060b14] text-slate-100' : 'bg-[#f4f7f9] text-slate-900'}`}>
          <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            <div
              className={`absolute inset-0 bg-[size:36px_36px] ${
                darkMode
                  ? 'bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)]'
                  : 'bg-[linear-gradient(to_right,rgba(15,23,42,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.045)_1px,transparent_1px)]'
              }`}
            />
            <div className="absolute -top-24 left-1/4 w-[420px] h-[420px] rounded-full blur-3xl bg-amber-400/15" />
            <div className="absolute bottom-0 right-10 w-[440px] h-[440px] rounded-full blur-3xl bg-emerald-400/15" />
          </div>

          {renderFloatingTopBar(`Quiz Arena • Đúng ${quizScore}/${quizQuestions.length} • ${quizXp} XP`)}

          <div className="flex-1 flex flex-col lg:flex-row p-4 md:p-6 max-w-6xl w-full mx-auto gap-6 items-start justify-center mt-2 relative z-10 animate-arena-in">
            <div className={`w-full lg:w-80 p-5 rounded-3xl border shadow-xl h-fit flex flex-col gap-4 ${surfaceCard}`}>
              <div className="flex items-center justify-between">
                <h3 className="font-black uppercase text-xs tracking-wider text-emerald-500">🎯 Bảng Câu Hỏi ({quizQuestions.length})</h3>
                <span className="text-xs font-black text-amber-400">⚡ {quizXp} XP</span>
              </div>

              <div className="grid grid-cols-5 gap-2 max-h-72 overflow-y-auto pr-1">
                {quizQuestions.map((_, i) => {
                  const res = quizResults[i];
                  const isCurrent = currentIndex === i;

                  let btnCls = darkMode
                    ? 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/15'
                    : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200';

                  if (res?.isCorrect) {
                    btnCls = 'bg-emerald-500/20 text-emerald-400 border-emerald-400/40';
                  } else if (res && !res.isCorrect) {
                    btnCls = 'bg-rose-500/20 text-rose-400 border-rose-400/40';
                  }

                  if (isCurrent) {
                    btnCls = 'bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 border-emerald-300 shadow-md scale-105 font-black';
                  }

                  return (
                    <button
                      key={i}
                      onClick={() => goToQuiz(i)}
                      className={`py-2 rounded-xl font-bold text-xs border transition-all cursor-pointer ${btnCls}`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>

              {wrongCount > 0 && (
                <button
                  onClick={handleReviewWrongQuiz}
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-black bg-rose-500/20 border border-rose-400/40 text-rose-400 hover:bg-rose-500 hover:text-white transition cursor-pointer"
                >
                  🔁 Luyện lại {wrongCount} câu làm sai
                </button>
              )}
            </div>

            <div className="flex-1 max-w-2xl w-full flex flex-col gap-5">
              <div className={`px-4 py-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${surfaceCard}`}>
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-black text-emerald-500">
                    Câu {currentIndex + 1}/{quizQuestions.length}
                  </span>
                  {quizCombo >= 2 ? (
                    <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/40 animate-pulse">
                      🔥 Combo x{quizCombo} ({multiplier}x XP)
                    </span>
                  ) : (
                    <span className={`text-[11px] font-semibold ${subText}`}>Phím tắt: 1–4 hoặc A–D</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={fiftyFiftyLeft <= 0 || quizChecked}
                    onClick={handleUseFiftyFifty}
                    title="Loại bỏ 2 đáp án sai"
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      darkMode
                        ? 'bg-violet-500/15 border-violet-400/30 text-violet-300 hover:bg-violet-500 hover:text-white'
                        : 'bg-violet-50 border-violet-200 text-violet-700 hover:bg-violet-600 hover:text-white'
                    }`}
                  >
                    <span>✂️ 50:50</span>
                    <span className="px-1.5 rounded bg-black/20">{fiftyFiftyLeft}</span>
                  </button>

                  <button
                    type="button"
                    disabled={audioHintLeft <= 0}
                    onClick={handleUseAudioHint}
                    title="Nghe phát âm từ khóa gợi ý"
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      darkMode
                        ? 'bg-sky-500/15 border-sky-400/30 text-sky-300 hover:bg-sky-500 hover:text-slate-950'
                        : 'bg-sky-50 border-sky-200 text-sky-700 hover:bg-sky-600 hover:text-white'
                    }`}
                  >
                    <span>🔊 Nghe từ</span>
                    <span className="px-1.5 rounded bg-black/20">{audioHintLeft}</span>
                  </button>
                </div>
              </div>

              <div className={`w-full rounded-[2rem] border shadow-xl p-6 sm:p-7 flex flex-col gap-4 relative overflow-hidden ${surfaceCard}`}>
                <span className={`pointer-events-none absolute -right-2 -top-5 text-7xl font-black tracking-tighter select-none ${darkMode ? 'text-white/[0.035]' : 'text-slate-900/[0.04]'}`}>
                  Q{String(currentIndex + 1).padStart(2, '0')}
                </span>

                <div className="flex items-center justify-between gap-2 relative z-10">
                  <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500">
                    Điền từ vào ngữ cảnh TOEIC
                  </span>
                  {quizChecked && (
                    <button
                      type="button"
                      onClick={() => playAudio(currentQuestion.example, 'example', 'quiz_sentence')}
                      className={`px-3 py-1 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        speakingId === 'quiz_sentence'
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : darkMode
                          ? 'bg-white/10 border-white/15 text-cyan-300 hover:bg-white/20'
                          : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      🔊 Nghe cả câu
                    </button>
                  )}
                </div>

                <h3 className={`text-lg sm:text-xl font-bold leading-relaxed relative z-10 ${headingText}`}>
                  &ldquo;
                  {quizChecked
                    ? renderHighlightedExample(currentQuestion.example, currentQuestion.correctAnswer)
                    : currentQuestion.maskedSentence}
                  &rdquo;
                </h3>

                <div
                  className={`p-3.5 rounded-2xl border text-xs sm:text-sm flex items-center justify-between gap-2 relative z-10 ${
                    darkMode ? 'bg-slate-950/65 border-white/10 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <span>
                    💡 Nghĩa cần điền: <strong className="text-emerald-500 font-black">&ldquo;{currentQuestion.meaning}&rdquo;</strong>
                  </span>
                  {quizChecked && currentQuestion.ipa && (
                    <span className="font-mono text-xs text-cyan-400 shrink-0">{currentQuestion.ipa}</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
                {currentQuestion.options.map((optObj, idx) => {
                  const optionWord = optObj.word;
                  const isEliminated = eliminatedOptions.includes(optionWord);
                  const isSelected = selectedOption === optionWord;
                  const isCorrect = optionWord === currentQuestion.correctAnswer;

                  let optStyle = darkMode
                    ? 'bg-slate-900/80 border-white/10 text-slate-100 hover:border-emerald-400/70 hover:bg-slate-800/90'
                    : 'bg-white border-slate-200 text-slate-800 hover:border-emerald-400 hover:shadow-md';

                  let badgeStyle = darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600';

                  if (isEliminated && !quizChecked) {
                    optStyle = 'opacity-30 line-through pointer-events-none border-white/5';
                  } else if (quizChecked) {
                    if (isCorrect) {
                      optStyle = 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-lg shadow-emerald-500/15 scale-[1.01]';
                      badgeStyle = 'bg-emerald-500 text-slate-950';
                    } else if (isSelected && !isCorrect) {
                      optStyle = 'bg-rose-500/20 border-rose-400 text-rose-300';
                      badgeStyle = 'bg-rose-500 text-white';
                    } else {
                      optStyle = darkMode
                        ? 'bg-slate-900/40 border-white/5 text-slate-400 opacity-75'
                        : 'bg-slate-50 border-slate-200/60 text-slate-500 opacity-75';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      disabled={quizChecked || isEliminated}
                      onClick={() => handleInstantQuizSelect(optionWord)}
                      className={`p-4 border-2 rounded-2xl text-left transition-all flex items-start gap-3 cursor-pointer ${optStyle}`}
                    >
                      <span className={`w-7 h-7 rounded-xl font-black text-xs flex items-center justify-center shrink-0 mt-0.5 ${badgeStyle}`}>
                        {quizChecked && isCorrect ? '✓' : quizChecked && isSelected && !isCorrect ? '✕' : letters[idx]}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-black text-base truncate">{optionWord}</div>
                        {quizChecked && (
                          <div className={`text-xs font-semibold mt-1 line-clamp-2 ${isCorrect ? 'text-emerald-400' : subText}`}>
                            {optObj.meaning}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-3 w-full mt-1">
                {currentIndex > 0 && (
                  <button
                    onClick={() => goToQuiz(currentIndex - 1)}
                    className={`px-5 py-3.5 border font-extrabold text-xs rounded-2xl shadow-sm transition cursor-pointer ${
                      darkMode ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    ← Câu trước
                  </button>
                )}

                {quizChecked ? (
                  <button
                    onClick={() => {
                      if (currentIndex < quizQuestions.length - 1) goToQuiz(currentIndex + 1);
                      else handleFinishSession(quizScore);
                    }}
                    className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-sm p-4 rounded-2xl shadow-lg shadow-emerald-500/20 cursor-pointer transition active:scale-95"
                  >
                    {currentIndex < quizQuestions.length - 1 ? 'Câu tiếp theo (Enter) →' : 'Hoàn thành & Nhận XP 🏆'}
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      if (currentIndex < quizQuestions.length - 1) goToQuiz(currentIndex + 1);
                    }}
                    className={`flex-1 font-bold text-xs p-3.5 rounded-2xl border transition cursor-pointer ${
                      darkMode ? 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10' : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    Bỏ qua câu này ➔
                  </button>
                )}
              </div>
            </div>
          </div>
          {renderCompletePopup()}
        </div>
      );
    }

    case 'match': {
      const totalRounds = Math.ceil(shuffledPool.length / 10);
      const formattedSeconds = (matchElapsed / 10).toFixed(1);
      const currentRoundBest = matchBestTimes[currentIndex];
      const matchedPairsCount = Math.floor(matchedCards.length / 2);
      const totalPairsInRound = Math.floor(matchCards.length / 2);

      return (
        <div className={`${roboto.className} min-h-screen flex flex-col antialiased relative overflow-x-hidden transition-colors duration-500 ${darkMode ? 'bg-[#060b14] text-slate-100' : 'bg-[#f4f7f9] text-slate-900'}`}>
          <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            <div
              className={`absolute inset-0 bg-[size:36px_36px] ${
                darkMode
                  ? 'bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)]'
                  : 'bg-[linear-gradient(to_right,rgba(15,23,42,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.045)_1px,transparent_1px)]'
              }`}
            />
            <div className="absolute -top-24 left-1/4 w-[420px] h-[420px] rounded-full blur-3xl bg-teal-400/20" />
            <div className="absolute bottom-0 right-10 w-[440px] h-[440px] rounded-full blur-3xl bg-emerald-400/15" />
          </div>

          {renderFloatingTopBar(`Match Arena • Vòng ${currentIndex + 1}/${totalRounds} • ${formattedSeconds}s`)}

          <div className="flex-1 flex flex-col lg:flex-row p-4 md:p-6 max-w-6xl w-full mx-auto gap-6 items-start justify-center mt-2 relative z-10 animate-arena-in">
            <div className={`w-full lg:w-80 p-5 rounded-3xl border shadow-xl h-fit flex flex-col gap-4 ${surfaceCard}`}>
              <div className="flex items-center justify-between">
                <h3 className="font-black uppercase text-xs tracking-wider text-emerald-500">🔗 Các Vòng Đấu</h3>
                {matchCombo >= 2 && (
                  <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/40 animate-pulse">
                    🔥 Combo x{matchCombo}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {Array.from({ length: totalRounds }).map((_, i) => {
                  const isCompleted = matchRoundCompletion.includes(i);
                  const isCurrent = currentIndex === i;
                  const bestTime = matchBestTimes[i];

                  let btnStyle = darkMode
                    ? 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/15'
                    : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200';
                  if (isCurrent) {
                    btnStyle = 'bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 border-emerald-300 shadow-md scale-[1.02] font-black';
                  } else if (isCompleted) {
                    btnStyle = 'bg-emerald-500/20 text-emerald-400 border-emerald-400/35';
                  }

                  return (
                    <button
                      key={i}
                      onClick={() => goToMatchRound(i)}
                      className={`py-3 px-2.5 rounded-2xl font-bold text-xs border transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer ${btnStyle}`}
                    >
                      <div className="flex items-center gap-1">
                        {isCompleted && !isCurrent && <span>✅</span>}
                        <span>Vòng {i + 1}</span>
                      </div>
                      {bestTime && (
                        <span className={`text-[10px] font-mono ${isCurrent ? 'text-slate-900 font-extrabold' : 'text-amber-400'}`}>
                          🏆 {bestTime}s
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className={`pt-3 border-t flex flex-col gap-2 ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
                <button
                  onClick={handleTriggerMatchHint}
                  className={`w-full py-2.5 px-3 rounded-xl text-xs font-black border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    darkMode
                      ? 'bg-amber-500/15 border-amber-400/30 text-amber-300 hover:bg-amber-500 hover:text-slate-950'
                      : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                  }`}
                >
                  <span>💡</span>
                  <span>Gợi ý 1 cặp trên bàn</span>
                </button>

                <button
                  onClick={handleShuffleMatchBoard}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-extrabold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    darkMode
                      ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15'
                      : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>🔀</span>
                  <span>Xáo lại vị trí</span>
                </button>
              </div>
            </div>

            <div className="flex-1 w-full max-w-4xl flex flex-col gap-4">
              <div className={`p-4 rounded-2xl shadow-sm border flex flex-wrap justify-between items-center gap-3 ${surfaceCard}`}>
                <div className="flex items-center gap-3">
                  <span className={`font-black text-xs sm:text-sm ${headingText}`}>
                    Vòng {currentIndex + 1}/{totalRounds}
                  </span>
                  <span className="text-xs font-extrabold text-emerald-400 bg-emerald-500/15 px-2.5 py-1 rounded-full">
                    Đã ghép: {matchedPairsCount}/{totalPairsInRound} cặp
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-black px-3 py-1 rounded-xl bg-slate-500/15">
                    <span>⏱️</span>
                    <span className="text-cyan-400">{formattedSeconds}s</span>
                  </div>
                  {currentRoundBest && (
                    <div className="text-xs font-mono font-black px-3 py-1 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-400/30">
                      🏆 Kỷ lục: {currentRoundBest}s
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 w-full">
                {matchCards.map((card) => {
                  const isSelected = selectedCards.some((c) => c.uniqueId === card.uniqueId);
                  const isMatched = matchedCards.includes(card.uniqueId);
                  const isCorrect = correctCards.includes(card.uniqueId);
                  const isWrong = wrongCards.includes(card.uniqueId);
                  const isHinted = matchHintPairIds.includes(card.uniqueId);
                  const isWord = card.type === 'word';

                  let cls = darkMode
                    ? isWord
                      ? 'bg-slate-900/90 border-emerald-500/25 text-white hover:border-emerald-400'
                      : 'bg-slate-900/75 border-sky-500/25 text-slate-200 hover:border-sky-400'
                    : isWord
                    ? 'bg-white border-emerald-200 text-slate-900 hover:border-emerald-400'
                    : 'bg-sky-50/50 border-sky-200 text-slate-700 hover:border-sky-400';

                  if (isHinted && !isSelected) {
                    cls = 'bg-amber-500/25 border-amber-400 text-amber-300 animate-pulse shadow-lg shadow-amber-500/20';
                  }
                  if (isSelected) cls = 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-md scale-[1.03]';
                  if (isCorrect) cls = 'bg-emerald-500/25 border-emerald-400 text-emerald-300 shadow-lg scale-[1.03]';
                  if (isWrong) cls = 'bg-rose-500/25 border-rose-500 text-rose-300 animate-bounce';

                  return (
                    <div
                      key={card.uniqueId}
                      onClick={() => handleCardClick(card)}
                      className={`relative h-28 rounded-2xl p-3 flex flex-col items-center justify-center text-center font-bold text-sm border-2 cursor-pointer select-none transition-all duration-200 ${
                        isMatched ? 'opacity-0 scale-75 pointer-events-none' : 'hover:scale-[1.02]'
                      } ${cls}`}
                    >
                      <span
                        className={`absolute top-2 left-2.5 text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          isWord
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-sky-500/15 text-sky-400'
                        }`}
                      >
                        {isWord ? 'EN 🔊' : 'VI'}
                      </span>
                      <span className={`line-clamp-3 leading-relaxed mt-2 ${isWord ? 'font-black text-base' : 'text-xs sm:text-sm'}`}>
                        {card.content}
                      </span>
                    </div>
                  );
                })}
              </div>

              {currentIndex > 0 && (
                <button
                  onClick={() => goToMatchRound(currentIndex - 1)}
                  className={`w-full border font-bold text-xs py-3 rounded-xl shadow-sm transition cursor-pointer mt-2 ${
                    darkMode ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  ← Trở lại vòng trước
                </button>
              )}
            </div>
          </div>
          {renderCompletePopup()}
        </div>
      );
    }

    case 'typer': {
      if (shuffledPool.length === 0) return null;
      const currentTyperWord = shuffledPool[currentIndex];
      const maskedTyperSentence = currentTyperWord?.example.replace(new RegExp(`\\b${currentTyperWord?.word}\\b`, 'gi'), '_____');

      return (
        <div className={`${roboto.className} min-h-screen flex flex-col antialiased relative overflow-x-hidden ${darkMode ? 'bg-[#060b14] text-slate-100' : 'bg-[#f4f7f9] text-slate-900'}`}>
          {renderFloatingTopBar(`Đua tốc độ phản xạ • Từ ${currentIndex + 1}/${shuffledPool.length}`)}

          <div className="flex-1 max-w-xl w-full mx-auto p-4 flex flex-col justify-center gap-6 relative z-10 animate-arena-in">
            <div className={`flex items-center justify-between border p-4 px-6 rounded-2xl shadow-sm w-full ${surfaceCard}`}>
              <div className="flex items-center gap-2">
                <span className="text-xl">⏱️</span>
                <div className="flex flex-col">
                  <span className={`text-[10px] font-bold uppercase ${subText}`}>Thời gian phản xạ</span>
                  <span className={`text-xl font-black ${timeLeft <= 5 ? 'text-rose-500 animate-pulse' : headingText}`}>{timeLeft} giây</span>
                </div>
              </div>
              <div className="w-[1px] h-8 bg-slate-500/20" />
              <div className="flex items-center gap-2">
                <div className="flex flex-col text-right">
                  <span className={`text-[10px] font-bold uppercase ${subText}`}>Từ gõ đúng</span>
                  <span className="text-xl font-black text-emerald-500">
                    {typerScore} / {shuffledPool.length}
                  </span>
                </div>
                <span className="text-xl">🏆</span>
              </div>
            </div>

            <div className={`w-full h-2 rounded-full overflow-hidden shadow-inner ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
              <div
                className={`h-full transition-all duration-1000 ease-linear ${timeLeft <= 5 ? 'bg-rose-500' : 'bg-amber-400'}`}
                style={{ width: `${(timeLeft / 15) * 100}%` }}
              />
            </div>

            <div className={`w-full rounded-3xl border shadow-xl p-6 flex flex-col items-center gap-4 text-center ${surfaceCard}`}>
              <span className="text-[10px] font-black text-emerald-400 tracking-widest uppercase">Recall & Spelling Match</span>
              <div className={`w-full rounded-2xl p-4 border my-1 ${darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-100'}`}>
                <p className={`font-black text-lg leading-snug ${headingText}`}>{currentTyperWord?.meaning}</p>
                <p className={`font-mono text-xs font-bold mt-1.5 inline-block px-3 py-0.5 rounded-full border ${darkMode ? 'bg-slate-950 border-white/10 text-cyan-300' : 'bg-white border-slate-200 text-slate-500'}`}>
                  Độ dài: {currentTyperWord?.word.length} chữ cái | {currentTyperWord?.ipa}
                </p>
              </div>
              <div className="w-full bg-emerald-500/10 border border-emerald-400/20 rounded-2xl p-4 text-left">
                <p className={`italic text-xs ${subText}`}>&ldquo;{maskedTyperSentence}&rdquo;</p>
              </div>

              <input
                type="text"
                autoFocus
                value={typerInput}
                onChange={handleTyperInputChange}
                placeholder="Gõ thật nhanh từ tiếng Anh..."
                className={`w-full p-4 border-2 rounded-2xl text-center font-black text-xl tracking-wide focus:outline-none transition-colors shadow-inner ${
                  darkMode
                    ? 'bg-slate-950 border-white/15 text-white focus:border-emerald-400 placeholder-slate-600'
                    : 'bg-white border-slate-200 text-slate-900 focus:border-emerald-500 placeholder-slate-400'
                }`}
              />
            </div>
            <button
              onClick={handleNextTyperWord}
              className={`w-full font-bold text-xs p-3.5 rounded-2xl cursor-pointer transition ${
                darkMode ? 'bg-white/10 text-slate-400 hover:bg-white/15' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
              }`}
            >
              Bỏ qua ➔
            </button>
          </div>
          {renderCompletePopup()}
        </div>
      );
    }

    case 'invaders': {
      if (shuffledPool.length === 0) return null;
      const currentActiveTarget = shuffledPool[currentIndex];
      const escapedInvader = currentActiveTarget?.word
        ? currentActiveTarget.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        : '';
      const maskedArcadeSentence = escapedInvader
        ? currentActiveTarget.example.replace(new RegExp(`\\b${escapedInvader}\\w*\\b`, 'gi'), '_____')
        : currentActiveTarget?.example;

      return (
        <div className={`${roboto.className} min-h-screen flex flex-col antialiased relative overflow-x-hidden select-none transition-colors duration-500 ${darkMode ? 'bg-[#060b14] text-slate-100' : 'bg-[#f4f7f9] text-slate-900'}`}>
          <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            <div
              className={`absolute inset-0 bg-[size:36px_36px] ${
                darkMode
                  ? 'bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)]'
                  : 'bg-[linear-gradient(to_right,rgba(15,23,42,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.045)_1px,transparent_1px)]'
              }`}
            />
            <div className="absolute -top-24 left-1/4 w-[420px] h-[420px] rounded-full blur-3xl bg-violet-500/20" />
            <div className="absolute bottom-0 right-10 w-[440px] h-[440px] rounded-full blur-3xl bg-emerald-400/15" />
          </div>

          {renderFloatingTopBar(`Vượt Chướng Ngại Vật • Mục tiêu ${currentIndex + 1}/${shuffledPool.length}`)}

          <div className="flex-1 max-w-2xl w-full mx-auto p-4 md:p-6 flex flex-col justify-between gap-4 mt-2 relative z-10 animate-arena-in">
            <div className={`flex items-center justify-between border p-4 px-6 rounded-3xl shadow-lg w-full ${surfaceCard}`}>
              <div className="flex flex-col gap-1">
                <span className={`text-[10px] font-black uppercase tracking-wider ${subText}`}>Năng lượng khiên (HP)</span>
                <div className="flex gap-1.5 text-lg">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <span
                      key={i}
                      className={`transition-all duration-300 ${
                        i < gameHealth ? 'text-rose-500 scale-110 drop-shadow-[0_0_8px_rgba(244,63,94,0.7)]' : 'opacity-20 scale-90'
                      }`}
                    >
                      ❤️
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex flex-col text-right gap-0.5">
                <span className={`text-[10px] font-black uppercase tracking-wider ${subText}`}>Đã tiêu diệt</span>
                <span className="text-xl font-black text-emerald-400 font-mono tracking-wider">
                  {gameScore} / {shuffledPool.length}
                </span>
              </div>
            </div>

            <div className={`flex-1 w-full rounded-[2rem] border shadow-2xl relative overflow-hidden min-h-[370px] flex flex-col justify-between p-6 ${surfaceCard}`}>
              <div
                className="absolute left-0 right-0 mx-auto w-11/12 max-w-md transition-all duration-100 ease-linear flex flex-col items-center"
                style={{ top: `${wordYPos}%` }}
              >
                <div
                  className={`w-full p-4 rounded-2xl border-2 flex flex-col items-center justify-center text-center shadow-xl transition-transform duration-150 ${
                    laserEffect
                      ? 'bg-emerald-500/30 border-emerald-400 scale-90 drop-shadow-[0_0_18px_rgba(52,211,153,0.85)]'
                      : darkMode
                      ? 'bg-slate-950/90 border-amber-400/70'
                      : 'bg-white border-amber-400'
                  }`}
                >
                  <span className="text-[9px] font-black bg-amber-500/20 text-amber-400 border border-amber-400/30 px-2.5 py-0.5 rounded-full uppercase tracking-wider mb-1.5">
                    ☄️ Thiên thạch từ vựng
                  </span>
                  <p className={`font-black text-base md:text-lg leading-snug ${headingText}`}>{currentActiveTarget?.meaning}</p>
                  <p className={`font-mono text-[11px] mt-1.5 ${subText}`}>
                    Gợi ý: {currentActiveTarget?.word.length} chữ cái • {currentActiveTarget?.ipa}
                  </p>
                </div>
                <div className="w-1.5 h-6 bg-gradient-to-b from-amber-400 to-transparent opacity-70 animate-pulse mt-0.5" />
              </div>

              {laserEffect && (
                <div
                  className="absolute left-0 right-0 mx-auto w-1.5 bg-gradient-to-t from-emerald-400 via-cyan-300 to-white animate-pulse"
                  style={{ top: 0, bottom: '18%', zIndex: 10 }}
                />
              )}
              <div className="absolute bottom-[16%] left-0 right-0 w-full h-[2px] bg-gradient-to-r from-transparent via-rose-500 to-transparent opacity-80 animate-pulse" />

              <div className={`mt-auto w-full border rounded-2xl p-3.5 z-20 ${darkMode ? 'bg-slate-950/80 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[9px] font-black text-emerald-500 uppercase tracking-wider block mb-1">Ngữ cảnh TOEIC mục tiêu</span>
                <p className={`italic text-xs leading-relaxed font-medium ${subText}`}>&ldquo;{maskedArcadeSentence}&rdquo;</p>
              </div>
            </div>

            <div className={`w-full p-4 border rounded-3xl shadow-xl ${surfaceCard}`}>
              <input
                type="text"
                autoFocus
                value={gameInput}
                disabled={isGameOver}
                onChange={handleInvadersInputChange}
                placeholder="Gõ chính xác từ tiếng Anh để bắn tia Laser..."
                className={`w-full p-4 border-2 rounded-2xl text-center font-black text-lg tracking-wider focus:outline-none transition ${
                  darkMode
                    ? 'bg-slate-950 border-white/15 text-emerald-400 focus:border-emerald-400 placeholder-slate-600'
                    : 'bg-slate-50 border-slate-200 text-emerald-700 focus:border-emerald-500 placeholder-slate-400'
                }`}
              />
            </div>
          </div>
          {renderCompletePopup()}
        </div>
      );
    }

    case 'learn':
    default: {
      const activeWord = words[stageIndex] || words[0];
      const isCurrentMastered = activeWord ? !!masteredWords[activeWord.word] : false;
      const isMeaningHidden = blurMeanings && !stageRevealed;

      return (
        <div className={`${roboto.className} min-h-screen flex flex-col relative overflow-x-hidden transition-colors duration-500 ${darkMode ? 'bg-[#060b14] text-slate-100' : 'bg-[#f4f7f9] text-slate-900'}`}>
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

          {renderFloatingTopBar(`Spotlight Studio • ${masteredCount}/${words.length} đã thuộc`)}

          <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto p-4 md:p-6 mt-1 flex flex-col gap-5 animate-arena-in">
            <div className={`rounded-3xl border p-4 sm:p-5 shadow-lg flex flex-wrap items-center justify-between gap-4 ${surfaceCard}`}>
              <div className="flex items-center gap-3 min-w-[210px]">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-xl shrink-0">
                  {topic.icon}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between text-xs font-extrabold mb-1">
                    <span className={subText}>Đã chinh phục</span>
                    <span className="text-emerald-500">
                      {masteredCount}/{words.length} ({masteredPct}%)
                    </span>
                  </div>
                  <div className={`w-44 sm:w-52 h-2 rounded-full overflow-hidden ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(masteredPct, masteredCount > 0 ? 6 : 0)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setBlurMeanings(!blurMeanings);
                    setStageRevealed(false);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition flex items-center gap-1.5 cursor-pointer ${
                    blurMeanings
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-400'
                      : darkMode
                      ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <span>{blurMeanings ? '🙈' : '👁️'}</span>
                  <span>{blurMeanings ? 'Đang che nghĩa' : 'Che nghĩa'}</span>
                </button>

                <button
                  onClick={handleToggleAutoPlay}
                  className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition flex items-center gap-1.5 cursor-pointer ${
                    isAutoPlaying
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-400 animate-pulse'
                      : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-500 hover:bg-emerald-500 hover:text-slate-950'
                  }`}
                >
                  <span>{isAutoPlaying ? '⏹️' : '▶️'}</span>
                  <span>{isAutoPlaying ? 'Dừng phát' : 'Nghe tự động'}</span>
                </button>

                <div className={`flex p-1 rounded-xl border ${darkMode ? 'bg-slate-950/60 border-white/10' : 'bg-slate-100 border-slate-200'}`}>
                  <button
                    onClick={() => setLearnViewMode('stage')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${
                      learnViewMode === 'stage' ? 'bg-emerald-600 text-white' : subText
                    }`}
                  >
                    🎯 Tiêu điểm
                  </button>
                  <button
                    onClick={() => setLearnViewMode('list')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${
                      learnViewMode === 'list' ? 'bg-emerald-600 text-white' : subText
                    }`}
                  >
                    📋 Danh sách
                  </button>
                </div>
              </div>
            </div>

            {learnViewMode === 'stage' && activeWord ? (
              <>
                <div
                  className={`relative rounded-[2rem] border p-6 sm:p-10 shadow-2xl overflow-hidden transition-all duration-300 ${
                    isCurrentMastered
                      ? darkMode
                        ? 'bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-emerald-950/50 border-emerald-400/50'
                        : 'bg-gradient-to-br from-white via-emerald-50/40 to-teal-50/60 border-emerald-400'
                      : surfaceCard
                  }`}
                >
                  <span
                    className={`pointer-events-none absolute -right-4 -top-8 text-[9rem] font-black tracking-tighter select-none leading-none ${
                      isCurrentMastered ? 'text-emerald-400/[0.08]' : darkMode ? 'text-white/[0.035]' : 'text-slate-900/[0.04]'
                    }`}
                  >
                    {String(stageIndex + 1).padStart(2, '0')}
                  </span>

                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 mb-6">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-400/30">
                        Từ {stageIndex + 1} / {words.length}
                      </span>
                      {isCurrentMastered && (
                        <span className="text-xs font-black px-3 py-1 rounded-full bg-amber-400/20 text-amber-400 border border-amber-400/40">
                          ✓ Đã thuộc
                        </span>
                      )}
                    </div>

                    <span className={`hidden md:inline-block text-[11px] font-semibold ${subText}`}>
                      Phím tắt: <kbd className="px-1.5 py-0.5 rounded bg-slate-500/20 font-mono">←</kbd>{' '}
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-500/20 font-mono">→</kbd> chuyển từ •{' '}
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-500/20 font-mono">Space</kbd> nghe •{' '}
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-500/20 font-mono">Enter</kbd> đã thuộc
                    </span>
                  </div>

                  <div className="relative z-10 flex flex-col items-center text-center my-2">
                    <h1 className={`text-4xl sm:text-5xl md:text-6xl font-black tracking-tight ${headingText}`}>{activeWord.word}</h1>

                    <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4">
                      {activeWord.ipa && (
                        <span
                          className={`text-sm sm:text-base font-mono font-bold px-4 py-1.5 rounded-2xl border ${
                            darkMode ? 'bg-white/5 border-white/10 text-cyan-300' : 'bg-slate-100 border-slate-200 text-slate-600'
                          }`}
                        >
                          {activeWord.ipa}
                        </span>
                      )}

                      <button
                        onClick={() => playAudio(activeWord.word, 'word', 'stage_us', null, 'en-US')}
                        className={`px-3.5 py-1.5 rounded-2xl text-xs font-black border transition flex items-center gap-1.5 cursor-pointer ${
                          speakingId === 'stage_us'
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400 scale-105'
                            : darkMode
                            ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-600 hover:text-white'
                        }`}
                      >
                        <span>🇺🇸</span>
                        <span>US</span>
                      </button>

                      <button
                        onClick={() => playAudio(activeWord.word, 'word', 'stage_uk', null, 'en-GB')}
                        className={`px-3.5 py-1.5 rounded-2xl text-xs font-black border transition flex items-center gap-1.5 cursor-pointer ${
                          speakingId === 'stage_uk'
                            ? 'bg-sky-400 text-slate-950 border-sky-300 scale-105'
                            : darkMode
                            ? 'bg-sky-500/15 border-sky-400/30 text-sky-400 hover:bg-sky-400 hover:text-slate-950'
                            : 'bg-sky-50 border-sky-200 text-sky-700 hover:bg-sky-600 hover:text-white'
                        }`}
                      >
                        <span>🇬🇧</span>
                        <span>UK</span>
                      </button>
                    </div>

                    <div
                      onClick={() => blurMeanings && setStageRevealed(!stageRevealed)}
                      className={`mt-6 px-6 py-3.5 rounded-2xl border max-w-xl w-full transition ${blurMeanings ? 'cursor-pointer' : ''} ${
                        darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-50 border-slate-200/80'
                      }`}
                    >
                      <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500 block mb-1">Nghĩa tiếng Việt</span>
                      <p
                        className={`text-xl sm:text-2xl font-black text-emerald-400 transition-all duration-200 ${
                          isMeaningHidden ? 'blur-md select-none opacity-50' : ''
                        }`}
                      >
                        {activeWord.meaning}
                      </p>
                      {isMeaningHidden && <span className="text-[11px] font-bold text-amber-400 mt-1 block">(Bấm vào khung này để mở nghĩa)</span>}
                    </div>

                    {activeWord.example && (
                      <div
                        className={`mt-4 p-4 sm:p-5 rounded-2xl border max-w-2xl w-full flex flex-col sm:flex-row items-center justify-between gap-3 text-left ${
                          darkMode ? 'bg-slate-950/75 border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <p className="text-xs sm:text-sm italic leading-relaxed">
                          &ldquo;{renderHighlightedExample(activeWord.example, activeWord.word)}&rdquo;
                        </p>
                        <button
                          onClick={() => playAudio(activeWord.example, 'example', 'stage_ex', null, 'en-US')}
                          className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                            speakingId === 'stage_ex'
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                              : darkMode
                              ? 'bg-white/5 border-white/15 text-cyan-300 hover:bg-white/15'
                              : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          💬 Nghe câu ví dụ
                        </button>
                      </div>
                    )}
                  </div>

                  <div className={`relative z-10 mt-8 pt-5 border-t flex flex-wrap items-center justify-between gap-3 ${darkMode ? 'border-white/10' : 'border-slate-100'}`}>
                    <button
                      onClick={() => {
                        setStageRevealed(false);
                        setStageIndex((prev) => (prev - 1 >= 0 ? prev - 1 : words.length - 1));
                      }}
                      className={`px-5 py-3.5 rounded-2xl font-extrabold text-xs border transition cursor-pointer ${
                        darkMode ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/15' : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      ← Từ trước
                    </button>

                    <button
                      onClick={() => {
                        if (!isCurrentMastered) toggleMasteredWord(activeWord.word);
                        setStageRevealed(false);
                        if (stageIndex + 1 < words.length) {
                          setStageIndex(stageIndex + 1);
                        }
                      }}
                      className={`flex-1 max-w-xs py-3.5 px-5 rounded-2xl font-black text-xs sm:text-sm shadow-lg transition active:scale-95 cursor-pointer ${
                        isCurrentMastered
                          ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950'
                          : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:brightness-110 shadow-emerald-500/25'
                      }`}
                    >
                      {isCurrentMastered
                        ? stageIndex + 1 < words.length
                          ? '✓ Đã thuộc • Qua từ tiếp →'
                          : '✓ Đã thuộc từ cuối cùng'
                        : '✓ Đánh dấu Đã thuộc & Tiếp tục'}
                    </button>

                    <button
                      onClick={() => {
                        setStageRevealed(false);
                        setStageIndex((prev) => (prev + 1 < words.length ? prev + 1 : 0));
                      }}
                      className={`px-5 py-3.5 rounded-2xl font-extrabold text-xs border transition cursor-pointer ${
                        darkMode ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/15' : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      Từ sau →
                    </button>
                  </div>
                </div>

                <div className={`rounded-3xl border p-4 sm:p-5 shadow-md ${surfaceCard}`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className={`text-xs font-black uppercase tracking-wider ${headingText}`}>
                      🧭 Dải Từ Vựng Trong Chủ Đề (Bấm để nhảy nhanh)
                    </span>
                    <span className={`text-[11px] font-bold ${subText}`}>Màu xanh = Đã thuộc</span>
                  </div>

                  <div className="flex flex-wrap gap-2 max-h-44 overflow-y-auto pr-1">
                    {words.map((w, idx) => {
                      const done = !!masteredWords[w.word];
                      const current = idx === stageIndex;
                      return (
                        <button
                          key={`${w.word}_${idx}`}
                          onClick={() => {
                            setStageIndex(idx);
                            setStageRevealed(false);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition flex items-center gap-1.5 cursor-pointer ${
                            current
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400 scale-105 shadow-md'
                              : done
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-400/30 hover:bg-emerald-500/25'
                              : darkMode
                              ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/15'
                              : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          <span className="opacity-60 font-mono text-[10px]">{idx + 1}.</span>
                          <span>{w.word}</span>
                          {done && !current && <span className="text-[10px]">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-4">
                <div className={`rounded-2xl border p-3.5 flex items-center gap-2 ${surfaceCard}`}>
                  <span>🔍</span>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm nhanh từ vựng hoặc nghĩa tiếng Việt..."
                    className="w-full bg-transparent outline-none text-xs sm:text-sm font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredWords.map((item, idx) => {
                    const done = !!masteredWords[item.word];
                    return (
                      <div
                        key={`${item.word}_${idx}`}
                        onClick={() => {
                          const realIdx = words.findIndex((w) => w.word === item.word);
                          if (realIdx >= 0) setStageIndex(realIdx);
                          setLearnViewMode('stage');
                        }}
                        className={`p-4 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition hover:border-emerald-400 ${surfaceCard}`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-emerald-500 font-bold">#{idx + 1}</span>
                            <span className={`font-black text-base truncate ${headingText}`}>{item.word}</span>
                            <span className="text-xs font-mono text-cyan-400">{item.ipa}</span>
                          </div>
                          <p className="text-xs font-bold text-emerald-500 mt-0.5 truncate">{item.meaning}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => playAudio(item.word, 'word')}
                            className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center cursor-pointer"
                          >
                            🔊
                          </button>
                          <button
                            onClick={() => toggleMasteredWord(item.word)}
                            className={`px-2.5 h-9 rounded-xl text-xs font-black border cursor-pointer ${
                              done
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                : darkMode
                                ? 'bg-white/5 border-white/10 text-slate-400'
                                : 'bg-slate-100 border-slate-200 text-slate-500'
                            }`}
                          >
                            ✓
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className={`rounded-3xl border p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md mb-8 ${surfaceCard}`}>
              <div className="text-center sm:text-left">
                <h3 className={`text-base font-black ${headingText}`}>Sẵn sàng thử thách trí nhớ với {topic.title}?</h3>
                <p className={`text-xs mt-0.5 ${subText}`}>Lưu tiến độ hoàn thành (+50 XP) hoặc chuyển thẳng sang luyện Flashcards & Trắc nghiệm!</p>
              </div>

              <div className="flex flex-wrap gap-2.5 justify-center">
                <button
                  onClick={() => handleSwitchMode('flashcard')}
                  className={`px-4 py-3 rounded-xl font-extrabold text-xs border transition cursor-pointer ${
                    darkMode ? 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/15' : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  🃏 Luyện Flashcards
                </button>
                <button
                  onClick={() => handleFinishSession(words.length)}
                  className="px-5 py-3 rounded-xl font-black text-xs bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 shadow-lg shadow-emerald-500/20 transition active:scale-95 cursor-pointer"
                >
                  Đã học xong & Lưu tiến trình 🚀
                </button>
              </div>
            </div>
          </main>
          {renderCompletePopup()}
        </div>
      );
    }
  }
}

export default function VocabularyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-slate-400 text-xs font-bold">Đang nạp tiến trình học từ vựng...</div>}>
      <VocabularyContent />
    </Suspense>
  );
}