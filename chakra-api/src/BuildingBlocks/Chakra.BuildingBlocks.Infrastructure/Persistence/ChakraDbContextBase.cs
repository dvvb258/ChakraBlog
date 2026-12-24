using System.Linq.Expressions;
using Chakra.BuildingBlocks.Core.Domain;
using Chakra.BuildingBlocks.Core.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace Chakra.BuildingBlocks.Infrastructure.Persistence;

/// <summary>
/// Base <see cref="DbContext"/> enforcing module schema isolation, <c>is_del</c> soft-delete query filters,
/// optimistic concurrency on <see cref="AuditableEntity.Version"/>, and translation of
/// <see cref="DbUpdateConcurrencyException"/> into framework-agnostic <see cref="ConcurrencyException"/>.
/// </summary>
public abstract class ChakraDbContextBase : DbContext
{
    private readonly string _schema;

    /// <summary>
    /// Initializes a new instance of the <see cref="ChakraDbContextBase"/> class.
    /// </summary>
    /// <param name="options">Configured EF Core context options.</param>
    /// <param name="schema">Owning module PostgreSQL schema name.</param>
    protected ChakraDbContextBase(DbContextOptions options, string schema)
        : base(options)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(schema);
        _schema = schema;
    }

    /// <inheritdoc />
    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        try
        {
            return base.SaveChanges(acceptAllChangesOnSuccess);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            throw new ConcurrencyException("The record was modified concurrently. Please retry.", ex);
        }
    }

    /// <inheritdoc />
    public override async Task<int> SaveChangesAsync(
        bool acceptAllChangesOnSuccess,
        CancellationToken cancellationToken = default)
    {
        try
        {
            return await base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            throw new ConcurrencyException("The record was modified concurrently. Please retry.", ex);
        }
    }

    /// <inheritdoc />
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(_schema);
        base.OnModelCreating(modelBuilder);

        foreach (var entityType in modelBuilder.Model.GetEntityTypes())
        {
            var clrType = entityType.ClrType;
            if (!typeof(Entity).IsAssignableFrom(clrType))
            {
                continue;
            }

            var entityBuilder = modelBuilder.Entity(clrType);
            entityBuilder.HasKey(nameof(Entity.Id));
            entityBuilder.Property(nameof(Entity.Id)).ValueGeneratedOnAdd();

            if (!typeof(AuditableEntity).IsAssignableFrom(clrType))
            {
                continue;
            }

            // Preserve the existing PostgreSQL column name `is_del` while keeping Domain PascalCase `IsDeleted`.
            entityBuilder.Property(nameof(AuditableEntity.IsDeleted)).HasColumnName("is_del");
            entityBuilder.Property(nameof(AuditableEntity.Version)).IsConcurrencyToken();

            var parameter = Expression.Parameter(clrType, "e");
            var isDeletedProp = Expression.Property(parameter, nameof(AuditableEntity.IsDeleted));
            var filter = Expression.Lambda(Expression.Not(isDeletedProp), parameter);
            entityBuilder.HasQueryFilter(filter);
        }
    }
}
