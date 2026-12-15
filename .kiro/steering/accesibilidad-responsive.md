---
inclusion: always
---

# Accesibilidad (WCAG 2.1 AA) y responsive

Mínimos obligatorios en cada pantalla que se genere:

- `<html lang="es">`, `<title>` descriptivo por vista, enlace "Saltar al contenido".
- HTML semántico: `header`, `nav`, `main`, `footer`; un único `h1` por vista y jerarquía correcta.
- Todo control con `<label for>` asociado; errores de formulario con `role="alert"` / `aria-describedby`; campos obligatorios indicados en texto, no solo con color.
- Todo operable con teclado; foco visible (`:focus-visible`) siempre.
- Contraste mínimo 4,5:1 en texto normal (3:1 en texto grande y componentes).
- Imágenes con `alt` descriptivo (decorativas: `alt=""`).
- Responsive mobile-first desde 320 px, sin scroll horizontal; objetivos táctiles de al menos 44×44 px; tablas con contenedor desplazable o diseño apilado.
- Respetar `prefers-reduced-motion`.
- Hoja de estilos de impresión para el certificado (`@media print`).
- Un único conjunto de estilos base (botones, campos, tablas, alertas) reutilizado en toda la app.
