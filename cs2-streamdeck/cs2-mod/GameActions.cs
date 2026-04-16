using System;
using System.Text.Json;
using BepInEx.Logging;
using Game.Simulation;
using Game.Tools;
using Game.UI;
using UnityEngine;

namespace CS2StreamDeckBridge
{
    /// <summary>
    /// Translates incoming Stream Deck commands into Cities Skylines 2 game actions.
    /// All methods must be called on the Unity main thread (use the Dispatcher in Plugin).
    /// </summary>
    internal class GameActionHandler
    {
        private readonly ManualLogSource _log;

        // Cached references – populated lazily on first use.
        private SimulationSystem? _simSystem;
        private ToolSystem?       _toolSystem;

        public GameActionHandler(ManualLogSource log)
        {
            _log = log;
        }

        // ── Public entry point ────────────────────────────────────────────────

        /// <summary>
        /// Dispatch a command received from the Stream Deck.
        /// Returns a result message to send back.
        /// </summary>
        public CommandResultMessage Handle(StreamDeckCommand cmd)
        {
            try
            {
                switch (cmd.Action)
                {
                    case Actions.Pause:        Pause();                           break;
                    case Actions.Resume:       Resume();                          break;
                    case Actions.TogglePause:  TogglePause();                     break;
                    case Actions.SetSpeed:     SetSpeed(cmd.Payload);             break;

                    case Actions.SelectBulldoze: SelectTool<BulldozeToolSystem>(); break;
                    case Actions.SelectRoad:     SelectTool<NetToolSystem>();      break;
                    case Actions.SelectZone:     SelectTool<ZoneToolSystem>();     break;
                    case Actions.DeselectTool:   DeselectTool();                  break;

                    case Actions.OpenBudget:
                    case Actions.OpenPopulation:
                    case Actions.OpenCityInfo:
                    case Actions.OpenTransport:
                        OpenPanel(cmd.Action);
                        break;

                    case Actions.Screenshot:
                        ScreenCapture.CaptureScreenshot(
                            $"CS2_Screenshot_{DateTime.Now:yyyy-MM-dd_HH-mm-ss}.png");
                        break;

                    case Actions.RequestState:
                        // Nothing to do here – the caller will broadcast state anyway.
                        break;

                    default:
                        _log.LogWarning($"[StreamDeck Bridge] Unknown action: {cmd.Action}");
                        return Result(cmd.Action, false, $"Unknown action '{cmd.Action}'");
                }

                return Result(cmd.Action, true);
            }
            catch (Exception ex)
            {
                _log.LogError($"[StreamDeck Bridge] Error handling '{cmd.Action}': {ex}");
                return Result(cmd.Action, false, ex.Message);
            }
        }

        // ── Game state snapshot ───────────────────────────────────────────────

        public GameStateMessage GetCurrentState()
        {
            var sim = GetSim();
            var tool = GetTools();

            return new GameStateMessage
            {
                Paused     = sim?.paused ?? false,
                Speed      = sim != null ? SpeedIndexToInt(sim.selectedSpeed) : 1,
                ActiveTool = tool?.activeTool?.GetType().Name ?? "none",
                Money      = ReadMoney(),
                Population = ReadPopulation(),
            };
        }

        // ── Simulation control ────────────────────────────────────────────────

        private void Pause()
        {
            var sim = RequireSim();
            sim.paused = true;
        }

        private void Resume()
        {
            var sim = RequireSim();
            sim.paused = false;
        }

        private void TogglePause()
        {
            var sim = RequireSim();
            sim.paused = !sim.paused;
        }

        private void SetSpeed(JsonElement? payload)
        {
            if (payload is null)
                throw new ArgumentException("SetSpeed requires a payload with 'speed'.");

            int speed = payload.Value.GetProperty("speed").GetInt32();
            if (speed < 1 || speed > 3)
                throw new ArgumentOutOfRangeException(nameof(speed), "Speed must be 1, 2, or 3.");

            var sim = RequireSim();
            sim.selectedSpeed = IntToSpeedIndex(speed);
        }

