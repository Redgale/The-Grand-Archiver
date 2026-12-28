# The Grand Archiver

Turns a web page, a path or a whole site into one HTML file that works without the internet. Double-click the file and it runs.

It opens the site in a real browser, records every file that loads, looks through those for more, and packs it all, minified and compressed, into the page. A small runtime in the file then answers the site's requests from what was saved. Games run, including WebAssembly ones.

## Use

Run `grand-archiver` (Linux) or `grand-archiver.exe` (Windows) for the app. It needs Chrome, Chromium, Edge or Brave, and on a computer without one it offers to download Chromium. Finished files go to `Grand Archiver` in your home folder.

- **The archiver opens it**: loads the page, scrolls through and presses play. Good for most sites.
- **You open it**: use the site in a window yourself, and whatever loads is kept. Use this when a game loads levels as you reach them, starts only after an advert, or needs you to sign in.

From a terminal:

    grand-archiver https://example.com/docs/ --scope path --pages 200 -o docs.html
    grand-archiver https://poki.com/en/g/drive-mad
    grand-archiver https://poki.com/en/g/drive-mad --game --keep fullscreen
    grand-archiver serve game.html
    grand-archiver --help

### Only the game

**Only the game** in the app, or `--game`, keeps the frame a game runs in and lets it fill the window. The page's layout, text, pictures, videos and styles don't show, and its files are left out. Drive Mad on Poki goes from 14.3 MB to 4.5 MB that way, or to 3.8 MB without the page's code.

- Many portals hold a conversation with their game, which won't start without it. The archiver notices, and then keeps the page's code, out of sight. Words that are written into that code or into the page's markup are then still in the file, though never shown.
- **Code unrelated to the game**, under **Leave out** (`--no-page-code`), removes that code as well. A small script then gives the game the answers that the page gave while it was recorded. Temple Run 2, Drive Mad, Level Devil and Ragdoll Archers start that way; a game that wants to hear something new from its page may not. Buttons that you keep need the page's code, so with those it stays.
- If the page draws the game itself, without a frame, the box around the game comes along at its own size, with the score or buttons in it.
- If no game is found, or the page is nothing but the game, everything is kept, and the log says so. Games made of plain page elements, without a frame or a canvas, aren't recognised.

### A folder instead of one file

**What you get** in the app has three choices:

- **One HTML file**, as described above.
- **HTML and a folder** (`--folder`): a small `game.html`, and `game_files` beside it with everything else under its own name. The page reads each file only when the site asks for it, so this suits whole sites and games of gigabytes. Large files go straight to the disk while recording, too.
- **Just the files** (`--files`): a folder with the site's files as the server sent them, sorted by address. There is no page to open them with. It goes well with **Let me choose the files**.

A browser doesn't let a page look into folders by itself. The first time, press **Choose the folder** and pick `game_files`, or drop it on the page. Chrome, Edge and other Chromium browsers remember it, and at most ask again whether the page may see it. Browsers without that feature, such as Firefox, need the folder picked again each time a page is opened, also when following a link in the archive.

Keep the two together when you move them, and keep the folder's name. The files in it can be changed. They aren't compressed, so `--compress` does nothing here. `grand-archiver repack game.html --folder -o big.html` turns a single file into this kind, and without `--folder` it goes the other way.

An existing folder is only ever replaced if it belongs to an archive, by `--folder` with the same name. Otherwise a folder that isn't empty is left alone.

### Looking for everything

A server only sends what it is asked for by name, and has no list to give. So normally an archive has what the site loaded while it was recorded, and what its scripts and pages name. **Look for everything** in the app, or `--everything`, goes further to find what would only load later, such as other levels, scenes, sounds or pages of a gallery:

- **It counts on.** From `level3.json`, `area_007.png` or `world2/stage5.json` it tries the numbers around it until there are no more.
- **It reads lists**: JSON, atlases, maps, models, Unity's Addressables catalogue, lists for offline use, and the words in a script that it makes names from, also if they are in another file.
- **It reads compiled programs**: names in WebAssembly, in packs of data, and in the memory of the running game, where they are readable even if the files came compressed.
- **It has the site load the rest itself**, for Cocos Creator, Phaser, PlayCanvas, Pixi, RPG Maker, Howler, webpack and Next.js.

It takes longer, asks the server for more, and can make the archive much larger. When a server says it has had too much, the archiver pauses. It can't find what a server makes up on the spot, only gives to those who are signed in or have finished the level before, or keeps under random names that no file mentions. For those, choose **You** and play that far.

