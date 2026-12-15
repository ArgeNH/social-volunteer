# Una Mano

Una Mano is a local volunteer platform connecting volunteers with organizations and civic initiatives in Colombia.

## Language

**Opportunity** (ES: **Voluntariado**):
A volunteer activity published on Una Mano that people can discover and participate in.
_Avoid_: Listing, post, gig, oportunidad (in Spanish UI)

**Public Call**:
An **Opportunity** sourced from an external organization whose application happens on that organization's own site rather than inside Una Mano.
_Avoid_: External listing, scraped opportunity

**Sample Opportunity**:
A non-real example **Opportunity** shown to illustrate how Una Mano works, never indexed as a real volunteer event or open for applications.
_Avoid_: Fake opportunity, demo listing

**Session** (ES: **Fecha** / **Jornada**):
A single dated occurrence of an **Opportunity** with a start and end time.
_Avoid_: Slot, shift, event date, sesión (in user-facing Spanish UI)

**Confirmed Hours** (ES: **Horas confirmadas**):
The hours an **Organization** confirms a volunteer actually gave in one **Session** they were approved for, set only after that **Session** has ended. Zero means the volunteer did not attend.
_Avoid_: Logged hours, self-reported hours

**Certificate** (ES: **Certificado**):
A record, issued on the volunteer's request, of the **Confirmed Hours** they gave in one **Opportunity** as they stood on the issue date, with a public verification code. A later correction of hours leads to a new **Certificate**; earlier ones keep stating what was true when issued.
_Avoid_: Diploma, constancia

**Review** (ES: **Reseña**):
A 1–5 rating with an optional comment that a volunteer leaves about an **Organization**, allowed only after they have **Confirmed Hours** above zero with it; one per volunteer and **Organization**.
_Avoid_: Rating of an opportunity, testimonial

**Report** (ES: **Reporte**):
A signed-in user's flag that an **Opportunity** or a **Review** breaks the rules, which an admin either dismisses or resolves by hiding the target.
_Avoid_: Complaint, denuncia

**Active Volunteer** (ES: **Voluntario activo**):
A volunteer with **Confirmed Hours** above zero in at least one **Session**.
_Avoid_: Registered user, applicant

**Impact Dashboard** (ES: **Tablero de impacto**):
The public aggregate view of **Confirmed Hours**, **Active Volunteers**, verified organizations, and published **Opportunities** across causes and cities, excluding **Sample Opportunities** and hidden records.
_Avoid_: Dashboard, analytics, estadísticas

**Weekly Digest** (ES: **Resumen semanal**):
An opt-in weekly email listing upcoming published **Opportunities** matching a volunteer's favorite causes and location, sent only when matches exist.
_Avoid_: Newsletter, boletín
