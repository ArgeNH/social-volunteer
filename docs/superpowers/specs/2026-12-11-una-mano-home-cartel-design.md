# Una Mano: home y navbar "Cartel" (opción C)

Fecha: 2026-12-11. Referencia visual: artboard `project/OptionC.dc.html` del canvas https://claude.ai/artifact/VMRQ6Ee3TdYZBJBLx8N6Rd (slug `e599cb33-10df-494c-a6f1-d9971d9bda20`). Sistema visual: `DESIGN.md`.

## Por qué

El PR #18 (Noche andina) cambió colores, fuentes y componentes, pero la home se ve igual que antes. El usuario aprobó la opción C del canvas como el nuevo home y la nueva navbar, y quiere **el diseño C tal cual**. Este trabajo lo lleva al código con datos reales.

## Metas

- La home se ve como el artboard C en escritorio (1440 px): navbar transparente, hero cartel, tarjetas sticker montadas sobre el hero, bloque editorial, "Explora en el mapa", banda amarilla y pie índigo.
- El selector Voluntarios / Organizaciones cambia el titular, el texto, el CTA de la navbar y la acción del hero.
- Todo lo que se ve sale de `getLandingData`: nada de tarjetas o convocatorias inventadas.
- Los buscadores llevan a `/buscar` con filtros que ya existen.
- Funciona en teléfono (390 px) y en modo oscuro, aunque C no los diseñó.

## No metas

- Búsqueda por texto (el backend no la tiene).
- Geolocalización del usuario.
- Prellenar el nombre de la organización en el registro.
- Cambios de backend, de base de datos o de `/buscar`.
- Rediseñar otras páginas. Fuera de la home, la navbar solo pierde los enlaces a secciones que ya no existen.

## Anti-metas (falla aunque funcione)

- Datos de ejemplo presentados como reales, o tarjetas con texto inventado.
- El modo organizaciones inaccesible en teléfono.
- Parpadeo de la navbar en las demás páginas.
- Perder el foco visible o el contraste AA.

## Restricciones

- Next.js App Router con next-intl (`localePrefix: 'always'` y rutas en español para ambos idiomas). Tailwind 4 y `globals.css`.
- Lint estricto: nada de números en template literals sin `String()`, y hay que respetar `noUncheckedIndexedAccess`.
- Vitest solo corre `*.test.ts`.
- `src/i18n/messages.test.ts` exige las mismas claves en `es.json` y `en.json`.
- Las variables de `@theme inline` pueden no emitirse: en `globals.css` usa las de `:root` o hex.
- Checks: `npm run typecheck && npm run lint && npm test && npm run build`.

## Enfoques considerados (dónde vive el modo Voluntarios / Organizaciones)

1. **Una ruta por audiencia (elegido):** `/` para voluntarios y `/para-organizaciones` para organizaciones. Ambas renderizan el mismo `CartelHome({ audience })`.
   - La navbar ya decide por `usePathname`, así que no necesita Suspense y no parpadea.
   - Las dos páginas se renderizan en el servidor, se pueden compartir y la de organizaciones se puede indexar.
   - Cambiar de modo es una navegación. Con prefetch se siente instantánea.
2. **Parámetro `?soy=org`:** la navbar está en el layout y necesitaría `useSearchParams`. Eso obliga a poner un Suspense en el layout y la navbar se renderizaría solo en el cliente en las páginas estáticas, con parpadeo. Descartado.
3. **Estado en el cliente con un contexto en el layout:** el modo se pierde al recargar, el hero tendría que ser un componente de cliente y no se puede compartir. Descartado.

El slug `para-organizaciones` evita confundirse con `/organizacion`, que es el panel de la organización.

## Decisiones

### Navbar (`src/components/site-header.tsx`)

