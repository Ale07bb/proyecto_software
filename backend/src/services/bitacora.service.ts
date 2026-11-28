import type {
  BitacoraRepository,
  EntradaBitacora,
  FiltroBitacora,
  PaginaBitacora,
} from '../repositories/bitacora.repository.js';

const SENSIBLES = ['password', 'passwordHash', 'totpSecreto', 'codigo', 'token'];

/** Quita cualquier dato sensible antes de guardar el detalle en la bitacora. */
export const limpiarDetalle = (detalle: Record<string, unknown> | null | undefined): Record<string, unknown> | null => {
  if (!detalle) return null;
  return Object.fromEntries(Object.entries(detalle).filter(([k]) => !SENSIBLES.includes(k)));
};

/** Bitacora de auditoria (RF-20, RNF-08): toda operacion critica deja usuario, fecha UTC, IP y valores afectados. */
export class BitacoraService {
  constructor(private readonly repo: BitacoraRepository) {}

  /** Si no se puede auditar, la operacion falla (no se actua sin dejar rastro). */
  registrar(entrada: EntradaBitacora): Promise<void> {
    return this.repo.crear({ ...entrada, detalle: limpiarDetalle(entrada.detalle) });
  }

  listar(filtro: FiltroBitacora): Promise<PaginaBitacora> {
    return this.repo.listar(filtro);
  }
}
