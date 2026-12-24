using System.Runtime.CompilerServices;
using Dapper;

namespace Chakra.Tests.Unit;

internal static class TestModuleInitializer
{
    [ModuleInitializer]
    internal static void Initialize()
    {
        DefaultTypeMap.MatchNamesWithUnderscores = true;
    }
}
