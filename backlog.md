# Backlog

## From antislop UI audit 001: Desktop 95

- **Origin:** antislop UI audit 001 (mode: after), added in [PR #17](https://github.com/myng-eng/bookwharf/pull/17). The full report is in that PR's history, at `anti-slop/audit-001-2027-01-01.md`.
- **Audit date:** 2027-01-01. **Moved here:** 2027-01-01.
- **Scope:** the published app (`desktop95`), desktop only.
- Numbers are the audit's own. 1, 2, 6, 8, 10, 13 and 14 were fixed in PR #17.
- **Priority:** HIGH = Hard Gate rule, LOW = Quality Lock or Craftsmanship.

| # | Priority | Rule | Where | Problem | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| 3 | HIGH | R-32 | Explorer's folder tree, Books on Deck | No visible keyboard focus (`win95.css` removes the outline). | Give `.tree .item` and `.decklist .item` a dotted focus outline. |
| 4 | HIGH | R-26 | All menus | Menu letters are underlined but do nothing: no Alt+letter, letter keys or Left/Right (`ui/Menu.tsx`). | Wire them, or drop the underlines. |
| 5 | HIGH | R-25 | Background windows | Inactive title text is 2.17:1 (`#c0c0c0` on `#808080`, `win95.css`). | Black title text (5.32:1) keeps the bar and the active window's contrast. The audit suggested a `#404040` bar (5.7:1), which makes active and inactive bars harder to tell apart. |
| 7 | LOW | C-4 | Saved windows | A window can open off screen after moving to a smaller screen (`shell/wm.ts`). Cascade recovers it. | Run `fit` on restore and resize. |
| 9 | HIGH | R-26 | Open With (`.bty` files) | All four programs answer "cannot open yet", so opening any award is a dead end. | A read-only property sheet, or one message saying the viewer is not built. |
| 11 | HIGH | R-32, R-39 | Chart Room, home folder list | Claims `listbox` but arrow keys do nothing (`apps/chartroom/Home.tsx`). | Add arrow keys, or use radio buttons. |
| 12 | LOW | C-4 | Chart Room, Home table | Every row is a Tab stop, with no arrow keys. | One Tab stop, arrows between rows. |
| 15 | LOW | C-1 | `src/desktop95/missing.md` | Lists phone and tablet layouts as to be built, but the app is desktop only. | Remove that part and say desktop only in `design.md`. |

### Also noted

- The Start menu's side banner has the same grey-on-grey pair as 5 (17px bold, 2.17:1). Found while reviewing 5, not in the audit.
- The desktop has no `h1`, `header` or `footer` (R-39).
- A Control Panel size setting would let zoom enlarge the desktop again (follow-up to 1).

### Decisions for the owner

Where `design.md` and antislop disagree. Each stays as it is unless decided otherwise.

| # | `design.md` says | Rule | Audit's advice |
| --- | --- | --- | --- |
| A | Arrow cursor and no hover states on buttons, as in 1995. | R-39 wants a pointer cursor and hover states. | Keep. |
| B | Grey out period controls that do nothing yet. | R-26 wants them removed or labelled "Coming soon". | Keep. |
| C | The Chart Room splash and "Indexing C:\Books..." bar are for show. | R-38: the bar reports work that is not happening. | Owner's call. Dropping the bar also removes a wait on a new device. |

### Not tested by the audit

- GitHub connect, sync and the save-failed box.
- Wikipedia fetch and Amazon bookmarklet delivery.
- Translating and downloading a parrot.
- Drag and drop between windows, screen readers, Firefox and Safari.

## From the owner

- **Publications** (2027-01-02). A book can only hold ebooks, so an edition that exists without one, such as an English translation sold only in print, cannot be recorded. Never translated and translated without an ebook look the same, though only the second is worth checking again. To decide first: whether it is its own list on the book or a new state of an ebook, and which fields it has (language, title, publisher, year, link).
- **Checking links** (2027-01-02). A browser page cannot tell whether a link to another site still works. It would take a scheduled job on GitHub.
- **Not wanted:** sounds.
