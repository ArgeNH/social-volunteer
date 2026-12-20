# Convocatorias de voluntariado en toda Colombia y fuentes para carga semanal

Investigación del 2026-12-16 (hora de Colombia). Amplía [`fuentes-datos.md`](./fuentes-datos.md), que se centró en Bogotá. Todas las páginas citadas se consultaron ese día.

Cómo leer esta nota:

- **Verificada**: se abrió la página, el formulario o el sistema de la propia organización. No significa que la organización haya confirmado cupos.
- **Abierta sin fecha**: la página invita a inscribirse y no publica cierre. Es una **inferencia**: ninguna de esas páginas dice literalmente "permanente".
- **No lo dice**: la fuente no trae el dato. No se completó ni se estimó.

## Resumen y recomendación

- **15 convocatorias verificadas al 16 de diciembre: 3 con fecha y 12 abiertas sin fecha.** Quedan **14 vigentes después de hoy**, una menos que la meta de 15, porque Parques Nacionales cierra hoy.
- **De esas 14, las que tienen lugar definido cubren 7 departamentos:** Antioquia, Valle del Cauca, Atlántico, Bolívar, La Guajira, Chocó y Norte de Santander. Los dos últimos dependen de una sola convocatoria, la de Pies Descalzos.
- **Solo 2 de las vigentes traen fecha.** La de TECHO en Medellín es este sábado 19 de diciembre. La de la Patrulla Aérea empieza el 29 de enero (año inferido: 2027), y es solo para perfiles de salud y sistemas.
- **Atención al costo en la Cruz Roja.** Tres de las verificadas son seccionales que exigen un curso y no dicen cuánto vale. Las dos seccionales cuyo proceso de ingreso se revisó, Bogotá (en la nota anterior) y Antioquia, cobran.
- **No apareció un feed nacional abierto.** La mejor fuente automática es el listado JSON de TECHO: trae fecha, cupos, costo y ciudad, pero hoy solo tiene 1 actividad en Colombia.
- **Idealist tiene el mayor volumen, pero sus términos prohíben bots y republicar.** No se debe usar sin acuerdo.

Recomendación:

1. Consultar cada semana una **lista corta y revisada a mano** de páginas de organizaciones, no rastrear la web. Empezar por TECHO, Patrulla Aérea, Parques Nacionales y las páginas WordPress de la tabla.
2. Usar la carga semanal para **crear borradores y detectar cambios o cierres**, con aprobación humana antes de publicar, como ya hace `APPROVED_BY_AUTHOR`.
3. Antes de publicar, **abrir el formulario de inscripción**. El de Cruz Roja Cesar está cerrado aunque su página sigue diciendo "¡HAZTE VOLUNTARIO!".
4. Publicar hechos con redacción propia y enlace a la fuente. Pedir permiso para textos e imágenes.
5. Decidir cómo mostrar las convocatorias sin fecha. 12 de las 15 no traen una sesión con día y hora, y no hay que inventarla.

## Segunda consulta: 20 de diciembre de 2026

Se volvió a abrir cada fuente antes de transcribir. Los formularios de ABACO y Cruz Roja Atlántico se cargan con JavaScript y se comprobaron en un navegador. No se envió ninguno.

**Transcritas en `scripts/seed/public-calls.ts`, aprobadas por el autor ese mismo día:** 12 convocatorias en 16 fichas, porque Pies Descalzos nombra cinco lugares. Son las n.º 2, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14 y 15 de esta nota.

| Descartada                | Motivo                                                                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------------- |
| n.º 1, TECHO Medellín     | La jornada fue el 19 de diciembre. El listado de TECHO devuelve 0 actividades en las categorías 1 a 6 |
| n.º 3, Parques Nacionales | Cerró el 16 de diciembre                                                                              |
| n.º 4, Fundación SACIAR   | Invita a unirse, pero no publica formulario, correo ni teléfono para inscribirse                      |

Datos que cambiaron o se completaron:

- **Edad en Cruz Roja Atlántico:** la tabla es una imagen. Dice infantiles 7, prejuveniles 10, juveniles 13, y Damas Grises y Socorristas 18.
- **Cruz Roja La Guajira:** el pie de página da la sede, Calle 15 No. 8-69, Riohacha.
- **Patrulla Aérea:** el año 2027 sigue siendo una inferencia. La apoya que los seis rangos caen de viernes a domingo en 2027 y no en 2026.
- **Costo:** ninguna de las 12 lo informa.

