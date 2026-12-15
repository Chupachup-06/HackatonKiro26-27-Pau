---
inclusion: always
---

# Protección de datos (RGPD, LOPDGDD, LSSI) y datos de demo

- Aviso legal y política de privacidad enlazados en el pie de **todas** las páginas. Son textos orientativos y así deben indicarlo.
- Formularios con información básica de protección de datos y casilla de consentimiento **sin marcar**.
- Recoger solo los datos necesarios (minimización).
- En listados, mostrar el NIF parcialmente oculto (`App.utils.ocultarNif`).
- Los datos viven solo en la base de datos SQLite local (`data/donaciones.db`, fuera de git) y no se envían a terceros; permitir exportar y borrar todos los datos.
- Sin recursos externos (fuentes, CDN, analítica): la CSP del servidor solo admite recursos propios.
- Todos los datos de ejemplo son **ficticios**. Prohibido usar personas o NIF reales; usar NIF con formato válido pero inventados.
- Nunca subir secretos, claves ni datos personales reales al repositorio.
