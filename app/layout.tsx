import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Gowun_Batang, IBM_Plex_Mono, IBM_Plex_Sans_KR } from 'next/font/google';
import './globals.css';

const gowun = Gowun_Batang({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-gowun', display: 'swap' });
const plexMono = IBM_Plex_Mono({ weight: ['400', '500'], subsets: ['latin'], variable: '--font-plex-mono', display: 'swap' });
const plexSans = IBM_Plex_Sans_KR({ weight: ['400', '600'], subsets: ['latin'], variable: '--font-plex-sans', display: 'swap' });

export const metadata: Metadata = {
  title: '하노이탑',
  description: '원반을 옮겨 하노이탑을 풀고 랭킹에 기록을 올리는 게임입니다.',
  // 아이콘(app/icon.svg, app/apple-icon.png)은 Next 가 알아서 붙인다. 원본 그림은 icon-src/
  appleWebApp: { capable: true, title: '하노이탑' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

// 예전 주소(vercel.app)로 오면 게임방 안의 하노이탑으로 보낸다. 순위·대결은 같은 Supabase 를 써서 그대로 이어진다
const MOVE_HOME = `if(location.hostname==='hanoitower-two.vercel.app')location.replace('https://solarbang.kr/hanoi/'+location.search+location.hash)`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className={`${gowun.variable} ${plexMono.variable} ${plexSans.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: MOVE_HOME }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
