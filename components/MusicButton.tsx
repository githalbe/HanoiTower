'use client';

import { useEffect, useRef, useState } from 'react';
import { CalmMusic } from '@/lib/calmMusic';
import { cn } from '@/lib/utils';
import { En } from './ui';

const MUSIC_KEY = 'hanoi.music'; // 배경 음악을 켜 두었으면 'on'

// 제목 오른쪽의 [음악]. 처음에는 꺼져 있고, 누르면 켜진다.
// 켜 둔 채 다시 들어오면 브라우저가 막으므로 첫 터치·클릭·키 입력 때 소리가 난다
export default function MusicButton() {
  const music = useRef<CalmMusic | null>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const m = new CalmMusic();
    music.current = m;
    let saved = false;
    try { saved = localStorage.getItem(MUSIC_KEY) === 'on'; } catch { /* 무시 */ }
    m.setEnabled(saved, false);
    setOn(saved);

    const unlock = () => m.unlock();
    const hide = () => m.setHidden(document.hidden);
    addEventListener('pointerdown', unlock);
    addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', hide);
    return () => {
      removeEventListener('pointerdown', unlock);
      removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', hide);
      m.dispose();
      music.current = null;
    };
  }, []);

  function toggle() {
    const next = !on;
    setOn(next);
    music.current?.setEnabled(next);
    try { localStorage.setItem(MUSIC_KEY, next ? 'on' : 'off'); } catch { /* 저장 못 해도 게임은 계속 */ }
  }

  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? '배경 음악 끄기 / Music off' : '배경 음악 켜기 / Music on'}
      onClick={toggle}
      className={cn(
        'flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[3px] border bg-panel px-2.5 py-1.5 sm:px-3 text-sm/[1.6] transition-colors hover:border-ink-3 hover:bg-panel-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass',
        on ? 'border-brass text-ink' : 'border-line text-ink-3',
      )}
    >
      <span aria-hidden className={cn('text-[15px] leading-none', on ? 'text-brass' : 'line-through')}>
        ♪
      </span>
      <span>
        <span className="max-sm:hidden">음악 </span>
        {on ? '켜짐' : '꺼짐'}
      </span>
      <span className="max-sm:hidden">
        <En>Music {on ? 'on' : 'off'}</En>
      </span>
    </button>
  );
}
