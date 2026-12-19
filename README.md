# OSM-divespot

<!-- AI-generated (Claude) -->

A small web page for adding a dive site to [OpenStreetMap](https://www.openstreetmap.org), or confirming and correcting one that's already there. Edits are saved under the diver's own OpenStreetMap account. It was built for the [Subsurface](https://subsurface-divelog.org) dive log, as part of [subsurface/subsurface#4589](https://github.com/subsurface/subsurface/issues/4589), but any dive log can link to it.

Dive sites saved here appear the next day in [osm-dive-data](https://github.com/notionparallax/osm-dive-data), the daily extract that Subsurface reads. But as they are live edits to OSM, they show there almost immediately.

## How it works

1. **Place the pin.** Click the map at street level, paste coordinates, or arrive from a link that carries a position.
2. **Check what's nearby.** The page lists dive sites within 500 m. It also shows mapped lakes, beaches, reefs, piers, slipways and pools as context for placing an entry point.
3. **Choose one:**
   - confirm or correct an existing dive site;
   - add dive details to an existing access point, pier, cave entrance, sinkhole, spring or slipway node;
   - add a new dive-site, entry or attraction point.
4. **Fill in the form.** The fields depend on the kind of site.
5. **Review the exact tags,** then log in and save them as one changeset. Saving needs the diver to tick that they've dived the site or seen it themselves, and haven't copied it from a chart, guidebook or website, because every changeset says `source=survey`. Without that, or without an account, the diver can leave an OpenStreetMap note instead.

## Sites still to map

Orange rings on the map are dive sites that divers log on [dive-sites.net](https://dive-sites.net) but that aren't in OpenStreetMap yet. The list comes from [osm-dive-data](https://github.com/notionparallax/osm-dive-data/blob/main/candidates/README.md), which compares them with OpenStreetMap every day. Bigger rings are sites with a higher confidence on dive-sites.net. The slider under the legend hides the ones below a confidence, starting at 15; it remembers where it was left.

Clicking a ring shows its name, the other names divers have logged it under, and the nearest site already in OpenStreetMap. **Map this site** places the pin at dive-sites.net's position and fills in the name. That position comes from divers' logs and can be hundreds of metres out, so the diver moves the pin to where they know the site is before checking what's nearby. Nothing from dive-sites.net is saved unless the diver confirms it. Once the site is mapped, its ring disappears after the next daily run.

Every popup, for a ring or a site already in OpenStreetMap, has a **Something wrong with this site?** link. It opens a Google Form with the site's id, name and position filled in. Reports go to a spreadsheet that is checked by hand, so the OpenStreetMap community isn't asked to sort through them. A ring found to be wrong goes in osm-dive-data's `candidates/skip.txt`.

To test with a local list, add `?todo=` with its address, for example `?todo=todo.geojson` for a file in `docs/`.

## Tagging

The page uses these levels, with existing keys:

| Level | Tagging |
|---|---|
| Dive site, where divers get in and dive in the same place, as on every boat dive | `scuba_diving:divespot=yes`, plus its own tags such as `historic=wreck` |
| Entry point, a separate place where divers go in | `scuba_diving:divespot=entry`, with `scuba_diving:entry=shore`, `pier`, `steps` or `ladder`, and `waterway=access_point` |
| Underwater feature, reached from a separate entry, such as the drums on a trail | `scuba_diving:divespot=attraction`, plus its own tags |

OSM-divespot edits points that describe dive entries, attractions and sites. It deliberately does not add `sport=scuba_diving` to whole lakes, beaches, reefs, seas or other large physical features. Mappers who want to classify an entire venue as a dive area should do that in a full OSM editor.

A site whose only entry is `boat` is always `yes`: the boat stops over it. An entry point reached from shore, a pier, steps or a ladder is also `waterway=access_point`, so put the pin where divers get into the water. Caves, caverns and flooded mine tunnels don't get it, because the water is below ground and the pin marks the entrance, not the waterline. Sinkholes and springs don't either, because the feature itself is the way in, and neither does a slipway, which is already one. A reef dive is `scuba_diving:type=reef`, but the point never gets `natural=reef` or `reef=*`: a reef is almost always bigger than a dive site, so it belongs on the reef's own area. A point never repeats a feature that an area around it already maps: an entry point in a lake tagged `water=sinkhole` doesn't get `natural=sinkhole`.

The page also recognises `sport:scuba_diving=yes` as an existing indication that a physical feature supports scuba diving. It is not rewritten automatically: the primary feature tags on existing OSM objects are preserved.

### Useful first-pass data

OSM-divespot favours adding useful, directly observed dive information over blocking a contribution because a surrounding reef, water body or shoreline has not yet been mapped as a perfect area. A new entry point may therefore begin as a standalone node. The form asks for it to be placed precisely at the waterline, and ideally a later edit will connect that node to an existing shoreline, pier or path. The nearby water or shore remains context and is not tagged as a dive venue by this tool.

This is not permission to guess. Position and other saved facts still need to come from the diver's own visit, or from a note for a local mapper to verify.

Access rules have their own keys rather than free text in `description`: `access`, `fee`, `reservation` (`required`, `recommended`, `yes` or `no`) and `website`, where divers find permits or bookings.

Depth is written only as `scuba_diving:maxdepth`, in unsigned metres. The bottom is written as `scuba_diving:bottom_type`, a semicolon list of the words nautical charts use: `sand`, `mud`, `gravel`, `stones`, `rocky`, `coral`. That key is new. It follows a [2021 suggestion on the wiki talk page](https://wiki.openstreetmap.org/wiki/Talk:Tag:sport%3Dscuba_diving) that sand and rocks aren't dive "types".

The form is deliberately narrow. It records maximum depth rather than also asking for typical depth, and leaves optional information such as hazards and drift for mappers to add later in a full OSM editor. Keeping the workflow short is intended to make first-hand reporting easy without turning the page into a complete scuba-diving schema. (Who knows, that might come later if there's a lot of enthusiasm?)

### What the page may edit

The page changes only the tags matched by [`docs/editable-tags.txt`](docs/editable-tags.txt), one regular expression per line. Every other tag is shown read-only and sent back unchanged. So nautical chart tags (`seamark:*`, `depth`), addresses and opening hours are never touched. The code adds a few rules a pattern can't express:

- `natural`, `sinkhole`, `historic` and `waterway` may be added, but never changed;
- `verified` may only be removed (old imports say `verified=no, please check and del this tag`);
- `sport` may only gain or lose `scuba_diving`, so `swimming;scuba_diving` stays intact.

Each changeset carries `created_by=OSM-divespot`, `source=survey` and `hashtags=#osmdivespot`, so every edit from the page can be reviewed in one place.

The day of the dive is written as `check_date` on every new point, and on an existing site when the diver ticks the box to confirm it. It defaults to today, and a dive log can pass it in the link.

## Linking to the page

Any dive log can open the page with a site filled in:

```
https://notionparallax.github.io/osm-divespot/?lat=-33.7181&lon=151.3240&name=SS%20Duckenfield&depth=18&date=2026-11-30
https://notionparallax.github.io/osm-divespot/?osm=node/663870624&date=2026-11-30
```

A link with a position goes straight to the search for sites near it; a link with `osm=node/<id>` or `osm=way/<id>` opens that element's details. Nodes may be repositioned; ways may have their tags edited, but their geometry remains locked. Relations are intentionally excluded because their centre, membership and editing behavior are different from ordinary dive-site nodes and ways. `name` fills in a new site's name. `depth` (or `maxdepth`) fills in the maximum depth on a new site, or on an existing one that has none. `date` is the day of the dive, as `2026-11-30` or a date and time such as `2026-11-30T09:15`; a future or unreadable date is ignored. The diver can change any of them before saving. `lat` and `lon` accept any format the coordinate box does. Only what's in the link is sent, and only when the diver clicks it.

## Development server and live server

OpenStreetMap's development server is for test edits; nothing there reaches the real map, and it has none of the real map's dive sites. The page starts there once it's registered on that server, and on the live server until then. Switch from the menu at the top. Searching works on both, but saving needs the page registered with each server. It's currently registered on the live server only.

### Registering the page with OpenStreetMap

Do this once on each server, logged in as the person who maintains the page:

1. Open **My settings > OAuth 2 applications > Register new application**:
   - development: <https://master.apis.dev.openstreetmap.org/oauth2/applications/new>
   - live: <https://www.openstreetmap.org/oauth2/applications/new>
2. Name: `OSM-divespot`.
3. Redirect URIs, one per line:
   ```
   https://notionparallax.github.io/osm-divespot/land.html
   http://127.0.0.1:8765/land.html
   ```
4. Untick **Confidential application**. The page runs in the browser and can't keep a secret.
5. Permissions: **Read user preferences**, **Modify the map**, **Modify notes**.
6. Copy the **Client ID** into `docs/js/config.js` for that server. Client IDs are public, so they're safe to commit.

## Running it locally

```sh
npm install
npm run check                  # lint, formatting check and tests
cd docs && python -m http.server 8765
```

Then open <http://127.0.0.1:8765/>. The page itself is plain HTML and JavaScript modules, with [Leaflet](https://leafletjs.com) from a CDN. The npm dependencies are development-only linting and formatting tools.

## Licences

The code is under the GNU General Public License version 2, the same as Subsurface. Map data and search results are © OpenStreetMap contributors, under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). The sites still to map come from dive-sites.net, used with its owner's permission.
