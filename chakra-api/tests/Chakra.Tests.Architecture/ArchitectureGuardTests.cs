using System.Reflection;
using Chakra.ApiHost.Extensions;
using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Domain;
using Chakra.BuildingBlocks.Infrastructure.Caching;
using Chakra.BuildingBlocks.Reporting;
using Chakra.BuildingBlocks.Web.Controllers;
using FluentAssertions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NetArchTest.Rules;
using Xunit;

namespace Chakra.Tests.Architecture;

public class ArchitectureGuardTests
{
    private static readonly Assembly CoreAssembly = typeof(IChakraModule).Assembly;
    private static readonly Assembly InfrastructureAssembly = typeof(MemoryCacheService).Assembly;
    private static readonly Assembly ReportingAssembly = typeof(QuestPdfReportRenderer).Assembly;
    private static readonly Assembly WebAssembly = typeof(BaseApiController).Assembly;
    private static readonly Assembly HostAssembly = typeof(ApiHost.Program).Assembly;

    private static readonly Assembly[] DiscoveredModuleAssemblies = DiscoverModuleAssemblies(contractsOnly: false);
    private static readonly Assembly[] DiscoveredContractAssemblies = DiscoverModuleAssemblies(contractsOnly: true);

    private static readonly Assembly[] AllSolutionAssemblies =
    [
        CoreAssembly,
        InfrastructureAssembly,
        ReportingAssembly,
        WebAssembly,
        HostAssembly,
        .. DiscoveredModuleAssemblies,
        .. DiscoveredContractAssemblies,
    ];

    [Fact]
    public void Solution_ShouldNotReference_Redis_Or_Snowflake()
    {
        var result = Types.InAssemblies(AllSolutionAssemblies)
            .ShouldNot()
            .HaveDependencyOnAny(
                "StackExchange.Redis",
                "Yitter.IdGenerator")
            .GetResult();

        result.IsSuccessful.Should().BeTrue(
            $"Simplified ChakraCore must stay free of Redis and Snowflake. Violating types: {FormatTypes(result)}");
    }

    [Fact]
    public void BuildingBlocksCore_ShouldNotDependOn_Web_Infrastructure_DataDrivers_Or_Modules()
    {
        var result = Types.InAssembly(CoreAssembly)
            .ShouldNot()
            .HaveDependencyOnAny(
                "Microsoft.AspNetCore",
                "Microsoft.EntityFrameworkCore",
                "Npgsql",
                "Dapper",
                "StackExchange.Redis",
                "Chakra.BuildingBlocks.Infrastructure",
                "Chakra.BuildingBlocks.Reporting",
                "Chakra.BuildingBlocks.Web",
                "Chakra.Modules")
            .GetResult();

        result.IsSuccessful.Should().BeTrue(
            $"BuildingBlocks.Core must stay pure C#. Violating types: {FormatTypes(result)}");
    }

    [Fact]
    public void BuildingBlocksInfrastructure_ShouldNotDependOn_Web_Reporting_Or_Modules()
    {
        var result = Types.InAssembly(InfrastructureAssembly)
            .ShouldNot()
            .HaveDependencyOnAny(
                "Microsoft.AspNetCore",
                "Chakra.BuildingBlocks.Reporting",
                "Chakra.BuildingBlocks.Web",
                "Chakra.Modules")
            .GetResult();

        result.IsSuccessful.Should().BeTrue(
            $"BuildingBlocks.Infrastructure must not depend on Web, Reporting, or Modules. Violating types: {FormatTypes(result)}");
    }

    [Fact]
    public void BuildingBlocksReporting_ShouldOnlyDependOnCore()
    {
        var result = Types.InAssembly(ReportingAssembly)
            .ShouldNot()
            .HaveDependencyOnAny(
                "Microsoft.AspNetCore",
                "Microsoft.EntityFrameworkCore",
                "Npgsql",
                "Dapper",
                "StackExchange.Redis",
                "Chakra.BuildingBlocks.Infrastructure",
                "Chakra.BuildingBlocks.Web",
                "Chakra.Modules")
            .GetResult();

        result.IsSuccessful.Should().BeTrue(
            $"BuildingBlocks.Reporting must only depend on Core. Violating types: {FormatTypes(result)}");
    }

    [Fact]
    public void BuildingBlocksWeb_ShouldNotDependOn_Infrastructure_DataDrivers_Or_Modules()
    {
        var result = Types.InAssembly(WebAssembly)
            .ShouldNot()
            .HaveDependencyOnAny(
                "Microsoft.EntityFrameworkCore",
                "Npgsql",
                "Dapper",
                "Chakra.BuildingBlocks.Infrastructure",
                "Chakra.Modules")
            .GetResult();

        result.IsSuccessful.Should().BeTrue(
            $"BuildingBlocks.Web must not depend on Infrastructure, data drivers, or Modules. Violating types: {FormatTypes(result)}");
    }

