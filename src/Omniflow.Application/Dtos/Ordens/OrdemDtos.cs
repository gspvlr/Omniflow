namespace Omniflow.Application.Dtos.Ordens;

public class OrdemResumoDto
{
    public long Id { get; init; }
    public long Numero { get; init; }
    public char Situacao { get; init; }
    public long IdSolicitacao { get; init; }
    public long NumeroSolicitacao { get; init; }
    public string Titulo { get; init; } = "";
    public string Departamento { get; init; } = "";
    public long IdFilial { get; init; }
    public string Filial { get; init; } = "";
    public long IdFornecedor { get; init; }
    public string Fornecedor { get; init; } = "";
    public long IdComprador { get; init; }
    public string Comprador { get; init; } = "";
    public long IdSolicitante { get; init; }
    public decimal ValorTotal { get; init; }
    public decimal ValorAprovado { get; init; }
    public DateTime? PrevisaoEntrega { get; init; }
    public DateTime DataEmissao { get; init; }
    public DateTime? DataEnvioFornecedor { get; init; }
    public DateTime? DataResposta { get; init; }
}

public class OrdemDto : OrdemResumoDto
{
    public string? RazaoSocialFornecedor { get; init; }
    public string? DocumentoFornecedor { get; init; }
    public string? TelefoneFornecedor { get; init; }
    public string? FilialRazaoSocial { get; init; }
    public string? FilialCnpj { get; init; }
    public string? FilialEndereco { get; init; }
    public string? Solicitante { get; init; }
    public string? AprovadoPor { get; init; }
    public DateTime? DataAprovacao { get; init; }
    public string? EmailFornecedor { get; init; }
    public string? ContatoFornecedor { get; init; }
    public string? CondicaoPagamento { get; init; }
    public string? FormaPagamento { get; init; }
    public decimal ValorSubtotal { get; init; }
    public decimal ValorDesconto { get; init; }
    public decimal ValorFrete { get; init; }
    public string? Observacao { get; init; }
    public string? RespostaFornecedor { get; init; }
    public string? MotivoCancelamento { get; init; }
    public DateTime? DataRecebimento { get; init; }
    public string? RecebidoPor { get; init; }
    public List<OrdemItemDto> Itens { get; set; } = [];
}

public class OrdemItemDto
{
    public long Id { get; init; }
    public int Sequencia { get; init; }
    public string Descricao { get; init; } = "";
    public decimal Quantidade { get; init; }
    public string Unidade { get; init; } = "";
    public decimal ValorUnitario { get; init; }
    public decimal ValorDesconto { get; init; }
    public decimal ValorTotal { get; init; }
    public string? MarcaModelo { get; init; }
    public decimal? QuantidadeConfirmada { get; init; }
    public DateTime? PrazoEntrega { get; init; }
    public string? MarcaModeloFornecedor { get; init; }
    public string? ObservacaoFornecedor { get; init; }
}

public record OrdemDadosInput(
    string? EmailFornecedor,
    string? ContatoFornecedor,
    string? CondicaoPagamento,
    string? FormaPagamento,
    decimal ValorDesconto,
    decimal ValorFrete,
    DateTime? PrevisaoEntrega,
    string? Observacao);

public record OrdemCriadaDto(long Id, long Numero);

public record LinkFornecedorDto(string Link, DateTime ExpiraEm, string Email, bool EmailEnviado);

public record EnvioOrdemRequest(string? Canal);

public class LinkFornecedorInfo
{
    public long Id { get; init; }
    public long IdOrdem { get; init; }
    public bool Revogado { get; init; }
    public DateTime ExpiraEm { get; init; }
    public DateTime? DataResposta { get; init; }
}

public class OrdemPublicaDto
{
    public long Numero { get; init; }
    public char Situacao { get; init; }
    public bool Respondida { get; set; }
    public DateTime ExpiraEm { get; set; }
    public string FilialRazaoSocial { get; init; } = "";
    public string FilialNome { get; init; } = "";
    public string FilialCnpj { get; init; } = "";
    public string? FilialEndereco { get; init; }
    public string? FilialEmailNf { get; init; }
    public string Fornecedor { get; init; } = "";
    public string? ContatoFornecedor { get; init; }
    public string? CondicaoPagamento { get; init; }
    public string? FormaPagamento { get; init; }
    public DateTime? PrevisaoEntrega { get; init; }
    public decimal ValorSubtotal { get; init; }
    public decimal ValorDesconto { get; init; }
    public decimal ValorFrete { get; init; }
    public decimal ValorTotal { get; init; }
    public string? Observacao { get; init; }
    public string? RespostaFornecedor { get; init; }
    public List<OrdemItemDto> Itens { get; set; } = [];
}

public record RespostaItemInput(long IdItem, decimal QuantidadeConfirmada, DateTime? PrazoEntrega, string? MarcaModelo, string? Observacao);

public record RespostaFornecedorInput(bool Recusar, string? Motivo, List<RespostaItemInput>? Itens);
