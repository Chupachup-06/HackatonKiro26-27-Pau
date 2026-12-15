# Donaciones y certificados — Instrucciones

Prototipo web para que una ONG registre donaciones en dinero y emita certificados para la deducción en el IRPF (Ley 49/2002, art. 24). HTML + CSS + JavaScript puro, sin dependencias ni build.

## Funcionalidades

El recorrido sigue los cuatro pasos del reto:

1. **La ONG se da a conocer**: página pública generada con su ficha (logo, misión y contacto).
2. **La persona dona**: se registra y dona desde la página pública (pago simulado).
3. **Descarga su certificado**: en pantalla y en PDF (generado en el navegador, sin servicios externos).
4. **La ONG ve su impacto**: cuadro de mando con cifras, evolución mensual y formas de pago.

Además:

- **Núcleo**: ficha de la entidad, alta de donantes, registro de donaciones y certificado individual imprimible (art. 24 Ley 49/2002).
- **Mejoras**: certificado anual por ejercicio, descarga de PDF, donaciones periódicas e histórico por donante.
- **Numeración**: cada donación recibe un número correlativo por ejercicio (`2026-0001`) que aparece en el certificado y en el nombre del PDF. No cambia al editar ni al anular otras donaciones.
- **Anulación**: las donaciones no se borran (ya tienen número de certificado): se anulan indicando el motivo. La anulada se conserva con su número, deja de contar en totales, panel, simulador y modelo 182, y ya no admite certificado ni cambios.
- **Desafío**: simulador de la deducción en el IRPF con detección de donantes recurrentes y exportación del modelo 182 con el **fichero oficial de la AEAT** (registros de 250 posiciones, ISO-8859-1) y una hoja CSV de revisión.
- **Accesibilidad extra**: tema claro u oscuro (sigue al sistema o se elige con un botón), alto contraste, texto grande, lectura fácil, reducción de movimiento y lectura en voz alta.
- Todo funciona en localhost (Python + SQLite), sin servicios cloud externos. Con el servidor, el área de la ONG (datos personales) está protegida con contraseña; la página pública no la necesita. Sin servidor (modo navegador) no hay contraseña porque los datos no salen de este navegador.

## Arrancar la aplicación

Hay dos formas. El briefing permite ambas («todo en localhost, JSON, SQLite o navegador»):

- **Sin servidor (modo navegador)**: abre `index.html` (o `src/index.html`) con doble clic. No necesita instalar nada; los datos se guardan en este navegador (localStorage) y se avisa en pantalla.
- **Con servidor y SQLite**: requiere Python 3.9 o superior (solo librería estándar). Doble clic en `iniciar.bat` (o `python backend/servidor.py`) y abre http://localhost:8000. La primera vez que abras el **Área de la ONG** se te pedirá crear una contraseña (mínimo 8 caracteres; solo se guarda su hash). Si la olvidas: `python backend/servidor.py --restablecer-clave`. Si `iniciar.bat` no encuentra Python, abre la app en modo navegador. Si el servidor no está disponible, la app también cambia sola a modo navegador.

Pasos de uso:

1. Arranca la app de una de las dos formas.
2. La app abre en la **página pública** de la ONG. Si es la primera vez, ve a **Área de la ONG → Entidad** (o carga la demo, punto 3).
   - Persona donante: **Donar** → formulario → certificado con **Descargar PDF**.
   - ONG: **Panel** (cuadro de mando), **Nueva donación** (asistente Entidad → Donante → Donación → Certificado), Donantes, Donaciones.
3. En **Mis datos → Cargar datos de demostración** tienes datos ficticios al instante.
4. **Donantes** → **Histórico**: totales por ejercicio, certificados anuales e individuales.
5. **Informes fiscales**: simulador del IRPF y descarga del fichero del modelo 182 (más una hoja CSV para revisarlo). Revisa los avisos que se muestran (teléfono de la entidad, código postal de cada domicilio, orden «apellidos y nombre» de las personas físicas) antes de presentarlo.
6. PDF: botón **Descargar PDF** en cualquier certificado (también se puede **Imprimir**).

Con servidor, los datos se guardan en la base de datos SQLite `data/donaciones.db` (se crea sola y no se sube a git). En modo navegador, en el `localStorage` de este navegador. Las bases creadas con versiones anteriores se migran solas. Con la variable de entorno `DONACIONES_DB` se puede usar otra base de datos (p. ej. para pruebas). Se pueden exportar y borrar desde **Mis datos**.

## Tests

Abre en el navegador `tests/tests.html` (lógica: NIF, importes, certificado, PDF, simulador, modelo 182, impacto) y `tests/ui.html` (asistente, página pública, donación, informes, anulación, acceso y panel): muestran `TODOS LOS TESTS OK` o los fallos.

Backend (solo librería estándar de Python, valida el servidor, la base de datos y la validación en servidor):

```
python -m unittest discover -s tests -p "test_backend.py" -v
```

## Estructura

- `src/` frontend (páginas pública y de la ONG) (capas `config`, `utils`, `domain`, `storage`, `services`, `ui`)
- `backend/` servidor Python (`servidor.py`), acceso a SQLite (`db.py`) y validación en servidor (`validacion.py`)
- `data/datos-demo.js` datos sintéticos (ficticios)
- `.kiro/specs/` requisitos, diseño y tareas · `.kiro/steering/` reglas del proyecto · `.kiro/hooks/` automatizaciones · `.kiro/skills/` skills
- `docs/pitch.md` guion del pitch de 3 minutos · `hackaton.md` guía de trabajo del equipo

