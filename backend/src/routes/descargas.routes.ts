import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { guardarCopiaLocal, MODULOS_DESCARGA, type ModuloDescarga } from '../utils/archivo-local.js';
import { validate } from '../middlewares/validate.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const archivarSchema = z.object({
  modulo: z.enum(MODULOS_DESCARGA),
  nombreArchivo: z.string().trim().min(1).max(120),
  contenidoBase64: z.string().min(1).max(15_000_000),
});

/** Endpoint para que las exportaciones generadas en el cliente queden respaldadas en sigfar/descargas/<modulo>/ */
export const crearDescargasRouter = (autenticar: () => RequestHandler) => {
  const router = Router();
  router.use(autenticar());

  router.post(
    '/archivar',
    validate(archivarSchema),
    asyncHandler(async (req, res) => {
      const { modulo, nombreArchivo, contenidoBase64 } = req.body as {
        modulo: ModuloDescarga;
        nombreArchivo: string;
        contenidoBase64: string;
      };

      const buffer = Buffer.from(contenidoBase64, 'base64');
      const rutaLocal = guardarCopiaLocal(modulo, nombreArchivo, buffer);

      res.setHeader('X-Archivo-Local', rutaLocal);
      res.json({ ok: true, rutaLocal, bytes: buffer.length });
    }),
  );

  return router;
};
