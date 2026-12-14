# Full-Stack Take-Home: Shënime Takimesh

> Implementation details, setup instructions, technical
> decisions, and testing information are available in
> [NOTES.md](./NOTES.md).

Si kandidat i përzgjedhur për rolin e fullstack developer, faza e radhës përfshin një task të shkurtër teknik. Task-u vijon më poshtë:

Do të zhvilloni një web app local, duke përdorur **React** dhe **TailwindCSS** për sa i përket pjesës së frontend-it, dhe **Node.js** me **Express** për zhvillimin e backend-it. Databaza është në Postgres dhe arkitektura e saj është e ndërtuar dhe mbushur me të dhëna test. Kjo strukturë është tashmë e ndërtuar, ndaj nuk është e nevojshme të bëni set-up libraritë. Nëse preferoni frameworks apo librari të tjera zhvillimi, jeni të lirë ti përdorni.

- **Time box:** Ky task nuk duhet të zgjasë më shumë se 5-6 orë.
- **Deadline:** Duke qenë periudhë festive, dhe duke ditur që shumica e kandidatëve kanë angazhimet e tyre, afati përfundimtar i dorëzimit është data **20 Dhjetor**, duke lënë kohë të bollshme për zhvillimin.
- **AI tools:** Përdorimi i inteligjencës artificiale është i lejuar, por kandidatët mund të pyeten mbi logjikën e zhvillimit të përdorur.

---
//Setup and requirements are written in english for ease of understanding and implementation for those using AI agents//

## 1. Getting started

Requirements: Node.js 20+ and Docker.

```bash
# 1. Start Postgres (schema and data load automatically on first start)
docker compose up -d

# 2. Backend
cd backend
cp .env.example .env
npm install
npm run dev          # http://localhost:4000/api/health

# 3. Frontend (new terminal)
cd frontend
npm install
npm run dev          # http://localhost:5173
```

If the frontend says "API and database OK", you're ready.

To reset the data: `docker compose down -v && docker compose up -d`.

No Docker? Any Postgres 14+ works: create a database, run `db/01_schema.sql` then `db/02_seed.sql`, and set `DATABASE_URL` in `backend/.env`.

### What's in the box

```
db/01_schema.sql     the tables (don't change them; put any indexes in db/03_indexes.sql)
db/02_seed.sql       5 users and 44 notes, some shared, some already in the trash
backend/             Express 5, pg, zod, node:test. Two example routes and one example test.
frontend/            Vite, React 19, Tailwind CSS v4. A placeholder screen.
design/mockup.html   The design. Open it in a browser.
```

Add any libraries you like (router, data fetching, markdown, testing) and say why in your README.

---

## 2. The data

```
users ──< notes ──< note_shares >── users      (a note shared with another user)
            └───── trash                       (one row per trashed note)
```

- **Notes already exist.** They're created by our recording app, so there is **no "create note"** in this exercise.
- **Shared notes are read-only** for the person they're shared with. Only the owner can edit or trash a note.
- **The trash** works like in our app. A note is "in the trash" when it has a row in `trash`. The note row itself is not changed.
  - A trashed note disappears **everywhere**: from its owner's notes and from the lists of everyone it's shared with.
  - **Rikthe** (restore) deletes the trash row, and the note comes back for everyone.
  - **Fshi përgjithmonë** (delete permanently) deletes the note. Its trash row and shares go with it. Only notes already in the trash can be deleted permanently.

**Auth is faked.** There's no login. The frontend has a user picker and sends the chosen user's id on every request as an `X-User-Id` header. The starter middleware puts that user on `req.user`.

| id | User | Worth knowing |
|---|---|---|
| 1 | Arta Krasniqi | Has own notes, shared notes and trashed notes |
| 3 | Drita Berisha | One note shared with her is in its owner's trash, so she must not see it |
| 4 | Erion Shehu | Nothing is shared with him |
| 5 | Fatjona Gashi | Owns no notes, only has notes shared with her |

---

## 3. Requirements

### Backend

Build these endpoints. Every one of them needs the `X-User-Id` header.

| Method and path | What it does |
|---|---|
| `GET /api/notes` | The user's own notes, not in the trash, newest meeting first. Include how many people each note is shared with. Don't send the full `body` in lists. |
| `GET /api/notes/shared` | Notes shared with the user, not in the trash, with the owner's name. |
| `GET /api/notes/:id` | One note the user owns or that is shared with them (not in the trash). Say whether the user owns it, so the frontend knows if it can edit. |
| `PATCH /api/notes/:id` | Edit `title` and/or `body` of the user's own note. Set `updated_at`. |
| `DELETE /api/notes/:id` | Move the user's own note to the trash. |
| `GET /api/trash` | The user's trashed notes, most recently trashed first. |
| `POST /api/trash/:id/restore` | Take a note out of the trash. |
| `DELETE /api/trash/:id` | Delete a trashed note permanently. |

