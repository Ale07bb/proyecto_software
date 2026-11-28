import type { SaludRepository } from '../repositories/salud.repository.js';

export interface EstadoSalud {
  estado: 'ok' | 'degradado';
  servicio: string;
  hora: string;
  uptimeSegundos: number;
  base: { ok: boolean; latenciaMs: number; error?: string };
  memoriaMb: number;
}

/** Diagnostico del servicio: "vivo" (liveness) no toca la base; "listo" (readiness) si. */
export class SaludService {
  constructor(
    private readonly repo: SaludRepository,
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  vivo() {
    return { estado: 'ok' as const, servicio: 'sigfar-api', hora: this.ahora().toISOString() };
  }

  async listo(): Promise<EstadoSalud> {
    const inicio = performance.now();
    let base: EstadoSalud['base'];
    try {
      await this.repo.hacerPing();
      base = { ok: true, latenciaMs: Math.round(performance.now() - inicio) };
    } catch (e) {
      base = { ok: false, latenciaMs: Math.round(performance.now() - inicio), error: e instanceof Error ? e.message.slice(0, 200) : 'desconocido' };
    }
    return {
      estado: base.ok ? 'ok' : 'degradado',
      servicio: 'sigfar-api',
      hora: this.ahora().toISOString(),
      uptimeSegundos: Math.round(process.uptime()),
      base,
      memoriaMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
    };
  }
}
