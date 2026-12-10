# Fuentes reales de convocatorias de voluntariado (S1, Task 10)

Investigación acotada (≈1 h, 2026-12-09). Objetivo: saber si existe una fuente real y estructurada de convocatorias en Bogotá que Cerca pueda importar, o si seguimos con datos de ejemplo + el importador de S2.

| Fuente                                                                                                | URL                                                                                                                                                                                                                               | Formato                 | Licencia / permiso                      | Actualización | Ubicación y fechas | Esfuerzo de importación                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | --------------------------------------- | ------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Datos Abiertos Bogotá / datos.gov.co                                                                  | https://datosabiertos.bogota.gov.co · https://www.datos.gov.co                                                                                                                                                                    | CSV/API (Socrata, CKAN) | Datos abiertos (licencia por dataset)   | Por dataset   | —                  | **No hay un dataset de convocatorias de voluntariado.** Solo datos relacionados (p. ej. participación social en salud). No sirve.                                                                     |
| Sistema Nacional de Voluntariado (SNV)                                                                | https://cancilleria.gov.co/sala-de-prensa/noticias/colombia-pone-en-marcha-estrategia-nacional-para-fortalecer-el-voluntariado-y-acelerar-el-cumplimiento-de-la-agenda-2030                                                       | —                       | —                                       | —             | —                  | Es punto focal del Año Internacional de los Voluntarios 2026; **no encontramos una plataforma pública con convocatorias ni API.** El banco/plataforma virtual del PL 041S-22 no aparece en operación. |
| Convocatorias distritales (SDA Voluntariado Ambiental, DADEP espacio público, SCRD Cultura Ciudadana) | https://bogota.gov.co/mi-ciudad/ambiente/bogota-abre-convocatoria-iniciativas-voluntariado-ambiental-2026-2027 · https://bogota.gov.co/mi-ciudad/gobierno/2026-11/bogota-invita-participar-en-voluntariado-por-el-espacio-publico | Noticias web / PDF      | Información pública del Distrito        | Esporádica    | Sí, en texto libre | Bajo con el **importador de S2** (pegar texto/URL → borrador). Pocas convocatorias, no un flujo continuo.                                                                                             |
| Idealist + VolunteerMatch (Open Network API)                                                          | https://idealist.org/en/open-network-api · https://www.idealist.org/es/voluntariado-en-colombia                                                                                                                                   | API de socios           | Acuerdo comercial (precio por consulta) | Continua      | Sí                 | Alto: requiere aplicar como socio; plazo y costo desconocidos, incompatible con la fecha límite (15 ene 2027) y el presupuesto (< 10 USD/mes). Tiene algunas convocatorias en Bogotá.                 |
| ONG individuales de Bogotá                                                                            | (varias, sitios propios y redes)                                                                                                                                                                                                  | Web                     | Cada organización                       | Variable      | Variable           | Medio: una por una, con permiso. Es el caso de uso natural de las propias organizaciones publicando en Cerca.                                                                                         |

## Recomendación

**Ninguna fuente usable como feed automático para el hackathon.**

1. Mantener los datos de ejemplo ficticios (marcados en la UI) como base de la demo.
2. En S2, usar el **importador desde texto/URL** con 3–5 convocatorias distritales públicas reales (SDA, DADEP, SCRD) como prueba de que funciona con datos reales, con enlace a la fuente y la etiqueta "convocatoria pública". El autor decide si se publican o se dejan como borrador.
3. Dejar la integración con Idealist como trabajo futuro en el artículo (requiere acuerdo de socio).

Decisión pendiente del autor para el plan de S2: ¿importar convocatorias distritales reales en la demo, sí o no?

## Fuentes consultadas

- https://datosabiertos.bogota.gov.co
- https://tic.bogota.gov.co/sites/default/files/2023-11/DATOS%20ABIERTOS.pdf
- https://cancilleria.gov.co/sala-de-prensa/noticias/colombia-pone-en-marcha-estrategia-nacional-para-fortalecer-el-voluntariado-y-acelerar-el-cumplimiento-de-la-agenda-2030
- https://www.ambitojuridico.com/sites/default/files/2022-09/%28PL-041S-22%29.pdf
- https://bogota.gov.co/mi-ciudad/ambiente/bogota-abre-convocatoria-iniciativas-voluntariado-ambiental-2026-2027
- https://bogota.gov.co/mi-ciudad/gobierno/2026-11/bogota-invita-participar-en-voluntariado-por-el-espacio-publico
- https://culturarecreacionydeporte.gov.co/sites/default/files/2024-02/gcc-pr-01-rg-01_reglamento_del_voluntariado_social_yo_soy_cultura_ciudadana_de_la_scrd_v2_f.pdf
- https://idealist.org/en/open-network-api
- https://www.idealist.org/en/about/volunteermatch-and-idealist-are-now-one-platform
- https://www.idealist.org/es/voluntariado-en-colombia
