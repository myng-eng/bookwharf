# Bookwharf

A personal book catalog and ebook availability tracker. The app is a static page; the catalog lives as JSON in a separate private repo and is saved there through the GitHub API.

## Set up a device

1. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new). Under repository access pick only the data repo, and set **Contents** to **Read and write**.
2. Open the app, go to **Settings**, and paste the token.

The token is kept in that browser's local storage, which is shared by every page under the same `github.io` address. Host only pages you trust there. If a device is lost, revoke the token on GitHub.

## Availability

Worked out from a book's ebooks. The first match wins:

| Section | Rule |
| --- | --- |
| Sailed | Any ebook is `sailed` (you have a copy) |
| In harbor | Any ebook is `published` |
| Landlocked | All ebooks are `unavailable`, or `noEbook` is true |
| Uncharted | No ebook data |

## Data

The data repo holds `awards.json` and up to 16 book files, `books-0.json` to `books-f.json`. A book's id decides its file (`bookFile` in `src/data.ts`), so a save uploads only the files that changed. A `books.json` from before the split is still read but no longer written. `settings.json` holds the theme and auto-translate choices. Each book file looks like this:

```json
{ "version": 1, "books": [], "deleted": {} }
```

`deleted` maps the id of each deleted record to the time of deletion, so other devices drop it too. Record fields are defined in `src/model.ts` and checked in `src/data.ts`. If a file does not pass the check, the app reports it and does not write to it. When editing by hand, also raise the record's `updatedAt`, because the newest version of a record wins.

## Desktop '95

This branch is an alternative look, served beside the app at `/desktop-95/`. It is for desktop screens (1024px and wider) and light only. It keeps its own browser storage (`bookwharf95:`), so it asks for the GitHub token again, and it saves to the same data repo. It works as a desktop: see [design.md](design.md) for the windows and programs, and [missing.md](missing.md) for what it leaves out. To take it down, delete the branch and run the deploy workflow on `main`.

## Develop

The look of the app is described in [design.md](design.md).

```bash
npm install
npm run dev
npm test
```

A push to `main` tests, builds and deploys to GitHub Pages. The same deploy serves the `desktop-95` branch, if there is one, at `/desktop-95/` with its own browser storage. After pushing to `desktop-95`, run the workflow on `main` to publish it.

## Adding from Amazon

Open **Import from Amazon** on the desktop and drag **Add to Bookwharf** to the bookmarks bar. Click it on an Amazon book page to open the import wizard filled in. It works on desktop browsers and reads the page in your own tab; if Amazon changes its pages, fields may come through empty (`src/amazon.ts`).
