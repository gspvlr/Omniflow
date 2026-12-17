import { Component, computed, inject, input, output, signal } from '@angular/core';
import { zoomTela } from '../core/aparencia';
import { AuthService } from '../core/auth';
import { AvisosService } from '../core/avisos';
import { PerfilService } from '../core/perfil';
import { Dialogo } from '../shared/dialogo';
import { iniciais } from '../shared/formatos';
import { Icone } from '../shared/icone';

const AREA = 240;
const SAIDA = 256;

@Component({
  selector: 'of-foto-perfil',
  imports: [Dialogo, Icone],
  template: `
    <of-dialogo titulo="Foto de perfil" [aberto]="aberto()" (fechado)="fechar()">
      <div class="fto">
        @if (imagem(); as img) {
          <div class="fto-area" (pointerdown)="iniciarArrasto($event)" (pointermove)="arrastar($event)" (pointerup)="soltar($event)" (pointercancel)="soltar($event)" (wheel)="rolar($event)">
            <img [src]="img.url" alt="" draggable="false" [style.width.px]="img.largura * escala()" [style.height.px]="img.altura * escala()"
              [style.transform]="'translate(calc(-50% + ' + x() + 'px), calc(-50% + ' + y() + 'px))'" />
            <span class="fto-mascara" aria-hidden="true"></span>
          </div>
          <label class="fto-zoom">
            <of-icone nome="menos" />
            <input type="range" min="1" max="3" step="0.01" aria-label="Aproximar" [value]="zoom()" (input)="definirZoom(+$any($event.target).value)" />
            <of-icone nome="mais" />
          </label>
          <p class="fto-dica">Arraste para enquadrar. Use a barra, a roda do mouse ou pinça para aproximar.</p>
        } @else {
          <div class="fto-atual">
            @if (fotoAtual(); as f) { <img [src]="f" alt="Sua foto atual" /> } @else { <span>{{ letras() }}</span> }
          </div>
          <label class="btn btn-primario fto-escolher">
            <of-icone nome="camera" /> Escolher imagem
            <input type="file" accept="image/jpeg,image/png,image/webp" (change)="escolher($event)" />
          </label>
          <p class="fto-dica">JPG, PNG ou WebP de até 8 MB. A foto é recortada em círculo.</p>
        }
      </div>
      <ng-container rodape>
        @if (!imagem() && fotoAtual()) {
          <button type="button" class="btn btn-fantasma fto-remover" [disabled]="salvando()" (click)="remover()"><of-icone nome="lixo" /> Remover foto</button>
        }
        <button type="button" class="btn" (click)="imagem() ? imagem.set(null) : fechar()">{{ imagem() ? 'Escolher outra' : 'Cancelar' }}</button>
        @if (imagem()) {
          <button type="button" class="btn btn-primario" [disabled]="salvando()" (click)="salvar()"><of-icone nome="check" /> {{ salvando() ? 'Salvando…' : 'Salvar foto' }}</button>
        }
      </ng-container>
    </of-dialogo>
  `,
  styles: `
    .fto { display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 6px 0; }
    .fto-area { position: relative; width: 240px; height: 240px; border-radius: 16px; overflow: hidden; background: var(--neutro-fundo); cursor: grab; touch-action: none; user-select: none; }
    .fto-area:active { cursor: grabbing; }
    .fto-area img { position: absolute; left: 50%; top: 50%; max-width: none; pointer-events: none; }
    .fto-mascara { position: absolute; inset: 0; border-radius: 16px; box-shadow: inset 0 0 0 999px rgba(14, 20, 24, .45); -webkit-mask: radial-gradient(circle at center, transparent 119px, #000 120px); mask: radial-gradient(circle at center, transparent 119px, #000 120px); pointer-events: none; }
    .fto-zoom { display: flex; align-items: center; gap: 10px; width: min(240px, 100%); color: var(--tinta-2); }
    .fto-zoom input { flex: 1; accent-color: var(--acao); }
    .fto-dica { font-size: 14px; color: var(--tinta-2); text-align: center; }
    .fto-atual { width: 132px; height: 132px; display: grid; place-items: center; border-radius: 50%; overflow: hidden; background: var(--ciano-fundo); color: var(--acao); font-size: 40px; font-weight: 600; border: 1px solid var(--borda); }
    .fto-atual img { width: 100%; height: 100%; object-fit: cover; }
    .fto-escolher { position: relative; cursor: pointer; }
    .fto-escolher input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
    .fto-remover { margin-right: auto; color: var(--erro); }
  `,
})
export class FotoPerfil {
  private readonly perfil = inject(PerfilService);
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  readonly aberto = input(false);
  readonly fechado = output<void>();
  protected readonly imagem = signal<{ url: string; largura: number; altura: number; elemento: HTMLImageElement } | null>(null);
  protected readonly zoom = signal(1);
  protected readonly x = signal(0);
  protected readonly y = signal(0);
  protected readonly salvando = signal(false);
  protected readonly fotoAtual = computed(() => this.auth.usuario()?.foto ?? null);
  protected readonly letras = computed(() => iniciais(this.auth.usuario()?.nome ?? '?'));
  protected readonly escala = computed(() => {
    const img = this.imagem();
    return img ? (AREA / Math.min(img.largura, img.altura)) * this.zoom() : 1;
  });
  private inicio: { px: number; py: number; x: number; y: number } | null = null;
  private readonly pontos = new Map<number, { x: number; y: number }>();
  private pinca: { dist: number; zoom: number } | null = null;

