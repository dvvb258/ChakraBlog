using Chakra.BuildingBlocks.Web.Controllers;
using Chakra.Modules.Blog.Application.Categories;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Chakra.Modules.Blog.Controllers;

/// <summary>
/// Public read endpoints for blog categories.
/// </summary>
[AllowAnonymous]
[Route("api/blog/categories")]
public sealed class CategoriesController(ISender sender) : BaseApiController
{
    /// <summary>
    /// Lists active categories ordered by sort priority with published article counts.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new GetCategoriesQuery(), cancellationToken));
}