- `isLanding(pathname)` vale para `/` y `/para-organizaciones`. `SiteHeader` y `SiteFooter` lo usan en vez de `pathname === '/'`. Vive en `src/features/landing/audience.ts` junto con `ORG_PATH`.
- **En la home:**
  - La navbar es `absolute` y transparente sobre el hero índigo: no fija y sin borde, como en C.
  - Logo "Una Mano." con el punto en sol.
  - En el centro, el selector: un `<nav aria-label>` con dos `Link` en píldora ("Voluntarios" → `/`, "Organizaciones" → `/para-organizaciones`). El activo lleva `aria-current="page"`, fondo blanco y texto tinta.
  - A la derecha: idioma, "Ingresar" o el menú de sesión (sin cambios) y el CTA `btn-sun`. En modo voluntarios dice "Buscar voluntariados" → `/buscar`. En modo organizaciones dice "Registrar organización" → `/organizacion/registro`.
- **Teléfono (< md):** el selector baja a una segunda fila de ancho completo bajo el logo. No se oculta. El CTA de la navbar se oculta como hoy (el hero ya tiene su acción).
- Se eliminan los enlaces a `#como-funciona`, `#convocatorias` y `#preguntas`, junto con sus claves (`header.sections`, `how`, `calls`, `faq`).
- Fuera de la home, la navbar no cambia.

### Página

- `src/app/[locale]/page.tsx` y la nueva `src/app/[locale]/para-organizaciones/page.tsx` son páginas delgadas. Cada una tiene su `generateMetadata` y renderiza `CartelHome({ locale, audience: 'vol' | 'org' })` desde `src/features/landing/cartel-home.tsx`, que es un componente de servidor.
- Se mantiene `dynamic = 'force-dynamic'` en ambas.

### Secciones, de arriba abajo

1. **Hero** (índigo, `padding-bottom` ~200 px para que las tarjetas se monten):
   - Titular: `h1` en Outfit 800 con `font-size: clamp(56px, 10vw, 128px)` y `line-height: .95`. La primera línea dice "Echa una" (voluntarios) o "Pide una" (organizaciones). Le siguen `<span class="sr-only">mano</span>`, `Manito pose="saluda"` (aria-hidden, ~170 px en escritorio y ~96 px en teléfono) y "cerca de ti." en su propia línea.
   - Debajo, a la izquierda, el texto de entrada de cada audiencia (copia de C).
   - A la derecha va la acción:
     - **Voluntarios:** un formulario GET en píldora blanca hacia `/{locale}/buscar`, con `<select name="cause">` nativo (etiqueta solo para lectores de pantalla, "Todas las causas" con valor vacío y las 8 de `CAUSES` con `causes.*`) y un botón sol "Buscar". `parseSearchParams` ignora `cause=` vacío, así que no hace falta JS. Usar `next/form` para que la navegación sea suave queda a criterio de quien construya.
     - **Organizaciones:** en lugar del campo va un botón sol grande, "Registrar organización" → `/organizacion/registro`. El campo de nombre de C se descarta porque el registro pasa por `/ingresar` y el nombre se perdería.
2. **Fila de tarjetas sticker** (`margin-top: -150px`, scroll horizontal con `scroll-snap-type: x mandatory`):
   - Las tarjetas salen de `stickerCards(data)`, una función pura en `landing-data.ts`: `publicCalls` primero, luego `preview`, sin repetir `id`, hasta 6.
   - Cada tarjeta es un `Link` a `/voluntariados/[id]` de 300 px con borde de 2 px `foreground`, radio 24 y sombra sticker `6px 6px 0` `foreground`.
   - Arriba lleva una franja de 120 px con el tinte de la causa (`color-mix(in srgb, CAUSE_COLORS[c] 15%, var(--card))`), el nombre de la causa y el ícono de pin en un cuadro del color de la causa.
   - Insignia: si tiene `source_url`, "Convocatoria pública" (`danger`, con texto blanco en claro y `text-ink` en oscuro). Si `is_sample`, "Ejemplo" (`sun` con tinta). Si no es ninguna de las dos, no lleva insignia.
   - Después van el título (Outfit 700, 21 px) y la organización en `muted`.
   - **Sin datos** (`EMPTY`): la sección no se renderiza y el hero reduce su `padding-bottom` al normal.
