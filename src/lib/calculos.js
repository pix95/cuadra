// Cálculos del presupuesto. Todo es puro: recibe los datos y devuelve cifras.
import { r2, sum, diasEnMes, fechaDe, iso, sumarDias, moverMes, hoyISO } from "./formato.js";
import { OBJETIVO_FIJO, AHORRO_PRINCIPAL, CUENTA_PRINCIPAL, objetivosConFijo, cuentas, cuentaDeAjuste, DIA_CORTE_NOMINA } from "../../shared/modelo.js";
export { OBJETIVO_FIJO, AHORRO_PRINCIPAL, CUENTA_PRINCIPAL, objetivosConFijo, cuentas, cuentaDeAjuste, DIA_CORTE_NOMINA };

export const FRECUENCIAS = ["Mensual", "Bimestral", "Trimestral", "Semestral", "Anual", "Meses concretos"];
// En «Meses concretos» el importe ya es el total del año
export const VECES = { Mensual: 12, Bimestral: 6, Trimestral: 4, Semestral: 2, Anual: 1, "Meses concretos": 1 };
export const CADA = { Mensual: "cada mes", Bimestral: "cada 2 meses", Trimestral: "cada 3 meses", Semestral: "cada 6 meses", Anual: "una vez al año", "Meses concretos": "al año, en meses concretos" };
export const esMesesConcretos = (p) => p.frecuencia === "Meses concretos";
// Lo que se cobra en un mes concreto (en «Meses concretos», el de ese mes)
export const importeCobro = (p, mes) => (esMesesConcretos(p) ? (p.calendario || []).find((c) => c.mes === Number(mes.slice(5, 7)))?.importe ?? 0 : p.importe);
// ¿La hucha sabe cuándo se cobra? (próximo cobro o meses concretos)
export const tieneCalendario = (p) => Boolean(p.cobroAncla) || (esMesesConcretos(p) && (p.calendario || []).length > 0);

export const esMensual = (p) => p.frecuencia === "Mensual";
export const prorrateo = (p) => (p.importe * VECES[p.frecuencia]) / 12;
export const anual = (p) => p.importe * VECES[p.frecuencia];
// Lo que una partida "cuesta" en un mes: su importe si es mensual, o la parte
// que toca apartar si es periódica.
export const previstoMes = (p) => (esMensual(p) ? p.importe : prorrateo(p));

export const ordenar = (ps) => [...ps].sort((a, b) => a.orden - b.orden);

export function presupuestoMensual(partidas) {
  const activas = partidas.filter((p) => p.activa);
  const mensual = r2(sum(activas.filter(esMensual), (p) => p.importe));
  const periodico = r2(sum(activas.filter((p) => !esMensual(p)), prorrateo));
  const recibos = r2(sum(activas.filter((p) => esMensual(p) && p.recibo), (p) => p.importe));
  return { mensual, periodico, recibos, variable: r2(mensual - recibos), total: r2(mensual + periodico), anual: r2(sum(activas, anual)) };
}

export function estadoDe(gastado, pres) {
  gastado = r2(gastado);
  if (pres <= 0) return gastado > 0 ? "pasado" : "ok";
  if (Math.abs(gastado - pres) < 0.01) return "completo";
  const x = gastado / pres;
  return x > 1 ? "pasado" : x >= 0.85 ? "cerca" : "ok";
}
export const porcentaje = (g, p) => (p > 0 ? Math.max(0, Math.min(100, (g / p) * 100)) : g > 0 ? 100 : 0);

export function ordenCategorias(partidas) {
  const out = [];
  ordenar(partidas).forEach((p) => {
    if (!out.includes(p.categoria)) out.push(p.categoria);
  });
  return out;
}

// Los ajustes ("Cuadrar con el banco", y los antiguos "inicial") cambian el
// saldo de una cuenta pero no son gasto, ingreso ni ahorro de ningún mes.
export const esAjuste = (m) => m.tipo === "ajuste" || m.tipo === "inicial";
// Mes al que cuenta un movimiento: el suyo si lo tiene (un gasto del 30 de
// noviembre con la nómina de diciembre ya ingresada), si no el de la fecha
export const mesDe = (m) => m.mes || m.fecha.slice(0, 7);
// La fecha dentro de su mes (el gasto del 30 de noviembre que cuenta para
// diciembre, en el día 1 de diciembre), para gráficos y series por día
export const fechaEnMes = (m) => (m.mes && m.mes !== m.fecha.slice(0, 7) ? `${m.mes}-01` : m.fecha);
export const movsDeMes = (db, mes) => db.movimientos.filter((m) => !esAjuste(m) && mesDe(m) === mes);

// El mes que estás viviendo: el del calendario, o el siguiente en cuanto su
// nómina está ingresada (el 29 de noviembre, con la de diciembre, es diciembre)
export function mesEnCurso(db, hoy = hoyISO()) {
  const actual = hoy.slice(0, 7);
  const siguiente = moverMes(actual, 1);
  const ing = db.meses?.[siguiente]?.ingresada;
  return ing && ing <= hoy ? siguiente : actual;
}

// Mes que se propone para un movimiento de una fecha: el siguiente si su nómina
// ya había entrado ese día, si no el de la fecha
export function mesPropuesto(db, fecha) {
  const sig = moverMes(fecha.slice(0, 7), 1);
  const ing = db.meses?.[sig]?.ingresada;
  return ing && fecha >= ing ? sig : fecha.slice(0, 7);
}
// El mes guardado si sigue valiendo para la fecha (el suyo o el siguiente); si no, el propuesto
export const mesParaFecha = (db, fecha, mes) => (mes === fecha.slice(0, 7) || mes === moverMes(fecha.slice(0, 7), 1) ? mes : mesPropuesto(db, fecha));

// Lo que el mes que viene un movimiento ya ha cambiado en el banco: nóminas y
// movimientos de meses posteriores al que estás viviendo, con fecha de hasta hoy.
// Cuadra no los cuenta hasta su mes, así que hay que sumarlos al comparar con el banco.
export function adelantadoAlBanco(db, hoy = hoyISO()) {
  const enCurso = mesEnCurso(db, hoy);
  const lista = [];
  for (const [mes, v] of Object.entries(db.meses)) {
    if (mes > enCurso && v?.ingresada && v.ingresada <= hoy && v.sueldo != null) lista.push({ mes, tipo: "nomina", importe: v.sueldo, ingresada: v.ingresada });
  }
  const porMes = new Map();
  for (const m of db.movimientos) {
    if (esAjuste(m) || m.fecha > hoy || mesDe(m) <= enCurso) continue;
    porMes.set(mesDe(m), (porMes.get(mesDe(m)) || 0) + (m.tipo === "ingreso" ? m.importe : -m.importe));
  }
  for (const [mes, importe] of porMes) if (Math.abs(importe) >= 0.005) lista.push({ mes, tipo: "movimientos", importe: r2(importe) });
  lista.sort((a, b) => a.mes.localeCompare(b.mes) || (a.tipo === "nomina" ? -1 : 1));
  return { lista, total: r2(sum(lista, (x) => x.importe)) };
}

export function gastosPorPartida(movs, partidas) {
  const ids = new Set(partidas.map((p) => p.id));
  const out = new Map();
  for (const m of movs) {
    if (m.tipo !== "gasto") continue;
    const k = ids.has(m.partidaId) ? m.partidaId : "_sin";
    out.set(k, (out.get(k) || 0) + m.importe);
  }
  return out;
}

export function faseMes(mes, hoy = hoyISO(), actual = hoy.slice(0, 7)) {
  return mes < actual ? "pasado" : mes > actual ? "futuro" : "actual";
}

