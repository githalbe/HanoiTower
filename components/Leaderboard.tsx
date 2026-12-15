'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DISC_COUNTS, seconds } from '@/lib/hanoi';
import { RANK_LIMIT, fetchTop, submitScore } from '@/lib/scores';
import { supabase, type Score } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { Button, En, EnLine, Seg, SegButton, labelText } from './ui';

export interface Result {
  discs: number;
  moves: number;
  ms: number;
}

interface Props {
  // 보고 있는 탭의 원반 수. 게임에서 원반 수를 바꾸면 따라 바뀐다
  discs: number;
  onDiscsChange: (discs: number) => void;
  // 직접 풀어 완성한 판. 올리고 나면 비운다
  result: Result | null;
  onSubmitted: () => void;
  // 게임 전에 등록한 Player 이름. 완성하면 이 이름으로 바로 랭킹에 올린다
  player: string;
  // 올린 결과와 순위를 띄울 자리(게임판 위). 랭킹 칸은 화면 아래에 있어 거기 띄우면 못 본다.
  // 직접 푼 판이 끝나 있는 동안만 넘어온다. 새 판을 시작하면 안내도 사라진다
  noticeSlot: HTMLElement | null;
}

export default function Leaderboard({ discs, onDiscsChange, result, onSubmitted, player, noticeSlot }: Props) {
  const [rows, setRows] = useState<Score[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reload, setReload] = useState(0);
  const [myId, setMyId] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ text: string; en: string; place?: string; placeEn?: string; failed: boolean } | null>(null);
  const sent = useRef<Result | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    setLoading(true);
    fetchTop(discs)
      .then((data) => {
        if (!alive) return;
        setRows(data);
        setFailed(false);
      })
      .catch(() => {
        if (alive) setFailed(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [discs, reload]);

  async function send(r: Result) {
    setSending(true);
    setNotice(null);
    try {
      const res = await submitScore({ name: player, ...r });
      setMyId(res.id);
      const now = `원반 ${r.discs}개, ${r.moves}번, ${seconds(r.ms)}초`;
      const nowEn = `${r.discs} discs, ${r.moves} moves, ${seconds(r.ms)}s`;
      const text =
        res.outcome === 'new'
          ? `${player} 님 기록(${now})을 랭킹에 올렸어요.`
          : res.outcome === 'better'
            ? `${player} 님 최고 기록을 ${now}로 바꿨어요.`
            : `이번 기록(${r.moves}번, ${seconds(r.ms)}초)은 ${player} 님 최고 기록(${res.bestMoves}번, ${seconds(res.bestMs)}초)보다 좋지 않아 랭킹은 그대로예요.`;
      const en =
        res.outcome === 'new'
          ? `${player}'s record (${nowEn}) is now on the ranking.`
          : res.outcome === 'better'
            ? `${player}'s best record is now ${nowEn}.`
            : `This run (${r.moves} moves, ${seconds(r.ms)}s) is not better than ${player}'s best (${res.bestMoves} moves, ${seconds(res.bestMs)}s), so the ranking stays the same.`;
      // 5위 밖이면 표에 이름이 없으니 그 까닭도 알려 준다
      const out = res.place !== null && res.place > RANK_LIMIT;
      const place =
        res.place === null ? '' : `지금 ${res.place}위예요${out ? `. 표에는 ${RANK_LIMIT}위까지만 보여요.` : '!'}`;
      const placeEn =
        res.place === null ? '' : `Current rank: #${res.place}${out ? ` (the table shows the top ${RANK_LIMIT}).` : '!'}`;
      setNotice({ text, en, place, placeEn, failed: false });
      onSubmitted();
      if (discs === r.discs) setReload((n) => n + 1);
      else onDiscsChange(r.discs);
    } catch {
      setNotice({
        text: '기록을 올리지 못했어요. 잠시 후 다시 올려 주세요.',
        en: "Couldn't save your record. Please try again in a moment.",
        failed: true,
      });
    } finally {
      setSending(false);
    }
  }

  // 완성하면 한 번만 올린다
  useEffect(() => {
    if (!result || !supabase || !player || sent.current === result) return;
    sent.current = result;
    send(result);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  let empty: [string, string] | null = null;
  if (!supabase) empty = ['랭킹 서버가 아직 연결되지 않았어요.', 'The ranking server is not connected yet.'];
  else if (failed) empty = ['랭킹을 불러오지 못했어요.', "Couldn't load the ranking."];
  else if (!rows) empty = ['불러오는 중…', 'Loading…'];
  else if (!rows.length) empty = ['아직 기록이 없어요. 첫 기록의 주인공이 되어 보세요.', 'No records yet. Be the first!'];

  const th = cn(labelText, 'border-b border-line px-2 py-1.5 text-left font-normal');

  return (
    <section
      className="rounded border border-line bg-panel px-3 py-3.5 sm:px-5 sm:py-[18px]"
      aria-labelledby="boardTitle"
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5">
        <h2 id="boardTitle" className="font-serif text-[19px] font-bold">
          랭킹
          <span className="font-sans text-[15px] font-normal text-ink-3"> / Ranking</span>{' '}
          <span className="font-mono text-[11px] font-normal text-ink-3">TOP {RANK_LIMIT}</span>
        </h2>
        <Seg label="랭킹 원반 수" role="tablist">
          {DISC_COUNTS.map((c) => (
            <SegButton
              key={c}
              role="tab"
              selected={c === discs}
              aria-label={`원반 ${c}개 랭킹`}
              aria-selected={c === discs}
              onClick={() => c !== discs && onDiscsChange(c)}
            >
              {c}
            </SegButton>
          ))}
        </Seg>
      </div>
      <div className="font-mono text-[11px] tracking-[.12em] text-ink-3">원반 {discs}개 · 적은 이동, 빠른 시간 순
        <EnLine className="tracking-normal">
          {discs} discs · fewest moves, then fastest time
        </EnLine>
      </div>

      {notice && noticeSlot && createPortal(
        <div
          role="status"
          className={cn(
            'flex animate-pop flex-wrap items-center gap-2 rounded-[3px] border bg-panel px-3.5 py-2.5 text-[13px]/[1.5] shadow-[0_6px_16px_var(--shadow)] sm:text-sm/[1.6]',
            notice.failed ? 'border-danger text-danger' : 'border-brass text-ink-2',
          )}
        >
          <p className="flex-[1_1_220px]">
            {notice.text} {notice.place && <b className="font-semibold text-brass">{notice.place}</b>}
            <EnLine>
              {notice.en} {notice.placeEn}
            </EnLine>
          </p>
          {notice.failed && result && (
            <Button variant="primary" disabled={sending} onClick={() => send(result)}>
              다시 올리기
              <En>Retry</En>
            </Button>
          )}
        </div>,
        noticeSlot,
      )}

      <table className="mt-3 w-full border-collapse text-sm/[1.6]">
        <thead>
          <tr>
            <th className={cn(th, 'text-right')}>#</th>
            <th className={th}>
              이름<En>Name</En>
            </th>
            <th className={cn(th, 'text-right')}>
              이동<En>Moves</En>
            </th>
            <th className={cn(th, 'text-right')}>
              시간<En>Time</En>
            </th>
          </tr>
        </thead>
        <tbody className={cn('transition-opacity [&>tr:last-child>td]:border-b-0', loading && !empty && 'opacity-50')}>
          {empty ? (
            <tr>
              <td className="px-2 py-4 text-center text-ink-3" colSpan={4}>
                {empty[0]}
                <EnLine>{empty[1]}</EnLine>
              </td>
            </tr>
          ) : (
            rows!.map((r, i) => {
              const td = cn('border-b border-line px-2 py-[7px] tabular-nums', r.id === myId && 'font-semibold text-brass');
              const num = cn(td, 'text-right font-mono');
              return (
                <tr key={r.id}>
                  <td className={num}>{i + 1}</td>
                  <td className={cn(td, 'wrap-anywhere')}>{r.name}</td>
                  <td className={num}>{r.moves}</td>
                  <td className={num}>{seconds(r.ms)}초</td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </section>
  );
}