3. **Bloque editorial:** el `h2` "Voluntariados verificados, con fecha, lugar y quién organiza." (Outfit 800, `clamp(36px, 5vw, 56px)`) a la izquierda. A la derecha, tres pasos con "→", bordes superiores de 2 px `foreground` y borde inferior en el último. La copia es la de C: busca por cercanía, postúlate a una fecha, recibe un recordatorio.
4. **"Explora en el mapa":** un bloque índigo con radio 40 px dentro de `.wrap`.
   - Lado izquierdo: `h2`, texto y un buscador de tres partes en píldora blanca, todos `<select>` nativos con su etiqueta visible pequeña:
     - **Qué:** causa. Está sincronizado con las píldoras.
     - **Dónde:** radio de 5, 10, 25 o 50 km. El valor por defecto es 10 y la etiqueta dice "A N km del centro de Bogotá".
     - **Cuándo:** cualquier fecha, este fin de semana, próximos 7 días o este mes.
     - **Botón:** sol, redondo, con `aria-label="Buscar"`. Hace `router.push('/buscar?' + toSearchParams(patchFilters(...)))` con `mode: 'onsite'`, para que los resultados coincidan con los pines y con la distancia desde Bogotá. *(Decisión mía.)*
   - Debajo, las píldoras de causa: un `role="group"` con un `<button aria-pressed>` por causa, fondo translúcido y un punto del color de la causa con aro blanco. La activa lleva fondo blanco y texto tinta. Al tocar una cambia "Qué" y atenúa a `opacity: .18` los pines de las otras causas. Tocarla otra vez la desactiva.
   - Lado derecho, el panel del mapa:
     - Radio 28, borde 2 px tinta y sombra `8px 8px 0` sol.
     - Imagen estática de Amazon Location con pines reales (`data.pins`, sin las filas `is_sample`) proyectados con `projectPin`. Se reutiliza la caja de cobertura de `app-mock.tsx` (tamaño por container query) para que los pines no se salgan de sus calles. El círculo punteado del radio va en SVG encima y es decorativo y fijo, como en C: no se escala con "Dónde", porque con zoom 12 un radio de 10 km o más no cabe en el panel. *(Decisión mía.)*
     - Abajo, la tarjeta de `publicCalls[0]` como `Link`: causa, insignia, título y organización, sin distancia (la búsqueda amplia no la trae). Si no hay convocatorias, no se muestra.
     - Arriba a la derecha, sobre el borde del panel, va `Manito pose="senala"` (aria-hidden), sin tapar pines.
   - Es un componente de cliente, `src/features/landing/map-explorer.tsx`. Recibe del servidor los pines ya proyectados (`{ id, cause, x, y }` en %), la URL del mapa y la convocatoria. El servidor arma esa URL igual que hoy en `app-mock.tsx`.
   - Las fechas de "Cuándo" salen de `dateRange(kind, now)`, una función pura con prueba. Devuelve `{ from, to }` en `YYYY-MM-DD` en hora de Bogotá:
     - Fin de semana: el sábado y el domingo próximos. Si hoy es sábado, hoy y mañana. Si es domingo, solo hoy.
     - Próximos 7 días: de hoy a hoy + 6.
     - Este mes: de hoy al último día del mes.
     - Cualquier fecha: no lleva parámetros.
5. **Banda amarilla:** fondo `sun` fijo, texto `ink` fijo, borde de 2 px tinta, radio 36 y sombra `8px 8px 0` tinta. Lleva `Manito pose="celebra"`, el `h2` "¿Tienes una organización?", el texto y `btn btn-primary` "Registrar organización" → `/organizacion/registro`. Se muestra en ambos modos.
6. **Pie** (`footer.closing`):
   - Índigo, con la frase "Tu próxima mañana de sábado puede servirle a alguien." y el CTA sol "Buscar voluntariados".
   - El logo gigante (aria-hidden, con el punto en sol) se escala como hoy.
   - Debajo, los enlaces Buscar, Favoritos, Aviso de privacidad y Créditos.

### Se elimina