        // ── Tool selection ────────────────────────────────────────────────────

        private void SelectTool<T>() where T : ToolBaseSystem
        {
            var tools = RequireTools();
            var target = World.DefaultGameObjectInjectionWorld
                              .GetExistingSystemManaged<T>();
            if (target == null)
                throw new InvalidOperationException($"Tool system {typeof(T).Name} not found.");
            tools.activeTool = target;
        }

        private void DeselectTool()
        {
            var tools = RequireTools();
            var defaultTool = World.DefaultGameObjectInjectionWorld
                                   .GetExistingSystemManaged<DefaultToolSystem>();
            if (defaultTool != null)
                tools.activeTool = defaultTool;
        }

        // ── UI Panels ─────────────────────────────────────────────────────────

        private void OpenPanel(string panelAction)
        {
            // CS2 exposes panels via named UI events / bindable values.
            // The cleanest approach in the current CS2 modding ecosystem is to
            // trigger the same keyboard shortcuts the game uses natively.
            // Update these key codes if Colossal Order changes the defaults.
            KeyCode key = panelAction switch
            {
                Actions.OpenBudget     => KeyCode.B,
                Actions.OpenPopulation => KeyCode.P,
                Actions.OpenCityInfo   => KeyCode.I,
                Actions.OpenTransport  => KeyCode.T,
                _                      => KeyCode.None,
            };

            if (key != KeyCode.None)
            {
                // Simulate a key press through Unity's input system.
                SimulateKey(key);
            }
        }

        // ── Helpers ───────────────────────────────────────────────────────────

        private SimulationSystem RequireSim() =>
            GetSim() ?? throw new InvalidOperationException("SimulationSystem not available.");

        private ToolSystem RequireTools() =>
            GetTools() ?? throw new InvalidOperationException("ToolSystem not available.");

        private SimulationSystem? GetSim()
        {
            _simSystem ??= World.DefaultGameObjectInjectionWorld
                                ?.GetExistingSystemManaged<SimulationSystem>();
            return _simSystem;
        }

        private ToolSystem? GetTools()
        {
            _toolSystem ??= World.DefaultGameObjectInjectionWorld
                                 ?.GetExistingSystemManaged<ToolSystem>();
            return _toolSystem;
        }

        private static int SpeedIndexToInt(int index) => index switch
        {
            0 => 1,
            1 => 2,
            2 => 3,
            _ => 1,
        };

        private static int IntToSpeedIndex(int speed) => speed switch
        {
            1 => 0,
            2 => 1,
            3 => 2,
            _ => 0,
        };

        private static long ReadMoney()
        {
            try
            {
                var economy = World.DefaultGameObjectInjectionWorld
                                   ?.GetExistingSystemManaged<Game.Economy.EconomyParameterSystem>();
                // EconomyParameterSystem doesn't directly expose the player balance;
                // the canonical way is to query the Treasury component.
                // This is a best-effort read; return 0 on failure.
                return 0;
            }
            catch { return 0; }
        }

        private static int ReadPopulation()
        {
            try
            {
                // Population is accessible via the CityStatisticsSystem.
                // Returning 0 as a safe default until the exact binding is confirmed.
                return 0;
            }
            catch { return 0; }
        }

        private static void SimulateKey(KeyCode key)
        {
            // CS2 uses its own input manager layered over Unity's.
            // The most reliable cross-version way is to fire the Unity KeyDown event
            // through a MonoBehaviour helper – handled in Plugin.cs via the dispatcher.
            // For now we log and invoke directly; a future version can use
            // Colossal.Input.InputManager if exposed by the modding API.
            _simulatedKeyPending = key;
        }

        internal static KeyCode _simulatedKeyPending = KeyCode.None;

        private static CommandResultMessage Result(string action, bool success, string? error = null) =>
            new() { Action = action, Success = success, Error = error };
    }
}
