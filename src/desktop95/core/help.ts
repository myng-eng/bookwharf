// The text of Help, and finding a topic by the words in it.
import { fold } from './model'

export interface Topic { id: string; title: string; text: string[] }

export const TOPICS: Topic[] = [
  { id: 'what', title: 'What Bookwharf is', text: [
    'Bookwharf is your own catalog of books, shown as a desktop. Each book is a file, and you open programs to add, find and translate.',
    'Your catalog is kept in this browser. Connect to GitHub to keep a copy there too.',
  ] },
  { id: 'words', title: 'Words Bookwharf uses', text: [
    '.tre file: a book.',
    '.bty file: a book award.',
    'Ship: an ebook of a book, named by its language.',
    "Intel: why a book is in the catalog. Bounty List is an award, Tavern Rumour is something you heard or read, Captain's Hunch is your own reason.",
    "Captain's Log: your notes on a book.",
    'Crate: details about one book, waiting in the Chart Room until you unpack or discard them.',
    'Deck: the books open in the Chart Room.',
    "Davy Jones' Locker: where deleted files go.",
  ] },
  { id: 'treasure', title: 'Treasure and ship status', text: [
    'Treasure says how close you are to having a book:',
    'Uncharted: you have not checked for an ebook.',
    'No Ship: there is no ebook, or every one of them evaded.',
    'Ship Sighted: at least one ebook is published.',
    'Treasure Home: you have a copy.',
    'Each ship is Evaded (not available), Sighted (published) or Captured (you have it).',
  ] },
  { id: 'add', title: 'Adding a book', text: [
    '1. Double-click Chart Room on the desktop. The first time on a device, it asks for your home folder.',
    '2. Choose File, then New Book.',
    '3. Fill in what you know. A book needs a title.',
    '4. Press Ctrl+S or click Save. Nothing changes until you save.',
    'Carrier Gull can fill in a book from an Amazon page, and Dragnet can add a whole list.',
  ] },
  { id: 'chart', title: 'The Chart Room', text: [
    'The Chart Room is where you read and edit books. Double-click a .tre file to open it there.',
    'A book has four parts: Intel, Book, Ships and Captain\'s Log. Work Left lists what is still missing; click an item to go to it.',
    'Home shows how finished every book is. Deck holds the open books. Crates holds what has arrived and is not yet unpacked.',
  ] },
  { id: 'intel', title: 'Adding Intel to several books', text: [
    '1. Select the .tre files. Ctrl or Command click adds one; Shift click takes a run.',
    '2. Right-click and choose Add Intel.',
    'Books that already have that Intel are left as they are.',
  ] },
  { id: 'awards', title: 'Awards', text: [
    'Open the Awards folder and double-click a .bty file to see the award and the books with Intel from it.',
    'On the Books tab, double-click a book to open it in the Chart Room. The sheet only reads.',
  ] },
  { id: 'gull', title: 'Carrier Gull and its bookmark', text: [
    'Carrier Gull brings a book page from Amazon into the Chart Room.',
    '1. Open Carrier Gull. The first time, a wizard helps you add its bookmark to your browser.',
    '2. Open a book page on Amazon and click the bookmark, Send to Gull (Amazon).',
    '3. In the Chart Room, open Crates, choose which book it is for, and click Unpack on Deck. Then save.',
    'Unpacking replaces nothing: empty fields are filled, and different values are offered to you.',
    'To get the bookmark again, open Carrier Gull and click Get Bookmark.',
  ] },
  { id: 'dragnet', title: 'Dragnet: adding a list', text: [
    'Dragnet reads a list of books from a Wikipedia page or from tables you paste.',
    'Give it the page, choose the tables and columns, check the rows, then click Finish. It sends one crate to the Chart Room.',
    'Unpack the crate to add every book at once. Books you already have only get the Intel entry.',
  ] },
  { id: 'polly', title: 'Pollyglot: translating', text: [
    'Open Pollyglot, type or paste text and click Translate.',
    'Or right-click text or a field and choose Pollyglot, then To English or To Vietnamese.',
    'Check Translate on hover to translate whatever the mouse rests on.',
    'On the Flock tab, adopting a parrot downloads its language. Translation needs a recent Chrome on a computer.',
  ] },
  { id: 'find', title: 'Finding books', text: [
    'Press F3, or choose Start, Find, Files or Folders. Type part of a title or author; accents do not matter.',
    'Choose Start, Run and type a title to open one book.',
    'Start, Documents lists the last books you opened or saved on this device.',
  ] },
  { id: 'hull', title: 'Hull Inspection: checking the catalog', text: [
    'Choose Start, Programs, Hull Inspection, then Start. It lists books recorded twice, missing details, badly written links and Intel without its award.',
    'It changes nothing. Double-click a line to open the book and put it right yourself.',
    'It cannot tell whether a link still works.',
  ] },
  { id: 'ledger', title: "Ship's Ledger: what to hunt next", text: [
    "Double-click Ship's Ledger on the desktop. Next Hunt lists the award books you do not have yet, those with a ship sighted first.",
    'Totals counts your books by treasure, language and award.',
  ] },
  { id: 'delete', title: 'Deleting and restoring', text: [
    "Select a .tre file and press Delete. It goes to Davy Jones' Locker.",
    "To get it back, open Davy Jones' Locker and double-click the file.",
  ] },
  { id: 'github', title: 'Saving to GitHub', text: [
    'Choose Start, Settings, Control Panel, Network. Enter your data repository (it must be private) and an access token, then click OK.',
    'Use a fine-grained token limited to that repository, with Contents set to Read and write.',
    'After that, changes are saved by themselves a few seconds after you make them.',
  ] },
  { id: 'disk', title: 'The disk by the clock', text: [
    'The floppy disk in the taskbar shows whether your changes are saved. Rest the mouse on it to read the state.',
    'Click it to open Network, where Sync Now saves at once.',
  ] },
  { id: 'backup', title: 'Backing up', text: [
    'Choose Start, Settings, Control Panel, Backup, then Save Backup. One file with every book and award is downloaded.',
    'Restore, in the same window, only adds what is missing. It does not overwrite what you have.',
  ] },
  { id: 'windows', title: 'Windows and the taskbar', text: [
    'Drag a title bar to move a window, or double-click it to maximize.',
    'Click a button on the taskbar to bring its window forward or minimize it.',
    'Right-click the taskbar to cascade, tile or minimize windows.',
  ] },
  { id: 'colours', title: 'Changing the colours', text: [
    'Right-click the desktop and choose Properties, or choose Start, Settings, Control Panel, Display. Pick a scheme, then OK.',
    'It changes this device only.',
  ] },
  { id: 'keys', title: 'Keyboard shortcuts', text: [
    'F1: Help. F3: Find. Ctrl+Esc: Start menu.',
    'Ctrl+S: save the book in the Chart Room.',
    'In a folder: arrows move, Shift and arrows select a run, Ctrl+A selects all, Enter opens, Backspace goes up, Delete deletes, Alt+Enter shows properties.',
    'Escape closes a property sheet or message box.',
    'With a title bar focused, arrows move the window and Shift with arrows resizes it.',
  ] },
]

