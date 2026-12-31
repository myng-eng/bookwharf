# Bookwharf design

A catalog in the style of a mid-1990s computer maker's website: a black page frame, flat tinted colour blocks, heavy capital headings, square corners, no soft shadows or gradients. The values live in `src/styles.css`; this file says what they are for.

## Colour

| Use | Value |
| --- | --- |
| Uncharted | `#a5b8c0` |
| Landlocked | `#e6915d` |
| In harbor | `#c0d4a7` |
| Sailed | `#8c9ae0` |
| Everything that is not an availability (sage) | `#b3bd95` |
| Page frame and banner | `#000000` |
| Add button | `#fcc20f` |
| First-run panel and invalid fields only (red) | `#e91d2a` |

In the Books list a tint means one thing: a book's availability. Text on a tint is always black. The dark theme swaps canvas and ink and keeps the tints.

## Type

- **Headings:** Arial Black, capitals.
- **Controls, labels and card titles:** Helvetica Bold.
- **Reading text:** Times New Roman.

All are system fonts, with CJK fallbacks. No web fonts.

## Layout

- The page sits inside an 8px black frame (4px up to 768px, 2px up to 480px).
- Below 1024px the content is at most 760px wide. From 1024px the frame fills the window, with the sidebar beside the page; a form section's name gets a 272px column.
- Touch targets are at least 44px high. The A to Z rail is the exception, at 24 by 20px a letter.

## Components

**Sidebar.** Black, part of the frame: the name, Add book (yellow) and Bulk add, then Books by availability, Awards, Languages, and Settings at the foot. Each row shows its count; the current one has a yellow edge. It folds to a strip of icons and counts under a "B", remembered on the device. Below 1024px it is a drawer opened from a bar at the top. The layout follows BookOrbit's; the code is our own.

**List head and toolbar.** A sage icon, the list's name as a menu, and the count. Under it one bar on one line: search ("/" jumps to it), group, sort and direction, Filters, Original or Latin, and for books the view and cover settings. As room runs out the search shrinks, Original or Latin becomes one toggle and Filters an icon; only a phone takes more than one line. Books can be grouped by status (the default), award year, language or author, or not at all. Ungrouped, the bar stays at the top, and sorted by title more than 20 books get an A to Z rail.

**List divider.** One tinted row over each group of books or awards: a fold arrow (▾ open, ▸ shut), the name, and the count at the right end. No description. The whole row folds the list and stays at the top while that list scrolls. An empty section is the row alone, with no arrow.

**Book views.** Three: detail cards, a cover grid, and a list with one row per book (flag, title, author, status tag).

**Book card.** A header tinted by availability holding the title and, faded and smaller, the author, with the original language's flag to their left. Then a black rule and a white body: one line per ebook (language, then its status tag), and where the book was found, under a rule, one source per line.

**Cover tile.** The cover, or a plain tile in the availability tint, closed by a 6px rule in the tint. The flag and an award medal are two circles side by side in the top left, the one exception to square corners: the medal is dark, gold for a winner, and a plain outline when no result is recorded. Title and author sit on a dark band over the foot of the cover, or under it, as chosen in the display settings.

**Missing Latin name.** In the Latin view a record shows its original name, with an amber "!" on the card’s corner or at the top right of the info screen. A click says what is missing and links to the form.

**Latin name picker.** In the form, when a title or author is not in Latin script and has two or more Latin alternatives, each of those has a radio-style button, with “Shown in Latin view” under the chosen one. Choosing one moves it to the top of the list.\n\n**Award result.** On the info screen an award reads label, name, year, then any sub prize. The label is a soft fill with no border, holding a black medal and the word. On a card the label is the medal alone, with the word on hover and for screen readers. The medal is a black rosette with a cut-out star and three glints for Winner, half filled for Shortlisted, empty for Longlisted.

**Award card.** White throughout: flag, name and book count, then one row of status labels. An award with no books is the title row alone.

**Info screen.** The title block is laid out like the card: flag on the left, then the name, other names after a small "Also titled" label, and for a book the author. Lists of names are separated by commas. A book's block is tinted by availability, with no status written. An award's block is white with the book count at the right, over the same status labels as its card. Ebook links name their language, with the status at the right in the same tinted tag an award uses for its books. The date added is one small line at the end. An award lists its books two lines each, with the status at the right.

**Record window.** Adding, editing and reading open a window over the list, at most 896px wide and 90% of the screen high, with the black frame as its border. The frame's top is a title bar naming the kind of record, with raised grey full screen and close buttons. It and the header under it stay in view. It can go full screen, and always fills the screen at 640px and below. Closing (×, Escape, a click outside or Back) returns to the previous screen. Edits save as they are typed. Closing Add book or Add award is the same as Cancel: it asks before discarding anything entered. A new entry stays as a draft only through a reload or a closed tab. The book form's order is Found via, Book, Ebooks, Notes, with no explanations under the headings. Ebooks asks "Has an ebook?", Yes or No, with neither picked until something is known. While a new book's title matches one in the catalog, a yellow note under Title links to that book; it warns and never blocks. Notes stay behind "+ Notes" until a book has some, and "Cover link" behind "+ Cover".

**Add from Amazon.** Settings holds a bookmarklet, set up once per browser. Clicked on an Amazon book page, it opens Add book filled with title, author, language, description and, on a Kindle page, an ebook. A pale green note over the form shows the cover and edition. If the title is already in the catalog, it links there and offers to add the ebook (or, from a print page, the details) to that book, after a review screen: each field that differs offers Yours or Amazon (yours by default, Amazon where yours is empty), with "Keep all mine" and "Use all from Amazon"; a title or author not picked can be kept as an alt; the ebook shows its details and status and can be left out. Back saves nothing. An unfinished draft is only replaced after asking. A tab the bookmarklet opened then offers, once, to close itself: after Save, Confirm or discarding. It waits for a save on its way to GitHub. Tabs you opened yourself never ask.

**Settings.** Three tabs, each with its own address: General, Import and Data. Theme and auto-translate are saved as they change and follow you across devices through `settings.json`; the token and language models stay on the device.

**Translate.** An Amazon import in a language other than English offers "Translate to English", on Add book and on the review screen, in browsers with a built-in translator. Settings has "Auto-translate imports" (off by default, per browser), which translates without a click when the language model is ready, and lists the catalog's languages with their model status and a Download button. Keep translation wording short, with no explanations. Each title, author and description then becomes a set of boxes with Main (one) and Alt (any number; one for a description). Changing Main keeps the old one as Alt. A description's other version shows in the Latin view when it is the Latin one, with a link to switch.

**Description.** Under Language in the form. On the book info screen it comes first, cut to four lines with "More". The shelf leaves it out.

**Cover.** The book info screen shows the cover left of the title, with the language flag flush in its bottom right corner. It comes from the cover link (an image address or an Amazon page), otherwise from the first Amazon ebook link with a product code. The form shows the cover and its link box whenever there is a cover, saying where it came from; "+ Cover" appears only when there is none. With no image the flag sits where it did, with no placeholder. Short share links carry no code, and the form says so.
