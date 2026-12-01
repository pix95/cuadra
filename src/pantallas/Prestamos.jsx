// Préstamos: van enganchados a su partida y salen en el área de esa partida
// (Deudas, o Vivienda si es la hipoteca), como el coche en Transporte.
import { useState } from "react";
import { ChevronLeft, ChevronRight, Settings, Plus, Landmark, Scale, Trash2, Check, TriangleAlert, PartyPopper, CalendarCheck } from "lucide-react";
import { useDatos, useUI } from "../store.jsx";
import { Hoja, CampoImporte, Interruptor, Barra, Cifra } from "../components/comunes.jsx";
import { resumenPrestamo, cuotaFrancesa, categoriaPrestamo, ordenar, ordenCategorias } from "../lib/calculos.js";

const NUEVA = "nueva";
import { eur, parseImporte, aInput, hoyISO, fechaCorta, nombreMes, mayus, mesCorto, r2 } from "../lib/formato.js";

const pct = (n) => `${Math.round(n)} %`;
const interesTxt = (n) => `${String(n).replace(".", ",")} %`;
const finTxt = (f) => (f ? mayus(nombreMes(f.slice(0, 7), { año: true })) : "—");
function plazoTxt(meses) {
  const a = Math.floor(meses / 12);
  const m = meses % 12;
  return [a && `${a} ${a === 1 ? "año" : "años"}`, m && `${m} ${m === 1 ? "mes" : "meses"}`].filter(Boolean).join(" y ") || "0 meses";
}

// ---------- Tarjetas dentro del área ----------
export function TarjetasPrestamos({ cat, prestamos }) {
  const { db } = useDatos();
  const ui = useUI();
  return (
    <section className="seccion vehiculos prestamos">
      <div className="seccion-cab">
        <h2>Tus préstamos</h2>
      </div>
      <div className="vehiculos-rejilla">
        {prestamos.map((p) => {
          const r = resumenPrestamo(db, p);
          return (
            <button key={p.id} type="button" className="tarjeta fondo-degradado vehiculo-tarjeta prestamo-tarjeta" onClick={() => ui.irA("prestamo", {}, p.id)}>
              <span className="vehiculo-cab">
                <Landmark size={22} />
                <span>
                  <b>{p.nombre}</b>
                  <small>{r.terminado ? "Pagado" : `${eur(r.cuota, { corto: true })}/mes · ${interesTxt(r.tin)}`}</small>
                </span>
              </span>
              <span className="vehiculo-cifra">
                {eur(r.pendiente, { corto: true })}
                <small>por devolver</small>
              </span>
              <Barra pct={r.pct} color="#d6f772" />
              <span className="vehiculo-datos">
                {r.terminado ? "Todas las cuotas pagadas" : `${r.pagadas} de ${r.cuotasTotales} cuotas · fin ${mesCorto(r.ultima.fecha.slice(0, 7), { año: true }).toLowerCase()}`}
              </span>
            </button>
          );
        })}
        <button type="button" className="tarjeta vehiculo-nuevo" onClick={() => ui.abrir("prestamo", { categoria: cat })}>
          <span className="vehiculo-mas">
            <Plus size={26} />
          </span>
          <b>{prestamos.length ? "Añadir otro préstamo" : "Añadir un préstamo"}</b>
          <small>Lo que queda, las cuotas y los intereses</small>
        </button>
      </div>
    </section>
  );
}

