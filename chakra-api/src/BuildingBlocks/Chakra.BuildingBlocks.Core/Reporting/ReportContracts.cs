namespace Chakra.BuildingBlocks.Core.Reporting;

/// <summary>
/// Page orientation for HTML A4 preview and PDF rendering.
/// </summary>
public enum ReportOrientation
{
    /// <summary>Portrait A4 page orientation.</summary>
    Portrait = 1,

    /// <summary>Landscape A4 page orientation.</summary>
    Landscape = 2,
}

/// <summary>
/// Horizontal cell alignment shared across HTML and PDF renderers.
/// </summary>
public enum ReportAlign
{
    /// <summary>Left-aligned cell content.</summary>
    Left = 1,

    /// <summary>Center-aligned cell content.</summary>
    Center = 2,

    /// <summary>Right-aligned cell content.</summary>
    Right = 3,
}

/// <summary>
/// Semantic column rendering hint for HTML and PDF renderers.
/// </summary>
public enum ReportColumnType
{
    /// <summary>Plain text content.</summary>
    Text = 1,

    /// <summary>Numeric or tabular metric content.</summary>
    Number = 2,

    /// <summary>Timestamp or date content.</summary>
    DateTime = 3,

    /// <summary>Status or tier badge content.</summary>
    Badge = 4,
}

/// <summary>
/// Declarative column schema within a <see cref="ReportDefinition"/>.
/// </summary>
/// <param name="Key">Field key matching row dictionary keys.</param>
/// <param name="Title">Header caption.</param>
/// <param name="WidthWeight">Relative column width weight used proportionally across HTML and PDF.</param>
/// <param name="Align">Horizontal text alignment.</param>
/// <param name="DataType">Semantic rendering type.</param>
public sealed record ReportColumnDefinition(
    string Key,
    string Title,
    int WidthWeight = 10,
    ReportAlign Align = ReportAlign.Left,
    ReportColumnType DataType = ReportColumnType.Text);

/// <summary>
/// Key-value metadata item displayed in the report header filter bar.
/// </summary>
/// <param name="Label">Metadata label.</param>
/// <param name="Value">Formatted display value.</param>
public sealed record ReportMetaItem(string Label, string Value);

/// <summary>
/// Summary KPI card displayed above the report detail table.
/// </summary>
/// <param name="Label">Summary metric label.</param>
/// <param name="Value">Formatted summary metric value.</param>
public sealed record ReportSummaryItem(string Label, string Value);

/// <summary>
/// Single-source-of-truth structural definition for a tabular report.
/// </summary>
/// <param name="Key">Unique report identifier (for example <c>system.users</c>).</param>
/// <param name="Title">Primary report title.</param>
/// <param name="Subtitle">Optional subtitle or module description.</param>
/// <param name="Orientation">Preferred A4 print orientation.</param>
/// <param name="Columns">Ordered column definitions.</param>
/// <param name="FooterNote">Optional footer disclaimer or note.</param>
/// <param name="PreparedByLabel">Optional preparer signature label.</param>
/// <param name="ApprovedByLabel">Optional reviewer signature label.</param>
/// <param name="BadgeTones">Optional mapping from badge display text to semantic tone (<c>primary</c>, <c>success</c>, <c>warning</c>, <c>danger</c>, <c>neutral</c>).</param>
public sealed record ReportDefinition(
    string Key,
    string Title,
    string? Subtitle,
    ReportOrientation Orientation,
    IReadOnlyList<ReportColumnDefinition> Columns,
    string? FooterNote = null,
    string? PreparedByLabel = "Prepared By",
    string? ApprovedByLabel = "Reviewed By",
    IReadOnlyDictionary<string, string>? BadgeTones = null);

/// <summary>
/// Complete materialized report payload shared by HTML preview and backend PDF rendering.
/// </summary>
public sealed record ReportDocument
{
    /// <summary>Structural layout definition.</summary>
    public required ReportDefinition Definition { get; init; }

    /// <summary>Active filter parameters echoed in the report header.</summary>
    public IReadOnlyList<ReportMetaItem> FilterMeta { get; init; } = [];

    /// <summary>Aggregate KPI summary items rendered above the detail table.</summary>
    public IReadOnlyList<ReportSummaryItem> SummaryItems { get; init; } = [];

    /// <summary>Pre-formatted cell rows keyed by <see cref="ReportColumnDefinition.Key"/>.</summary>
    public IReadOnlyList<IReadOnlyDictionary<string, string?>> Rows { get; init; } = [];

    /// <summary>Footer summary row values keyed by <see cref="ReportColumnDefinition.Key"/>.</summary>
    public IReadOnlyDictionary<string, string> ColumnTotals { get; init; } = new Dictionary<string, string>();

    /// <summary>Total matching rows across all pages.</summary>
    public long TotalRows { get; init; }

    /// <summary>1-based current page index.</summary>
    public int PageIndex { get; init; } = 1;

    /// <summary>Page size used when building <see cref="Rows"/>.</summary>
    public int PageSize { get; init; } = 50;

    /// <summary>True when an export or full-preview query capped rows below <see cref="TotalRows"/>.</summary>
    public bool IsTruncated { get; init; }

    /// <summary>Maximum row count applied when exporting or running a full preview.</summary>
    public int? ExportLimit { get; init; }

    /// <summary>UTC timestamp when the report was generated.</summary>
    public DateTimeOffset GeneratedAtUtc { get; init; }
}

/// <summary>
/// Normalized request parameters passed to an <see cref="IReportProvider"/>.
/// </summary>
/// <param name="Filters">Raw query-string filter values.</param>
/// <param name="PageIndex">1-based page index.</param>
/// <param name="PageSize">Requested page size.</param>
/// <param name="ForExport">True when rendering full-dataset exports such as PDF.</param>
public sealed record ReportRequest(
    IReadOnlyDictionary<string, string?> Filters,
    int PageIndex = 1,
    int PageSize = 50,
    bool ForExport = false);

/// <summary>
/// Module-owned report data source registered in DI and discovered by the unified reporting endpoint.
/// </summary>
public interface IReportProvider
{
    /// <summary>Unique report key used in <c>/api/reports/{reportKey}/...</c>.</summary>
    string ReportKey { get; }

    /// <summary>Optional RBAC permission required to view or export this report.</summary>
    string? RequiredPermission { get; }

    /// <summary>Builds the formatted <see cref="ReportDocument"/> for preview or export.</summary>
    /// <param name="request">Normalized report request.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>Materialized report document.</returns>
    Task<ReportDocument> BuildAsync(ReportRequest request, CancellationToken cancellationToken);
}

/// <summary>
/// Renders a materialized <see cref="ReportDocument"/> into a PDF binary payload.
/// </summary>
public interface IReportPdfRenderer
{
    /// <summary>Generates a PDF byte array from a report document.</summary>
    /// <param name="document">Materialized report document.</param>
    /// <returns>PDF file bytes.</returns>
    byte[] RenderPdf(ReportDocument document);
}

/// <summary>
/// Renders a materialized <see cref="ReportDocument"/> into an Excel (.xlsx) workbook payload.
/// </summary>
public interface IReportExcelRenderer
{
    /// <summary>Generates an Excel (.xlsx) byte array from a report document.</summary>
    /// <param name="document">Materialized report document.</param>
    /// <returns>Excel workbook bytes.</returns>
    byte[] RenderExcel(ReportDocument document);
}
