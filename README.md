# Phoenix FBI — Delta Green

Campaign website for a Delta Green tabletop RPG campaign.

**URL:** https://medesen.github.io/delta-green-phoenix-fbi/

## Editing content

All page content lives in the `content/` folder as plain markdown files. To edit a page, go to that file on GitHub and click the pencil icon. Changes go live within ~30 seconds.

## Dramatis Personae

Everyone on the Dramatis Personae page comes from one file: `assets/dramatis_personae/dramatis_personae.csv`. Each row is one person.

- `group` decides which fold-out the person appears under. A new group name creates a new fold-out. The fold-outs appear in the order their names first occur in the file.
- `age` can be a number, a phrase such as `early 30s`, or empty.
- `portrait` is optional. It is the path to a picture in `assets/portraits/`, for example `assets/portraits/troy-hendricks.jpg`. Upright pictures (3:4) fit best.
- A description that contains a comma must be wrapped in double quotes.

## Adding files (handouts, maps, images)

Drop files into the appropriate subfolder under `assets/`, then link to them in the relevant `content/` markdown file.
