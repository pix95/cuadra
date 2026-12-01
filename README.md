# Cuadra 2.0

Tu app para apuntar gastos y controlar el mes frente a tu presupuesto. Hecha con **React** y **Node**, con los datos en **Supabase** para tenerla igual en el móvil y en el ordenador.

- **App publicada:** <https://pix95.github.io/cuadra/>. Se instala en el móvil como una app y funciona sin conexión.
- **Datos:** en tu proyecto de Supabase. Lo que apuntas en un dispositivo aparece en el otro.

## Ponerla en marcha (una sola vez)

### 1 · Actualizar la base de datos

En Supabase → **SQL Editor → New query**, pega el contenido de [`supabase/esquema.sql`](supabase/esquema.sql) y pulsa **Run**. Debe decir *Success*.

Añade lo que necesita la versión nueva (sueldo de cada mes, objetivos, simulaciones, recibos, la nómina y el cuaderno del coche) **sin borrar nada**. Se puede ejecutar más de una vez. Si alguna vez la app dice «Falta actualizar la base de datos», vuelve a ejecutarlo.

### 2 · Publicar con GitHub Actions

En GitHub, en el repositorio: **Settings → Pages → Build and deployment → Source: «GitHub Actions»**.

A partir de ahí, cada vez que se sube algo a la rama `main`, GitHub compila la app y la publica sola (pestaña **Actions** para ver cómo va).

### 3 · En el móvil

Abre <https://pix95.github.io/cuadra/> y entra con tu email y contraseña.

- **Android (Chrome):** menú ⋮ → **Instalar aplicación** (o el botón «Instalar Cuadra» en Ajustes).
- **iPhone:** ábrela en **Safari** → Compartir → **Añadir a pantalla de inicio**.
- **Ordenador (Chrome o Edge):** icono de instalar en la barra de direcciones, o úsala como web.

Sin conexión puedes seguir apuntando: los cambios esperan en el dispositivo y se envían en cuanto vuelve internet (al lado del saludo verás «X sin enviar»).

## Tu presupuesto

- **La nómina no es fija.** Cuando te llegue, pulsa **«Ingresar nómina»** en la tarjeta de Inicio: propone el importe habitual y el día de hoy. Como llega a final de mes, **el botón siempre es la nómina del mes siguiente**: la que entra el 26 de noviembre es la de diciembre (si un mes llega tarde, eliges el otro mes a mano). El engranaje del botón abre la configuración: importe habitual, desde qué día te la recuerda la campana y pagas extra (en qué meses van y cuánto suman). Si empiezas un mes sin nómina, la app te la pide. En cuanto ingresas la nómina del mes que viene, **ese mes pasa a ser el mes en curso**: Inicio lo abre directamente y lo que apuntes desde ese día cuenta para él (el gasto del 30 de noviembre sale del presupuesto de diciembre), aunque guarda su fecha real. En «Nuevo gasto» lo ves en la pastilla **«Cuenta para diciembre»**, que cambias de un toque si ese gasto es del mes anterior; en el historial sale como «cuenta para diciembre». Los recibos que marcas en «Recibos de noviembre» siguen contando para noviembre. «Cuadrar con el banco» tiene en cuenta lo que ya ha pasado por el banco pero cuenta para un mes que aún no ha empezado.
- Las partidas se editan desde la pestaña **Presupuesto** y se guardan en tu cuenta de Supabase.
- `presupuesto-inicial.js` es solo un **ejemplo** con cifras inventadas para cuentas nuevas. Tu presupuesto real nunca va en el repositorio: para el modo local, guárdalo en `presupuesto-personal.js`, que git ignora.

## Cómo se usa

La barra de abajo tiene cuatro pestañas. Las tres últimas agrupan dos pantallas, con un selector arriba para cambiar entre ellas; cada pestaña recuerda la última que abriste.

| Pestaña | Pantallas |
|---|---|
| **Inicio** | Inicio |
| **Mi dinero** | Presupuesto · Ahorros |
| **Movimientos** | Historial · Análisis |
| **Herramientas** | Áreas · Simular |

Las direcciones de siempre siguen funcionando (`#/ahorros`, `#/analisis`, `#/simulador`…). `#/areas/Vivienda` abre un área, `#/coche` el cuaderno del coche y `#/prestamo/<id>` un préstamo.

