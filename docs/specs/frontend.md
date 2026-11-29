# MaXXXinema Web — product specification

## Goal

Provide a responsive Bootstrap web interface for the existing MaXXXinema title catalog. The UI is Portuguese-first, starts in dark mode, uses gold accents, supports a persistent light mode, and uses the Java API as its source of truth. The app slogan is “Solução máxima para gerenciamento de filmes, séries e documentários.” TMDB credentials must remain server-side.

## Developer profile and implementation constraints

O desenvolvedor responsável é desenvolvedor back-end Java, com conhecimentos básicos de front end e familiaridade prática com Bootstrap, sem conhecimento aprofundado de outras tecnologias front-end. Mantenha a interface simples de entender e dar continuidade: Bootstrap, HTML semântico e JavaScript vanilla direto. Evite frameworks front-end, bundlers, arquiteturas CSS complexas e padrões avançados sem necessidade explícita. Prefira funções pequenas e nomeadas com clareza; mantenha regras de API e validações no Java sempre que possível.

## Functional requirements

1. **Catalog:** list all saved movies, series, and documentaries; search by name; filter by an inclusive release-year range; sort newest-to-oldest by default with an option to reverse; look up a title by ID; show totals by collection, movie, series, and watched history.
2. **Title management:** manually create, edit, and delete movies, series, and documentaries. Movie fields include director and duration; series include creator and whether new seasons are expected; documentaries include creator and duration. To correct a poster, search TMDB from the existing title and apply one of its poster results; allow clearing the poster. Do not require manual image URL entry.
3. **TMDB discovery:** search all titles, movies, series, or documentaries. Render each online result with its TMDB poster when available, title, year, type, rating, and synopsis; support importing a result into the saved catalog.
4. **Watched history:** record a catalog title using a searchable selector, watched date, 0–10 rating, and comment; search and filter records by inclusive watched-year range, list newest sessions first with legible poster thumbnails, and delete individual entries.
5. **Most watched:** rank titles by the number of watched-history records and show up to five titles with the highest counts on the collection dashboard. Refresh the ranking whenever watched records change; hide the section when there are no records.
6. **Collection filters and playlists:** filter saved titles by director or genre and search by title or director. Support persistent manual playlists and dynamic playlists based on an exact director or genre value, including genres not otherwise known to the app. Manual playlists allow adding and removing saved titles; dynamic playlists update as titles change.
7. **Appearance and layout:** Bootstrap 5, dark/black default palette with gold accents, a light theme persisted across reloads, responsive layouts for desktop and mobile, and accessible labels for controls.
8. **Errors:** show API or connection errors to the user; do not report failed database writes as successful.

## CLI menu parity

The web UI must expose the existing menu actions through visible controls:

| CLI options | Web control |
|---|---|
| 1–5: import and search TMDB by type | “Explorar títulos”, type selector, and “Adicionar à coleção” |
| 6–7 and 17: create, list, and delete watched records | “Registrar sessão”, “Já assisti”, and each row's delete button |
| 8: search by name | Collection search field |
| 9–11: save each title type | “Adicionar título” form and type selector |
| 12–13: list all or by release year | Collection grid, inclusive release-year range, and newest/oldest sort |
| 14–16: lookup, update, and delete a title | “Buscar por ID”, title details, edit, and delete actions |
| 0: exit | Not applicable to a browser interface; close the browser tab |

## Architecture

- `src/main/resources/static/index.html`, `styles.css`, and `app.js` are served by the JDK `HttpServer`.
- `WebApplication` starts the static server and API; no Spring or other backend framework is used.
- Existing Java services and JDBC repositories remain the persistence layer; PostgreSQL access continues through JDBC.
- TMDB poster paths are stored in `titles.poster_path`; apply `src/main/resources/db/migration/001_add_title_poster_path.sql` to an existing database before starting the application. Existing watched titles without a poster are backfilled through TMDB when the watched list is loaded.
- Apply `src/main/resources/db/migration/002_create_playlists.sql` to create the persistent playlist tables.
- `/api/titles` handles catalog CRUD and name/ID/year queries.
- `/api/watched` handles watched entries.
- `/api/tmdb/search` proxies existing TMDB searches; `/api/tmdb/import` imports a result.
- Required runtime environment: `DB_URL`, `DB_USER`, and `DB_PASSWORD` for PostgreSQL; `TMDB_KEY` for online discovery/import.
- Start locally with `mvn compile exec:java`; open `http://localhost:8080`.

