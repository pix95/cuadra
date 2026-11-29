// Pruebas del cuaderno del coche: consumo de lleno a lleno, costes, km,
// recordatorios y las operaciones enlazadas con los gastos. Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { op, estadoVacio, normalizarPartida, OBJETIVO_FIJO } from "../shared/modelo.js";
import {
  tramosConsumo, consumoMedio, euros100Medio, euros100Aprox, avisoConsumo, kmRecorridos, kmEstimados, costeCoche, preciosLitro, estadoRecordatorio,
  recordatoriosCoche, siguienteRecordatorio, combustibleMes, alertas, fichaCoche,
} from "../src/lib/calculos.js";

let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const rep = (fecha, km, litros, lleno = true, importe = litros * 1.5) => ({ id: id(), vehiculoId: "v", fecha, km, litros, importe, lleno, gasolinera: "", movimientoId: null });

// ---------- Consumo ----------
test("consumo de lleno a lleno: el parcial suma litros y lo de antes del primer lleno no cuenta", () => {
  const tramos = tramosConsumo([
    rep("2030-01-02", 900, 20, false), // antes del primer lleno: no cuenta
    rep("2030-01-05", 1000, 40),
    rep("2030-01-20", 1300, 10, false), // parcial
    rep("2030-02-01", 1600, 32),
    rep("2030-02-20", 2100, 30),
  ]);
  assert.equal(tramos.length, 2);
  assert.deepEqual([tramos[0].km, tramos[0].litros, tramos[0].consumo], [600, 42, 7]);
  assert.deepEqual([tramos[1].km, tramos[1].litros, tramos[1].consumo], [500, 30, 6]);
  assert.equal(consumoMedio(tramos, "2030-03-01"), 6.55, "media ponderada: 72 l / 1.100 km");
});

test("sin dos llenos no hay tramo, y un parcial al final se queda esperando", () => {
  assert.deepEqual(tramosConsumo([rep("2030-01-05", 1000, 40)]), []);
  assert.equal(tramosConsumo([rep("2030-01-05", 1000, 40), rep("2030-01-15", 1200, 10, false)]).length, 0);
});

test("aviso de consumo: el último tramo gasta más de un 15 % sobre la media", () => {
  const base = [rep("2030-01-01", 1000, 40), rep("2030-01-15", 1500, 30), rep("2030-02-01", 2000, 30)];
  assert.equal(avisoConsumo(tramosConsumo([...base, rep("2030-02-15", 2500, 34)]), "2030-03-01"), null, "6,8 frente a 6: un 13 %");
  const a = avisoConsumo(tramosConsumo([...base, rep("2030-02-15", 2500, 36)]), "2030-03-01");
  assert.equal(a.media, 6);
  assert.equal(a.ultimo.consumo, 7.2);
  assert.equal(a.exceso, 20);
});

// ---------- Km, precio y costes ----------
function cocheConDatos() {
  const d = estadoVacio();
  const gasolina = normalizarPartida({ id: id(), nombre: "Gasolina", importe: 120 });
  const taller = normalizarPartida({ id: id(), nombre: "Mantenimiento coche", importe: 300, frecuencia: "Anual", recibo: true });
  d.partidas.push(gasolina, taller);
  const { r: v } = op.crearVehiculo(d, { nombre: "Coche de prueba", kmIniciales: 10000, partidaCombustible: gasolina.id, partidaMantenimiento: taller.id, creado: "2030-01-01T10:00:00Z" });
  return { d, v, gasolina, taller };
}
const repostar = (d, v, fecha, km, litros, importe, lleno = true) =>
  op.guardarGasto(d, { tipo: "gasto", partidaId: v.partidaCombustible, fecha, importe }, { repostaje: { vehiculoId: v.id, km, litros, lleno } }).r;

