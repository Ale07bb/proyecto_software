-- Una alerta atendida sigue vigente mientras la condicion exista: si no, el generador la volveria a crear cada hora.
DROP INDEX "ALERTA_clave_abierta_key";
CREATE UNIQUE INDEX "ALERTA_clave_vigente_key" ON "ALERTA"("clave") WHERE "estado" IN ('ABIERTA', 'ATENDIDA');
