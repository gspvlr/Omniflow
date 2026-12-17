import { Component, computed, ElementRef, forwardRef, inject, input, linkedSignal, model, signal, viewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { caixaSemZoom, telaSemZoom } from '../core/aparencia';
import { Icone } from './icone';

const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function iso(data: Date): string {
  return data.toLocaleDateString('sv-SE');
}

function formatar(valor: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor.split('-').reverse().join('/') : '';
}

function lerDigitado(texto: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!m) return null;
  const data = new Date(+m[3], +m[2] - 1, +m[1]);
  return data.getDate() === +m[1] && data.getMonth() === +m[2] - 1 ? iso(data) : null;
}

@Component({
  selector: 'of-data',
  imports: [Icone],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CampoData), multi: true }],
  template: `
    <span class="dat" [class.dat-aberto]="aberto()">
      <input type="text" inputmode="numeric" placeholder="dd/mm/aaaa" maxlength="10" autocomplete="off"
        [value]="texto()" [disabled]="desabilitado()" [attr.aria-label]="rotulo()" (input)="digitar($event)" (blur)="tocado()" (click)="abrirSeMouse()" (keydown.alt.arrowdown)="abrir()" />
      <button type="button" class="dat-botao" aria-label="Abrir calendário" [disabled]="desabilitado()" (click)="abrir()"><of-icone nome="calendario" /></button>
    </span>
    <div #pop popover class="dat-pop" role="dialog" aria-label="Escolher data" (toggle)="aberto.set($any($event).newState === 'open')">
      <div class="dat-topo">
        <button type="button" class="dat-nav" aria-label="Mês anterior" (click)="mudarMes(-1)"><of-icone nome="esquerda" /></button>
        <strong>{{ rotuloMes() }}</strong>
        <button type="button" class="dat-nav" aria-label="Próximo mês" (click)="mudarMes(1)"><of-icone nome="direita" /></button>
      </div>
      <div class="dat-grade" role="grid">
        @for (d of semana; track $index) { <span class="dat-semana" aria-hidden="true">{{ d }}</span> }
        @for (dia of dias(); track dia.iso) {
          <button type="button" class="dat-dia num" [class.dat-fora]="!dia.doMes" [class.dat-hoje]="dia.iso === hoje" [class.dat-escolhido]="dia.iso === valor()"
            [attr.aria-pressed]="dia.iso === valor()" [attr.aria-label]="dia.rotulo" (click)="escolher(dia.iso)">{{ dia.n }}</button>
        }
      </div>
      <div class="dat-rodape">
        <button type="button" (click)="escolher('')">Limpar</button>
        <button type="button" (click)="escolher(hoje)">Hoje</button>
      </div>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .dat { display: flex; align-items: center; height: 38px; border: 1px solid var(--borda-forte); border-radius: 9px; background: var(--campo-fundo); transition: border-color var(--t-3) var(--curva), box-shadow var(--t-3) var(--curva), background var(--t-3) var(--curva); }
    .dat:hover { border-color: var(--tinta-2); }
    .dat:focus-within, .dat-aberto { border-color: var(--acao); background: var(--superficie-solida); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .dat input { flex: 1; min-width: 0; height: 100%; padding: 0 0 0 11px; border: 0; outline: 0; background: transparent; color: var(--tinta); font: inherit; font-variant-numeric: tabular-nums; }
    .dat input::placeholder { color: var(--tinta-2); opacity: .7; }
    .dat-botao { width: 34px; height: 100%; display: grid; place-items: center; border: 0; background: transparent; color: var(--tinta-2); font-size: 15px; cursor: pointer; }
    .dat-botao:hover { color: var(--acao); }
    .dat-pop { position: fixed; inset: auto; margin: 0; width: min(292px, calc(100vw / var(--zoom, 1) - 16px)); max-height: calc(var(--vvh, 100dvh) - 16px); overflow-y: auto; padding: 12px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-elevada); color: var(--tinta); box-shadow: var(--sombra-elevada); }
    .dat-pop:popover-open { animation: dat-entrar var(--dur-pop) var(--curva) var(--atraso) backwards; transform-origin: top left; }
    .dat-topo { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
    .dat-topo strong { font-size: 15px; font-weight: 600; }
    .dat-nav { width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: 8px; background: transparent; color: var(--tinta-2); cursor: pointer; }
    .dat-nav:hover { background: var(--hover); color: var(--tinta); }
    .dat-grade { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
    .dat-semana { height: 26px; display: grid; place-items: center; font-size: 12.5px; font-weight: 600; color: var(--tinta-2); }
    .dat-dia { height: 34px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--tinta); font: inherit; font-size: 14.5px; cursor: pointer; transition: background var(--t-2) var(--curva); }
    .dat-dia:hover { background: var(--hover); }
    .dat-fora { color: var(--tinta-2); opacity: .5; }
    .dat-hoje { border-color: var(--acao); color: var(--acao); font-weight: 600; }
    .dat-escolhido, .dat-escolhido:hover { background: var(--primario); border-color: var(--primario); color: var(--primario-texto); font-weight: 600; opacity: 1; }
    .dat-rodape { display: flex; justify-content: space-between; margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--borda); }
    .dat-rodape button { padding: 6px 8px; border: 0; border-radius: 6px; background: transparent; color: var(--acao); font: inherit; font-size: 14.5px; font-weight: 600; cursor: pointer; }
    .dat-rodape button:hover { background: var(--hover); }
    @keyframes dat-entrar { from { opacity: 0; transform: translateY(-6px) scale(.96); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .dat-pop:popover-open { animation: none; } }
  `,
})
export class CampoData implements ControlValueAccessor {
  readonly valor = model('');
  readonly rotulo = input<string | null>(null);
  protected readonly desabilitado = signal(false);
  protected readonly aberto = signal(false);
  protected readonly texto = linkedSignal(() => formatar(this.valor()));
  protected readonly semana = SEMANA;
  protected readonly hoje = iso(new Date());
  protected readonly mes = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  protected readonly rotuloMes = computed(() => {
    const texto = this.mes().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  });
  protected readonly dias = computed(() => {
    const primeiro = this.mes();
    const inicio = new Date(primeiro.getFullYear(), primeiro.getMonth(), 1 - primeiro.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
      return { iso: iso(d), n: d.getDate(), doMes: d.getMonth() === primeiro.getMonth(), rotulo: d.toLocaleDateString('pt-BR', { dateStyle: 'full' }) };
    });
  });

  private readonly pop = viewChild.required<ElementRef<HTMLElement>>('pop');
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private aoMudar: (valor: string) => void = () => {};
  private aoTocar: () => void = () => {};

  writeValue(valor: string | null): void {
    this.valor.set(valor ?? '');
  }

  registerOnChange(fn: (valor: string) => void): void {
    this.aoMudar = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.aoTocar = fn;
  }

  setDisabledState(desabilitado: boolean): void {
    this.desabilitado.set(desabilitado);
  }

  protected digitar(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const numeros = campo.value.replace(/\D/g, '').slice(0, 8);
    const mascarado = [numeros.slice(0, 2), numeros.slice(2, 4), numeros.slice(4)].filter(Boolean).join('/');
    campo.value = mascarado;
    this.texto.set(mascarado);
    const lido = mascarado ? lerDigitado(mascarado) : '';
    if (lido !== null) this.definir(lido);
    else if (this.valor()) this.definir('');
  }

  protected tocado(): void {
    if (this.texto() && !lerDigitado(this.texto())) this.texto.set(formatar(this.valor()));
    this.aoTocar();
  }

  protected abrirSeMouse(): void {
    if (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches) return;
    this.abrir(false);
  }

  protected abrir(focar = true): void {
    const pop = this.pop().nativeElement;
    if (pop.matches(':popover-open')) return;
    const base = this.valor() ? new Date(this.valor() + 'T12:00') : new Date();
    this.mes.set(new Date(base.getFullYear(), base.getMonth(), 1));
    pop.showPopover();
    const caixa = caixaSemZoom(this.elemento.nativeElement);
    const tela = telaSemZoom();
    const altura = pop.offsetHeight;
    const largura = pop.offsetWidth;
    if (tela.largura <= 600 || tela.altura <= 460) {
      pop.style.top = `${Math.max(8, (tela.altura - altura) / 2)}px`;
      pop.style.left = `${Math.max(8, (tela.largura - largura) / 2)}px`;
    } else {
      const cabeEmbaixo = caixa.bottom + 6 + altura <= tela.altura;
      pop.style.top = `${Math.max(8, cabeEmbaixo ? caixa.bottom + 6 : caixa.top - altura - 6)}px`;
      pop.style.left = `${Math.max(8, Math.min(caixa.left, tela.largura - largura - 8))}px`;
    }
    if (focar) pop.querySelector<HTMLElement>('.dat-escolhido, .dat-hoje')?.focus();
  }

  protected mudarMes(passo: number): void {
    this.mes.update(m => new Date(m.getFullYear(), m.getMonth() + passo, 1));
  }

  protected escolher(valor: string): void {
    this.definir(valor);
    this.texto.set(formatar(valor));
    this.pop().nativeElement.hidePopover();
    this.aoTocar();
  }

  private definir(valor: string): void {
    this.valor.set(valor);
    this.aoMudar(valor);
  }
}
