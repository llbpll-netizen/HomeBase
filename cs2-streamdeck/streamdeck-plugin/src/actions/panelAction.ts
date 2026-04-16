import {
  action,
  KeyDownEvent,
  SingletonAction,
  WillAppearEvent,
} from "@elgato/streamdeck";
import { cs2, CS2Actions } from "../cs2Bridge";

type PanelSettings = {
  /**
   * Which CS2 panel to open.
   * "openBudget" | "openPopulation" | "openCityInfo" | "openTransport"
   */
  panelAction: string;
};

const PANEL_META: Record<string, { label: string; icon: string }> = {
  [CS2Actions.OpenBudget]:     { label: "Budget",     icon: "assets/imgs/actions/budget"     },
  [CS2Actions.OpenPopulation]: { label: "Population", icon: "assets/imgs/actions/population" },
  [CS2Actions.OpenCityInfo]:   { label: "City Info",  icon: "assets/imgs/actions/cityinfo"   },
  [CS2Actions.OpenTransport]:  { label: "Transport",  icon: "assets/imgs/actions/transport"  },
};

@action({ UUID: "com.homebase.cs2streamdeck.panel" })
export class PanelAction extends SingletonAction<PanelSettings> {
  override onWillAppear(ev: WillAppearEvent<PanelSettings>): void {
    const meta = PANEL_META[ev.payload.settings.panelAction] ?? PANEL_META[CS2Actions.OpenBudget];
    ev.action.setTitle(meta.label);
    ev.action.setImage(meta.icon);
  }

  override onKeyDown(ev: KeyDownEvent<PanelSettings>): void {
    const panelAction = ev.payload.settings.panelAction ?? CS2Actions.OpenBudget;
    cs2.sendAction(panelAction);
  }
}
