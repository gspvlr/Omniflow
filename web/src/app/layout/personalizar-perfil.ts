import { Component, computed, inject, input, output } from '@angular/core';
import { AuthService } from '../core/auth';
import { CAPA_PADRAO, CAPAS, PerfilService, urlCapa } from '../core/perfil';
import { Dialogo } from '../shared/dialogo';
import { iniciais } from '../shared/formatos';
import { Icone } from '../shared/icone';

@Component({
  selector: 'of-personalizar-perfil',
  imports: [Dialogo, Icone],
  template: `
    <of-dialogo titulo="Personalizar perfil" [largo]="true" [aberto]="aberto()" (fechado)="fechado.emit()">
      <div class="ppf">
        <div class="ppf-opcoes">
          <section class="ppf-grupo">
            <h3>Foto de perfil</h3>
            <div class="ppf-linha">
              <span class="ppf-foto">@if (usuario()?.foto; as f) { <img [src]="f" alt="" /> } @else { {{ iniciais(usuario()?.nome ?? '') }} }</span>
              <button type="button" class="btn" (click)="trocarFoto.emit()"><of-icone nome="camera" /> {{ usuario()?.foto ? 'Trocar foto' : 'Enviar foto' }}</button>
            </div>
          </section>
          <section class="ppf-grupo">
            <h3>Capa</h3>
            <p class="ppf-ajuda">Aparece no seu menu e no cartão que os colegas veem ao passar o mouse no seu nome.</p>
            <div class="ppf-grade" role="radiogroup" aria-label="Capa do perfil">
              @for (c of capas; track c.slug) {
                @let marcada = perfil.capa() === c.slug;
                <button type="button" role="radio" class="ppf-tile" [class.ppf-on]="marcada" [attr.aria-checked]="marcada" [attr.aria-label]="c.nome"
                  [style.background-image]="'url(' + url(c.slug) + ')'" (click)="perfil.salvarCapa(c.slug)">
                  @if (c.slug === padrao) { <span class="ppf-selo">Padrão</span> }
                  @if (marcada) { <i aria-hidden="true"><of-icone nome="check" /></i> }
                  <span class="ppf-nome">{{ c.nome }}</span>
                </button>
              }
            </div>
          </section>
        </div>
        <aside class="ppf-previa" aria-label="Prévia do seu perfil">
          <span class="ppf-rot">Prévia</span>
          <div class="ppf-card">
            <div class="ppf-card-capa" [style.background-image]="'url(' + url(perfil.capa()) + ')'"></div>
            <div class="ppf-card-corpo">
              <span class="ppf-foto ppf-foto-grande">@if (usuario()?.foto; as f) { <img [src]="f" alt="" /> } @else { {{ iniciais(usuario()?.nome ?? '') }} }</span>
              <strong>{{ usuario()?.nome }}</strong>
              @if (perfil.perfil()?.cargo; as c) { <span>{{ c }}</span> }
            </div>
          </div>
        </aside>
      </div>
      <ng-container rodape>
        <button type="button" class="btn btn-primario" (click)="fechado.emit()"><of-icone nome="check" /> Concluir</button>
      </ng-container>
    </of-dialogo>
  `,
  styles: `
    .ppf { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 22px; }
    .ppf-opcoes { display: flex; flex-direction: column; gap: 22px; min-width: 0; }
    .ppf-grupo h3 { margin: 0 0 8px; font-size: 14.5px; font-weight: 650; }
    .ppf-ajuda { margin: -4px 0 10px; color: var(--tinta-2); font-size: 13px; }
    .ppf-linha { display: flex; align-items: center; gap: 14px; }
    .ppf-foto { flex: none; display: grid; place-items: center; width: 56px; height: 56px; overflow: hidden; border-radius: 50%; background: var(--ciano-fundo); color: var(--acao); font-size: 18px; font-weight: 700; }
    .ppf-foto img { width: 100%; height: 100%; object-fit: cover; }
    .ppf-grade { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .ppf-tile { position: relative; aspect-ratio: 7 / 2; padding: 0; overflow: hidden; border: 2px solid transparent; border-radius: 12px; background: var(--neutro-fundo) center / cover no-repeat; cursor: pointer; box-shadow: 0 0 0 1px var(--borda); transition: border-color var(--t-2) var(--curva), box-shadow var(--t-2) var(--curva); }
    .ppf-tile:hover { box-shadow: 0 0 0 1px var(--borda-forte), var(--sombra); }
    .ppf-on { border-color: var(--acao); }
    .ppf-tile i { position: absolute; top: 6px; right: 6px; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--primario); color: var(--primario-texto); font-size: 12px; }
    .ppf-selo { position: absolute; top: 6px; left: 6px; padding: 1px 8px; border-radius: 99px; background: rgba(0, 0, 0, .55); color: #fff; font-size: 11px; font-weight: 600; }
    .ppf-nome { position: absolute; left: 8px; bottom: 6px; padding: 1px 8px; border-radius: 99px; background: rgba(0, 0, 0, .65); color: #fff; font-size: 11.5px; font-weight: 600; }
    .ppf-previa { display: flex; flex-direction: column; gap: 8px; }
    .ppf-rot { color: var(--tinta-2); font-size: 12.5px; font-weight: 600; }
    .ppf-card { overflow: hidden; border: 1px solid var(--borda); border-radius: 16px; background: var(--superficie-solida); box-shadow: var(--sombra); }
    .ppf-card-capa { aspect-ratio: 7 / 2; background: var(--neutro-fundo) center / cover no-repeat; }
    .ppf-card-corpo { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 0 16px 18px; text-align: center; }
    .ppf-foto-grande { width: 88px; height: 88px; margin-top: -44px; margin-bottom: 8px; border: 4px solid var(--superficie-solida); font-size: 26px; }
    .ppf-card-corpo strong { font-size: 16px; }
    .ppf-card-corpo span:last-child { color: var(--tinta-2); font-size: 13.5px; }
    @media (max-width: 760px) { .ppf { grid-template-columns: 1fr; } .ppf-previa { order: -1; } }
    @media (max-width: 480px) { .ppf-grade { grid-template-columns: 1fr; } .ppf-linha { flex-wrap: wrap; } }
  `,
})
export class PersonalizarPerfil {
  protected readonly perfil = inject(PerfilService);
  private readonly auth = inject(AuthService);
  readonly aberto = input(false);
  readonly fechado = output<void>();
  readonly trocarFoto = output<void>();
  protected readonly capas = CAPAS;
  protected readonly padrao = CAPA_PADRAO;
  protected readonly url = urlCapa;
  protected readonly iniciais = iniciais;
  protected readonly usuario = computed(() => this.auth.usuario());
}
