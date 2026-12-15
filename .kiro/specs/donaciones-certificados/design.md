# Diseño — Donaciones con certificado fiscal

## Decisiones
- HTML + CSS + JS puro, scripts clásicos (sin módulos ES). Espacio de nombres global `App`.
- Single-page con rutas por hash. Ruta por defecto `#/inicio` (portada pública). Zona pública: `#/inicio`, `#/donar`, `#/gracias`, `#/aviso-legal`, `#/privacidad` (`RUTAS_PUBLICAS`). Zona de la ONG (con contraseña si hay servidor): `#/panel`, `#/asistente`, `#/entidad`, `#/donantes`, `#/donaciones`, `#/certificado/<id>`, `#/historial/<id>`, `#/certificado-anual/<id>/<año>`, `#/informes`, `#/datos`. Una ruta desconocida se resuelve a `inicio` (el router pasa al layout el nombre ya resuelto, no el del hash).
- **Flujo del donante** (zona pública): inicio → donar → gracias (certificado). **Flujo de la ONG**: asistente por pasos (Entidad → Donante → Donación → Certificado) que avanza al guardar cada paso. Reutiliza esquemas, servicios y componentes de las demás vistas.
- **Persistencia en SQLite** (`data/donaciones.db`) mediante `backend/servidor.py` (Python estándar, solo `127.0.0.1`). API: `GET /api/estado`, `PUT /api/estado`, `POST /api/operaciones` (cambios por diferencias, transaccional; restricciones NOT NULL/UNIQUE/CHECK/FK), `GET /api/publico` y `POST /api/donar` (zona pública, sin sesión) y `/api/sesion` (+ `/crear`) para el acceso con contraseña (`backend/sesion.py`: hash y bloqueo tras 5 intentos fallidos). Las entradas se validan en `backend/validacion.py`. El frontend mantiene el estado en memoria y lo escribe con un adaptador (`storage/adaptadores.js`); en tests se usa el adaptador `memoria`. Si falla un guardado, `almacen` avisa a la interfaz (`alFallarGuardado`) y vuelve a leer del servidor.
- Tablas: `entidad` (una fila), `donantes` (NIF único, versión del consentimiento), `donaciones` (FK a donante, importe en céntimos > 0, `numero` único, anulación con motivo).
- Importes en céntimos enteros.

## Módulos (App.*)
| Capa | Módulo | Responsabilidad | Requisitos |
|---|---|---|---|
| config | `constantes` | formas de pago, claves, textos legales del certificado | R3, R4 |
| utils | `nif` | validar DNI/NIE/CIF, ocultar NIF | R1.2, R2.2, R2.4 |
| utils | `dinero` | euros ↔ céntimos, formato es-ES | R3 |
| utils | `fechas` | validar, formatear fecha ISO ↔ es-ES | R3.2 |
| utils | `dom` | `escapeHtml`, helpers de creación | steering |
| utils | `privacidad` | oculta parcialmente el domicilio en listados | R20 |
| utils | `pdf` | generador de PDF 1.4 (Helvetica/WinAnsi) sin dependencias | M2 |
| domain | `validacion` | `validar(esquema, datos)` genérico y reutilizable para entidad, donante, donación | R1–R3 |
| domain | `esquemas` | esquemas de campos de entidad, donante, donación, donación pública, anulación | R1–R3, R16 |
| domain | `certificado` | construye el modelo de certificado a partir de donación(es) + donante + entidad (valida R4.6) | R4 |
| domain | `numeracion` | numeración correlativa `AAAA-NNNN` por ejercicio; una vez asignado el número no cambia | R13 |
| domain | `fiscal`, `modelo182` | totales por ejercicio, recurrencia, simulador IRPF, fichero del modelo 182 | D1, D2, R19 |
| domain | `impacto` | indicadores del cuadro de mando | R11 |
| storage | `almacen`, `adaptadores` | estado en memoria + persistencia (SQLite vía API, navegador o memoria en tests) | R1.3, R7.4 |
| backend | `db.py`, `servidor.py`, `validacion.py`, `sesion.py` | esquema SQLite, escritura transaccional, HTTP y estáticos, validación de entradas, acceso con contraseña | R1.3, R7.4, R14, R17 |
| services | `crud`, `servicios` | casos de uso: `entidad`, `donantes`, `donaciones`, `anularDonacion`, `generarCertificado`, `generarCertificadoAnual`, `registrarDonacionPublica`, `historicoDonante`, `csvModelo182`, `datos` | R1–R4, R8, R10 |
| services | `certificadoPdf` | aplica `utils/pdf` al modelo de certificado | M2, R10 |
| ui | `asistente` | flujo por pasos con indicador de progreso y avance automático | R1–R4 |
| ui | `componentes`, `vistaCrud` | `campo`, `tabla`, `alerta`, `boton` y vistas formulario + listado reutilizables | R5 |
| ui | `vistas`, `vistasPublicas`, `vistasFiscales`, `vistaAcceso` | registro de vistas: ONG, zona pública, histórico/informes y acceso | R1–R7, R9, R10, R17 |
| ui | `certificadoHtml` | certificado imprimible: título `h2.certificado-titulo` y secciones de las partes como `h3` | R4 |
| ui | `panel` | cuadro de mando con gráfico SVG accesible y tabla equivalente | R11 |
| ui | `layout` + `iconos` | cabecera y pie inyectados en todas las páginas (logos, menú, datos de la entidad, enlaces legales) | R5, R7.1 |
| ui | `tema`, `accesibilidad` | tema claro/oscuro y preferencias de accesibilidad | R12, A1, A2 |
| ui | `router` | rutas por hash, guardia de acceso, foco y título por vista | R5, R17 |

