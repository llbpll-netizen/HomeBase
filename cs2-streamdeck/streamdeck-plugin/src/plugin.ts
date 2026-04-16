import streamDeck, { LogLevel } from "@elgato/streamdeck";

import { PauseAction }      from "./actions/pauseAction";
import { SpeedAction }      from "./actions/speedAction";
import { ToolAction }       from "./actions/toolAction";
import { PanelAction }      from "./actions/panelAction";
import { ScreenshotAction } from "./actions/screenshotAction";
import { StatsAction }      from "./actions/statsAction";
import { cs2 }              from "./cs2Bridge";

// ── Logging ───────────────────────────────────────────────────────────────────

streamDeck.logger.setLevel(LogLevel.DEBUG);
const logger = streamDeck.logger.createScope("CS2Bridge");

// ── Connect to CS2 mod ────────────────────────────────────────────────────────

cs2.on("connected",    () => logger.info("Connected to CS2 mod."));
cs2.on("disconnected", () => logger.warn("Disconnected from CS2 mod – will retry…"));
cs2.connect();

// ── Register actions ──────────────────────────────────────────────────────────

streamDeck.actions.registerAction(new PauseAction());
streamDeck.actions.registerAction(new SpeedAction());
streamDeck.actions.registerAction(new ToolAction());
streamDeck.actions.registerAction(new PanelAction());
streamDeck.actions.registerAction(new ScreenshotAction());
streamDeck.actions.registerAction(new StatsAction());

// ── Connect to Stream Deck software ──────────────────────────────────────────

streamDeck.connect();
