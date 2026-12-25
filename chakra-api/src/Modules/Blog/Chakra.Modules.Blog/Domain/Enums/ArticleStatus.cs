namespace Chakra.Modules.Blog.Domain.Enums;

/// <summary>
/// Publication lifecycle status for blog articles.
/// v1 uses <see cref="Draft"/> and <see cref="Published"/>; review states will be added in v2.
/// </summary>
public enum ArticleStatus
{
    /// <summary>Unpublished draft.</summary>
    Draft = 0,

    /// <summary>Publicly visible published article.</summary>
    Published = 1,
}
