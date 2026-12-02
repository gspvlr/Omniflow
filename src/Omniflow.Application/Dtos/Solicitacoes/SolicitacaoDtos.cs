namespace Omniflow.Application.Dtos.Solicitacoes;

public class SolicitacaoResumoDto
{
    public long Id { get; init; }
    public long Numero { get; init; }
    public string Titulo { get; init; } = "";
    public char Situacao { get; init; }
    public string Prioridade { get; init; } = "";
    public DateTime DataNecessidade { get; init; }
    public DateTime DataCriacao { get; init; }
    public DateTime? DataEnvio { get; init; }
    public long IdFilial { get; init; }
    public string Filial { get; init; } = "";
    public long IdDepartamento { get; init; }
    public string Departamento { get; init; } = "";
    public long IdSolicitante { get; init; }
    public string Solicitante { get; init; } = "";
    public long? IdComprador { get; init; }
    public string? Comprador { get; init; }
    public int QuantidadeItens { get; init; }
    public int QuantidadePropostas { get; init; }
    public decimal? ValorEscolhido { get; init; }
    public DateTime? DataConclusao { get; init; }
    public decimal? MaiorProposta { get; init; }
    public DateTime? DataEtapa { get; init; }
}

public class SolicitacaoDto : SolicitacaoResumoDto
{
    public string? Justificativa { get; init; }
    public string? CentroCusto { get; init; }
    public string? MotivoCancelamento { get; init; }
    public long? IdCotacaoEscolhida { get; init; }
    public string? MotivoEscolha { get; init; }
    public List<SolicitacaoItemDto> Itens { get; set; } = [];
}

public class SolicitacaoItemDto
{
    public long Id { get; init; }
    public int Sequencia { get; init; }
    public string Descricao { get; init; } = "";
    public string? Especificacao { get; init; }
    public decimal Quantidade { get; init; }
    public string Unidade { get; init; } = "";
    public string? Link { get; init; }
    public string? Imagem { get; init; }
    public long? IdCategoria { get; init; }
    public string? Categoria { get; init; }
}

public class HistoricoDto
{
    public DateTime DataHora { get; init; }
    public string Acao { get; init; } = "";
    public string? Usuario { get; init; }
    public string? Detalhes { get; init; }
}

public class SolicitacaoCriadaDto
{
    public long Id { get; init; }
    public long Numero { get; init; }
}

public record SolicitacaoItemInput(string Descricao, string? Especificacao, decimal Quantidade, string Unidade, string? Link = null, string? Imagem = null, long? IdCategoria = null);

public record SolicitacaoDadosInput(
    string Titulo,
    string? Justificativa,
    long IdDepartamento,
    long IdFilial,
    string? CentroCusto,
    string Prioridade,
    DateTime DataNecessidade,
    List<SolicitacaoItemInput> Itens);
