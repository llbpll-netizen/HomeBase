using System.Text.Json.Serialization;

namespace CS2StreamDeckBridge
{
    // ── Messages sent FROM Stream Deck TO CS2 ──────────────────────────────────

    public class StreamDeckCommand
    {
        [JsonPropertyName("action")]
        public string Action { get; set; } = "";

        [JsonPropertyName("payload")]
        public System.Text.Json.JsonElement? Payload { get; set; }
    }

    // ── Messages sent FROM CS2 TO Stream Deck ─────────────────────────────────

    public class GameStateMessage
    {
        [JsonPropertyName("type")]
        public string Type { get; set; } = "state";

        [JsonPropertyName("paused")]
        public bool Paused { get; set; }

        [JsonPropertyName("speed")]
        public int Speed { get; set; }           // 1 | 2 | 3

        [JsonPropertyName("activeTool")]
        public string ActiveTool { get; set; } = "none";

        [JsonPropertyName("money")]
        public long Money { get; set; }

        [JsonPropertyName("population")]
        public int Population { get; set; }

        [JsonPropertyName("connected")]
        public bool Connected { get; set; } = true;
    }

    public class CommandResultMessage
    {
        [JsonPropertyName("type")]
        public string Type { get; set; } = "result";

        [JsonPropertyName("action")]
        public string Action { get; set; } = "";

        [JsonPropertyName("success")]
        public bool Success { get; set; }

        [JsonPropertyName("error")]
        public string? Error { get; set; }
    }

    // ── Well-known action names ────────────────────────────────────────────────

    public static class Actions
    {
        // Simulation control
        public const string Pause       = "pause";
        public const string Resume      = "resume";
        public const string TogglePause = "togglePause";
        public const string SetSpeed    = "setSpeed";     // payload: { "speed": 1|2|3 }

        // Tool switching
        public const string SelectBulldoze = "selectBulldoze";
        public const string SelectRoad     = "selectRoad";
        public const string SelectZone     = "selectZone";
        public const string DeselectTool   = "deselectTool";

        // UI panels
        public const string OpenBudget     = "openBudget";
        public const string OpenPopulation = "openPopulation";
        public const string OpenCityInfo   = "openCityInfo";
        public const string OpenTransport  = "openTransport";

        // Misc
        public const string Screenshot    = "screenshot";
        public const string RequestState  = "requestState";
    }
}
