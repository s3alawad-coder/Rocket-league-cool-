import {
  ClientCarStatePayload,
  ClientToServerMsg,
  OnlinePlayerProfile,
  ServerToClientMsg,
} from './types';

type Listener = (msg: ServerToClientMsg) => void;
type StatusListener = (connected: boolean) => void;

export interface OnlineServerStatus {
  publicPlayers: number;
  publicRooms: number;
  privateRooms: number;
  totalPlayers: number;
}

class OnlineClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private statusListeners = new Set<StatusListener>();
  private pendingMessages: ClientToServerMsg[] = [];
  private connectPromise: Promise<void> | null = null;
  private manualClose = false;

  public get isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public onMessage(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public onStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.isConnected);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private emitStatus(connected: boolean): void {
    for (const listener of this.statusListeners) {
      listener(connected);
    }
  }

  public connect(): Promise<void> {
    if (this.isConnected) return Promise.resolve();
    if (this.connectPromise) return this.connectPromise;

    this.manualClose = false;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;

    this.connectPromise = new Promise<void>((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        this.emitStatus(true);
        const queued = this.pendingMessages.splice(0);
        for (const msg of queued) {
          this.sendRaw(msg);
        }
        if (!settled) {
          settled = true;
          this.connectPromise = null;
          resolve();
        }
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as ServerToClientMsg;
          for (const listener of this.listeners) {
            listener(parsed);
          }
        } catch {
          // Ignore malformed packet
        }
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          this.connectPromise = null;
          reject(new Error('WebSocket connection failed'));
        }
      };

      ws.onclose = () => {
        if (this.ws === ws) this.ws = null;
        this.emitStatus(false);
        this.connectPromise = null;
        if (!this.manualClose && !settled) {
          settled = true;
          reject(new Error('WebSocket closed before opening'));
        }
      };
    });

    return this.connectPromise;
  }

  public disconnect(): void {
    this.manualClose = true;
    this.pendingMessages = [];
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    this.emitStatus(false);
  }

  private sendRaw(msg: ClientToServerMsg): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  private async ensureAndSend(msg: ClientToServerMsg): Promise<void> {
    if (this.isConnected) {
      this.sendRaw(msg);
      return;
    }
    this.pendingMessages.push(msg);
    try {
      await this.connect();
    } catch {
      this.pendingMessages = this.pendingMessages.filter((m) => m !== msg);
      for (const listener of this.listeners) {
        listener({
          type: 'room:error',
          messageAr: 'تعذر الاتصال بخادم اللعب أونلاين، حاول مرة أخرى.',
          messageEn: 'Could not connect to the online server. Please try again.',
        });
      }
    }
  }

  public joinPublic(profile: OnlinePlayerProfile): void {
    void this.ensureAndSend({ type: 'join_public', profile });
  }

  public createPrivate(profile: OnlinePlayerProfile): void {
    void this.ensureAndSend({ type: 'create_private', profile });
  }

  public joinPrivate(code: string, profile: OnlinePlayerProfile): void {
    const clean = code.trim().toUpperCase();
    void this.ensureAndSend({ type: 'join_private', code: clean, profile });
  }

  public switchTeam(): void {
    this.sendRaw({ type: 'switch_team' });
  }

  public startMatch(): void {
    this.sendRaw({ type: 'start_match' });
  }

  public restartMatch(): void {
    this.sendRaw({ type: 'restart_match' });
  }

  public leaveRoom(): void {
    this.sendRaw({ type: 'leave_room' });
  }

  public sendCarState(state: ClientCarStatePayload): void {
    if (this.isConnected) {
      this.sendRaw({ type: 'car:state', state });
    }
  }
}

export const onlineClient = new OnlineClient();

export async function fetchOnlineStatus(): Promise<OnlineServerStatus> {
  try {
    const res = await fetch('/api/online/status', { cache: 'no-store' });
    if (!res.ok) throw new Error('status failed');
    return (await res.json()) as OnlineServerStatus;
  } catch {
    return { publicPlayers: 0, publicRooms: 0, privateRooms: 0, totalPlayers: 0 };
  }
}
