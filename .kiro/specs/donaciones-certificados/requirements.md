# Requisitos — Donaciones con certificado fiscal (núcleo)

Aplicación web para que una ONG registre donaciones en dinero y emita certificados válidos para la deducción en el IRPF (Ley 49/2002, art. 24).

## R1. Ficha de la entidad
Como responsable de la ONG quiero registrar la ficha de mi entidad para que figure en los certificados.
- R1.1 Campos: denominación, NIF, domicilio, y acogida al régimen fiscal de la Ley 49/2002 (sí/no).
- R1.2 El NIF se valida (formato de CIF).
- R1.3 Los datos se guardan y se pueden editar.
- R1.4 Además: misión, correo y teléfono de contacto y logotipo (opcionales; el logo se reduce a 256 px y se guarda en SQLite). Con ellos se genera la página pública.

## R2. Alta de donantes
Como responsable quiero dar de alta donantes para asociarles donaciones.
- R2.1 Campos: nombre y apellidos o razón social, NIF/NIE/CIF y domicilio fiscal.
- R2.2 El NIF se valida (DNI, NIE o CIF con letra/dígito de control).
- R2.3 No se permiten dos donantes con el mismo NIF.
- R2.4 Listado de donantes con el NIF parcialmente oculto.
- R2.5 Se puede editar y eliminar un donante (si no tiene donaciones).

## R3. Registro de donaciones en dinero
- R3.1 Campos: donante, fecha, importe (€) y forma de pago (transferencia, tarjeta, efectivo, domiciliación, Bizum).
- R3.2 Importe mayor que 0; fecha válida y no futura.
- R3.3 Listado de donaciones con donante, fecha, importe y forma de pago.
- R3.4 Las donaciones no se eliminan: se anulan (R16). Un donante con donaciones tampoco se puede eliminar.

## R4. Certificado individual imprimible
- R4.1 Se genera desde una donación y es imprimible (`@media print`).
- R4.2 Contiene NIF y datos de identificación del donante y de la entidad.
- R4.3 Indica que la entidad está incluida entre las beneficiarias del mecenazgo (Ley 49/2002).
- R4.4 Indica fecha e importe de la donación.
- R4.5 Indica el carácter irrevocable de la donación.
- R4.6 No se puede emitir si la entidad no está acogida a la Ley 49/2002 o falta su ficha.
- R4.7 Indica el destino del donativo al cumplimiento de la finalidad específica de la entidad (art. 24.3.e), citando su misión si consta en la ficha.

## R9. Página pública de la ONG (paso 1 del recorrido: la ONG se da a conocer)
- R9.1 Portada generada con los datos de la ficha: logo (con texto alternativo), nombre, misión y contacto.
- R9.2 Muestra el sello de la Ley 49/2002 y cifras de impacto (recaudado, personas donantes, donaciones).
- R9.3 Botón «Donar ahora». Menú público separado del área de gestión de la ONG.

## R10. Donación de la persona donante (pasos 2 y 3: se registra, dona y descarga)
- R10.1 Formulario único: nombre, NIF, domicilio fiscal, importe, forma de pago online, periodicidad y consentimiento sin marcar.
- R10.2 El pago es simulado y así se indica en pantalla (sin servicios externos).
- R10.3 Si el NIF ya existe con otro nombre se rechaza, para no exponer ni modificar datos de otra persona.
- R10.4 Al terminar se muestra el certificado en pantalla, con descarga de PDF, impresión y una estimación orientativa de la deducción.
- R10.5 Requiere la ficha de la entidad y su acogida a la Ley 49/2002.

## R11. Cuadro de mando de impacto (paso 4: la ONG ve su impacto)
- R11.1 Por ejercicio: total recaudado, donaciones, personas donantes, donación media, donantes recurrentes y donaciones periódicas.
- R11.2 Gráfico de recaudación mensual con texto alternativo y tabla equivalente; formas de pago en barras con valores en texto.
- R11.3 Responsive desde 320 px y compatible con alto contraste.

## R5. Accesibilidad (WCAG 2.1 AA)
- R5.1 Uso completo con teclado y foco visible.
- R5.2 Contraste 4,5:1, etiquetas en formularios, texto alternativo, encabezados correctos, `lang="es"`.

## R6. Responsive
- R6.1 Correcto desde 320 px y en escritorio, sin scroll horizontal, botones cómodos.

## R7. Protección de datos
- R7.1 Aviso legal y política de privacidad enlazados en todas las páginas (orientativos).
- R7.2 Formularios de donante con información básica y casilla de consentimiento sin marcar (obligatoria para guardar).
- R7.3 Solo se recogen los datos necesarios.
- R7.4 Exportar y borrar todos los datos.

## R8. Datos de demostración
- R8.1 Botón para cargar datos sintéticos ficticios (`data/datos-demo.js`).

## Mejoras
- M1 Certificado anual que agrupa las donaciones de un donante en un ejercicio, con total y los mismos textos del art. 24.
- M2 Descarga de PDF del certificado (individual y anual) generado en el navegador, sin librerías ni servicios externos (`utils/pdf.js`); también se puede imprimir.
- M3 Donaciones periódicas (periodicidad puntual, mensual, trimestral o anual) e histórico por donante con totales por ejercicio.

