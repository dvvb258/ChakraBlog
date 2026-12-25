using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Reporting;
using Chakra.BuildingBlocks.Infrastructure.Data;
using Chakra.Modules.System.Domain.Constants;
using Dapper;

namespace Chakra.Modules.System.Application.Users;

/// <summary>
/// Provides the <c>system.users</c> detail and summary report backed by PostgreSQL via Dapper.
/// </summary>
public sealed class UsersReportProvider(
    IDbConnectionFactory connectionFactory,
    ICurrentUser currentUser,
    TimeProvider timeProvider) : IReportProvider
{
    private const int MaxExportRows = 5000;

    private static readonly ReportDefinition Definition = new(
        Key: "system.users",
        Title: "System User Directory & Status Report",
        Subtitle: "System Module · Account Ledger & RBAC Role Summary",
        Orientation: ReportOrientation.Landscape,
        Columns:
        [
            new("id", "ID", WidthWeight: 7, Align: ReportAlign.Right, DataType: ReportColumnType.Number),
            new("username", "Username", WidthWeight: 14, Align: ReportAlign.Left),
            new("nickname", "Nickname", WidthWeight: 15, Align: ReportAlign.Left),
            new("email", "Email", WidthWeight: 21, Align: ReportAlign.Left),
            new("roles", "Assigned Roles", WidthWeight: 17, Align: ReportAlign.Left),
            new("tier", "Tier", WidthWeight: 12, Align: ReportAlign.Center, DataType: ReportColumnType.Badge),
            new("status", "Status", WidthWeight: 16, Align: ReportAlign.Center, DataType: ReportColumnType.Badge),
            new("createdAt", "Created At (UTC)", WidthWeight: 16, Align: ReportAlign.Left, DataType: ReportColumnType.DateTime),
        ],
        FooterNote: "Generated from ChakraCore System Module. Soft-deleted accounts are excluded.",
        PreparedByLabel: "Prepared By",
        ApprovedByLabel: "Reviewed By",
        BadgeTones: new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["Super Admin"] = "primary",
            ["Standard"] = "neutral",
            ["Active"] = "success",
            ["Disabled"] = "danger",
        });

    /// <inheritdoc />
    public string ReportKey => Definition.Key;

    /// <inheritdoc />
    public string? RequiredPermission => SystemPermissions.UserView;

    /// <inheritdoc />
    public async Task<ReportDocument> BuildAsync(ReportRequest request, CancellationToken cancellationToken)
    {
        request.Filters.TryGetValue("keyword", out var keyword);
        request.Filters.TryGetValue("isActive", out var isActiveRaw);

        bool? isActiveFilter = bool.TryParse(isActiveRaw, out var parsedActive) ? parsedActive : null;

        var parameters = new DynamicParameters();
        var conditions = new List<string> { "is_del = false" };

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            conditions.Add("(username ILIKE @keyword ESCAPE '\\' OR nickname ILIKE @keyword ESCAPE '\\' OR email ILIKE @keyword ESCAPE '\\')");
            parameters.Add("keyword", SqlLikeHelper.WrapContainsPattern(keyword));
        }

        if (isActiveFilter.HasValue)
        {
            conditions.Add("is_active = @isActive");
            parameters.Add("isActive", isActiveFilter.Value);
        }

        var pageIndex = Math.Max(1, request.PageIndex);
        var pageSize = request.ForExport ? MaxExportRows : Math.Clamp(request.PageSize, 1, 200);
        var offset = request.ForExport ? 0L : (long)(pageIndex - 1) * pageSize;

        parameters.Add("limit", pageSize);
        parameters.Add("offset", offset);

        var whereClause = $"WHERE {string.Join(" AND ", conditions)}";
        var sql = $"""
            SELECT
                COUNT(1) AS total_count,
                COUNT(1) FILTER (WHERE is_active) AS active_count,
                COUNT(1) FILTER (WHERE NOT is_active) AS disabled_count,
                COUNT(1) FILTER (WHERE is_super_admin) AS super_admin_count
            FROM system.users
            {whereClause};

            SELECT id, username, nickname, email, is_active, is_super_admin, created_at
            FROM system.users
            {whereClause}
            ORDER BY id DESC
            LIMIT @limit OFFSET @offset;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        await using var multi = await connection.QueryMultipleAsync(
            new CommandDefinition(sql, parameters, cancellationToken: cancellationToken));

        var stats = await multi.ReadSingleAsync<UserReportStatsRow>();
        var userRows = (await multi.ReadAsync<UserReportRow>()).ToList();

        var rolesByUser = new Dictionary<long, List<string>>();
        if (userRows.Count > 0)
        {
            var userIds = userRows.Select(x => x.Id).ToArray();
            var roleRows = await connection.QueryAsync<UserRoleCodeRow>(
                new CommandDefinition(
                    """
                    SELECT ur.user_id, r.code AS role_code
                    FROM system.user_roles ur
                    INNER JOIN system.roles r ON ur.role_id = r.id
                    WHERE ur.user_id = ANY(@userIds) AND r.is_del = false
                    ORDER BY r.id;
                    """,
                    new { userIds },
                    cancellationToken: cancellationToken));

            foreach (var roleRow in roleRows)
            {
                if (!rolesByUser.TryGetValue(roleRow.UserId, out var list))
                {
                    list = [];
                    rolesByUser[roleRow.UserId] = list;
                }

                list.Add(roleRow.RoleCode);
            }
        }

        var formattedRows = userRows
            .Select(user =>
            {
                var roles = rolesByUser.TryGetValue(user.Id, out var list) && list.Count > 0
                    ? string.Join(", ", list)
                    : "—";

                return (IReadOnlyDictionary<string, string?>)new Dictionary<string, string?>
                {
                    ["id"] = user.Id.ToString(),
                    ["username"] = $"@{user.Username}",
                    ["nickname"] = user.Nickname,
                    ["email"] = string.IsNullOrWhiteSpace(user.Email) ? "—" : user.Email,
                    ["roles"] = roles,
                    ["tier"] = user.IsSuperAdmin ? "Super Admin" : "Standard",
                    ["status"] = user.IsActive ? "Active" : "Disabled",
                    ["createdAt"] = user.CreatedAt.UtcDateTime.ToString("yyyy-MM-ddTHH:mm:ssZ"),
                };
            })
            .ToList();

        var filterMeta = new List<ReportMetaItem>
        {
            new("Keyword", string.IsNullOrWhiteSpace(keyword) ? "All" : keyword.Trim()),
            new("Status", isActiveFilter switch { true => "Active", false => "Disabled", _ => "All" }),
            new("Operator", string.IsNullOrWhiteSpace(currentUser.Username) ? "System" : currentUser.Username),
        };

        var summaryItems = new List<ReportSummaryItem>
        {
            new("Total Matching Users", stats.TotalCount.ToString()),
            new("Active Accounts", stats.ActiveCount.ToString()),
            new("Disabled Accounts", stats.DisabledCount.ToString()),
            new("Super Administrators", stats.SuperAdminCount.ToString()),
        };

        var columnTotals = new Dictionary<string, string>
        {
            ["username"] = "Summary",
            ["nickname"] = $"{stats.TotalCount} user(s)",
            ["tier"] = $"{stats.SuperAdminCount} super",
            ["status"] = $"{stats.ActiveCount} active / {stats.DisabledCount} disabled",
        };

        return new ReportDocument
        {
            Definition = Definition,
            FilterMeta = filterMeta,
            SummaryItems = summaryItems,
            Rows = formattedRows,
            ColumnTotals = columnTotals,
            TotalRows = stats.TotalCount,
            PageIndex = request.ForExport ? 1 : pageIndex,
            PageSize = pageSize,
            IsTruncated = request.ForExport && stats.TotalCount > MaxExportRows,
            ExportLimit = request.ForExport ? MaxExportRows : null,
            GeneratedAtUtc = timeProvider.GetUtcNow(),
        };
    }

    private sealed record UserReportStatsRow
    {
        public long TotalCount { get; init; }

        public long ActiveCount { get; init; }

        public long DisabledCount { get; init; }

        public long SuperAdminCount { get; init; }
    }

    private sealed record UserReportRow
    {
        public long Id { get; init; }

        public string Username { get; init; } = string.Empty;

        public string Nickname { get; init; } = string.Empty;

        public string? Email { get; init; }

        public bool IsActive { get; init; }

        public bool IsSuperAdmin { get; init; }

        public DateTimeOffset CreatedAt { get; init; }
    }

    private sealed record UserRoleCodeRow
    {
        public long UserId { get; init; }

        public string RoleCode { get; init; } = string.Empty;
    }
}