// Resumen de un mes: lo que entra, lo que sale y cómo acabará si gastas lo previsto.
export function resumenMes(db, mes, hoy = hoyISO()) {
  const movs = movsDeMes(db, mes);
  const sueldo = db.meses[mes]?.sueldo ?? null;
  const gastado = r2(sum(movs.filter((m) => m.tipo === "gasto"), (m) => m.importe));
  const ingresos = r2(sum(movs.filter((m) => m.tipo === "ingreso"), (m) => m.importe));
  const ahorrado = r2(sum(movs.filter((m) => m.tipo === "ahorro"), (m) => m.importe));
  const gp = gastosPorPartida(movs, db.partidas);

  const entradas = r2((sueldo ?? 0) + ingresos);
  const disponible = r2(entradas - gastado - ahorrado);

  // Lo que todavía falta por salir según el presupuesto (nunca negativo por partida).
  // Los recibos no mensuales cuentan como lo que toca apartar este mes a la hucha
  // (la aportación sugerida) menos lo que ya has apartado.
  let pendienteMensual = 0;
  for (const p of db.partidas) {
    if (!p.activa || !esMensual(p)) continue;
    pendienteMensual += Math.max(0, p.importe - (gp.get(p.id) || 0));
  }
  const hucha = aportacionHucha(db, mes);
  const pendiente = r2(pendienteMensual + Math.max(0, hucha.sugerida - hucha.apartadoMes));
  const prevision = r2(disponible - pendiente);

  // La cuenta principal arrastra lo que sobró (o faltó) de los meses anteriores
  const arrastre = saldoCuentaAl(db, moverMes(mes, -1), hoy);
  const ajustesMes = r2(sum(db.movimientos.filter((m) => m.tipo === "ajuste" && m.objetivoId === CUENTA_PRINCIPAL.id && mesDe(m) === mes), (m) => m.importe));
  const delMes = mes >= primerMesCuenta(db, hoy) ? disponible : 0;
  const saldoCuenta = r2(arrastre + delMes + ajustesMes);

  const pres = presupuestoMensual(db.partidas);
  const dias = diasEnMes(mes);
  const fase = faseMes(mes, hoy, mesEnCurso(db, hoy));
  // Día del mes en el que estás (diciembre en curso el 30 de noviembre: día 1)
  const dia = fase === "actual" ? (mes === hoy.slice(0, 7) ? Number(hoy.slice(8, 10)) : mes > hoy.slice(0, 7) ? 1 : dias) : fase === "pasado" ? dias : 0;

  // Saldo del mes día a día (para la línea de la tarjeta)
  const porDia = new Array(dias + 1).fill(0);
  for (const m of movs) {
    const d = Number(fechaEnMes(m).slice(8, 10));
    porDia[d] += m.tipo === "ingreso" ? m.importe : -m.importe;
  }
  const serie = [];
  let saldo = arrastre + (sueldo ?? 0);
  for (let d = 1; d <= Math.max(1, dia); d++) {
    saldo += porDia[d];
    serie.push(r2(saldo));
  }

  return {
    mes, sueldo, gastado, ingresos, ahorrado, entradas, disponible, pendiente, prevision,
    arrastre, ajustesMes, saldoCuenta, hucha,
    presupuesto: pres, gp, fase, dias, dia, serie, movs,
    gastadoPct: entradas > 0 ? ((gastado + ahorrado) / entradas) * 100 : 0,
    ahorroPct: entradas > 0 ? (prevision / entradas) * 100 : 0,
  };
}

// Recibos mensuales (cargos que llegan una vez al mes) y si ya están pagados
// La partida de un préstamo sale siempre (sea recibo o no) los meses en que
// hay cuota, con el importe de esa cuota.
export function recibosMes(db, mes) {
  const gp = gastosPorPartida(movsDeMes(db, mes), db.partidas);
  const lista = [];
  for (const p of ordenar(db.partidas.filter((p) => p.activa && esMensual(p)))) {
    const pr = prestamoDePartida(db, p.id);
    const pagado = r2(gp.get(p.id) || 0);
    if (pr) {
      const filas = cuadroPrestamo(pr);
      const fila = filas.find((f) => f.fecha.slice(0, 7) === mes);
      if (!fila) continue;
      lista.push({ partida: { ...p, importe: fila.cuota }, pagado, hecho: pagado > 0, cuota: { n: fila.n, de: filas.length, prestamo: pr.nombre } });
    } else if (p.recibo && p.importe > 0) lista.push({ partida: p, pagado, hecho: pagado > 0 });
  }
  return lista;
}

// Recibos no mensuales que vencen en un mes según su calendario
export function recibosNoMensualesMes(db, mes) {
  const gp = gastosPorPartida(movsDeMes(db, mes), db.partidas);
  return ordenar(db.partidas.filter((p) => p.activa && !esMensual(p) && p.importe > 0 && cobraEnMes(p, mes))).map((p) => {
    const pagado = r2(gp.get(p.id) || 0);
    // Con el importe que toca ese mes (en «Meses concretos» cambia según el mes)
    return { partida: { ...p, importe: importeCobro(p, mes) }, pagado, hecho: pagado > 0 };
  });
}

// Gastos de cada partida periódica en lo que va de año (hasta el mes indicado)
export function acumuladoAño(db, mes) {
  const año = mes.slice(0, 4);
  const movs = db.movimientos.filter((m) => m.tipo === "gasto" && mesDe(m).startsWith(año) && mesDe(m) <= mes);
  return gastosPorPartida(movs, db.partidas);
}

// Saldo de una cuenta de ahorro: lo apartado − lo retirado + los ajustes
// (con "hasta", solo los movimientos anteriores a esa fecha)
export function ahorradoObjetivo(db, id, hasta = null) {
  return r2(
    sum(
      db.movimientos.filter(
        (m) => ((m.tipo === "ahorro" && m.objetivoId === id) || (esAjuste(m) && cuentaDeAjuste(m) === id)) && (!hasta || m.fecha < hasta)
      ),
      (m) => m.importe
    )
  );
}

// Partidas más usadas en los últimos 90 días (para los accesos rápidos).
// Los recibos no salen: se marcan desde «Recibos del mes» (y siguen en «Todas»).
export function partidasFrecuentes(db, n = 8, hoy = hoyISO()) {
  const limite = sumarDias(hoy, -90);
  const cuenta = new Map();
  db.movimientos.forEach((m) => {
    if (m.tipo === "gasto" && m.fecha >= limite) cuenta.set(m.partidaId, (cuenta.get(m.partidaId) || 0) + 1);
  });
  const elegibles = db.partidas.filter((p) => p.activa && !p.recibo);
  const ids = [...cuenta.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id).filter((id) => elegibles.some((p) => p.id === id));
  // Si aún hay pocos datos, se completan con las partidas mensuales y luego el resto
  for (const p of ordenar(elegibles.filter(esMensual))) if (!ids.includes(p.id)) ids.push(p.id);
  for (const p of ordenar(elegibles)) if (!ids.includes(p.id)) ids.push(p.id);
  return ids.slice(0, n).map((id) => elegibles.find((p) => p.id === id));
}

// ---------- Nómina ----------
// La configuración con sus valores por defecto. Sin importe configurado se
// propone el último sueldo usado.
export function configNomina(db) {
  const n = db.ajustes?.nomina;
  return {
    importe: n?.importe ?? db.ajustes?.sueldoSugerido ?? null,
    diaCorte: n?.diaCorte ?? DIA_CORTE_NOMINA,
    pagasExtra: n?.pagasExtra ?? { meses: [], importe: 0 },
  };
}

// La nómina que entra un día es la del mes siguiente (la del 26 de noviembre es
// la de diciembre). Si un mes llega tarde, se elige el otro mes a mano.
export function mesDeNomina(fecha) {
  return moverMes(fecha.slice(0, 7), 1);
}

// Lo que se propone ingresar como nómina de un mes (con la paga extra si toca)
export function importeNomina(db, mes) {
  const c = configNomina(db);
  const extra = c.pagasExtra.importe > 0 && c.pagasExtra.meses.includes(Number(mes.slice(5, 7))) ? c.pagasExtra.importe : 0;
  return { base: c.importe, extra, total: c.importe == null && !extra ? null : r2((c.importe ?? 0) + extra) };
}

// La nómina que toca ingresar hoy: su mes y si ya está ingresada
export function nominaDeHoy(db, hoy = hoyISO()) {
  const mes = mesDeNomina(hoy);
  const m = db.meses[mes];
  return { mes, sueldo: m?.sueldo ?? null, ingresada: m?.ingresada ?? null };
}

