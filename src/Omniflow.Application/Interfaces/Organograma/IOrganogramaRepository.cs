using Omniflow.Application.Dtos.Organograma;

namespace Omniflow.Application.Interfaces.Organograma;

public interface IOrganogramaRepository
{
    Task<IEnumerable<ColaboradorDto>> ListarColaboradoresAsync();
    Task<IEnumerable<AlcadaColaboradorDto>> ListarAlcadasAsync();
}