- **Inicio**: el saldo de tu **cuenta principal** (la del banco donde entra el sueldo) y, debajo, de dónde sale: «Este mes +120 € · arrastras de octubre 85 €». Lo que sobra (o falta) un mes se queda en la cuenta y pasa al siguiente. La **previsión a fin de mes** juzga solo el mes: lo que te sobraría si lo que falta lo gastas tal como está presupuestado. Accesos rápidos para apuntar un gasto o un ingreso e ingresar la nómina; debajo, los recibos del mes y lo último que has apuntado. La campana avisa si te pasas en alguna partida, si quedan recibos pendientes o si la hucha de recibos no mensuales va por detrás.
- **Cuadrar con el banco** (en la tarjeta de la cuenta, en Ahorros principales, en «Recibos no mensuales» y en cada objetivo): escribe el saldo que ves en el banco y se apunta un **ajuste** por la diferencia. No cuenta como gasto ni ingreso del mes. La primera vez sirve como saldo inicial. Los ajustes salen en el historial con su etiqueta y se pueden borrar.
- **Apuntar** (botón Gasto): teclado numérico, partidas frecuentes arriba (los recibos no salen ahí: se marcan desde «Recibos del mes»), «Cambiar» para elegir cualquier partida y «desliza para apuntar». En el ordenador la fila se mueve con la rueda o arrastrando, puedes escribir el importe y pulsar Intro, y pulsar fuera cierra. También sirve para ingresos extra y para apartar dinero a una cuenta de ahorro. «Devolución» apunta un importe negativo. En los recibos no mensuales, el interruptor **«Pagar desde la hucha»** (activado) saca el dinero de «Recibos no mensuales» y te dice cuánto sale de la hucha y cuánto de tu cuenta. Si te equivocas, el aviso de abajo tiene «Deshacer».
- **Recibos del mes**: la lista de cargos fijos (hipoteca, luz, móvil, gimnasio…). Toca «Cargado» cuando te lo cobren y se apunta con su importe; toca el ✓ para desmarcarlo. En una sección aparte salen los **recibos no mensuales que vencen ese mes** según su calendario; esos se pagan desde la hucha.
- **Ahorros**: cada cuenta va por separado. Arriba, **Ahorros principales** y debajo **Recibos no mensuales**; luego tus **cuentas de ahorro** sin meta (un colchón, otra cuenta del banco…), que se añaden con el **+**, y al final los **Objetivos**, con la cantidad que quieres juntar. Si a una cuenta le pones una meta pasa a Objetivos, y si a un objetivo se la quitas vuelve a tus cuentas. «Recibos no mensuales» es la hucha para el IBI, la comunidad, el agua…: te dice cuánto apartar este mes para llegar a todos los cobros de los próximos 12 meses (si un mes apartas más, la sugerencia siguiente baja), si vas adelantado o por detrás, el próximo cobro y si la hucha llegará. «Mover ahorros» aparta dinero de la cuenta principal a la cuenta que elijas.
- **Historial**: todos los movimientos por días, con búsqueda en todos los meses y filtros. Toca uno para corregirlo o borrarlo.
- **Análisis**: por semana, mes o año. Gasto total comparado con el periodo anterior, % del presupuesto, gasto diario, gasto por categorías (cada una frente a lo que le da tu presupuesto en ese periodo: sus partidas mensuales y los recibos no mensuales que tocan; se adapta si cambias el presupuesto), cómo va cada partida (con una rayita que marca dónde deberías ir hoy) y, en el año, el resumen mes a mes.
- **Presupuesto**: el reparto de tu sueldo (recibos, gasto variable, periódicos y margen) y todas las partidas. Toca una para cambiar el importe, la frecuencia, el icono o si es un recibo. En las que no son mensuales, pon el **«Próximo cobro»** (mes y año): a partir de él se calculan los siguientes según la frecuencia. Sin fecha, se reparten a partes iguales cada mes. Archivar oculta una partida sin borrar sus gastos.
- **Simulador**: escenarios de «¿y si…?». Parte de tu presupuesto o empieza de cero, pon otro sueldo, desmarca o cambia gastos, marca qué pagos periódicos caerían ese mes enteros y añade gastos puntuales (un viaje, una reparación…). Ves al momento cuánto te sobraría o faltaría y qué cambia frente a tu mes real. Si te convence, «Aplicar a mi presupuesto».
- **Áreas** (Herramientas → Áreas): una tarjeta por cada categoría del presupuesto (Vivienda, Suministros, Transporte, Deporte…) con lo gastado este mes frente a lo presupuestado y un aviso si hace falta (te pasas, un recibo cercano, la ITV…). Arriba, el total del mes y qué área va peor. Al tocar una:
  - Lo de este mes (las partidas de cada mes frente a su presupuesto y, aparte, los recibos no mensuales, que se pagan de la hucha), lo que te cuesta de media y, con 3 meses de datos, un consejo si gastas bastante menos (o más) de lo presupuestado.
  - La evolución de los últimos 12 meses, cada partida con cómo va, los próximos recibos y los últimos gastos. «Apuntar un gasto» abre «Nuevo gasto» con la partida del área que más usas.
  - En **Transporte** (o el área de la gasolina), una tarjeta por vehículo (lo que cuesta al mes, euros cada 100 km, km y su próximo aviso) y otra con **+** para añadir otro. Si dos vehículos comparten la partida de la gasolina, «Nuevo gasto» pregunta de cuál es el repostaje.