// Avisos para la campana
export function alertas(db, mes, hoy = hoyISO()) {
  const r = resumenMes(db, mes, hoy);
  const out = [];
  if (r.sueldo == null && r.fase !== "pasado") out.push({ nivel: "info", tipo: "nomina", mes, texto: "Aún no has ingresado la nómina de este mes." });
  // Desde el día del recordatorio, recordar la nómina del mes siguiente
  const nh = nominaDeHoy(db, hoy);
  if (r.fase === "actual" && nh.mes !== mes && nh.sueldo == null && Number(hoy.slice(8, 10)) >= configNomina(db).diaCorte)
    out.push({ nivel: "info", tipo: "nomina", mes: nh.mes, texto: "Cuando te llegue la nómina, pulsa «Ingresar nómina»: contará para el mes que viene." });
  for (const p of ordenar(db.partidas.filter((p) => p.activa && esMensual(p)))) {
    const g = r.gp.get(p.id) || 0;
    const e = estadoDe(g, p.importe);
    if (e === "pasado") out.push({ nivel: "mal", tipo: "partida", partida: p, texto: `Te has pasado ${eurTxt(g - p.importe)} en ${p.nombre}.` });
    else if (e === "cerca" && !p.recibo) out.push({ nivel: "aviso", tipo: "partida", partida: p, texto: `Llevas el ${Math.round((g / p.importe) * 100)} % de ${p.nombre}.` });
  }
  if (r.fase !== "pasado") out.push(...avisosCoche(db, hoy));
  if (r.fase !== "pasado") {
    const pend = recibosMes(db, mes).filter((x) => !x.hecho);
    if (pend.length) out.push({ nivel: "info", tipo: "recibos", texto: `${pend.length} ${pend.length === 1 ? "recibo pendiente" : "recibos pendientes"} este mes (${eurTxt(sum(pend, (x) => x.partida.importe))}).` });
    if (r.sueldo != null && r.prevision < 0) out.push({ nivel: "mal", tipo: "prevision", texto: `Con lo previsto acabarías el mes en ${eurTxt(r.prevision)}.` });
    const pendNM = recibosNoMensualesMes(db, mes).filter((x) => !x.hecho);
    if (pendNM.length)
      out.push({
        nivel: "info",
        tipo: "recibos",
        texto: `${pendNM.length === 1 ? `${pendNM[0].partida.nombre} vence` : `${pendNM.length} recibos no mensuales vencen`} este mes (${eurTxt(sum(pendNM, (x) => x.partida.importe))}).`,
      });
    const h = r.hucha;
    if (h.proximo && h.proximo.meses <= 1 && !h.proximo.cubierto)
      out.push({
        nivel: "mal",
        tipo: "hucha",
        texto: `La hucha no llega a ${h.proximo.partida.nombre} (${eurTxt(h.proximo.importe)}, ${h.proximo.meses === 0 ? "este mes" : "el mes que viene"}).`,
      });
    else if (h.estado < -1) out.push({ nivel: "aviso", tipo: "hucha", texto: `La hucha de recibos no mensuales va ${eurTxt(-h.estado)} por detrás.` });
  }
  return out;
}
const eurTxt = (n) => `${n < 0 ? "−" : ""}${Math.abs(r2(n)).toFixed(2).replace(".", ",")} €`;

// ---------- Periodos para el análisis ----------
export function rangoPeriodo(tipo, ancla) {
  if (tipo === "mes") {
    const mes = ancla.slice(0, 7);
    return { inicio: `${mes}-01`, fin: `${mes}-${String(diasEnMes(mes)).padStart(2, "0")}` };
  }
  if (tipo === "año") {
    const y = ancla.slice(0, 4);
    return { inicio: `${y}-01-01`, fin: `${y}-12-31` };
  }
  const d = fechaDe(ancla);
  const lunes = sumarDias(ancla, -((d.getDay() + 6) % 7));
  return { inicio: lunes, fin: sumarDias(lunes, 6) };
}

export function moverPeriodo(tipo, ancla, delta) {
  if (tipo === "mes") return `${moverMes(ancla.slice(0, 7), delta)}-01`;
  if (tipo === "año") return `${Number(ancla.slice(0, 4)) + delta}-01-01`;
  return sumarDias(ancla, 7 * delta);
}

export const diasEntre = (a, b) => Math.round((fechaDe(b) - fechaDe(a)) / 864e5);

// Lo que el presupuesto da a cada categoría en un periodo:
// - Partidas mensuales: su importe al mes (×12 en el año, la parte de 7 días en la semana).
// - Recibos no mensuales: lo que toca pagar en el periodo (los cobros de su
//   calendario). Si no tienen calendario, cuentan cuando hay un gasto suyo.
// - Las partidas archivadas solo cuentan si tienen gastos en el periodo.
export function presupuestoCategorias(db, tipo, inicio, fin, movs = []) {
  const conGasto = new Set(movs.map((m) => m.partidaId));
  const meses = [];
  for (let m = inicio.slice(0, 7); m <= fin.slice(0, 7); m = moverMes(m, 1)) meses.push(m);
  const out = new Map();
  for (const p of db.partidas) {
    if (!p.activa && !conGasto.has(p.id)) continue;
    let v = 0;
    if (esMensual(p)) v = tipo === "año" ? p.importe * 12 : tipo === "semana" ? (p.importe * 12 * 7) / 365 : p.importe;
    else if (tieneCalendario(p)) {
      // En la semana, solo si se ha pagado en ella (el cobro cae un día concreto)
      if (tipo !== "semana" || conGasto.has(p.id)) v = sum(meses.filter((m) => cobraEnMes(p, m)), (m) => importeCobro(p, m));
    } else if (conGasto.has(p.id)) v = tipo === "año" ? anual(p) : p.importe;
    if (v) out.set(p.categoria, (out.get(p.categoria) || 0) + v);
  }
  return out;
}

// Gastos de un periodo, comparados con el anterior y con el presupuesto
export function analisisPeriodo(db, tipo, ancla, hoy = hoyISO()) {
  // Con la nómina del mes que viene ya ingresada, ese mes ya ha empezado
  if (tipo !== "semana" && mesEnCurso(db, hoy) > hoy.slice(0, 7)) hoy = `${mesEnCurso(db, hoy)}-01`;
  const { inicio, fin } = rangoPeriodo(tipo, ancla);
  // En la semana cuenta la fecha real; en el mes y el año, el mes al que cuenta
  const fechaDe_ = tipo === "semana" ? (m) => m.fecha : fechaEnMes;
  const gastos = db.movimientos.filter((m) => m.tipo === "gasto").map((m) => ({ ...m, fecha: fechaDe_(m) }));
  const enRango = (a, b) => gastos.filter((m) => m.fecha >= a && m.fecha <= b);
  const movs = enRango(inicio, fin);
  const total = r2(sum(movs, (m) => m.importe));
  const enCurso = hoy >= inicio && hoy <= fin;
  const futuro = hoy < inicio;

  // Periodo anterior, cortado en el mismo punto si este está a medias
  const ant = rangoPeriodo(tipo, moverPeriodo(tipo, ancla, -1));
  let finAnt = ant.fin;
  if (enCurso) {
    const corte = sumarDias(ant.inicio, diasEntre(inicio, hoy));
    if (corte < finAnt) finAnt = corte;
  }
  const totalAnt = r2(sum(enRango(ant.inicio, finAnt), (m) => m.importe));

  const pres = presupuestoMensual(db.partidas);
  const presupuesto = tipo === "mes" ? pres.total : tipo === "año" ? pres.anual : r2((pres.total * 12) / 365 * 7);

  // Barras y media: solo el gasto variable (los recibos caen de golpe y lo deforman)
  const esRecibo = new Set(db.partidas.filter((p) => p.recibo).map((p) => p.id));
  const variables = movs.filter((m) => !esRecibo.has(m.partidaId));
  const totalVariable = r2(sum(variables, (m) => m.importe));
  let barras = [];
  if (tipo === "año") {
    const y = inicio.slice(0, 4);
    for (let i = 1; i <= 12; i++) {
      const m = `${y}-${String(i).padStart(2, "0")}`;
      barras.push({ clave: m, valor: r2(sum(variables.filter((x) => x.fecha.startsWith(m)), (x) => x.importe)), futuro: m > hoy.slice(0, 7) });
    }
  } else {
    const n = diasEntre(inicio, fin) + 1;
    for (let i = 0; i < n; i++) {
      const f = sumarDias(inicio, i);
      barras.push({ clave: f, valor: r2(sum(variables.filter((x) => x.fecha === f), (x) => x.importe)), futuro: f > hoy });
    }
  }
  const transcurridas = barras.filter((b) => !b.futuro).length || barras.length;
  const media = futuro ? 0 : r2(totalVariable / transcurridas);
  // Lo que permite el presupuesto de gasto variable por día (o por mes en la vista anual)
  const mediaPrevista = r2(tipo === "año" ? pres.variable : (pres.variable * 12) / 365);

  // Categorías
  const porId = new Map(db.partidas.map((p) => [p.id, p]));
  const cats = new Map();
  for (const m of movs) {
    const p = porId.get(m.partidaId);
    const c = p ? p.categoria : "Sin partida";
    const x = cats.get(c) || { categoria: c, total: 0, n: 0, icono: p?.icono };
    x.total += m.importe;
    x.n++;
    cats.set(c, x);
  }
  // Cada categoría frente a lo que le da el presupuesto en el periodo. Se
  // calcula con las partidas de ahora: si cambias el presupuesto, se adapta.
  const presCat = presupuestoCategorias(db, tipo, inicio, fin, movs);
  const categorias = [...cats.values()]
    .map((c) => {
      const pres = r2(presCat.get(c.categoria) || 0);
      const t = r2(c.total);
      return { ...c, total: t, presupuesto: pres, pct: pres > 0 ? (t / pres) * 100 : null, estado: estadoDe(t, pres), parte: total > 0 ? (t / total) * 100 : 0 };
    })
    .filter((c) => Math.abs(c.total) >= 0.005)
    .sort((a, b) => b.total - a.total);

  return {
    inicio, fin, total, totalAnt, enCurso, futuro, presupuesto, barras, media, mediaPrevista, totalVariable, categorias, movs,
    variacion: totalAnt > 0 ? ((total - totalAnt) / totalAnt) * 100 : null,
    usoPct: presupuesto > 0 ? (total / presupuesto) * 100 : 0,
  };
}

