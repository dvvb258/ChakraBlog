using System.Text.Json.Serialization;
using Chakra.BuildingBlocks.Web.Authorization;
using Chakra.BuildingBlocks.Web.Controllers;
using Chakra.BuildingBlocks.Web.Filters;
using Chakra.Modules.Blog.Application.Articles.Admin;
using Chakra.Modules.Blog.Domain.Constants;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace Chakra.Modules.Blog.Controllers;

/// <summary>HTTP body payload for creating a blog article.</summary>
public sealed record CreateArticleBody(
    string Title,
    string Content,
    string? Summary = null,
    IReadOnlyList<string>? Tags = null,
    [property: JsonRequired] long CategoryId = 0,
    long? SeriesId = null,
    string? Author = null);

/// <summary>HTTP body payload for updating a blog article.</summary>
public sealed record UpdateArticleBody(
    string Title,
    string Content,
    string? Summary,
    IReadOnlyList<string>? Tags,
    [property: JsonRequired] long CategoryId,
    long? SeriesId,
    string? Author,
    [property: JsonRequired] int ExpectedVersion);

/// <summary>HTTP body payload for generating an article summary with LLM.</summary>
public sealed record SummarizeArticleBody(string? Title, string Content);

/// <summary>
/// Administrative endpoints for blog article management.
/// </summary>
[Route("api/admin/blog/articles")]
public sealed class AdminArticlesController(ISender sender) : BaseApiController
{
    /// <summary>Returns whether LLM summarization is currently configured.</summary>
    [HttpGet("ai-status")]
    [RequirePermission(BlogPermissions.ArticleView)]
    public async Task<IActionResult> GetAiStatus(CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new GetArticleAiStatusQuery(), cancellationToken));

    /// <summary>Generates a plain-text summary from article content via the configured LLM.</summary>
    [HttpPost("summarize")]
    [RequirePermission(BlogPermissions.ArticleManage)]
    public async Task<IActionResult> Summarize(
        [FromBody] SummarizeArticleBody body,
        CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new SummarizeArticleCommand(body.Title, body.Content), cancellationToken));

    /// <summary>Queries paginated articles without full Markdown body.</summary>
    [HttpGet]
    [RequirePermission(BlogPermissions.ArticleView)]
    public async Task<IActionResult> GetPaged(
        [FromQuery] string? keyword = null,
        [FromQuery] long? categoryId = null,
        [FromQuery] long? seriesId = null,
        [FromQuery] int pageIndex = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(
            new GetAdminArticlesQuery(keyword, categoryId, seriesId, pageIndex, pageSize),
            cancellationToken));

    /// <summary>Retrieves full article details for editing.</summary>
    [HttpGet("{id:long}")]
    [RequirePermission(BlogPermissions.ArticleView)]
    public async Task<IActionResult> GetById(
        [FromRoute] long id,
        CancellationToken cancellationToken = default)
        => FromResult(await sender.Send(new GetAdminArticleByIdQuery(id), cancellationToken));

    /// <summary>Creates a new article.</summary>
    [HttpPost]
    [Idempotent]
    [RequirePermission(BlogPermissions.ArticleManage)]
    public async Task<IActionResult> Create(
        [FromBody] CreateArticleBody body,
        CancellationToken cancellationToken)
        => FromResult(await sender.Send(
            new CreateArticleCommand(body.Title, body.Content, body.Summary, body.Tags, body.CategoryId, body.SeriesId, body.Author),
            cancellationToken));

    /// <summary>Updates an existing article.</summary>
    [HttpPut("{id:long}")]
    [RequirePermission(BlogPermissions.ArticleManage)]
    public async Task<IActionResult> Update(
        [FromRoute] long id,
        [FromBody] UpdateArticleBody body,
        CancellationToken cancellationToken)
        => FromResult(await sender.Send(
            new UpdateArticleCommand(
                id,
                body.Title,
                body.Content,
                body.Summary,
                body.Tags,
                body.CategoryId,
                body.SeriesId,
                body.Author,
                body.ExpectedVersion),
            cancellationToken));

    /// <summary>Soft-deletes an article.</summary>
    [HttpDelete("{id:long}")]
    [RequirePermission(BlogPermissions.ArticleManage)]
    public async Task<IActionResult> Delete(
        [FromRoute] long id,
        CancellationToken cancellationToken)
        => FromResult(await sender.Send(new DeleteArticleCommand(id), cancellationToken));
}
