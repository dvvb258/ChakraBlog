using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Core.Constants;
using Chakra.BuildingBlocks.Core.Reporting;
using Chakra.BuildingBlocks.Web.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Chakra.ApiHost.Controllers;

/// <summary>
/// Unified generic report preview, PDF export, and Excel export endpoints.
/// Resolves module-registered <see cref="IReportProvider"/> instances by report key.
/// </summary>
[Authorize]
[Route("api/reports")]
public sealed class ReportsController(
    IEnumerable<IReportProvider> providers,
    IReportPdfRenderer pdfRenderer,
    IReportExcelRenderer excelRenderer,
    IPermissionChecker permissionChecker,
    ICurrentUser currentUser,
    TimeProvider timeProvider) : BaseApiController
{
    private const string ExcelContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private const int MaxPreviewPageSize = 200;

    /// <summary>
    /// Returns the report layout definition, summary metrics, and paginated rows for HTML preview.
    /// </summary>
    /// <param name="reportKey">Registered report key (for example <c>system.users</c>).</param>
    /// <param name="pageIndex">1-based page index.</param>
    /// <param name="pageSize">Page size for paginated screen view.</param>
    /// <param name="all">When true, loads the full dataset up to the export cap for print preview.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>Materialized report document.</returns>
    [HttpGet("{reportKey}/preview")]
    public async Task<IActionResult> Preview(
        [FromRoute] string reportKey,
        [FromQuery] int pageIndex = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] bool all = false,
        CancellationToken cancellationToken = default)
    {
        if (pageIndex < 1)
        {
            return FromResult(Result.Failure("REPORT.INVALID_PAGINATION", "pageIndex must be at least 1."));
        }

        if (!all && pageSize is < 1 or > MaxPreviewPageSize)
        {
            return FromResult(Result.Failure("REPORT.INVALID_PAGINATION", $"pageSize must be between 1 and {MaxPreviewPageSize}."));
        }

        var (provider, errorResult) = await ResolveAuthorizedProviderAsync(reportKey, cancellationToken);
        if (errorResult is not null)
        {
            return errorResult;
        }

        var request = new ReportRequest(
            ExtractFilters(),
            all ? 1 : pageIndex,
            all ? MaxPreviewPageSize : pageSize,
            ForExport: all);
        var document = await provider!.BuildAsync(request, cancellationToken);
        return FromResult(Result.Success(document));
    }

    /// <summary>
    /// Renders and downloads the full filtered report as a PDF document via QuestPDF.
    /// </summary>
    /// <param name="reportKey">Registered report key (for example <c>system.users</c>).</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>PDF file stream.</returns>
    [HttpGet("{reportKey}/pdf")]
    public Task<IActionResult> ExportPdf(
        [FromRoute] string reportKey,
        CancellationToken cancellationToken = default)
        => ExportFileAsync(
            reportKey,
            "application/pdf",
            "pdf",
            pdfRenderer.RenderPdf,
            cancellationToken);

    /// <summary>
    /// Renders and downloads the full filtered report as a formatted Excel (.xlsx) workbook via ClosedXML.
    /// </summary>
    /// <param name="reportKey">Registered report key (for example <c>system.users</c>).</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>Excel file stream.</returns>
    [HttpGet("{reportKey}/excel")]
    public Task<IActionResult> ExportExcel(
        [FromRoute] string reportKey,
        CancellationToken cancellationToken = default)
        => ExportFileAsync(
            reportKey,
            ExcelContentType,
            "xlsx",
            excelRenderer.RenderExcel,
            cancellationToken);

    private async Task<IActionResult> ExportFileAsync(
        string reportKey,
        string contentType,
        string extension,
        Func<ReportDocument, byte[]> render,
        CancellationToken cancellationToken)
    {
        var (provider, errorResult) = await ResolveAuthorizedProviderAsync(reportKey, cancellationToken);
        if (errorResult is not null)
        {
            return errorResult;
        }

        var request = new ReportRequest(ExtractFilters(), PageIndex: 1, PageSize: 5000, ForExport: true);
        var document = await provider!.BuildAsync(request, cancellationToken);
        var bytes = render(document);

        var fileSlug = reportKey.Replace('.', '-');
        var fileName = $"{fileSlug}-{timeProvider.GetUtcNow():yyyyMMddHHmmss}.{extension}";
        return File(bytes, contentType, fileName);
    }

    private async Task<(IReportProvider? Provider, IActionResult? ErrorResult)> ResolveAuthorizedProviderAsync(
        string reportKey,
        CancellationToken cancellationToken)
    {
        var provider = providers.FirstOrDefault(p => string.Equals(p.ReportKey, reportKey, StringComparison.OrdinalIgnoreCase));
        if (provider is null)
        {
            return (null, FromResult(Result.NotFound("REPORT.NOT_FOUND", $"Report '{reportKey}' is not registered.")));
        }

        // Fail closed when a report provider omits RequiredPermission.
        if (string.IsNullOrWhiteSpace(provider.RequiredPermission))
        {
            return (null, FromResult(Result.Forbidden("REPORT.FORBIDDEN", "Report provider does not declare a required permission.")));
        }

        if (!currentUser.IsAuthenticated || currentUser.UserId <= 0)
        {
            return (null, FromResult(Result.Forbidden("REPORT.FORBIDDEN", $"Missing required permission '{provider.RequiredPermission}' for this report.")));
        }

        var granted = await permissionChecker.GetUserPermissionsAsync(currentUser.UserId, cancellationToken);
        if (!granted.Contains(PermissionMetadata.SuperAdminWildcard) && !granted.Contains(provider.RequiredPermission))
        {
            return (null, FromResult(Result.Forbidden("REPORT.FORBIDDEN", $"Missing required permission '{provider.RequiredPermission}' for this report.")));
        }

        return (provider, null);
    }

    private IReadOnlyDictionary<string, string?> ExtractFilters()
    {
        var filters = new Dictionary<string, string?>(StringComparer.OrdinalIgnoreCase);
        foreach (var (key, values) in Request.Query)
        {
            if (string.Equals(key, "pageIndex", StringComparison.OrdinalIgnoreCase)
                || string.Equals(key, "pageSize", StringComparison.OrdinalIgnoreCase)
                || string.Equals(key, "all", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            filters[key] = values.FirstOrDefault();
        }

        return filters;
    }
}
