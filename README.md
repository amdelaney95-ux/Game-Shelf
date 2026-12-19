# Game Shelf

[Open Game Shelf](https://amdelaney95-ux.github.io/Game-Shelf/) to play. Use the browser’s Install or Add to Home Screen option to put the shelf on a tablet. Tap a picture to play and **Games** to return. Hearts save favorites on this device.

## Add a game

1. Publish a web build in its own GitHub Pages repository under `amdelaney95-ux`. Check that the game's home screen works at the repository's Pages address. Use relative links for assets and an index.html at the site root.
2. [Edit games.json](https://github.com/amdelaney95-ux/Game-Shelf/edit/main/games.json) in this repository. Paste a line like this immediately after the opening square bracket, including the comma at the end.

   ```text
   { "repo": "My-New-Game", "title": "My New Game", "skill": "Shapes", "cover": "icons/icon-512.png" },
   ```

3. Use the exact repository name, including capitalization. The optional cover path is relative to that game's site. Without it the shelf looks for `icon-512.png` and falls back to the controller picture. The optional art number selects one of the original painted covers.
4. Commit to main. Once Pages deploys, the updated list reaches connected launchers on their next check. The cloud button checks immediately. A malformed list leaves the last valid one on devices that have it.

## Update a game

Publish the replacement web build in the same game repository. The shelf loads that address on each launch. Keep the game's own service worker scoped to its directory, use network-first navigation and version changed assets. Never clear another project's caches or storage. An active game will keep running until the player leaves.

## What gets saved

Game Shelf checks for new titles at startup, on reconnect, when the shelf resumes and every minute while it is in view. It does not run in the background after it closes. Games load on demand. Visit each one online before playing offline and allow any downloads to finish. Offline support depends on the game and the browser retaining its saved files.

Favorites and the last valid list stay in local storage. Game Shelf has no sign-in or analytics. Games on this same host share a web origin. Only list trusted games. Avoid putting private files, keys or player data in this public repository.

To change the launcher itself, update the files and increment the shell cache name in sw.js. A catalog change alone needs no cache change.
