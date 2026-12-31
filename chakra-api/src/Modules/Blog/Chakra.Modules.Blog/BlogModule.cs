using System.Reflection;
using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Infrastructure.Extensions;
using Chakra.BuildingBlocks.Web.Modularity;
using Chakra.Modules.Blog.Infrastructure.Ai;
using Chakra.Modules.Blog.Infrastructure.Persistence;
using Chakra.Modules.Blog.Infrastructure.Seeding;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Chakra.Modules.Blog;

/// <summary>
/// Blog content module registration (<c>Order = 100</c>, <c>Schema = blog</c>).
/// Exposes public read endpoints, admin CRUD endpoints, lightweight counters, and an optional AI article generator.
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
        services.AddSingleton<IPermissionDefinitionProvider, BlogPermissionProvider>();
        services.AddSingleton<IMenuSeedProvider, BlogMenuSeedProvider>();
        services.AddChakraDbContext<BlogDbContext>();

        services.Configure<AISettings>(configuration.GetSection(AISettings.SectionName));
        services.AddHttpClient("blog-article-fetcher", client =>
        {
            client.Timeout = TimeSpan.FromSeconds(20);
            client.DefaultRequestHeaders.UserAgent.ParseAdd("Mozilla/5.0 (compatible; ChakraBlogBot/1.0)");
        }).ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
        {
            // Redirects are validated manually per hop in ArticleGenerationService to prevent SSRF bypasses.
            AllowAutoRedirect = false,
        });

        services.AddScoped<ArticleGenerationService>();
        services.AddHostedService<ArticleGenerationHostedService>();
    }
}
