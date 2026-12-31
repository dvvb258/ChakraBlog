namespace Chakra.Modules.Blog.Domain.Constants;

/// <summary>
/// Machine-readable error codes emitted by the Blog module.
/// </summary>
public static class BlogErrorCodes
{
    /// <summary>Requested article was not found.</summary>
    public const string ArticleNotFound = "BLOG.ARTICLE_NOT_FOUND";

    /// <summary>Requested category was not found.</summary>
    public const string CategoryNotFound = "BLOG.CATEGORY_NOT_FOUND";

    /// <summary>A category with the same name already exists (case-insensitive).</summary>
    public const string CategoryNameExists = "BLOG.CATEGORY_NAME_EXISTS";

    /// <summary>Category cannot be deleted because active articles still reference it.</summary>
    public const string CategoryInUse = "BLOG.CATEGORY_IN_USE";

    /// <summary>Requested series was not found.</summary>
    public const string SeriesNotFound = "BLOG.SERIES_NOT_FOUND";

    /// <summary>LLM endpoint/credentials are not configured for summary generation.</summary>
    public const string AiNotConfigured = "BLOG.AI_NOT_CONFIGURED";

    /// <summary>LLM call failed to produce a valid summary.</summary>
    public const string AiSummaryFailed = "BLOG.AI_SUMMARY_FAILED";
}
