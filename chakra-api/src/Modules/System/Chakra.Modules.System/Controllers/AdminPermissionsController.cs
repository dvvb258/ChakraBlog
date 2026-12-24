using Chakra.BuildingBlocks.Web.Authorization;
using Chakra.BuildingBlocks.Web.Controllers;
using Chakra.Modules.System.Application.Permissions;
using Chakra.Modules.System.Domain.Constants;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace Chakra.Modules.System.Controllers;

/// <summary>
/// Administrative endpoint exposing registered permission definitions across modules.
/// </summary>
[Route("api/admin/system/permissions")]
public sealed class AdminPermissionsController(ISender sender) : BaseApiController
{
    /// <summary>Lists all registered module permission definitions.</summary>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>List of permission metadata definitions.</returns>
    [HttpGet]
    [RequirePermission(SystemPermissions.PermissionView)]
    public async Task<IActionResult> GetDefinitions(CancellationToken cancellationToken)
        => FromResult(await sender.Send(new GetPermissionDefinitionsQuery(), cancellationToken));
}