- **Cruz Roja Bogotá** (ya publicada): su tabla de ciclos se releyó ese día y sigue igual. Banco de Alimentos de Bogotá solo se comprobó que responde, así que conserva como revisión el 10 de diciembre.
- **Último cambio de cada fuente:** se tomó de la API de WordPress. Patrulla Aérea no lo informa de forma fiable: su `Last-Modified` es la hora de la petición. De Pies Descalzos, TECHO y ABACO queda sin dato.

Coordenadas: solo Granitos de Paz tiene pin. Amazon Location encontró esa dirección exacta. Para las de Cali y Barranquilla devolvió otra placa, y la de Cruz Roja Bolívar es interpolada, así que se publican con dirección y sin pin.

Pies Descalzos, Operación Sonrisa y ABACO no publican sede en las páginas consultadas. Su organización aparece como «Varias ciudades, Colombia».

## Convocatorias verificadas

Ninguna fuente publica coordenadas del lugar de la actividad, salvo los rangos del parque Utría. Hay que geocodificar y revisar cada dirección.

### Con fecha

#### 1. Medellín (Antioquia): "Culminación de Vivienda – Nueva Jerusalén - 19 Diciembre"

- **Organización y causa:** TECHO Colombia; vivienda y pobreza.
- **Fecha:** sábado 19 de diciembre de 2026, 7:00 a. m. Hora de fin: no lo dice.
- **Inscripción:** del 15 al 19 de diciembre de 2026. Estado "Abierta", 18 cupos, 11 restantes al consultar.
- **Lugar:** encuentro en la Estación Madera. El sistema registra el punto en Medellín, Antioquia. Dirección de la obra: no lo dice.
- **Costo:** 0. Pide llevar pasajes, guantes, calzado cerrado, agua y refrigerio.
- **Edad mínima:** no lo dice.
- **Cita:** "El próximo sábado 19 DE DICIEMBRE tenemos una jornada muy especial".
- **Fuente:** https://actividades.techo.org/colombia (los datos llegan por https://actividades.techo.org/ajax/actividades?categoria=1)

#### 2. Regiones apartadas de Colombia: brigadas de salud 2027

- **Organización y causa:** Patrulla Aérea Civil Colombiana; salud.
- **Fechas:** enero 29–31, febrero 26–28, marzo 12–14, abril 23–25, mayo 21–23 y junio 25–27.
- **Año: no lo dice (inferido: 2027).** La página las presenta como "Próximas brigadas", se publicó el 4 de diciembre de 2026 y se modificó el 15. Conviene confirmarlo.
- **Lugar y cierre de inscripción:** no lo dice.
- **Requisitos:** título profesional o técnico, ReTHUS y menos de 70 años. Para enero pide, entre otros, anestesiología, enfermería, pediatría, medicina general, regencia de farmacia e ingeniería de sistemas.
- **Costo:** no lo dice.
- **Cita:** "¡Inscríbete únicamente si tienes disponibilidad para acompañarnos en esta fecha!" y "Brigada enero. Del 29 al 31".
- **Fuentes:** https://www.patrullaaerea.org/brigadas · https://www.patrullaaerea.org/voluntarios

#### 3. Once áreas protegidas: "Convocatoria Nacional 2026, Guardaparques Voluntarios"

> **Cierra hoy.** Para la fecha en que se lea esta nota, lo más probable es que ya no reciba postulaciones. No publicarla como abierta.

- **Organización y causa:** Parques Nacionales Naturales de Colombia; ambiente.
- **Cierre:** 16 de diciembre de 2026. Hora: no lo dice. Entrevistas probables: 28 de diciembre de 2026.
- **Requisitos:** ciudadanía colombiana, 18 a 68 años y certificado de salud.
- **Costo:** sin cuota. En áreas protegidas hay alojamiento, pero "la alimentación y el transporte corren por cuenta del voluntario".
- **Remoto:** la modalidad 02 admite apoyo "presencial o virtual". La entidad aclara que en la modalidad institucional hay prelación para aliados, pero "cualquier ciudadano colombiano podrá participar".
- **Cita:** "Cierre de la Convocatoria (límite para postularse): 16 de diciembre de 2026".
- **Fuentes:** https://www.parquesnacionales.gov.co/guardaparques-voluntarios/ · https://www.parquesnacionales.gov.co/wp-content/uploads/2026/12/DocumentoRespuestasFinal.pdf

Perfiles de la modalidad ciudadana, tomados de las fichas PDF enlazadas en esa página:

