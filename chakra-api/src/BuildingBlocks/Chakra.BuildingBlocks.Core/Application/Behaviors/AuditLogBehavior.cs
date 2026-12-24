using System.Reflection;
using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.Attributes;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Core.Exceptions;
using MediatR;

namespace Chakra.BuildingBlocks.Core.Application.Behaviors;

/// <summary>
/// MediatR pipeline behavior that records execution duration and outcome for commands
/// or requests decorated with <see cref="AuditLogAttribute"/> into <see cref="IAuditLogQueue"/>.
/// </summary>
/// <typeparam name="TRequest">Request type.</typeparam>
/// <typeparam name="TResponse">Response type.</typeparam>
public sealed class AuditLogBehavior<TRequest, TResponse> : IPipelineBehavior<TRequest, TResponse>
    where TRequest : notnull
{
    private static readonly AuditLogAttribute? AuditAttribute = typeof(TRequest).GetCustomAttribute<AuditLogAttribute>();
    private static readonly bool ShouldAudit =
        typeof(TRequest).GetCustomAttribute<SkipAuditLogAttribute>() is null
        && (typeof(ICommandMarker).IsAssignableFrom(typeof(TRequest)) || AuditAttribute is not null);
    private static readonly string DefaultActionName = AuditAttribute?.ActionName ?? typeof(TRequest).Name;

    private readonly ICurrentUser _currentUser;
    private readonly TimeProvider _timeProvider;
    private readonly IAuditLogQueue? _auditLogQueue;
    private readonly IRequestContext? _requestContext;

    /// <summary>
    /// Initializes a new instance of the <see cref="AuditLogBehavior{TRequest, TResponse}"/> class.
    /// </summary>
    /// <param name="currentUser">Current user accessor.</param>
    /// <param name="timeProvider">UTC time provider.</param>
    /// <param name="auditLogQueue">Optional non-blocking audit log queue.</param>
    /// <param name="requestContext">Optional ambient request metadata accessor.</param>
    public AuditLogBehavior(
        ICurrentUser currentUser,
        TimeProvider timeProvider,
        IAuditLogQueue? auditLogQueue = null,
        IRequestContext? requestContext = null)
    {
        _currentUser = currentUser;
        _timeProvider = timeProvider;
        _auditLogQueue = auditLogQueue;
        _requestContext = requestContext;
    }

    /// <inheritdoc />
    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        if (!ShouldAudit || _auditLogQueue is null)
        {
            return await next();
        }

        var startTimestamp = _timeProvider.GetTimestamp();
        var occurredAt = _timeProvider.GetUtcNow();
        var actionName = DefaultActionName;

        try
        {
            var response = await next();
            var elapsedMs = (long)_timeProvider.GetElapsedTime(startTimestamp).TotalMilliseconds;

            var isSuccess = response is not Result result || result.IsSuccess;
            var errorCode = response is Result { IsFailure: true } r ? r.ErrorCode : null;
            var errorMessage = response is Result { IsFailure: true } failed ? failed.ErrorMessage : null;

            _auditLogQueue.TryEnqueue(new AuditLogEntry(
                ActionName: actionName,
                UserId: _currentUser.IsAuthenticated ? _currentUser.UserId : null,
                Username: _currentUser.IsAuthenticated ? _currentUser.Username : null,
                IsSuccess: isSuccess,
                ErrorCode: errorCode,
                DurationMs: elapsedMs,
                OccurredAt: occurredAt,
                TraceId: _requestContext?.TraceId,
                Resource: _requestContext?.Resource,
                IpAddress: _requestContext?.IpAddress,
                ErrorMessage: errorMessage));

            return response;
        }
        catch (Exception ex)
        {
            var elapsedMs = (long)_timeProvider.GetElapsedTime(startTimestamp).TotalMilliseconds;
            var (errorCode, errorMessage, details) = MapExceptionDetails(ex);

            _auditLogQueue.TryEnqueue(new AuditLogEntry(
                ActionName: actionName,
                UserId: _currentUser.IsAuthenticated ? _currentUser.UserId : null,
                Username: _currentUser.IsAuthenticated ? _currentUser.Username : null,
                IsSuccess: false,
                ErrorCode: errorCode,
                DurationMs: elapsedMs,
                OccurredAt: occurredAt,
                TraceId: _requestContext?.TraceId,
                Resource: _requestContext?.Resource,
                IpAddress: _requestContext?.IpAddress,
                Details: details,
                ErrorMessage: errorMessage));

            _requestContext?.MarkAuditRecorded();
            throw;
        }
    }

    private static (string ErrorCode, string ErrorMessage, string? Details) MapExceptionDetails(Exception ex) =>
        ex switch
        {
            ConflictException conflictEx => (conflictEx.ErrorCode, conflictEx.Message, null),
            ConcurrencyException cex => (cex.ErrorCode, cex.Message, null),
            DomainException dex => (dex.ErrorCode, dex.Message, null),
            _ => ("SYSTEM.INTERNAL_ERROR", ex.GetType().Name, AuditLogEntry.SanitizeExceptionDetails(ex)),
        };
}
