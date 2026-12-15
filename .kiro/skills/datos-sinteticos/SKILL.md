---
name: datos-sinteticos
description: Cómo crear datos de demostración ficticios y seguros para el prototipo (sin datos personales ni NIF reales). Úsala al editar data/datos-demo.js o ejemplos.
---

# Datos sintéticos

- Nombres inventados y evidentes («Ana Pérez Ficticia», «Taller Ficticio S.L.»); entidad «(ficticia)».
- NIF/NIE/CIF con dígito de control válido pero inventados; comprueba que pasan los tests de `utils/nif.js` y que no pertenecen a personas reales conocidas.
- Direcciones inventadas («Calle Ficticia 1»).
- Incluye casos útiles para la demo: donante recurrente (3 ejercicios), donación periódica, persona jurídica y donación en efectivo/Bizum.
- Nunca incluyas secretos, claves ni ficheros `.env` reales en el repositorio.
