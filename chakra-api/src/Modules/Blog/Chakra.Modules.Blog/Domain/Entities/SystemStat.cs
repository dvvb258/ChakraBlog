namespace Chakra.Modules.Blog.Domain.Entities;

/// <summary>
/// Key-value counter row stored in <c>blog.system_stats</c>.
/// </summary>
public sealed class SystemStat
{
    /// <summary>Key for total site visits.</summary>
    public const string SystemVisitsKey = "system:visits";

    /// <summary>Counter key.</summary>
    public string Key { get; private set; } = string.Empty;

    /// <summary>Non-negative counter value.</summary>
    public long Value { get; private set; }

    private SystemStat()
    {
    }
}
