namespace Chakra.Modules.Blog.Domain.Constants;

/// <summary>
/// Machine-readable error codes emitted by the Blog module.
/// </summary>
public static class BlogErrorCodes
{
    /// <summary>Requested article was not found or is not published.</summary>
    public const string ArticleNotFound = "BLOG.ARTICLE_NOT_FOUND";

    /// <summary>Requested series was not found.</summary>
    public const string SeriesNotFound = "BLOG.SERIES_NOT_FOUND";
}
