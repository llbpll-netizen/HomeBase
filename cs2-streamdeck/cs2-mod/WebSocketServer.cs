using System;
using System.Collections.Concurrent;
using System.Net;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using BepInEx.Logging;

namespace CS2StreamDeckBridge
{
    /// <summary>
    /// Lightweight WebSocket server that lets the Stream Deck plugin communicate
    /// with the CS2 mod over localhost. Listens on http://127.0.0.1:21567/cs2/
    /// </summary>
    internal class WebSocketBridgeServer : IDisposable
    {
        public const string DefaultUri = "http://127.0.0.1:21567/cs2/";

        private readonly ManualLogSource _log;
        private HttpListener? _listener;
        private CancellationTokenSource? _cts;
        private readonly ConcurrentDictionary<Guid, WebSocket> _clients = new();

        public event Action<StreamDeckCommand>? CommandReceived;

        public bool IsRunning { get; private set; }

        public WebSocketBridgeServer(ManualLogSource log)
        {
            _log = log;
        }

        public void Start()
        {
            if (IsRunning) return;

            _cts = new CancellationTokenSource();
            _listener = new HttpListener();
            _listener.Prefixes.Add(DefaultUri);

            try
            {
                _listener.Start();
                IsRunning = true;
                _log.LogInfo($"[StreamDeck Bridge] WebSocket server started on {DefaultUri}");
                Task.Run(() => AcceptLoopAsync(_cts.Token));
            }
            catch (Exception ex)
            {
                _log.LogError($"[StreamDeck Bridge] Failed to start server: {ex.Message}");
                _log.LogError("[StreamDeck Bridge] If you see 'Access Denied', run the following once as administrator:");
                _log.LogError($"  netsh http add urlacl url={DefaultUri} user=Everyone");
            }
        }

        public void Stop()
        {
            if (!IsRunning) return;
            IsRunning = false;
            _cts?.Cancel();

            foreach (var (_, ws) in _clients)
            {
                try { ws.Abort(); } catch { /* ignore */ }
            }
            _clients.Clear();

            _listener?.Stop();
            _log.LogInfo("[StreamDeck Bridge] WebSocket server stopped.");
        }

        /// <summary>Broadcast a JSON-serialisable payload to all connected clients.</summary>
        public void Broadcast<T>(T message)
        {
            if (_clients.IsEmpty) return;

            string json;
            try { json = JsonSerializer.Serialize(message); }
            catch (Exception ex)
            {
                _log.LogError($"[StreamDeck Bridge] Serialisation error: {ex.Message}");
                return;
            }

            var bytes = Encoding.UTF8.GetBytes(json);
            var segment = new ArraySegment<byte>(bytes);

            foreach (var (id, ws) in _clients)
            {
                if (ws.State != WebSocketState.Open) continue;
                try
                {
                    // Fire-and-forget; we don't want to block the game thread.
                    ws.SendAsync(segment, WebSocketMessageType.Text, true, CancellationToken.None)
                      .ContinueWith(t =>
                      {
                          if (t.IsFaulted)
                              _log.LogWarning($"[StreamDeck Bridge] Send failed for client {id}: {t.Exception?.GetBaseException().Message}");
                      });
                }
                catch (Exception ex)
                {
                    _log.LogWarning($"[StreamDeck Bridge] Could not send to client {id}: {ex.Message}");
                }
            }
        }

        // ── Private ──────────────────────────────────────────────────────────

        private async Task AcceptLoopAsync(CancellationToken ct)
        {
            while (!ct.IsCancellationRequested && _listener!.IsListening)
            {
                try
                {
                    var ctx = await _listener.GetContextAsync().ConfigureAwait(false);
                    if (ctx.Request.IsWebSocketRequest)
                    {
                        _ = Task.Run(() => HandleClientAsync(ctx, ct), ct);
                    }
                    else
                    {
                        ctx.Response.StatusCode = 426; // Upgrade Required
                        ctx.Response.Close();
                    }
                }
                catch (Exception ex) when (!ct.IsCancellationRequested)
                {
                    _log.LogError($"[StreamDeck Bridge] Accept error: {ex.Message}");
                    await Task.Delay(1000, ct).ConfigureAwait(false);
                }
            }
        }

        private async Task HandleClientAsync(HttpListenerContext ctx, CancellationToken ct)
        {
            var wsCtx = await ctx.AcceptWebSocketAsync(null).ConfigureAwait(false);
            var ws = wsCtx.WebSocket;
            var id = Guid.NewGuid();
            _clients[id] = ws;
            _log.LogInfo($"[StreamDeck Bridge] Client connected ({id})");

            var buffer = new byte[4096];
            try
            {
                while (ws.State == WebSocketState.Open && !ct.IsCancellationRequested)
                {
                    var result = await ws.ReceiveAsync(new ArraySegment<byte>(buffer), ct)
                                         .ConfigureAwait(false);

                    if (result.MessageType == WebSocketMessageType.Close)
                        break;

                    if (result.MessageType == WebSocketMessageType.Text)
                    {
                        var json = Encoding.UTF8.GetString(buffer, 0, result.Count);
                        ProcessMessage(json);
                    }
                }
            }
            catch (OperationCanceledException) { /* shutting down */ }
            catch (WebSocketException ex)
            {
                _log.LogWarning($"[StreamDeck Bridge] Client {id} disconnected: {ex.Message}");
            }
            finally
            {
                _clients.TryRemove(id, out _);
                if (ws.State == WebSocketState.Open)
                {
                    try { await ws.CloseAsync(WebSocketCloseStatus.NormalClosure, "Bye", CancellationToken.None); }
                    catch { /* ignore */ }
                }
                ws.Dispose();
                _log.LogInfo($"[StreamDeck Bridge] Client {id} removed.");
            }
        }

        private void ProcessMessage(string json)
        {
            try
            {
                var cmd = JsonSerializer.Deserialize<StreamDeckCommand>(json);
                if (cmd != null)
                    CommandReceived?.Invoke(cmd);
            }
            catch (Exception ex)
            {
                _log.LogWarning($"[StreamDeck Bridge] Bad message: {ex.Message} — raw: {json}");
            }
        }

        public void Dispose()
        {
            Stop();
            _cts?.Dispose();
        }
    }
}
