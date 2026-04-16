import {
  action,
  KeyDownEvent,
  SingletonAction,
  WillAppearEvent,
  WillDisappearEvent,
} from "@elgato/streamdeck";
import { cs2, CS2Actions, GameState } from "../cs2Bridge";

type ToolSettings = {
  /**
   * Which CS2 tool to activate on key press.
   * Matches CS2Actions keys: "selectBulldoze" | "selectRoad" | "selectZone" | "deselectTool"
   */
  toolAction: string;
};

// Internal name as reported by CS2 (GameActionHandler.GetCurrentState → activeTool)
const TOOL_DISPLAY_NAMES: Record<string, string> = {
  BulldozeToolSystem: "Bulldoze",
  NetToolSystem:      "Road",
  ZoneToolSystem:     "Zone",
  DefaultToolSystem:  "Select",
  none:               "–",
};

const ACTION_TO_TOOL_CLASS: Record<string, string> = {
  [CS2Actions.SelectBulldoze]: "BulldozeToolSystem",
  [CS2Actions.SelectRoad]:     "NetToolSystem",
  [CS2Actions.SelectZone]:     "ZoneToolSystem",
  [CS2Actions.DeselectTool]:   "DefaultToolSystem",
};

const TOOL_ICONS: Record<string, string> = {
  [CS2Actions.SelectBulldoze]: "assets/imgs/actions/bulldoze",
  [CS2Actions.SelectRoad]:     "assets/imgs/actions/road",
  [CS2Actions.SelectZone]:     "assets/imgs/actions/zone",
  [CS2Actions.DeselectTool]:   "assets/imgs/actions/select",
};

@action({ UUID: "com.homebase.cs2streamdeck.tool" })
export class ToolAction extends SingletonAction<ToolSettings> {
  private _stateListener = (state: GameState) => this._onState(state);

  override onWillAppear(ev: WillAppearEvent<ToolSettings>): void {
    cs2.on("state", this._stateListener);
    if (cs2.lastState) this._onState(cs2.lastState);
  }

  override onWillDisappear(_ev: WillDisappearEvent): void {
    cs2.off("state", this._stateListener);
  }

  override onKeyDown(ev: KeyDownEvent<ToolSettings>): void {
    const toolAction = ev.payload.settings.toolAction ?? CS2Actions.DeselectTool;
    const currentTool = cs2.lastState?.activeTool ?? "none";
    const targetClass = ACTION_TO_TOOL_CLASS[toolAction];

    // If already using this tool, deselect instead (toggle behaviour).
    if (targetClass && currentTool === targetClass) {
      cs2.sendAction(CS2Actions.DeselectTool);
    } else {
      cs2.sendAction(toolAction);
    }
  }

  private _onState(state: GameState) {
    this.actions.forEach((a) => {
      const settings = a.getSettings() as ToolSettings | undefined;
      const toolAction = settings?.toolAction ?? CS2Actions.SelectBulldoze;
      const targetClass = ACTION_TO_TOOL_CLASS[toolAction] ?? "";
      const isActive = state.activeTool === targetClass;

      a.setImage(TOOL_ICONS[toolAction] ?? "assets/imgs/actions/select");
      a.setTitle(
        `${TOOL_DISPLAY_NAMES[targetClass] ?? "Tool"}\n${isActive ? "● ON" : "○ OFF"}`
      );
      a.setState(isActive ? 1 : 0);
    });
  }
}