- **Préstamos** (Áreas → Deudas, o el área de su partida: la hipoteca sale en Vivienda): una tarjeta por préstamo con lo que queda por devolver, y otra con **+** para añadir uno. Se apuntan una vez los datos del contrato (capital, interés anual TIN, número de cuotas y fecha de la primera) y la partida donde pagas la cuota (hace falta ejecutar de nuevo `supabase/esquema.sql`). Su página enseña:
  - Lo que queda, las cuotas pagadas y pendientes (por fecha, aunque no apuntes la cuota), el % devuelto, la cuota, la fecha de la última y cuánto tiempo falta. Al tocar esa tarjeta se abren los datos del préstamo para corregirlos (también con el engranaje).
  - La próxima cuota con cuánto es capital y cuánto intereses, los intereses pagados y los que faltan, lo que te costará en total y el cuadro de amortización.
  - Aviso si la cuota no coincide con la partida (comisiones, seguros…) y cuando falta menos de un año («te quedarán libres X € al mes»).
  - **Interés variable**: apuntas el interés nuevo y desde qué mes, y se recalculan las cuotas. **Cuadrar con el banco**: escribes el capital pendiente que dice el banco (por ejemplo tras una amortización anticipada) y las cuotas que faltan se recalculan desde ahí.
  - **Su partida**: al añadir un préstamo, por defecto se crea su partida (mensual, recibo, con la cuota) en la categoría que elijas; también puedes engancharlo a una que ya tengas. La partida y el préstamo se llaman siempre igual: cambiar el nombre de uno cambia el del otro. Si eliminas la partida, el préstamo sigue sin partida («Deshacer» lo vuelve a enganchar). Si la cuota no coincide con la partida, un botón pone la cuota en la partida.
  - En **Presupuesto → Nueva partida**, «Es un préstamo» pide después los datos del contrato y crea las dos cosas. En una partida que ya tienes, la convierte en la partida del préstamo.
  - En **Presupuesto**, la partida que paga la cuota dice lo que queda y las cuotas que faltan; al abrirla, un enlace te lleva a la página del préstamo.
  - En los **recibos** de Inicio sale la cuota de cada mes (con su importe exacto y «cuota 7/36») para marcarla como cargada, desde la primera cuota hasta la última.
