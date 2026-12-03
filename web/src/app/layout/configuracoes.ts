import { InsigniasService, MedalhaPerfil, MinhaInsignia, perfil } from '../core/insignias';
import { Medalha } from '../shared/medalha';
import { Component, computed, effect, ElementRef, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { AparenciaService } from '../core/aparencia';
import { AuthService } from '../core/auth';
import { AvisosService } from '../core/avisos';
import { MenuService } from '../core/menu';
import { PerfilService } from '../core/perfil';
import { PreferenciasService } from '../core/preferencias';
import { EscolhaTema, TemaService } from '../core/tema';
import { Atalhos } from '../shared/atalhos';
import { ForcaSenha, senhaForte } from '../shared/forca-senha';
import { digitos, formatarTelefone, iniciais } from '../shared/formatos';
import { Icone, NomeIcone } from '../shared/icone';
import { FotoPerfil } from './foto-perfil';

export type SecaoConfig = 'geral' | 'conta' | 'seguranca' | 'aparencia' | 'ajuda' | 'sobre';
export const CHAVE_PAGINA_INICIAL = 'geral.inicial';

const secoes: { id: SecaoConfig; rotulo: string; icone: NomeIcone }[] = [
  { id: 'geral', rotulo: 'Geral', icone: 'engrenagem' },
  { id: 'conta', rotulo: 'Conta', icone: 'usuario' },
  { id: 'seguranca', rotulo: 'Segurança', icone: 'escudo' },
  { id: 'aparencia', rotulo: 'Aparência', icone: 'ajustes' },
];

const temas: { id: EscolhaTema; rotulo: string; icone: NomeIcone }[] = [
  { id: 'sistema', rotulo: 'Sistema', icone: 'monitor' },
  { id: 'claro', rotulo: 'Claro', icone: 'sol' },
  { id: 'escuro', rotulo: 'Escuro', icone: 'lua' },
];

const lados = [{ id: 'esquerda' as const, rotulo: 'Esquerda' }, { id: 'direita' as const, rotulo: 'Direita' }];
const tamanhos = [{ id: 'p' as const, rotulo: 'Pequeno' }, { id: 'm' as const, rotulo: 'Normal' }, { id: 'g' as const, rotulo: 'Grande' }];
const fontes = [
  { id: 'inter' as const, rotulo: 'Inter', familia: "'Inter', sans-serif" },
  { id: 'roboto' as const, rotulo: 'Roboto', familia: "'Roboto', sans-serif" },
  { id: 'sistema' as const, rotulo: 'Do sistema', familia: "system-ui, 'Segoe UI', sans-serif" },
];

const duvidas: { pergunta: string; resposta: string }[] = [
  { pergunta: 'Como acho uma tela rápido?', resposta: 'Passe o mouse no menu lateral para abrir os grupos. As telas que você mais usa podem virar atalhos no Início: em Aparência, "Escolher atalhos".' },
  { pergunta: 'Como deixo o menu do meu jeito?', resposta: 'Em Aparência, escolha Recolhido (abre ao passar o mouse) ou Sempre aberto. Ctrl + B alterna entre os dois, e a seta de cada grupo o recolhe.' },
  { pergunta: 'Como personalizo o Início?', resposta: 'Use "Adicionar elemento" para trazer números, listas e gráficos. Arraste pela alça para mudar a ordem e use o ⋯ para trocar o tamanho ou remover.' },
  { pergunta: 'Como escolho quais filtros aparecem?', resposta: 'No botão de ajustes ao lado dos filtros, marque o que fica Na barra e o que fica No menu. "Personalizar" fixa, tira e redefine; a escolha fica salva para você.' },
  { pergunta: 'Quem aprova a minha solicitação?', resposta: 'Ao escolher a proposta, você vê só os aprovadores com alçada para o valor, o departamento e a filial. O gestor do aprovador também pode decidir, como superior.' },
  { pergunta: 'Minha solicitação foi reprovada. E agora?', resposta: 'Abra o card: o motivo aparece no alerta e na Rota de aprovação. Você pode reabrir a escolha e enviar outra proposta.' },
  { pergunta: 'Como converso sobre uma solicitação?', resposta: 'No card, clique em Conversa. Quem vê a solicitação participa, e as mensagens não lidas aparecem na lista e no quadro.' },
  { pergunta: 'Esqueci a minha senha.', resposta: 'Na tela de entrada, use "Esqueci minha senha". Se já estiver dentro, vá em Segurança e escolha "Por e-mail" para receber o link.' },
];

@Component({
  selector: 'of-configuracoes',
  imports: [Icone, FotoPerfil, Atalhos, ForcaSenha, Medalha],
  templateUrl: './configuracoes.html',
  styleUrl: './configuracoes.css',
})
export class Configuracoes {
  protected readonly auth = inject(AuthService);
  protected readonly tema = inject(TemaService);
  protected readonly menu = inject(MenuService);
  protected readonly aparencia = inject(AparenciaService);
  private readonly perfilServico = inject(PerfilService);
  private readonly preferencias = inject(PreferenciasService);
  private readonly avisos = inject(AvisosService);
  protected readonly insignias = inject(InsigniasService);
  protected readonly maxDestaques = 6;
  protected readonly perfilMedalha = (m: MinhaInsignia): MedalhaPerfil => perfil(m);
  protected readonly emDestaque = (id: string) => this.insignias.conquistasPerfil().destaque.some(d => d.id === id);

  protected alternarDestaque(m: MedalhaPerfil): void {
    const cp = this.insignias.conquistasPerfil();
    const destaque = cp.destaque.some(d => d.id === m.id) ? cp.destaque.filter(d => d.id !== m.id) : [...cp.destaque, m].slice(0, this.maxDestaques);
    this.insignias.salvarPerfil({ mostrar: cp.mostrar, destaque });
  }

  readonly aberto = input(false);
  readonly secao = input<SecaoConfig>('geral');
  readonly fechado = output<void>();

  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  protected readonly secoes = secoes;
  protected readonly temas = temas;
  protected readonly lados = lados;
  protected readonly tamanhos = tamanhos;
  protected readonly fontes = fontes;
  protected readonly ativa = linkedSignal(() => this.secao());
  protected readonly perfil = this.perfilServico.perfil;
  protected readonly iniciais = iniciais;
  protected readonly formatar = formatarTelefone;

  protected readonly paginas = computed(() => [
    { url: '/', rotulo: 'Acompanhamento' },
    ...this.auth.menu().flatMap(g => g.itens.map(i => ({ url: i.url, rotulo: `${i.modulo} · ${g.grupo}` }))),
  ].filter((p, i, lista) => lista.findIndex(o => o.url === p.url) === i));
  protected readonly paginaInicial = signal('/');

  protected readonly administrador = computed(() => this.auth.usuario()?.permissoes.some(p => p.idModulo === 10) ?? false);
  protected readonly celular = linkedSignal(() => this.perfil()?.celular ?? '');
  protected readonly telefone = linkedSignal(() => this.perfil()?.telefone ?? '');
  protected readonly mudouContato = computed(() => this.celular() !== (this.perfil()?.celular ?? '') || this.telefone() !== (this.perfil()?.telefone ?? ''));
  protected readonly salvandoContato = signal(false);
  protected readonly fotoAberta = signal(false);
  protected readonly atalhosAbertos = signal(false);

  protected readonly porEmail = signal(false);
  protected readonly atual = signal('');
  protected readonly nova = signal('');
  protected readonly confirmacao = signal('');
  protected readonly salvandoSenha = signal(false);
  protected readonly envio = signal<'pronto' | 'enviando' | 'enviado'>('pronto');

  protected readonly busca = signal('');
  protected readonly duvidaAberta = signal<number | null>(null);
  protected readonly duvidas = computed(() => {
    const termo = this.busca().trim().toLowerCase();
    return duvidas.map((d, i) => ({ ...d, i })).filter(d => !termo || `${d.pergunta} ${d.resposta}`.toLowerCase().includes(termo));
  });

  constructor() {
    effect(() => {
      const dialogo = this.dialogo().nativeElement;
      if (this.aberto() && !dialogo.open) {
        dialogo.showModal();
        this.ativa.set(this.secao());
        this.envio.set('pronto');
        this.perfilServico.carregar().catch(erro => this.avisos.erro(erro));
        this.preferencias.ler(CHAVE_PAGINA_INICIAL).then(v => this.paginaInicial.set(v || '/'));
      }
      if (!this.aberto() && dialogo.open) dialogo.close();
    });
  }

  protected cliqueFora(evento: MouseEvent): void {
    if (evento.target === this.dialogo().nativeElement) this.dialogo().nativeElement.close();
  }

  protected fechar(): void {
    this.dialogo().nativeElement.close();
  }

  protected restaurarAparencia(): void {
    this.aparencia.restaurar();
    this.menu.definirFixo(false);
    this.avisos.sucesso('Aparência restaurada');
  }

  protected definirPaginaInicial(url: string): void {
    this.paginaInicial.set(url);
    this.preferencias.gravar(CHAVE_PAGINA_INICIAL, url === '/' ? null : url);
    this.avisos.sucesso('Página inicial salva');
  }

  protected digitar(campo: 'celular' | 'telefone', valor: string): void {
    (campo === 'celular' ? this.celular : this.telefone).set(digitos(valor).slice(0, 11));
  }

  protected async salvarContato(): Promise<void> {
    if (![this.celular(), this.telefone()].every(t => !t || t.length === 10 || t.length === 11)) {
      this.avisos.info('Telefone e celular precisam ter DDD e 8 ou 9 dígitos.');
      return;
    }
    this.salvandoContato.set(true);
    try {
      await this.perfilServico.salvarContato(this.telefone() || null, this.celular() || null);
      this.avisos.sucesso('Contato atualizado');
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.salvandoContato.set(false);
    }
  }

  protected async alterarSenha(): Promise<void> {
    if (!this.atual() || !senhaForte(this.nova()) || this.nova() !== this.confirmacao()) {
      this.avisos.info('Preencha a senha atual e uma nova senha que cumpra todos os itens.');
      return;
    }
    this.salvandoSenha.set(true);
    try {
      await this.auth.trocarSenha(this.atual(), this.nova());
      this.avisos.sucesso('Senha alterada');
      this.atual.set('');
      this.nova.set('');
      this.confirmacao.set('');
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.salvandoSenha.set(false);
    }
  }

  protected async enviarLink(): Promise<void> {
    const login = this.auth.usuario()?.login;
    if (!login) return;
    this.envio.set('enviando');
    try {
      await this.auth.esqueciSenha(login);
      this.envio.set('enviado');
    } catch (erro) {
      this.envio.set('pronto');
      this.avisos.erro(erro);
    }
  }
}
