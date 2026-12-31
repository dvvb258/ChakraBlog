using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Constants;
using Chakra.Modules.Blog.Domain.Constants;

namespace Chakra.Modules.Blog.Infrastructure.Seeding;

/// <summary>
/// Declares RBAC permission metadata owned by the Blog module.
/// </summary>
public sealed class BlogPermissionProvider : IPermissionDefinitionProvider
{
    /// <inheritdoc />
    public IReadOnlyList<PermissionMetadata> GetPermissions() =>
    [
        new(BlogPermissions.ArticleView, "View Articles", "Blog", "List and inspect blog articles."),
        new(BlogPermissions.ArticleManage, "Manage Articles", "Blog", "Create, edit, and delete blog articles."),
        new(BlogPermissions.CategoryView, "View Categories", "Blog", "List blog categories."),
        new(BlogPermissions.CategoryManage, "Manage Categories", "Blog", "Create, edit, and delete blog categories."),
        new(BlogPermissions.SeriesView, "View Series", "Blog", "List blog series."),
        new(BlogPermissions.SeriesManage, "Manage Series", "Blog", "Create, edit, and delete blog series."),
    ];
}
