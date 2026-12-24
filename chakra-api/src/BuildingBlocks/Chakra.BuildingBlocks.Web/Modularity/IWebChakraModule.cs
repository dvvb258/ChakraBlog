using System.Reflection;
using Chakra.BuildingBlocks.Core.Abstractions;

namespace Chakra.BuildingBlocks.Web.Modularity;

/// <summary>
/// Web-capable extension of <see cref="IChakraModule"/> for modules exposing MVC controllers.
/// </summary>
public interface IWebChakraModule : IChakraModule
{
    Assembly? ControllerAssembly => GetType().Assembly;
}
