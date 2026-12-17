import { Directive, ElementRef, inject, output } from '@angular/core';
import { formatarDecimal, lerDecimal } from './formatos';

export function mascararMoeda(texto: string): string {
  const limpo = texto.replace(/[^\d,]/g, '');
  const virgula = limpo.lastIndexOf(',');
  const inteiro = (virgula < 0 ? limpo : limpo.slice(0, virgula)).replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  const milhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return virgula < 0 ? milhar : `${milhar || '0'},${limpo.slice(virgula + 1).replace(/\D/g, '').slice(0, 2)}`;
}

@Directive({
  selector: 'input[ofMoeda]',
  host: { inputmode: 'decimal', autocomplete: 'off', '(input)': 'digitar($event)', '(blur)': 'completar()' },
})
export class CampoMoeda {
  readonly moeda = output<string>();
  private readonly campo = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  protected digitar(evento: Event): void {
    const { inputType, data } = evento as InputEvent;
    let { value, selectionStart } = this.campo;
    const cursor = selectionStart ?? value.length;
    if (data === '.' && (inputType === 'insertText' || inputType === 'insertCompositionText')) value = value.slice(0, cursor - 1) + ',' + value.slice(cursor);
    else if (inputType === 'insertCompositionText' && data?.endsWith('.') && !value.includes(',')) value = value.slice(0, cursor - 1) + ',' + value.slice(cursor);
    else if (inputType?.startsWith('insert') && (data ?? '..').length > 1 && !value.includes(',')) value = value.replace(/\.(\d{1,2})$/, ',$1');
    const aDireita = value.slice(cursor).replace(/\D/g, '').length;
    const novo = mascararMoeda(value);
    this.campo.value = novo;
    let pos = novo.length;
    for (let n = 0; pos > 0 && n < aDireita; pos--) if (/\d/.test(novo[pos - 1])) n++;
    this.campo.setSelectionRange(pos, pos);
    this.moeda.emit(novo);
  }

  protected completar(): void {
    const valor = lerDecimal(this.campo.value);
    if (valor === null || Number.isNaN(valor)) return;
    this.campo.value = formatarDecimal(valor);
    this.moeda.emit(this.campo.value);
  }
}