    [Fact]
    public void Controllers_ShouldNotBypassCqrs_ByDependingOnDataAccess()
    {
        var assemblies = new[] { WebAssembly, HostAssembly }.Concat(DiscoveredModuleAssemblies).ToArray();

        var result = Types.InAssemblies(assemblies)
            .That()
            .Inherit(typeof(ControllerBase))
            .ShouldNot()
            .HaveDependencyOnAny(
                "Microsoft.EntityFrameworkCore",
                "Dapper",
                "Npgsql")
            .GetResult();

        result.IsSuccessful.Should().BeTrue(
            $"Controllers must dispatch via MediatR instead of touching Dapper or Npgsql directly. Violating types: {FormatTypes(result)}");
    }

    [Fact]
    public void ModuleDomainLayer_ShouldNotDependOn_Infrastructure_Dapper_Npgsql_Or_Web()
    {
        if (DiscoveredModuleAssemblies.Length == 0)
        {
            return;
        }

        foreach (var moduleAssembly in DiscoveredModuleAssemblies)
        {
            var moduleName = moduleAssembly.GetName().Name!;
            var result = Types.InAssembly(moduleAssembly)
                .That()
                .ResideInNamespaceContaining(".Domain")
                .ShouldNot()
                .HaveDependencyOnAny(
                    "Microsoft.EntityFrameworkCore",
                    "Dapper",
                    "Npgsql",
                    "Microsoft.AspNetCore",
                    "Chakra.BuildingBlocks.Infrastructure",
                    "Chakra.BuildingBlocks.Web",
                    $"{moduleName}.Infrastructure")
                .GetResult();

            result.IsSuccessful.Should().BeTrue(
                $"Domain types in '{moduleName}' must stay pure C#. Violating types: {FormatTypes(result)}");
        }
    }

    [Fact]
    public void ModuleApplicationAndControllerLayers_ShouldNotDependOn_Npgsql_Or_AspNetCore()
    {
        if (DiscoveredModuleAssemblies.Length == 0)
        {
            return;
        }

        foreach (var moduleAssembly in DiscoveredModuleAssemblies)
        {
            var moduleName = moduleAssembly.GetName().Name!;

            var appResult = Types.InAssembly(moduleAssembly)
                .That()
                .ResideInNamespaceContaining(".Application")
                .ShouldNot()
                .HaveDependencyOnAny(
                    "Microsoft.AspNetCore",
                    "Npgsql",
                    $"{moduleName}.Controllers",
                    $"{moduleName}.Infrastructure.BackgroundJobs",
                    $"{moduleName}.Infrastructure.Seeding")
                .GetResult();

            appResult.IsSuccessful.Should().BeTrue(
                $"Application types in '{moduleName}' must not depend on AspNetCore, Controllers, or Npgsql. Violating types: {FormatTypes(appResult)}");

            var controllerResult = Types.InAssembly(moduleAssembly)
                .That()
                .ResideInNamespaceContaining(".Controllers")
                .ShouldNot()
                .HaveDependencyOnAny("Npgsql", "Dapper")
                .GetResult();

            controllerResult.IsSuccessful.Should().BeTrue(
                $"Controllers in '{moduleName}' must not depend on Npgsql or Dapper. Violating types: {FormatTypes(controllerResult)}");
        }
    }

    [Fact]
    public void ModuleImplementations_ShouldNotReference_OtherModuleImplementations()
    {
        foreach (var moduleAssembly in DiscoveredModuleAssemblies)
        {
            var selfName = moduleAssembly.GetName().Name!;
            var illegalRefs = moduleAssembly.GetReferencedAssemblies()
                .Select(a => a.Name!)
                .Where(name =>
                    name.StartsWith("Chakra.Modules.", StringComparison.Ordinal)
                    && !string.Equals(name, selfName, StringComparison.Ordinal)
                    && !name.EndsWith(".Contracts", StringComparison.Ordinal))
                .ToList();

            illegalRefs.Should().BeEmpty(
                $"module '{selfName}' must only reference other modules through *.Contracts, not directly ({string.Join(", ", illegalRefs)})");
        }
    }

    [Fact]
    public void ModuleContracts_ShouldRemainThinAndFreeOfDataOrWebDependencies()
    {
        if (DiscoveredContractAssemblies.Length == 0)
        {
            return;
        }

        var result = Types.InAssemblies(DiscoveredContractAssemblies)
            .ShouldNot()
            .HaveDependencyOnAny(
                "Microsoft.EntityFrameworkCore",
                "Microsoft.AspNetCore",
                "Dapper",
                "Npgsql",
                "Chakra.BuildingBlocks.Infrastructure",
                "Chakra.BuildingBlocks.Web")
            .GetResult();

        result.IsSuccessful.Should().BeTrue(
            $"*.Contracts must not depend on data access, Infrastructure, or Web layers. Violating types: {FormatTypes(result)}");

        foreach (var contractAssembly in DiscoveredContractAssemblies)
        {
            var forbiddenTypes = contractAssembly.GetTypes()
                .Where(t => typeof(Entity).IsAssignableFrom(t)
                            || typeof(IChakraModule).IsAssignableFrom(t)
                            || (t.IsClass && !t.IsAbstract
                                && (t.Name.EndsWith("Service", StringComparison.Ordinal)
                                    || t.Name.EndsWith("Handler", StringComparison.Ordinal)
                                    || t.Name.EndsWith("Repository", StringComparison.Ordinal)
                                    || t.Name.EndsWith("Seeder", StringComparison.Ordinal))))
                .Select(t => t.FullName)
                .ToList();

            forbiddenTypes.Should().BeEmpty(
                $"*.Contracts '{contractAssembly.GetName().Name}' must only declare interfaces, DTOs, and enums");
        }
    }