### Choosing the files

Tick **Let me choose the files**, and once the site has loaded, the app lists everything that was found, with a tick, a preview, the kind and the size of each. The kinds at the top tick or untick all of theirs, shift and a click does a range, and the search narrows the list. What you chose to leave out starts unticked, so you can leave out all images and tick the two you want.

Together with **Only the game**, the list also has the buttons of the page. Tick one, such as a full-screen button, and it shows below the game, looking and working as it did. Ticking a picture of the page does the same for whatever shows it.

From a terminal, `--keep TEXT` keeps files with that in their address, or such buttons by their name, and `--drop TEXT` leaves files out.

### Choosing the parts of a site

Before it archives more than one page, the app looks at what the site is made of and lists its subdomains and folders, with how many pages it found in each. Untick what you don't want, such as a wiki, a blog or other languages. You can also change the most pages there.

It finds pages in sitemaps and in links, and looks at a few pages of each folder, for at most about a minute. **That’s enough** ends that sooner. What it missed counts to the line for the rest of its host. Pictures and other files that a page uses are saved in any case, also from a host that you unticked. If **Let me choose the parts** is off, it follows every link right away, as the command does.

From a terminal, `grand-archiver scan URL` prints the list. Leave parts out with `--exclude //wiki.example.com/` or `--exclude example.com/blog`.

If you know what you want, choose **Only what I list** instead and type the folders and subdomains, one on each line: `/games`, `wiki.example.com`, `example.com/blog`, or `*.example.com` for all subdomains. The app first looks for their pages in the same way. Links to anything else aren't followed. The address itself is always archived, as the page to begin with. From a terminal, that is `--only /games --only wiki.example.com`.

### Leaving out kinds of files

To make a file smaller, leave kinds of files out, under **More options** in the app or with `--skip images,video,audio,fonts,styles,text`. Images are replaced by blank ones of the same size and sounds by silence, so that layouts and games hold together. `text` means JSON, XML, plain text and subtitles, which many games need; the words on the page always stay. Files written into the page or a style sheet itself (`data:` addresses, inline styles) stay too. With `--live`, what was left out is loaded from the internet.

Files are in the archive as raw bytes, which a web page can hold if it is in the windows-1252 encoding; that saves a quarter against base64. Don't edit or paste such a file as text. `--base64` makes one that survives that.

