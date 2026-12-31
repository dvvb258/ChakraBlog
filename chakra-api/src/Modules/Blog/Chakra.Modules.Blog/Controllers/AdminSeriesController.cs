using System.Text.Json.Serialization;
using Chakra.BuildingBlocks.Web.Authorization;
using Chakra.BuildingBlocks.Web.Controllers;
using Chakra.BuildingBlocks.Web.Filters;
using Chakra.Modules.Blog.Application.Series;
using Chakra.Modules.Blog.Domain.Constants;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace Chakra.Modules.Blog.Controllers;

/// <summary>HTTP body payload for creating a blog series.</summary>
public sealed record CreateSeriesBody(
    string Name,
    string? Description = null,
    string? CoverUrl = null,
    string? Theme = null,
    string? Author = null);

/// <summary>HTTP body payload for updating a blog series.</summary>
public sealed record UpdateSeriesBody(
    string Name,
    string? Description,
    string? CoverUrl,
    string? Theme,
    string? Author,
    [property: JsonRequired] int ExpectedVersion);

/// <summary>
/// Administrative endpoints for blog series management.
/// </summary>
[Route("api/admin/blog/series")]
public sealed class AdminSeriesController(ISender sender) : BaseApiController
{
    /// <summary>Queries paginated blog series.</summary>
    [HttpGet]
    [RequirePermission(BlogPermissions.SeriesView)]
    public async Task<IActionResult> GetPaged(
        [FromQuery] string? keyword = null,
        [FromQuery] int pageIndex = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(
            new GetAdminSeriesListQuery(keyword, pageIndex, pageSize),
            cancellationToken));

    /// <summary>Creates a new series.</summary>
    [HttpPost]
    [Idempotent]
    [RequirePermission(BlogPermissions.SeriesManage)]
    public async Task<IActionResult> Create(
        [FromBody] CreateSeriesBody body,
        CancellationToken cancellationToken)
        => FromResult(await sender.Send(
            new CreateSeriesCommand(body.Name, body.Description, body.CoverUrl, body.Theme, body.Author),
            cancellationToken));

    /// <summary>Updates an existing series.</summary>
    [HttpPut("{id:long}")]
    [RequirePermission(BlogPermissions.SeriesManage)]
    public async Task<IActionResult> Update(
        [FromRoute] long id,
        [FromBody] UpdateSeriesBody body,
        CancellationToken cancellationToken)
        => FromResult(await sender.Send(
            new UpdateSeriesCommand(id, body.Name, body.Description, body.CoverUrl, body.Theme, body.Author, body.ExpectedVersion),
            cancellationToken));

    /// <summary>Soft-deletes a series and detaches linked articles.</summary>
    [HttpDelete("{id:long}")]
    [RequirePermission(BlogPermissions.SeriesManage)]
    public async Task<IActionResult> Delete(
        [FromRoute] long id,
        CancellationToken cancellationToken)
        => FromResult(await sender.Send(new DeleteSeriesCommand(id), cancellationToken));
}