  protected escolher(evento: Event): void {
    const arquivo = (evento.target as HTMLInputElement).files?.[0];
    (evento.target as HTMLInputElement).value = '';
    if (!arquivo) return;
    if (!/^image\/(jpeg|png|webp)$/.test(arquivo.type)) {
      this.avisos.info('Use uma imagem JPG, PNG ou WebP.');
      return;
    }
    if (arquivo.size > 8 * 1024 * 1024) {
      this.avisos.info('A imagem passa de 8 MB. Escolha uma menor.');
      return;
    }
    const url = URL.createObjectURL(arquivo);
    const elemento = new Image();
    elemento.onload = () => {
      this.zoom.set(1);
      this.x.set(0);
      this.y.set(0);
      this.imagem.set({ url, largura: elemento.naturalWidth, altura: elemento.naturalHeight, elemento });
    };
    elemento.onerror = () => this.avisos.info('Não foi possível abrir esta imagem.');
    elemento.src = url;
  }

  protected definirZoom(valor: number): void {
    this.zoom.set(Math.min(3, Math.max(1, valor)));
    this.limitar();
  }

  protected rolar(evento: WheelEvent): void {
    evento.preventDefault();
    this.definirZoom(this.zoom() - evento.deltaY / 600);
  }

  protected iniciarArrasto(evento: PointerEvent): void {
    (evento.currentTarget as HTMLElement).setPointerCapture(evento.pointerId);
    this.pontos.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
    if (this.pontos.size === 2) {
      const [a, b] = [...this.pontos.values()];
      this.pinca = { dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), zoom: this.zoom() };
      this.inicio = null;
      return;
    }
    this.inicio = { px: evento.clientX, py: evento.clientY, x: this.x(), y: this.y() };
  }

  protected arrastar(evento: PointerEvent): void {
    if (!this.pontos.has(evento.pointerId)) return;
    this.pontos.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
    if (this.pontos.size === 2 && this.pinca) {
      const [a, b] = [...this.pontos.values()];
      this.definirZoom(this.pinca.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / this.pinca.dist));
      return;
    }
    if (!this.inicio) return;
    const z = zoomTela();
    this.x.set(this.inicio.x + (evento.clientX - this.inicio.px) / z);
    this.y.set(this.inicio.y + (evento.clientY - this.inicio.py) / z);
    this.limitar();
  }

  protected soltar(evento?: PointerEvent): void {
    if (evento) this.pontos.delete(evento.pointerId);
    else this.pontos.clear();
    this.pinca = null;
    if (this.pontos.size === 1) {
      const [p] = [...this.pontos.values()];
      this.inicio = { px: p.x, py: p.y, x: this.x(), y: this.y() };
    } else {
      this.inicio = null;
    }
  }

  protected async salvar(): Promise<void> {
    const img = this.imagem();
    if (!img) return;
    const s = this.escala();
    const lado = AREA / s;
    const canvas = Object.assign(document.createElement('canvas'), { width: SAIDA, height: SAIDA });
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, SAIDA, SAIDA);
    ctx.drawImage(img.elemento, img.largura / 2 - this.x() / s - lado / 2, img.altura / 2 - this.y() / s - lado / 2, lado, lado, 0, 0, SAIDA, SAIDA);
    await this.enviar(canvas.toDataURL('image/jpeg', 0.88), 'Foto atualizada');
  }

  protected remover(): Promise<void> {
    return this.enviar(null, 'Foto removida');
  }

  protected fechar(): void {
    const img = this.imagem();
    if (img) URL.revokeObjectURL(img.url);
    this.imagem.set(null);
    this.fechado.emit();
  }

  private async enviar(foto: string | null, mensagem: string): Promise<void> {
    this.salvando.set(true);
    try {
      await this.perfil.salvarFoto(foto);
      this.avisos.sucesso(mensagem);
      this.fechar();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.salvando.set(false);
    }
  }

  private limitar(): void {
    const img = this.imagem();
    if (!img) return;
    const folgaX = Math.max(0, (img.largura * this.escala() - AREA) / 2);
    const folgaY = Math.max(0, (img.altura * this.escala() - AREA) / 2);
    this.x.update(v => Math.min(folgaX, Math.max(-folgaX, v)));
    this.y.update(v => Math.min(folgaY, Math.max(-folgaY, v)));
  }
}
