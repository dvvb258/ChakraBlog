namespace Chakra.Modules.Blog.Domain.Constants;

/// <summary>
/// RBAC permission codes owned by the Blog module.
/// </summary>
public static class BlogPermissions
{
    /// <summary>View articles in the admin console.</summary>
    public const string ArticleView = "blog:article:view";

    /// <summary>Create, edit, and delete articles.</summary>
    public const string ArticleManage = "blog:article:manage";

    /// <summary>View categories in the admin console.</summary>
    public const string CategoryView = "blog:category:view";

    /// <summary>Create, edit, and delete categories.</summary>
    public const string CategoryManage = "blog:category:manage";

    /// <summary>View series in the admin console.</summary>
    public const string SeriesView = "blog:series:view";

    /// <summary>Create, edit, and delete series.</summary>
    public const string SeriesManage = "blog:series:manage";
}
