// Pruebas de los préstamos: cuadro de amortización (sistema francés), interés
// variable, cuadres con el banco, resumen y su sitio en Áreas. Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { op, estadoVacio, normalizarPartida, migrar } from "../shared/modelo.js";
import { cuotaFrancesa, cuadroPrestamo, resumenPrestamo, categoriaPrestamo, esAreaDePrestamos, resumenArea, areas, prestamoDePartida } from "../src/lib/calculos.js";

const base = { capital: 10000, interes: 6, cuotas: 24, primeraCuota: "2030-01-15", variable: false, revisiones: [], cuadres: [] };

test("cuota francesa: 10.000 € al 6 % en 24 meses son 443,21 €; sin interés, capital entre cuotas", () => {
  assert.equal(Math.round(cuotaFrancesa(10000, 6, 24) * 100) / 100, 443.21);
  assert.equal(cuotaFrancesa(1200, 0, 12), 100);
});

test("cuadro: el primer mes casi todo es interés y al final el capital queda a cero", () => {
  const f = cuadroPrestamo(base);
  assert.equal(f.length, 24);
  assert.deepEqual([f[0].fecha, f[0].cuota, f[0].interes, f[0].capital], ["2030-01-15", 443.21, 50, 393.21]);
  assert.equal(f[23].fecha, "2031-12-15");
  assert.equal(f[23].pendiente, 0);
  const capital = Math.round(f.reduce((s, x) => s + x.capital, 0) * 100) / 100;
  assert.equal(capital, 10000, "se devuelve exactamente el capital");
});

test("resumen: cuotas pagadas por fecha, lo que queda y los intereses", () => {
  const db = { partidas: [], prestamos: [base] };
  const r = resumenPrestamo(db, base, "2030-06-20");
  assert.deepEqual([r.pagadas, r.pendientes, r.cuotasTotales], [6, 18, 24]);
  assert.equal(r.pendiente, 7611.05);
  assert.equal(r.amortizado, 2388.95);
  assert.equal(r.cuota, 443.21);
  assert.equal(r.interesesTotales, 636.94);
  assert.equal(r.costeTotal, 10636.94);
  assert.equal(r.siguiente.fecha, "2030-07-15");
  assert.equal(resumenPrestamo(db, base, "2032-01-01").terminado, true);
});

test("variable: desde la revisión cambia el interés y se recalcula la cuota", () => {
  const p = { ...base, variable: true, revisiones: [{ desde: "2031-01", interes: 3 }] };
  const f = cuadroPrestamo(p);
  assert.equal(f[11].tin, 6);
  assert.equal(f[12].tin, 3);
  assert.ok(f[12].cuota < f[11].cuota, "con menos interés, la cuota baja");
  assert.equal(f[23].pendiente, 0);
});

test("cuadrar con el banco: el capital pendiente manda y las cuotas que faltan se recalculan", () => {
  // Una amortización anticipada: a mitad del préstamo el banco dice que quedan 3.000 €
  const p = { ...base, cuadres: [{ fecha: "2030-12-20", pendiente: 3000 }] };
  const db = { partidas: [], prestamos: [p] };
  const r = resumenPrestamo(db, p, "2030-12-25");
  assert.equal(r.pendiente, 3000);
  assert.equal(r.pendientes, 12);
  assert.equal(r.cuota, Math.round(cuotaFrancesa(3000, 6, 12) * 100) / 100);
  // Si el banco dice que ya no queda nada, está pagado
  const pagado = { ...base, cuadres: [{ fecha: "2030-12-20", pendiente: 0 }] };
  assert.equal(resumenPrestamo({ partidas: [], prestamos: [pagado] }, pagado, "2030-12-25").terminado, true);
});

test("préstamos: se validan y van al área de su partida (Deudas si no tiene)", () => {
  const d = estadoVacio();
  const deuda = normalizarPartida({ id: "00000000-0000-4000-8000-000000000401", nombre: "Préstamo coche", categoria: "Deudas", importe: 443.21, recibo: true });
  const hipo = normalizarPartida({ id: "00000000-0000-4000-8000-000000000402", nombre: "Hipoteca", categoria: "Vivienda", importe: 500, recibo: true });
  d.partidas.push(deuda, hipo);
  const { r: p } = op.crearPrestamo(d, { ...base, nombre: "Préstamo coche", partidaId: deuda.id });
  const { r: h } = op.crearPrestamo(d, { ...base, nombre: "Hipoteca", partidaId: hipo.id, capital: 90000, cuotas: 300 });
  assert.equal(categoriaPrestamo(d, p), "Deudas");
  assert.equal(categoriaPrestamo(d, h), "Vivienda", "la hipoteca se queda en Vivienda");
  assert.equal(prestamoDePartida(d, hipo.id), h, "la partida sabe qué préstamo paga");
  assert.equal(prestamoDePartida(d, "00000000-0000-4000-8000-000000000499"), null);
  assert.ok(esAreaDePrestamos(d, "Deudas") && esAreaDePrestamos(d, "Vivienda"));
  assert.equal(esAreaDePrestamos(d, "Ocio"), false);
  assert.deepEqual(resumenArea(d, "Deudas", "2030-06", "2030-06-20").prestamos.map((x) => x.nombre), ["Préstamo coche"]);
  // Sin partida, a Deudas (y el área aparece aunque no haya partidas de Deudas)
  const { r: s } = op.crearPrestamo(d, { ...base, nombre: "Sin partida" });
  op.borrarPartida(d, deuda.id);
  assert.equal(categoriaPrestamo(d, s), "Deudas");
  assert.ok(areas(d, "2030-06", "2030-06-20").some((a) => a.categoria === "Deudas"));
  // Validación
  assert.throws(() => op.crearPrestamo(d, { ...base, nombre: "" }), /nombre/i);
  assert.throws(() => op.crearPrestamo(d, { ...base, nombre: "X", cuotas: 0 }), /cuotas/);
  assert.throws(() => op.crearPrestamo(d, { ...base, nombre: "X", primeraCuota: "2030-13-01" }), /primera cuota/);
  assert.throws(() => op.actualizarPrestamo(d, h.id, { revisiones: [{ desde: "2030", interes: 2 }] }), /revisión/);
  // Se ordenan y se borran
  op.actualizarPrestamo(d, h.id, { cuadres: [{ fecha: "2031-01-01", pendiente: 80000 }, { fecha: "2030-06-01", pendiente: 85000 }] });
  assert.deepEqual(h.cuadres.map((c) => c.fecha), ["2030-06-01", "2031-01-01"]);
  const { cambios } = op.borrarPrestamo(d, h.id);
  assert.deepEqual(cambios, [{ tabla: "prestamos", tipo: "delete", id: h.id }]);
});

test("datos antiguos sin préstamos siguen funcionando", () => {
  const d = migrar({ partidas: [], movimientos: [] });
  assert.deepEqual(d.prestamos, []);
});
