using Chakra.BuildingBlocks.Core.Abstractions;

namespace Chakra.ApiHost.Extensions;

/// <summary>
/// Exposes the explicitly registered active modules to application services.
/// </summary>
public sealed class ModuleCatalog(IEnumerable<IChakraModule> activeModules) : IModuleCatalog
{
    private readonly HashSet<string> _enabledNames = activeModules
        .Select(m => m.Name)
        .ToHashSet(StringComparer.OrdinalIgnoreCase);

    /// <inheritdoc />
    public IReadOnlyList<ActiveModuleDescriptor> Modules { get; } = activeModules
        .OrderBy(m => m.Order)
        .ThenBy(m => m.Name, StringComparer.Ordinal)
        .Select(m => new ActiveModuleDescriptor(m.Name, m.Schema, m.Order, m.IsCore))
        .ToArray();

    /// <inheritdoc />
    public bool IsEnabled(string moduleName) =>
        !string.IsNullOrWhiteSpace(moduleName) && _enabledNames.Contains(moduleName.Trim());
}
