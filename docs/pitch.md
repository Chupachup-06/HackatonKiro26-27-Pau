# Pitch (3 minutos)

## 1. A quién ayuda (30 s)
A las ONG pequeñas, con recursos muy ajustados, que dedican horas cada campaña de la renta a preparar certificados de donación a mano, y a las personas donantes, que necesitan ese certificado para deducirse la donación en el IRPF.

## 2. El problema (30 s)
Registrar donaciones, emitir certificados válidos según el artículo 24 de la Ley 49/2002 y preparar el modelo 182 es repetitivo y propenso a errores. Un certificado incompleto puede hacer que la persona pierda su deducción, y la ONG pierde tiempo y confianza.

## 3. La solución, en los cuatro pasos del reto (60 s, demo en vivo)
1. **La ONG se da a conocer.** Con su ficha (logo, misión y contacto) se genera sola la página pública de donaciones.
2. **La persona dona.** Se registra y dona en un minuto, con consentimiento sin marcar y datos mínimos (el pago es simulado en la demo).
3. **Descarga su certificado.** En pantalla y en **PDF** con un clic: NIF de ambas partes, mención al mecenazgo, fecha, importe e irrevocabilidad. Le estimamos además lo que se deducirá en el IRPF.
4. **La ONG ve su impacto.** Cuadro de mando con recaudación mensual, formas de pago y donantes recurrentes.

Y para quien quiere más: certificado **anual**, donaciones **periódicas** con histórico, **simulador** de la deducción que detecta a los recurrentes y el **fichero del modelo 182** en el formato de la Agencia Tributaria.

Enseño también la vista móvil (320 px) y activo alto contraste, texto grande y lectura en voz alta.

## 4. Cómo se ha construido (30 s)
Con Kiro y desarrollo guiado por especificaciones: requisitos, diseño y tareas trazables (`.kiro/specs`); steering de accesibilidad, protección de datos y arquitectura; skills para revisar accesibilidad y reglas fiscales; hooks que piden tests, revisión de accesibilidad y documentación al guardar. Todo en local (HTML, CSS y JavaScript puros, Python y SQLite), sin servicios cloud ni secretos, con datos sintéticos y tests automáticos.

## 5. Impacto (30 s)
- Menos horas administrativas y menos errores en certificados.
- Más personas que aprovechan su deducción: el simulador la hace visible y fomenta la recurrencia, que desgrava más.
- Accesible (WCAG 2.1 AA y extras), responsive y respetuosa con la protección de datos (consentimiento, NIF y domicilio parcialmente ocultos, área de la ONG con contraseña, exportar y borrar datos).
- Cada hora ahorrada va a la misión de la entidad.
