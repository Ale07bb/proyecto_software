-- AlterTable
ALTER TABLE "ASIENTO_CONTABLE" ADD COLUMN     "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "estado" VARCHAR(20) NOT NULL DEFAULT 'VALIDO',
ADD COLUMN     "id_gestion" INTEGER,
ADD COLUMN     "id_referencia" VARCHAR(50),
ADD COLUMN     "id_usuario" INTEGER,
ADD COLUMN     "origen" VARCHAR(30) NOT NULL DEFAULT 'MANUAL';

-- CreateTable
CREATE TABLE "GESTION_CONTABLE" (
    "id_gestion" SERIAL NOT NULL,
    "anio" INTEGER NOT NULL,
    "fecha_inicio" DATE NOT NULL,
    "fecha_fin" DATE NOT NULL,
    "estado" VARCHAR(20) NOT NULL DEFAULT 'ABIERTA',
    "fecha_cierre" TIMESTAMP(3),
    "cerrada_por" INTEGER,

    CONSTRAINT "GESTION_CONTABLE_pkey" PRIMARY KEY ("id_gestion")
);

-- CreateTable
CREATE TABLE "CUENTA_CONTABLE" (
    "id_cuenta" SERIAL NOT NULL,
    "codigo" VARCHAR(20) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "nivel" INTEGER NOT NULL,
    "tipo" VARCHAR(20) NOT NULL,
    "id_cuenta_padre" INTEGER,
    "acepta_movimiento" BOOLEAN NOT NULL DEFAULT false,
    "estado" VARCHAR(20) NOT NULL DEFAULT 'ACTIVA',
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CUENTA_CONTABLE_pkey" PRIMARY KEY ("id_cuenta")
);

-- CreateTable
CREATE TABLE "DETALLE_ASIENTO" (
    "id_detalle_asiento" SERIAL NOT NULL,
    "id_asiento" INTEGER NOT NULL,
    "id_cuenta" INTEGER NOT NULL,
    "debe" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "haber" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "glosa_linea" VARCHAR(200),

    CONSTRAINT "DETALLE_ASIENTO_pkey" PRIMARY KEY ("id_detalle_asiento")
);

-- CreateTable
CREATE TABLE "PRESUPUESTO" (
    "id_presupuesto" SERIAL NOT NULL,
    "id_gestion" INTEGER NOT NULL,
    "id_cuenta" INTEGER NOT NULL,
    "id_sucursal" INTEGER,
    "periodo" VARCHAR(20) NOT NULL,
    "monto_presupuestado" DECIMAL(14,2) NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PRESUPUESTO_pkey" PRIMARY KEY ("id_presupuesto")
);

-- CreateTable
CREATE TABLE "EVENTO_CONTABLE_PENDIENTE" (
    "id_evento_contable" SERIAL NOT NULL,
    "tipo_evento" VARCHAR(40) NOT NULL,
    "id_origen" VARCHAR(40) NOT NULL,
    "id_sucursal" INTEGER NOT NULL,
    "payload_json" JSONB NOT NULL,
    "estado" VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',
    "id_asiento" INTEGER,
    "error_detalle" TEXT,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "procesado_en" TIMESTAMP(3),

    CONSTRAINT "EVENTO_CONTABLE_PENDIENTE_pkey" PRIMARY KEY ("id_evento_contable")
);

-- CreateIndex
CREATE UNIQUE INDEX "GESTION_CONTABLE_anio_key" ON "GESTION_CONTABLE"("anio");

-- CreateIndex
CREATE UNIQUE INDEX "CUENTA_CONTABLE_codigo_key" ON "CUENTA_CONTABLE"("codigo");

-- CreateIndex
CREATE INDEX "CUENTA_CONTABLE_tipo_nivel_idx" ON "CUENTA_CONTABLE"("tipo", "nivel");

-- CreateIndex
CREATE INDEX "DETALLE_ASIENTO_id_cuenta_idx" ON "DETALLE_ASIENTO"("id_cuenta");

-- CreateIndex
CREATE INDEX "DETALLE_ASIENTO_id_asiento_idx" ON "DETALLE_ASIENTO"("id_asiento");

-- CreateIndex
CREATE UNIQUE INDEX "PRESUPUESTO_id_gestion_id_cuenta_periodo_key" ON "PRESUPUESTO"("id_gestion", "id_cuenta", "periodo");

-- CreateIndex
CREATE INDEX "EVENTO_CONTABLE_PENDIENTE_estado_creado_en_idx" ON "EVENTO_CONTABLE_PENDIENTE"("estado", "creado_en");

-- CreateIndex
CREATE INDEX "EVENTO_CONTABLE_PENDIENTE_tipo_evento_id_origen_idx" ON "EVENTO_CONTABLE_PENDIENTE"("tipo_evento", "id_origen");

-- CreateIndex
CREATE INDEX "ASIENTO_CONTABLE_id_gestion_fecha_contable_idx" ON "ASIENTO_CONTABLE"("id_gestion", "fecha_contable");

