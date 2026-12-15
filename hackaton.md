# Hackathon Kiro × Campus Digital FP — Instrucciones de trabajo

> Guía para trabajar en el proyecto. Fuente del reto: [Readme.md](Readme.md).

## 1. Repositorios

- Original: https://github.com/CampusDigitalFP/HackatonKiro26-27
- Fork de trabajo: https://github.com/Chupachup-06/HackatonKiro26-27-Pau

## 2. El proyecto

**Reto:** donaciones económicas con certificado fiscal. Aplicación web para que una ONG registre las donaciones en dinero que recibe y emita certificados válidos para que los donantes se deduzcan la donación en el IRPF (Ley 49/2002, art. 24).

**Fecha:** 15-dic, desarrollo de 09:00 a 12:00; entrega a GitHub a las 12:00–12:10. Pitch de 2–3 min.

### 2.1. Alcance funcional

**Núcleo obligatorio** (se hace primero; sin él, mejoras y desafío no puntúan):

- Ficha de la entidad: denominación, NIF y acogida al régimen fiscal de la Ley 49/2002.
- Alta de donantes: nombre y apellidos o razón social, NIF y domicilio fiscal.
- Registro de donaciones en dinero: fecha, importe y forma de pago.
- Certificado individual de una donación, imprimible, con:
  - NIF y datos de identificación del donante y de la entidad.
  - Mención de que la entidad está incluida entre las beneficiarias del mecenazgo.
  - Fecha e importe de la donación.
  - Carácter irrevocable de la donación.

**Mejoras:** certificado anual por ejercicio; exportación a PDF; donaciones periódicas e histórico por donante.

**Desafío:** simulador de deducción IRPF (detecta donantes recurrentes); exportación de datos para el modelo 182.

### 2.2. Requisitos transversales (obligatorios)

- **Accesibilidad (WCAG 2.1 AA):** uso completo con teclado y foco visible, contraste 4,5:1, etiquetas en formularios, texto alternativo en imágenes, encabezados correctos e idioma de la página (`lang="es"`). Extras: lector de pantalla, zoom 200 %, lectura en voz alta, alto contraste, lectura fácil, reducción de movimiento.
- **Responsive:** correcto desde 320 px hasta escritorio, sin scroll horizontal, botones cómodos de pulsar. Extras: vista tableta, tablas y gráficos adaptados.
- **Protección de datos (RGPD, LOPDGDD, LSSI):** aviso legal y política de privacidad enlazados en todas las páginas (textos orientativos), información básica y casilla de consentimiento sin marcar en formularios, solo los datos necesarios. Extras: registro de versión aceptada, consulta/exportación/borrado de datos propios, datos parcialmente ocultos en listados, contraseñas cifradas.
- **Datos sintéticos:** todos los datos de la demo son ficticios. Nunca datos personales ni NIF reales.
- **Seguridad:** sin contraseñas, secrets ni API keys en el repositorio.

### 2.3. Entregables (a subir a GitHub)

1. Prototipo funcionando en local y demo en vivo (escritorio y móvil).
2. Carpeta de especificaciones de Kiro.
3. Ficheros md de skills y steering de Kiro.
4. Scripts de procesamiento y creación del prototipo (limpios, modulares, seguros).
5. Datos sintéticos de la demo.
6. README con instrucciones de arranque y lista de comprobación de accesibilidad y responsive.
7. Pitch de 3 minutos: a quién ayuda, qué problema resuelve, cómo se construyó, qué impacto tiene.

### 2.4. Criterios de evaluación

| Criterio | Peso |
|---|---|
| Uso de IDE y especificaciones (requisitos, diseño, trazabilidad spec→código, steering, hooks, chat de IA) | 20 % |
| Funcionalidad (incluida validez del certificado), robustez y calidad del código | 25 % |
| Accesibilidad y responsive | 20 % |
| Protección de datos | 10 % |
| Impacto social | 10 % |
| Presentación (pitch, demo con datos realistas, respuestas al jurado) | 15 % |

La funcionalidad se valora sobre el núcleo (hasta el 80 % del peso); mejoras y desafío completan el 20 %.

### 2.5. Stack y ejecución

- **Frontend:** HTML + CSS + JavaScript puro (scripts clásicos, sin build).
- **Backend:** `backend/servidor.py` (Python, solo librería estándar) sirve la app y una API mínima sobre **SQLite** (`data/donaciones.db`, ignorado por git).
- **Arrancar:** doble clic en `iniciar.bat` o `python backend/servidor.py`, y abrir http://localhost:8000. No abrir `index.html` directamente: sin servidor no hay base de datos.
- **Flujo de usuario:** asistente por pasos (Entidad → Donante → Donación → Certificado); al guardar un paso se avanza automáticamente. Las pestañas Entidad, Donantes y Donaciones sirven para consultar y editar; los donantes sin donaciones se pueden eliminar y las donaciones se anulan con motivo (no se borran).
- **Tests:** abrir `tests/tests.html` (lógica) y `tests/ui.html` (asistente) en el navegador.

