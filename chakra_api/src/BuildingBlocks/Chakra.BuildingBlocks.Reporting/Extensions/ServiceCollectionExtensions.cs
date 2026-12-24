using Chakra.BuildingBlocks.Core.Reporting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Chakra.BuildingBlocks.Reporting.Extensions;

/// <summary>
/// Dependency injection extensions for optional PDF (QuestPDF) and Excel (ClosedXML) report renderers.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Registers <see cref="IReportPdfRenderer"/> (QuestPDF) and <see cref="IReportExcelRenderer"/> (ClosedXML).
    /// Note: QuestPDF uses the Community License (free under $1M USD annual gross revenue; commercial license required above).
    /// </summary>
    /// <param name="services">Service collection.</param>
    /// <returns>The updated service collection.</returns>
    public static IServiceCollection AddBuildingBlocksReporting(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);

        services.TryAddSingleton<IReportPdfRenderer, QuestPdfReportRenderer>();
        services.TryAddSingleton<IReportExcelRenderer, ClosedXmlReportRenderer>();

        return services;
    }
}
