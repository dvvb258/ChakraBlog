using System.Globalization;
using Chakra.BuildingBlocks.Core.Reporting;
using QuestPDF.Drawing;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Chakra.BuildingBlocks.Reporting;

/// <summary>
/// Renders <see cref="ReportDocument"/> instances into structured A4 PDF documents using QuestPDF.
/// Uses <see cref="LicenseType.Community"/> (free only under $1M USD annual gross revenue; commercial license required above).
/// </summary>
public sealed class QuestPdfReportRenderer : IReportPdfRenderer
{
    private const string BorderColor = "#E2E8F0";
    private const string HeaderBgColor = "#F1F5F9";
    private const string StripeBgColor = "#F8FAFC";
    private const string SummaryBgColor = "#EEF2F7";
    private const string MutedTextColor = "#64748B";
    private const string PrimaryTextColor = "#0F172A";

    private static readonly string[] PreferredCjkFonts =
    [
        "Microsoft YaHei",
        "Microsoft YaHei UI",
        "Noto Sans CJK SC",
        "Noto Sans SC",
        "PingFang SC",
        "SimHei",
        "SimSun",
        "WenQuanYi Micro Hei",
    ];

    private static readonly string[] ResolvedFontFamilies;

    static QuestPdfReportRenderer()
    {
        QuestPDF.Settings.License = LicenseType.Community;
        QuestPDF.Settings.UseSystemFonts = true;

        var available = new HashSet<string>(
            FontManager.GetRegisteredFonts()
                .Concat(FontManager.GetSystemFonts())
                .Select(f => f.FamilyName),
            StringComparer.OrdinalIgnoreCase);

        ResolvedFontFamilies =
        [
            "Lato",
            .. PreferredCjkFonts.Where(available.Contains),
        ];
    }

