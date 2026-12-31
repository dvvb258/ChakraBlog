using System.Text.Json.Serialization;
using Chakra.BuildingBlocks.Web.Authorization;
using Chakra.BuildingBlocks.Web.Controllers;
using Chakra.BuildingBlocks.Web.Filters;
using Chakra.Modules.Blog.Application.Categories;
using Chakra.Modules.Blog.Domain.Constants;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace Chakra.Modules.Blog.Controllers;

/// <summary>HTTP body payload for creating a blog category.</summary>
public sealed record CreateCategoryBody(string Name, int Sort = 0);

/// <summary>HTTP body payload for updating a blog category.</summary>
public sealed record UpdateCategoryBody(
    string Name,
    int Sort,
    [property: JsonRequired] int ExpectedVersion);

/// <summary>
/// Administrative endpoints for blog category management.
/// </summary>
[Route("api/admin/blog/categories")]
public sealed class AdminCategoriesController(ISender sender) : BaseApiController
{
    /// <summary>Lists categories with article counts and concurrency versions.</summary>
    [HttpGet]
    [RequirePermission(BlogPermissions.CategoryView)]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? keyword = null,
        CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new GetAdminCategoriesQuery(keyword), cancellationToken));

    /// <summary>Creates a new category.</summary>
    [HttpPost]
    [Idempotent]
    [RequirePermission(BlogPermissions.CategoryManage)]
    public async Task<IActionResult> Create(
        [FromBody] CreateCategoryBody body,
        CancellationToken cancellationToken)
        => FromResult(await sender.Send(new CreateCategoryCommand(body.Name, body.Sort), cancellationToken));

    /// <summary>Updates an existing category.</summary>
    [HttpPut("{id:long}")]
    [RequirePermission(BlogPermissions.CategoryManage)]
    public async Task<IActionResult> Update(
        [FromRoute] long id,
        [FromBody] UpdateCategoryBody body,
        CancellationToken cancellationToken)
        => FromResult(await sender.Send(
            new UpdateCategoryCommand(id, body.Name, body.Sort, body.ExpectedVersion),
            cancellationToken));

    /// <summary>Soft-deletes an unused category.</summary>
    [HttpDelete("{id:long}")]
    [RequirePermission(BlogPermissions.CategoryManage)]
    public async Task<IActionResult> Delete(
        [FromRoute] long id,
        CancellationToken cancellationToken)
        => FromResult(await sender.Send(new DeleteCategoryCommand(id), cancellationToken));
}