// ---------- Simulador ----------
export function resultadoSimulacion(s) {
  const activas = s.partidas.filter((p) => p.activa);
  const fijos = r2(sum(activas.filter(esMensual), (p) => p.importe));
  const periodicos = r2(sum(activas.filter((p) => !esMensual(p)), (p) => (p.cobraEsteMes ? p.importe : prorrateo(p))));
  const puntuales = r2(sum(s.extras, (e) => e.importe));
  const ingresos = r2((Number(s.sueldo) || 0) + (Number(s.ingresosExtra) || 0));
  const gastos = r2(fijos + periodicos + puntuales);
  const resultado = r2(ingresos - gastos);
  const porCategoria = new Map();
  for (const p of activas) porCategoria.set(p.categoria, (porCategoria.get(p.categoria) || 0) + (esMensual(p) ? p.importe : p.cobraEsteMes ? p.importe : prorrateo(p)));
  if (puntuales) porCategoria.set("Gastos puntuales", puntuales);
  return {
    ingresos, fijos, periodicos, puntuales, gastos, resultado,
    ahorroPct: ingresos > 0 ? (resultado / ingresos) * 100 : 0,
    usoPct: ingresos > 0 ? (gastos / ingresos) * 100 : gastos > 0 ? 100 : 0,
    porCategoria: [...porCategoria.entries()].map(([categoria, total]) => ({ categoria, total: r2(total) })).sort((a, b) => b.total - a.total),
  };
}

export { iso };

// ---------- Ahorros ----------
const ultimoDia = (mes) => `${mes}-${String(diasEnMes(mes)).padStart(2, "0")}`;

// Primer mes con datos (sueldo o movimientos)
export function primerMes(db, hoy = hoyISO()) {
  const meses = [...Object.keys(db.meses), ...db.movimientos.filter((m) => !esAjuste(m)).map(mesDe)].filter((m) => m <= mesEnCurso(db, hoy)).sort();
  return meses[0] || hoy.slice(0, 7);
}

// ---------- Cuenta principal ----------
// El arrastre empieza en el primer mes con sueldo: los meses anteriores (los de
// la versión antigua no tienen sueldo) solo restarían y no reflejan la cuenta.
export function primerMesCuenta(db, hoy = hoyISO()) {
  const conSueldo = Object.keys(db.meses).filter((m) => db.meses[m]?.sueldo != null).sort();
  return conSueldo[0] || hoy.slice(0, 7);
}

// Lo que sobra (o falta) de un mes: sueldo + ingresos − gastos − ahorro neto
function disponibleMes(db, mes) {
  let total = db.meses[mes]?.sueldo ?? 0;
  for (const m of db.movimientos) {
    if (esAjuste(m) || mesDe(m) !== mes) continue;
    total += m.tipo === "ingreso" ? m.importe : -m.importe;
  }
  return total;
}

// Saldo de la cuenta principal al cerrar un mes: lo que sobró de cada mes desde
// el primero con sueldo (también en negativo) + los ajustes hasta ese mes.
export function saldoCuentaAl(db, mes, hoy = hoyISO()) {
  let saldo = sum(db.movimientos.filter((m) => m.tipo === "ajuste" && m.objetivoId === CUENTA_PRINCIPAL.id && m.fecha.slice(0, 7) <= mes), (m) => m.importe);
  for (let m = primerMesCuenta(db, hoy); m <= mes; m = moverMes(m, 1)) saldo += disponibleMes(db, m);
  return r2(saldo);
}

// Si el mes pasado te sobró dinero, propone apartarlo: como mucho lo que sobró
// ese mes, sin pasar de lo que había en la cuenta al cerrarlo.
export function propuestaCierre(db, hoy = hoyISO()) {
  const mes = moverMes(hoy.slice(0, 7), -1);
  const r = resumenMes(db, mes, hoy);
  const importe = r2(Math.min(r.disponible, r.saldoCuenta));
  if (r.sueldo == null || importe < 1) return null;
  return { mes, importe, fecha: ultimoDia(mes) };
}

// ---------- Recibos no mensuales: calendario ----------
const PASO = { Bimestral: 2, Trimestral: 3, Semestral: 6, Anual: 12 };
const mesesEntre = (a, b) => {
  const [ya, ma] = a.split("-").map(Number);
  const [yb, mb] = b.split("-").map(Number);
  return (yb - ya) * 12 + (mb - ma);
};
// ¿Se cobra este recibo en ese mes? Desde el mes del próximo cobro, cada tantos meses
export function cobraEnMes(p, mes) {
  if (esMesesConcretos(p)) return importeCobro(p, mes) > 0;
  if (esMensual(p) || !p.cobroAncla) return false;
  const n = mesesEntre(p.cobroAncla, mes);
  return n >= 0 && n % PASO[p.frecuencia] === 0;
}
// Los próximos cobros de una partida a partir de un mes
export function proximosCobros(p, desde, n = 4) {
  const out = [];
  if (esMesesConcretos(p)) {
    for (let i = 0, m = desde; i < 24 && out.length < n; i++, m = moverMes(m, 1)) if (cobraEnMes(p, m)) out.push(m);
    return out;
  }
  if (esMensual(p) || !p.cobroAncla) return out;
  let m = p.cobroAncla;
  while (m < desde) m = moverMes(m, PASO[p.frecuencia]);
  for (let i = 0; i < n; i++, m = moverMes(m, PASO[p.frecuencia])) out.push(m);
  return out;
}
// Cobros de los recibos no mensuales en los próximos n meses (contando el actual)
export function calendarioCobros(db, desde, n = 12) {
  const out = [];
  const conFecha = ordenar(db.partidas.filter((p) => p.activa && !esMensual(p) && p.importe > 0 && tieneCalendario(p)));
  for (let k = 0; k < n; k++) {
    const mes = moverMes(desde, k);
    for (const p of conFecha) if (cobraEnMes(p, mes)) out.push({ mes, k, partida: p, importe: importeCobro(p, mes) });
  }
  return out;
}

// Cuánto apartar este mes a «Recibos no mensuales» para llegar a todos los
// cobros de los próximos 12 meses. Se supone que se aparta a principio de mes,
// antes de los recibos.
//  - sugerida: el máximo, entre los meses k (0 = este), de
//    (cobros hasta k − saldo a principio de mes) / (k + 1), nunca menos de 0,
//    más el prorrateo de los recibos sin fecha.
//  - estado: saldo − saldo necesario (el mínimo que bastaría aportando solo el
//    prorrateo normal cada mes). Positivo: vas adelantado; negativo: por detrás.
//    Apartar este mes hasta el prorrateo no lo cambia (es lo que tocaba); lo
//    que pase de ahí, sí.
//  - proximo: el próximo cobro y si la hucha llegará (aportando el prorrateo).
export function aportacionHucha(db, mes = mesEnCurso(db)) {
  // Saldo "de partida" del mes: lo de antes + los ajustes y las retiradas a mano de
  // este mes (cambian lo que hay). No incluye lo apartado este mes ni las
  // retiradas por pagar recibos (esos recibos ya están en los cobros del mes).
  const deLaHucha = db.movimientos.filter((m) => (m.tipo === "ahorro" && m.objetivoId === OBJETIVO_FIJO.id) || (esAjuste(m) && cuentaDeAjuste(m) === OBJETIVO_FIJO.id));
  const delMes = deLaHucha.filter((m) => mesDe(m) === mes);
  const saldoInicio = r2(
    sum(deLaHucha.filter((m) => mesDe(m) < mes), (m) => m.importe) + sum(delMes.filter((m) => esAjuste(m) || (m.importe < 0 && !m.enlace)), (m) => m.importe)
  );
  const aportes = delMes.filter((m) => m.tipo === "ahorro" && m.importe > 0 && !m.enlace);
  const apartadoMes = r2(sum(aportes, (m) => m.importe));
  const saldo = ahorradoObjetivo(db, OBJETIVO_FIJO.id);

  const noMensuales = db.partidas.filter((p) => p.activa && !esMensual(p) && p.importe > 0);
  const sinFecha = r2(sum(noMensuales.filter((p) => !tieneCalendario(p)), prorrateo));
  const prorrateoConFecha = sum(noMensuales.filter(tieneCalendario), prorrateo);
  const prorrateoTotal = r2(prorrateoConFecha + sinFecha);

  const cobros = calendarioCobros(db, mes, 12);
  const acumulado = [];
  for (let k = 0, c = 0; k < 12; k++) {
    c += sum(cobros.filter((x) => x.k === k), (x) => x.importe);
    acumulado.push(c);
  }
  const sugerida = r2(Math.max(0, ...acumulado.map((c, k) => (c - saldoInicio) / (k + 1))) + sinFecha);
  const necesario = Math.max(0, ...acumulado.map((c, k) => c - prorrateoConFecha * (k + 1)));
  const estado = r2(saldoInicio - necesario + Math.max(0, apartadoMes - prorrateoTotal));

  // El próximo cobro que aún no se ha pagado (los de este mes ya cargados se saltan)
  const pagadoEsteMes = gastosPorPartida(movsDeMes(db, mes), db.partidas);
  const x = cobros.find((c) => c.k > 0 || !(pagadoEsteMes.get(c.partida.id) > 0));
  let proximo = null;
  if (x) {
    // Lo que habrá ese mes: el saldo de principio de mes + lo de este mes (lo
    // apartado, o el prorrateo si aún no) + el prorrateo de los meses siguientes
    const tendra = saldoInicio + Math.max(apartadoMes, prorrateoConFecha) + prorrateoConFecha * x.k;
    proximo = { partida: x.partida, mes: x.mes, importe: x.importe, meses: x.k, cubierto: tendra + 0.005 >= acumulado[x.k] };
  }
  return { saldo, saldoInicio, apartadoMes, sugerida, estado, proximo, cobros, prorrateo: prorrateoTotal, sinFecha };
}

