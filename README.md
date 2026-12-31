# Bookwharf

A personal book catalog and ebook availability tracker. The app is a static page; the catalog lives as JSON in a separate private repo and is saved there through the GitHub API.

## Two versions

The repo holds two complete apps and publishes one of them. The line in [src/version.ts](src/version.ts) says which:

| `VERSION` | App | Code | Catalog in the data repo |
| --- | --- | --- | --- |
| `desktop95` | A 1995 desktop. Development continues here. | `src/desktop95/` | `desktop-95/` |
| `classic` | The app as it was before. | `src/classic/` | the files at the top level |

The two catalogs are separate, so switching does not carry books across. The one exception: the desktop copied the classic catalog when it first ran, and picks up once what was added after that.

## Desktop 95

Books and awards show as `.treasure` and `.bty` files, one each, and are saved as `.bk` and `.awd`. Connect it to GitHub under Start, Settings, Control Panel, Network, with a token as described below. See [design.md](src/desktop95/design.md) and [missing.md](src/desktop95/missing.md).

## Develop

```bash
npm install
npm run dev
npm test
```

`npm test` runs the tests of both versions. A push to `main` tests, builds and deploys to GitHub Pages.

## Classic

### Set up a device

1. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new). Under repository access pick only the data repo, and set **Contents** to **Read and write**.
2. Open the app, go to **Settings**, and paste the token.

The token is kept in that browser's local storage, which is shared by every page under the same `github.io` address. Host only pages you trust there. If a device is lost, revoke the token on GitHub.

### Availability

Worked out from a book's ebooks. The first match wins:

| Section | Rule |
| --- | --- |
| Sailed | Any ebook is `sailed` (you have a copy) |
| In harbor | Any ebook is `published` |
| Landlocked | All ebooks are `unavailable`, or `noEbook` is true |
| Uncharted | No ebook data |

### Data

The data repo holds `awards.json` and up to 16 book files, `books-0.json` to `books-f.json`. A book's id decides its file (`bookFile` in `src/classic/data.ts`), so a save uploads only the files that changed. A `books.json` from before the split is still read but no longer written. `settings.json` holds the theme and auto-translate choices. Each book file looks like this:

```json
{ "version": 1, "books": [], "deleted": {} }
```

`deleted` maps the id of each deleted record to the time of deletion, so other devices drop it too. Record fields are defined in `src/classic/model.ts` and checked in `src/classic/data.ts`. If a file does not pass the check, the app reports it and does not write to it. When editing by hand, also raise the record's `updatedAt`, because the newest version of a record wins.

### Adding from Amazon

In **Settings**, drag **Add to Bookwharf** to the bookmarks bar. Click it on an Amazon book page to open Add book filled in. It works on desktop browsers and reads the page in your own tab; if Amazon changes its pages, fields may come through empty (`src/classic/amazon.ts`).