## 3. Método de trabajo (spec driven)

1. **Specs primero** en `.kiro/specs/`: `requirements.md` → `design.md` → `tasks.md`. No se escribe código sin requisito asociado.
2. **Steering** en `.kiro/steering/`: convenciones de código, idioma (español), accesibilidad mínima, protección de datos y reglas de arquitectura de este documento.
3. **Hooks** en `.kiro/hooks/` para generar tests o documentación.
4. **Trazabilidad:** cada tarea de `tasks.md` referencia el requisito que cubre; los commits y el código referencian la tarea.
5. Orden de implementación: núcleo → accesibilidad/responsive/RGPD → mejoras → desafío.
6. Pareja: ambos miembros deben saber explicar cómo se construyó con Kiro.

## 4. Estructura del repositorio

```
.kiro/        specs, steering y hooks de Kiro
backend/      servidor Python y acceso a SQLite
iniciar.bat   arranca servidor y navegador
data/         datos sintéticos (ficticios); aquí se crea donaciones.db
tests/        tests en navegador (tests.html, ui.html)
docs/         documentación y textos legales orientativos
images/       logos e imágenes (con texto alternativo)
src/          código del prototipo
Readme.md     briefing del reto (no modificar)
hackaton.md   este documento
```

Dentro de `src/`, separar por responsabilidad (ajustar al stack elegido):

```
src/
  domain/      modelos y reglas de negocio (entidad, donante, donación, certificado)
  services/    casos de uso (registrar donación, generar certificado…)
  storage/     persistencia (único punto de acceso a los datos)
  ui/          pantallas y componentes de presentación
  utils/       utilidades puras compartidas (formato de importes y fechas, validación de NIF…)
  config/      configuración (sin secrets)
```

## 5. Reglas de código

### 5.1. Arquitectura y reutilización

- **Una función, una responsabilidad.** Funciones pequeñas, con nombre que diga lo que hacen.
- **No duplicar.** Antes de crear una función o componente, buscar si ya existe uno igual o parecido. Si existe, reutilizarlo; si casi sirve, generalizarlo con parámetros en vez de crear una variante.
- **Dos cosas semejantes = una sola función parametrizada.** Ejemplo: un único generador de certificado que reciba una o varias donaciones (individual y anual), un único componente de campo de formulario, un único formateador de importes, una única validación de NIF.
- **Regla de las tres:** si el mismo fragmento aparece por segunda vez, extraerlo a `utils/` o a un componente compartido.
- **Capas con dirección única:** `ui → services → domain / storage`. La UI no accede a los datos directamente ni contiene reglas de negocio; el dominio no depende de la UI.
- **Un solo punto de verdad:** constantes (formas de pago, textos legales del certificado, porcentajes de deducción) definidas una vez y importadas.
- **Funciones puras** siempre que sea posible (cálculos, formateo, validación) para poder testearlas sin entorno.
- **Sin código muerto:** no dejar funciones sin usar, código comentado ni `TODO` sin dueño.
- **Modularidad:** módulos pequeños y con dependencias explícitas; sin variables globales mutables.

### 5.1.1. Elementos repetitivos: inyección desde JS (obligatorio)

Todo lo que se repite en varias pantallas se escribe **una sola vez** y se **inyecta con JavaScript**; nunca se copia y pega en cada página.

- **Cabecera y pie** se generan en `src/js/ui/layout.js` y se inyectan en los contenedores `#cabecera` y `#pie` de `index.html`. Para cambiar el logo, el menú o los enlaces legales se edita solo ahí (y en `config/constantes.js`).
- **Datos de menú, enlaces legales y organizadores** viven en `config/constantes.js` (`NAVEGACION`, `ENLACES_LEGALES`, `ORGANIZADORES`) y se recorren para generar el HTML.
- **Iconos** en `ui/iconos.js` (`App.ui.iconos.icono(nombre)`); nunca pegar SVG en línea en otro sitio.
- **Componentes repetidos** (campo de formulario, tabla, alerta, vista "formulario + listado") en `ui/componentes.js` y `ui/vistaCrud.js`.
- **Páginas nuevas:** son vistas registradas en `ui/vistas.js`; heredan cabecera, pie, menú y enlaces legales sin tocar HTML.
- Si una pieza de interfaz va a aparecer en más de una vista, se crea como función de inyección y se reutiliza.
- La cabecera/pie muestran los datos de la entidad (nombre, NIF, acogida a la Ley 49/2002) y los logotipos de los organizadores para transmitir confianza; se actualizan con `App.ui.layout.actualizar()` al cambiar la ficha.

### 5.1.2. Persistencia y backend

