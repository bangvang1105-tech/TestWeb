'use client';

import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '@/utils/soundEffects';

export default function ScorecardModal({
  isOpen,
  onClose,
  studentName = 'Học viên Arena',
  bookName = 'ETS 2026',
  testId = '1',
  scoreResult,
}) {
  const canvasRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState('');

  useEffect(() => {
    if (!isOpen || !scoreResult || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;

    // 1. Nền Gradient tối sang trọng
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#060b14');
    bgGrad.addColorStop(0.55, '#0f172a');
    bgGrad.addColorStop(1, '#064e3b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Lưới tọa độ mờ
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 45) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 45) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Quầng sáng cực quang góc trên & dưới
    const topGlow = ctx.createRadialGradient(W * 0.8, 120, 20, W * 0.8, 120, 420);
    topGlow.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
    topGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, W, H);

    // Khung viền thẻ chính
    const drawRoundRect = (x, y, w, h, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    drawRoundRect(56, 56, W - 112, H - 112, 44);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
    ctx.stroke();

    // 2. Header thương hiệu
    ctx.fillStyle = '#10b981';
    drawRoundRect(110, 110, 76, 76, 20);
    ctx.fill();
    ctx.fillStyle = '#060b14';
    ctx.font = '900 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TB', 148, 160);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px sans-serif';
    ctx.fillText('TOEIC THẦY BĂNG', 208, 145);
    ctx.fillStyle = '#34d399';
    ctx.font = '700 20px sans-serif';
    ctx.fillText('ARENA 990 • CHỨNG NHẬN KẾT QUẢ THI THỬ', 208, 178);

    // Ngày thi bên góc phải
    const dateStr = new Date().toLocaleDateString('vi-VN');
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 22px sans-serif';
    ctx.fillText(`Ngày: ${dateStr}`, W - 110, 156);

    // 3. Thông tin thí sinh & Đề thi
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 22px sans-serif';
    ctx.fillText('THÍ SINH CHINH PHỤC', W / 2, 268);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 48px sans-serif';
    ctx.fillText(String(studentName).toUpperCase(), W / 2, 326);

    drawRoundRect(W / 2 - 220, 352, 440, 48, 24);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 22px sans-serif';
    ctx.fillText(`🎯 ${String(bookName).toUpperCase()} — TEST ${testId}`, W / 2, 384);

    // 4. Vòng tròn điểm tổng /990
    drawRoundRect(110, 440, W - 220, 320, 36);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.font = '800 22px sans-serif';
    ctx.fillText('ĐIỂM QUY ĐỔI CHUẨN IIG', W / 2, 495);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 132px sans-serif';
    ctx.fillText(`${scoreResult.totalToeicScore}`, W / 2 - 55, 625);

    ctx.fillStyle = '#64748b';
    ctx.font = '800 44px sans-serif';
    ctx.fillText('/990', W / 2 + 165, 625);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 24px sans-serif';
    ctx.fillText(`Tổng số câu trả lời đúng: ${scoreResult.totalCorrect} / 200 câu`, W / 2, 682);

    // 2 thẻ điểm LC & RC
    drawRoundRect(150, 712, 360, 74, 22);
    ctx.fillStyle = 'rgba(14, 165, 233, 0.2)';
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.font = '900 26px sans-serif';
    ctx.fillText(`🎧 LC: ${scoreResult.listeningScore}/495 (${scoreResult.listeningCorrect} câu)`, 330, 758);

    drawRoundRect(W - 510, 712, 360, 74, 22);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
    ctx.fill();
    ctx.fillStyle = '#34d399';
    ctx.font = '900 26px sans-serif';
    ctx.fillText(`📖 RC: ${scoreResult.readingScore}/495 (${scoreResult.readingCorrect} câu)`, W - 330, 758);

    // 5. Biểu đồ hiệu suất 7 Parts
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 22px sans-serif';
    ctx.fillText('PHÂN TÍCH HIỆU SUẤT CHI TIẾT 7 PARTS', 110, 855);

    [1, 2, 3, 4, 5, 6, 7].forEach((part, idx) => {
      const y = 895 + idx * 48;
      const stat = scoreResult.partsAccuracy[part];
      const pct = Math.round((stat.c / stat.t) * 100);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 22px sans-serif';
      ctx.fillText(`PART ${part}`, 110, y + 20);

      // Thanh nền
      drawRoundRect(230, y + 2, 610, 22, 11);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fill();

      // Thanh tiến độ
      const fillW = Math.max(18, Math.round((pct / 100) * 610));
      drawRoundRect(230, y + 2, fillW, 22, 11);
      ctx.fillStyle = pct >= 80 ? '#10b981' : pct >= 50 ? '#fbbf24' : '#f43f5e';
      ctx.fill();

      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 22px monospace';
      ctx.fillText(`${stat.c}/${stat.t} (${pct}%)`, W - 110, y + 20);
    });

    // Footer
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748b';
    ctx.font = '700 20px sans-serif';
    ctx.fillText('Luyện thi TOEIC thực chiến cùng Thầy Băng • toeicthaybang.vercel.app', W / 2, H - 82);

    setPreviewUrl(canvas.toDataURL('image/png'));
  }, [isOpen, scoreResult, studentName, bookName, testId]);

  const handleDownloadImage = () => {
    if (!previewUrl) return;
    soundEngine.playCorrect(2);
    const link = document.createElement('a');
    link.download = `TOEIC_Scorecard_${studentName}_${bookName}_Test${testId}.png`;
    link.href = previewUrl;
    link.click();
  };

  if (!isOpen || !scoreResult) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4">
      <div className="bg-slate-900 border border-emerald-400/30 rounded-3xl p-5 sm:p-6 max-w-md w-full shadow-2xl flex flex-col items-center gap-4 text-white">
        <div className="w-full flex items-center justify-between">
          <h3 className="font-black text-base text-emerald-400">📸 Phiếu Báo Điểm Thành Tích</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <canvas ref={canvasRef} className="hidden" />

        {previewUrl && (
          <img
            src={previewUrl}
            alt="TOEIC Scorecard"
            className="w-full max-h-[62vh] object-contain rounded-2xl border border-white/15 shadow-xl"
          />
        )}

        <div className="w-full flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
          >
            Đóng
          </button>
          <button
            onClick={handleDownloadImage}
            className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-xs hover:brightness-110 shadow-lg cursor-pointer"
          >
            ⬇️ Tải ảnh phiếu điểm (.PNG)
          </button>
        </div>
      </div>
    </div>
  );
}