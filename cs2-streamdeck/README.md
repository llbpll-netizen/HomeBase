# CS2 Stream Deck Bridge

Control **Cities Skylines 2** with your **Elgato Stream Deck Neo** — pause, change speed, switch tools, open panels, take screenshots, and see live city stats without leaving your mouse.

---

## Architecture

```
┌─────────────────────────────────────────────────┐
│  Elgato Stream Deck Neo (hardware)              │
│  8 LCD keys  +  2 touch-dials                   │
└──────────────────┬──────────────────────────────┘
                   │  Stream Deck SDK (IPC)
┌──────────────────▼──────────────────────────────┐
│  streamdeck-plugin/   (TypeScript + Node.js)    │
│  Runs inside Stream Deck software               │
└──────────────────┬──────────────────────────────┘
                   │  WebSocket  ws://127.0.0.1:21567/cs2/
┌──────────────────▼──────────────────────────────┐
│  cs2-mod/            (C# BepInEx plugin)        │
│  Runs inside Cities Skylines 2 process          │
│  Receives commands → executes game actions      │
│  Sends live state updates every ~1 second       │
└─────────────────────────────────────────────────┘
```

---

## Features

| Button / Dial   | Action |
|-----------------|--------|
| Pause / Play    | Toggle simulation pause |
| Speed ×1 / ×2 / ×3 | Set simulation speed (key _or_ dial rotate) |
| Bulldoze        | Activate / deselect the Bulldoze tool |
| Road            | Activate / deselect the Road tool |
| Zone            | Activate / deselect the Zone tool |
| Budget          | Open Budget panel (key B) |
| Population      | Open Population panel (key P) |
| City Info       | Open City Info panel (key I) |
| Transport       | Open Transport panel (key T) |
| Screenshot      | Capture a PNG screenshot |
| City Stats      | Live display of population and money |

---

## Prerequisites

| Requirement | Where to get it |
|-------------|-----------------|
| Cities Skylines 2 (Steam) | [store.steampowered.com](https://store.steampowered.com/app/949230/) |
| BepInEx 5 for CS2 | [github.com/BepInEx/BepInEx](https://github.com/BepInEx/BepInEx/releases) |
| Elgato Stream Deck software ≥ 6.4 | [elgato.com/downloads](https://www.elgato.com/downloads) |
| Node.js ≥ 18 | [nodejs.org](https://nodejs.org/) |
| .NET SDK 6+ (to build the mod) | [dotnet.microsoft.com](https://dotnet.microsoft.com/download) |

---

## Installation

### 1 — Build & install the CS2 mod

```bash
cd cs2-mod

# Edit the paths in cs2-streamdeck-mod.csproj to match your install:
#   <CS2GamePath>  – path to Cities2_Data/Managed
#   <BepInExPath>  – path to BepInEx folder inside CS2

dotnet build -c Release
```

The build script copies `CS2StreamDeckBridge.dll` to `BepInEx/plugins/CS2StreamDeckBridge/`.

> **First-time Windows setup** — run once as Administrator to allow the mod to
> open the local WebSocket port:
> ```
> netsh http add urlacl url=http://127.0.0.1:21567/cs2/ user=Everyone
> ```

### 2 — Build & install the Stream Deck plugin

```bash
cd streamdeck-plugin
npm install
npm run build

# Package into an installable bundle:
npm run bundle
# → dist/com.homebase.cs2streamdeck.streamDeckPlugin
```

Double-click the generated `.streamDeckPlugin` file. Stream Deck software will
prompt you to install it.

### 3 — Configure your buttons

Open Stream Deck software, navigate to the **Cities Skylines 2** category, and
drag actions onto your keys / dials.

For the **Speed** action on a dial:
- **Rotate** — increase / decrease speed
- **Press** — cycle to next speed

For **Tool Selector** and **Open Panel** actions, click the key in Stream Deck
software to choose which tool or panel it controls.

---

## Usage

1. Start **Cities Skylines 2**.  
2. Load a save (the bridge only operates while a city is loaded).  
3. The Stream Deck plugin auto-connects and button states update within ~1 second.

The plugin reconnects automatically if CS2 is restarted.

---

## Communication Protocol

JSON messages over WebSocket at `ws://127.0.0.1:21567/cs2/`.

### Stream Deck → CS2 (commands)

```jsonc
{ "action": "togglePause" }
{ "action": "setSpeed",       "payload": { "speed": 2 } }
{ "action": "selectBulldoze" }
{ "action": "openBudget" }
{ "action": "screenshot" }
{ "action": "requestState" }
```

### CS2 → Stream Deck (state broadcast, ~1 Hz)

```jsonc
{
  "type":       "state",
  "paused":     false,
  "speed":      1,
  "activeTool": "BulldozeToolSystem",
  "money":      1234567,
  "population": 45678,
  "connected":  true
}
```

### CS2 → Stream Deck (command result)

```jsonc
{ "type": "result", "action": "togglePause", "success": true }
```

---

## Extending

Add a new CS2 action in 3 steps:

1. **CS2 mod** — add the action name to `Protocol.cs → Actions` and handle it in `GameActions.cs → Handle()`.
2. **Stream Deck plugin** — create a new action class in `src/actions/`, register it in `src/plugin.ts`.
3. **Manifest** — add the action entry to `manifest.json`.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Stream Deck shows "CS2 Offline" | Make sure CS2 is running with BepInEx installed and a city is loaded |
| "Access Denied" in BepInEx log | Run the `netsh` command above as Administrator |
| Buttons don't respond | Check BepInEx log (`BepInEx/LogOutput.log`) for `[StreamDeck Bridge]` lines |
| Speed dial not working | Assign the **Simulation Speed** action to an encoder (dial) slot |

---

## License

MIT — see [LICENSE](LICENSE).
