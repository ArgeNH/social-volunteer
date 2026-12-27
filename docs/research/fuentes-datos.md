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

Decisión del autor (2026-12-10): sí, importar convocatorias reales. Luego amplió el alcance: Cerca no se limita a Bogotá; sirven convocatorias de toda Colombia o del mundo.

## Convocatorias reales para S2 (consulta del 2026-12-10)

Se buscaron convocatorias con sesión entre el 16 dic 2026 y el 28 feb 2027.

**Descartadas:**

| Fuente                                             | Por qué                                                                             |
| -------------------------------------------------- | ----------------------------------------------------------------------------------- |
| SDA, Voluntariado Ambiental 2026-2027              | Es para organizaciones, no personas; inscripciones cerradas el 25 oct 2026          |
| DADEP, "A la calle por el espacio público"         | Fue el 4 dic 2026; la agenda de dic, ene y feb no muestra jornadas                  |
| Parques Nacionales, guardaparques voluntarios      | Convocatoria "próximamente", sin fechas                                             |
| IDPYBA, voluntariado de protección animal          | Reabre en 2027, sin fecha                                                           |
| Jardín Botánico de Bogotá                          | Sin página de voluntariado vigente                                                  |
| Juegos Suramericanos de Playa Iquique 2027 (Chile) | Exige residir en la zona; solo una nota de prensa, sin página oficial               |
| Bosco Global                                       | Formación en España y cuota de 1.715 € o más                                        |
| Fundación Loros (Bolívar)                          | El programa gratuito fue de ene a abr 2026; el actual cobra desde US$385 por semana |

**Transcritas (borradores hasta que el autor apruebe):**

1. **Banco de Alimentos de Bogotá, "Manos a la Obra".**
   - Fuente: https://www.bancodealimentos.org.co/ayudanos-a-ayudar/voluntariado-corporativo/ y su presentación https://www.bancodealimentos.org.co/wp-content/uploads/2025/05/presentacion-voluntariado.pdf
   - Tomado: actividad ("selección, clasificación y alistamiento de alimentos y bienes"), horario ("Lunes a viernes: 8:00 a.m. a 4:00 p.m. y los sábados de 8:00 a.m. a 12:00 m."), lugar ("CALLE 19 A # 32-50"), "máximo de 10 personas" por sesión, contacto de gestión social.
   - Coordenadas: Amazon Location (búsqueda por nombre y por dirección coinciden): 4.62087, -74.08973.
   - Supuestos: se listan solo los sábados del 19 dic al 27 feb; la edad mínima y el costo quedan sin informar (la fuente no los dice).
2. **Cruz Roja Colombiana Seccional Cundinamarca y Bogotá, ciclo 1.**
   - Fuente: https://www.cruzrojabogota.org.co/haztevoluntario
   - Tomado: inscripciones "10 de diciembre al 10 de enero", inicio del curso "22 al 30 de enero", requisitos ("Ser mayor de 14 años", "Estar estudiando o trabajando", "Tener disponibilidad"), costo de inscripción y de curso, dirección "Carrera 23 # 73 - 19", teléfono y WhatsApp.
   - Coordenadas: Amazon Location: 4.66385, -74.06576.
   - Supuestos: la página no dice el año (pie "© 2026"; se infiere ene 2027); sin horario, así que la sesión es el 22 ene de 8:00 a 16:00; 30 cupos (la fuente no los dice).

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
- https://www.ambientebogota.gov.co/nosotros/gestion-ambiental/participacion-ciudadana/voluntariado-ambiental
- https://www.dadep.gov.co/voluntariado/agenda
- https://www.parquesnacionales.gov.co/guardaparques-voluntarios/
- https://www.cruzrojabogota.org.co/haztevoluntario
- https://www.bancodealimentos.org.co/ayudanos-a-ayudar/voluntariado-corporativo/
- https://boscoglobal.org/voluntariado-internacional/
- https://loros.org/es/programas/voluntariado-internacional
