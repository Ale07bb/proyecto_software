import { z } from 'zod';

/** Politica de contrasenas robustas (W04 4.2): 10+ caracteres con mayuscula, minuscula, numero y simbolo. */
export const passwordSchema = z
  .string()
  .min(10, 'Debe tener al menos 10 caracteres')
  .max(72, 'Maximo 72 caracteres')
  .regex(/[A-Z]/, 'Debe incluir una mayuscula')
  .regex(/[a-z]/, 'Debe incluir una minuscula')
  .regex(/[0-9]/, 'Debe incluir un numero')
  .regex(/[^A-Za-z0-9]/, 'Debe incluir un simbolo');