| Área                                     | Departamento              | Cupos y periodo según la ficha                                                               |
| ---------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------- |
| PNN Utría                                | Chocó                     | 14; enero a julio de 2027, un mes máximo                                                     |
| SFF Los Flamencos (2 perfiles)           | La Guajira                | 2 por perfil; uno por semestre, de 1 a 3 meses                                               |
| PNN Farallones de Cali                   | Valle del Cauca           | 3; enero a marzo de 2027                                                                     |
| PNN Gorgona                              | Cauca                     | 1 de enero a marzo y 1 de marzo a junio de 2027                                              |
| PNN Los Nevados (2 perfiles)             | Tolima, Risaralda y otros | 8 por perfil; enero a febrero, mínimo 10 días                                                |
| SFF Otún Quimbaya                        | Risaralda (Pereira)       | 5; enero–julio y julio–noviembre de 2027                                                     |
| PNN Selva de Florencia (2 perfiles)      | Caldas                    | 2 de enero a noviembre de 2027; el otro perfil ofrece 3, pero la ficha dice "noviembre 2026" |
| PNN El Cocuy                             | Boyacá, Arauca y Casanare | 2; enero de 2027, un mes                                                                     |
| PNN Pisba                                | Boyacá y Casanare         | 2; enero a noviembre de 2027                                                                 |
| SFF Guanentá Alto Río Fonce (2 perfiles) | Santander y Boyacá        | 4 por perfil; durante 2027, mínimo un mes                                                    |
| PNN Cueva de los Guácharos (5 perfiles)  | Huila, Caquetá y Cauca    | 6 en total; primer o segundo semestre de 2027                                                |

El resto de fichas (Sumapaz, Cahuinarí, Ciénaga Grande, Isla de la Corota, entre otras) es de la modalidad institucional.

### Antioquia

#### 4. Voluntariado operativo, Fundación SACIAR

- **Causa:** hambre y pobreza. **Ciudad:** no lo dice en esa página; habla de comedores "del departamento".
- **Fecha y cierre:** no lo dice. **Edad, horario y costo:** no lo dice.
- **Cita:** "Si eres persona natural, tienes conocimiento, habilidades y tiempo que quieras compartir con nosotros, ¡únete!".
- **Ojo:** la página se modificó por última vez el 5 de mayo de 2024 y no se halló un formulario propio.
- **Fuente:** https://saciar.org.co/como-ayudar/

### Cali (Valle del Cauca)

#### 5. "Sé voluntario", Banco de Alimentos de Cali

- **Causa:** hambre y pobreza. **Lugar:** Calle 24 No. 6-103, barrio San Nicolás.
- **Fecha y cierre:** no lo dice. El formulario pide edad, días disponibles y tipo de apoyo.
- **Edad mínima y costo:** no lo dice.
- **Cita:** "Pueden venir en forma recurrente (voluntarios permanentes) o pueden optar por venir en forma esporádica (voluntarios ocasionales)".
- **Ojo:** la página se modificó por última vez el 19 de diciembre de 2022.
- **Fuentes:** https://www.bancodealimentoscali.org/voluntarios/ · https://www.bancodealimentoscali.org/ofertas-y-voluntariados/

#### 6. Voluntariado de campo y oficina, Asociación Calidris

- **Causa:** ambiente (aves). **Fecha y cierre:** no lo dice.
- **Requisitos:** mayor de 18 años, seguro médico o EPS vigente y disponibilidad. El texto pide residir en Cali.
- **Costo:** no lo dice. **Postulación:** hoja de vida y horario a calidris@calidris.org.co.
- **Cita:** "Si estás interesado en esta opción debes escribir un correo electrónico".
- **Ojo:** la página se modificó por última vez el 7 de julio de 2024.
- **Fuente:** https://calidris.org.co/voluntariado/

### Barranquilla (Atlántico)

#### 7. Voluntariado, Cruz Roja Seccional Atlántico

- **Causa:** emergencias. **Lugar:** Calle 65 #34-33.
- **Requisitos:** curso de formación básica, autorización de los padres si es menor y no pertenecer a otro organismo de socorro. Damas Grises desde los 18 años.
- **Fecha, cierre y costo del curso:** no lo dice.
- **Cita:** "Recibir y aprobar el curso de formación básica de voluntariado".
- **Fuente:** https://cruzrojaatlantico.org/voluntariado/

### Cartagena (Bolívar)

#### 8. Voluntariado, Cruz Roja Seccional Bolívar

- **Causa:** emergencias. **Requisitos:** la tabla de edades muestra mínimos de 7 y 18 años según la agrupación; exige curso básico.
- **Fecha, cierre y costo del curso:** no lo dice. **Inscripción:** formulario nacional de la Cruz Roja.
- **Cita:** "¡Haz parte de la solución ante las necesidades de los más vulnerables!".
- **Fuente:** https://cruzrojabolivar.org/voluntariado/

#### 9. "¿Cómo ser un voluntario Granitos de Paz?", Fundación Granitos de Paz

