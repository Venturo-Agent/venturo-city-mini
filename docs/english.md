# Venturo City Mini

Three toy-scale rooms, a traveler and a small animal friend. Find nine objects, read their stories and print a postcard with all three stamps. The browser game is self-contained, including Three.js and the fallback artwork.

[Get the offline game](https://github.com/Venturo-Agent/venturo-city-mini/releases/download/v1.0.3/venturo-mini.html) · [Muse package](https://github.com/Venturo-Agent/venturo-city-mini/releases/download/v1.0.3/venturo-mini-muse.zip) · [Game entry point](../src/game.mjs)

## Ask your Muse

> Please install Venturo City Mini from https://github.com/Venturo-Agent/venturo-city-mini following SKILL.md. Create one private Space, add it to my Muse sidebar if possible and return its private link. Keep any existing Spaces intact. Do not publish or invite anyone.

You can also give Muse the release ZIP and the same request. Keep the system's usual confirmation steps. This project uses a community-documented Space interface. Automated tests use the real game plus simulated identities and events. Check the build, the permissions and the result on your own devices.

## Play

The game interface and short stories are in Traditional Chinese. The tabs are Pine Lodge, Corner Café and Book Studio from left to right. Click gold pins to collect objects, or touch the floor to walk. Use the bottom left panel to read clues. Change outfits, wave, switch views and take pictures along the bottom. The controls at the top right switch the time of day, invite a local practice visitor or open your backpack. Keyboard shortcuts include 1–3 for rooms, WASD to walk, C for costumes, V for the view and P for a picture.

The browser demo uses BroadcastChannel to practice with a second tab in the same browser. For remote friends, the Space owner privately invites a Muse connection with **Can use**. Both people open the same room and select the two-person icon and 一起玩. A **Can view** guest can watch the shared hunt. Only the owner can restart a shared round. [Meta sharing guide](https://www.meta.com/help/superintelligence/2074655449783957/)

The Space checks access through a signed action even when Muse cannot provide a roster. If you see 名單暫缺, open the two-person menu and select 更新進度 to refresh the shared collection. The game hides attendance until a roster becomes available.

Version 1.0.3 reads the current Muse roster when room changes produce no new presence event. To update a stock 1.0.2 Space, verify the package and back up and replace `client/src/App.tsx` and `client/src/game.js`. For versions 1.0.0 and 1.0.1, also update `server/src/actions.ts` for empty rooms. Rebuild the same private Space. No new migration is needed.

![The glowing library after three discoveries](library.png)

## Change something

```sh
npm ci --ignore-scripts
npm run build
npm test
npm run pack:space
npm run preview
```

Use Node.js 22.23.2 and Python 3. Open [the loopback preview](http://127.0.0.1:4198/). Story text and progress live in [world.mjs](../src/world.mjs), geometry in [rooms.mjs](../src/rooms.mjs) and characters in [actors.mjs](../src/actors.mjs). The [Space package](../SKILL.md) only includes the files needed by the private app, including the bundled engine and the database migration.

Personal notes and photographs stay in the current browser unless you explicitly use a connector. Never put a secret in a front-end project or commit a live endpoint. Shared mode uses one position per player and one collection mask per room. The game does not ask for your contacts or location. [MIT license](../LICENSE) · [Three.js](../THREE-LICENSE.txt)