// ---------- Página de un préstamo ----------
export default function Prestamo() {
  const { db } = useDatos();
  const ui = useUI();
  const [todo, setTodo] = useState(false);
  const p = (db.prestamos || []).find((x) => x.id === ui.sub);
  if (!p) {
    return (
      <div className="prestamo">
        <button type="button" className="volver" onClick={() => ui.irA("areas")}>
          <ChevronLeft size={16} /> Áreas
        </button>
        <p className="ayuda">Este préstamo ya no existe.</p>
      </div>
    );
  }
  const area = categoriaPrestamo(db, p);
  const r = resumenPrestamo(db, p);
  const sig = r.siguiente;
  const filas = todo ? r.filas : r.filas.slice(r.pagadas, r.pagadas + 12);

  return (
    <div className="prestamo">
      <header className="titular">
        <h1>
          <em>{p.nombre}</em>
        </h1>
        <button type="button" className="boton-redondo" onClick={() => ui.abrir("prestamo", { prestamo: p })} aria-label="Datos del préstamo">
          <Settings size={20} />
        </button>
      </header>
      <button type="button" className="volver ac-volver" onClick={() => ui.irA("areas", {}, area)}>
        <ChevronLeft size={16} /> {area}
      </button>

      {/* Al tocarla se abren los datos del préstamo, para corregirlos */}
      <section
        className="tarjeta fondo-degradado prestamo-resumen tocable"
        role="button"
        tabIndex={0}
        aria-label={`Cambiar los datos de ${p.nombre}`}
        onClick={() => ui.abrir("prestamo", { prestamo: p })}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            ui.abrir("prestamo", { prestamo: p });
          }
        }}
      >
        <small>{r.terminado ? "Préstamo pagado" : "Te queda por devolver"}</small>
        <Cifra valor={r.pendiente} className="prestamo-cifra" />
        <Barra pct={r.pct} color="#d6f772" alta />
        <p className="prestamo-nota">
          {r.pagadas} de {r.cuotasTotales} cuotas pagadas · {pct(r.pct)} devuelto
        </p>
        <dl className="coche-datos">
          <div>
            <dt>Cuota</dt>
            <dd>{r.terminado ? "—" : `${eur(r.cuota)}`}</dd>
          </div>
          <div>
            <dt>Interés (TIN)</dt>
            <dd>
              {interesTxt(r.tin)}
              {p.variable ? " · variable" : ""}
            </dd>
          </div>
          <div>
            <dt>Última cuota</dt>
            <dd>{r.ultima ? finTxt(r.ultima.fecha) : "—"}</dd>
          </div>
          <div>
            <dt>Te quedan</dt>
            <dd>{r.terminado ? "Nada" : plazoTxt(r.pendientes)}</dd>
          </div>
        </dl>
        <span className="coche-ver-ficha">
          Cambiar los datos <ChevronRight size={16} />
        </span>
      </section>

      {r.terminado ? (
        <p className="aviso-linea ok">
          <PartyPopper size={16} /> Ya has pagado todas las cuotas. Puedes archivar la partida{r.partida ? ` «${r.partida.nombre}»` : ""} en Presupuesto.
        </p>
      ) : r.pendientes <= 12 ? (
        <p className="aviso-linea ok">
          <CalendarCheck size={16} /> En {nombreMes(r.ultima.fecha.slice(0, 7), { año: true })} pagas la última cuota y te quedarán libres unos {eur(r.cuota, { corto: true })} al mes.
        </p>
      ) : null}
      {r.difPartida != null && Math.abs(r.difPartida) >= 1 && (
        <p className="aviso-linea">
          <TriangleAlert size={16} /> La cuota calculada ({eur(r.cuota)}) no coincide con tu partida «{r.partida.nombre}» ({eur(r.partida.importe)}). Puede ser una comisión o un seguro que va con la cuota, o algún dato del préstamo que no está bien.
        </p>
      )}

      {sig && (
        <section className="tarjeta prestamo-proxima">
          <div className="tarjeta-cab">
            <h2>Próxima cuota</h2>
            <span className="tenue">{fechaCorta(sig.fecha)}</span>
          </div>
          <p className="prestamo-reparto">
            <b>{eur(sig.cuota)}</b>: {eur(sig.capital)} de capital y {eur(sig.interes)} de intereses
          </p>
          <span className="prestamo-split" aria-hidden="true">
            <i style={{ width: `${sig.cuota > 0 ? (sig.capital / sig.cuota) * 100 : 0}%` }} />
          </span>
          <small className="tenue">
            <span className="punto capital" /> Capital <span className="punto interes" /> Intereses
          </small>
        </section>
      )}

      <section className="tarjeta prestamo-totales">
        <div className="tarjeta-cab">
          <h2>Cuentas del préstamo</h2>
        </div>
        <dl className="ficha-coche">
          <div>
            <dt>Capital pedido</dt>
            <dd>{eur(p.capital)}</dd>
          </div>
          <div>
            <dt>Devuelto</dt>
            <dd>{eur(r.amortizado)}</dd>
          </div>
          <div>
            <dt>Intereses pagados</dt>
            <dd>{eur(r.interesesPagados)}</dd>
          </div>
          <div>
            <dt>Intereses que faltan</dt>
            <dd>{eur(r.interesesPendientes)}</dd>
          </div>
          <div>
            <dt>Te costará en total</dt>
            <dd>
              {eur(r.costeTotal)}
              <small> capital + intereses</small>
            </dd>
          </div>
          <div>
            <dt>Cuotas que faltan</dt>
            <dd>
              {eur(r.quedaPorPagar)}
              <small> en {r.pendientes} cuotas</small>
            </dd>
          </div>
        </dl>
        <div className="prestamo-botones">
          <button type="button" className="btn" onClick={() => ui.abrir("cuadrarPrestamo", { prestamo: p })}>
            <Scale size={16} /> Cuadrar con el banco
          </button>
        </div>
      </section>

      <section className="seccion prestamo-cuadro">
        <div className="seccion-cab">
          <h2>{todo ? "Todas las cuotas" : "Próximas cuotas"}</h2>
          <button type="button" className="enlace" onClick={() => setTodo(!todo)}>
            {todo ? "Ver menos" : "Ver todas"}
          </button>
        </div>
        {filas.length ? (
          <div className="tabla-cuotas" role="table" aria-label="Cuadro de amortización">
            <div className="fila-cuota cab" role="row">
              <span role="columnheader">Cuota</span>
              <span role="columnheader">Capital</span>
              <span role="columnheader">Intereses</span>
              <span role="columnheader">Queda</span>
            </div>
            {filas.map((f) => (
              <div key={f.n} className={`fila-cuota ${f.fecha <= hoyISO() ? "pagada" : ""}`} role="row">
                <span role="cell">
                  <b>{eur(f.cuota)}</b>
                  <small>
                    {f.n}. {fechaCorta(f.fecha)} {f.fecha.slice(2, 4)}
                  </small>
                </span>
                <span role="cell">{eur(f.capital)}</span>
                <span role="cell">{eur(f.interes)}</span>
                <span role="cell">{eur(f.pendiente, { corto: true })}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="ayuda">No quedan cuotas.</p>
        )}
      </section>
    </div>
  );
}

// ---------- Crear o editar un préstamo ----------
// «inicial» viene de «Nueva partida» con «Es un préstamo»: { nombre, categoria, icono, partidaId }
export function HojaPrestamo({ prestamo = null, categoria = null, inicial = null, cerrar }) {
  const { db, acc } = useDatos();
  const ui = useUI();
  const activas = ordenar(db.partidas.filter((x) => x.activa));
  // Las partidas que ya pagan otro préstamo no se ofrecen
  const usadas = new Set((db.prestamos || []).filter((x) => x.id !== prestamo?.id).map((x) => x.partidaId));
  const categorias = ordenCategorias(db.partidas);
  const [f, setF] = useState(() => {
    const deInicial = inicial?.partidaId ? db.partidas.find((x) => x.id === inicial.partidaId) : null;
    return {
      nombre: prestamo?.nombre || deInicial?.nombre || inicial?.nombre || "",
      // Un préstamo nuevo crea su propia partida, salvo que venga de una
      partidaId: prestamo ? prestamo.partidaId || "" : deInicial?.id || NUEVA,
      categoriaNueva: inicial?.categoria || categoria || "Deudas",
      capital: prestamo ? aInput(prestamo.capital) : "",
      interes: prestamo ? String(prestamo.interes).replace(".", ",") : "",
      cuotas: prestamo ? String(prestamo.cuotas) : "",
      primeraCuota: prestamo?.primeraCuota || hoyISO(),
      variable: prestamo?.variable || false,
      revisiones: (prestamo?.revisiones || []).map((x) => ({ desde: x.desde, interes: String(x.interes).replace(".", ",") })),
    };
  });
  const [error, setError] = useState("");
  const [borrar, setBorrar] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const capital = parseImporte(f.capital);
  const interes = parseImporte(f.interes);
  const cuotas = Number(f.cuotas);
  const valido = capital > 0 && Number.isFinite(interes) && interes >= 0 && Number.isInteger(cuotas) && cuotas > 0;
  const partida = db.partidas.find((x) => x.id === f.partidaId);
  const nueva = f.partidaId === NUEVA;
  // Vista previa con los datos tal como están escritos
  const previa = valido
    ? resumenPrestamo(db, {
        capital, interes, cuotas, primeraCuota: f.primeraCuota, variable: f.variable, partidaId: nueva ? null : f.partidaId,
        revisiones: f.variable ? f.revisiones.filter((x) => x.desde && x.interes !== "").map((x) => ({ desde: x.desde, interes: parseImporte(x.interes) })) : [],
        cuadres: prestamo?.cuadres || [],
      })
    : null;
  const cuotaInicial = valido ? r2(cuotaFrancesa(capital, interes, cuotas)) : null;

  async function guardar() {
    if (!f.nombre.trim()) return setError("Ponle un nombre al préstamo.");
    if (!(capital > 0)) return setError("Escribe el capital que pediste.");
    if (!(interes >= 0)) return setError("Escribe el interés anual (TIN), por ejemplo 5,5. Si no tiene intereses, 0.");
    if (!(Number.isInteger(cuotas) && cuotas > 0)) return setError("Escribe el número total de cuotas mensuales, por ejemplo 60.");
    const revisiones = f.variable ? f.revisiones.filter((x) => x.desde || x.interes) : [];
    if (revisiones.some((x) => !x.desde || !(parseImporte(x.interes) >= 0))) return setError("Completa el mes y el interés de cada revisión.");
    try {
      const guardado = await acc.guardarPrestamo({
        ...(prestamo || {}),
        nombre: f.nombre.trim(),
        ...(nueva
          ? { nuevaPartida: { categoria: f.categoriaNueva.trim() || "Deudas", importe: previa && !previa.terminado ? previa.cuota : cuotaInicial, icono: inicial?.icono } }
          : { partidaId: f.partidaId || null }),
        capital,
        interes,
        cuotas,
        primeraCuota: f.primeraCuota,
        variable: f.variable,
        revisiones: revisiones.map((x) => ({ desde: x.desde, interes: parseImporte(x.interes) })),
        cuadres: prestamo?.cuadres || [],
      });
      cerrar();
      ui.avisar(prestamo ? "Préstamo guardado" : nueva ? `Préstamo «${guardado.nombre}» añadido, con su partida en el presupuesto` : `Préstamo «${guardado.nombre}» añadido`);
      if (!prestamo) ui.irA("prestamo", {}, guardado.id);
    } catch (e) {
      setError(e.message);
    }
  }
  async function ponerCuota(cuota) {
    try {
      await acc.guardarPartida({ ...partida, importe: cuota });
      ui.avisar(`«${partida.nombre}»: ${eur(cuota)} al mes`, { texto: "Deshacer", fn: () => acc.guardarPartida(partida) });
    } catch (e) {
      setError(e.message);
    }
  }
  async function eliminar() {
    if (!borrar) return setBorrar(true);
    try {
      const area = categoriaPrestamo(db, prestamo);
      await acc.borrarPrestamo(prestamo.id);
      cerrar();
      ui.avisar("Préstamo eliminado. Su partida y sus gastos siguen en Cuadra.");
      ui.irA("areas", {}, area);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <Hoja
      titulo={prestamo ? prestamo.nombre : "Nuevo préstamo"}
      subtitulo={prestamo ? "Los datos del préstamo, como vienen en el contrato." : "Los datos del contrato. Con ellos calculo lo que queda, las cuotas y los intereses."}
      onCerrar={cerrar}
      pie={
        <>
          {prestamo && (
            <button type="button" className={`btn ${borrar ? "btn-peligro" : "btn-texto"}`} onClick={eliminar}>
              <Trash2 size={16} /> {borrar ? "¿Seguro?" : "Eliminar"}
            </button>
          )}
          <button type="button" className="btn btn-primario" onClick={guardar}>
            <Check size={17} /> {prestamo ? "Guardar" : "Añadir"}
          </button>
        </>
      }
    >
      <label className="campo">
        <span>Nombre</span>
        <input value={f.nombre} maxLength={50} onChange={(e) => set("nombre")(e.target.value)} placeholder="Ej.: Préstamo del coche" autoFocus={!prestamo} />
      </label>
      <label className="campo">
        <span>Partida donde pagas la cuota</span>
        <select className="select" value={f.partidaId} onChange={(e) => set("partidaId")(e.target.value)}>
          <option value={NUEVA}>Crear una partida «{f.nombre.trim() || "con su nombre"}»</option>
          <option value="">Ninguna</option>
          {activas.filter((x) => x.id === prestamo?.partidaId || !usadas.has(x.id)).map((x) => (
            <option key={x.id} value={x.id}>
              {x.nombre} ({x.categoria})
            </option>
          ))}
        </select>
        <small className="ayuda">
          {nueva
            ? "Una partida mensual con la cuota, que sale en tus recibos para marcarla como pagada."
            : partida
              ? `La partida se llamará como el préstamo${partida.nombre !== f.nombre.trim() && f.nombre.trim() ? ` («${partida.nombre}» pasa a «${f.nombre.trim()}»)` : ""}.`
              : "Sin partida, la cuota no sale en el presupuesto ni en los recibos."}
        </small>
      </label>
      {nueva && (
        <label className="campo">
          <span>Categoría de la partida</span>
          <input type="text" maxLength={40} value={f.categoriaNueva} onChange={(e) => set("categoriaNueva")(e.target.value)} list="lista-categorias-prestamo" />
          <datalist id="lista-categorias-prestamo">
            {categorias.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
      )}
      <CampoImporte etiqueta="Capital que pediste" valor={f.capital} onCambio={set("capital")} placeholder="10.000" />
      <div className="campos-2">
        <label className="campo">
          <span>Interés anual (TIN, %)</span>
          <input inputMode="decimal" value={f.interes} onChange={(e) => set("interes")(e.target.value)} placeholder="Ej.: 5,5" />
        </label>
        <label className="campo">
          <span>Número de cuotas</span>
          <input inputMode="numeric" value={f.cuotas} onChange={(e) => set("cuotas")(e.target.value.replace(/\D/g, ""))} placeholder="Ej.: 60" />
        </label>
      </div>
      {cuotas > 0 && <p className="ayuda prestamo-plazo">Son {plazoTxt(cuotas)}.</p>}
      <label className="campo">
        <span>Fecha de la primera cuota</span>
        <input type="date" value={f.primeraCuota} onChange={(e) => e.target.value && set("primeraCuota")(e.target.value)} />
      </label>
      <Interruptor
        activo={f.variable}
        onCambio={set("variable")}
        etiqueta="Interés variable"
        descripcion="Si el banco lo revisa (por ejemplo con el Euríbor), apunta aquí el interés nuevo y desde qué mes."
      />
      {f.variable && (
        <div className="revisiones">
          {f.revisiones.map((x, i) => (
            <div key={i} className="campos-2 revision">
              <label className="campo">
                <span>Desde</span>
                <input type="month" value={x.desde} onChange={(e) => setF((y) => ({ ...y, revisiones: y.revisiones.map((z, j) => (j === i ? { ...z, desde: e.target.value } : z)) }))} />
              </label>
              <label className="campo">
                <span>Interés (%)</span>
                <span className="revision-fila">
                  <input inputMode="decimal" value={x.interes} placeholder="Ej.: 3,2" onChange={(e) => setF((y) => ({ ...y, revisiones: y.revisiones.map((z, j) => (j === i ? { ...z, interes: e.target.value } : z)) }))} />
                  <button type="button" className="boton-redondo peq" aria-label="Quitar la revisión" onClick={() => setF((y) => ({ ...y, revisiones: y.revisiones.filter((_, j) => j !== i) }))}>
                    <Trash2 size={16} />
                  </button>
                </span>
              </label>
            </div>
          ))}
          <button type="button" className="btn btn-texto" onClick={() => setF((y) => ({ ...y, revisiones: [...y.revisiones, { desde: hoyISO().slice(0, 7), interes: "" }] }))}>
            <Plus size={16} /> Añadir una revisión
          </button>
        </div>
      )}
      {previa && (
        <div className="aviso-linea ok prestamo-previa">
          <span>
            Cuota de <b>{eur(cuotaInicial)}</b> al mes · {eur(previa.interesesTotales)} de intereses en total · última cuota en {previa.ultima ? nombreMes(previa.ultima.fecha.slice(0, 7), { año: true }) : "—"}.
            {!previa.terminado && ` Hoy quedan ${eur(previa.pendiente)} por devolver.`}
          </span>
        </div>
      )}
      {previa && partida && Math.abs(partida.importe - (previa.terminado ? cuotaInicial : previa.cuota)) >= 1 && (
        <p className="aviso-linea">
          <TriangleAlert size={16} />
          <span>
            Tu partida «{partida.nombre}» es de {eur(partida.importe)}. Si la cuota real es distinta, revisa los datos o cambia el importe de la partida.{" "}
            <button type="button" className="enlace" onClick={() => ponerCuota(previa.terminado ? cuotaInicial : previa.cuota)}>
              Poner {eur(previa.terminado ? cuotaInicial : previa.cuota)} en la partida
            </button>
          </span>
        </p>
      )}
      {error && <p className="error">{error}</p>}
    </Hoja>
  );
}

// ---------- Cuadrar con el banco: lo que queda por devolver ----------
export function HojaCuadrarPrestamo({ prestamo, cerrar }) {
  const { db, acc } = useDatos();
  const ui = useUI();
  const p = (db.prestamos || []).find((x) => x.id === prestamo.id) || prestamo;
  const r = resumenPrestamo(db, p);
  const [valor, setValor] = useState("");
  const [fecha, setFecha] = useState(hoyISO());
  const [error, setError] = useState("");
  const v = parseImporte(valor);

  async function guardar() {
    if (!(v >= 0) || valor.trim() === "") return setError("Escribe lo que queda por devolver según el banco.");
    try {
      const cuadres = [...(p.cuadres || []).filter((c) => c.fecha !== fecha), { fecha, pendiente: v }];
      await acc.guardarPrestamo({ ...p, cuadres });
      cerrar();
      ui.avisar(`Préstamo cuadrado: quedan ${eur(v)}`, { texto: "Deshacer", fn: () => acc.guardarPrestamo({ ...p }) });
    } catch (e) {
      setError(e.message);
    }
  }
  async function quitarCuadre(c) {
    await acc.guardarPrestamo({ ...p, cuadres: (p.cuadres || []).filter((x) => x !== c) });
  }

  return (
    <Hoja
      titulo="Cuadrar con el banco"
      subtitulo={`${p.nombre}: escribe el capital pendiente que ves en el banco. Las cuotas que faltan se recalculan desde ahí (sirve también si has hecho una amortización anticipada).`}
      onCerrar={cerrar}
      pie={
        <button type="button" className="btn btn-primario" onClick={guardar}>
          <Scale size={17} /> Cuadrar
        </button>
      }
    >
      <CampoImporte grande autoFocus etiqueta="Lo que queda por devolver" valor={valor} onCambio={setValor} placeholder={aInput(r.pendiente)} />
      <p className="ayuda">Según Cuadra quedan {eur(r.pendiente)}.{valor.trim() !== "" && v >= 0 && ` Diferencia: ${eur(r2(v - r.pendiente), { signo: true })}.`}</p>
      <label className="campo">
        <span>A fecha de</span>
        <input type="date" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} />
      </label>
      {(p.cuadres || []).length > 0 && (
        <div className="lista cuadres-prestamo">
          <h3 className="hoja-sub-titulo">Cuadres anteriores</h3>
          {p.cuadres.map((c) => (
            <div key={c.fecha} className="fila-cuadre">
              <span>
                {fechaCorta(c.fecha)} {c.fecha.slice(0, 4)}: quedaban <b>{eur(c.pendiente)}</b>
              </span>
              <button type="button" className="boton-redondo peq" aria-label="Quitar este cuadre" onClick={() => quitarCuadre(c)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </Hoja>
  );
}

