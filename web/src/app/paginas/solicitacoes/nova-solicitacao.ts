import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth';
import { AvisosService, errosPorCampo } from '../../core/avisos';
import { Opcao, Prioridade, SolicitacaoDados } from '../../core/modelos';
import { Cabecalho } from '../../shared/cabecalho';
import { CampoData } from '../../shared/campo-data';
import { Icone } from '../../shared/icone';
import { BuscaPessoa, Pessoa } from '../../shared/busca-pessoa';
import { reduzirImagem } from '../../shared/imagem';
import { prioridades } from './apresentacao';
import { SolicitacoesService } from './solicitacoes.service';

const MODULO_SOLICITACOES = 1;
const LADO_FOTO = 1024;

@Component({
  selector: 'of-nova-solicitacao',
  imports: [ReactiveFormsModule, DatePipe, Cabecalho, CampoData, Icone, BuscaPessoa],
  host: { '[class.nsl-dialogo]': 'emDialogo()' },
  templateUrl: './nova-solicitacao.html',
  styleUrl: './nova-solicitacao.css',
})
export class NovaSolicitacao implements OnInit {
  private readonly servico = inject(SolicitacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder).nonNullable;
  readonly emDialogo = input(false);
  readonly fechar = output<void>();

  protected readonly prioridades = prioridades;
  protected readonly departamentos = signal<(Opcao & { centroCusto?: string | null })[]>([]);
  protected readonly categorias = signal<Opcao[]>([]);
  protected readonly centros = computed(() => [...new Set(this.departamentos().map(d => d.centroCusto).filter((c): c is string => !!c))].sort());
  protected readonly filiais = computed(() => this.auth.filiaisDoModulo(MODULO_SOLICITACOES));
  protected readonly salvando = signal(false);
  protected readonly erros = signal<Record<string, string>>({});
  protected readonly etapasForm = [
    { n: 1, titulo: 'Identificação' },
    { n: 2, titulo: 'Itens' },
    { n: 3, titulo: 'Revisão' },
  ];
  protected readonly opcoesDepartamento = computed<Pessoa[]>(() => this.departamentos().map(d => ({ id: d.id, nome: d.nome, detalhe: d.centroCusto ? 'Centro de custo ' + d.centroCusto : null })));
  protected readonly opcoesFilial = computed<Pessoa[]>(() => this.filiais().map(f => ({ id: f.id, nome: f.nome })));
  protected readonly etapa = signal(1);
  protected readonly etapaMaxima = signal(1);
  protected readonly tentouEtapa = signal(false);
  private readonly camposAbertos = signal(new Map<AbstractControl, Set<string>>());
  private readonly versaoForm = signal(0);
  protected readonly pendencias = computed(() => {
    this.versaoForm();
    return this.pendenciasDa(this.etapa());
  });

  protected readonly form = this.fb.group({
    titulo: ['', [Validators.required, Validators.maxLength(150)]],
    justificativa: [''],
    idDepartamento: [0, Validators.min(1)],
    idFilial: [0, Validators.min(1)],
    centroCusto: ['', Validators.required],
    prioridade: ['NORMAL' as Prioridade],
    dataNecessidade: [this.diasAFrente(7)],
    itens: this.fb.array([this.novoItem()]),
  });

  get itens(): FormArray {
    return this.form.controls.itens;
  }

  async ngOnInit(): Promise<void> {
    const usuario = this.auth.usuario();
    const filial = this.filiais().find(f => f.id === usuario?.idFilial) ?? this.filiais()[0];
    this.servico.categorias().then(c => this.categorias.set(c)).catch(() => {});
    this.departamentos.set(await this.servico.departamentos().catch(() => []));
    this.form.controls.idDepartamento.valueChanges.subscribe(id => this.sugerirCentro(id));
    this.form.patchValue({ idDepartamento: usuario?.idDepartamento ?? 0, idFilial: filial?.id ?? 0 });
  }

  private sugerirCentro(id: number): void {
    const atual = this.form.controls.centroCusto.value.trim();
    const sugerido = this.departamentos().find(d => d.id === id)?.centroCusto ?? '';
    if (!atual || this.centros().includes(atual)) this.form.controls.centroCusto.setValue(sugerido);
  }

  protected continuar(): void {
    this.versaoForm.update(v => v + 1);
    if (this.pendenciasDa(this.etapa()).length) {
      this.tentouEtapa.set(true);
      return;
    }
    this.tentouEtapa.set(false);
    this.etapa.update(e => Math.min(e + 1, 3));
    this.etapaMaxima.update(m => Math.max(m, this.etapa()));
  }

  protected voltar(): void {
    this.tentouEtapa.set(false);
    this.etapa.update(e => Math.max(e - 1, 1));
  }

  protected irPara(n: number): void {
    if (n > this.etapaMaxima()) return;
    this.tentouEtapa.set(false);
    this.etapa.set(n);
  }

  protected nomeDepartamento(id: number): string {
    return this.departamentos().find(d => d.id === id)?.nome ?? '—';
  }

  protected nomeCategoria(id: number): string {
    return this.categorias().find(c => c.id === id)?.nome ?? '';
  }

