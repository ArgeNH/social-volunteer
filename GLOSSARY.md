# Una Mano

Una Mano is a local volunteer platform connecting volunteers with organizations and civic initiatives in Colombia.

## Language

**Opportunity** (ES: **Voluntariado**):
A volunteer activity published on Una Mano that people can discover and participate in.
_Avoid_: Listing, post, gig, oportunidad (in Spanish UI)

**Public Call**:
An **Opportunity** sourced from an external organization whose application happens on that organization's own site rather than inside Una Mano. It stops being a **Public Call** once its **Verified Organization** starts receiving applications in Una Mano.
_Avoid_: External listing, scraped opportunity

**Undated Opportunity** (ES: **Sin fecha publicada**):
A **Public Call** whose source invites people to sign up without stating when the activity happens. It is never presented as permanent, because the source does not say so.
_Avoid_: Permanent call, ongoing opportunity, voluntariado permanente

**Sample Opportunity**:
A non-real example **Opportunity** shown to illustrate how Una Mano works, never indexed as a real volunteer event or open for applications.
_Avoid_: Fake opportunity, demo listing

**Organization** (ES: **Organización**):
An entity that runs **Opportunities**. Branches that manage their own volunteers, such as each Cruz Roja seccional, are separate **Organizations**.
_Avoid_: NGO, foundation (as a generic term), account

**Verified Organization** (ES: **Organización verificada**):
An **Organization** represented by a responsible person whom an admin has approved. Copying a **Public Call** from an organization's site never makes it verified.
_Avoid_: Trusted organization, real organization

**Unclaimed Organization** (ES: **Sin administrador en Una Mano**):
A real **Organization** listed only because Una Mano transcribed its **Public Calls**, with no approved person representing it yet.
_Avoid_: Unverified organization, pending organization, sin reclamar (in Spanish UI)

**Claim** (ES: **Solicitud de administración**):
A person's request to represent an **Unclaimed Organization** and all its **Opportunities**, which an admin approves or rejects after confirming it through a channel published on the organization's official site.
_Avoid_: Reclamo (in Colombia it means a complaint), ownership request, takeover

**Removal Request** (ES: **Prefiero que no aparezca**):
A person's request that an **Unclaimed Organization** not appear on Una Mano. Once an admin confirms and approves it, its **Opportunities** close, its page stops being public and no later load brings it back; nobody becomes its administrator.
_Avoid_: Deletion, opt-out, baja

**Session** (ES: **Fecha** / **Jornada**):
A single dated occurrence of an **Opportunity** with a start and end time.
_Avoid_: Slot, shift, event date, sesión (in user-facing Spanish UI)

**Confirmed Hours** (ES: **Horas confirmadas**):
The hours an **Organization** confirms a volunteer actually gave in one **Session** they were approved for, set only after that **Session** has ended. Zero means the volunteer did not attend.
_Avoid_: Logged hours, self-reported hours

**Certificate** (ES: **Certificado**):
A record, issued on the volunteer's request, of the **Confirmed Hours** they gave in one **Opportunity** as they stood on the issue date, with a public verification code. The **Organization** authorizes it by confirming those hours; it does not issue it. A later correction of hours leads to a new **Certificate**; earlier ones keep stating what was true when issued.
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
