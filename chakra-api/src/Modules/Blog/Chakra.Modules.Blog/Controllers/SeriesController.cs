using Chakra.BuildingBlocks.Web.Controllers;
using Chakra.Modules.Blog.Application.Series;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Chakra.Modules.Blog.Controllers;

/// <summary>
/// Public read endpoints for blog series.
/// </summary>
[AllowAnonymous]
[Route("api/blog/series")]
public sealed class SeriesController(ISender sender) : BaseApiController
{
    /// <summary>
    /// Lists blog series with published article counts.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetList(
        [FromQuery] string? keyword = null,
        [FromQuery] int pageIndex = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new GetSeriesListQuery(keyword, pageIndex, pageSize), cancellationToken));

    /// <summary>
    /// Retrieves a single series and its published articles by public UUIDv7 identifier.
    /// </summary>
    [HttpGet("{publicId:guid}")]
    public async Task<IActionResult> GetByPublicId(
        [FromRoute] Guid publicId,
        CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new GetSeriesByPublicIdQuery(publicId), cancellationToken));
}
