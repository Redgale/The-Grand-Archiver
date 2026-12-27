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
    grand-archiver serve game.html
    grand-archiver --help

To make a file smaller, leave kinds of files out, under **More options** in the app or with `--skip images,video,audio,fonts,styles,text`. Images are replaced by blank ones of the same size and sounds by silence, so that layouts and games hold together. `text` means JSON, XML, plain text and subtitles, which many games need; the words on the page always stay. Files written into the page or a style sheet itself (`data:` addresses, inline styles) stay too. With `--live`, what was left out is loaded from the internet.

Files are in the archive as raw bytes, which a web page can hold if it is in the windows-1252 encoding; that saves a quarter against base64. Don't edit or paste such a file as text. `--base64` makes one that survives that.

`--compress smaller` or `smallest` (also in the app) packs scripts, pages, styles, data and WebAssembly with [Vellum](https://github.com/Redgale/Vellum), a compressor made for this. Images, sound and video are compressed already and stay as they are. Such an archive has to unpack itself, which takes from a second to a minute the first time; the browser then keeps the outcome, and the next time is quick.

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

## Limits

- Anything a server has to do: search, logins, multiplayer, video streams such as YouTube's.
- Files that never loaded and that no saved file names. Record by hand to get them.
- Games that check their own code for changes refuse to run (Cryzen.io is one). That is left as it is.
- Archives hold the whole site in memory, so very large ones open slowly.

Archives are for your own use. What is in them still belongs to whoever made it.

## Build

    ./build.sh            # build/grand-archiver
    ./build.sh windows    # build/grand-archiver.exe, needs Docker
    ./build.sh all

The program is written in Rattle. The first build downloads a pinned compiler and checks its hash. The Windows compiler only runs on Windows, so from Linux it runs under Wine in a container. Builds use `--unproved`: overflow and bounds are checked while running, but nothing is formally proved.

## Test

    cd tests && npm install
    node basic.mjs      # 49 checks, live page against archive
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
| `src/scrape.rt` | finds files that others name |
| `src/js.rt`, `src/html.rt` | rewrite and minify |
| `src/skip.rt` | leaves out kinds of files, with stand-ins |
| `src/vellum.rt`, `src/vellum/` | the compressor, taken from its own repository by `tools/sync-vellum.py` |
| `src/bundle.rt` | writes the archive |
| `src/gui.rt`, `src/ui/` | the app's window |
| `src/runtime/runtime.js` | the network, addresses and storage inside an archive |
| `src/runtime/threads.js` | imaginary threads |
