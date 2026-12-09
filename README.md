# Reel Diary

A personal film tracker: newest trailers, a want-to-see list and diary with star ratings, UK where-to-watch (streaming, rent, buy), UK cinema showtime links, and a month-by-month UK release calendar you can export to your own calendar.

## Get started (about 5 minutes)

1. Make a free account at https://www.themoviedb.org/signup
2. Go to https://www.themoviedb.org/settings/api, request a key (choose personal use), and copy the **API Read Access Token**.
3. Open `index.html` in Chrome, Safari or Firefox, paste the token and your town, and press Start.
4. In **Settings**, tick the streaming services you pay for. Films on those services then show a green "On ..." tag.

## Playing trailers inside the app

If you just double-click `index.html`, trailers open on YouTube in a new tab (YouTube won't play inside a page opened as a file). To play them inside the app, serve the folder locally. On a Mac, open Terminal and run:

```
cd ~/path/to/reel-diary
python3 -m http.server 8000
```

Then visit http://localhost:8000 and bookmark it. Note: your list is saved per address, so pick one way of opening it and stick with it (or use Settings > Back up my list, then Restore).

## Good to know

- Your list and diary live in this browser only. Use **Settings > Back up my list** now and then.
- **Showtimes**: there's no free public UK showtimes feed, so the app shows which films are in UK cinemas and links straight to a showtimes search for your town plus your favourite cinemas' sites (editable in Settings).
- "In cinemas" is an estimate: a UK cinema release within the last 12 weeks that hasn't gone digital yet.
- Data from TMDB; where-to-watch data from JustWatch via TMDB.