- **Causa:** educación, niñez y comunidad. **Lugar:** Calle 34 # 51-27, Rafael Núñez, Olaya Herrera.
- **Programas:** artes plásticas, centro de aprendizaje, danza, escuelas deportivas, patios productivos.
- **Fecha, edad, costo y cierre:** no lo dice. La persona propone el horario.
- **Cita:** "Periodo de tiempo y horario sugerido de tu voluntariado".
- **Ojo:** la página se modificó por última vez el 20 de mayo de 2024.
- **Fuente:** https://granitosdepaz.org.co/personas/

### La Guajira

#### 10. "¡Aquí empieza tu voluntariado!", Cruz Roja Seccional La Guajira

- **Causa:** emergencias. **Requisitos:** desde 7 años (infantil), 10 (prejuvenil), 13 (juvenil) y 18 (Damas Grises y Socorrismo), más curso básico.
- **Fecha, cierre y costo del curso:** no lo dice. **Ciudad:** no lo dice en esa página.
- **Cita:** "Si quieres unirte a nuestro voluntariado, el primer paso es inscribirte".
- **Fuente:** https://www.cruzrojaguajira.org/hazte-voluntario/

### Barranquilla, Cartagena, Chocó, La Guajira y Norte de Santander

#### 11. Voluntariado, Fundación Pies Descalzos

- **Causa:** educación. **Áreas:** segunda lengua, psicosocial, artes y apoyo en colegios.
- **Requisitos:** "Ser mayor de edad, tener mínimo dos meses de disponibilidad y un nivel B1-B2 de español".
- **Costo:** no menciona cuota. No hay remuneración; ofrecen apoyo para encontrar alojamiento.
- **Fecha y cierre:** no lo dice.
- **Cita:** "En Barranquilla, Cartagena, Chocó, La Guajira y Norte de Santander, donde la Fundación desarrolla sus proyectos educativos".
- **Fuente:** https://www.fundacionpiesdescalzos.com/voluntariado-fpd

### Nacionales, sin una ciudad única