// Lo apartado cada mes (últimos n meses hasta "hasta") y qué parte del sueldo supone
export function evolucionAhorro(db, hasta, n = 12) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const mes = moverMes(hasta, -i);
    const movs = movsDeMes(db, mes);
    // Las retiradas para pagar recibos (enlazadas) no son "dejar de ahorrar"
    const ahorrado = r2(sum(movs.filter((m) => m.tipo === "ahorro" && !m.enlace), (m) => m.importe));
    const entradas = r2((db.meses[mes]?.sueldo ?? 0) + sum(movs.filter((m) => m.tipo === "ingreso"), (m) => m.importe));
    out.push({ mes, ahorrado, entradas, pct: entradas > 0 ? (ahorrado / entradas) * 100 : null });
  }
  return out;
}

// La hucha como un recibo más del mes: apartar lo que toca. Se da por hecho
// cuando lo apartado ese mes llega a lo que toca.
export function reciboHucha(db, mes) {
  const h = aportacionHucha(db, mes);
  if (h.sugerida <= 0 && h.apartadoMes <= 0) return null;
  const falta = r2(Math.max(0, h.sugerida - h.apartadoMes));
  return { sugerida: h.sugerida, apartado: h.apartadoMes, falta, hecho: falta < 0.01, saldo: h.saldo };
}
// Una partida que hace de «apartar a la hucha» a mano (cuenta doble con la hucha)
export const partidaHuchaDuplicada = (db) => db.partidas.find((p) => p.activa && esMensual(p) && /no mensual|hucha/i.test(p.nombre)) || null;

// "Recibos no mensuales": saldo y cuánto apartar (ver aportacionHucha)
export function huchaPeriodicos(db, mes) {
  const h = aportacionHucha(db, mes);
  return { ...h, alMes: h.prorrateo };
}

export const ahorrosPrincipales = (db) => ahorradoObjetivo(db, AHORRO_PRINCIPAL.id);

// Lo que hay entre todas las cuentas de ahorro
// Un objetivo sin meta es una cuenta de ahorro (un colchón, otra cuenta del
// banco…). Al ponerle una meta pasa a Objetivos, y al quitársela vuelve.
export const tieneMeta = (o) => Number(o?.meta) > 0;
export const cuentasDeAhorro = (db) => (db.objetivos || []).filter((o) => !tieneMeta(o));
export const objetivosConMeta = (db) => (db.objetivos || []).filter(tieneMeta);

export function resumenCuentas(db) {
  const principales = ahorrosPrincipales(db);
  const noMensuales = huchaPeriodicos(db).saldo;
  const otras = r2(sum(cuentasDeAhorro(db), (o) => ahorradoObjetivo(db, o.id)));
  const objetivos = r2(sum(objetivosConMeta(db), (o) => ahorradoObjetivo(db, o.id)));
  return { principales, noMensuales, otras, objetivos, total: r2(principales + noMensuales + otras + objetivos) };
}

// ---------- Coche ----------
// Repostajes, consumo de lleno a lleno, costes y recordatorios. Las fechas son
// "AAAA-MM-DD"; "hoy" se puede pasar para las pruebas.

const DIAS_MES = 30.44;
export function sumarMeses(f, n) {
  const mes = moverMes(f.slice(0, 7), n);
  return `${mes}-${String(Math.min(Number(f.slice(8, 10)), diasEnMes(mes))).padStart(2, "0")}`;
}

export const vehiculoPrincipal = (db) => (db.vehiculos || []).find((v) => v.activo) || (db.vehiculos || [])[0] || null;
export const ordenRepostajes = (rs) => [...rs].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.km - b.km);
export const repostajesDe = (db, vid) => ordenRepostajes((db.repostajes || []).filter((r) => r.vehiculoId === vid));
export const mantenimientosDe = (db, vid) => (db.mantenimientos || []).filter((m) => m.vehiculoId === vid).sort((a, b) => a.fecha.localeCompare(b.fecha));
export const precioLitro = (r) => (r.litros > 0 ? Math.round((r.importe / r.litros) * 1000) / 1000 : null);
// Un vehículo y la partida de un gasto: ¿es su combustible o su mantenimiento?
export const vehiculoDeCombustible = (db, partidaId) => (partidaId && (db.vehiculos || []).find((v) => v.partidaCombustible === partidaId)) || null;
export const vehiculoDeMantenimiento = (db, partidaId) => (partidaId && (db.vehiculos || []).find((v) => v.partidaMantenimiento === partidaId)) || null;

// Tramos entre repostajes. Basta con el importe y los km: lo que pagas al
// repostar es lo que has gastado desde el repostaje anterior, así que el
// importe entre los km da lo que cuesta cada 100 km (euros100). Si se
// apuntan los litros, también sale el consumo (l/100 km).
// Con el depósito lleno (lo normal) cada repostaje cierra un tramo. Un
// parcial se suma al tramo siguiente, y lo de antes del primer lleno no cuenta.
export function tramosConsumo(repostajes) {
  const out = [];
  let ancla = null;
  let litros = 0;
  let importe = 0;
  let conLitros = true;
  for (const r of ordenRepostajes(repostajes)) {
    if (ancla) {
      litros += r.litros || 0;
      importe += r.importe || 0;
      if (!(r.litros > 0)) conLitros = false;
    }
    if (!r.lleno) continue;
    if (ancla && r.km > ancla.km) {
      const km = r.km - ancla.km;
      out.push({
        desde: ancla.fecha, hasta: r.fecha, kmDesde: ancla.km, kmHasta: r.km, km, id: r.id,
        importe: r2(importe), euros100: r2((importe / km) * 100),
        litros: conLitros ? r2(litros) : null, consumo: conLitros ? r2((litros / km) * 100) : null,
      });
    }
    ancla = r;
    litros = 0;
    importe = 0;
    conLitros = true;
  }
  return out;
}

// Media ponderada de los tramos que acaban en los últimos meses: litros (o
// euros) totales entre km totales. Solo cuenta los tramos que tienen el dato.
function mediaTramos(tramos, campo, hoy, meses) {
  const desde = sumarMeses(hoy, -meses);
  const ts = tramos.filter((t) => t.hasta > desde && t.hasta <= hoy && t[campo] != null);
  const km = sum(ts, (t) => t.km);
  return km > 0 ? r2((sum(ts, (t) => t[campo]) / km) * 100) : null;
}
export const consumoMedio = (tramos, hoy = hoyISO(), meses = 6) => mediaTramos(tramos, "litros", hoy, meses);
export const euros100Medio = (tramos, hoy = hoyISO(), meses = 6) => mediaTramos(tramos, "importe", hoy, meses);

// Aproximación cuando no hay dos depósitos llenos: todo lo pagado desde una
// lectura de referencia entre los km recorridos. Con varios repostajes el
// error (lo que haya en el depósito al principio y al final) pesa poco.
export function euros100Aprox(repostajes, hoy = hoyISO(), meses = 6) {
  const desde = sumarMeses(hoy, -meses);
  const rs = ordenRepostajes(repostajes).filter((r) => r.fecha <= hoy);
  const antes = rs.filter((r) => r.fecha <= desde);
  const dentro = rs.filter((r) => r.fecha > desde);
  const base = antes.length ? antes[antes.length - 1] : dentro.shift();
  if (!base || !dentro.length) return null;
  const km = dentro[dentro.length - 1].km - base.km;
  return km > 0 ? r2((sum(dentro, (r) => r.importe || 0) / km) * 100) : null;
}

