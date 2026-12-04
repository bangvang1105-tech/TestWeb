import './globals.css';
import AudioMoodBar from '@/components/AudioMoodBar';
import LaserCursorOverlay from '@/components/LaserCursorOverlay';

export const metadata = {
  title: 'TOEIC Thầy Băng — Arena 990',
  description: 'Nền tảng luyện thi TOEIC thực chiến',
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body style={{ fontFamily: "'Roboto', sans-serif" }}>
        <LaserCursorOverlay />
        {children}
        <AudioMoodBar />
      </body>
    </html>
  );
}