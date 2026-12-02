import type { MatchFormat, MatchLength, MultiplayerRoomState, SeatIndex } from '../types/carrom';

export type MultiplayerEvent =
  | { type: 'connected' }
  | { type: 'disconnected'; reason: string }
  | { type: 'error'; message: string }
  | { type: 'room:state'; room: MultiplayerRoomState; clientId?: string }
  | { type: 'room:started'; room: MultiplayerRoomState }
  | { type: 'game:place_striker'; clientId: string; offset: number }
  | { type: 'game:shoot'; clientId: string; offset: number; angle: number; power: number }
  | { type: 'game:sync'; snapshot: unknown }
  | { type: 'room:peer_disconnected'; clientId: string };

const CLIENT_ID_KEY = 'carrom_royale_client_id';

export function getOrCreateClientId(): string {
  try {
    const existing = window.sessionStorage.getItem(CLIENT_ID_KEY);
    if (existing) return existing;
    const created = `plr_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return `plr_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(event: MultiplayerEvent) => void>();
  private reconnectTimer: number | null = null;
  private activeRoomCode: string | null = null;
  private lastJoinMeta: { name: string; strikerSkinId: string } | null = null;
  private intentionalClose = false;
  public readonly clientId: string;

  constructor() {
    this.clientId = getOrCreateClientId();
  }

  subscribe(fn: (event: MultiplayerEvent) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(event: MultiplayerEvent): void {
    for (const fn of this.listeners) {
      fn(event);
    }
  }

  private getWsUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  async connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return;
    this.intentionalClose = false;

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.getWsUrl());
      this.ws = ws;
      let settled = false;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          ws.close();
          reject(new Error('Connection timed out. Please check your network.'));
        }
      }, 6000);

      ws.onopen = () => {
        window.clearTimeout(timeout);
        if (!settled) {
          settled = true;
          resolve();
        }
        this.emit({ type: 'connected' });
        if (this.activeRoomCode && this.lastJoinMeta) {
          this.send({
            type: 'room:join',
            clientId: this.clientId,
            code: this.activeRoomCode,
            name: this.lastJoinMeta.name,
            strikerSkinId: this.lastJoinMeta.strikerSkinId,
          });
        }
      };

      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.data)) as MultiplayerEvent;
          if (parsed.type === 'room:state') {
            this.activeRoomCode = parsed.room.code;
          }
          this.emit(parsed);
        } catch {
          // Ignore malformed message
        }
      };

      ws.onerror = () => {
        window.clearTimeout(timeout);
        if (!settled) {
          settled = true;
          reject(new Error('Unable to reach multiplayer server.'));
        }
      };

      ws.onclose = () => {
        window.clearTimeout(timeout);
        if (!this.intentionalClose) {
          this.emit({ type: 'disconnected', reason: 'Connection lost. Reconnecting...' });
          if (this.activeRoomCode && this.reconnectTimer === null) {
            this.reconnectTimer = window.setTimeout(() => {
              this.reconnectTimer = null;
              void this.connect().catch(() => {
                this.emit({ type: 'error', message: 'Failed to reconnect to room.' });
              });
            }, 2000);
          }
        }
      };
    });
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ ...payload, clientId: this.clientId }));
    }
  }

  async createRoom(params: {
    name: string;
    strikerSkinId: string;
    boardSkinId: string;
    format: MatchFormat;
    matchLength: MatchLength;
  }): Promise<void> {
    this.lastJoinMeta = { name: params.name, strikerSkinId: params.strikerSkinId };
    await this.connect();
    this.send({
      type: 'room:create',
      ...params,
    });
  }

  async joinRoom(params: { code: string; name: string; strikerSkinId: string }): Promise<void> {
    this.activeRoomCode = params.code.trim().toUpperCase();
    this.lastJoinMeta = { name: params.name, strikerSkinId: params.strikerSkinId };
    await this.connect();
    this.send({
      type: 'room:join',
      code: this.activeRoomCode,
      name: params.name,
      strikerSkinId: params.strikerSkinId,
    });
  }

  setReady(ready: boolean): void {
    this.send({ type: 'room:ready', ready });
  }

  switchSeat(seat: SeatIndex): void {
    this.send({ type: 'room:switch_seat', seat });
  }

  startMatch(fillWithAI = false): void {
    this.send({ type: 'room:start', fillWithAI });
  }

  placeStriker(offset: number): void {
    this.send({ type: 'game:place_striker', offset });
  }

  shoot(offset: number, angle: number, power: number): void {
    this.send({ type: 'game:shoot', offset, angle, power });
  }

  syncSnapshot(snapshot: unknown): void {
    this.send({ type: 'game:sync', snapshot });
  }

  rematch(): void {
    this.send({ type: 'room:rematch' });
  }

  leaveRoom(): void {
    this.activeRoomCode = null;
    this.lastJoinMeta = null;
    this.intentionalClose = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.send({ type: 'room:leave' });
    this.ws?.close();
    this.ws = null;
  }
}

export const multiplayerClient = new MultiplayerClient();
