using System.ComponentModel.DataAnnotations;

namespace Chakra.BuildingBlocks.Infrastructure.Storage;

/// <summary>
/// Configuration options for file storage providers.
/// </summary>
public sealed class StorageOptions
{
    /// <summary>
    /// Configuration section name.
    /// </summary>
    public const string SectionName = "Storage";

    /// <summary>
    /// Root folder for local disk storage (relative to host content root or absolute path).
    /// </summary>
    [Required]
    public string LocalBasePath { get; set; } = "uploads";

    /// <summary>
    /// Maximum allowed file size in bytes (default 10 MB).
    /// </summary>
    [Range(1024, 104857600)]
    public long MaxFileSizeBytes { get; set; } = 10 * 1024 * 1024;

    /// <summary>
    /// Allowed lowercase file extensions (with leading dot). Excludes active/scriptable types such as <c>.html</c>, <c>.svg</c>, and <c>.js</c> by default.
    /// </summary>
    public string[] AllowedExtensions { get; set; } =
    [
        ".jpg",
        ".jpeg",
        ".png",
        ".gif",
        ".webp",
        ".pdf",
        ".txt",
        ".csv",
        ".doc",
        ".docx",
        ".xls",
        ".xlsx",
        ".zip",
    ];

    /// <summary>
    /// Allowed MIME media types matching safe upload formats.
    /// </summary>
    public string[] AllowedContentTypes { get; set; } =
    [
        "image/jpeg",
        "image/png",
        "image/gif",
        "image/webp",
        "application/pdf",
        "text/plain",
        "text/csv",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/zip",
    ];
}