-- CreateIndex
CREATE INDEX "ASIENTO_CONTABLE_origen_id_referencia_idx" ON "ASIENTO_CONTABLE"("origen", "id_referencia");

-- AddForeignKey
ALTER TABLE "CUENTA_CONTABLE" ADD CONSTRAINT "CUENTA_CONTABLE_id_cuenta_padre_fkey" FOREIGN KEY ("id_cuenta_padre") REFERENCES "CUENTA_CONTABLE"("id_cuenta") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ASIENTO_CONTABLE" ADD CONSTRAINT "ASIENTO_CONTABLE_id_gestion_fkey" FOREIGN KEY ("id_gestion") REFERENCES "GESTION_CONTABLE"("id_gestion") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ASIENTO_CONTABLE" ADD CONSTRAINT "ASIENTO_CONTABLE_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "USUARIO"("id_usuario") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DETALLE_ASIENTO" ADD CONSTRAINT "DETALLE_ASIENTO_id_asiento_fkey" FOREIGN KEY ("id_asiento") REFERENCES "ASIENTO_CONTABLE"("id_asiento") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DETALLE_ASIENTO" ADD CONSTRAINT "DETALLE_ASIENTO_id_cuenta_fkey" FOREIGN KEY ("id_cuenta") REFERENCES "CUENTA_CONTABLE"("id_cuenta") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PRESUPUESTO" ADD CONSTRAINT "PRESUPUESTO_id_gestion_fkey" FOREIGN KEY ("id_gestion") REFERENCES "GESTION_CONTABLE"("id_gestion") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PRESUPUESTO" ADD CONSTRAINT "PRESUPUESTO_id_cuenta_fkey" FOREIGN KEY ("id_cuenta") REFERENCES "CUENTA_CONTABLE"("id_cuenta") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas criticas que la base de datos garantiza formalmente (CHECK constraints):
-- 1. Partida doble obligatoria: ningun asiento puede registrarse descuadrado (Debe = Haber)
ALTER TABLE "ASIENTO_CONTABLE" ADD CONSTRAINT "ASIENTO_cuadratura_estricta" CHECK ("total_debe" = "total_haber");
ALTER TABLE "ASIENTO_CONTABLE" ADD CONSTRAINT "ASIENTO_montos_no_negativos" CHECK ("total_debe" >= 0 AND "total_haber" >= 0);
ALTER TABLE "ASIENTO_CONTABLE" ADD CONSTRAINT "ASIENTO_tipo_valido" CHECK ("tipo_asiento" IN ('INGRESO', 'EGRESO', 'TRASPASO'));
ALTER TABLE "ASIENTO_CONTABLE" ADD CONSTRAINT "ASIENTO_estado_valido" CHECK ("estado" IN ('VALIDO', 'ANULADO'));

-- 2. Lineas de detalle: montos no negativos y al menos un lado positivo
ALTER TABLE "DETALLE_ASIENTO" ADD CONSTRAINT "DETALLE_ASIENTO_montos_no_negativos" CHECK ("debe" >= 0 AND "haber" >= 0);
ALTER TABLE "DETALLE_ASIENTO" ADD CONSTRAINT "DETALLE_ASIENTO_movimiento_no_nulo" CHECK ("debe" > 0 OR "haber" > 0);

-- 3. Plan de cuentas: 5 niveles y tipos validos
ALTER TABLE "CUENTA_CONTABLE" ADD CONSTRAINT "CUENTA_nivel_valido" CHECK ("nivel" >= 1 AND "nivel" <= 5);
ALTER TABLE "CUENTA_CONTABLE" ADD CONSTRAINT "CUENTA_tipo_valido" CHECK ("tipo" IN ('ACTIVO', 'PASIVO', 'PATRIMONIO', 'INGRESO', 'GASTO'));
ALTER TABLE "CUENTA_CONTABLE" ADD CONSTRAINT "CUENTA_estado_valido" CHECK ("estado" IN ('ACTIVA', 'INACTIVA'));

-- 4. Gestion contable: estado y fechas
ALTER TABLE "GESTION_CONTABLE" ADD CONSTRAINT "GESTION_estado_valido" CHECK ("estado" IN ('ABIERTA', 'CERRADA'));
ALTER TABLE "GESTION_CONTABLE" ADD CONSTRAINT "GESTION_fechas_coherentes" CHECK ("fecha_inicio" <= "fecha_fin");

-- 5. Presupuesto: no negativo
ALTER TABLE "PRESUPUESTO" ADD CONSTRAINT "PRESUPUESTO_monto_no_negativo" CHECK ("monto_presupuestado" >= 0);

-- 6. Eventos pendientes: estado valido
ALTER TABLE "EVENTO_CONTABLE_PENDIENTE" ADD CONSTRAINT "EVENTO_estado_valido" CHECK ("estado" IN ('PENDIENTE', 'PROCESADO', 'ERROR'));

