import React, { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, Plus, RefreshCw, Users, Wifi, WifiOff } from 'lucide-react';
import type { TranslationStrings } from '../data/i18n';
import type { MatchFormat, MatchLength } from '../types/carrom';

interface PublicRoomSummary {
  code: string;
  format: MatchFormat;
  matchLength: MatchLength;
  playerCount: number;
  maxPlayers: number;
  hostName: string;
}

interface FriendLobbyScreenProps {
  t: TranslationStrings;
  initialRoomCode?: string;
  loading: boolean;
  error: string | null;
  onBack: () => void;
  onCreateRoom: (format: MatchFormat, matchLength: MatchLength) => void;
  onJoinRoom: (code: string) => void;
}

export const FriendLobbyScreen: React.FC<FriendLobbyScreenProps> = ({
  t,
  initialRoomCode = '',
  loading,
  error,
  onBack,
  onCreateRoom,
  onJoinRoom,
}) => {
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [format, setFormat] = useState<MatchFormat>('1v1');
  const [matchLength, setMatchLength] = useState<MatchLength>('1-board');
  const [activeRooms, setActiveRooms] = useState<PublicRoomSummary[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomsError, setRoomsError] = useState<string | null>(null);

  const fetchRooms = async () => {
    setRoomsLoading(true);
    setRoomsError(null);
    try {
      const res = await fetch('/api/rooms');
      if (!res.ok) throw new Error('Could not load open rooms.');
      const data = (await res.json()) as { rooms?: PublicRoomSummary[] };
      setActiveRooms(data.rooms ?? []);
    } catch (err) {
      setRoomsError(err instanceof Error ? err.message : 'Network error loading rooms.');
    } finally {
      setRoomsLoading(false);
    }
  };

  useEffect(() => {
    void fetchRooms();
  }, []);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    onJoinRoom(joinCode.trim().toUpperCase());
  };

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-[#131110]/95 p-4 sm:p-6 md:p-8">
      <div className="mx-auto max-w-4xl space-y-6 pb-8">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#241F1B] border border-[#F7F1E5]/12 px-4 py-2 text-sm font-semibold text-[#F7F1E5] hover:bg-[#302822] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.back}</span>
          </button>
          <h2 className="font-display text-2xl font-bold text-[#F7F1E5]">{t.onlineFriends}</h2>
          <div className="w-20" />
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-3 rounded-2xl bg-[#2B1B1D] border border-[#D63A49]/45 px-4 py-3 text-sm text-[#FDE8E8]"
          >
            <WifiOff className="h-5 w-5 shrink-0 text-[#D63A49]" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Create Room */}
          <section className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/12 p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5A93B]/15 text-[#E5A93B]">
                <Plus className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#F7F1E5]">{t.createRoom}</h3>
                <p className="text-xs text-[#F7F1E5]/65">Host a private 1v1 or 2v2 room with invite link</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#F7F1E5]/65 mb-2">Match Format</p>
              <div className="grid grid-cols-2 gap-2">
                {(['1v1', '2v2'] as MatchFormat[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={`min-h-[44px] rounded-xl text-sm font-semibold border cursor-pointer ${
                      format === f
                        ? 'bg-[#E5A93B] text-[#181411] border-[#E5A93B]'
                        : 'bg-[#26201C] text-[#F7F1E5] border-[#F7F1E5]/10'
                    }`}
                  >
                    {f === '1v1' ? '1v1 Singles' : '2v2 Doubles'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#F7F1E5]/65 mb-2">Match Rules</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: '1-board' as MatchLength, label: '1 Board' },
                  { id: '3-boards' as MatchLength, label: 'Best of 3' },
                  { id: '25-points' as MatchLength, label: '25 Pts' },
                ].map((ml) => (
                  <button
                    key={ml.id}
                    type="button"
                    onClick={() => setMatchLength(ml.id)}
                    className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer ${
                      matchLength === ml.id
                        ? 'bg-[#E5A93B] text-[#181411] border-[#E5A93B]'
                        : 'bg-[#26201C] text-[#F7F1E5] border-[#F7F1E5]/10'
                    }`}
                  >
                    {ml.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => onCreateRoom(format, matchLength)}
              className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5A93B] px-5 py-3 text-sm font-bold text-[#181411] hover:bg-[#F0B74A] disabled:opacity-60 cursor-pointer"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wifi className="h-4 w-4" />}
              <span>{t.createRoom}</span>
            </button>
          </section>

          {/* Join Room by Code */}
          <section className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/12 p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#38BDF8]/15 text-[#38BDF8]">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#F7F1E5]">{t.joinRoom}</h3>
                <p className="text-xs text-[#F7F1E5]/65">Enter a friend&apos;s 6-character room code</p>
              </div>
            </div>

            <form onSubmit={handleJoinSubmit} className="space-y-3">
              <div>
                <label htmlFor="room-code-input" className="block text-xs font-semibold text-[#F7F1E5]/65 mb-1.5">
                  {t.roomCode}
                </label>
                <input
                  id="room-code-input"
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="e.g. AB47KQ"
                  className="w-full min-h-[48px] rounded-xl bg-[#14110F] border border-[#F7F1E5]/15 px-4 py-2.5 font-mono text-base tracking-widest uppercase text-[#F7F1E5] placeholder:text-[#F7F1E5]/30 focus:outline-none focus:border-[#E5A93B]"
                />
              </div>

              <button
                type="submit"
                disabled={loading || joinCode.trim().length < 3}
                className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2E2722] border border-[#F7F1E5]/15 px-5 py-3 text-sm font-bold text-[#F7F1E5] hover:bg-[#3A312B] disabled:opacity-50 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t.joinRoom}</span>
              </button>
            </form>
          </section>
        </div>

        {/* Open Rooms List */}
        <section className="rounded-2xl bg-[#1D1916] border border-[#F7F1E5]/12 p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-base font-bold text-[#F7F1E5]">Open Waiting Rooms</h3>
            <button
              type="button"
              onClick={fetchRooms}
              disabled={roomsLoading}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#26201C] px-3 py-1.5 text-xs font-semibold text-[#F7F1E5]/85 hover:bg-[#302822] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${roomsLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {roomsError && <p className="text-xs text-[#D63A49]">{roomsError}</p>}

          {activeRooms.length === 0 ? (
            <p className="py-4 text-sm text-[#F7F1E5]/55">
              No public waiting rooms right now. Create a room above and share the invite link with friends!
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeRooms.map((r) => (
                <div
                  key={r.code}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#25201C] border border-[#F7F1E5]/10 px-4 py-3"
                >
                  <div>
                    <p className="font-mono text-sm font-bold text-[#E5A93B]">{r.code}</p>
                    <p className="text-xs text-[#F7F1E5]/70">
                      Host: {r.hostName} · {r.format} · {r.playerCount}/{r.maxPlayers}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJoinRoom(r.code)}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#E5A93B] text-xs font-bold text-[#181411] hover:bg-[#F0B74A] cursor-pointer"
                  >
                    Join
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
