using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.Modules.Blog.Domain.Constants;

namespace Chakra.Modules.Blog.Infrastructure.Seeding;

/// <summary>
/// Contributes default administrative menu and button seeds for the Blog module.
/// </summary>
public sealed class BlogMenuSeedProvider : IMenuSeedProvider
{
    /// <inheritdoc />
    public IReadOnlyList<MenuSeedItem> GetMenuSeeds() =>
    [
        new("blog", null, "Blog", MenuType.Directory, "/blog", Icon: "book-open", SortOrder: 300),
        new("blog:articles", "blog", "Articles", MenuType.Page, "/blog/articles", "blog/articles/index", "newspaper", BlogPermissions.ArticleView, 301),
        new("blog:articles:manage", "blog:articles", "Manage Articles", MenuType.Button, PermissionCode: BlogPermissions.ArticleManage, SortOrder: 302),
        new("blog:categories", "blog", "Categories", MenuType.Page, "/blog/categories", "blog/categories/index", "tags", BlogPermissions.CategoryView, 303),
        new("blog:categories:manage", "blog:categories", "Manage Categories", MenuType.Button, PermissionCode: BlogPermissions.CategoryManage, SortOrder: 304),
        new("blog:series", "blog", "Series", MenuType.Page, "/blog/series", "blog/series/index", "layers", BlogPermissions.SeriesView, 305),
        new("blog:series:manage", "blog:series", "Manage Series", MenuType.Button, PermissionCode: BlogPermissions.SeriesManage, SortOrder: 306),
    ];
}
