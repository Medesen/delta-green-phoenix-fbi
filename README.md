# Phoenix FBI — Delta Green

Campaign website for a Delta Green tabletop RPG campaign.

The site's own text is in Danish. The sourcebooks and the handouts are in English.

**URL:** https://medesen.github.io/delta-green-phoenix-fbi/

## Editing content

All page content lives in the `content/` folder as plain markdown files. To edit a page, go to that file on GitHub and click the pencil icon. Changes go live within ~30 seconds.

## Dramatis Personae

Everyone on the Dramatis Personae page comes from one file: `assets/dramatis_personae/dramatis_personae.csv`. Each row is one person.

- `group` decides which fold-out the person appears under. A new group name creates a new fold-out. The fold-outs appear in the order their names first occur in the file.
- `age` can be a number, a phrase such as `early 30s`, or empty.
- `portrait` is optional. It is the path to a picture in `assets/portraits/`, for example `assets/portraits/troy-hendricks.jpg`. Upright pictures (3:4) fit best.
- A description that contains a comma must be wrapped in double quotes.

## Session logs

Each session is one Markdown file in `assets/session_logs/`. The Session Logs page lists every `.md` file it finds there.

- The file name sets the entry in the list: `01_session_log_2026-11-28.md` is shown as session 1, played on 28 November 2026.
- The file starts with a short header block between two `---` lines. `title` becomes the heading of the page. `tags` are what the search box finds, for example `#session_1`.
- Pictures used in a log go in `assets/session_logs/images/`. Portraits are shared with the Dramatis Personae page and stay in `assets/portraits/`.
- A picture is written as an HTML tag, with `class="log-portrait"` for a small portrait or `class="log-map"` for a full-width map. Tables and quoted speech (lines starting with `>`) are styled automatically.

## Adding files (handouts, maps, images)

Drop files into the appropriate subfolder under `assets/`, then link to them in the relevant `content/` markdown file.
