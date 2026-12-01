using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Fornecedores;
using Omniflow.Application.Interfaces.Fornecedores;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Fornecedores;

public class FornecedoresRepository(NpgsqlDataSource dataSource) : IFornecedoresRepository
{
    private const string Entidade = "FORNECEDOR";

    private const string SqlSelect = """
        SELECT id, razao_social, nome_fantasia, documento, email, telefone, contato, inscricao_estadual, cep, logradouro,
               numero, complemento, bairro, cidade, uf, categoria, condicao_pagamento, prazo_entrega_dias, observacoes,
               ativo, data_criacao
          FROM cmp_fornecedor
        """;

    public async Task<IEnumerable<FornecedorDto>> ListarAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<FornecedorDto>($"{SqlSelect} ORDER BY razao_social");
    }

    public async Task<FornecedorDto?> ObterAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<FornecedorDto>($"{SqlSelect} WHERE id = @id", new { id });
    }

    public async Task<bool> DocumentoEmUsoAsync(long? id, string documento)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>(
            "SELECT EXISTS (SELECT 1 FROM cmp_fornecedor WHERE documento = @documento AND id IS DISTINCT FROM @id)",
            new { id, documento });
    }

    public async Task<long> CriarAsync(FornecedorDadosInput dados, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var id = await conexao.ExecuteScalarAsync<long>("""
            INSERT INTO cmp_fornecedor (razao_social, nome_fantasia, documento, email, telefone, contato, inscricao_estadual, cep,
                                        logradouro, numero, complemento, bairro, cidade, uf, categoria, condicao_pagamento,
                                        prazo_entrega_dias, observacoes)
            VALUES (@RazaoSocial, @NomeFantasia, @Documento, @Email, @Telefone, @Contato, @InscricaoEstadual, @Cep,
                    @Logradouro, @Numero, @Complemento, @Bairro, @Cidade, @Uf, @Categoria, @CondicaoPagamento,
                    @PrazoEntregaDias, @Observacoes)
            RETURNING id
            """, dados, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "CRIACAO", idUsuarioLogado, $"Documento {dados.Documento}");
        await transacao.CommitAsync();
        return id;
    }

    public async Task<bool> EditarAsync(long id, FornecedorDadosInput dados, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var parametros = new DynamicParameters(dados);
        parametros.Add("id", id);

        var alteradas = await conexao.ExecuteAsync("""
            UPDATE cmp_fornecedor
               SET razao_social = @RazaoSocial, nome_fantasia = @NomeFantasia, documento = @Documento,
                   email = @Email, telefone = @Telefone, contato = @Contato, inscricao_estadual = @InscricaoEstadual,
                   cep = @Cep, logradouro = @Logradouro, numero = @Numero, complemento = @Complemento, bairro = @Bairro,
                   cidade = @Cidade, uf = @Uf, categoria = @Categoria, condicao_pagamento = @CondicaoPagamento,
                   prazo_entrega_dias = @PrazoEntregaDias, observacoes = @Observacoes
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
            "UPDATE cmp_fornecedor SET ativo = @ativo WHERE id = @id AND ativo <> @ativo", new { id, ativo }, transacao);

        if (alteradas == 0)
            return false;

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, ativo ? "ATIVACAO" : "INATIVACAO", idUsuarioLogado);
        await transacao.CommitAsync();
        return true;
    }
}