    /// <inheritdoc />
    public byte[] RenderPdf(ReportDocument document)
    {
        ArgumentNullException.ThrowIfNull(document);

        var definition = document.Definition;
        var columns = definition.Columns;

        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(definition.Orientation == ReportOrientation.Landscape
                    ? PageSizes.A4.Landscape()
                    : PageSizes.A4);
                page.Margin(24);
                page.PageColor(Colors.White);
                page.DefaultTextStyle(style => style
                    .FontSize(8.5f)
                    .FontFamily(ResolvedFontFamilies)
                    .FontColor(PrimaryTextColor));

                page.Header().Column(headerCol =>
                {
                    headerCol.Item().Row(row =>
                    {
                        row.RelativeItem().Column(titleCol =>
                        {
                            titleCol.Item().Text(definition.Title).FontSize(15).Bold().FontColor(PrimaryTextColor);
                            if (!string.IsNullOrWhiteSpace(definition.Subtitle))
                            {
                                titleCol.Item().PaddingTop(2).Text(definition.Subtitle).FontSize(8.5f).FontColor(MutedTextColor);
                            }
                        });

                        row.ConstantItem(210).AlignRight().Column(metaCol =>
                        {
                            metaCol.Item().AlignRight().Text($"Report: {definition.Key}").FontSize(7.5f).FontColor(MutedTextColor);
                            metaCol.Item().AlignRight().Text($"Generated: {document.GeneratedAtUtc.UtcDateTime:yyyy-MM-dd HH:mm:ss} UTC").FontSize(7.5f).FontColor(MutedTextColor);
                        });
                    });

                    if (document.FilterMeta.Count > 0)
                    {
                        headerCol.Item()
                            .PaddingTop(8)
                            .Background(StripeBgColor)
                            .Border(0.75f)
                            .BorderColor(BorderColor)
                            .PaddingHorizontal(8)
                            .PaddingVertical(5)
                            .Text(text =>
                            {
                                for (var i = 0; i < document.FilterMeta.Count; i++)
                                {
                                    var meta = document.FilterMeta[i];
                                    if (i > 0)
                                    {
                                        text.Span("   |   ").FontColor(MutedTextColor);
                                    }

                                    text.Span($"{meta.Label}: ").FontSize(8).FontColor(MutedTextColor);
                                    text.Span(meta.Value).FontSize(8).SemiBold().FontColor(PrimaryTextColor);
                                }
                            });
                    }

                    headerCol.Item().PaddingTop(8).LineHorizontal(1).LineColor(BorderColor);
                });

                page.Content().PaddingTop(8).Column(contentCol =>
                {
                    if (document.SummaryItems.Count > 0)
                    {
                        contentCol.Item().PaddingBottom(8).Row(summaryRow =>
                        {
                            summaryRow.Spacing(8);
                            foreach (var summary in document.SummaryItems)
                            {
                                summaryRow.RelativeItem()
                                    .Background(StripeBgColor)
                                    .Border(0.75f)
                                    .BorderColor(BorderColor)
                                    .PaddingHorizontal(8)
                                    .PaddingVertical(5)
                                    .Column(card =>
                                    {
                                        card.Item().Text(summary.Label).FontSize(7.5f).FontColor(MutedTextColor);
                                        card.Item().PaddingTop(1).Text(summary.Value).FontSize(11).Bold().FontColor(PrimaryTextColor);
                                    });
                            }
                        });
                    }

                    if (document.IsTruncated && document.ExportLimit.HasValue)
                    {
                        contentCol.Item()
                            .PaddingBottom(8)
                            .Background("#FFFBEB")
                            .Border(0.75f)
                            .BorderColor("#FCD34D")
                            .PaddingHorizontal(8)
                            .PaddingVertical(4)
                            .Text($"Output capped at {document.ExportLimit.Value} of {document.TotalRows} matching rows. Narrow your filters to export the complete dataset.")
                            .FontSize(7.5f)
                            .FontColor("#92400E");
                    }

                    contentCol.Item().Table(table =>
                    {
                        table.ColumnsDefinition(cols =>
                        {
                            foreach (var column in columns)
                            {
                                cols.RelativeColumn(Math.Max(1, column.WidthWeight));
                            }
                        });

                        table.Header(header =>
                        {
                            foreach (var column in columns)
                            {
                                var cell = header.Cell()
                                    .Background(HeaderBgColor)
                                    .BorderBottom(1)
                                    .BorderColor("#CBD5E1")
                                    .PaddingVertical(5)
                                    .PaddingHorizontal(5);

                                ApplyAlignment(cell, column.Align)
                                    .Text(column.Title)
                                    .FontSize(8)
                                    .Bold()
                                    .FontColor(PrimaryTextColor);
                            }
                        });

                        if (document.Rows.Count == 0)
                        {
                            table.Cell()
                                .ColumnSpan((uint)Math.Max(1, columns.Count))
                                .BorderBottom(0.5f)
                                .BorderColor(BorderColor)
                                .PaddingVertical(16)
                                .AlignCenter()
                                .Text("No matching records found.")
                                .FontColor(MutedTextColor);
                        }
                        else
                        {
                            for (var rowIndex = 0; rowIndex < document.Rows.Count; rowIndex++)
                            {
                                var row = document.Rows[rowIndex];
                                var background = rowIndex % 2 == 1 ? StripeBgColor : "#FFFFFF";

                                foreach (var column in columns)
                                {
                                    row.TryGetValue(column.Key, out var rawValue);
                                    var displayValue = FormatCellValue(rawValue, column.DataType);

                                    var cell = table.Cell()
                                        .Background(background)
                                        .BorderBottom(0.5f)
                                        .BorderColor(BorderColor)
                                        .PaddingVertical(4)
                                        .PaddingHorizontal(5);

                                    if (column.DataType == ReportColumnType.Badge && displayValue != "—")
                                    {
                                        var (badgeBg, badgeFg) = ResolveBadgeColors(displayValue, definition.BadgeTones);
                                        ApplyAlignment(cell, column.Align)
                                            .Element(badgeHost => badgeHost
                                                .Background(badgeBg)
                                                .PaddingHorizontal(5)
                                                .PaddingVertical(1.5f)
                                                .Text(displayValue)
                                                .FontSize(7.5f)
                                                .SemiBold()
                                                .FontColor(badgeFg));
                                    }
                                    else
                                    {
                                        ApplyAlignment(cell, column.Align)
                                            .Text(displayValue)
                                            .FontSize(8);
                                    }
                                }
                            }
                        }

                        if (document.ColumnTotals.Count > 0)
                        {
                            foreach (var column in columns)
                            {
                                document.ColumnTotals.TryGetValue(column.Key, out var totalValue);

                                var cell = table.Cell()
                                    .Background(SummaryBgColor)
                                    .BorderTop(1)
                                    .BorderBottom(1)
                                    .BorderColor("#94A3B8")
                                    .PaddingVertical(5)
                                    .PaddingHorizontal(5);

                                ApplyAlignment(cell, column.Align)
                                    .Text(totalValue ?? string.Empty)
                                    .FontSize(8)
                                    .Bold()
                                    .FontColor(PrimaryTextColor);
                            }
                        }
                    });
                });

                page.Footer().PaddingTop(8).Column(footerCol =>
                {
                    footerCol.Item().LineHorizontal(0.75f).LineColor(BorderColor);
                    footerCol.Item().PaddingTop(5).Row(row =>
                    {
                        row.RelativeItem().Column(left =>
                        {
                            if (!string.IsNullOrWhiteSpace(definition.FooterNote))
                            {
                                left.Item().Text(definition.FooterNote).FontSize(7.5f).FontColor(MutedTextColor);
                            }

                            var signatureParts = new List<string>();
                            if (!string.IsNullOrWhiteSpace(definition.PreparedByLabel))
                            {
                                signatureParts.Add($"{definition.PreparedByLabel}: ______________");
                            }

                            if (!string.IsNullOrWhiteSpace(definition.ApprovedByLabel))
                            {
                                signatureParts.Add($"{definition.ApprovedByLabel}: ______________");
                            }

                            if (signatureParts.Count > 0)
                            {
                                left.Item().PaddingTop(2).Text(string.Join("     ", signatureParts)).FontSize(7.5f).FontColor(MutedTextColor);
                            }
                        });

                        row.ConstantItem(100).AlignRight().AlignMiddle().Text(text =>
                        {
                            text.DefaultTextStyle(s => s.FontSize(7.5f).FontColor(MutedTextColor));
                            text.Span("Page ");
                            text.CurrentPageNumber();
                            text.Span(" / ");
                            text.TotalPages();
                        });
                    });
                });
            });
        }).GeneratePdf();
    }

    private static IContainer ApplyAlignment(IContainer container, ReportAlign align) => align switch
    {
        ReportAlign.Center => container.AlignCenter(),
        ReportAlign.Right => container.AlignRight(),
        _ => container.AlignLeft(),
    };

    private static string FormatCellValue(string? rawValue, ReportColumnType dataType)
    {
        if (string.IsNullOrEmpty(rawValue))
        {
            return "—";
        }

        if (dataType == ReportColumnType.DateTime
            && DateTimeOffset.TryParse(rawValue, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out var dt))
        {
            return dt.UtcDateTime.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture);
        }

        return rawValue;
    }

    private static (string Background, string Foreground) ResolveBadgeColors(
        string value,
        IReadOnlyDictionary<string, string>? badgeTones)
    {
        var tone = LookupBadgeTone(value, badgeTones);
        return tone switch
        {
            "primary" => ("#E4EFF2", "#0C3D4A"),
            "success" => ("#E7F5E4", "#1F6118"),
            "warning" => ("#FFFAEB", "#B54708"),
            "danger" => ("#FEF3F2", "#B42318"),
            _ => ("#EEF0F4", "#334155"),
        };
    }

    private static string LookupBadgeTone(string value, IReadOnlyDictionary<string, string>? badgeTones)
    {
        if (badgeTones is null || badgeTones.Count == 0)
        {
            return "neutral";
        }

        if (badgeTones.TryGetValue(value, out var direct))
        {
            return direct.Trim().ToLowerInvariant();
        }

        foreach (var (key, tone) in badgeTones)
        {
            if (string.Equals(key, value.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                return tone.Trim().ToLowerInvariant();
            }
        }

        return "neutral";
    }
}