## Reutilización clave
- Una sola función `validar(esquema, datos)` para los tres formularios.
- Un solo componente `campo` y un solo `tabla` para todas las pantallas.
- `certificado.construir(donaciones, donante, entidad)` acepta una o varias donaciones (cubre el certificado anual de M1 sin duplicar).

## Certificado
Contenido (art. 24 Ley 49/2002): datos de entidad y donante con NIF, mención de entidad beneficiaria del mecenazgo, fecha e importe, destino del donativo a la finalidad específica de la entidad, carácter irrevocable. Hoja de impresión sin menús.

## Accesibilidad / responsive
Ver steering `accesibilidad-responsive.md`. Navegación colapsable apilada en móvil, tablas con contenedor desplazable.

## Ampliación: mejoras, desafío y accesibilidad
- `domain/fiscal.js` (lógica pura): totales por ejercicio, recurrencia, `simularDeduccion` y filas/CSV del modelo 182. Parámetros en `config/constantes.js` (`DEDUCCION_IRPF`).
- `domain/certificado.js`: el mismo modelo sirve para el individual y el anual (campo `ejercicio`).
- `services/servicios.js`: `generarCertificadoAnual`, `historicoDonante`, `csvModelo182`.
- `ui/vistasFiscales.js`: rutas `#/historial/:id`, `#/certificado-anual/:id/:año` y `#/informes` (simulador + modelo 182).
- Persistencia: columna `periodicidad` en `donaciones`, con migración automática de bases antiguas (`backend/db.py`).
- `ui/accesibilidad.js`: barra de preferencias en la cabecera (clases en `<html>`: `alto-contraste`, `texto-grande`, `lectura-facil`, `sin-movimiento`) y lectura en voz alta con `speechSynthesis`. Solo guarda preferencias de interfaz en `localStorage`.

## Ampliación: recorrido de cuatro pasos (briefing del reto)
Dos áreas sin inicio de sesión (prototipo local): **pública** (`inicio`, `donar`, `gracias`, legales) y **ONG** (panel, entidad, donantes, donaciones, informes, datos).
- Paso 1 *La ONG se da a conocer*: `ui/vistasPublicas.inicio` con la ficha ampliada (misión, contacto, logo).
- Pasos 2–3 *Dona y descarga*: `donar` usa el esquema `donacionPublica` y `services.registrarDonacionPublica` (reutiliza el donante por NIF y nombre); `gracias` muestra el certificado y el PDF.
- Paso 4 *Ve su impacto*: `domain/impacto.js` (indicadores puros) y `ui/panel.js` (SVG accesible + tabla equivalente).
- PDF: `utils/pdf.js` genera PDF 1.4 con Helvetica/WinAnsi (texto, líneas, tablas, varias páginas); `services/certificadoPdf.js` lo aplica al modelo de certificado.
- Persistencia: columnas `mision`, `email`, `telefono`, `logo` en `entidad`, con migración automática.

## Almacenamiento: con o sin servidor
`main.js` elige el adaptador al arrancar: si la página se abre como archivo (`file://`) o no responde `/api/estado`, usa `adaptadores.navegador` (localStorage) y lo avisa en pantalla; si hay servidor, usa SQLite (`adaptadores.api`). El resto de capas no cambia: solo ven `App.storage`.