- Las secciones `#como-funciona`, `#convocatorias`, `#confianza` y `#preguntas`, junto con el componente `Photo` y su uso.
- `src/features/landing/app-mock.tsx`: su lógica de mapa pasa a la sección del mapa.
- `LandingData.sample`, `total`, `places` y `callCount`, con la llamada a `listPlaces`, porque la home nueva no los usa. También se actualiza su prueba.
- Las claves de `messages/*.json` que queden sin uso (`how*`, `calls*`, `trust*`, `faq*`, `mock*`, `badgesLabel`, `callsPhotoAlt`, `trustPhotoAlt`, y las de `header` mencionadas). Se borran de los dos idiomas.
- En `globals.css`: las reglas `.landing > section` y `.landing + footer.closing` de alto fijo (`100svh`, `overflow: hidden`, `--h`, `--hm`, `--ht`). Cada sección usa su propio padding. Las fotos `public/landing/*` y `credits.json` se quedan, porque `/creditos` las importa. El enlace del pie pasa a decir "Créditos".

### Teléfono (no diseñado en C, se resuelve así)

- El selector va en su propia fila, como se dijo en la navbar.
- El titular usa `clamp`. Manito más pequeña.
- La acción del hero ocupa todo el ancho, debajo del texto.
- Las tarjetas siguen con scroll horizontal (280 px). La sombra sticker baja a 3 px, según `DESIGN.md`.
- El bloque editorial y "Explora en el mapa" se apilan. El buscador de tres partes pasa a tres selects apilados en una tarjeta blanca con radio 24, con el botón "Buscar" de ancho completo. El mapa queda con una altura de ~320 px.
- La banda amarilla se apila: Manito, texto y botón de ancho completo.
- El logo del pie usa el escalado por `vw` de hoy.

### Modo oscuro (no diseñado en C)

- El hero, "Explora en el mapa" y el pie siguen índigo. La banda amarilla sigue `sun` con `ink`. Todos son colores fijos.
- Las secciones claras usan tokens: `bg-background`, `text-foreground`, `bg-card`, `muted`. Los bordes y las sombras sticker usan `foreground` (sin hex).
- La insignia `danger` lleva `text-ink` en oscuro.
- El foco sobre índigo es sol, con la regla `.bg-indigo :focus-visible` que ya existe. El bloque del mapa y el pie deben llevar `bg-indigo` para heredarla.

### `DESIGN.md` (se actualiza para reflejar C)

- **Manito en la home:** aparece en el hero, en la esquina del panel del mapa (sin tapar pines) y en la banda de organizaciones. Se reemplaza "nunca sobre el mapa" y "más de una vez por pantalla" con esa excepción explícita para la home.
- **`btn-sun`:** es la acción principal sobre superficies índigo (CTA de la navbar, buscadores del hero y del mapa, CTA del pie). Deja de ser "el único botón amarillo".
- **Navbar de la home:** transparente, con el selector de audiencia. Se agrega a Componentes.

### Movimiento

- Se mantiene la entrada del hero (`data-enter`) y el `lift` en las tarjetas sticker.
- El atenuado de pines usa una transición de `opacity` de 200 ms.
- Todo se apaga con `prefers-reduced-motion`.

## Pruebas

- `stickerCards`: el orden (convocatorias primero), sin duplicados, el máximo de 6 y un arreglo vacío si no hay datos. Va en `landing-data.test.ts`.
- `dateRange`: con un `now` fijo, cubre lunes, sábado, domingo, fin de mes y el cruce de medianoche UTC frente a Bogotá.
- `isLanding`: las dos rutas valen; `/organizacion` no.
- La navbar, con `renderToStaticMarkup` si se puede sin mocks pesados: el `aria-current` va en el modo correcto. Si exige demasiados mocks, se omite y se verifica en el navegador.
- **Verificación visual** en `http://localhost:3002` (sin correr `seed:local`):
  - Capturas por el protocolo de Chrome a 1440×900 y en teléfono a 390×844 (`mobile: true`), en claro y en oscuro, para `/es` y `/es/para-organizaciones`.
  - Revisión con teclado: foco visible en todo el recorrido.

## A criterio de quien construya

- `next/form` frente a un `<form>` simple en el hero.
- Los textos en inglés.
- Los tamaños exactos en teléfono, dentro de lo descrito.
- Cómo se reparten los componentes de servidor más pequeños dentro de `cartel-home.tsx`.
- Si `stickerCards` y `dateRange` viven en `landing-data.ts` o en un archivo nuevo dentro de `src/features/landing/`.
