namespace Chakra.Modules.Blog.Infrastructure.Ai;

/// <summary>
/// Configuration for optional scheduled RSS + OpenAI-compatible AI article generation.
/// Disabled by default (<see cref="AutoGenerateEnabled"/> = <c>false</c>).
/// </summary>
public sealed class AISettings
{
    /// <summary>Configuration section name.</summary>
    public const string SectionName = "AISettings";

    /// <summary>Whether the background generation worker should run.</summary>
    public bool AutoGenerateEnabled { get; set; }

    /// <summary>Maximum number of AI-generated articles persisted per UTC day.</summary>
    public int MaxArticlesPerDay { get; set; } = 2;

    /// <summary>Polling interval in minutes between generation attempts.</summary>
    public int IntervalMinutes { get; set; } = 60;

    /// <summary>OpenAI-compatible API endpoint URL (HTTPS or loopback).</summary>
    public string Endpoint { get; set; } = string.Empty;

    /// <summary>Model name served by the endpoint.</summary>
    public string ModelName { get; set; } = string.Empty;

    /// <summary>API key for the endpoint.</summary>
    public string Key { get; set; } = string.Empty;

    /// <summary>RSS feed URLs to monitor for new source articles.</summary>
    public List<string> RssSources { get; set; } =
    [
        "https://devblogs.microsoft.com/dotnet/feed/",
        "https://devblogs.microsoft.com/aspnet/feed/",
        "https://devblogs.microsoft.com/agent-framework/feed/",
    ];

    /// <summary>Checks whether credentials and endpoint are configured cleanly (ignoring placeholders).</summary>
    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(Key)
        && !Key.Contains("CHANGE_ME", StringComparison.OrdinalIgnoreCase)
        && !string.IsNullOrWhiteSpace(ModelName)
        && Uri.TryCreate(Endpoint, UriKind.Absolute, out var uri)
        && (uri.Scheme == Uri.UriSchemeHttps || uri.IsLoopback);
}
