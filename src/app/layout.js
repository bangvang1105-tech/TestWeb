import './globals.css';
import { Roboto } from 'next/font/google';
import LaserCursorOverlay from '@/components/LaserCursorOverlay';
import AudioMoodBar from '@/components/AudioMoodBar';

const roboto = Roboto({
  weight: ['400', '500', '700', '900'],
  subsets: ['vietnamese'],
  display: 'swap',
});

export const metadata = {
  title: 'TOEIC Thầy Băng — Arena 990',
  description: 'Hệ thống luyện thi TOEIC tương tác',
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      <body className={roboto.className}>
        <LaserCursorOverlay />
        <AudioMoodBar />
        {children}
      </body>
    </html>
  );
}