test("km al mes, estimación de hoy y precio por litro", () => {
  const { d, v } = cocheConDatos();
  repostar(d, v, "2030-01-31", 10800, 40, 60);
  repostar(d, v, "2030-03-02", 11600, 40, 64);
  const km = kmRecorridos(d, v, "2030-03-10");
  assert.equal(km.km, 1600);
  assert.equal(km.alMes, Math.round((1600 / 60) * 30.44));
  assert.equal(kmEstimados(d, v, "2030-03-02"), 11600);
  assert.ok(kmEstimados(d, v, "2030-04-01") > 11600, "suma lo que se suele hacer desde la última lectura");
  const p = preciosLitro(d, v, "2030-03-10");
  assert.equal(p.ultimo, 1.6);
  assert.equal(p.media, 1.55);
});

test("coste del coche: combustible, mantenimiento y partidas «del coche» con su porcentaje", () => {
  const { d, v, taller } = cocheConDatos();
  repostar(d, v, "2030-01-31", 10800, 40, 60);
  repostar(d, v, "2030-03-02", 11600, 40, 60);
  op.guardarGasto(d, { tipo: "gasto", partidaId: taller.id, fecha: "2030-02-10", importe: 90 }, { mantenimiento: { vehiculoId: v.id, tipo: "aceite", km: 11000 } });
  op.crearPartida(d, { nombre: "Seguro", importe: 360, frecuencia: "Anual", vehiculoId: v.id, pctCoche: 50 });
  const c = costeCoche(d, v, "2030-04-01");
  assert.equal(c.combustible, 120);
  assert.equal(c.mantenimiento, 90);
  assert.equal(c.fijos, 15, "la mitad de 360 € al año son 15 € al mes");
  assert.equal(c.alMes, Math.round(((120 + 90) / c.meses + 15) * 100) / 100);
  assert.equal(c.porKmCombustible, 0.075, "120 € / 1.600 km");
  assert.equal(c.porKmTotal, 0.131, "210 € / 1.600 km");
  assert.deepEqual(combustibleMes(d, v, "2030-03"), { partida: d.partidas[0], gastado: 60, presupuesto: 120 });
});

// ---------- Recordatorios ----------
test("recordatorios: vencido, pronto por fecha o por km y al día", () => {
  const r = (x) => ({ id: id(), vehiculoId: "v", tipo: "revision", nota: "", proximaFecha: null, proximosKm: null, repetirMeses: null, repetirKm: null, ...x });
  assert.equal(estadoRecordatorio(r({ proximaFecha: "2030-03-01" }), 0, null, "2030-03-05").estado, "vencido");
  assert.equal(estadoRecordatorio(r({ tipo: "itv", proximaFecha: "2030-03-20" }), 0, null, "2030-03-01").texto, "ITV en 3 semanas");
  const porKm = estadoRecordatorio(r({ proximaFecha: "2031-01-01", proximosKm: 20800 }), 20000, 1000, "2030-03-01");
  assert.equal(porKm.estado, "pronto");
  assert.equal(porKm.texto, "Revisión en 800 km");
  assert.equal(estadoRecordatorio(r({ proximaFecha: "2030-09-01", proximosKm: 30000 }), 20000, 1000, "2030-03-01").estado, "al-dia");
  assert.equal(estadoRecordatorio(r({ proximosKm: 19900 }), 20000, 1000, "2030-03-01").texto, "Revisión venció hace 100 km");
});

test("tras un mantenimiento, el recordatorio pasa a su siguiente fecha y km", () => {
  const rec = { proximaFecha: "2030-03-01", proximosKm: 15000, repetirMeses: 12, repetirKm: 15000 };
  assert.deepEqual(siguienteRecordatorio(rec, "2030-02-20", 14800), { proximaFecha: "2031-02-20", proximosKm: 29800 });
  assert.deepEqual(siguienteRecordatorio({ ...rec, repetirKm: null }, "2030-02-20", 14800), { proximaFecha: "2031-02-20", proximosKm: 15000 });
});

