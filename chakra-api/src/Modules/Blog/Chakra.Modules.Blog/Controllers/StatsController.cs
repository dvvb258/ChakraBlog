using Chakra.BuildingBlocks.Web.Controllers;
using Chakra.Modules.Blog.Application.Stats;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Chakra.Modules.Blog.Controllers;

/// <summary>
/// Public endpoints for lightweight blog visit and article view counters.
/// </summary>
[AllowAnonymous]
[Route("api/blog/stats")]
public sealed class StatsController(ISender sender) : BaseApiController
{
    /// <summary>Gets total site visits.</summary>
    [HttpGet("visits")]
    public async Task<IActionResult> GetVisits(CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new GetSystemVisitsQuery(), cancellationToken));

    /// <summary>Increments total site visits.</summary>
    [HttpPost("visit")]
    public async Task<IActionResult> RecordVisit(CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new IncrementSystemVisitCommand(), cancellationToken));

    /// <summary>Increments view count for a published article.</summary>
    [HttpPost("articles/{publicId:guid}/view")]
    public async Task<IActionResult> RecordArticleView(
        [FromRoute] Guid publicId,
        CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new IncrementArticleViewCommand(publicId), cancellationToken));
}