/** The books of the Contents tab, and the topics inside each. */
export const CONTENTS: { id: string; title: string; topics: string[] }[] = [
  { id: 'start', title: 'Getting started', topics: ['what', 'words', 'treasure', 'windows', 'colours', 'keys'] },
  { id: 'books', title: 'Books and awards', topics: ['add', 'chart', 'intel', 'find', 'awards', 'hull', 'ledger', 'delete'] },
  { id: 'import', title: 'Importing and translating', topics: ['gull', 'dragnet', 'polly'] },
  { id: 'safe', title: 'Keeping your catalog safe', topics: ['github', 'disk', 'backup'] },
]

export const topicOf = (id: string) => TOPICS.find((t) => t.id === id)

/** Topics that hold every word, in the title or the text. Those with the words in the title come first. */
export function searchTopics(query: string): Topic[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  const has = (text: string) => words.every((w) => fold(text).includes(w))
  return TOPICS.filter((t) => has([t.title, ...t.text].join(' ')))
    .sort((a, b) => Number(has(b.title)) - Number(has(a.title)) || a.title.localeCompare(b.title))
}

/** The Welcome window's "Did you know..." lines, shown one per visit. */
export const TIPS = [
  'You can drag a .tre file onto the Chart Room to open it.',
  'Press F3 to find a book by any part of its title or author. Accents do not matter.',
  'Right-click several .tre files and choose Add Intel to tag them all at once.',
  'Dragnet can add a whole award list from a Wikipedia page.',
  'Carrier Gull can fill in a book from its Amazon page with one click of a bookmark.',
  "A deleted book waits in Davy Jones' Locker. Double-click it there to restore it.",
  'The floppy disk by the clock shows whether your changes are saved.',
  'Right-click foreign text and choose Pollyglot to translate it.',
]

/** Whether the Welcome window opens by itself. Only with an empty catalog, so nobody at work is interrupted. */
export const greets = (d: { books: number; connected: boolean; seen: boolean; wanted: boolean }) =>
  d.books === 0 && d.wanted && (!d.connected || !d.seen)
