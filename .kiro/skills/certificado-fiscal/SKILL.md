---
name: certificado-fiscal
description: Reglas del contenido del certificado de donación (art. 24 Ley 49/2002), del certificado anual, del simulador de la deducción en el IRPF y de los datos del modelo 182. Úsala al tocar domain/certificado.js, domain/fiscal.js o ui/certificadoHtml.js.
---

# Certificados y fiscalidad de donativos

## Contenido obligatorio del certificado (art. 24 Ley 49/2002)
- NIF y datos de identificación de la persona donante y de la entidad donataria.
- Mención expresa de que la entidad está incluida entre las beneficiarias del mecenazgo.
- Fecha e importe de la donación (en el anual: detalle y total del ejercicio).
- Destino del donativo al cumplimiento de la finalidad específica de la entidad (art. 24.3.e); se cita su misión si consta en la ficha (`modelo.destino`).
- Carácter irrevocable de la donación.
- No se emite si falta la ficha de la entidad o no está acogida a la Ley 49/2002.

## Simulador del IRPF (valores en `App.config.DEDUCCION_IRPF`)
- 80 % de los primeros 250 € donados; 40 % del resto; 45 % si el donante es recurrente.
- Recurrente: dona a la entidad en el ejercicio y en los dos anteriores, con importe igual o superior cada año.
- Base de deducción limitada al 10 % de la base liquidable (si se informa).
- Solo IRPF (personas físicas). Resultado siempre orientativo: revisar la normativa de cada ejercicio.

## Modelo 182
- Un registro por donante y ejercicio: NIF, nombre, clave A, importe, naturaleza (F/J), recurrencia (1 sí / 2 no).
- Se exporta como CSV auxiliar; no es el fichero oficial de la AEAT.

## Convenciones
- Importes en céntimos (enteros); nunca coma flotante.
- La lógica fiscal es pura (sin DOM) y tiene tests en `tests/tests.js`.
