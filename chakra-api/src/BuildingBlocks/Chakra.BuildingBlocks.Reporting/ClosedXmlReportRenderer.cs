using System.Globalization;
using Chakra.BuildingBlocks.Core.Reporting;
using ClosedXML.Excel;

namespace Chakra.BuildingBlocks.Reporting;

/// <summary>
/// Renders <see cref="ReportDocument"/> instances into formatted Excel (.xlsx) workbooks using ClosedXML (MIT).
/// </summary>
public sealed class ClosedXmlReportRenderer : IReportExcelRenderer
{
    private const string BorderHex = "#E2E8F0";
    private const string HeaderFillHex = "#F1F5F9";
    private const string StripeFillHex = "#F8FAFC";
    private const string SummaryFillHex = "#EEF2F7";
    private const string PrimaryTextHex = "#0F172A";
    private const string MutedTextHex = "#64748B";

    /// <inheritdoc />
    public byte[] RenderExcel(ReportDocument document)
    {
        ArgumentNullException.ThrowIfNull(document);

        var definition = document.Definition;
        var columns = definition.Columns;
        var colCount = Math.Max(1, columns.Count);

        using var workbook = new XLWorkbook();
        var sheetName = SanitizeSheetName(definition.Title);
        var worksheet = workbook.Worksheets.Add(sheetName);

        worksheet.Style.Font.FontName = "Microsoft YaHei";
        worksheet.Style.Font.FontSize = 10;
        worksheet.Style.Font.FontColor = XLColor.FromHtml(PrimaryTextHex);

        var rowIdx = 1;

        // 1. Report Title
        var titleRange = worksheet.Range(rowIdx, 1, rowIdx, colCount);
        titleRange.Merge();
        titleRange.Value = NeutralizeFormula(definition.Title);
        titleRange.Style.Font.Bold = true;
        titleRange.Style.Font.FontSize = 14;
        titleRange.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        worksheet.Row(rowIdx).Height = 26;
        rowIdx++;

        // 2. Subtitle + Generated Timestamp
        var subtitleText = string.IsNullOrWhiteSpace(definition.Subtitle)
            ? $"Report: {definition.Key}   |   Generated: {document.GeneratedAtUtc.UtcDateTime:yyyy-MM-dd HH:mm:ss} UTC"
            : $"{definition.Subtitle}   |   Generated: {document.GeneratedAtUtc.UtcDateTime:yyyy-MM-dd HH:mm:ss} UTC";
        var subtitleRange = worksheet.Range(rowIdx, 1, rowIdx, colCount);
        subtitleRange.Merge();
        subtitleRange.Value = NeutralizeFormula(subtitleText);
        subtitleRange.Style.Font.FontSize = 9;
        subtitleRange.Style.Font.FontColor = XLColor.FromHtml(MutedTextHex);
        worksheet.Row(rowIdx).Height = 18;
        rowIdx++;

        // 3. Active Filter Metadata
        if (document.FilterMeta.Count > 0)
        {
            var metaText = string.Join("   |   ", document.FilterMeta.Select(m => $"{m.Label}: {m.Value}"));
            var metaRange = worksheet.Range(rowIdx, 1, rowIdx, colCount);
            metaRange.Merge();
            metaRange.Value = NeutralizeFormula(metaText);
            metaRange.Style.Font.FontSize = 9;
            metaRange.Style.Fill.BackgroundColor = XLColor.FromHtml(StripeFillHex);
            metaRange.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
            metaRange.Style.Border.OutsideBorderColor = XLColor.FromHtml(BorderHex);
            metaRange.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
            worksheet.Row(rowIdx).Height = 20;
            rowIdx++;
        }

        // 4. Summary KPI Line
        if (document.SummaryItems.Count > 0)
        {
            var summaryText = string.Join("   |   ", document.SummaryItems.Select(s => $"{s.Label}: {s.Value}"));
            var summaryRange = worksheet.Range(rowIdx, 1, rowIdx, colCount);
            summaryRange.Merge();
            summaryRange.Value = NeutralizeFormula(summaryText);
            summaryRange.Style.Font.Bold = true;
            summaryRange.Style.Font.FontSize = 9.5;
            summaryRange.Style.Fill.BackgroundColor = XLColor.FromHtml(StripeFillHex);
            summaryRange.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
            summaryRange.Style.Border.OutsideBorderColor = XLColor.FromHtml(BorderHex);
            summaryRange.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
            worksheet.Row(rowIdx).Height = 20;
            rowIdx++;
        }

        // Blank separator row before table
        rowIdx++;

        // 5. Table Header
        var headerRowIdx = rowIdx;
        worksheet.Row(headerRowIdx).Height = 22;
        for (var colIdx = 0; colIdx < columns.Count; colIdx++)
        {
            var column = columns[colIdx];
            var cell = worksheet.Cell(headerRowIdx, colIdx + 1);
            cell.Value = NeutralizeFormula(column.Title);
            cell.Style.Font.Bold = true;
            cell.Style.Font.FontSize = 9.5;
            cell.Style.Fill.BackgroundColor = XLColor.FromHtml(HeaderFillHex);
            cell.Style.Alignment.Horizontal = MapHorizontalAlignment(column.Align);
            cell.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
            cell.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
            cell.Style.Border.OutsideBorderColor = XLColor.FromHtml("#CBD5E1");
        }

        rowIdx++;

        // 6. Detail Rows
        if (document.Rows.Count == 0)
        {
            var emptyRange = worksheet.Range(rowIdx, 1, rowIdx, colCount);
            emptyRange.Merge();
            emptyRange.Value = "No matching records found.";
            emptyRange.Style.Font.FontColor = XLColor.FromHtml(MutedTextHex);
            emptyRange.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            emptyRange.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
            emptyRange.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
            emptyRange.Style.Border.OutsideBorderColor = XLColor.FromHtml(BorderHex);
            worksheet.Row(rowIdx).Height = 22;
            rowIdx++;
        }
        else
        {
            for (var i = 0; i < document.Rows.Count; i++)
            {
                var dataRow = document.Rows[i];
                var fillHex = i % 2 == 1 ? StripeFillHex : "#FFFFFF";
                worksheet.Row(rowIdx).Height = 20;

                for (var colIdx = 0; colIdx < columns.Count; colIdx++)
                {
                    var column = columns[colIdx];
                    dataRow.TryGetValue(column.Key, out var rawValue);
                    var display = string.IsNullOrEmpty(rawValue) ? "—" : rawValue;

                    var cell = worksheet.Cell(rowIdx, colIdx + 1);
                    if (column.DataType == ReportColumnType.Number
                        && decimal.TryParse(display, NumberStyles.Any, CultureInfo.InvariantCulture, out var num))
                    {
                        cell.Value = num;
                    }
                    else
                    {
                        cell.Value = NeutralizeFormula(display);
                    }

                    cell.Style.Font.FontSize = 9.5;
                    cell.Style.Font.Bold = column.DataType == ReportColumnType.Badge;
                    cell.Style.Fill.BackgroundColor = XLColor.FromHtml(fillHex);
                    cell.Style.Alignment.Horizontal = MapHorizontalAlignment(column.Align);
                    cell.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
                    cell.Style.Alignment.WrapText = true;
                    cell.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
                    cell.Style.Border.OutsideBorderColor = XLColor.FromHtml(BorderHex);
                }

                rowIdx++;
            }
        }

        // 7. Column Totals Footer Row
        if (document.ColumnTotals.Count > 0)
        {
            worksheet.Row(rowIdx).Height = 22;
            for (var colIdx = 0; colIdx < columns.Count; colIdx++)
            {
                var column = columns[colIdx];
                document.ColumnTotals.TryGetValue(column.Key, out var totalValue);

                var cell = worksheet.Cell(rowIdx, colIdx + 1);
                if (column.DataType == ReportColumnType.Number
                    && decimal.TryParse(totalValue, NumberStyles.Any, CultureInfo.InvariantCulture, out var totalNum))
                {
                    cell.Value = totalNum;
                }
                else
                {
                    cell.Value = NeutralizeFormula(totalValue ?? string.Empty);
                }

                cell.Style.Font.Bold = true;
                cell.Style.Font.FontSize = 9.5;
                cell.Style.Fill.BackgroundColor = XLColor.FromHtml(SummaryFillHex);
                cell.Style.Alignment.Horizontal = MapHorizontalAlignment(column.Align);
                cell.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
                cell.Style.Border.TopBorder = XLBorderStyleValues.Thin;
                cell.Style.Border.TopBorderColor = XLColor.FromHtml("#94A3B8");
                cell.Style.Border.BottomBorder = XLBorderStyleValues.Double;
                cell.Style.Border.BottomBorderColor = XLColor.FromHtml("#94A3B8");
                cell.Style.Border.LeftBorder = XLBorderStyleValues.Thin;
                cell.Style.Border.LeftBorderColor = XLColor.FromHtml(BorderHex);
                cell.Style.Border.RightBorder = XLBorderStyleValues.Thin;
                cell.Style.Border.RightBorderColor = XLColor.FromHtml(BorderHex);
            }

            rowIdx++;
        }

        // 8. Footer Note & Signature Line
        if (!string.IsNullOrWhiteSpace(definition.FooterNote)
            || !string.IsNullOrWhiteSpace(definition.PreparedByLabel)
            || !string.IsNullOrWhiteSpace(definition.ApprovedByLabel))
        {
            rowIdx++;
            if (!string.IsNullOrWhiteSpace(definition.FooterNote))
            {
                var noteRange = worksheet.Range(rowIdx, 1, rowIdx, colCount);
                noteRange.Merge();
                noteRange.Value = NeutralizeFormula(definition.FooterNote);
                noteRange.Style.Font.FontSize = 8.5;
                noteRange.Style.Font.FontColor = XLColor.FromHtml(MutedTextHex);
                rowIdx++;
            }

            var signatures = new List<string>();
            if (!string.IsNullOrWhiteSpace(definition.PreparedByLabel))
            {
                signatures.Add($"{definition.PreparedByLabel}: ______________");
            }

            if (!string.IsNullOrWhiteSpace(definition.ApprovedByLabel))
            {
                signatures.Add($"{definition.ApprovedByLabel}: ______________");
            }

            if (signatures.Count > 0)
            {
                var sigRange = worksheet.Range(rowIdx, 1, rowIdx, colCount);
                sigRange.Merge();
                sigRange.Value = NeutralizeFormula(string.Join("       ", signatures));
                sigRange.Style.Font.FontSize = 8.5;
                sigRange.Style.Font.FontColor = XLColor.FromHtml(MutedTextHex);
            }
        }

        // 9. Proportional Column Widths, Freeze Header & Print Setup
        var totalWeight = Math.Max(1, columns.Sum(c => Math.Max(1, c.WidthWeight)));
        const double totalPageChars = 140d;

        for (var colIdx = 0; colIdx < columns.Count; colIdx++)
        {
            var col = columns[colIdx];
            var proportional = (Math.Max(1, col.WidthWeight) / (double)totalWeight) * totalPageChars;
            var maxContentLen = document.Rows
                .Select(r => r.TryGetValue(col.Key, out var val) && val is not null ? val.Length : 0)
                .DefaultIfEmpty(0)
                .Max();

            var targetWidth = Math.Clamp(Math.Max(proportional, Math.Max(col.Title.Length + 4, maxContentLen + 4)), 12d, 48d);
            worksheet.Column(colIdx + 1).Width = targetWidth;
        }

        worksheet.SheetView.FreezeRows(headerRowIdx);
        worksheet.PageSetup.PaperSize = XLPaperSize.A4Paper;
        worksheet.PageSetup.PageOrientation = definition.Orientation == ReportOrientation.Landscape
            ? XLPageOrientation.Landscape
            : XLPageOrientation.Portrait;
        worksheet.PageSetup.FitToPages(1, 0);
        worksheet.PageSetup.SetRowsToRepeatAtTop(headerRowIdx, headerRowIdx);

        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    private static string NeutralizeFormula(string value)
    {
        if (string.IsNullOrEmpty(value))
        {
            return value;
        }

        // Guard against spreadsheet formula injection when text begins with formula trigger characters.
        return value[0] is '=' or '+' or '-' or '@' or '\t' or '\r' ? "'" + value : value;
    }

    private static XLAlignmentHorizontalValues MapHorizontalAlignment(ReportAlign align) => align switch
    {
        ReportAlign.Center => XLAlignmentHorizontalValues.Center,
        ReportAlign.Right => XLAlignmentHorizontalValues.Right,
        _ => XLAlignmentHorizontalValues.Left,
    };

    private static string SanitizeSheetName(string title)
    {
        var invalid = new HashSet<char>([':', '\\', '/', '?', '*', '[', ']']);
        var cleaned = new string(title.Where(c => !invalid.Contains(c)).ToArray()).Trim();
        if (string.IsNullOrEmpty(cleaned))
        {
            return "Report";
        }

        return cleaned.Length <= 31 ? cleaned : cleaned[..31];
    }
}
