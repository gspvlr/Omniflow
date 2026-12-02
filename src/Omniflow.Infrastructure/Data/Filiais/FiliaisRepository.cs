using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Filiais;
using Omniflow.Application.Interfaces.Filiais;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Filiais;

public class FiliaisRepository(NpgsqlDataSource dataSource) : IFiliaisRepository
{
    private const string Entidade = "FILIAL";

    private const string SqlSelect = """
        SELECT id, nome, razao_social, cnpj, email_nf, endereco, inscricao_estadual, telefone, cep, logradouro, numero,
               complemento, bairro, cidade, uf, instrucoes_entrega, orcamento_mensal, ativo, data_criacao
          FROM ger_filial
        """;

    public async Task<IEnumerable<FilialDto>> ListarAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<FilialDto>($"{SqlSelect} ORDER BY nome");
    }

    public async Task<FilialDto?> ObterAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<FilialDto>($"{SqlSelect} WHERE id = @id", new { id });
    }

    public async Task<bool> CnpjEmUsoAsync(long? id, string cnpj)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>(
            "SELECT EXISTS (SELECT 1 FROM ger_filial WHERE cnpj = @cnpj AND id IS DISTINCT FROM @id)", new { id, cnpj });
    }

    public async Task<long> CriarAsync(FilialDadosInput dados, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var id = await conexao.ExecuteScalarAsync<long>("""
            INSERT INTO ger_filial (nome, razao_social, cnpj, email_nf, endereco, inscricao_estadual, telefone, cep, logradouro,
                                    numero, complemento, bairro, cidade, uf, instrucoes_entrega, orcamento_mensal)
            VALUES (@Nome, @RazaoSocial, @Cnpj, @EmailNf, @Endereco, @InscricaoEstadual, @Telefone, @Cep, @Logradouro,
                    @Numero, @Complemento, @Bairro, @Cidade, @Uf, @InstrucoesEntrega, @OrcamentoMensal)
            RETURNING id
            """, dados, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "CRIACAO", idUsuarioLogado, $"CNPJ {dados.Cnpj}");
        await transacao.CommitAsync();
        return id;
    }

    public async Task<bool> EditarAsync(long id, FilialDadosInput dados, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var parametros = new DynamicParameters(dados);
        parametros.Add("id", id);

        var alteradas = await conexao.ExecuteAsync("""
            UPDATE ger_filial
               SET nome = @Nome, razao_social = @RazaoSocial, cnpj = @Cnpj, email_nf = @EmailNf, endereco = @Endereco,
                   inscricao_estadual = @InscricaoEstadual, telefone = @Telefone, cep = @Cep, logradouro = @Logradouro,
                   numero = @Numero, complemento = @Complemento, bairro = @Bairro, cidade = @Cidade, uf = @Uf,
                   instrucoes_entrega = @InstrucoesEntrega, orcamento_mensal = @OrcamentoMensal
             WHERE id = @id
            """, parametros, transacao);

        if (alteradas == 0)
            return false;

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "ALTERACAO", idUsuarioLogado);
        await transacao.CommitAsync();
        return true;
    }

    public async Task<bool> AlterarSituacaoAsync(long id, bool ativo, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var alteradas = await conexao.ExecuteAsync(
            "UPDATE ger_filial SET ativo = @ativo WHERE id = @id AND ativo <> @ativo", new { id, ativo }, transacao);

        if (alteradas == 0)
            return false;

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, ativo ? "ATIVACAO" : "INATIVACAO", idUsuarioLogado);
        await transacao.CommitAsync();
        return true;
    }
}