## API contract

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/titles?byYear=true` | List titles, optionally ordered by release year |
| `GET` | `/api/titles/{id}` | Find one title |
| `GET` | `/api/titles/search?query=...` | Search saved titles by name |
| `POST` | `/api/titles` | Create a title |
| `PUT` | `/api/titles/{id}` | Update a title |
| `PATCH` | `/api/titles/{id}` | Change or clear only `posterPath` |
| `DELETE` | `/api/titles/{id}` | Delete a title |
| `GET` | `/api/playlists` | List playlists and manually selected title IDs |
| `POST` | `/api/playlists` | Create a manual or director/genre rule playlist |
| `DELETE` | `/api/playlists/{id}` | Delete a playlist |
| `POST` | `/api/playlists/{id}/titles` | Add a title to a manual playlist |
| `DELETE` | `/api/playlists/{id}/titles/{titleId}` | Remove a title from a manual playlist |
| `GET` | `/api/watched` | List watched records |
| `POST` | `/api/watched` | Create a watched record |
| `DELETE` | `/api/watched/{id}` | Delete a watched record |
| `GET` | `/api/tmdb/search?query=...&type=all\|movies\|series\|documentaries` | Search TMDB |
| `POST` | `/api/tmdb/import` | Import a TMDB result |

Title payloads use `name`, `releaseDate` (year), `category` (`MOVIE`, `SERIES`, `DOCUMENTARY`), `genre`, and relevant subtype fields (`director`, `duration`, `creator`, `newSeasons`). Watched payloads use `titleId`, ISO `watchedDate`, `rating`, and `comment`.

## Acceptance criteria

- A title created, edited, or removed in the UI is reflected in the PostgreSQL-backed catalog after refresh.
- The collection can be filtered by an inclusive release-year range; year options show title counts and update when titles are added or removed.
- Collection results default to newest year first; the sort control reverses that order.
- Dashboard total, movie, and series cards open their respective poster-rich collection results; the watched card opens the searchable history with poster, date, rating, and comment.
- Watched history can be searched by title, filtered by an inclusive watched-year range, and is ordered newest session first.
- Editing a title offers TMDB search to replace its poster without changing its catalog fields; clearing a poster persists the empty value.
- Online search results include posters from TMDB when `posterPath` is present and remain usable when a poster is missing.
- Watched-history rows display each title poster, using TMDB lookup to backfill existing records without a stored poster.
- Importing a movie or series creates the matching catalog type and updates the collection view.
- Watched records can be created, listed, and removed; an invalid rating or missing title is rejected.
- The watched-session form filters its title selector by the search field, and watched-history posters render at a readable portrait size on desktop and mobile.
- The dashboard's “Mais assistidos” ranking counts watched records per title, orders by count descending, and updates after adding or removing a session.
- Collection search matches movie directors; director and genre filters include all registered values, and custom rule playlists match titles by director or genre as titles are added or edited.
- Manual playlists retain their selected title IDs across reloads, allow adding/removing titles, and are cleaned up when a title is deleted.
- Theme selection survives a reload, and the navigation and forms remain usable at narrow viewport widths.

## Handoff notes

- Use this document as the implementation contract when continuing work.
- TMDB search requires the server's `TMDB_KEY`; no key should be added to client-side code.
- The database schema is managed outside this repository; the existing `titles` and `watched_titles` tables must already exist.
- For a handoff, run `mvn test` (or `mvn package` if no test suite is present) and verify the configured PostgreSQL/TMDB environment before exercising API-backed flows.