`--compress smaller` or `smallest` (also in the app) packs scripts, pages, styles, data and WebAssembly with [Vellum](https://github.com/Redgale/Vellum), a compressor made for this. Images, sound and video are compressed already and stay as they are. Such an archive has to unpack itself, the first time, and the browser keeps the outcome. As an example, the Poki page of Temple Run 2, on a laptop with 8 cores:

| `--compress` | Size | Time to pack | First opening | After that |
|---|--:|--:|--:|--:|
| `normal` | 16.5 MB | 1 s | 1 s | 1 s |
| `smaller` | 14.4 MB | 15 s | 17 s | 0.7 s |
| `smallest` | 14.0 MB | 54 s | 64 s | 0.7 s |

Most of that page is images and sound. The more of a site is code and text, the more it gains.

More that the app and the command can do:

- Several addresses at once, an archive for each: one on each line in the app, or `grand-archiver URL URL... -o FOLDER`.
- `grand-archiver repack FILE --compress smallest` writes an archive anew without visiting the site; **Make smaller** in the app's list does the same.
- `grand-archiver extract FILE FOLDER` takes the files out. Scripts are as the archive runs them, with its changes in them.
- `--exclude /login` leaves out links with that in them, when several pages are archived.
- `--keep-profile` (**Stay signed in**) keeps the browser's cookies between archives. Sign in once with `--manual`. Such an archive shows what your account sees to whoever opens it.

## What an archive does

- It makes no requests. The file has a content policy that blocks the network, unless you choose `--live`.
- Links to pages that were saved work. Links to anything else do nothing, unless you choose `--links`.
- Scripts see the site's original address, so code that checks where it runs behaves as it did.
- Adverts and trackers mostly fail quietly, since their servers can't be reached.
- If you signed in while recording, the file contains what you saw. Think before you share it.

## Imaginary threads

A file can't have `SharedArrayBuffer`. For sites that need it, the archive runs each worker on the page's own thread, one at a time, sharing memory by reference. Where a thread would block, its WebAssembly is patched to let others run, or to sleep until it is woken.

This works for Emscripten's pthreads (tested with mutexes, condition variables, timed waits and joins) and plain shared-memory workers. It isn't faster than one thread, because it is one. It does not work for Rust's rayon, whose callers block on threads that sleep. The archive says so instead of freezing.

For those, and for full speed, choose **Open with real threads** in the app, or `grand-archiver serve FILE`. That serves the file from your own computer with the headers browsers ask for.

## Sites it was tried on

In December 2026 these opened from the file with the network off and did their main thing: Temple Run 2, Level Devil and Drive Mad on Poki, Paper Minecraft on Scratch, Watris on WASM-4, 2048, Pyodide's Python console, VS Code for the web, tldraw, Excalidraw, Squoosh, Desmos, GeoGebra, the Babylon.js playground, three.js and WebGL demos, Svelte's tutorial with its compiler, OpenStreetMap at one place, a 19-second YouTube video, and articles, shops, news and documentation from Wikipedia, GitHub, Stack Overflow, MDN, the BBC and others. "Opened" means that a person or a script looked at the page; no game was played to its end.

These didn't work by themselves:

- Newgrounds shows the archiver a check for robots. Use `--manual` and pass it yourself.
- js-dos and the Godot editor fetch their engine only after a click. Use `--manual` and start them once.
- Games against other people, such as Bloxd.io, need their server.

## Limits

- Anything a server has to do: search, logins, multiplayer. Of a streamed video, as on YouTube, only what loaded is kept, which can be all of a short clip but not of a long one.
- Files that never loaded and that no saved file names. Record by hand to get them.
- Scripts that read their own text, as many protected games do (Crossy Road is one), are shown it as the site sent it. Some still notice that something was changed and refuse to run (Cryzen.io is one). That is left as it is.
- An archive in one file is held in memory as a whole, so very large ones open slowly. Use a folder for those.
- With a folder, a game that loads a file of gigabytes in one go still needs the memory for it, as it does online.

Archives are for your own use. What is in them still belongs to whoever made it.

## Build

    ./build.sh            # build/grand-archiver
    ./build.sh windows    # build/grand-archiver.exe, needs Docker
    ./build.sh all

The program is written in Rattle. The first build downloads a pinned compiler and checks its hash. The Windows compiler only runs on Windows, so from Linux it runs under Wine in a container. Builds use `--unproved`: overflow and bounds are checked while running, but nothing is formally proved.

## Test

    cd tests && npm install
    node basic.mjs      # 49 checks, live page against archive
    node game.mjs       # only the game, choosing files
    node folder.mjs     # an HTML file with a folder, only the files; HUGE=3 adds a file of 3 GB
    node everything.mjs # --everything, with files hidden in many ways
    node source.mjs     # scripts that read their own text, and pictures in other sizes
    node parts.mjs      # what a site is made of, and leaving parts of it out
    node closing.mjs    # no browser stays behind when the app ends
    node names.mjs      # files whose names a script puts together
    node threads.mjs    # pthread programs from a file
    node modes.mjs      # scopes, snapshot, links, workers, serving, Firefox
    node skip.mjs       # leaving out kinds of files
    node compress.mjs   # Vellum, repack, extract
    node several.mjs    # several addresses, --exclude, --keep-profile
    node bytes.mjs      # files as raw bytes, under several encodings
    node gui.mjs        # the app's window
    node js-corpus.mjs FILE.js...            # rewritten scripts keep their meaning
    RUNTIME=1 node js-corpus.mjs FILE.js...  # the same for the runtime's rewriter

These need a Chromium from Playwright. `modes.mjs` also tests Firefox if Playwright has one.

## Where things are

| File | What it does |
| --- | --- |
| `src/capture.rt` | drives the browser and records |
| `src/scan.rt` | sorts a site's pages into parts to choose from |
| `src/scrape.rt` | finds files that others name |
| `src/deep.rt`, `src/ask.js`, `src/memory.js` | look for everything |
| `src/js.rt`, `src/html.rt` | rewrite and minify |
| `src/skip.rt` | leaves out kinds of files, with stand-ins |
| `src/choose.rt`, `src/game.js` | the list of files, and finding a page's game |
| `src/vellum.rt`, `src/vellum/` | the compressor, taken from its own repository by `tools/sync-vellum.py` |
| `src/bundle.rt` | writes the archive |
| `src/gui.rt`, `src/ui/` | the app's window |
| `src/runtime/runtime.js` | the network, addresses and storage inside an archive |
| `src/runtime/threads.js` | imaginary threads |

## License

MIT, see [LICENSE](LICENSE). That covers this program, and the small runtime it puts into each archive. The sites and games inside an archive still belong to whoever made them.