    [Fact]
    public void AllSolutionModules_ShouldBeMountedInApiHost()
    {
        var current = new DirectoryInfo(AppContext.BaseDirectory);
        while (current is not null && !File.Exists(Path.Combine(current.FullName, "ChakraCore.slnx")))
        {
            current = current.Parent;
        }

        if (current is null)
        {
            return;
        }

        var modulesRoot = Path.Combine(current.FullName, "src", "Modules");
        if (!Directory.Exists(modulesRoot))
        {
            return;
        }

        var expectedModuleNames = Directory.GetFiles(modulesRoot, "Chakra.Modules.*.csproj", SearchOption.AllDirectories)
            .Select(Path.GetFileNameWithoutExtension)
            .Where(name => name is not null && !name.EndsWith(".Contracts", StringComparison.Ordinal))
            .Cast<string>()
            .ToArray();

        var loadedNames = DiscoveredModuleAssemblies.Select(a => a.GetName().Name!).ToHashSet(StringComparer.Ordinal);
        loadedNames.Should().Contain(
            expectedModuleNames,
            "every module implementation project in src/Modules must be referenced by Chakra.ApiHost so architecture guards inspect it");
    }

    [Fact]
    public void AllControllerActions_ShouldRequireAuthorizationOrAllowAnonymous()
    {
        var controllerAssemblies = new[] { WebAssembly, HostAssembly }.Concat(DiscoveredModuleAssemblies);
        var controllerTypes = controllerAssemblies
            .SelectMany(a => a.GetTypes())
            .Where(t => t.IsClass && !t.IsAbstract && typeof(ControllerBase).IsAssignableFrom(t))
            .ToList();

        foreach (var controller in controllerTypes)
        {
            var hasClassAuth = controller.GetCustomAttributes<AuthorizeAttribute>(inherit: true).Any()
                || controller.GetCustomAttributes<AllowAnonymousAttribute>(inherit: true).Any();

            if (hasClassAuth)
            {
                continue;
            }

            var publicActions = controller.GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
                .Where(m => !m.IsSpecialName && !m.IsDefined(typeof(NonActionAttribute), inherit: false));

            foreach (var action in publicActions)
            {
                var hasActionAuth = action.GetCustomAttributes<AuthorizeAttribute>(inherit: true).Any()
                    || action.GetCustomAttributes<AllowAnonymousAttribute>(inherit: true).Any();

                hasActionAuth.Should().BeTrue(
                    $"action '{controller.Name}.{action.Name}' must explicitly declare [RequirePermission], [Authorize], or [AllowAnonymous]");
            }
        }
    }

    [Fact]
    public void HostAuthorization_ShouldConfigureRequireAuthenticatedFallbackPolicy()
    {
        var services = new ServiceCollection();
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["JwtSettings:Issuer"] = "ChakraCore",
                ["JwtSettings:Audience"] = "ChakraCore.Clients",
                ["JwtSettings:Secret"] = "ArchitectureTest-Valid-Secret-Key-At-Least-32-Chars",
            })
            .Build();

        services.AddHostAuthentication(configuration);
        using var provider = services.BuildServiceProvider();
        var authOptions = provider.GetRequiredService<IOptions<AuthorizationOptions>>().Value;

        authOptions.FallbackPolicy.Should().NotBeNull(
            "Host must enforce a fail-closed fallback authorization policy so unannotated endpoints require authentication");
        authOptions.FallbackPolicy!.Requirements.Should().Contain(r =>
            r.GetType().Name.Contains("DenyAnonymous", StringComparison.Ordinal));
    }

    private static Assembly[] DiscoverModuleAssemblies(bool contractsOnly)
    {
        var baseDir = AppContext.BaseDirectory;
        if (!Directory.Exists(baseDir))
        {
            return [];
        }

        return Directory.GetFiles(baseDir, "Chakra.Modules.*.dll")
            .Where(path =>
            {
                var name = Path.GetFileNameWithoutExtension(path);
                var isContract = name.EndsWith(".Contracts", StringComparison.Ordinal);
                return contractsOnly ? isContract : !isContract;
            })
            .Select(Assembly.LoadFrom)
            .ToArray();
    }

    private static string FormatTypes(TestResult result)
    {
        return result.FailingTypeNames is { Count: > 0 }
            ? string.Join(", ", result.FailingTypeNames)
            : "none";
    }
}
