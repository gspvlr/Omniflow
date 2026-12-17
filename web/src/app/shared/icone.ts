import { Component, input } from '@angular/core';

const iconesModulo: Record<string, NomeIcone> = {
  inbox: 'caixa', scale: 'balanca', check: 'check', file: 'arquivo', users: 'usuarios',
  building: 'predio', layers: 'camadas', truck: 'caminhao', shield: 'escudo', mais: 'mais', key: 'chave', chart: 'grafico', trofeu: 'trofeu',
};

export function iconeModulo(nome: string | null | undefined): NomeIcone {
  return iconesModulo[nome ?? ''] ?? 'arquivo';
}

export type NomeIcone = 'usuario' | 'cadeado' | 'olho' | 'olho-fechado' | 'entrar' | 'email' | 'lua' | 'sol' | 'voltar' | 'check' | 'chave' | 'alerta' | 'info' | 'check-cheio' | 'alerta-cheio' | 'info-cheio' | 'planilha' | 'relatorio' | 'csv' | 'engrenagem' | 'telefone' | 'camera' | 'sair' | 'copiar' | 'lixo' | 'arrastar' | 'grafico' | 'moeda' | 'economia' | 'funil' | 'ajustes' | 'restaurar' | 'mapa' | 'etiqueta' | 'grade' | 'menos' | 'x' | 'estrela' | 'estrela-cheia' | 'mais' | 'seta' | 'baixar' | 'pino' | 'caixa' | 'esquerda' | 'direita' | 'casa' | 'balanca' | 'arquivo' | 'usuarios' | 'predio' | 'camadas' | 'caminhao' | 'escudo' | 'recolher' | 'calendario' | 'link' | 'expandir' | 'recolher-tela' | 'enviar' | 'conversa' | 'reticencias' | 'editar' | 'desfazer' | 'lista' | 'quadro' | 'relogio' | 'monitor' | 'ajuda' | 'codigo' | 'lupa' | 'impressora' | 'carrinho' | 'menu' | 'clipe' | 'imagem' | 'video' | 'pasta' | 'sino' | 'sino-off' | 'alternar-menu' | 'fogo' | 'trofeu' | 'abaixo' | 'acima';

