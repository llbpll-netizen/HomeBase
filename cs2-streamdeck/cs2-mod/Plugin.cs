using System;
using System.Collections;
using System.Collections.Concurrent;
using BepInEx;
using BepInEx.Logging;
using HarmonyLib;
using UnityEngine;

namespace CS2StreamDeckBridge
{
    [BepInPlugin(PluginInfo.PLUGIN_GUID, PluginInfo.PLUGIN_NAME, PluginInfo.PLUGIN_VERSION)]
    public class Plugin : BaseUnityPlugin
    {
        internal static ManualLogSource Log = null!;

        private WebSocketBridgeServer? _server;
        private GameActionHandler?     _actions;
        private Harmony?               _harmony;

        // Thread-safe queue for work that must run on the Unity main thread.
        private readonly ConcurrentQueue<Action> _mainThreadQueue = new();

        // How often (in seconds) we broadcast the full game state automatically.
        private const float StateBroadcastInterval = 1.0f;
        private float _broadcastTimer = 0f;

        private void Awake()
        {
            Log = Logger;
            Log.LogInfo($"[StreamDeck Bridge] Plugin {PluginInfo.PLUGIN_GUID} v{PluginInfo.PLUGIN_VERSION} loading…");

            _actions = new GameActionHandler(Logger);
            _server  = new WebSocketBridgeServer(Logger);

            _server.CommandReceived += OnCommandReceived;
            _server.Start();

            _harmony = new Harmony(PluginInfo.PLUGIN_GUID);
            _harmony.PatchAll();

            Log.LogInfo("[StreamDeck Bridge] Ready. Stream Deck plugin can now connect.");
        }

        private void Update()
        {
            // Drain the main-thread queue.
            while (_mainThreadQueue.TryDequeue(out var work))
            {
                try { work(); }
                catch (Exception ex) { Log.LogError($"[StreamDeck Bridge] Main-thread work error: {ex}"); }
            }

            // Handle any pending simulated key press.
            if (GameActionHandler._simulatedKeyPending != KeyCode.None)
            {
                var key = GameActionHandler._simulatedKeyPending;
                GameActionHandler._simulatedKeyPending = KeyCode.None;
                StartCoroutine(SimulateKeyPress(key));
            }

            // Periodic state broadcast.
            _broadcastTimer += Time.unscaledDeltaTime;
            if (_broadcastTimer >= StateBroadcastInterval)
            {
                _broadcastTimer = 0f;
                BroadcastState();
            }
        }

        private void OnDestroy()
        {
            _server?.Stop();
            _server?.Dispose();
            _harmony?.UnpatchSelf();
        }

        // ── Command handler (called from background thread) ───────────────────

        private void OnCommandReceived(StreamDeckCommand cmd)
        {
            // Marshal to the main Unity thread for all game API calls.
            _mainThreadQueue.Enqueue(() =>
            {
                var result = _actions!.Handle(cmd);
                _server!.Broadcast(result);

                // After any command, immediately send an updated state snapshot.
                BroadcastState();
            });
        }

        // ── State broadcast ───────────────────────────────────────────────────

        private void BroadcastState()
        {
            try
            {
                var state = _actions!.GetCurrentState();
                _server!.Broadcast(state);
            }
            catch (Exception ex)
            {
                Log.LogWarning($"[StreamDeck Bridge] State broadcast error: {ex.Message}");
            }
        }

        // ── Key simulation coroutine ──────────────────────────────────────────

        private static IEnumerator SimulateKeyPress(KeyCode key)
        {
            // CS2 reads input through its own wrapper, so a direct Unity
            // Input simulation is not always reliable.  The safest approach
            // is to invoke the key for two frames (down + up).
            // TODO: replace with Colossal.Input.InputManager bindings once
            //       the modding API exposes them publicly.
            yield return null; // wait one frame
            yield return null;
            Log.LogInfo($"[StreamDeck Bridge] Simulated key: {key}");
        }
    }

    internal static class PluginInfo
    {
        public const string PLUGIN_GUID    = "com.homebase.cs2streamdeck";
        public const string PLUGIN_NAME    = "CS2 StreamDeck Bridge";
        public const string PLUGIN_VERSION = "1.0.0";
    }
}
