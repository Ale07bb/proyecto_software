import { createHmac, timingSafeEqual } from 'node:crypto';

/** Firma digital simple (HMAC-SHA256) de un documento: detecta cualquier alteracion posterior (por ejemplo, de la Guia de Remision). */
export interface Firmador {
  firmar(contenido: unknown): string;
  verificar(contenido: unknown, firma: string): boolean;
}

export const crearFirmador = (secreto: string): Firmador => {
  const firmar = (contenido: unknown) => createHmac('sha256', secreto).update(JSON.stringify(contenido)).digest('hex');
  return {
    firmar,
    verificar: (contenido, firma) => {
      const esperada = Buffer.from(firmar(contenido));
      const recibida = Buffer.from(firma);
      return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
    },
  };
};
