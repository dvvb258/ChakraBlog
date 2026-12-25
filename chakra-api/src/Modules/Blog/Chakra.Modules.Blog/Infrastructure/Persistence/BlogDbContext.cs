using Chakra.BuildingBlocks.Infrastructure.Persistence;
using Chakra.Modules.Blog.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.Blog.Infrastructure.Persistence;

/// <summary>
/// EF Core context for the <c>blog</c> schema (runtime CRUD only; DDL is managed by DbUp SQL scripts).
/// </summary>
/// <param name="options">Configured DbContext options.</param>
public sealed class BlogDbContext(DbContextOptions<BlogDbContext> options)
    : ChakraDbContextBase(options, "blog")
{
    /// <summary>Articles stored in <c>blog.articles</c>.</summary>
    public DbSet<Article> Articles => Set<Article>();

    /// <summary>Categories stored in <c>blog.categories</c>.</summary>
    public DbSet<Category> Categories => Set<Category>();

    /// <summary>Series stored in <c>blog.series</c>.</summary>
    public DbSet<Series> Series => Set<Series>();

    /// <summary>Key-value counters stored in <c>blog.system_stats</c>.</summary>
    public DbSet<SystemStat> SystemStats => Set<SystemStat>();

    /// <inheritdoc />
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Category>(b =>
        {
            b.ToTable("categories");
            b.Property(x => x.Name).HasMaxLength(50);
            b.Property(x => x.Description).HasMaxLength(200);
            b.Property(x => x.Icon).HasMaxLength(50);
        });

        modelBuilder.Entity<Series>(b =>
        {
            b.ToTable("series");
            b.Property(x => x.Name).HasMaxLength(100);
            b.Property(x => x.Description).HasMaxLength(500);
            b.Property(x => x.CoverUrl).HasMaxLength(500);
            b.Property(x => x.Theme).HasMaxLength(50);
            b.Property(x => x.Author).HasMaxLength(100);
        });

        modelBuilder.Entity<Article>(b =>
        {
            b.ToTable("articles");
            b.Property(x => x.Title).HasMaxLength(200);
            b.Property(x => x.Summary).HasMaxLength(500);
            b.Property(x => x.Author).HasMaxLength(100);
            b.Property(x => x.CoverColor).HasMaxLength(50);
            b.Property(x => x.CoverUrl).HasMaxLength(500);
            b.Property(x => x.SourceLink).HasMaxLength(500);
            b.Property(x => x.Status).HasConversion<int>();
        });

        modelBuilder.Entity<SystemStat>(b =>
        {
            b.ToTable("system_stats");
            b.HasKey(x => x.Key);
            b.Property(x => x.Key).HasMaxLength(50);
        });
    }
}