// Aviso si el último tramo gasta más de un 15 % por encima de la media de los
// anteriores: en litros si los hay; si no, en euros cada 100 km.
export function avisoConsumo(tramos, hoy = hoyISO()) {
  if (tramos.length < 2) return null;
  const ultimo = tramos[tramos.length - 1];
  const antes = tramos.slice(0, -1);
  const enLitros = ultimo.consumo != null && antes.some((t) => t.consumo != null);
  const medio = enLitros ? consumoMedio : euros100Medio;
  const media = medio(antes, hoy) ?? medio(antes, hoy, 24);
  const valor = enLitros ? ultimo.consumo : ultimo.euros100;
  if (!media || valor <= media * 1.15) return null;
  return { ultimo, media, valor, unidad: enLitros ? "litros" : "euros", exceso: r2(((valor - media) / media) * 100) };
}

// Lecturas del cuentakilómetros: al crear el vehículo, repostajes y mantenimientos con km
export function lecturasKm(db, v) {
  const out = [];
  if (v.creado) out.push({ fecha: String(v.creado).slice(0, 10), km: v.kmIniciales || 0 });
  for (const r of repostajesDe(db, v.id)) out.push({ fecha: r.fecha, km: r.km });
  for (const m of mantenimientosDe(db, v.id)) if (m.km != null) out.push({ fecha: m.fecha, km: m.km });
  return out.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.km - b.km);
}

export function kmActuales(db, v) {
  const ls = lecturasKm(db, v);
  return ls.length ? Math.max(...ls.map((l) => l.km)) : v.kmIniciales || 0;
}

// Km recorridos en los últimos 12 meses (desde la última lectura anterior a
// la ventana, si la hay) y la media al mes. Hacen falta al menos 3 semanas.
export function kmRecorridos(db, v, hoy = hoyISO(), meses = 12) {
  const desde = sumarMeses(hoy, -meses);
  const ls = lecturasKm(db, v).filter((l) => l.fecha <= hoy);
  const antes = ls.filter((l) => l.fecha < desde);
  const dentro = [...(antes.length ? [antes[antes.length - 1]] : []), ...ls.filter((l) => l.fecha >= desde)];
  if (dentro.length < 2) return { km: 0, dias: 0, desde: dentro[0]?.fecha ?? null, alMes: null, alAño: null };
  const primera = dentro[0];
  const ultima = dentro.reduce((a, l) => (l.km >= a.km ? l : a), dentro[0]);
  const km = Math.max(0, ultima.km - primera.km);
  const dias = diasEntre(primera.fecha, ultima.fecha);
  const alMes = dias >= 21 ? Math.round((km / dias) * DIAS_MES) : null;
  return { km, dias, desde: primera.fecha, alMes, alAño: alMes == null ? null : alMes * 12 };
}

// Km que marcará hoy el cuentakilómetros (la última lectura más lo que se suele hacer)
export function kmEstimados(db, v, hoy = hoyISO()) {
  const ls = lecturasKm(db, v);
  const ultima = ls.reduce((a, l) => (!a || l.km >= a.km ? l : a), null);
  if (!ultima) return v.kmIniciales || 0;
  const { alMes } = kmRecorridos(db, v, hoy);
  const dias = Math.max(0, diasEntre(ultima.fecha, hoy));
  return Math.round(ultima.km + (alMes ? (alMes * dias) / DIAS_MES : 0));
}

// Precio por litro: el último, la media de 12 meses (ponderada) y su evolución
export function preciosLitro(db, v, hoy = hoyISO()) {
  const rs = repostajesDe(db, v.id).filter((r) => r.litros > 0 && r.importe > 0);
  const desde = sumarMeses(hoy, -12);
  const año = rs.filter((r) => r.fecha > desde && r.fecha <= hoy);
  const litros = sum(año, (r) => r.litros);
  return {
    serie: rs.map((r) => ({ id: r.id, fecha: r.fecha, precio: precioLitro(r) })),
    ultimo: rs.length ? precioLitro(rs[rs.length - 1]) : null,
    media: litros > 0 ? Math.round((sum(año, (r) => r.importe) / litros) * 1000) / 1000 : null,
  };
}

// Lo que cuesta el coche: combustible y mantenimiento de los últimos 12 meses
// (de sus partidas en Cuadra), más las partidas marcadas «del coche».
export function costeCoche(db, v, hoy = hoyISO()) {
  const desde = sumarMeses(hoy, -12);
  const gastos = (pid) => (pid ? db.movimientos.filter((m) => m.tipo === "gasto" && m.partidaId === pid && m.fecha > desde && m.fecha <= hoy) : []);
  const gc = gastos(v.partidaCombustible);
  const gm = v.partidaMantenimiento === v.partidaCombustible ? [] : gastos(v.partidaMantenimiento);
  const combustible = r2(sum(gc, (m) => m.importe));
  const mantenimiento = r2(sum(gm, (m) => m.importe));
  // Meses que cubren los datos (un vehículo recién creado no tiene 12)
  const fechas = [...gc, ...gm].map((m) => m.fecha).concat(v.creado ? [String(v.creado).slice(0, 10)] : []);
  const inicio = fechas.length ? fechas.reduce((a, f) => (f < a ? f : a)) : hoy;
  const meses = r2(Math.min(12, Math.max(1, diasEntre(inicio < desde ? desde : inicio, hoy) / DIAS_MES)));
  const partidas = db.partidas
    .filter((p) => p.activa && p.vehiculoId === v.id && p.id !== v.partidaCombustible && p.id !== v.partidaMantenimiento)
    .map((p) => ({ partida: p, alMes: r2((previstoMes(p) * (p.pctCoche ?? 100)) / 100) }));
  const fijos = r2(sum(partidas, (x) => x.alMes));
  // Coste por km: lo gastado después de la primera lectura de la ventana
  const km = kmRecorridos(db, v, hoy);
  const trasLectura = (lista) => r2(sum(lista.filter((m) => km.desde && m.fecha > km.desde), (m) => m.importe));
  const cKm = trasLectura(gc);
  const mKm = trasLectura(gm);
  // Sin gasto después de la primera lectura no hay coste por km (no 0 €/km)
  const hayKm = km.km > 0 && cKm + mKm > 0;
  return {
    combustible,
    mantenimiento,
    meses,
    partidas,
    fijos,
    alMes: r2((combustible + mantenimiento) / meses + fijos),
    porKmCombustible: hayKm && cKm > 0 ? Math.round((cKm / km.km) * 1000) / 1000 : null,
    porKmTotal: hayKm ? Math.round(((cKm + mKm) / km.km) * 1000) / 1000 : null,
    km,
  };
}

// Combustible de un mes frente a lo presupuestado en su partida
export function combustibleMes(db, v, mes) {
  const p = db.partidas.find((x) => x.id === v.partidaCombustible);
  const gastado = r2(sum(db.movimientos.filter((m) => m.tipo === "gasto" && m.partidaId === v.partidaCombustible && mesDe(m) === mes), (m) => m.importe));
  return { partida: p || null, gastado, presupuesto: p ? r2(previstoMes(p)) : null };
}

// ---------- Recordatorios del coche ----------
export const NOMBRES_RECORDATORIO = { itv: "ITV", revision: "Revisión", seguro: "Seguro", impuesto: "Impuesto de circulación", aceite: "Cambio de aceite", otro: "Recordatorio" };
export const nombreRecordatorio = (r) => (r.tipo === "otro" && r.nota ? r.nota : NOMBRES_RECORDATORIO[r.tipo] || "Recordatorio");

export function plazoTxt(dias) {
  if (dias < -1) return `hace ${-dias} días`;
  if (dias === -1) return "ayer";
  if (dias === 0) return "hoy";
  if (dias === 1) return "mañana";
  if (dias < 14) return `en ${dias} días`;
  if (dias < 60) return `en ${Math.round(dias / 7)} semanas`;
  const m = Math.round(dias / DIAS_MES);
  return m < 24 ? `en ${m} meses` : `en ${Math.round(m / 12)} años`;
}
const kmTxt = (n) => `${Math.round(n).toLocaleString("es-ES")} km`;

