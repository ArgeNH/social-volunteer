# Una Mano: páginas interiores en Cartel

Fecha: 2026-12-11. Referencia visual (aprobada por el usuario): fila "Elegido" del canvas https://claude.ai/artifact/9BeS4mzLiSPdZk53oqutqj (slug `42459d88-a3d2-4fdb-93b2-3dfd6763c096`). La fila "Descartes (B)" queda solo como referencia. Sistema visual: `DESIGN.md`. Va encima de la home Cartel (`docs/superpowers/specs/2026-12-11-una-mano-home-cartel-design.md`).

## Por qué

La home ya tiene el estilo Cartel, pero el resto del sitio sigue con el diseño anterior: título pequeño en fondo claro y cajas con borde fino. El usuario quiere que todo el sitio se sienta como la home.

## Qué eligió el usuario

| Página | Fondo | Contenido |
| --- | --- | --- |
| Buscar | A: banda índigo con el titular, las píldoras de causa y los filtros en píldora blanca | A: resultados en stickers y mapa con sombra sol, montados sobre la banda |
| Ficha de voluntariado | A | A: tarjeta "Cuándo" con las fechas y "Postularme", tarjetas de requisitos e incluye, y columna con mapa, convocatoria oficial, Guardar y Compartir |
| Ingresar / crear cuenta | A: página índigo con Manito y titular grande | A: formulario en sticker con sombra sol |
| Mis postulaciones (y Favoritos) | A: banda con pestañas Postulaciones / Favoritos | B: filas con la fecha, el título y la organización, y el estado en píldora |
| Mi organización (y admin) | A: banda con el estado, el nombre y "+ Nueva oportunidad" | B: menú lateral y tabla de postulaciones dentro de un sticker |
| Formularios (registrar organización, nueva y editar oportunidad) | A: banda con "← Mi organización" y el título | B: formulario de una página, por secciones separadas con líneas de tinta, y vista previa de la tarjeta (solo oportunidades) |
| Privacidad, créditos y 404 | A: banda con el titular enorme | B: columna de lectura con secciones separadas por líneas de tinta, en un sticker |

**Navbar interior (pedido explícito):** como la del canvas. Es índigo, con el logo con punto sol, los enlaces Buscar / Favoritos / Mis postulaciones / Mi organización (el activo va subrayado), el idioma y las iniciales en un círculo sol con el nombre. Reemplaza la barra clara actual en todas las páginas, salvo la home, que mantiene la suya.

**Pie interior:** como el del canvas. Es índigo, con "Una Mano." en Outfit 800 y el punto sol, y los enlaces Buscar voluntariados, Aviso de privacidad y Créditos, más "Una Mano · año".

## Decisiones mías (el usuario puede corregirlas)

- **Un solo armazón para todas las páginas:** `PageShell`, que dibuja la banda índigo (enlace de vuelta opcional, una línea sobre el título, el `h1`, acciones a la derecha y contenido extra de la banda). Debajo, el contenido se monta con margen negativo. La clase CSS `.sticker` da el estilo de tarjeta: fondo `card`, borde 2 px `foreground`, radio 24 y sombra `6px 6px 0` (3 px en teléfono).
- **Panel de organización:** el menú lateral lleva a anclas de la misma página (`#postulaciones`, `#oportunidades`, `#estado`), no a pestañas con estado. Las secciones de hoy se quedan, apiladas.
- **Postulaciones en tabla:** `OrgApplications` pasa a tabla, con scroll horizontal en teléfono. Admin no usa tabla, porque sus fichas tienen NIT, web, redes y descripción: va con la banda y cada ficha en un sticker.
- **Contadores de las pestañas:** Mis postulaciones / Favoritos no llevan los contadores del canvas, porque piden otra consulta en cada página.
- **Vista previa en vivo:** solo para título y causa, en el formulario de oportunidad.
- **Descripción de la ficha:** se conserva, aunque el canvas no la mostraba. Va al inicio de la columna principal.
- **Teléfono:** la banda y los stickers se apilan, y el menú lateral del panel pasa a una fila de enlaces arriba. La navbar mantiene el menú `<details>` que ya existe.
- **Modo oscuro:** la banda, la navbar y el pie siguen índigo. Los stickers usan tokens.

## No metas

- Cambiar datos, rutas, permisos o acciones del servidor.
- Pestañas con estado en el panel.
- Contadores en las pestañas.
- Rediseñar la home.

## Anti-metas

- Perder alguna función que existe hoy: cancelar postulación, aprobar o rechazar, cambiar estado, reenviar la organización rechazada, Guardar, Compartir, los avisos de ejemplo o de convocatoria pública, o los errores de los formularios.
- Foco invisible sobre índigo.
- Contenido que se desborde a lo ancho en teléfono.