  protected resumoEtapa(n: number): string {
    this.versaoForm();
    const v = this.form.getRawValue();
    if (n === 1) return v.titulo.trim() || 'Título, prazo e destino';
    if (n === 2) return this.itens.length === 1 && !v.itens[0].descricao.trim() ? 'O que comprar' : `${this.itens.length} ${this.itens.length === 1 ? 'item' : 'itens'}`;
    return 'Conferir e enviar';
  }

  protected prazoTexto(): string {
    const d = this.form.controls.dataNecessidade.value;
    if (!d) return '';
    const [a, m, dia] = d.slice(0, 10).split('-').map(Number);
    const hoje = new Date();
    const dias = Math.round((new Date(a, m - 1, dia).getTime() - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime()) / 86400000);
    return dias < 0 ? 'data já passou' : dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ${dias} dias`;
  }

  protected nomeFilial(id: number): string {
    return this.filiais().find(f => f.id === id)?.nome ?? '—';
  }

  protected erro(campo: string): string | undefined {
    return this.erros()[campo];
  }

  protected adicionarItem(): void {
    this.itens.push(this.novoItem());
  }

  protected removerItem(indice: number): void {
    if (this.itens.length > 1) this.itens.removeAt(indice);
  }

  protected cancelar(): void {
    if (this.emDialogo()) this.fechar.emit();
    else this.router.navigate(['/solicitacoes']);
  }

  protected async salvar(): Promise<void> {
    const etapaComFalta = [1, 2].find(e => this.pendenciasDa(e).length);
    if (etapaComFalta) {
      this.etapa.set(etapaComFalta);
      this.tentouEtapa.set(true);
      this.versaoForm.update(v => v + 1);
      return;
    }
    this.salvando.set(true);
    this.erros.set({});
    try {
      const { id } = await this.servico.criar(this.dadosDoForm());
      this.avisos.sucesso('Solicitação enviada para cotação');
      await this.router.navigate(['/solicitacoes'], { queryParams: { sc: id } });
      this.fechar.emit();
    } catch (erro) {
      const erros = errosPorCampo(erro);
      this.erros.set(erros);
      const chaves = Object.keys(erros);
      if (chaves.some(c => !c.startsWith('itens'))) this.etapa.set(1);
      else if (chaves.length) this.etapa.set(2);
      this.avisos.erro(erro);
    } finally {
      this.salvando.set(false);
    }
  }

  protected referencias(item: AbstractControl): { especificacao: boolean; link: boolean; imagem: boolean } {
    const abertos = this.camposAbertos();
    return {
      especificacao: !!item.get('especificacao')?.value || abertos.has(item) && abertos.get(item)!.has('especificacao'),
      link: !!item.get('link')?.value || abertos.has(item) && abertos.get(item)!.has('link'),
      imagem: !!item.get('imagem')?.value,
    };
  }

  protected mostrarCampo(item: AbstractControl, campo: string): void {
    this.camposAbertos.update(m => new Map(m).set(item, new Set([...(m.get(item) ?? []), campo])));
  }

  protected async escolherFoto(item: AbstractControl, evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0];
    entrada.value = '';
    if (!arquivo) return;
    if (arquivo.size > 15 * 1024 * 1024) {
      this.avisos.info('Escolha uma imagem de até 15 MB.');
      return;
    }
    try {
      item.get('imagem')!.setValue((await reduzirImagem(arquivo, LADO_FOTO)).toDataURL('image/jpeg', 0.82));
    } catch {
      this.avisos.info('Não foi possível ler essa imagem. Tente JPEG, PNG ou WebP.');
    }
  }

  private pendenciasDa(etapa: number): string[] {
    const c = this.form.controls;
    if (etapa === 1) {
      return [
        !c.titulo.value.trim() ? 'Título' : '',
        !c.dataNecessidade.value ? 'Data de necessidade' : '',
        !c.idDepartamento.value ? 'Departamento' : '',
        !c.idFilial.value ? 'Filial' : '',
        !c.centroCusto.value.trim() ? 'Centro de custo' : '',
      ].filter(Boolean);
    }
    if (etapa === 2) {
      return this.itens.controls.flatMap((item, i) => [
        !String(item.get('descricao')?.value ?? '').trim() ? `Descrição do item ${i + 1}` : '',
        !(Number(item.get('quantidade')?.value) > 0) ? `Quantidade do item ${i + 1}` : '',
        !Number(item.get('idCategoria')?.value) ? `Categoria do item ${i + 1}` : '',
      ]).filter(Boolean);
    }
    return [];
  }

  private dadosDoForm(): SolicitacaoDados {
    const valor = this.form.getRawValue();
    return {
      ...valor,
      justificativa: valor.justificativa.trim() || null,
      centroCusto: valor.centroCusto.trim() || null,
      itens: valor.itens.map(i => ({ ...i, especificacao: i.especificacao.trim() || null, link: i.link.trim() || null, imagem: i.imagem || null })),
    };
  }

  private novoItem() {
    return this.fb.group({
      descricao: ['', [Validators.required, Validators.maxLength(250)]],
      especificacao: [''],
      link: [''],
      imagem: [''],
      quantidade: [1, [Validators.required, Validators.min(0.0001)]],
      unidade: ['UN', [Validators.required, Validators.maxLength(10)]],
      idCategoria: [0, [Validators.min(1)]],
    });
  }

  private diasAFrente(dias: number): string {
    const data = new Date();
    data.setDate(data.getDate() + dias);
    return data.toLocaleDateString('sv-SE');
  }
}