// Estado: vencido, pronto (menos de 30 días o 1.000 km) o al día. Los km que
// faltan se pasan a días con la media mensual, para saber qué llega antes.
export function estadoRecordatorio(rec, kmHoy, kmMes, hoy = hoyISO()) {
  const dias = rec.proximaFecha ? diasEntre(hoy, rec.proximaFecha) : null;
  const km = rec.proximosKm != null && kmHoy != null ? Math.round(rec.proximosKm - kmHoy) : null;
  const diasKm = km != null && kmMes > 0 ? Math.round((km / kmMes) * DIAS_MES) : null;
  const vencido = (dias != null && dias < 0) || (km != null && km < 0);
  const pronto = !vencido && ((dias != null && dias < 30) || (km != null && km < 1000));
  const estado = vencido ? "vencido" : pronto ? "pronto" : "al-dia";
  const nombre = nombreRecordatorio(rec);
  let cuando;
  if (km != null && km < 0) cuando = `venció hace ${kmTxt(-km)}`;
  else if (dias != null && dias < 0) cuando = `venció ${plazoTxt(dias)}`;
  else if (km != null && (dias == null || km < 1000 || (diasKm != null && diasKm < dias))) cuando = `en ${kmTxt(km)}`;
  else cuando = plazoTxt(dias);
  // Para ordenar: lo que llegue antes
  const porKm = diasKm ?? (km != null && km < 1000 ? km / 50 : Infinity);
  const urgencia = Math.min(dias ?? Infinity, porKm);
  return { recordatorio: rec, estado, dias, km, diasKm, nombre, cuando, texto: `${nombre} ${cuando}`, urgencia };
}

export function recordatoriosCoche(db, v, hoy = hoyISO()) {
  const kmHoy = kmEstimados(db, v, hoy);
  const { alMes } = kmRecorridos(db, v, hoy);
  const peso = { vencido: 0, pronto: 1, "al-dia": 2 };
  return (db.recordatorios || [])
    .filter((r) => r.vehiculoId === v.id)
    .map((r) => estadoRecordatorio(r, kmHoy, alMes, hoy))
    .sort((a, b) => peso[a.estado] - peso[b.estado] || a.urgencia - b.urgencia);
}

// Tras un mantenimiento, la próxima vez según la repetición del recordatorio
export function siguienteRecordatorio(rec, fecha, km) {
  return {
    proximaFecha: rec.repetirMeses ? sumarMeses(fecha, rec.repetirMeses) : rec.proximaFecha,
    proximosKm: rec.repetirKm && km != null ? km + rec.repetirKm : rec.proximosKm,
  };
}
// El recordatorio que corresponde a un tipo de mantenimiento (ITV, revisión, aceite)
export function recordatorioDeMantenimiento(db, vehiculoId, tipo) {
  if (!["itv", "revision", "aceite"].includes(tipo)) return null;
  return (db.recordatorios || []).find((r) => r.vehiculoId === vehiculoId && r.tipo === tipo) || null;
}

// Todo lo que enseña la pantalla Coche
export function resumenCoche(db, v, hoy = hoyISO()) {
  const repostajes = repostajesDe(db, v.id);
  const tramos = tramosConsumo(repostajes);
  return {
    repostajes,
    mantenimientos: mantenimientosDe(db, v.id),
    tramos,
    consumo: consumoMedio(tramos, hoy),
    // Exacto entre depósitos llenos; si no los hay, aproximado
    euros100: euros100Medio(tramos, hoy) ?? euros100Aprox(repostajes, hoy),
    euros100Aprox: euros100Medio(tramos, hoy) == null && euros100Aprox(repostajes, hoy) != null,
    aviso: avisoConsumo(tramos, hoy),
    coste: costeCoche(db, v, hoy),
    precios: preciosLitro(db, v, hoy),
    recordatorios: recordatoriosCoche(db, v, hoy),
    kmHoy: kmEstimados(db, v, hoy),
    combustibleMes: combustibleMes(db, v, mesEnCurso(db, hoy)),
  };
}

// Ficha del vehículo: sus datos y lo que lleva apuntado desde que está en Cuadra
export function fichaCoche(db, v, hoy = hoyISO()) {
  const reps = repostajesDe(db, v.id);
  const mants = mantenimientosDe(db, v.id);
  const actuales = kmActuales(db, v);
  const ultimaLectura = lecturasKm(db, v).filter((l) => l.km === actuales).pop() || null;
  return {
    titulo: [v.marca, v.modelo].filter(Boolean).join(" "),
    antiguedad: v.anio ? Math.max(0, Number(hoy.slice(0, 4)) - v.anio) : null,
    alta: v.creado ? String(v.creado).slice(0, 10) : null,
    kmActuales: actuales,
    fechaKm: ultimaLectura?.fecha ?? null,
    kmHoy: kmEstimados(db, v, hoy),
    kmEnCuadra: Math.max(0, actuales - (v.kmIniciales || 0)),
    repostajes: { n: reps.length, total: r2(sum(reps, (r) => r.importe)), ultimo: reps[reps.length - 1] || null },
    mantenimientos: { n: mants.length, total: r2(sum(mants, (m) => m.importe)), ultimo: mants[mants.length - 1] || null },
  };
}

// Avisos del coche para la campana y la tarjeta de Inicio
export function avisosCoche(db, hoy = hoyISO()) {
  const out = [];
  for (const v of (db.vehiculos || []).filter((v) => v.activo)) {
    for (const e of recordatoriosCoche(db, v, hoy)) {
      if (e.estado === "al-dia") continue;
      out.push({ nivel: e.estado === "vencido" ? "mal" : "aviso", tipo: "coche", vehiculo: v, recordatorio: e, texto: `${e.texto[0].toUpperCase()}${e.texto.slice(1)}.` });
    }
    const a = avisoConsumo(tramosConsumo(repostajesDe(db, v.id)), hoy);
    if (a)
      out.push({
        nivel: "aviso",
        tipo: "coche",
        vehiculo: v,
        consumo: a,
        texto: `${v.nombre} ha gastado un ${Math.round(a.exceso)} % más de lo normal en el último tramo (${String(a.valor).replace(".", ",")} ${a.unidad === "litros" ? "l" : "€"}/100 km). Puede ser la conducción, la presión de las ruedas, una avería${a.unidad === "litros" ? "" : " o que ha subido el precio"}.`,
      });
  }
  return out;
}

// ---------- Áreas: una por categoría del presupuesto ----------
// Categoría de un vehículo: la de su partida de combustible (o de mantenimiento);
// sin partidas, «Transporte».
export function categoriaVehiculo(db, v) {
  const p = db.partidas.find((x) => x.id === v.partidaCombustible) || db.partidas.find((x) => x.id === v.partidaMantenimiento);
  return p?.categoria || "Transporte";
}
export const vehiculosDeArea = (db, cat) => (db.vehiculos || []).filter((v) => categoriaVehiculo(db, v) === cat);
// ¿Es el área de los vehículos? (la de alguno, o una que se llame «Transporte»)
export const esAreaDeVehiculos = (db, cat) => vehiculosDeArea(db, cat).length > 0 || /transporte/i.test(cat);

