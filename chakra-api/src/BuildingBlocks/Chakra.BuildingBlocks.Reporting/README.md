# Chakra.BuildingBlocks.Reporting (Optional)

Optional report rendering package providing PDF (`QuestPdfReportRenderer`) and Excel (`ClosedXmlReportRenderer`) implementations for `IReportPdfRenderer` and `IReportExcelRenderer` defined in `Chakra.BuildingBlocks.Core`.

## License Notice

| Dependency | License | Commercial Threshold |
| --- | --- | --- |
| **ClosedXML** | MIT | None |
| **QuestPDF** | QuestPDF Community License (not MIT/Apache-2.0) | Free only below **\$1,000,000 USD** annual gross revenue. Above that threshold, purchase a commercial license from QuestPDF or remove this project reference and register an alternative `IReportPdfRenderer`. |

## Deployment Note

On Linux/Alpine containers, install `icu-libs`, `fontconfig`, and a CJK font (for example `font-noto-cjk`) so Chinese characters render properly in generated PDFs.
