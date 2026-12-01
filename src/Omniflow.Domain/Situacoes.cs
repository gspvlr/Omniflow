namespace Omniflow.Domain;

public static class SituacaoSolicitacao
{
    public const char Rascunho = 'R';
    public const char AguardandoCotacao = 'C';
    public const char EmCotacao = 'Q';
    public const char AguardandoEscolha = 'S';
    public const char EmAprovacao = 'E';
    public const char Aprovada = 'A';
    public const char OrdemEmitida = 'O';
    public const char Reprovada = 'X';
    public const char Cancelada = 'K';
}

public static class SituacaoAprovacao
{
    public const char Pendente = 'P';
    public const char Aprovada = 'A';
    public const char Reprovada = 'R';
    public const char Ignorada = 'I';
}

public static class FinalidadeLinkSenha
{
    public const char Definir = 'D';
    public const char Redefinir = 'R';
}

public static class SituacaoOrdem
{
    public const char Emitida = 'E';
    public const char EmAprovacao = 'A';
    public const char EnviadaFornecedor = 'F';
    public const char Confirmada = 'C';
    public const char ConfirmadaComDivergencia = 'D';
    public const char RecusadaFornecedor = 'N';
    public const char Recebida = 'R';
    public const char Cancelada = 'X';
}
