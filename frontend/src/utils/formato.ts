/** Formatos de numeros para pantalla. El margen llega como proporcion (0.4286) y se muestra como porcentaje. */
export const porcentaje = (proporcion: number | null | undefined): string =>
  proporcion === null || proporcion === undefined || Number.isNaN(Number(proporcion))
    ? '—'
    : `${(Number(proporcion) * 100).toFixed(1)} %`;

export const bolivianos = (monto: number | null | undefined): string =>
  monto === null || monto === undefined || Number.isNaN(Number(monto))
    ? '—'
    : Number(monto).toFixed(2);
