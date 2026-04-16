import {
  action,
  DialDownEvent,
  DialRotateEvent,
  KeyDownEvent,
  SingletonAction,
  WillAppearEvent,
  WillDisappearEvent,
} from "@elgato/streamdeck";
import { cs2, CS2Actions, GameState } from "../cs2Bridge";

type SpeedSettings = {
  /** Fixed speed for key-style actions: 1, 2, or 3. Omit for dial/encoder mode. */
  targetSpeed?: 1 | 2 | 3;
};

/**
 * Speed action – works in two modes:
 *  - **Key mode**: set a fixed speed (1x / 2x / 3x) on press.
 *  - **Dial/Encoder mode**: rotate to cycle through speeds.
 */
@action({ UUID: "com.homebase.cs2streamdeck.speed" })
export class SpeedAction extends SingletonAction<SpeedSettings> {
  private _stateListener = (state: GameState) => this._onState(state);

  override onWillAppear(ev: WillAppearEvent<SpeedSettings>): void {
    cs2.on("state", this._stateListener);
    if (cs2.lastState) this._onState(cs2.lastState);
    else this._render(ev.action, 1, false);
  }

  override onWillDisappear(_ev: WillDisappearEvent): void {
    cs2.off("state", this._stateListener);
  }

  /** Key press: set speed from the button's settings. */
  override onKeyDown(ev: KeyDownEvent<SpeedSettings>): void {
    const target = ev.payload.settings.targetSpeed ?? 1;
    cs2.sendAction(CS2Actions.SetSpeed, { speed: target });
  }

  /** Dial press: cycle to next speed. */
  override onDialDown(_ev: DialDownEvent<SpeedSettings>): void {
    const current = cs2.lastState?.speed ?? 1;
    const next: 1 | 2 | 3 = current >= 3 ? 1 : ((current + 1) as 1 | 2 | 3);
    cs2.sendAction(CS2Actions.SetSpeed, { speed: next });
  }

  /** Dial rotate: increment or decrement speed. */
  override onDialRotate(ev: DialRotateEvent<SpeedSettings>): void {
    const current = cs2.lastState?.speed ?? 1;
    const delta = ev.payload.ticks > 0 ? 1 : -1;
    const next = Math.max(1, Math.min(3, current + delta)) as 1 | 2 | 3;
    cs2.sendAction(CS2Actions.SetSpeed, { speed: next });
  }

  private _onState(state: GameState) {
    this.actions.forEach((a) => this._render(a, state.speed, state.paused));
  }

  private _render(
    a: { setTitle: (t: string) => void; setImage: (i: string) => void },
    speed: number,
    paused: boolean
  ) {
    const labels: Record<number, string> = { 1: "1×", 2: "2×", 3: "3×" };
    const label = labels[speed] ?? "?";
    a.setTitle(paused ? `⏸ ${label}` : `▶ ${label}`);
    a.setImage(`assets/imgs/actions/speed${speed}`);
  }
}
