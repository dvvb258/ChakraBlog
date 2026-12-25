using System.Reflection;
using Chakra.BuildingBlocks.Core.Abstractions;

namespace Chakra.Modules.Blog.Infrastructure.Persistence;

/// <summary>
/// Declares embedded PostgreSQL migration scripts for the Blog module.
/// </summary>
public sealed class BlogMigrationProvider : IModuleMigrationProvider
{
    /// <inheritdoc />
    public string ModuleName => "Blog";

    /// <inheritdoc />
    public string Schema => "blog";

    /// <inheritdoc />
    public int Order => 100;

    /// <inheritdoc />
    public string ConnectionName => "DefaultConnection";

    /// <inheritdoc />
    public Assembly MigrationAssembly => typeof(BlogMigrationProvider).Assembly;

    /// <inheritdoc />
    public string ScriptPrefix => "Chakra.Modules.Blog.Infrastructure.Persistence.Migrations.";
}
