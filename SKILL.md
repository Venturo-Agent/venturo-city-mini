---
name: venturo-city-mini
description: Set up a private copy of the three-room Venturo City Mini game in Muse when its owner asks to install this project.
---

# 漫途市 Mini · Venturo City Mini

Install only at the request of the Space owner. Use the owner's language. Keep the game private. Do not publish, invite people, change connections, create schedules, request secrets or change account permissions.

## Get the game

This is version 1.0.3. A source checkout is for developers. The ready-to-use [Muse package](https://github.com/Venturo-Agent/venturo-city-mini/releases/download/v1.0.3/venturo-mini-muse.zip) contains `space/`, `SKILL.md`, the two licenses and `SHA256SUMS`. If you are reading this in the source repository, get the package first. A copy can also be built with `npm ci --ignore-scripts`, `npm run build` and `npm run pack:space` in a separate development environment.

Download only if allowed. Extract in a fresh folder. Check the archive against the [release checksums](https://github.com/Venturo-Agent/venturo-city-mini/releases/download/v1.0.3/SHA256SUMS) or a digest supplied separately by the owner. Check the extracted files against the enclosed list. These hashes detect accidental changes. They do not prove who authored the package. Stop if a check fails. No custom installer, account connector or command on a live database is needed.

## Create one private Space

1. Look for **漫途市 Mini** in the owner's Spaces. If this game already exists, return its private link. If the name belongs to anything else, ask the owner what to do. Preserve every existing Space, record and file. Do not create duplicates.
2. Through the normal Muse builder, create a new plain **TypeScript** Space named **漫途市 Mini**. Keep the platform scaffold, SDK, app identity, main entry, root container, React providers, generated files, CSS foundation and build system. Only replace the new scaffold's example app, example API and actions. Place the files from `space/client/src/` and `space/server/src/` at their matching relative paths. Retain any scaffold schema declarations needed for the initial migration. The game module is bundled with Three.js and its own fallback assets. No extra packages are required in the Space.
3. Apply `space/drizzle/mini.sql` as the next new numbered migration via the platform's supported Drizzle workflow. Keep older migrations. Only two game-specific tables are added, `mini_trails` and `mini_visitors`. Use the normal Space build and validation tools. Do not edit the built output or the database directly.
4. Confirm the title and all three room controls render. Test the single-player view without writing shared progress. The game also has an illustrated mode when WebGL 2 is unavailable. Leave sharing off until a player chooses it. If allowed by the owner, add a shortcut to the new game in the Muse sidebar without removing or replacing an existing item.
5. Return the private Space link, the version, the actual build status and what was visibly checked. If a permission is required, show the owner the precise pending action in Muse. Never claim an untested cross-account session worked.

## Updating an existing copy

Update only if the owner explicitly asks. Match the game, version and target first. Verify the new package. The TypeScript files to compare depend on the installed version.

| Installed | Files to update |
| --- | --- |
| 1.0.2 | `client/src/App.tsx` and `client/src/game.js` |
| 1.0.0 or 1.0.1 | Both client files above and `server/src/actions.ts` |

Compare these files with their originals from the verified previous release. Back them up. Replace only these files with their counterparts under `space/` in the new package. Skip files already identical to the new release. If any have other local changes, stop and ask how to merge them.

Rebuild using the normal platform workflow. Preserve data, migrations and sharing settings. Keep a way to restore the previous files. With no roster, the game still checks private access through the server. The two-person menu lets the player refresh progress manually. Test joining and leaving only as authorized. Do not invite other users.

## Compatibility

The shared edition uses `OneScreen`, `getSpaceViewer`, `subscribeSpaceViewer`, `createActionClient`, verified `ctx.viewer` and `ctx.invalidateQueries()`. The release is tested with a local simulation. When the necessary SDK or storage is unavailable, preserve the security checks. If the owner accepts single player, use the self-contained [offline game](https://github.com/Venturo-Agent/venturo-city-mini/releases/download/v1.0.3/venturo-mini.html) as the entry HTML of a private static Space instead. Prefer the same new Space where possible. Do not silently create another Space. State clearly that this edition only has same-browser practice and single player. Do not publish a web copy.

## Data

Single-player progress, personal notes and chosen photos use local browser storage. The API connector is optional and off by default. Its destination and content appear before a player confirms a request. While the owner or a friend chooses shared play, the game uses the platform viewer identity and stores the room's three collection bits, round and revision. Each participant has at most one last game position, outfit color, wave counter and timestamp. No friend list, email address, GPS location or private journal is needed. The Space owner decides whom to invite in Muse.