## Demo en móvil

El servidor solo escucha en `127.0.0.1` por seguridad, así que un móvil no puede conectarse. Para enseñar la versión móvil usa el emulador de dispositivos del navegador (F12 → icono de móvil, 320 px). Para una prueba en un móvil real habría que exponer el servidor en la red local (cambiar `127.0.0.1` y `HOSTS_PERMITIDOS` en `backend/servidor.py`); el área de la ONG sigue protegida por contraseña, pero la conexión no va cifrada.

## Seguridad del servidor

- Solo atiende `Host` = `localhost` o `127.0.0.1` con su puerto (evita el DNS rebinding) y valida `Origin` y `Content-Type` al escribir.
- La base de datos no se sirve nunca; solo `src/`, `images/` y `data/datos-demo.js`.
- Validación también en servidor (`backend/validacion.py`): NIF/CIF, fecha real, importe entre 0,01 € y 1.000.000 €, formas de pago y longitudes; los datos no válidos responden 400.
- CSP sin estilos en línea.
- **Acceso con contraseña** al área de la ONG: PBKDF2-SHA256 con sal, sesión en cookie `HttpOnly` y `SameSite=Strict`, caducidad de 8 horas y bloqueo de 60 s tras 5 intentos fallidos. La API de datos (`/api/estado`, `/api/operaciones`) responde 401 sin sesión.
- **Sin datos personales en lo público:** `/api/publico` solo devuelve la ficha de la entidad y cifras agregadas. La donación pública (`/api/donar`) la registra el servidor; si el NIF ya existe solo se reutiliza con el mismo nombre y domicilio. Al cerrar sesión los datos personales salen de la memoria del navegador.
- **Sin pisar datos entre sesiones:** el frontend envía solo los cambios por registro (`/api/operaciones`, una transacción) y el servidor asigna o corrige el número de certificado si otra sesión usó el mismo; al navegar se vuelve a leer el estado.
- Limitaciones conocidas: hay una sola cuenta compartida (sin roles); si dos sesiones editan el mismo registro a la vez gana la última; el fichero del modelo 182 sigue el diseño de registro de 2025 (comprobar el del ejercicio que se presente), deja a cero la deducción autonómica y no cubre claves distintas de la A, donativos en especie ni revocaciones; el simulador no incluye deducciones autonómicas.

## Normativa del simulador (orientativa)

Deducción estatal en el IRPF por donativos a entidades de la Ley 49/2002: 80 % de los primeros 250 €, 40 % del resto y 45 % si hay recurrencia (donativos a la misma entidad en los dos ejercicios anteriores por importe igual o superior). Base de deducción limitada al 10 % de la base liquidable. No incluye deducciones autonómicas. Los parámetros están en `src/js/config/constantes.js` y deben revisarse cada ejercicio.

## Lista de comprobación de accesibilidad (WCAG 2.1 AA)

- [x] `lang="es"`, título por vista, enlace "Saltar al contenido"
- [x] Encabezados jerárquicos (un `h1` por vista) y landmarks (`header`, `nav`, `main`, `footer`)
- [x] Todos los campos con `label`; errores asociados con `aria-describedby` y `aria-invalid`
- [x] Todo operable con teclado; foco visible
- [x] Contraste de texto ≥ 4,5:1
- [x] Imágenes con `alt`
- [x] Mensajes de estado anunciados (`role="status"` / `role="alert"`)
- [x] Respeta `prefers-reduced-motion`
- [x] Extras implementados: modo claro y oscuro, alto contraste, texto grande, lectura fácil, reducir movimiento, lectura en voz alta
- [x] Gráfico del panel con texto alternativo y tabla equivalente; imágenes y logo con `alt`
- [x] Prueba manual con lector de pantalla
- [x] Prueba al 200 % de zoom

## Lista de comprobación responsive

- [x] Diseño mobile-first desde 320 px sin scroll horizontal
- [x] Tablas apiladas en móvil (también el total del certificado anual)
- [x] Botones y enlaces de al menos 44×44 px
- [x] Hoja de estilos de impresión para el certificado
- [x] Capturas a 320 px de certificado, histórico, informes, página pública y panel (sin scroll horizontal)
- [x] Prueba manual en móvil real

## Protección de datos

- [x] Aviso legal y política de privacidad enlazados en todas las páginas (textos orientativos)
- [x] Información básica y casilla de consentimiento sin marcar en el alta de donantes
- [x] Solo se recogen los datos necesarios
- [x] NIF y domicilio parcialmente ocultos en listados (el domicilio completo solo aparece al editar y en el certificado)
- [x] Se guarda la versión de los textos legales que aceptó cada donante
- [x] Exportar y borrar datos
- [x] Datos de demo ficticios, sin secretos en el repositorio
- Las preferencias de accesibilidad se guardan en `localStorage` y no contienen datos personales.

## Personalización de la entidad
- Si la ficha de la entidad tiene logotipo, aparece como marca de agua tenue detrás de los formularios (no se imprime ni se muestra en alto contraste).
- El botón «Modo claro» / «Modo oscuro» de la cabecera cambia el tema; por defecto se usa el del sistema.
