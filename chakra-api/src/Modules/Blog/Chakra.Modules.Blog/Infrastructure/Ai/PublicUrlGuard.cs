using System.Net;
using System.Net.Sockets;

namespace Chakra.Modules.Blog.Infrastructure.Ai;

/// <summary>
/// SSRF guard allowing outbound fetches only to public HTTP(S) destinations.
/// </summary>
internal static class PublicUrlGuard
{
    public static bool TryValidatePublicHttpUrl(string rawUrl, out Uri? uri)
    {
        uri = null;
        if (!Uri.TryCreate(rawUrl, UriKind.Absolute, out var parsed))
        {
            return false;
        }

        if (parsed.Scheme != Uri.UriSchemeHttp && parsed.Scheme != Uri.UriSchemeHttps)
        {
            return false;
        }

        if (string.IsNullOrWhiteSpace(parsed.Host) || parsed.IsLoopback)
        {
            return false;
        }

        if (IPAddress.TryParse(parsed.Host, out var ip))
        {
            if (IsPrivateOrReserved(ip))
            {
                return false;
            }

            uri = parsed;
            return true;
        }

        if (string.Equals(parsed.Host, "localhost", StringComparison.OrdinalIgnoreCase)
            || parsed.Host.EndsWith(".local", StringComparison.OrdinalIgnoreCase)
            || parsed.Host.EndsWith(".internal", StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        uri = parsed;
        return true;
    }

    public static async Task<bool> ResolvesToPublicIpAsync(Uri uri, CancellationToken cancellationToken)
    {
        if (IPAddress.TryParse(uri.Host, out var literal))
        {
            return !IsPrivateOrReserved(literal);
        }

        var addresses = await Dns.GetHostAddressesAsync(uri.Host, cancellationToken);
        return addresses.Length > 0 && addresses.All(ip => !IsPrivateOrReserved(ip));
    }

    private static bool IsPrivateOrReserved(IPAddress address)
    {
        if (address.IsIPv4MappedToIPv6)
        {
            address = address.MapToIPv4();
        }

        if (IPAddress.IsLoopback(address))
        {
            return true;
        }

        if (address.AddressFamily == AddressFamily.InterNetwork)
        {
            var bytes = address.GetAddressBytes();
            return bytes[0] == 0
                || bytes[0] == 10
                || bytes[0] == 127
                || (bytes[0] == 169 && bytes[1] == 254)
                || (bytes[0] == 172 && bytes[1] >= 16 && bytes[1] <= 31)
                || (bytes[0] == 192 && bytes[1] == 168)
                || (bytes[0] == 100 && bytes[1] >= 64 && bytes[1] <= 127)
                || bytes[0] >= 224;
        }

        if (address.AddressFamily == AddressFamily.InterNetworkV6)
        {
            var bytes = address.GetAddressBytes();
            return address.Equals(IPAddress.IPv6Any)
                || address.Equals(IPAddress.IPv6None)
                || address.IsIPv6LinkLocal
                || address.IsIPv6SiteLocal
                || address.IsIPv6Multicast
                || (bytes[0] & 0xFE) == 0xFC;
        }

        return true;
    }
}
