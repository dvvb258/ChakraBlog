using System.Reflection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Chakra.BuildingBlocks.Core.Abstractions;

/// <summary>
/// Host-agnostic module registration contract free of ASP.NET Core dependencies.
/// Implemented by every core kernel and business module.
/// </summary>
public interface IChakraModule
{
    /// <summary>
    /// Unique module name (e.g., <c>System</c>, <c>Logging</c>, <c>Order</c>).
    /// </summary>
    string Name { get; }

    /// <summary>
    /// Dedicated PostgreSQL schema owned by this module (e.g., <c>system</c>, <c>logging</c>).
    /// </summary>
    string Schema { get; }

    /// <summary>
    /// Startup, migration, and seeding execution order (lower runs first).
    /// </summary>
    int Order => 100;

    /// <summary>
    /// Indicates whether this module is part of the mandatory system kernel
    /// (<c>System</c>, <c>Logging</c>) that cannot be disabled at runtime.
    /// </summary>
    bool IsCore => false;

    /// <summary>
    /// Assemblies scanned for MediatR handlers and FluentValidation validators.
    /// </summary>
    IEnumerable<Assembly> ApplicationAssemblies => [GetType().Assembly];

    /// <summary>
    /// Registers module services, migration providers, and configuration bindings.
    /// </summary>
    /// <param name="services">Service collection.</param>
    /// <param name="configuration">Application configuration.</param>
    void ConfigureServices(IServiceCollection services, IConfiguration configuration);
}
