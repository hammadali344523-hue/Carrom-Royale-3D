import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, Link2, Play, ShieldCheck, Users } from 'lucide-react';
import type { TranslationStrings } from '../data/i18n';
import { getStrikerSkin } from '../data/skins';
import type { MultiplayerRoomState, SeatIndex } from '../types/carrom';

interface RoomScreenProps {
  t: TranslationStrings;
  room: MultiplayerRoomState;
  clientId: string;
  connectionError: string | null;
  onToggleReady: (ready: boolean) => void;
  onSwitchSeat: (seat: SeatIndex) => void;
  onStartMatch: (fillWithAI: boolean) => void;
  onLeave: () => void;
}

export const RoomScreen: React.FC<RoomScreenProps> = ({
  t,
  room,
  clientId,
  connectionError,
  onToggleReady,
  onSwitchSeat,
  onStartMatch,
  onLeave,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [fillWithAI, setFillWithAI] = useState(true);

  const isHost = room.hostClientId === clientId;
  const mySeat = room.seats.find((s) => s.clientId === clientId);
  const inviteUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?room=${room.code}` : `/?room=${room.code}`;

  const copyText = async (val: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(val);
      if (kind === 'code') {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      // Clipboard blocked in some headless contexts
    }
  };

  const humanCount = room.seats.filter((s) => s.clientId !== null).length;

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-[#131110]/95 p-4 sm:p-6 md:p-8">
      <div className="mx-auto max-w-3xl space-y-6 pb-8">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onLeave}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#241F1B] border border-[#F7F1E5]/12 px-4 py-2 text-sm font-semibold text-[#F7F1E5] hover:bg-[#302822] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Leave Room</span>
          </button>
          <div className="text-center">
            <h2 className="font-display text-xl font-bold text-[#F7F1E5]">
              {room.format.toUpperCase()} Online Match Room
            </h2>
            <p className="text-xs text-[#F7F1E5]/65">
              {room.matchLength === '1-board'
                ? '1 Board'
                : room.matchLength === '3-boards'
                  ? 'Best of 3 Boards'
                  : 'First to 25 Points'}
            </p>
          </div>
          <div className="w-24" />
        </div>

        {connectionError && (
          <div
            role="alert"
            className="rounded-2xl bg-[#2B1B1D] border border-[#D63A49]/45 px-4 py-3 text-sm text-[#FDE8E8]"
          >
            {connectionError}
          </div>
        )}

        {/* Room Code & Invite Card */}
        <div className="rounded-2xl bg-[#1D1916] border border-[#E5A93B]/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#F7F1E5]/65">{t.roomCode}</p>
            <p className="font-mono text-3xl font-bold tracking-[0.2em] text-[#E5A93B] mt-1">{room.code}</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => copyText(room.code, 'code')}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#2B241F] px-4 py-2 text-xs sm:text-sm font-semibold text-[#F7F1E5] hover:bg-[#382F29] cursor-pointer"
            >
              {copiedCode ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              <span>{copiedCode ? t.copied : 'Copy Code'}</span>
            </button>
            <button
              type="button"
              onClick={() => copyText(inviteUrl, 'link')}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#E5A93B] px-4 py-2 text-xs sm:text-sm font-bold text-[#181411] hover:bg-[#F0B74A] cursor-pointer"
            >
              {copiedLink ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
              <span>{copiedLink ? t.copied : t.copyInvite}</span>
            </button>
          </div>
        </div>

        {/* Seats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {room.seats.map((seat) => {
            const occupied = seat.clientId !== null;
            const isMe = seat.clientId === clientId;
            const skin = getStrikerSkin(seat.strikerSkinId);
            const teamLabel = seat.team === 0 ? t.whiteTeam : t.blackTeam;

            return (
              <div
                key={seat.seat}
                className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
                  isMe
                    ? 'bg-[#282019] border-[#E5A93B]'
                    : 'bg-[#1D1916] border-[#F7F1E5]/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-11 w-11 shrink-0 rounded-full border-2 flex items-center justify-center text-xs font-bold"
                    style={{
                      backgroundColor: occupied ? skin.primaryHex : '#26201C',
                      borderColor: seat.team === 0 ? '#F4EFE4' : '#64748B',
                      color: occupied ? '#181411' : '#F7F1E5',
                    }}
                  >
                    {occupied ? seat.name.slice(0, 2).toUpperCase() : `S${seat.seat + 1}`}
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-[#F7F1E5] truncate">
                      {occupied ? seat.name : 'Open Seat'}
                      {isMe ? ' (You)' : ''}
                    </p>
                    <p className="text-xs text-[#F7F1E5]/65">
                      {teamLabel} · Seat {seat.seat + 1}
                    </p>
                  </div>
                </div>

                {occupied ? (
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                      seat.ready ? 'bg-emerald-500/20 text-emerald-300' : 'bg-[#2B241F] text-[#F7F1E5]/60'
                    }`}
                  >
                    {seat.ready ? t.ready : t.notReady}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSwitchSeat(seat.seat)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#2A231E] text-xs font-semibold text-[#E5A93B] hover:bg-[#362D27] cursor-pointer"
                  >
                    Move Here
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Controls */}
        <div className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/12 p-5 space-y-4">
          {isHost && (
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-[#E5A93B]" />
                <span className="text-sm text-[#F7F1E5]/90">
                  Fill empty seats with AI robots if friends haven&apos;t joined yet
                </span>
              </div>
              <input
                type="checkbox"
                checked={fillWithAI}
                onChange={(e) => setFillWithAI(e.target.checked)}
                className="h-5 w-5 accent-[#E5A93B]"
              />
            </label>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            {mySeat && (
              <button
                type="button"
                onClick={() => onToggleReady(!mySeat.ready)}
                className={`min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold cursor-pointer ${
                  mySeat.ready
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-[#2E2722] text-[#F7F1E5] hover:bg-[#3B322C]'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{mySeat.ready ? t.ready : 'Mark Ready'}</span>
              </button>
            )}

            {isHost && (
              <button
                type="button"
                disabled={!fillWithAI && humanCount < 2}
                onClick={() => onStartMatch(fillWithAI)}
                className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5A93B] px-5 py-3 text-sm font-bold text-[#181411] hover:bg-[#F0B74A] disabled:opacity-50 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{t.startMatch}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