- **Coche** (Áreas → Transporte → tu vehículo): la primera vez, un asistente corto (nombre, km que marca ahora y en qué partidas apuntas la gasolina y el taller). Después:
  - **Lo que te cuesta al mes** (combustible y mantenimiento de los últimos 12 meses, más las partidas que marques como «Es del coche» en Presupuesto, con su porcentaje si solo una parte es del coche), el **coste por km** (solo combustible y total), lo que gastas **cada 100 km**, los **km al mes** y al año.
  - **Ficha del coche**: al tocar la tarjeta de lo que cuesta, se abre la ficha con la marca, el modelo, la matrícula, el año (y su antigüedad), el combustible, los km (los últimos apuntados y los de hoy más o menos), los km hechos desde que está en Cuadra, los km al mes, los repostajes y mantenimientos con lo pagado, lo que gastas cada 100 km y el próximo aviso. Marca, modelo, matrícula y año se rellenan en «Editar datos» (hace falta ejecutar de nuevo `supabase/esquema.sql`).
  - **Repostar**: solo **lo que has pagado, los km** del cuentakilómetros (te recuerda los del último repostaje) y **si has llenado el depósito** (por defecto, no). Mientras escribes te dice los km desde el último repostaje y cuánto te ha costado cada 100 km. En «Más datos» (opcional): fecha, litros (para el precio por litro y el consumo en l/100 km) y gasolinera. Se guarda a la vez como gasto en la partida del combustible; editar o borrar uno cambia el otro y «Deshacer» recupera los dos. Los km no pueden ir hacia atrás. En **Apuntar**, si eliges la partida del combustible, salen los campos opcionales de km, litros y lleno: con los km basta para que también sea un repostaje.
  - **Gasto cada 100 km**: entre dos depósitos llenos, lo pagado (parciales incluidos) entre los km recorridos da los euros cada 100 km exactos. Si no llenas nunca, sale una media aproximada (≈) con todo lo pagado entre los km de tus repostajes de los últimos 6 meses. Gráfico por tramo con la media de 6 meses, y aviso si el último tramo gasta más de un 15 % por encima. Si apuntas los litros, también sale el consumo en l/100 km.
  - **Mantenimiento**: revisión, ITV, aceite, neumáticos, reparación u otro. Se apunta como gasto en la partida del mantenimiento; si esa partida no es mensual, se paga desde la hucha «Recibos no mensuales». Si hay un recordatorio del mismo tipo, te propone pasarlo a la siguiente vez.
  - **Recordatorios** (ITV, revisión, seguro, impuesto, aceite u otro): por fecha, por km o las dos cosas, y cada cuánto se repiten. Están «al día», «pronto» (menos de 30 días o 1.000 km, con los km calculados con tu media) o «vencidos». Salen en la campana y, si hay algo pendiente, en una tarjeta pequeña en Inicio.
  - Gráfico del precio por litro, historial de repostajes y mantenimientos con filtro, y los ajustes del coche.
- **Ajustes** (tu avatar en Inicio o el engranaje de Presupuesto): tu nombre, el estado de la sincronización, exportar los movimientos a CSV para Excel (con columnas para los repostajes y mantenimientos), exportar el presupuesto a CSV (cada partida con su frecuencia, lo que supone al mes y al año, si es recibo, sus cobros y el total), descargar una copia completa (JSON, con todo, también el coche) e importar un CSV. Al importar, los repostajes y mantenimientos del CSV vuelven a su coche si ya lo tienes creado. La copia completa en JSON es solo para guardarla: no se importa desde la app. **«Empezar de cero»** borra la historia (movimientos, nóminas, repostajes y mantenimientos) y conserva la configuración (partidas, objetivos, coche, recordatorios y simulaciones); antes ofrece descargar la copia y pide escribir BORRAR.

## Para tocar el código

Pruebas de los cálculos y de las operaciones (con cifras inventadas):

```powershell
npm test
```


Necesitas Node 20.19 o superior.

```powershell
npm install
```

```powershell
npm run dev
```

Abre <http://localhost:5173>: es la app con tus datos de Supabase (entras con tu cuenta). Los cambios se ven al momento. Para publicarlos, súbelos a `main` y GitHub Actions hace el resto.

### Modo local (sin Supabase, con el servidor Node)

Si algún día quieres los datos solo en tu ordenador, sin nube:

```powershell
npm run app
```

Compila la app en modo local y arranca el servidor Node en <http://localhost:3001>. Los datos van a `datos/cuadra.json` (con una copia diaria en `datos/copias/`). `npm run red` lo abre a tu wifi de casa (sin contraseña) y `npm run dev:local` es el modo de desarrollo.

## Carpetas

| Carpeta / archivo | Qué es |
|---|---|
| `src/` | La app en React: pantallas en `src/pantallas`, cálculos en `src/lib/calculos.js`, estilos en `src/estilos.css` |
| `src/motores/` | Dónde se guardan los datos: `supabase.js` (nube, con cola sin conexión) o `servidor.js` (Node local) |
| `src/config.js` | La dirección y la clave pública de Supabase |
| `shared/` | Las reglas de los datos (validación, operaciones, CSV), compartidas por la app y el servidor |
| `server/` | El servidor Node/Express del modo local |
| `supabase/esquema.sql` | Las tablas de Supabase |
| `presupuesto-inicial.js` | Presupuesto de ejemplo para cuentas nuevas (tu presupuesto real va en `presupuesto-personal.js`, que no se sube) |
| `public/` | Iconos, manifest y service worker (lo que la hace instalable y sin conexión) |
| `.github/workflows/publicar.yml` | La publicación automática en GitHub Pages |
