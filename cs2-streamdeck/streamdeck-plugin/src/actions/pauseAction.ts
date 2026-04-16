import {
  action,
  KeyDownEvent,
  SingletonAction,
  WillAppearEvent,
  WillDisappearEvent,
} from "@elgato/streamdeck";
import { cs2, CS2Actions, GameState } from "../cs2Bridge";

@action({ UUID: "com.homebase.cs2streamdeck.pause" })
export class PauseAction extends SingletonAction {
  private _stateListener = (state: GameState) => this._onState(state);
  private _connListener  = ()                  => this._onConnect();
  private _discListener  = ()                  => this._onDisconnect();

  override onWillAppear(ev: WillAppearEvent): void {
    cs2.on("state",       this._stateListener);
    cs2.on("connected",   this._connListener);
    cs2.on("disconnected", this._discListener);

    // Show last known state immediately if available.
    if (cs2.lastState) {
      this._onState(cs2.lastState);
    } else {
      this._setDisconnected(ev.action);
    }
  }

  override onWillDisappear(_ev: WillDisappearEvent): void {
    cs2.off("state",       this._stateListener);
    cs2.off("connected",   this._connListener);
    cs2.off("disconnected", this._discListener);
  }

  override onKeyDown(_ev: KeyDownEvent): void {
    cs2.sendAction(CS2Actions.TogglePause);
  }

  private _onState(state: GameState) {
    this.actions.forEach((a) => {
      a.setImage(state.paused ? "assets/imgs/actions/play" : "assets/imgs/actions/pause");
      a.setTitle(state.paused ? "▶ Play" : "⏸ Pause");
      a.setState(state.paused ? 1 : 0);
    });
  }

  private _onConnect() {
    this.actions.forEach((a) => a.setTitle("CS2\nConnected"));
  }

  private _onDisconnect() {
    this.actions.forEach((a) => {
      a.setTitle("CS2\nOffline");
      a.setImage("assets/imgs/actions/pause_disabled");
    });
  }

  private _setDisconnected(a: { setTitle: (t: string) => void; setImage: (i: string) => void }) {
    a.setTitle("CS2\nOffline");
    a.setImage("assets/imgs/actions/pause_disabled");
  }
}
