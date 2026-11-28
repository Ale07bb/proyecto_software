/* global __ENV */
import http from 'k6/http';
import { check, sleep } from 'k6';

// Configuración de prueba de carga CP-08 / RNF-01 / RNF-04 para k6
export const options = {
  stages: [
    { duration: '5s', target: 20 },   // Calentamiento a 20 usuarios
    { duration: '15s', target: 100 }, // Rampa hasta 100 usuarios concurrentes
    { duration: '20s', target: 100 }, // Sostener 100 usuarios concurrentes
    { duration: '5s', target: 0 },    // Enfriamiento a 0 usuarios
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'], // RNF-01: p95 < 2000 ms
    http_req_failed: ['rate<0.01'],    // RNF-04: tasa de error < 1%
  },
};

const BASE_URL = (typeof __ENV !== 'undefined' && __ENV.API_URL) ? __ENV.API_URL : 'http://localhost:3000/api';
const TOKEN = (typeof __ENV !== 'undefined' && __ENV.API_TOKEN) ? __ENV.API_TOKEN : '';

export default function () {
  const params = {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${TOKEN}`,
    },
  };

  // 1. Consulta de salud
  const resSalud = http.get(`${BASE_URL}/health`);
  check(resSalud, { 'salud status 200': (r) => r.status === 200 });

  // 2. Consulta de catálogo
  const resCat = http.get(`${BASE_URL}/medicamentos`, params);
  check(resCat, { 'medicamentos status 200': (r) => r.status === 200 });

  // 3. Consulta de inventario por sucursal
  const resInv = http.get(`${BASE_URL}/inventario?sucursalId=1`, params);
  check(resInv, { 'inventario status 200': (r) => r.status === 200 });

  // 4. Consulta de semáforo de vencimientos
  const resSem = http.get(`${BASE_URL}/lotes/semaforo?sucursalId=1`, params);
  check(resSem, { 'semaforo status 200': (r) => r.status === 200 });

  sleep(0.5);
}