| N.º | Convocatoria                                                                                         | Requisitos y costo                                                                  | Fecha y cierre                                                  | Cita y fuente                                                                                                                                                                                                                                                                         |
| --- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 12  | **TECHO Colombia**, registro para la emergencia por los sismos. Vivienda y emergencias               | Edad y costo: no lo dice                                                            | No lo dice; avisan de las próximas construcciones               | "Próximamente te estaremos enviando información detallada". [Página](https://sites.google.com/techo.org/intranetvoluntariostechocol/inicio) · [formulario, abierto al consultar](https://docs.google.com/forms/d/e/1FAIpQLScYdZKTL-QHUyCqOIP5_yv9JIHub2XD2I_UTim01y5beb8X0Q/viewform) |
| 13  | **Fundación Natura**, voluntariado técnico, administrativo, financiero y de comunicaciones. Ambiente | Ser profesional en las áreas listadas. Costo y edad: no lo dice                     | No lo dice                                                      | "Los voluntariados no son remunerados, pero contarás con una certificación". [Página](https://natura.org.co/voluntariados/)                                                                                                                                                           |
| 14  | **Operación Sonrisa Colombia**, programas médico-quirúrgicos. Salud                                  | Perfil de salud, inducción virtual y al menos 2 programas al año. Costo: no lo dice | Programas mensuales, de miércoles a domingo; fechas: no lo dice | "Se realizan programas mensuales, de miércoles a domingo". [Página](https://operacionsonrisa.org.co/hazte-voluntario/)                                                                                                                                                                |
| 15  | **ABACO**, red de voluntarios de 26 bancos de alimentos. Hambre y pobreza                            | Edad y costo: no lo dice                                                            | No hay turno: llaman cuando necesitan ayuda                     | "Te llamaremos cuando necesitemos tu ayuda en tu ciudad". [Página](https://donahoy.abaco.org.co/voluntarios-paid-1)                                                                                                                                                                   |

La n.º 8 (Bolívar) usa el [formulario nacional de la Cruz Roja](https://voluntariado.cruzrojacolombiana.org/form_vol_voluntario_solicitud/), que deja elegir seccional. Se enlaza desde la [página nacional](https://www.cruzrojacolombiana.org/voluntariado/) y podría servir para otras ciudades. No se cuenta aparte para no duplicar.

### Vacíos de cobertura

No se verificó ninguna convocatoria propia en Magdalena, Nariño, Meta, Quindío ni Amazonas. Caldas, Santander y Risaralda solo aparecen por Parques Nacionales, que cierra hoy. Tampoco hay una remota verificada que siga abierta después de hoy. Los indicios encontrados están en "Sin comprobar".

## Fuentes para carga semanal

Se pidió cada URL con `curl`, sin iniciar sesión. "Cambia" es la fecha de última modificación que informó la fuente.

### Utilizables ahora, con revisión humana

| Orden | Fuente y URL                                                                                                      | Mecanismo                                                         | Evidencia                                                                                                              | robots.txt                                                                                                      | Términos                                                                                                                                              | Actualización y volumen            |
| ----- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 1     | **TECHO**: `https://actividades.techo.org/ajax/actividades?categoria=1` (y 2 a 6)                                 | JSON público que usa su propia web. **No es una API documentada** | 200, `application/json`. Hay que abrir antes `/colombia` y conservar la cookie de país: sin ella devolvió 0 resultados | [Permite todo](https://actividades.techo.org/robots.txt)                                                        | No se hallaron condiciones sobre reutilización; conviene avisarles                                                                                    | 1 actividad, creada el 15 dic 2026 |
| 2     | **Patrulla Aérea**: https://www.patrullaaerea.org/brigadas                                                        | HTML; extracción por reglas o LLM                                 | 200, `text/html`, con cabecera `Last-Modified`                                                                         | [Permite todo](https://www.patrullaaerea.org/robots.txt)                                                        | No se hallaron                                                                                                                                        | 6 brigadas; cambia 15 dic 2026     |
| 3     | **Parques Nacionales**: `https://www.parquesnacionales.gov.co/wp-json/wp/v2/pages?slug=guardaparques-voluntarios` | API de WordPress para detectar cambios; luego HTML y PDF          | 200, `application/json`                                                                                                | Responde [404](https://www.parquesnacionales.gov.co/robots.txt), aunque el cuerpo trae reglas que permiten todo | [Se reservan los derechos](https://www.parquesnacionales.gov.co/terminos-y-condiciones-de-uso/) sobre textos y gráficos, salvo la información pública | 1 convocatoria; cambia 15 dic 2026 |
| 4     | **Páginas fijas en WordPress** (tabla siguiente)                                                                  | `/wp-json/wp/v2/pages?slug=…&_fields=modified,link`               | 200, JSON                                                                                                              | Permiten estas rutas                                                                                            | No se hallaron o no se revisaron                                                                                                                      | 1 por sitio; cambian poco          |
| 5     | **Pies Descalzos**: https://www.fundacionpiesdescalzos.com/voluntariado-fpd                                       | HTML                                                              | 200, `text/html`                                                                                                       | [Solo declara el sitemap](https://www.fundacionpiesdescalzos.com/robots.txt)                                    | No se hallaron                                                                                                                                        | 1; sitio publicado 7 dic 2026      |

Páginas de WordPress comprobadas:

| Sitio                                                                                                      | `slug`             | Última modificación |
| ---------------------------------------------------------------------------------------------------------- | ------------------ | ------------------- |
| https://cruzrojacaldas.org                                                                                 | `voluntariado`     | 2026-12-16          |
| https://www.cruzrojacolombiana.org                                                                         | `voluntariado`     | 2026-09-10          |
| https://operacionsonrisa.org.co (pide [10 s entre peticiones](https://operacionsonrisa.org.co/robots.txt)) | `hazte-voluntario` | 2026-09-02          |
| https://cruzrojabolivar.org                                                                                | `voluntariado`     | 2025-11-05          |
| https://cruzrojaatlantico.org                                                                              | `voluntariado`     | 2025-07-21          |
| https://www.cruzrojaguajira.org                                                                            | `hazte-voluntario` | 2025-03-28          |
| https://natura.org.co                                                                                      | `voluntariados`    | 2024-12-11          |
| https://cruzrojacesar.org                                                                                  | `voluntariado`     | 2024-08-16          |
| https://calidris.org.co                                                                                    | `voluntariado`     | 2024-07-07          |
| https://granitosdepaz.org.co                                                                               | `personas`         | 2024-05-20          |
| https://saciar.org.co                                                                                      | `como-ayudar`      | 2024-05-05          |
| https://www.bancodealimentoscali.org                                                                       | `voluntarios`      | 2022-12-19          |

Detalles para implementarlo:

- **Datos personales en TECHO.** El JSON incluye nombre, correo y celular de quienes coordinan. Hay que guardar una lista cerrada de campos (`nombreActividad`, `fechaInicio`, `fechaFinInscripciones`, `cuposRestantes`, `montoMin`, `lugar`) y descartar el resto.
- **La búsqueda general de WordPress no basta.** `posts?search=voluntari` en Medellín y en la Cruz Roja nacional devolvió sobre todo noticias, no convocatorias.
- **Un formulario de Google cerrado se reconoce.** El de Cruz Roja Cesar redirigió a una URL terminada en `/closedform`. El [robots.txt](https://docs.google.com/robots.txt) de Google Docs permite `/forms`.
- **Los dominios caducan o se contaminan.** `infoculturamed.com.co/voluntariado`, el enlace que circula para el voluntariado de Medellín, redirige a otro dominio que no resuelve. `cruzrojamagdalena.org`, `cruzrojacordoba.org` y `colombiacuidacolombia.com` llevan a páginas de apuestas; se probaron por deducción del nombre y no consta que fueran oficiales. Hay que validar el dominio final antes de enlazar.

### Necesitan permiso

| Fuente                   | Qué ofrece                                                                                                                                                                                                        | Qué lo impide                                                                                                                                                                                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Idealist**             | Los [sitemaps](https://www.idealist.org/sitemap.xml) respondieron 200 con unas 105.000 URL, y las fichas traen JSON-LD `JobPosting` con `datePosted` y `validThrough`. Tiene decenas de avisos ligados a Colombia | Su [robots.txt](https://www.idealist.org/robots.txt) deja pasar, pero los [términos](https://www.idealist.org/en/terms-of-service) prohíben usar "any automated program" y "scrape, copy, republish, license or sell the data". La vía es su [API para socios](https://www.idealist.org/en/open-network-api) |
| **Alcaldía de Medellín** | API de WordPress, 200 y JSON, con noticias diarias: https://www.medellin.gov.co/es/wp-json/wp/v2/posts                                                                                                            | Los [términos](https://www.medellin.gov.co/es/transparencia/politica-de-tratamientos-de-datos/) dicen que el contenido no se puede "modificar o publicar en otros sitios sin su previa autorización"                                                                                                         |

### No utilizables

| Fuente                                                  | Motivo comprobado                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **datos.gov.co**                                        | El [catálogo](https://api.us.socrata.com/api/catalog/v1?domains=www.datos.gov.co&q=voluntariado) devolvió 1 resultado para "voluntariado": un registro de organizaciones de Bogotá. "[Voluntarios](https://api.us.socrata.com/api/catalog/v1?domains=www.datos.gov.co&q=voluntarios)" dio 63; los 40 primeros son bomberos, comunas de Cali, salud y otros temas |
| **UN Volunteers**                                       | https://app.unv.org responde con una página que solo funciona con JavaScript y carga la protección Incapsula. El dominio anterior, onlinevolunteering.org, falló por error TLS                                                                                                                                                                                   |
| **Hacesfalta.org**                                      | Se define como un portal de ["voluntariado de ONG españolas"](https://www.hacesfalta.org/). Su [robots.txt](https://www.hacesfalta.org/robots.txt) bloquea `/voluntario`                                                                                                                                                                                         |
| **Unidad Solidaria / Sistema Nacional de Voluntariado** | La portada https://www.unidadsolidaria.gov.co funciona, pero no se encontró allí un listado de convocatorias                                                                                                                                                                                                                                                     |
| **Servicio Público de Empleo**                          | La búsqueda "voluntariado" en su [API de WordPress](https://www.serviciodeempleo.gov.co/wp-json/wp/v2/pages?search=voluntariado) dio 0 resultados. No se revisó su buscador de vacantes                                                                                                                                                                          |
| **Alcaldía de Cali**                                    | La noticia del voluntariado distrital devolvió 404 y el [sitemap](https://www.cali.gov.co/sitemap.xml) 502 al consultar                                                                                                                                                                                                                                          |
| **Defensa Civil**                                       | https://www.defensacivil.gov.co/nuestra-institucion-1/voluntariado abre, pero su enlace "Vincúlate" devolvió 404                                                                                                                                                                                                                                                 |
| **Comfama**                                             | https://www.comfama.com/voluntariado/ redirigió a un bloqueo contra herramientas automáticas. No se intentó evitar                                                                                                                                                                                                                                               |
| **Calendario público de TECHO**                         | El feed iCal devolvió 404 y el [robots.txt](https://calendar.google.com/robots.txt) de Google Calendar no permite esa ruta                                                                                                                                                                                                                                       |

## Descartadas

| Convocatoria                                                                                                                                                                                            | Motivo                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Voluntariado distrital de Cali                                                                                                                                                                          | Cerrada: según los resultados de búsqueda, fue del 30 nov al 7 dic 2026. La [página](https://www.cali.gov.co/publicaciones/195786/cali-abre-inscripciones-para-su-voluntariado-distrital/) devolvió 404                            |
| [Cruz Roja Cesar](https://cruzrojacesar.org/voluntariado/)                                                                                                                                              | El [formulario](https://docs.google.com/forms/d/e/1FAIpQLSdaQRG74HZfMXc9Dq9pWtUwYTcsdLQow2W4FlJ_AI8xbZ-wig/viewform) dice que la convocatoria "se encuentra cerrada"                                                               |
| [Cruz Roja Antioquia](https://crantioquia.org.co/voluntariado/)                                                                                                                                         | Cobra matrícula en Medellín e Itagüí, según su [proceso de ingreso](https://crantioquia.org.co/wp-content/uploads/2025/04/PROCESO-DE-INGRESO-Y-FORMACION-BASICA-DEL-VOLUNTARIADO.pdf). No dice el valor ni la próxima convocatoria |
| [Fundación Loros](https://loros.org/es/programas/voluntariado-internacional) (Bolívar)                                                                                                                  | De pago: desde US$385 por semana                                                                                                                                                                                                   |
| [Fundación Omacha](https://omacha.org/voluntarios/) (Orinoquia)                                                                                                                                         | De pago: $1.500.000 por mes                                                                                                                                                                                                        |
| ["Mil acciones por Medellín"](https://www.medellin.gov.co/es/sala-de-prensa/noticias/mil-acciones-por-medellin-abre-inscripciones-para-resaltar-el-poder-del-voluntariado-en-la-transformacion-social/) | Ya pasó: 23 de mayo de 2026                                                                                                                                                                                                        |
| [1.200 voluntarios para Roldanillo y Darién](https://occidente.co/cali/1200-voluntarios-reconstruir-viviendas-roldanillo-darien/)                                                                       | Nota de prensa del 17 sep 2026, sin fechas de jornada. Se usó el registro propio de TECHO (n.º 12)                                                                                                                                 |
| [Aldeas Infantiles SOS](https://aldeasinfantiles.org.co/participa/voluntariadosos)                                                                                                                      | Texto desactualizado: habla de 2020 y de "este año iremos al Valle del Cauca"                                                                                                                                                      |
| [Greenpeace Colombia](https://www.greenpeace.org/colombia/conviertete-en-voluntario/)                                                                                                                   | Solo menciona un equipo en Bogotá y no publica fecha de la próxima inducción                                                                                                                                                       |
| Workaway, Worldpackers, Volunteer World                                                                                                                                                                 | Plataformas comerciales o de alojamiento, no páginas de la organización. No se abrieron                                                                                                                                            |

## Reutilización y permisos

Esto **no es asesoría legal**. Resume textos primarios y separa lo que dicen de lo que se infiere.

**Lo que dicen los textos**

- **Los hechos y las ideas no se protegen; la forma sí.** "Queda protegida exclusivamente la forma mediante la cual las ideas del autor son descritas, explicadas, ilustradas o incorporadas a las obras" ([Decisión Andina 351, art. 7](https://normograma.mintic.gov.co/mintic/compilacion/docs/decision_comisioncandina_dec351.htm)).
- **Una base de datos puede protegerse por su selección, no por sus datos.** La protección "no se hará extensiva a los datos o información compilados" (art. 28 de la misma Decisión).
- **Se puede citar con límites.** Se permite transcribir "los pasajes necesarios", con mención del autor y la obra ([Ley 23 de 1982, art. 31](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=3431)). El art. 34 permite reproducir noticias ya difundidas "por la prensa o por la radiodifusión".
- **Entidades públicas.** La [Ley 1712 de 2014](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=56882) dice que la información de interés público debe ser "reutilizable" y define los datos abiertos como aquellos disponibles "de forma libre y sin restricciones, con el fin de que terceros puedan reutilizarlos".
- **La licencia depende de cada conjunto de datos.** Por ejemplo, el de [bomberos voluntarios del Valle](https://api.us.socrata.com/api/catalog/v1?domains=www.datos.gov.co&ids=pbkp-84gb) usa Creative Commons Atribución-CompartirIgual 4.0.

- **Datos personales.** Según la [Ley 1581 de 2012](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981), "no podrán ser obtenidos o divulgados sin previa autorización", salvo excepciones legales.

**Lo que se infiere**

- Publicar título, fecha, lugar, requisitos y enlace, con redacción propia, tiene riesgo bajo. Copiar descripciones, fotos o logos requiere permiso o licencia.
- Una noticia en el portal de una alcaldía no es automáticamente un "dato abierto". Medellín, por ejemplo, exige autorización para publicar su contenido en otros sitios.
- En el campo `contact` conviene usar solo canales institucionales, no el nombre ni el celular de una persona.
- Los términos de uso son un límite aparte del derecho de autor. Que un dato no esté protegido no autoriza a extraerlo con un bot si el sitio lo prohíbe, como Idealist.

## Sin comprobar

- **Apasionados por Medellín.** La Alcaldía [abrió inscripciones en enero de 2025](https://www.medellin.gov.co/es/sala-de-prensa/noticias/el-distrito-tiene-abiertas-las-inscripciones-para-el-programa-de-voluntariado-apasionados-por-medellin/) y el programa [seguía activo a finales de 2025](https://www.medellin.gov.co/es/?p=486778). No se confirmó que el formulario siga abierto. Contacto publicado: voluntariado@medellin.gov.co.
- **Cruz Roja Caldas.** Su [página](https://cruzrojacaldas.org/voluntariado/) se modificó hoy y sigue sin terminar: "El formulario de inscripción en línea se habilitará próximamente" y "[PENDIENTE: dato oficial por confirmar]". Revisar en unas semanas.
- **Save the Children Colombia.** Tiene [página de voluntariado](https://savethechildren.org.co/como-ayudar/voluntariado/) para mayores de 18 años, pero "Regístrate" lleva a la portada internacional, no a un formulario.
- **Conteo Navideño de Aves.** Es gratuito y va [del 14 de diciembre al 5 de enero](https://www.audubon.org/es/noticias/unase-al-conteo-navideno-de-aves-no-127-de-audubon-para-proteger-las-aves-y-crear). Falta la fecha de los círculos colombianos; [Calidris coordina uno](https://calidris.org.co/noticias-de-conteo-navideno/) en la cordillera Occidental que el año pasado fue el 20 de diciembre.
- **Censo Neotropical de Aves Acuáticas.** Calidris dice que se hace [en febrero y julio](https://calidris.org.co/noticias-de-censo-neotropical-de-aves-acuaticas/). No se halló la fecha de 2027.
- **Avisos vistos en Idealist** (no contados como verificados, porque no se abrió la web propia de cada organización): voluntariado ciudadano a distancia de [Fundación Bauen Project](https://www.idealist.org/es/oportunidad-voluntariado/4f2e376b5fce4294ac65373a2a1a4e78-voluntariado-ciudadano-siete-canastos-saberes-y-ciencia-ciudadana-de-la-varzea-amazonica-fundacion-bauen-project-bogota) sobre la Amazonia y el Sumapaz; varios roles remotos de Fundación Sanar con Esperanza; Fundación Pulso en Medellín y Bogotá; Fundación Casa Valdocco en Timbío. Son la mejor pista para cubrir lo remoto: conviene escribirles. El [sitio de Bauen](https://bauenproject.org/) solo muestra voluntariado corporativo, así que no confirma el aviso.
- **Costo del curso en las seccionales de Cruz Roja** de Atlántico, Bolívar y La Guajira. Sus páginas no lo mencionan, pero Bogotá y Antioquia sí cobran.
- **Sin revisar:** Scouts (sin proceso claro para adultos en su portada), AIESEC, Enseña por Colombia, Minuto de Dios, Fundación Éxito, Juanfe, bomberos voluntarios fuera de Cali y bibliotecas públicas, más allá de búsquedas o de su portada. El sitio de Cruz Roja Risaralda está en construcción y la API del de Santander respondió 403.

### Límites de esta investigación

- **Idealist:** se hicieron unas 45 peticiones automáticas (sitemaps y 19 fichas) antes de leer los términos que las prohíben. Se detuvieron al encontrarlos. No se debe reutilizar ese contenido.
- **Google Calendar:** se pidió una vez el feed de TECHO a la vez que su `robots.txt`, que no lo permite. Devolvió 404.
- **Hogares Bambi (Bogotá):** su [robots.txt](https://www.bambihomes.org/robots.txt) bloquea varios rastreadores de IA, incluido el de Anthropic. Se leyó la portada antes de comprobarlo y por eso no se incluye la convocatoria.
- No se envió ningún formulario ni se contactó a ninguna organización.

## Fuentes consultadas

Además de las enlazadas arriba:

- https://colombia.techo.org/voluntariado/
- https://sites.google.com/techo.org/intranetvoluntariostechocol/nuevos-voluntarios
- https://sites.google.com/parquesnacionales.gov.co/guardaparques-voluntarios-2026
- https://www.cruzrojacolombiana.org/convocatorias/
- https://cruzrojaatlantico.org/contacto-voluntariado/
- https://www.bancodealimentosmanizales.org/
- https://abaco.org.co/inicio/asociacion-bancos-de-alimentos-de-colombia/
- https://loros.org/es/programas
- https://operacionsonrisa.org.co/robots.txt
- https://www.audubon.org/es/community-science/christmas-bird-count/unase-o-inicie-un-conteo-navideno-de-aves
- https://www.scout.org.co/
- https://www.wwf.org.co/
- https://www.ligacancercolombia.org/
