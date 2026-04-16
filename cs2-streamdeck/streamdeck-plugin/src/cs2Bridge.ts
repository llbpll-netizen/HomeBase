import WebSocket from "ws";
import { EventEmitter } from "events";

// ── Protocol types (mirror Protocol.cs) ──────────────────────────────────────

export interface GameState {
  type: "state";
  paused: boolean;
  speed: 1 | 2 | 3;
  activeTool: string;
  money: number;
  population: number;
  connected: boolean;
}

export interface CommandResult {
  type: "result";
  action: string;
  success: boolean;
  error?: string;
}

export type CS2Message = GameState | CommandResult;

export interface StreamDeckCommand {
  action: string;
  payload?: Record<string, unknown>;
}

// ── Well-known action names ───────────────────────────────────────────────────

export const CS2Actions = {
  Pause:       "pause",
  Resume:      "resume",
  TogglePause: "togglePause",
  SetSpeed:    "setSpeed",

  SelectBulldoze: "selectBulldoze",
  SelectRoad:     "selectRoad",
  SelectZone:     "selectZone",
  DeselectTool:   "deselectTool",

  OpenBudget:     "openBudget",
  OpenPopulation: "openPopulation",
  OpenCityInfo:   "openCityInfo",
  OpenTransport:  "openTransport",

  Screenshot:   "screenshot",
  RequestState: "requestState",
} as const;

// ── Bridge class ──────────────────────────────────────────────────────────────

const CS2_WS_URL = "ws://127.0.0.1:21567/cs2/";
const RECONNECT_DELAY_MS = 3_000;
const MAX_RECONNECT_DELAY_MS = 30_000;

declare interface CS2Bridge {
  on(event: "state",  listener: (state: GameState)    => void): this;
  on(event: "result", listener: (r: CommandResult)    => void): this;
  on(event: "connected",    listener: () => void): this;
  on(event: "disconnected", listener: () => void): this;
}

class CS2Bridge extends EventEmitter {
  private ws: WebSocket | null = null;
  private reconnectDelay = RECONNECT_DELAY_MS;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private stopping = false;

  /** Last known game state, useful for rendering buttons on reconnect. */
  public lastState: GameState | null = null;

  connect(): void {
    this.stopping = false;
    this._connect();
  }

  disconnect(): void {
    this.stopping = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }

  send(cmd: StreamDeckCommand): void {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(cmd));
  }

  sendAction(action: string, payload?: Record<string, unknown>): void {
    this.send({ action, payload });
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  // ── Private ─────────────────────────────────────────────────────────────────

  private _connect(): void {
    if (this.stopping) return;

    this.ws = new WebSocket(CS2_WS_URL);

    this.ws.on("open", () => {
      this.reconnectDelay = RECONNECT_DELAY_MS;
      this.emit("connected");
      // Ask for immediate state snapshot.
      this.sendAction(CS2Actions.RequestState);
    });

    this.ws.on("message", (data: WebSocket.Data) => {
      try {
        const msg: CS2Message = JSON.parse(data.toString());
        if (msg.type === "state") {
          this.lastState = msg as GameState;
          this.emit("state", this.lastState);
        } else if (msg.type === "result") {
          this.emit("result", msg as CommandResult);
        }
      } catch {
        // Ignore malformed messages.
      }
    });

    this.ws.on("close", () => {
      this.ws = null;
      this.emit("disconnected");
      this._scheduleReconnect();
    });

    this.ws.on("error", () => {
      // 'close' will fire after 'error', so reconnect is handled there.
    });
  }

  private _scheduleReconnect(): void {
    if (this.stopping) return;
    this.reconnectTimer = setTimeout(() => {
      this._connect();
    }, this.reconnectDelay);

    // Exponential backoff, capped at MAX_RECONNECT_DELAY_MS.
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, MAX_RECONNECT_DELAY_MS);
  }
}

// Export a singleton – all actions share one WebSocket connection.
export const cs2 = new CS2Bridge();
