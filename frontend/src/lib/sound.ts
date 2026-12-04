import { Howl, Howler } from 'howler';

/**
 * Sonido del evento.
 *  · Efectos: sintetizados para el proyecto (scripts/generate-sfx.mjs).
 *  · Música: generada con Higgsfield (ElevenLabs Music v2.5, instrumental) para este evento.
 * Los navegadores bloquean el audio hasta que alguien interactúa: la pantalla del auditorio
 * muestra un botón inicial que llama a `unlock()`.
 */
export type Sfx = 'campana' | 'llegada' | 'destello' | 'latido' | 'union';

/** Pistas musicales elegidas (las versiones "-b" quedan como alternativa en public/audio). */
export const MUSIC = {
  ambiente: '/audio/musica-ambiente-a.mp3',
  final: '/audio/musica-final-a.mp3',
};

const SFX_LEVEL: Record<Sfx, number> = { campana: 0.55, llegada: 0.7, destello: 0.5, latido: 0.9, union: 0.8 };
const AMBIENT_LEVEL = 0.32;
const FINALE_LEVEL = 0.95;

export interface SoundConfig {
  sonidoActivo: boolean;
  volumen: number;
  musicaActiva: boolean;
}

class SoundManager {
  private sfx = new Map<Sfx, Howl>();
  private ambient: Howl | null = null;
  private finale: Howl | null = null;
  private config: SoundConfig = { sonidoActivo: true, volumen: 70, musicaActiva: false };
  private finalePlaying = false;
  unlocked = false;

  private init() {
    if (this.sfx.size) return;
    (Object.keys(SFX_LEVEL) as Sfx[]).forEach((name) => {
      this.sfx.set(name, new Howl({ src: [`/audio/sfx-${name}.wav`], volume: SFX_LEVEL[name], preload: true }));
    });
    // La música se transmite (html5) para no cargarla entera en memoria.
    this.ambient = new Howl({ src: [MUSIC.ambiente], html5: true, loop: true, volume: 0, preload: true });
    this.finale = new Howl({
      src: [MUSIC.final],
      html5: true,
      volume: FINALE_LEVEL,
      preload: true,
      onend: () => {
        this.finalePlaying = false;
        this.syncAmbient();
      },
    });
  }

  /** Debe llamarse dentro de un gesto del usuario (clic o toque). */
  unlock() {
    this.init();
    const ctx = Howler.ctx as AudioContext | undefined;
    if (ctx?.state === 'suspended') void ctx.resume();
    this.unlocked = true;
    this.apply();
  }

  configure(config: SoundConfig) {
    this.config = config;
    if (this.unlocked) this.apply();
  }

  private apply() {
    Howler.mute(!this.config.sonidoActivo);
    Howler.volume(Math.max(0, Math.min(1, this.config.volumen / 100)));
    this.syncAmbient();
  }

  private syncAmbient() {
    const a = this.ambient;
    if (!a || !this.unlocked) return;
    const shouldPlay = this.config.sonidoActivo && this.config.musicaActiva && !this.finalePlaying;
    if (shouldPlay) {
      if (!a.playing()) {
        a.volume(0);
        a.play();
      }
      a.fade(a.volume(), AMBIENT_LEVEL, 2500);
    } else if (a.playing()) {
      a.fade(a.volume(), 0, 1500);
      a.once('fade', () => {
        if (a.volume() === 0) a.pause();
      });
    }
  }

  play(name: Sfx, rate = 1) {
    if (!this.unlocked || !this.config.sonidoActivo) return;
    const s = this.sfx.get(name);
    if (!s) return;
    const id = s.play();
    if (rate !== 1) s.rate(rate, id);
  }

  /** Prueba de sonido enviada desde el panel administrativo. */
  test(name: Sfx | 'musica-final' | 'detener') {
    if (name === 'musica-final') this.playFinale();
    else if (name === 'detener') this.stopFinale(600);
    else this.play(name);
  }

  playFinale() {
    if (!this.unlocked || !this.finale) return;
    this.finalePlaying = true;
    this.syncAmbient();
    this.finale.stop();
    this.finale.volume(FINALE_LEVEL);
    this.finale.play();
  }

  stopFinale(fadeMs = 1800) {
    const f = this.finale;
    if (!f || !f.playing()) {
      this.finalePlaying = false;
      this.syncAmbient();
      return;
    }
    f.fade(f.volume(), 0, fadeMs);
    setTimeout(() => {
      f.stop();
      this.finalePlaying = false;
      this.syncAmbient();
    }, fadeMs + 50);
  }
}

export const sound = new SoundManager();
