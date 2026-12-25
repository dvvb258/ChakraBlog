using System.Reflection;
using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Infrastructure.Extensions;
using Chakra.BuildingBlocks.Web.Modularity;
using Chakra.Modules.Blog.Infrastructure.Persistence;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Chakra.Modules.Blog;

/// <summary>
/// Blog content module registration (<c>Order = 100</c>, <c>Schema = blog</c>).
/// v1 exposes public read endpoints for articles, categories, series, tags, and lightweight stats.
/// </summary>
public sealed class BlogModule : IWebChakraModule
{
    /// <inheritdoc />
    public string Name => "Blog";

    /// <inheritdoc />
    public string Schema => "blog";

    /// <inheritdoc />
    public int Order => 100;

    /// <inheritdoc />
    public bool IsCore => false;

    /// <inheritdoc />
    public IEnumerable<Assembly> ApplicationAssemblies => [typeof(BlogModule).Assembly];

    /// <inheritdoc />
    public void ConfigureServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton<IModuleMigrationProvider, BlogMigrationProvider>();
        services.AddChakraDbContext<BlogDbContext>();
    }
}
