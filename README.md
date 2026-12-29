# Postmarked

Spin a globe, pick a postcard from that country, write a letter on it and send it as a link. Whoever opens the link turns over the envelope, breaks the wax seal and unfolds the letter.

It is a plain static site: no build step, no server and no database. The whole letter is packed into the part of the link after `#`, so anyone who has the link can read the letter.

A letter can carry a song too: paste a Spotify or YouTube link and the reader gets that service's own player. Only the song's id goes in the link, so no API key is needed.

## Run it

```
python3 -m http.server
```

Then open http://localhost:8000. Opening `index.html` straight from disk won't load the map.

## Host it

Upload the folder to any static host. On Vercel, import this repository, choose the framework preset "Other" and leave the build settings empty. It needs no API keys or environment variables.

## Add a country

1. Put the picture in a folder as `name.jpg`.
2. Add an entry to `tools/cards.json`. Copy an existing one: `at` is `[longitude, latitude]`, `map` is the country's name in `vendor/countries.json`, and `src` is the picture's file name.
3. Run `python3 tools/build_letters.py path/to/folder` (needs Pillow). It works from every original in `cards.json`, so to add just one card, put the finished picture in `img/<key>.jpg` and run the script without a folder.

Don't rename a card's `key` once letters have been sent, because their links refer to it.

## Files

| File | What it does |
|---|---|
| `app.js` | Screens, links and the envelope |
| `globe.js` | The globe |
| `letters.js` | The cards (generated) |
| `style.css` | All styling |
| `CREDITS.md` | Where the pictures came from |

Made by [Mrithula Vijay](https://www.linkedin.com/in/mrithulavijay).
