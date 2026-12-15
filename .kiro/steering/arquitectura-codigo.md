---
inclusion: always
---

# Arquitectura y reglas de código

Stack: HTML + CSS + JavaScript puro, sin build ni dependencias de frontend. **No se usan módulos ES**: cada fichero JS es un script clásico que se registra en el espacio de nombres global `App`.

## Capas (dirección única: ui → services → domain / storage)

- `src/js/config/` constantes y textos (formas de pago, texto legal del certificado). Un solo punto de verdad.
- `src/js/utils/` funciones puras compartidas (NIF, importes, fechas, escape HTML, DOM).
- `src/js/domain/` validación y reglas de negocio puras (entidad, donante, donación, certificado).
- `src/js/storage/` único acceso a los datos de negocio (API del servidor o `localStorage` en modo navegador). `ui/tema.js` y `ui/accesibilidad.js` guardan además preferencias de interfaz en `localStorage`; no son datos personales.
- `src/js/services/` casos de uso; combinan domain + storage.
- `src/js/ui/` componentes y vistas. No contienen reglas de negocio ni acceden a los datos de negocio (solo a preferencias de interfaz).

## Reutilización (obligatorio)

- Antes de crear una función o componente, buscar si ya existe uno igual o parecido. Reutilizar o generalizar con parámetros.
- Dos cosas semejantes = una sola función parametrizada (un componente `campo`, un formateador de importes, una validación de NIF, un generador de certificado que recibe una o varias donaciones).
- Si un fragmento aparece por segunda vez, extraerlo a `utils/` o a un componente de `ui/componentes.js`.
- Funciones pequeñas, una responsabilidad, puras siempre que se pueda. Sin código muerto ni comentado.
- Sin cadenas ni números mágicos: constantes con nombre en `config/`.
- Comentarios solo para el porqué.

## Elementos repetitivos: inyección desde JS (obligatorio)

- Cabecera y pie se generan en `ui/layout.js` e inyectan en `#cabecera` y `#pie` de `index.html`. No se escriben a mano en cada página.
- Menú, enlaces legales y organizadores están en `config/constantes.js` (`NAVEGACION`, `ENLACES_LEGALES`, `ORGANIZADORES`) y se recorren para generar el HTML.
- Iconos solo desde `ui/iconos.js`. Campos, tablas y alertas solo desde `ui/componentes.js`; vistas "formulario + listado" con `ui/vistaCrud.js`.
- Una pantalla nueva es una vista registrada en `ui/vistas.js`: hereda cabecera y pie sin tocar HTML.
- Cualquier pieza de interfaz que se use en más de una vista se convierte en función de inyección reutilizable.
- Cabecera y pie muestran logotipos (CFP más grande en la cabecera) y datos de la entidad para generar confianza; se refrescan con `App.ui.layout.actualizar()`.

## Persistencia y backend

- Modo principal: datos en SQLite (`data/donaciones.db`) a través de `backend/servidor.py` (Python, solo librería estándar). La app se abre en http://localhost:8000.
- Modo de respaldo: si la página se abre como archivo (`file://`) o el servidor no responde, `main.js` usa el adaptador `navegador` (`localStorage`) y lo avisa en pantalla.
- Frontend: único acceso a datos en `storage/almacen.js` (estado en memoria + escritura mediante adaptador). Adaptadores en `storage/adaptadores.js` (`api`, `navegador` y `memoria` para tests).
- Backend: SQL solo en `backend/db.py`, siempre parametrizado; HTTP solo en `backend/servidor.py`. Restricciones de integridad en el esquema; escrituras transaccionales.
- El servidor escucha solo en 127.0.0.1 y nunca sirve el fichero `.db`.
- Flujo principal: asistente por pasos (`ui/asistente.js`) que reutiliza esquemas, servicios y componentes; avanza al enviar cada formulario, nunca al cambiar un campo.

## Convenciones

- Identificadores de dominio en español (`donante`, `donacion`, `entidad`); sin mezclar con inglés salvo términos técnicos.
- Textos de interfaz en español.
- Importes siempre en céntimos enteros; se formatean solo al mostrar.
- Toda entrada de usuario se escapa antes de insertarla en HTML (`App.utils.escapeHtml`) o se asigna con `textContent`.
- Sin secretos en el repositorio.