// Todo lo de un área en un mes: lo gastado frente al presupuesto (las partidas
// mensuales por un lado y los recibos no mensuales, que se pagan de la hucha,
// por otro), la evolución de 12 meses, la media de los meses cerrados, cada
// partida, los próximos recibos, los últimos gastos y un aviso si hace falta.
export function resumenArea(db, cat, mes, hoy = hoyISO()) {
  const partidas = ordenar(db.partidas.filter((p) => p.activa && p.categoria === cat));
  const ids = new Set(db.partidas.filter((p) => p.categoria === cat).map((p) => p.id));
  const mensual = new Set(db.partidas.filter((p) => p.categoria === cat && esMensual(p)).map((p) => p.id));
  const gastos = db.movimientos.filter((m) => m.tipo === "gasto" && ids.has(m.partidaId));
  const total = new Map();
  const soloMensual = new Map();
  for (const m of gastos) {
    const k = mesDe(m);
    total.set(k, (total.get(k) || 0) + m.importe);
    if (mensual.has(m.partidaId)) soloMensual.set(k, (soloMensual.get(k) || 0) + m.importe);
  }
  const presupuestoMensual = r2(sum(partidas.filter(esMensual), (p) => p.importe));
  const noMensuales = partidas.filter((p) => !esMensual(p));
  const presupuesto = r2(sum(partidas, previstoMes));
  const gastado = r2(total.get(mes) || 0);
  const gastadoMensual = r2(soloMensual.get(mes) || 0);

  const serie = [];
  for (let i = 11; i >= 0; i--) {
    const m = moverMes(mes, -i);
    serie.push({ mes: m, gastado: r2(total.get(m) || 0) });
  }
  // Media de hasta 6 meses ya cerrados (antes del mes en curso) desde que hay datos
  const enCurso = mesEnCurso(db, hoy);
  const inicio = primerMes(db, hoy);
  const cerrados = [];
  for (let m = moverMes(enCurso, -1); cerrados.length < 6 && m >= inicio; m = moverMes(m, -1)) cerrados.push(m);
  const media = cerrados.length ? r2(sum(cerrados, (m) => total.get(m) || 0) / cerrados.length) : null;
  const mediaMensual = cerrados.length ? r2(sum(cerrados, (m) => soloMensual.get(m) || 0) / cerrados.length) : null;
  // Consejo: con 3 meses cerrados o más, si lo mensual se aleja del presupuesto
  let consejo = null;
  if (cerrados.length >= 3 && presupuestoMensual > 0 && mediaMensual != null) {
    const dif = r2(mediaMensual - presupuestoMensual);
    if (dif <= -Math.max(10, presupuestoMensual * 0.15)) consejo = { tipo: "bajar", dif, meses: cerrados.length };
    else if (dif >= Math.max(10, presupuestoMensual * 0.1)) consejo = { tipo: "subir", dif, meses: cerrados.length };
  }

  const porPartida = partidas.map((p) => {
    const g = r2(sum(gastos.filter((m) => m.partidaId === p.id && mesDe(m) === mes), (m) => m.importe));
    return { partida: p, gastado: g, estado: esMensual(p) ? estadoDe(g, p.importe) : null, proximo: esMensual(p) ? null : proximosCobros(p, mes, 1)[0] || null };
  });
  const proximos = calendarioCobros(db, mes, 12).filter((c) => c.partida.categoria === cat);
  const ultimos = [...gastos].sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.creado || "").localeCompare(String(a.creado || ""))).slice(0, 8);
  const vehiculos = vehiculosDeArea(db, cat);
  const prestamos = prestamosDeArea(db, cat);

  // Aviso del área: el del coche, una partida pasada o el próximo recibo cercano
  let aviso = null;
  const delCoche = avisosCoche(db, hoy).filter((a) => vehiculos.some((v) => v.id === a.vehiculo.id));
  const pasadas = porPartida.filter((x) => x.estado === "pasado");
  const cercano = proximos.find((c) => c.k <= 2);
  if (delCoche.length) aviso = { nivel: delCoche[0].nivel, texto: delCoche[0].recordatorio ? delCoche[0].recordatorio.texto : "Consumo alto" };
  else if (pasadas.length) aviso = { nivel: "mal", texto: `Te pasas en ${pasadas[0].partida.nombre}` };
  else if (prestamos.some((p) => { const r = resumenPrestamo(db, p, hoy); return !r.terminado && r.pendientes <= 3; })) {
    const p = prestamos.find((x) => { const r = resumenPrestamo(db, x, hoy); return !r.terminado && r.pendientes <= 3; });
    const r = resumenPrestamo(db, p, hoy);
    aviso = { nivel: "info", texto: `${p.nombre}: ${r.pendientes === 1 ? "última cuota" : `quedan ${r.pendientes} cuotas`}` };
  }
  else if (cercano) aviso = { nivel: "info", texto: `${cercano.partida.nombre} en ${cercano.k === 0 ? "este mes" : NOMBRE_MES[Number(cercano.mes.slice(5)) - 1]}` };

  return {
    categoria: cat, partidas, presupuesto, presupuestoMensual, noMensuales, gastado, gastadoMensual,
    estado: estadoDe(gastadoMensual, presupuestoMensual), serie, media, mediaMensual, consejo,
    anterior: r2(total.get(moverMes(mes, -1)) || 0), porPartida, proximos, ultimos, vehiculos, prestamos, aviso,
  };
}
const NOMBRE_MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// Todas las áreas: las categorías del presupuesto (y las de gastos de partidas
// archivadas de ese mes), en el orden del presupuesto
export function areas(db, mes, hoy = hoyISO()) {
  const cats = ordenCategorias(db.partidas.filter((p) => p.activa));
  for (const m of movsDeMes(db, mes)) {
    const p = m.tipo === "gasto" && db.partidas.find((x) => x.id === m.partidaId);
    if (p && !cats.includes(p.categoria)) cats.push(p.categoria);
  }
  for (const v of db.vehiculos || []) if (!cats.includes(categoriaVehiculo(db, v))) cats.push(categoriaVehiculo(db, v));
  for (const p of db.prestamos || []) if (!cats.includes(categoriaPrestamo(db, p))) cats.push(categoriaPrestamo(db, p));
  return cats.map((c) => resumenArea(db, c, mes, hoy));
}

// ---------- Préstamos ----------
// Sistema francés (cuota fija): cada mes se paga el interés del capital
// pendiente y el resto de la cuota amortiza capital. Si el interés cambia
// (variable) o el banco dice otro capital pendiente (cuadre), la cuota se
// recalcula con las cuotas que quedan. Las fechas son "AAAA-MM-DD".

export function cuotaFrancesa(capital, tin, n) {
  if (n <= 0) return capital;
  const i = tin / 1200;
  return i === 0 ? capital / n : (capital * i) / (1 - Math.pow(1 + i, -n));
}

export function cuadroPrestamo(p) {
  const filas = [];
  const revisiones = [...(p.revisiones || [])].sort((a, b) => a.desde.localeCompare(b.desde));
  const cuadres = [...(p.cuadres || [])].sort((a, b) => a.fecha.localeCompare(b.fecha));
  let pendiente = p.capital;
  let tin = p.interes;
  let cuota = null;
  let ir = 0;
  let ic = 0;
  for (let k = 1; k <= p.cuotas; k++) {
    const fecha = sumarMeses(p.primeraCuota, k - 1);
    let recalcular = cuota == null;
    // Interés nuevo a partir de ese mes
    while (ir < revisiones.length && revisiones[ir].desde <= fecha.slice(0, 7)) {
      tin = revisiones[ir++].interes;
      recalcular = true;
    }
    // Lo que dijo el banco antes de esta cuota (amortizaciones anticipadas, redondeos…)
    while (ic < cuadres.length && cuadres[ic].fecha < fecha) {
      pendiente = cuadres[ic++].pendiente;
      recalcular = true;
    }
    if (pendiente < 0.005) break;
    if (recalcular) cuota = cuotaFrancesa(pendiente, tin, p.cuotas - k + 1);
    const interes = r2((pendiente * tin) / 1200);
    const capital = k === p.cuotas ? r2(pendiente) : r2(Math.min(pendiente, cuota - interes));
    pendiente = r2(pendiente - capital);
    filas.push({ n: k, fecha, cuota: r2(capital + interes), capital, interes, pendiente, tin });
  }
  return filas;
}

// Todo lo que enseña un préstamo: lo pagado y lo que queda, a fecha de hoy
export function resumenPrestamo(db, p, hoy = hoyISO()) {
  const filas = cuadroPrestamo(p);
  const pagadas = filas.filter((f) => f.fecha <= hoy);
  const resto = filas.slice(pagadas.length);
  const siguiente = resto[0] || null;
  const ultima = filas[filas.length - 1] || null;
  // Lo que queda: el capital antes de la próxima cuota (con los cuadres ya aplicados)
  const pendiente = siguiente ? r2(siguiente.pendiente + siguiente.capital) : 0;
  const partida = db.partidas.find((x) => x.id === p.partidaId) || null;
  const cuota = siguiente ? siguiente.cuota : ultima ? ultima.cuota : 0;
  const interesesTotales = r2(sum(filas, (f) => f.interes));
  return {
    filas,
    pagadas: pagadas.length,
    pendientes: resto.length,
    cuotasTotales: pagadas.length + resto.length,
    pendiente,
    amortizado: r2(Math.max(0, p.capital - pendiente)),
    pct: p.capital > 0 ? Math.min(100, Math.max(0, ((p.capital - pendiente) / p.capital) * 100)) : 100,
    interesesPagados: r2(sum(pagadas, (f) => f.interes)),
    interesesPendientes: r2(sum(resto, (f) => f.interes)),
    interesesTotales,
    costeTotal: r2(p.capital + interesesTotales),
    quedaPorPagar: r2(sum(resto, (f) => f.cuota)),
    cuota,
    tin: siguiente ? siguiente.tin : p.interes,
    siguiente,
    ultima,
    terminado: !siguiente,
    partida,
    // Si la cuota no coincide con la partida (comisiones, seguros o un dato mal puesto)
    difPartida: partida && siguiente ? r2(partida.importe - cuota) : null,
  };
}

export const categoriaPrestamo = (db, p) => db.partidas.find((x) => x.id === p.partidaId)?.categoria || "Deudas";
// El préstamo que paga una partida (sale en su fila del presupuesto y en su hoja)
export const prestamoDePartida = (db, partidaId) => (db.prestamos || []).find((p) => p.partidaId === partidaId) || null;
export const prestamosDeArea = (db, cat) => (db.prestamos || []).filter((p) => categoriaPrestamo(db, p) === cat);
export const esAreaDePrestamos = (db, cat) => prestamosDeArea(db, cat).length > 0 || /deuda|pr[eé]stamo|cr[eé]dito|financ/i.test(cat);
