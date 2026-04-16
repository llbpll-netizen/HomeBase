import {
  action,
  SingletonAction,
  WillAppearEvent,
  WillDisappearEvent,
} from "@elgato/streamdeck";
import { cs2, GameState } from "../cs2Bridge";

/**
 * A display-only action that shows live city stats (population + money)
 * on the key or dial LCD.  No key press handling – it is purely informational.
 */
@action({ UUID: "com.homebase.cs2streamdeck.stats" })
export class StatsAction extends SingletonAction {
  private _stateListener = (state: GameState) => this._onState(state);

  override onWillAppear(_ev: WillAppearEvent): void {
    cs2.on("state", this._stateListener);
    if (cs2.lastState) this._onState(cs2.lastState);
    else this._renderOffline();
  }

  override onWillDisappear(_ev: WillDisappearEvent): void {
    cs2.off("state", this._stateListener);
  }

  private _onState(state: GameState) {
    const pop  = state.population > 0 ? `👥 ${formatNum(state.population)}` : "";
    const cash = state.money      > 0 ? `💰 ${formatMoney(state.money)}`   : "";
    const title = [pop, cash].filter(Boolean).join("\n") || "CS2";

    this.actions.forEach((a) => {
      a.setTitle(title);
      a.setImage("assets/imgs/actions/stats");
    });
  }

  private _renderOffline() {
    this.actions.forEach((a) => {
      a.setTitle("CS2\nOffline");
      a.setImage("assets/imgs/actions/stats_disabled");
    });
  }
}

function formatNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function formatMoney(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000)     return `${sign}$${(abs / 1_000).toFixed(0)}k`;
  return `${sign}$${abs}`;
}