## Desafío
- D1 Simulador de la deducción en el IRPF (80 % hasta 250 €, 40 % el resto, 45 % si recurrente, límite 10 % de la base liquidable) que detecta donantes recurrentes. Resultado orientativo.
- D2 Exportación de los datos del modelo 182 (CSV: NIF, nombre, clave, importe, naturaleza, recurrencia) por ejercicio.

## Extras de accesibilidad
- A1 Alto contraste, texto grande, lectura fácil y reducción del movimiento, con preferencias recordadas.
- A2 Lectura en voz alta del contenido con la voz del navegador (Web Speech API).

## R12. Tema claro/oscuro y marca de agua de la entidad
- R12.1 La interfaz tiene tema claro y oscuro. Por defecto sigue al sistema; un botón en la barra de accesibilidad permite cambiar y se recuerda la elección (localStorage).
- R12.2 Ambos temas mantienen el contraste mínimo 4,5:1; el modo de alto contraste prevalece sobre el tema.
- R12.3 Si la ficha tiene logotipo, se muestra como marca de agua tenue detrás de los formularios (donar, entidad, donantes, donaciones, asistente, simulador). Sin logotipo no hay marca de agua.
- R12.4 La marca de agua no se imprime, no se muestra en alto contraste y solo admite imágenes incrustadas válidas.

## R13. Numeración de certificados
- R13.1 Cada donación recibe un número correlativo por ejercicio (`AAAA-NNNN`) que figura en el certificado individual y en el nombre del PDF.
- R13.2 El número se asigna al crear la donación y no cambia al editarla ni al borrar otras; no se repite (índice único en SQLite).
- R13.3 Las donaciones anteriores a la numeración se numeran al arrancar, de la más antigua a la más reciente.

## R14. Seguridad del servidor local y validación en servidor
- R14.1 El servidor solo atiende peticiones cuyo `Host` sea `localhost` o `127.0.0.1` con su puerto (evita el DNS rebinding) y valida `Origin` y `Content-Type` en las escrituras.
- R14.2 Segunda barrera de validación en `backend/validacion.py`: NIF/CIF, fecha real, importe entero entre 1 céntimo y 1.000.000 €, forma de pago, periodicidad, consentimiento y longitudes máximas. Un dato no válido responde 400, nunca 500.
- R14.3 La CSP no permite estilos en línea: los anchos dinámicos se fijan desde JavaScript.

## R15. Trazabilidad del consentimiento
- R15.1 Cada donante guarda la versión de los textos legales aceptada (`VERSION_TEXTOS_LEGALES`).
- R15.2 En la donación pública, un NIF ya registrado solo se reutiliza si coinciden nombre y domicilio; si no, se rechaza para no exponer datos de otra persona (refuerza R10.3).

## R16. Anulación de donaciones
- R16.1 Una donación se anula indicando un motivo (máx. 200 caracteres); se guarda la fecha de anulación.
- R16.2 La donación anulada se conserva con su número y se muestra como «Anulada» en los listados, pero no computa en totales, panel, simulador, certificado anual ni modelo 182.
- R16.3 No se puede emitir el certificado de una donación anulada ni modificarla ni reactivarla (también lo impide el servidor).

## R17. Acceso al área de la ONG
- R17.1 Con el servidor, la primera vez se crea una contraseña (mínimo 8 caracteres); solo se guarda su hash PBKDF2 con sal.
- R17.2 Sesión en cookie `HttpOnly` + `SameSite=Strict` de 8 horas, con cierre de sesión; 5 intentos fallidos bloquean 60 s. La contraseña olvidada se restablece con `--restablecer-clave`.
- R17.3 Sin sesión, `/api/estado` y `/api/operaciones` responden 401; la página pública solo recibe la ficha de la entidad y cifras agregadas (`/api/publico`), y dona mediante `/api/donar` (el servidor aplica R10.3).
- R17.4 Al cerrar sesión o caducar, los datos personales salen de la memoria del navegador.

## R18. Persistencia por operaciones
- R18.1 El frontend envía solo los registros creados, modificados o borrados (`/api/operaciones`), en una transacción; dos sesiones que editan registros distintos no se pisan.
- R18.2 Si el número de certificado ya lo usa otra donación, el servidor asigna el siguiente libre y lo devuelve; el frontend lo actualiza.
- R18.3 Al navegar por el área de la ONG se vuelve a leer el estado del servidor.

## R19. Modelo 182 (desafío)
- R19.1 Fichero de presentación con el diseño de registro de la AEAT (ejercicio 2025): un registro de declarante y uno por donante, de 250 posiciones, ISO-8859-1, saltos CRLF.
- R19.2 Porcentaje de deducción por registro: personas físicas 80 % si el total no supera 250 €, si no 40 % (45 % si hay recurrencia); personas jurídicas 40 % (50 % si hay recurrencia). Provincia a partir del código postal del domicilio.
- R19.3 Se avisa de lo que debe revisarse antes de presentar (teléfono de la entidad, contacto, domicilios sin código postal, orden apellidos-nombre). Se mantiene un CSV de revisión.

## R20. Minimización en listados
- R20.1 En los listados y el histórico el NIF y el domicilio se muestran parcialmente (el domicilio conserva código postal y localidad).