- **Un único punto de acceso a datos:** `storage/almacen.js` (estado en memoria con escritura a SQLite mediante un adaptador). Ninguna otra capa llama a `fetch` ni toca la base de datos.
- **Adaptadores intercambiables** en `storage/adaptadores.js` (`api` para SQLite, `memoria` para tests). Un adaptador nuevo no debe obligar a cambiar servicios ni vistas.
- **Backend dividido por responsabilidad:** `backend/db.py` (SQL y esquema) y `backend/servidor.py` (HTTP). Sin SQL fuera de `db.py`.
- **SQL siempre parametrizado** (`?`); nunca concatenar datos en consultas.
- **Restricciones en la base de datos** (NOT NULL, UNIQUE, CHECK, claves foráneas) como segunda barrera tras la validación del frontend. Las escrituras son transaccionales (todo o nada).
- **Seguridad del servidor:** solo escucha en `127.0.0.1`; solo sirve `src/`, `images/` y `data/datos-demo.js` (nunca el `.db`); valida `Host`, `Origin` y `Content-Type`; el área de la ONG y su API exigen contraseña (hash PBKDF2 en SQLite, sesión en cookie `HttpOnly`); cabeceras CSP sin estilos en línea. La persistencia es por operaciones por registro (`POST /api/operaciones`), no por estado completo.
- Sin dependencias de Python externas (solo librería estándar).
- **Flujos por pasos:** el asistente (`ui/asistente.js`) reutiliza los mismos esquemas, servicios y componentes que el resto de vistas; no duplicar formularios ni validaciones. Cambiar de paso no debe ocurrir al cambiar un campo, solo al enviar un formulario o pulsar un botón (accesibilidad).

### 5.2. Estilo

- Nombres de identificadores y código en el idioma que fije el steering (recomendado: nombres de dominio en español o inglés, pero **consistente en todo el proyecto**); textos de interfaz en español.
- Sin números ni cadenas mágicas: usar constantes con nombre.
- Comentarios solo para explicar el *porqué*, no el *qué*.
- Gestión de errores explícita; mensajes de error claros y accesibles para el usuario.

### 5.3. Datos y validación

- Validar en un único lugar (módulo de validación) y reutilizar en todos los formularios: NIF/CIF, importe positivo, fecha válida, campos obligatorios.
- Importes: trabajar con céntimos enteros o decimal seguro, nunca flotantes para dinero; formatear solo al mostrar.
- Recopilar solo los datos necesarios (minimización RGPD). Ocultar parcialmente NIF en listados.

### 5.4. Seguridad

- Nada de contraseñas, tokens ni claves en el código ni en el repo; usar variables de entorno y un `.env.example` sin valores reales. Añadir `.env` a `.gitignore`.
- Escapar/sanear toda entrada de usuario antes de mostrarla.
- Contraseñas (si hay usuarios) cifradas con hash seguro.

### 5.5. Accesibilidad y responsive en el código

- HTML semántico (`header`, `nav`, `main`, `footer`, jerarquía `h1`–`h6` correcta).
- Todo campo con `label` asociado; todo control operable con teclado; foco visible; contraste ≥ 4,5:1.
- Imágenes con `alt` descriptivo (decorativas: `alt=""`).
- CSS mobile-first, unidades relativas, sin scroll horizontal desde 320 px; objetivos táctiles amplios.
- Enlaces a aviso legal y política de privacidad en todas las páginas.
- El certificado debe tener hoja de estilos de impresión (`@media print`).
- Reutilizar un único conjunto de componentes y estilos base (botones, campos, tablas) para toda la app.

### 5.6. Tests

- Tests para la lógica de dominio y utilidades (validación de NIF, cálculo de importes, contenido del certificado).
- Un test por regla del art. 24 de la Ley 49/2002 reflejada en el certificado.

## 6. Git y entrega

- Trabajar sobre el fork. Commits pequeños y con mensaje descriptivo.
- No subir secrets, `node_modules`, builds ni datos reales.
- Antes de las 12:00 verificar que el README explica cómo arrancar la app y contiene las listas de comprobación de accesibilidad y responsive.
- Entregar a las 12:00–12:10 con todo lo de la sección 2.3.

## 7. Lista de comprobación previa a la entrega

- [ ] Núcleo obligatorio completo y funcionando
- [ ] Certificado imprimible con todos los datos del art. 24
- [ ] Accesibilidad mínima WCAG 2.1 AA verificada
- [ ] Responsive verificado desde 320 px
- [ ] Aviso legal, política de privacidad y consentimiento
- [ ] Datos 100 % sintéticos
- [ ] Sin secrets en el repositorio
- [ ] Specs, steering y hooks de Kiro en `.kiro/`
- [ ] README con arranque y checklists
- [ ] Pitch de 3 minutos preparado

## 8. Instrucciones adicionales

_(Por añadir)_
