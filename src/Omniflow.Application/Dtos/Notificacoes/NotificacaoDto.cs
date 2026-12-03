namespace Omniflow.Application.Dtos.Notificacoes;

public record NotificacaoDto(long Id, string Titulo, string Mensagem, string? Link, bool Lida, DateTime DataCriacao);
