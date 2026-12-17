import { Component, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Endereco } from '../core/modelos';
import { digitos } from './formatos';

export const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];

export type GrupoEndereco = FormGroup<{ [K in keyof Endereco]: FormControl<string> }>;

export function grupoEndereco(): GrupoEndereco {
  const c = () => new FormControl('', { nonNullable: true });
  return new FormGroup({ cep: c(), logradouro: c(), numero: c(), complemento: c(), bairro: c(), cidade: c(), uf: c() });
}

export function formatarCep(valor: string | null | undefined): string {
  const d = digitos(valor).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export function enderecoDoGrupo(grupo: GrupoEndereco): Endereco {
  const v = grupo.getRawValue();
  const t = (s: string) => s.trim() || null;
  return { cep: digitos(v.cep) || null, logradouro: t(v.logradouro), numero: t(v.numero), complemento: t(v.complemento), bairro: t(v.bairro), cidade: t(v.cidade), uf: v.uf || null };
}

export function preencherGrupo(grupo: GrupoEndereco, e: Partial<Endereco> | null): void {
  grupo.reset({
    cep: formatarCep(e?.cep), logradouro: e?.logradouro ?? '', numero: e?.numero ?? '', complemento: e?.complemento ?? '',
    bairro: e?.bairro ?? '', cidade: e?.cidade ?? '', uf: e?.uf ?? '',
  });
}

export function linhaEndereco(e: Partial<Endereco> | null): string {
  if (!e?.logradouro) return '';
  return [[e.logradouro, e.numero].filter(Boolean).join(', '), e.complemento, e.bairro, e.cidade && e.uf ? `${e.cidade}/${e.uf}` : e.cidade || e.uf, e.cep ? `CEP ${formatarCep(e.cep)}` : null]
    .filter(Boolean)
    .join(' · ');
}

@Component({
  selector: 'of-campos-endereco',
  imports: [ReactiveFormsModule],
  template: `
    <div class="end" [formGroup]="grupo()">
      <label class="campo end-cep" [class.invalido]="cepInvalido()">
        <span>CEP</span>
        <span class="end-cep-campo">
          <input formControlName="cep" inputmode="numeric" placeholder="00000-000" maxlength="9" autocomplete="postal-code" (input)="mascarar()" (blur)="buscar()" (keydown.enter)="$event.preventDefault(); buscar()" />
          @if (situacao(); as s) { <small class="end-situacao" [class.end-erro]="s.erro">{{ s.texto }}</small> }
        </span>
      </label>
      <label class="campo end-logradouro"><span>Logradouro</span><input formControlName="logradouro" maxlength="150" autocomplete="address-line1" placeholder="Rua, avenida…" /></label>
      <label class="campo end-numero"><span>Número</span><input formControlName="numero" maxlength="10" placeholder="S/N" /></label>
      <label class="campo end-complemento"><span>Complemento</span><input formControlName="complemento" maxlength="60" placeholder="Sala, bloco, galpão" /></label>
      <label class="campo end-bairro"><span>Bairro</span><input formControlName="bairro" maxlength="80" /></label>
      <label class="campo end-cidade"><span>Cidade</span><input formControlName="cidade" maxlength="80" autocomplete="address-level2" /></label>
      <label class="campo end-uf"><span>UF</span>
        <select formControlName="uf"><option value="">—</option>@for (uf of ufs; track uf) { <option [value]="uf">{{ uf }}</option> }</select>
      </label>
    </div>
  `,
  styles: `
    .end { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 12px; }
    .end-cep { grid-column: span 2; }
    .end-logradouro { grid-column: span 4; }
    .end-numero { grid-column: span 1; }
    .end-complemento { grid-column: span 2; }
    .end-bairro { grid-column: span 3; }
    .end-cidade { grid-column: span 4; }
    .end-uf { grid-column: span 2; }
    .end-cep-campo { display: flex; flex-direction: column; gap: 4px; }
    .end-cep-campo input { width: 100%; }
    .end-situacao { font-size: 12.5px; color: var(--tinta-2); }
    .end-erro { color: var(--erro); }
    @media (max-width: 600px) {
      .end { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .end-cep, .end-logradouro, .end-bairro { grid-column: 1 / -1; }
      .end-numero, .end-uf { grid-column: span 1; }
      .end-complemento, .end-cidade { grid-column: span 2; }
    }
  `,
})
export class CamposEndereco {
  readonly grupo = input.required<GrupoEndereco>();
  protected readonly ufs = UFS;
  protected readonly situacao = signal<{ texto: string; erro: boolean } | null>(null);
  private ultimo = '';

  protected cepInvalido(): boolean {
    const d = digitos(this.grupo().controls.cep.value);
    return d.length > 0 && d.length < 8 && this.grupo().controls.cep.touched;
  }

  protected mascarar(): void {
    const controle = this.grupo().controls.cep;
    controle.setValue(formatarCep(controle.value), { emitEvent: false });
    if (digitos(controle.value).length === 8) this.buscar();
  }

  protected async buscar(): Promise<void> {
    const cep = digitos(this.grupo().controls.cep.value);
    if (cep.length !== 8 || cep === this.ultimo) return;
    this.ultimo = cep;
    this.situacao.set({ texto: 'Buscando…', erro: false });
    try {
      const resposta = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(6000) });
      const dados = await resposta.json();
      if (dados.erro) {
        this.situacao.set({ texto: 'CEP não encontrado', erro: true });
        return;
      }
      this.grupo().patchValue({ logradouro: dados.logradouro || this.grupo().controls.logradouro.value, bairro: dados.bairro || '', cidade: dados.localidade || '', uf: dados.uf || '' });
      this.grupo().markAsDirty();
      this.situacao.set({ texto: 'Endereço preenchido', erro: false });
      setTimeout(() => this.situacao.set(null), 2500);
    } catch {
      this.ultimo = '';
      this.situacao.set({ texto: 'Sem consulta: preencha à mão', erro: true });
    }
  }
}