test("los recordatorios cercanos y el consumo alto salen en la campana", () => {
  const { d, v } = cocheConDatos();
  op.crearRecordatorio(d, { vehiculoId: v.id, tipo: "itv", proximaFecha: "2030-03-20", repetirMeses: 24 });
  op.crearRecordatorio(d, { vehiculoId: v.id, tipo: "seguro", proximaFecha: "2030-12-01" });
  const lista = recordatoriosCoche(d, v, "2030-03-01");
  assert.deepEqual(lista.map((x) => x.estado), ["pronto", "al-dia"]);
  const avisos = alertas(d, "2030-03", "2030-03-01").filter((a) => a.tipo === "coche");
  assert.deepEqual(avisos.map((a) => a.texto), ["ITV en 3 semanas."]);
});

// ---------- Operaciones ----------
test("repostar crea el gasto y el repostaje enlazados en la misma operación", () => {
  const { d, v } = cocheConDatos();
  const { r, cambios } = op.guardarGasto(d, { tipo: "gasto", partidaId: v.partidaCombustible, fecha: "2030-02-01", importe: 61.5 }, { repostaje: { vehiculoId: v.id, km: 10500, litros: 41, lleno: true, gasolinera: "Estación inventada" } });
  assert.equal(d.repostajes.length, 1);
  assert.equal(d.repostajes[0].movimientoId, r.id);
  assert.equal(d.repostajes[0].importe, 61.5);
  assert.deepEqual(cambios.map((c) => c.tabla), ["movimientos", "repostajes"], "primero el gasto, luego el repostaje");
});

test("los km no pueden ir hacia atrás: ni menos que el anterior ni más que el siguiente", () => {
  const { d, v } = cocheConDatos();
  repostar(d, v, "2030-02-01", 10500, 40, 60);
  repostar(d, v, "2030-03-01", 11200, 40, 60);
  assert.throws(() => repostar(d, v, "2030-02-15", 10400, 20, 30), /no pueden ser menos que los del repostaje anterior, del 01\/02\/2030/);
  assert.throws(() => repostar(d, v, "2030-02-15", 11300, 20, 30), /no pueden ser más que los del repostaje siguiente/);
  assert.equal(d.repostajes.length, 2);
  assert.equal(d.movimientos.length, 2, "si falla no se guarda el gasto");
});

test("corregir el gasto actualiza el repostaje; borrar uno borra los dos y deshacer los recupera", () => {
  const { d, v } = cocheConDatos();
  const g = repostar(d, v, "2030-02-01", 10500, 40, 60);
  const { r: r2 } = op.guardarGasto(d, { ...d.movimientos[0], importe: 62, fecha: "2030-02-02" });
  assert.deepEqual([d.repostajes[0].importe, d.repostajes[0].fecha, d.repostajes[0].litros], [62, "2030-02-02", 40]);
  // «Deshacer» de la corrección
  op.restaurarMovimientos(d, r2.deshacer.antes, r2.deshacer.quitar);
  assert.deepEqual([d.movimientos[0].importe, d.repostajes[0].importe], [60, 60]);
  // Borrar desde el historial y deshacer
  const { r: b } = op.borrarMovimiento(d, g.id);
  assert.deepEqual([d.movimientos.length, d.repostajes.length], [0, 0]);
  op.restaurarMovimientos(d, ...JSON.parse(JSON.stringify([b.borrados, null])));
  assert.deepEqual([d.movimientos.length, d.repostajes.length], [1, 1]);
  assert.equal(d.repostajes[0].movimientoId, g.id);
});

test("añadir litros a un gasto de gasolina ya apuntado lo convierte en repostaje (y quitarlos lo deshace)", () => {
  const { d, v } = cocheConDatos();
  const { r: g } = op.guardarGasto(d, { tipo: "gasto", partidaId: v.partidaCombustible, fecha: "2030-02-01", importe: 50 });
  assert.equal(d.repostajes.length, 0);
  const { r } = op.guardarGasto(d, { ...g }, { repostaje: { vehiculoId: v.id, km: 10400, litros: 33, lleno: false } });
  assert.equal(d.repostajes.length, 1);
  assert.deepEqual(r.deshacer.quitar, [d.repostajes[0].id]);
  op.guardarGasto(d, { ...g }, { repostaje: null });
  assert.equal(d.repostajes.length, 0);
});

