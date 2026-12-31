using System.ClientModel;
using System.ServiceModel.Syndication;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using System.Xml;
using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.Modules.Blog.Domain.Entities;
using Chakra.Modules.Blog.Infrastructure.Persistence;
using Dapper;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.AI;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OpenAI;
using ReverseMarkdown;

namespace Chakra.Modules.Blog.Infrastructure.Ai;

/// <summary>
/// Fetches RSS feed items, rewrites one unseen recent article via an OpenAI-compatible model,
/// and persists it directly into <c>blog.articles</c> with a UUIDv7 public identifier.
/// </summary>
public sealed partial class ArticleGenerationService(
    BlogDbContext dbContext,
    IDbConnectionFactory connectionFactory,
    IHttpClientFactory httpClientFactory,
    IOptions<AISettings> aiOptions,
    TimeProvider timeProvider,
    ILogger<ArticleGenerationService> logger)
{
    private const int MaxFetchBytes = 5 * 1024 * 1024;
    private const int MaxRedirects = 3;

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [GeneratedRegex(@"!\[[^\]]*\]\([^)]*\)")]
    private static partial Regex MarkdownImageRegex();

    /// <summary>
    /// Attempts to generate and persist one article. Returns <c>true</c> if a new article was saved.
    /// </summary>
    public async Task<bool> GenerateOneAsync(CancellationToken cancellationToken = default)
    {
        var settings = aiOptions.Value;
        if (!settings.IsConfigured)
        {
            logger.LogWarning("AI settings are incomplete; skipping article generation.");
            return false;
        }

        var httpClient = httpClientFactory.CreateClient("blog-article-fetcher");
        var rssSources = settings.RssSources.Count > 0
            ? settings.RssSources
            : ["https://devblogs.microsoft.com/dotnet/feed/"];

        var allItems = (await Task.WhenAll(rssSources.Select(url => FetchFeedItemsAsync(httpClient, url, cancellationToken))))
            .SelectMany(x => x)
            .ToList();

        if (allItems.Count == 0)
        {
            return false;
        }

        var cutoff = timeProvider.GetUtcNow().AddMonths(-2);
        var candidates = allItems
            .Where(x => x.PublishDate >= cutoff)
            .OrderBy(_ => Random.Shared.Next())
            .ToList();

        if (candidates.Count == 0)
        {
            return false;
        }

        FeedItem? selected = null;
        await using (var conn = connectionFactory.CreateConnection())
        {
            await conn.OpenAsync(cancellationToken);
            foreach (var candidate in candidates)
            {
                // Check all rows including soft-deleted ones so deleted AI articles are never re-imported.
                var exists = await conn.ExecuteScalarAsync<bool>(
                    new CommandDefinition(
                        "SELECT EXISTS (SELECT 1 FROM blog.articles WHERE source_link = @link);",
                        new { link = Truncate(candidate.Link, 500) },
                        cancellationToken: cancellationToken));

                if (!exists)
                {
                    selected = candidate;
                    break;
                }
            }
        }

        if (selected is null)
        {
            return false;
        }

        var html = !string.IsNullOrWhiteSpace(selected.EmbeddedHtml)
            ? selected.EmbeddedHtml
            : await TryFetchSourceHtmlAsync(httpClient, selected.Link, cancellationToken);

        if (string.IsNullOrWhiteSpace(html))
        {
            return false;
        }

        var converter = new Converter();
        var sourceMarkdown = MarkdownImageRegex().Replace(converter.Convert(html), string.Empty);
        if (string.IsNullOrWhiteSpace(sourceMarkdown))
        {
            return false;
        }

        var chatClient = CreateChatClient(settings);
        var generatedContent = await GenerateContentAsync(chatClient, sourceMarkdown, selected.Link, cancellationToken);
        if (string.IsNullOrWhiteSpace(generatedContent))
        {
            return false;
        }

        var categories = await LoadCategoriesAsync(cancellationToken);
        var series = await LoadSeriesAsync(cancellationToken);
        var meta = await ExtractMetadataAsync(chatClient, generatedContent, categories, series, cancellationToken);

        var title = Truncate(
            !string.IsNullOrWhiteSpace(meta?.Title) ? meta.Title.Trim() : selected.Title.Trim(),
            200);
        if (string.IsNullOrWhiteSpace(title))
        {
            title = "AI 技术观察与实践";
        }

        var summary = !string.IsNullOrWhiteSpace(meta?.Summary)
            ? Truncate(meta.Summary.Trim(), 500)
            : await GenerateSummaryWithClientAsync(chatClient, title, generatedContent, logger, cancellationToken)
              ?? Truncate(title, 500);

        var categoryId = await ResolveCategoryIdAsync(categories, meta?.CategoryId, cancellationToken);
        long? seriesId = meta?.SeriesId.HasValue == true && series.Any(s => s.Id == meta.SeriesId.Value)
            ? meta.SeriesId.Value
            : null;

        var utcNow = timeProvider.GetUtcNow();
        var article = Article.Create(
            title: title,
            content: generatedContent,
            summary: summary,
            tags: meta?.Tags,
            categoryId: categoryId,
            seriesId: seriesId,
            author: "AI生成",
            sourceLink: Truncate(selected.Link, 500),
            actorId: null,
            utcNow: utcNow);

        try
        {
            dbContext.Articles.Add(article);
            await dbContext.SaveChangesAsync(cancellationToken);
            logger.LogInformation("AI article generated and published: {PublicId} ({Title})", article.PublicId, article.Title);
            return true;
        }
        catch (DbUpdateException ex) when (IsDuplicateSourceLink(ex))
        {
            logger.LogWarning("Source link {Link} was already persisted concurrently; skipping.", selected.Link);
            return false;
        }
    }

    internal static IChatClient CreateChatClient(AISettings settings)
    {
        var openAi = new OpenAIClient(
            new ApiKeyCredential(settings.Key),
            new OpenAIClientOptions { Endpoint = new Uri(settings.Endpoint) });

        return openAi.GetChatClient(settings.ModelName).AsIChatClient();
    }

    internal static async Task<string?> GenerateSummaryAsync(
        AISettings settings,
        string? title,
        string content,
        ILogger logger,
        CancellationToken cancellationToken)
    {
        var chatClient = CreateChatClient(settings);
        return await GenerateSummaryWithClientAsync(chatClient, title, content, logger, cancellationToken);
    }

    private static async Task<string?> GenerateSummaryWithClientAsync(
        IChatClient chatClient,
        string? title,
        string content,
        ILogger logger,
        CancellationToken cancellationToken)
    {
        var titleLine = string.IsNullOrWhiteSpace(title) ? string.Empty : $"标题：{title.Trim()}\n";
        var prompt = $"""
            请为以下技术博客文章撰写一段简明摘要。
            要求：
            - 输出纯中文文本，不要使用 Markdown 标题、列表、加粗、代码块或引号包裹
            - 控制在 100～140 字以内，概括核心主题与价值
            - 只返回摘要正文，不要附加任何前缀（如“摘要：”）

            {titleLine}正文：
            {Truncate(content, 6000)}
            """;

        try
        {
            var response = await chatClient.GetResponseAsync(
                [
                    new(ChatRole.System, "你是一个技术博客编辑助手，只返回简洁的纯文本中文摘要。"),
                    new(ChatRole.User, prompt),
                ],
                cancellationToken: cancellationToken);

            var cleaned = response.Text.Trim().Trim('"', '“', '”', '`');
            return string.IsNullOrWhiteSpace(cleaned) ? null : Truncate(cleaned, 500);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to generate article summary via AI endpoint.");
            return null;
        }
    }

    private async Task<List<FeedItem>> FetchFeedItemsAsync(
        HttpClient httpClient,
        string rssUrl,
        CancellationToken cancellationToken)
    {
        try
        {
            var xml = await FetchBoundedPublicStringAsync(httpClient, rssUrl, cancellationToken);
            using var stringReader = new StringReader(xml);
            using var xmlReader = XmlReader.Create(stringReader, new XmlReaderSettings
            {
                DtdProcessing = DtdProcessing.Prohibit,
                XmlResolver = null,
            });
            var feed = SyndicationFeed.Load(xmlReader);
            var items = new List<FeedItem>();
            foreach (var item in feed.Items)
            {
                var link = item.Links.FirstOrDefault()?.Uri?.ToString() ?? string.Empty;
                if (string.IsNullOrWhiteSpace(link))
                {
                    continue;
                }

                var embeddedHtml =
                    item.ElementExtensions
                        .ReadElementExtensions<string>("encoded", "http://purl.org/rss/1.0/modules/content/")
                        .FirstOrDefault()
                    ?? (item.Content as TextSyndicationContent)?.Text
                    ?? item.Summary?.Text
                    ?? string.Empty;

                items.Add(new FeedItem(item.Title?.Text?.Trim() ?? string.Empty, link, embeddedHtml, item.PublishDate));
            }

            return items;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to fetch or parse RSS feed: {RssUrl}", rssUrl);
            return [];
        }
    }

    private async Task<string?> TryFetchSourceHtmlAsync(
        HttpClient httpClient,
        string link,
        CancellationToken cancellationToken)
    {
        try
        {
            return await FetchBoundedPublicStringAsync(httpClient, link, cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to fetch source article HTML: {Link}", link);
            return null;
        }
    }

    private async Task<string> GenerateContentAsync(
        IChatClient chatClient,
        string sourceMarkdown,
        string sourceLink,
        CancellationToken cancellationToken)
    {
        var prompt = $"""
            请根据以下原文内容，用中文撰写一篇新的技术博客文章。
            要求：
            - 用中文重新组织和改写内容，不能直接翻译或复制
            - 保留核心技术知识点，语言通俗易懂
            - 文章结构清晰，包含标题、正文段落
            - 文章最后添加一行：> 参考原文：{sourceLink}
            - 只返回 Markdown 格式的文章内容，不要包含额外说明
            - 直接返回 Markdown 的内容，不要用 ```markdown 等包裹

            原文内容：
            {Truncate(sourceMarkdown, 10000)}
            """;

        try
        {
            var response = await chatClient.GetResponseAsync(
                [
                    new(ChatRole.System, "你是一个专业的技术文章写作助手，擅长将英文技术文章改写为高质量的中文技术博客。"),
                    new(ChatRole.User, prompt),
                ],
                cancellationToken: cancellationToken);

            return response.Text.Trim();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to generate article content via AI endpoint.");
            return string.Empty;
        }
    }

    private async Task<ArticleMetadata?> ExtractMetadataAsync(
        IChatClient chatClient,
        string content,
        IReadOnlyList<OptionRow> categories,
        IReadOnlyList<OptionRow> series,
        CancellationToken cancellationToken)
    {
        var categoriesText = categories.Count > 0
            ? string.Join('\n', categories.Select(c => $"- 分类ID: {c.Id} | 名称: \"{c.Name}\""))
            : "- 暂无预设分类";

        var seriesText = series.Count > 0
            ? string.Join('\n', series.Select(s => $"- 专栏ID: {s.Id} | 名称: \"{s.Name}\" | 说明: {s.Description}"))
            : "- 暂无专栏系列";

        var prompt = $$"""
            分析以下文章内容，提取或生成以下元数据，以纯 JSON 对象格式返回，不要有任何多余文字或包裹符号：
            {
              "title": "精炼准确的中文技术文章标题（30字以内）",
              "tags": ["标签1", "标签2"],
              "summary": "100字以内的中文摘要",
              "categoryId": 1,
              "seriesId": null
            }

            字段规则：
            - title：精炼中文标题，严禁直接返回英文原标题
            - tags：最多 3 个核心技术词
            - summary：100 字以内中文摘要
            - categoryId：从以下列表中选最匹配的整数 ID：
            {{categoriesText}}
            - seriesId：高度匹配则返回对应整数 ID，否则返回 null：
            {{seriesText}}

            文章内容：
            {{Truncate(content, 3000)}}
            """;

        try
        {
            var response = await chatClient.GetResponseAsync(
                [
                    new(ChatRole.System, "你是一个文章元数据提取助手，只返回符合要求的纯 JSON，不包含其他内容。"),
                    new(ChatRole.User, prompt),
                ],
                cancellationToken: cancellationToken);

            return ParseMetadataJson(response.Text);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to extract or parse article metadata; falling back to defaults.");
            return null;
        }
    }

    internal static ArticleMetadata? ParseMetadataJson(string? rawResponse)
    {
        if (string.IsNullOrWhiteSpace(rawResponse))
        {
            return null;
        }

        var raw = rawResponse.Trim();
        if (raw.StartsWith("```", StringComparison.Ordinal))
        {
            var start = raw.IndexOf('{');
            var end = raw.LastIndexOf('}');
            if (start >= 0 && end > start)
            {
                raw = raw[start..(end + 1)];
            }
        }

        return string.IsNullOrWhiteSpace(raw)
            ? null
            : JsonSerializer.Deserialize<ArticleMetadata>(raw, JsonOptions);
    }

    private async Task<IReadOnlyList<OptionRow>> LoadCategoriesAsync(CancellationToken cancellationToken)
    {
        await using var conn = connectionFactory.CreateConnection();
        await conn.OpenAsync(cancellationToken);

        var rows = await conn.QueryAsync<OptionRow>(
            new CommandDefinition(
                "SELECT id, name FROM blog.categories WHERE is_del = false ORDER BY sort ASC, id ASC;",
                cancellationToken: cancellationToken));

        return rows.ToList();
    }

    private async Task<IReadOnlyList<OptionRow>> LoadSeriesAsync(CancellationToken cancellationToken)
    {
        await using var conn = connectionFactory.CreateConnection();
        await conn.OpenAsync(cancellationToken);

        var rows = await conn.QueryAsync<OptionRow>(
            new CommandDefinition(
                "SELECT id, name, description FROM blog.series WHERE is_del = false ORDER BY created_at ASC, id ASC;",
                cancellationToken: cancellationToken));

        return rows.ToList();
    }

    private async Task<long> ResolveCategoryIdAsync(
        IReadOnlyList<OptionRow> categories,
        long? requestedCategoryId,
        CancellationToken cancellationToken)
    {
        if (categories.Count == 0)
        {
            var defaultCategory = Category.Create(
                name: "技术分享",
                sort: 1,
                utcNow: timeProvider.GetUtcNow());

            dbContext.Categories.Add(defaultCategory);
            await dbContext.SaveChangesAsync(cancellationToken);
            logger.LogInformation("Created default category because blog.categories was empty (Id: {Id}).", defaultCategory.Id);
            return defaultCategory.Id;
        }

        if (requestedCategoryId.HasValue && categories.Any(c => c.Id == requestedCategoryId.Value))
        {
            return requestedCategoryId.Value;
        }

        return categories[0].Id;
    }

    private static async Task<string> FetchBoundedPublicStringAsync(
        HttpClient httpClient,
        string rawUrl,
        CancellationToken cancellationToken)
    {
        var currentUrl = rawUrl;
        for (var hop = 0; hop <= MaxRedirects; hop++)
        {
            if (!PublicUrlGuard.TryValidatePublicHttpUrl(currentUrl, out var uri) || uri is null)
            {
                throw new InvalidOperationException($"Blocked non-public or invalid outbound URL: {currentUrl}");
            }

            if (!await PublicUrlGuard.ResolvesToPublicIpAsync(uri, cancellationToken))
            {
                throw new InvalidOperationException($"Blocked URL resolving to non-public IP: {currentUrl}");
            }

            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(15));

            using var request = new HttpRequestMessage(HttpMethod.Get, uri);
            using var response = await httpClient.SendAsync(
                request,
                HttpCompletionOption.ResponseHeadersRead,
                timeoutCts.Token);

            var statusCode = (int)response.StatusCode;
            if (statusCode is >= 300 and < 400 && response.Headers.Location is not null)
            {
                if (hop == MaxRedirects)
                {
                    throw new HttpRequestException($"Too many redirects ({MaxRedirects}) fetching {rawUrl}");
                }

                var nextUri = response.Headers.Location.IsAbsoluteUri
                    ? response.Headers.Location
                    : new Uri(uri, response.Headers.Location);
                currentUrl = nextUri.ToString();
                continue;
            }

            response.EnsureSuccessStatusCode();
            if (response.Content.Headers.ContentLength > MaxFetchBytes)
            {
                throw new InvalidOperationException($"Response exceeds max allowed size ({MaxFetchBytes} bytes): {currentUrl}");
            }

            await using var stream = await response.Content.ReadAsStreamAsync(timeoutCts.Token);
            using var memory = new MemoryStream();
            var buffer = new byte[16 * 1024];
            var totalBytes = 0;

            while (true)
            {
                var read = await stream.ReadAsync(buffer.AsMemory(0, buffer.Length), timeoutCts.Token);
                if (read == 0)
                {
                    break;
                }

                totalBytes += read;
                if (totalBytes > MaxFetchBytes)
                {
                    throw new InvalidOperationException($"Response body exceeded {MaxFetchBytes} bytes: {currentUrl}");
                }

                await memory.WriteAsync(buffer.AsMemory(0, read), timeoutCts.Token);
            }

            var encoding = Encoding.UTF8;
            var charSet = response.Content.Headers.ContentType?.CharSet?.Trim('"', ' ');
            if (!string.IsNullOrWhiteSpace(charSet))
            {
                try
                {
                    encoding = Encoding.GetEncoding(charSet);
                }
                catch (ArgumentException)
                {
                    encoding = Encoding.UTF8;
                }
            }

            return encoding.GetString(memory.GetBuffer(), 0, (int)memory.Length);
        }

        throw new InvalidOperationException($"Failed to fetch outbound URL: {rawUrl}");
    }

    private static bool IsDuplicateSourceLink(DbUpdateException ex)
    {
        var message = (ex.InnerException?.Message ?? ex.Message).ToLowerInvariant();
        return message.Contains("ix_blog_articles_source_link", StringComparison.Ordinal)
            || message.Contains("23505", StringComparison.Ordinal);
    }

    private static string Truncate(string value, int maxLength)
        => value.Length <= maxLength ? value : value[..maxLength];

    private sealed record FeedItem(string Title, string Link, string EmbeddedHtml, DateTimeOffset PublishDate);

    private sealed record OptionRow
    {
        public long Id { get; init; }

        public string Name { get; init; } = string.Empty;

        public string Description { get; init; } = string.Empty;
    }

    internal sealed class ArticleMetadata
    {
        [JsonPropertyName("title")]
        public string Title { get; set; } = string.Empty;

        [JsonPropertyName("tags")]
        public List<string> Tags { get; set; } = [];

        [JsonPropertyName("summary")]
        public string Summary { get; set; } = string.Empty;

        [JsonPropertyName("categoryId")]
        public long? CategoryId { get; set; }

        [JsonPropertyName("seriesId")]
        public long? SeriesId { get; set; }
    }
}