**Validation** (use zod):
- `:id` must be a positive whole number.
- `title` is required if sent: trimmed, 1–200 characters. `body` is at most 50,000 characters. At least one of the two must be sent. Unknown fields are rejected.

**Errors: write your own.** This is an important part of the exercise. Your API must never send Express's or Node's default errors: no `Cannot GET /api/xyz` HTML page, no stack trace, no Postgres message like `invalid input syntax for type integer`. Every error is JSON in one shape:

```json
{ "success": false, "message": "Shënimi nuk u gjet." }
```

Messages are written by you, in Albanian, and are clear enough to show directly to the user in the interface. You can add fields such as `code` or per-field `errors` if you want. Use these status codes:

| Status | When |
|---|---|
| `400` | Invalid id, invalid body, or a body that isn't valid JSON |
| `401` | Missing `X-User-Id`, or a user that doesn't exist |
| `403` | The user can see the note but isn't allowed to do this, e.g. editing or trashing a note shared with them |
| `404` | The note doesn't exist, isn't visible to this user, or (for the trash routes) isn't in their trash. Also any unknown `/api` route. |
| `500` | Anything unexpected. Log the real error on the server, and send the user a general message. |

Successful responses use `{ "success": true, ... }`.

**SQL:** use parameterised queries with `pg`. No ORM or query builder.

**Tests:** using `node:test`, write tests that at least cover:
- editing a note shared with you returns `403`
- reading someone else's note that isn't shared with you returns `404`
- a trashed note disappears from the shared list of the person it was shared with, and comes back after it's restored
- invalid JSON and an invalid id return your own `400` error

`backend/test/health.test.js` shows how to call the app from a test.

### Frontend

Follow `design/mockup.html`. You don't need to match it to the pixel.

1. **User picker** in the sidebar. Switching user reloads everything as that user.
2. **Sidebar** with *Shënimet e mia*, *Të ndara me mua* and *Koshi*, each with a count.
3. **Shënimet e mia:** the user's notes as cards, with a search box that filters by title.
4. **Të ndara me mua:** the same, showing who shared each note.
5. **Note page:**
   - **Own note:** edit the title and body, with *Shkruaj* / *Parapamje* tabs to switch between the Markdown text and its rendered preview. There's a **Ruaj** (save) button and a **Hidhe në kosh** (move to trash) button.
   - **Shared note:** read-only, rendered Markdown, a banner showing who shared it, and no edit controls.
   - Note bodies are user content: render the Markdown **safely**.
6. **Koshi:** trashed notes with **Rikthe** and **Fshi përgjithmonë**. Deleting permanently needs a second click to confirm (*Konfirmo fshirjen*).
7. **Errors:** when the API returns an error, show **its `message`** to the user (a toast or inline message, see the mockup). Show validation errors next to the field.
8. **States:** every view has loading, empty and error states.
9. **URLs:** each view has its own URL, so refresh and the back button work.
10. **Responsive:** usable on a 375 px wide phone.

### Optional (only if you have time)

- Select several notes in *Koshi* and restore or delete them together
- Warn before leaving a note with unsaved changes
- Frontend tests (Vitest + Testing Library)

---

## 4. What to submit

1. A link to a **Git repository**. Commit as you go: we read the history. Ensure the repository is set to public, or set @dcifligu as a collaborator.
2. In this README or a `NOTES.md`:
   - how to run your version, if anything changed
   - libraries you added and why
   - decisions and trade-offs, and what you'd do with more time
   - roughly how long you spent
3. A **2–3 minute screen recording** walking through the app. (Optional, but preferred)

## 5. How we'll review it

We run your app on the data provided, switch between users, call the API directly with wrong input, read your code and run your tests. We look at:

- **Correctness:** owners vs. shared readers, trash behaviour, validation
- **Errors:** your own clear messages and correct status codes everywhere, never default ones
- **Backend code:** clear routes, safe SQL, tests
- **React code:** sensible components, state and data loading, routing
- **UI:** follows the mockup, works on mobile, has loading/empty/error states
- **Communication:** README and commit history

If you're shortlisted, there's a 30–45 minute call where you walk us through your code and make a small change to it live.

Questions? Reply to the email you got this from. If something is unclear, make a reasonable assumption and write it down.
