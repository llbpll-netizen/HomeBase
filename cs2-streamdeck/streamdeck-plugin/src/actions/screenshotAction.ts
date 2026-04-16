import {
  action,
  KeyDownEvent,
  SingletonAction,
} from "@elgato/streamdeck";
import { cs2, CS2Actions } from "../cs2Bridge";

@action({ UUID: "com.homebase.cs2streamdeck.screenshot" })
export class ScreenshotAction extends SingletonAction {
  override onKeyDown(_ev: KeyDownEvent): void {
    cs2.sendAction(CS2Actions.Screenshot);
  }
}
