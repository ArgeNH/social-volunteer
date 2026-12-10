# Una Mano

**Voluntariado cerca de ti.** Encuentra voluntariados verificados cerca, con fecha, lugar y quién organiza; empieza en Bogotá y está abierto a toda Colombia y el mundo. Proyecto para el hackathon **Amplify Your Ideas** (#social-good).

El nombre viene de "echar una mano" (en inglés, _lend a hand_): significa lo mismo en los dos idiomas. Internamente el proyecto se llamó "Cerca", y así siguen llamándose la app de Amplify y algunos documentos. Guía de marca: [`docs/brand-guidelines.md`](docs/brand-guidelines.md).

- Concepto: [`docs/concepto.html`](docs/concepto.html)
- Diseño: [`docs/superpowers/specs/2026-12-09-cerca-design.md`](docs/superpowers/specs/2026-12-09-cerca-design.md)

## Desarrollo

```bash
pnpm install
pnpm dev
pnpm typecheck && pnpm lint && pnpm test
```

## Buscar y mapa

La búsqueda funciona sin mapa. Para ver el mapa en local, crea una API key de Amazon Location en la región del proyecto que permita solo `geo-maps:GetTile` y `geo-maps:GetStaticMap` y acepte el referer `http://localhost:3002/*`. Luego agrégala a `.env.local` (no se sube al repositorio):

```bash
LOCATION_API_KEY=v1.public.…
```

Reinicia `aws amplifygen3 local run` para que la tome. Sin clave, la página muestra "El mapa no está disponible" y la lista sigue funcionando. En preview y producción la variable ya está definida en Amplify.

Datos: casi todo es de ejemplo (insignia "Ejemplo"). Las convocatorias reales (insignia "Convocatoria pública") están en `scripts/seed/public-calls.ts`, con sus fuentes en `docs/research/fuentes-datos.md`. Se cargan con `pnpm seed:local`.

Licencia MIT.
