---
name: revisar-accesibilidad
description: Revisa una pantalla o componente web frente a WCAG 2.1 AA y al diseño responsive mínimo del reto (320 px, teclado, contraste, etiquetas). Úsala al crear o modificar vistas, formularios o CSS.
---

# Revisar accesibilidad y responsive

Sigue esta lista sobre los ficheros modificados (`src/js/ui/`, `src/css/`, `src/index.html`):

1. **Idioma y estructura**: `lang="es"`, un único `h1` por vista, jerarquía de encabezados sin saltos, landmarks (`header`, `nav`, `main`, `footer`), enlace «Saltar al contenido».
2. **Formularios**: cada campo con `label` asociado; obligatorios con `aria-required`; errores con `aria-invalid` y `aria-describedby`; el foco va al primer error.
3. **Teclado**: todo operable sin ratón, orden de tabulación lógico, foco visible (`:focus-visible`), sin trampas de foco.
4. **Contraste**: texto ≥ 4,5:1 (3:1 para texto grande y controles) en modo claro, oscuro y alto contraste.
5. **Imágenes**: `alt` descriptivo; los iconos decorativos con `aria-hidden="true"`.
6. **Estados dinámicos**: mensajes con `role="status"` o `role="alert"`; tablas con `caption` y `th scope`.
7. **Responsive**: sin scroll horizontal desde 320 px; botones y enlaces de al menos 44×44 px; tablas apiladas en móvil.
8. **Extras**: respeta `prefers-reduced-motion`; funciona con zoom al 200 %; la barra de preferencias (alto contraste, texto grande, lectura fácil, voz) sigue operativa.

Al terminar, lista qué criterios se cumplen y cuáles no, y corrige los incumplimientos. Marca en `docs/README.md` solo lo que se haya comprobado.
