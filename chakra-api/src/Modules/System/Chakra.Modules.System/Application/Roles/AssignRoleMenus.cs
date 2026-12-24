using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.System.Application.Abstractions;
using Chakra.Modules.System.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Roles;

/// <summary>Command replacing navigation menus bound to a role.</summary>
public sealed record AssignRoleMenusCommand(long RoleId, IReadOnlyList<long> MenuIds) : ICommand<Result>;

/// <summary>Validator for <see cref="AssignRoleMenusCommand"/>.</summary>
public sealed class AssignRoleMenusCommandValidator : AbstractValidator<AssignRoleMenusCommand>
{
    /// <summary>Initializes a new instance of the <see cref="AssignRoleMenusCommandValidator"/> class.</summary>
    public AssignRoleMenusCommandValidator()
    {
        RuleFor(x => x.RoleId).GreaterThan(0);
        RuleFor(x => x.MenuIds).NotNull();
        RuleForEach(x => x.MenuIds).GreaterThan(0);
    }
}

/// <summary>Handles <see cref="AssignRoleMenusCommand"/>.</summary>
public sealed class AssignRoleMenusHandler(
    SystemDbContext dbContext,
    ICurrentUser currentUser,
    IPermissionChecker permissionChecker) : ICommandHandler<AssignRoleMenusCommand, Result>
{
    /// <inheritdoc />
    public async Task<Result> Handle(AssignRoleMenusCommand request, CancellationToken cancellationToken)
    {
        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var role = await dbContext.Roles
            .AsNoTracking()
            .Where(r => r.Id == request.RoleId)
            .Select(r => new { r.Id, r.Code, r.IsSystem })
            .FirstOrDefaultAsync(cancellationToken);

        if (role is null)
        {
            return Result.NotFound("SYSTEM.ROLE_NOT_FOUND", $"Role '{request.RoleId}' was not found.");
        }

        var accessError = await IdentityAuthorityGuard.EnsureCanModifyRoleAsync(
            currentUser,
            permissionChecker,
            role.Code,
            role.IsSystem,
            cancellationToken);
        if (accessError is not null)
        {
            return accessError;
        }

        var menuIds = request.MenuIds.Distinct().ToArray();
        if (menuIds.Length > 0)
        {
            var validCount = await dbContext.Menus
                .AsNoTracking()
                .CountAsync(m => menuIds.Contains(m.Id), cancellationToken);

            if (validCount != menuIds.Length)
            {
                return Result.NotFound("SYSTEM.MENU_NOT_FOUND", "One or more specified menus do not exist.");
            }
        }

        var existing = await dbContext.RoleMenus
            .Where(rm => rm.RoleId == request.RoleId)
            .ToListAsync(cancellationToken);

        var targetSet = menuIds.ToHashSet();
        var existingSet = existing.Select(rm => rm.MenuId).ToHashSet();

        dbContext.RoleMenus.RemoveRange(existing.Where(rm => !targetSet.Contains(rm.MenuId)));
        dbContext.RoleMenus.AddRange(
            menuIds
                .Where(id => !existingSet.Contains(id))
                .Select(menuId => new RoleMenu { RoleId = request.RoleId, MenuId = menuId }));

        await dbContext.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);
        return Result.Success();
    }
}
