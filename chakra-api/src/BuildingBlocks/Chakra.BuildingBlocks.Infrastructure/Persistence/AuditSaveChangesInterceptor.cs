using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Chakra.BuildingBlocks.Infrastructure.Persistence;

/// <summary>
/// EF Core interceptor that automatically stamps UTC audit metadata on <see cref="AuditableEntity"/> entries
/// and converts physical deletes of auditable entities into soft deletes.
/// </summary>
/// <param name="timeProvider">UTC time provider.</param>
/// <param name="currentUser">Optional current user accessor (may be <c>null</c> in background jobs/seeders).</param>
public sealed class AuditSaveChangesInterceptor(
    TimeProvider timeProvider,
    ICurrentUser? currentUser = null) : SaveChangesInterceptor
{
    /// <inheritdoc />
    public override InterceptionResult<int> SavingChanges(
        DbContextEventData eventData,
        InterceptionResult<int> result)
    {
        ApplyAudit(eventData.Context);
        return base.SavingChanges(eventData, result);
    }

    /// <inheritdoc />
    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        ApplyAudit(eventData.Context);
        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    private void ApplyAudit(DbContext? context)
    {
        if (context is null)
        {
            return;
        }

        var utcNow = timeProvider.GetUtcNow();
        long? actorId = currentUser is { IsAuthenticated: true, UserId: > 0 } ? currentUser.UserId : null;

        foreach (var entry in context.ChangeTracker.Entries<AuditableEntity>())
        {
            switch (entry.State)
            {
                case EntityState.Added:
                    // Respect explicit domain stamping when callers already set CreatedAt.
                    if (entry.Entity.CreatedAt == default)
                    {
                        entry.Entity.StampCreated(utcNow, actorId);
                    }

                    break;

                case EntityState.Modified:
                    var versionProp = entry.Property(e => e.Version);
                    if (versionProp.CurrentValue == versionProp.OriginalValue)
                    {
                        entry.Entity.StampUpdated(utcNow, actorId);
                    }

                    break;

                case EntityState.Deleted:
                    entry.State = EntityState.Modified;
                    entry.Entity.SoftDelete(utcNow, actorId);
                    break;
            }
        }
    }
}