test("mantenimiento de una partida no mensual: se paga desde la hucha y queda enlazado", () => {
  const { d, v, taller } = cocheConDatos();
  op.crearMovimiento(d, { tipo: "ahorro", objetivoId: OBJETIVO_FIJO.id, fecha: "2030-01-10", importe: 100 });
  const { r } = op.guardarGasto(d, { tipo: "gasto", partidaId: taller.id, fecha: "2030-02-10", importe: 140 }, { desdeHucha: true, mantenimiento: { vehiculoId: v.id, tipo: "revision", km: 11000, taller: "Taller inventado" } });
  assert.deepEqual([r.deHucha, r.deCuenta], [100, 40]);
  assert.equal(d.mantenimientos[0].movimientoId, r.id);
  const { r: b } = op.borrarMovimiento(d, r.id);
  assert.equal(b.borrados.length, 3, "gasto, retirada de la hucha y mantenimiento");
  assert.equal(d.mantenimientos.length, 0);
});

test("borrar el vehículo borra su cuaderno pero deja los gastos en Cuadra", () => {
  const { d, v } = cocheConDatos();
  repostar(d, v, "2030-02-01", 10500, 40, 60);
  op.crearRecordatorio(d, { vehiculoId: v.id, tipo: "itv", proximaFecha: "2031-01-01" });
  const { r: p } = op.crearPartida(d, { nombre: "Seguro", importe: 300, frecuencia: "Anual", vehiculoId: v.id });
  op.borrarVehiculo(d, v.id);
  assert.deepEqual([d.vehiculos.length, d.repostajes.length, d.recordatorios.length, d.movimientos.length], [0, 0, 0, 1]);
  assert.equal(d.partidas.find((x) => x.id === p.id).vehiculoId, null);
});

test("validación: recordatorio sin fecha ni km y porcentaje del coche fuera de rango", () => {
  const { d, v } = cocheConDatos();
  assert.throws(() => op.crearRecordatorio(d, { vehiculoId: v.id, tipo: "revision" }), /fecha, unos km/);
  assert.throws(() => op.crearPartida(d, { nombre: "Parking", importe: 50, vehiculoId: v.id, pctCoche: 150 }), /porcentaje/);
  assert.equal(op.crearPartida(d, { nombre: "Parking", importe: 50, vehiculoId: v.id, pctCoche: 40 }).r.pctCoche, 40);
});

// ---------- Repostar solo con el importe y los km ----------
test("sin litros: el tramo da los euros cada 100 km (y el consumo en litros queda vacío)", () => {
  const sin = (fecha, km, importe, lleno = true) => ({ ...rep(fecha, km, 0, lleno), importe });
  const tramos = tramosConsumo([sin("2030-01-05", 1000, 50), sin("2030-01-20", 1500, 40), sin("2030-02-01", 1700, 10, false), sin("2030-02-15", 2100, 30)]);
  assert.equal(tramos.length, 2);
  assert.deepEqual([tramos[0].km, tramos[0].importe, tramos[0].euros100, tramos[0].consumo], [500, 40, 8, null]);
  // El parcial se suma al tramo siguiente: (10 + 30) € / 600 km
  assert.deepEqual([tramos[1].km, tramos[1].importe, tramos[1].euros100], [600, 40, 6.67]);
  assert.equal(euros100Medio(tramos, "2030-03-01"), 7.27, "80 € / 1.100 km");
  assert.equal(consumoMedio(tramos, "2030-03-01"), null);
});

