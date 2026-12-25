using Chakra.BuildingBlocks.Web.Controllers;
using Chakra.Modules.Blog.Application.Articles;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Chakra.Modules.Blog.Controllers;

/// <summary>
/// Public read endpoints for published blog articles and tags.
/// </summary>
[AllowAnonymous]
[Route("api/blog")]
public sealed class ArticlesController(ISender sender) : BaseApiController
{
    /// <summary>
    /// Lists published articles with optional search, category, tag, and sorting filters.
    /// </summary>
    [HttpGet("articles")]
    public async Task<IActionResult> GetList(
        [FromQuery] string? keyword = null,
        [FromQuery] Guid? categoryId = null,
        [FromQuery] string? tag = null,
        [FromQuery] string? sortBy = null,
        [FromQuery] int pageIndex = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(
            new GetPublishedArticlesQuery(keyword, categoryId, tag, sortBy, pageIndex, pageSize),
            cancellationToken));

    /// <summary>
    /// Retrieves a single published article by its public UUIDv7 identifier.
    /// </summary>
    [HttpGet("articles/{publicId:guid}")]
    public async Task<IActionResult> GetByPublicId(
        [FromRoute] Guid publicId,
        CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new GetPublishedArticleByPublicIdQuery(publicId), cancellationToken));

    /// <summary>
    /// Retrieves previous and next published articles relative to the specified article.
    /// </summary>
    [HttpGet("articles/{publicId:guid}/neighbors")]
    public async Task<IActionResult> GetNeighbors(
        [FromRoute] Guid publicId,
        CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new GetArticleNeighborsQuery(publicId), cancellationToken));

    /// <summary>
    /// Lists all tags with published article counts.
    /// </summary>
    [HttpGet("tags")]
    public async Task<IActionResult> GetTags(CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new GetTagsQuery(), cancellationToken));
}
