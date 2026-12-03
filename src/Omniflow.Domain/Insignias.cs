namespace Omniflow.Domain;

public sealed record Insignia(
    string Chave, string Nome, string Raridade, string Revelacao, decimal[]? Niveis, string? Unidade,
    string Regra, string Porque, string Icone, string? Pista = null);

public static class CatalogoInsignias
{
    public static readonly IReadOnlyList<Insignia> Todas =
    [
        new("primeiro-pedido", "Primeiro pedido", "comum", "v", null, null,
            "Enviou a primeira solicitação de compra.", "Todo processo de compra começa com alguém dizendo do que precisa.", "mais"),
        new("quem-pede", "Quem pede, recebe", "rara", "v", [5, 20, 50], "solicitações",
            "Solicitações enviadas para compras.", "Pedir pelo sistema deixa o caminho registrado do começo ao fim.", "caixa"),
        new("planejador", "Planejador", "rara", "v", [3, 10, 25], "solicitações",
            "Solicitações enviadas com 7 dias ou mais antes da data de necessidade.", "Com prazo, o comprador cota com calma e consegue preço melhor.", "calendario"),
        new("pedido-certeiro", "Pedido certeiro", "rara", "v", [3, 10, 25], "solicitações",
            "Solicitações aprovadas sem nenhuma reprovação no caminho.", "Pedido bem explicado não volta.", "check"),
        new("chegou", "Chegou!", "comum", "v", [1, 10, 30], "entregas",
            "OCs das suas solicitações recebidas.", "O ciclo só fecha quando o item chega.", "caminhao"),
        new("decisor", "Decisor", "rara", "v", [5, 25, 100], "decisões",
            "Aprovações e reprovações feitas por você.", "Quem decide destrava a compra de todo mundo.", "balanca"),
        new("aprovador-agil", "Aprovador ágil", "epica", "v", [3, 15, 50], "decisões",
            "Decisões tomadas em até 4 horas depois do envio para aprovação.", "Aprovação parada é compra parada.", "relogio"),
        new("reprovacao-que-ensina", "Reprovação que ensina", "rara", "p", [2, 5, 15], "reprovações",
            "Reprovações com justificativa de 30 caracteres ou mais.", "Explicar o não ajuda o pedido a voltar certo.", "conversa",
            "Dizer não também ajuda, quando vem com o porquê."),
        new("tres-orcamentos", "Três orçamentos", "rara", "v", [3, 15, 50], "solicitações",
            "Solicitações que você cotou com 3 propostas ou mais.", "Comparar é o que garante o melhor preço.", "etiqueta"),
        new("comprador-de-volume", "Comprador de volume", "epica", "v", [5, 30, 100], "OCs",
            "OCs emitidas por você.", "Cada OC é uma necessidade atendida.", "arquivo"),
        new("negociador", "Negociador", "epica", "p", [1000, 10000, 50000], "R$",
            "Economia nas suas OCs: média das propostas menos a proposta escolhida.", "Negociar bem é dinheiro que fica na empresa.", "economia",
            "A diferença entre o que pediram e o que você pagou conta pontos."),
        new("bom-de-papo", "Bom de papo", "comum", "v", [10, 50, 200], "mensagens",
            "Mensagens enviadas na conversa das solicitações.", "Combinar pelo card evita retrabalho e e-mail perdido.", "conversa"),
        new("cara-do-time", "Cara do time", "comum", "v", null, null,
            "Colocou foto no perfil.", "Fica mais fácil saber com quem você está falando.", "camera"),
        new("madrugador", "Madrugador", "rara", "s", null, null,
            "Enviou uma solicitação antes das 7h.", "Tem gente que começa o dia antes de todo mundo.", "sol"),
        new("clube-do-milhao", "Clube do milhão", "lendaria", "s", [1_000_000], "R$",
            "R$ 1 milhão em OCs emitidas por você.", "Poucos chegam aqui.", "moeda"),
    ];

    public static int NivelPara(Insignia insignia, decimal valor)
    {
        if (insignia.Niveis is not { Length: > 1 } niveis) return valor >= (insignia.Niveis?[0] ?? 1) ? 0 : -1;
        var nivel = -1;
        for (var i = 0; i < niveis.Length; i++) if (valor >= niveis[i]) nivel = i + 1;
        return nivel;
    }
}
