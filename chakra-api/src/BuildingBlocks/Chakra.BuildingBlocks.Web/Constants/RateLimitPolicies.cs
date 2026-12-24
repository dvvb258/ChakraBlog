namespace Chakra.BuildingBlocks.Web.Constants;

/// <summary>
/// Shared ASP.NET Core rate limiting policy names used across host configuration and module endpoints.
/// </summary>
public static class RateLimitPolicies
{
    /// <summary>
    /// Fixed-window IP rate limit protecting sensitive authentication endpoints.
    /// </summary>
    public const string AuthIpLimit = "auth-ip-limit";
}