@Component({
  selector: 'of-icone',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      @switch (nome()) {
        @case ('usuario') { <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /> }
        @case ('cadeado') { <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /> }
        @case ('olho') { <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /> }
        @case ('olho-fechado') { <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><path d="M1 1l22 22" /> }
        @case ('entrar') { <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><path d="M10 17l5-5-5-5" /><path d="M15 12H3" /> }
        @case ('email') { <rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 6-10 7L2 6" /> }
        @case ('lua') { <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /> }
        @case ('sol') { <circle cx="12" cy="12" r="5" /><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" /> }
        @case ('voltar') { <path d="M19 12H5" /><path d="m12 19-7-7 7-7" /> }
        @case ('check') { <path d="M20 6 9 17l-5-5" /> }
        @case ('pasta') { <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /> }
        @case ('alerta') { <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /> }
        @case ('info') { <circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /> }
        @case ('check-cheio') { <circle class="ico-cheio" cx="12" cy="12" r="11" /><path class="ico-recorte" d="m7.6 12.3 3 3 5.8-6.1" /> }
        @case ('alerta-cheio') { <circle class="ico-cheio" cx="12" cy="12" r="11" /><path class="ico-recorte" d="M12 7v6.2M12 16.9h.01" /> }
        @case ('info-cheio') { <circle class="ico-cheio" cx="12" cy="12" r="11" /><path class="ico-recorte" d="M12 11v5.9M12 7.1h.01" /> }
        @case ('planilha') { <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 12h8v6H8zM8 15h8M12 12v6" /> }
        @case ('relatorio') { <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 9h2M8 13h8M8 17h8" /> }
        @case ('csv') { <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h1.5M11.25 13h1.5M14.5 13h1.5M8 17h1.5M11.25 17h1.5M14.5 17h1.5" /> }
        @case ('engrenagem') { <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /> }
        @case ('telefone') { <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /> }
        @case ('clipe') { <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" /> }
        @case ('imagem') { <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21" /> }
        @case ('video') { <rect x="2" y="6" width="14" height="12" rx="2" /><path d="m22 8-6 4 6 4z" /> }
        @case ('camera') { <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /> }
        @case ('sair') { <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /> }
        @case ('copiar') { <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /> }
        @case ('lixo') { <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6" /> }
        @case ('arrastar') { <circle cx="9" cy="6" r="1.3" fill="currentColor" stroke="none" /><circle cx="15" cy="6" r="1.3" fill="currentColor" stroke="none" /><circle cx="9" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="15" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="9" cy="18" r="1.3" fill="currentColor" stroke="none" /><circle cx="15" cy="18" r="1.3" fill="currentColor" stroke="none" /> }
        @case ('grafico') { <path d="M12 20V10M18 20V4M6 20v-4" /> }
        @case ('moeda') { <path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /> }
        @case ('economia') { <path d="m23 18-9.5-9.5-5 5L1 6" /><path d="M17 18h6v-6" /> }
        @case ('funil') { <path d="M22 3H2l8 9.46V19l4 2v-8.54z" /> }
        @case ('ajustes') { <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" /> }
        @case ('restaurar') { <path d="M1 4v6h6" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" /> }
        @case ('mapa') { <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /> }
        @case ('etiqueta') { <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><path d="M7 7h.01" /> }
        @case ('grade') { <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /> }
        @case ('estrela') { <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /> }
        @case ('estrela-cheia') { <path fill="currentColor" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /> }
        @case ('mais') { <path d="M12 5v14M5 12h14" /> }
        @case ('menos') { <path d="M5 12h14" /> }
        @case ('seta') { <path d="M7 17 17 7M8 7h9v9" /> }
        @case ('baixar') { <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5M12 15V3" /> }
        @case ('pino') { <path d="M12 17v5M9 10.76V6h6v4.76l2 3.24H7z" /><path d="M8 2h8" /> }
        @case ('caixa') { <path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /> }
        @case ('esquerda') { <path d="m15 18-6-6 6-6" /> }
        @case ('direita') { <path d="m9 18 6-6-6-6" /> }
        @case ('casa') { <path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z" /> }
        @case ('balanca') { <path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z" /> }
        @case ('arquivo') { <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h5" /> }
        @case ('usuarios') { <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /> }
        @case ('predio') { <rect x="4" y="2" width="16" height="20" rx="2" /><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01" /> }
        @case ('camadas') { <path d="m12 2 10 5-10 5L2 7z" /><path d="m2 17 10 5 10-5M2 12l10 5 10-5" /> }
        @case ('caminhao') { <path d="M1 3h15v13H1zM16 8h4l3 3v5h-7z" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /> }
        @case ('escudo') { <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /> }
        @case ('recolher') { <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18M16 15l-3-3 3-3" /> }
        @case ('calendario') { <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /> }
        @case ('link') { <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /> }
        @case ('expandir') { <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /> }
        @case ('recolher-tela') { <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" /> }
        @case ('enviar') { <path d="m22 2-7 20-4-9-9-4z" /><path d="M22 2 11 13" /> }
        @case ('impressora') { <path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v8H6z" /> }
        @case ('carrinho') { <circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /> }
        @case ('conversa') { <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /> }
        @case ('reticencias') { <circle cx="5" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="19" cy="12" r="1.4" fill="currentColor" /> }
        @case ('editar') { <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" /> }
        @case ('desfazer') { <path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" /> }
        @case ('lista') { <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /> }
        @case ('quadro') { <rect x="3" y="3" width="5" height="18" rx="1.5" /><rect x="10" y="3" width="5" height="12" rx="1.5" /><rect x="17" y="3" width="4" height="8" rx="1.5" /> }
        @case ('relogio') { <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /> }
        @case ('monitor') { <rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /> }
        @case ('ajuda') { <circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /> }
        @case ('codigo') { <path d="m16 18 6-6-6-6M8 6l-6 6 6 6" /> }
        @case ('lupa') { <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /> }
        @case ('x') { <path d="M18 6 6 18M6 6l12 12" /> }
        @case ('chave') { <circle cx="7.5" cy="15.5" r="5.5" /><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3" /> }
        @case ('menu') { <path d="M4 6h16M4 12h16M4 18h16" /> }
        @case ('sino') { <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /> }
        @case ('sino-off') { <path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7M10.3 21a1.94 1.94 0 0 0 3.4 0M2 2l20 20" /> }
        @case ('alternar-menu') { <rect x="3" y="4" width="18" height="16" rx="3.5" /><path d="M9 4.6v14.8" /><path class="ico-cheio" d="M16.6 8.6 12.6 12l4 3.4z" /> }
        @case ('fogo') { <path class="ico-cheio" d="M13.5 1.7s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 8.53 4 11.6 4 15c0 4.42 3.58 8 8 8s8-3.58 8-8C20 9.6 17.41 4.8 13.5 1.7M11.7 20c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8" /> }
        @case ('trofeu') { <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z" /> }
        @case ('abaixo') { <path d="m6 9 6 6 6-6" /> }
        @case ('acima') { <path d="m18 15-6-6-6 6" /> }
      }
    </svg>
  `,
  styles: `
    :host { display: inline-flex; width: 1em; height: 1em; }
    svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .ico-cheio { fill: currentColor; stroke: none; }
    .ico-recorte { stroke: var(--icone-recorte, var(--superficie-solida)); stroke-width: 2.4; }
  `,
})
export class Icone {
  readonly nome = input.required<NomeIcone>();
}
