using System.Buffers.Text;
using FluentValidation;
using Omniflow.Application.Dtos.Solicitacoes;

namespace Omniflow.Application.Solicitacoes;

public class SolicitacaoDadosValidator : AbstractValidator<SolicitacaoDadosInput>
{
    private static readonly string[] Prioridades = ["BAIXA", "NORMAL", "ALTA", "URGENTE"];
    private static readonly string[] FormatosImagem = ["data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,"];

    public SolicitacaoDadosValidator()
    {
        RuleFor(x => x.Titulo).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Justificativa).MaximumLength(2000);
        RuleFor(x => x.IdDepartamento).GreaterThan(0);
        RuleFor(x => x.IdFilial).GreaterThan(0);
        RuleFor(x => x.CentroCusto).NotEmpty().WithMessage("Informe o centro de custo.").MaximumLength(60);
        RuleFor(x => x.Prioridade).Must(Prioridades.Contains).WithMessage("Prioridade deve ser BAIXA, NORMAL, ALTA ou URGENTE.");
        RuleFor(x => x.DataNecessidade.Date).GreaterThanOrEqualTo(_ => DateTime.Today)
            .OverridePropertyName(nameof(SolicitacaoDadosInput.DataNecessidade))
            .WithMessage("A data de necessidade não pode estar no passado.");
        RuleFor(x => x.Itens).NotEmpty().WithMessage("Informe ao menos um item.");
        RuleForEach(x => x.Itens).ChildRules(item =>
        {
            item.RuleFor(i => i.Descricao).NotEmpty().MaximumLength(250);
            item.RuleFor(i => i.Especificacao).MaximumLength(2000);
            item.RuleFor(i => i.Quantidade).GreaterThan(0);
            item.RuleFor(i => i.Unidade).NotEmpty().MaximumLength(10);
            item.RuleFor(i => i.IdCategoria).InclusiveBetween(1, 99).When(i => i.IdCategoria is not null).WithMessage("Categoria inválida.");
            item.RuleFor(i => i.Link).MaximumLength(500)
                .Must(l => string.IsNullOrWhiteSpace(l) || (Uri.TryCreate(l.Trim(), UriKind.Absolute, out var u) && (u.Scheme == Uri.UriSchemeHttp || u.Scheme == Uri.UriSchemeHttps)))
                .WithMessage("O link precisa começar com http:// ou https://.");
            item.RuleFor(i => i.Imagem).MaximumLength(1_500_000).WithMessage("A foto passou do tamanho permitido.")
                .Must(ImagemValida)
                .WithMessage("A foto precisa ser JPEG, PNG ou WebP.");
        });
    }

    private static bool ImagemValida(string? imagem) =>
        string.IsNullOrEmpty(imagem)
        || FormatosImagem.FirstOrDefault(f => imagem.StartsWith(f, StringComparison.Ordinal)) is { } formato
            && imagem.Length > formato.Length
            && Base64.IsValid(imagem.AsSpan(formato.Length));
}
