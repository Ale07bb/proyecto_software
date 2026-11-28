## Qué cambia y por qué
<!-- Una o dos frases. Enlazar el requisito: RF-xx / RNF-xx y la tarjeta del tablero. -->

## Lote / requisito
- Lote: A__ · Requisito(s): RF-__

## Cómo se probó
<!-- Pruebas nuevas y qué cubren; capturas si hay cambio visual. -->

## Checklist (Definition of Done — docs/CLEAN_CODE.md)
- [ ] `npm run lint && npm run typecheck && npm test && npm run build` en verde (backend y frontend), sin advertencias nuevas
- [ ] Pruebas: caso feliz + reglas de negocio + errores (`npm run test:db` si toca la base)
- [ ] Las capas se respetan: reglas en services, sin Prisma en controllers, sin `fetch` en páginas
- [ ] Sin `console.log`; logs con `loggerDe('modulo')` y sin datos sensibles
- [ ] Sin números ni textos mágicos; funciones cortas; nombres que explican la intención
- [ ] Si cambia el esquema: migración + diccionario de datos del informe
- [ ] `memory.md` actualizado
- [ ] Sin secretos ni `.env` en el commit

## Riesgos / cómo diagnosticar si falla
<!-- Qué log o comando mostraría el problema: npm run logs -- --modulo <modulo> -->