test("aviso sin litros: compara los euros cada 100 km del último tramo con la media", () => {
  const sin = (fecha, km, importe) => ({ ...rep(fecha, km, 0), importe });
  const base = [sin("2030-01-01", 1000, 40), sin("2030-01-15", 1500, 40), sin("2030-02-01", 2000, 40)];
  const a = avisoConsumo(tramosConsumo([...base, sin("2030-02-15", 2500, 50)]), "2030-03-01");
  assert.deepEqual([a.unidad, a.media, a.valor, a.exceso], ["euros", 8, 10, 25]);
});

test("repostar sin litros: se guarda con el importe y los km", () => {
  const { d, v } = cocheConDatos();
  const r = op.guardarGasto(d, { tipo: "gasto", partidaId: v.partidaCombustible, fecha: "2030-02-01", importe: 55 }, { repostaje: { vehiculoId: v.id, km: 10600 } }).r;
  assert.ok(r.id);
  assert.deepEqual([d.repostajes[0].km, d.repostajes[0].litros, d.repostajes[0].importe, d.repostajes[0].lleno], [10600, 0, 55, true]);
  assert.equal(preciosLitro(d, v, "2030-03-01").serie.length, 0, "sin litros no hay precio por litro");
});

test("sin depósitos llenos: media aproximada con todo lo pagado entre los km", () => {
  const parcial = (fecha, km, importe) => ({ ...rep(fecha, km, 0, false), importe });
  const rs = [parcial("2030-01-05", 1000, 30), parcial("2030-01-20", 1400, 30), parcial("2030-02-05", 1800, 34)];
  assert.deepEqual(tramosConsumo(rs), [], "sin llenos no hay tramos exactos");
  // (30 + 34) € / 800 km: el primero solo marca desde dónde se cuenta
  assert.equal(euros100Aprox(rs, "2030-03-01"), 8);
  assert.equal(euros100Aprox(rs.slice(0, 1), "2030-03-01"), null, "con uno solo no hay media");
});

// ---------- Ficha del vehículo ----------
test("ficha: marca, modelo, matrícula (en mayúsculas) y año; el año tiene que ser válido", () => {
  const { d, v } = cocheConDatos();
  op.actualizarVehiculo(d, v.id, { marca: "Marca inventada", modelo: "Modelo X", matricula: "0000 xyz", anio: 2015 });
  assert.deepEqual([v.marca, v.modelo, v.matricula, v.anio], ["Marca inventada", "Modelo X", "0000 XYZ", 2015]);
  assert.throws(() => op.actualizarVehiculo(d, v.id, { anio: 1800 }), /año/);
  op.actualizarVehiculo(d, v.id, { anio: "" });
  assert.equal(v.anio, null);
});

test("ficha: km actuales, km en Cuadra, repostajes y mantenimientos", () => {
  const { d, v } = cocheConDatos();
  repostar(d, v, "2030-01-31", 10800, 0, 60);
  repostar(d, v, "2030-03-02", 11600, 0, 64);
  op.guardarGasto(d, { tipo: "gasto", partidaId: v.partidaMantenimiento, fecha: "2030-03-05", importe: 90 }, { mantenimiento: { vehiculoId: v.id, tipo: "aceite", km: 11650 } });
  op.actualizarVehiculo(d, v.id, { anio: 2020 });
  const f = fichaCoche(d, v, "2030-03-10");
  assert.deepEqual([f.kmActuales, f.fechaKm, f.kmEnCuadra, f.antiguedad], [11650, "2030-03-05", 1650, 10]);
  assert.deepEqual([f.repostajes.n, f.repostajes.total, f.mantenimientos.n, f.mantenimientos.total], [2, 124, 1, 90]);
});

test("coste por km: sin gastos después de la primera lectura es «—», no 0 €/km", () => {
  const { d, v } = cocheConDatos();
  repostar(d, v, "2030-01-01", 10300, 0, 50); // el mismo día que se creó el coche
  op.actualizarVehiculo(d, v.id, {});
  const c = costeCoche(d, v, "2030-01-25");
  assert.equal(c.porKmCombustible, null);
  assert.equal(c.porKmTotal, null);
});
