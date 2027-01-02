# OSM-divespot

<!-- AI-generated (Claude) -->

A small web page for adding a dive site to [OpenStreetMap](https://www.openstreetmap.org), or confirming and correcting one that's already there. Edits are saved under the diver's own OpenStreetMap account. It was built for the [Subsurface](https://subsurface-divelog.org) dive log, as part of [subsurface/subsurface#4589](https://github.com/subsurface/subsurface/issues/4589), but any dive log can link to it.

Dive sites saved here appear the next day in [osm-dive-data](https://github.com/notionparallax/osm-dive-data), the daily extract that Subsurface reads. But as they are live edits to OSM, they show there almost immediately.

## How it works

First-time visitors see a short welcome, which **About** in the header opens again. [`docs/help.html`](docs/help.html) is the help page: three flowcharts and ten worked examples. The flowcharts are written in Mermaid in [`diagrams/`](diagrams/README.md) and rendered to SVG.

1. **Place the pin.** Click the map at street level, paste coordinates, or arrive from a link that carries a position. The **Satellite** layer has Esri's place names on top, so the photos can be found by country, island, water or town.
2. **Check what's nearby.** The page lists dive sites within 500 m. Each says what it is, whether it's a point or an area, how divers get in, how deep it is and when it was last edited, so sites with the same name can be told apart. Two sites with the same name within 100 m are marked as possibly mapped twice. It also shows mapped lakes, beaches, reefs, piers, slipways and pools as context for placing an entry point. A whole lake or other area tagged `sport=scuba_diving` is shown as context too, not offered for editing.
3. **Choose one:**
   - confirm or correct an existing dive site;
   - add dive details to an existing access point, pier, cave entrance, sinkhole, spring or slipway node;
   - add a new dive site, attraction or way in or out.
4. **Fill in the form.** The fields depend on what the pin is and what divers dive there; optional details are in expanders.
5. **Review the exact tags,** then log in and save them as one changeset. Saving needs the diver to tick that they've dived the site or seen it themselves, and haven't copied it from a chart, guidebook or website, because every changeset says `source=survey`. Without that, or without an account, the diver can leave an OpenStreetMap note instead.

A site's name is shown as it is in OpenStreetMap. When it's in a script the diver's browser languages don't use, a second name follows in brackets, such as `青の洞窟 (Blue Grotto)`: the name in one of the diver's languages if there is one, otherwise a name in the diver's script, with a spelling of the local name such as `name:ja-Latn` first. English isn't preferred over other languages. This is only for showing; the form still edits `name`.

## Sites still to map

Orange rings on the map are dive sites that divers log on [dive-sites.net](https://dive-sites.net) but that aren't in OpenStreetMap yet. The list comes from [osm-dive-data](https://github.com/notionparallax/osm-dive-data/blob/main/candidates/README.md), which compares them with OpenStreetMap every day. The slider under the legend hides the ones below a confidence, starting at 15; it remembers where it was left.

Clicking a ring shows its name, the other names divers have logged it under, and the nearest site already in OpenStreetMap. **Map this site** places the pin at dive-sites.net's position and fills in the name. That position comes from divers' logs and can be hundreds of metres out, so the diver moves the pin to where they know the site is before checking what's nearby. Nothing from dive-sites.net is saved unless the diver confirms it. Once the site is mapped, its ring disappears after the next daily run.

Every popup, for a ring or a site already in OpenStreetMap, has a **Something wrong with this site?** link. It opens a Google Form with the site's id, name and position filled in. Reports go to a spreadsheet that is checked by hand, so the OpenStreetMap community isn't asked to sort through them. A ring found to be wrong goes in osm-dive-data's `candidates/skip.txt`.

To test with a local list, add `?todo=` with its address, for example `?todo=todo.geojson` for a file in `docs/`.

## Tagging

This follows the [forum discussion](https://community.openstreetmap.org/t/dive-sites-telling-the-site-the-entry-and-the-things-divers-visit-underwater-apart/151208), and [`discussion/dive_types.md`](discussion/dive_types.md) has worked examples. The scheme is still a proposal, so it may change. The dive site is whatever the name in a diver's logbook belongs to, and the pin goes on it. Someone who swims out to a wreck logs the wreck, so the wreck is the site and the beach is only a way in. Someone who dives a bay or a quarry logs the bay or the entry, so the site is where they get in. The form's first question, **What is this pin?**, picks one of three:

| Answer | Tagging |
|---|---|
| A dive site: whatever the logbook name belongs to | `scuba_diving:divespot=yes` |
| Something to see on a dive that's logged under another name, such as a sunken plane in a quarry | `scuba_diving:divespot=attraction` |
| A way in or out that isn't the site itself. It needs no name; `description` says what it's for. | `waterway=access_point` + `sport=scuba_diving`, with no `:divespot` |

Older edits used `divespot=access_point` or `divespot=entry`, which the map still draws as ways in. Most of the `entry` ones are really dive sites, so the page doesn't convert them: when a diver opens one, it asks them to answer **What is this pin?** again before saving. More complex sites, such as one entry serving several dives, are left to full OSM editors.

**Sharing a point.** If a point already marks the exact place where divers get in, such as a slipway, the dive tags go on that point. Only tags about diving are added; `name`, `access` and `description` change only if the new value is true for everyone who uses the point. A separate point is right only when the place is different, or a general tag would have to say two things. One entry never has two dive points.

The numbered markers on an underwater trail show the way, so they aren't attractions. They're `tourism=information` + `information=route_marker` + `ref` + `sport=scuba_diving`, added in a full editor. The map draws them as small white dots, and the page can correct their position and depth.

A way in or out has to be a point. Where a pier is drawn as an area, the dive tags go on a separate point on its edge.

**Getting in and out.** Where the pin is the way in, the general tags that swimmers and kayakers share say how divers get in: `waterway=access_point`, plus `steps=yes` or `ladder=yes`. Where the site is out in the water, `scuba_diving:access_method:boat=yes` and `scuba_diving:access_method:shore=yes` say how divers reach it, and any steps or ladder go on the way in's own point. The page treats a wreck, and any site that boats go to, as out in the water, unless it's already an access point; for anything else divers swim out to, they tick **The pin is out in the water, and divers swim to it**.

**Which way?** writes `scuba_diving:exit=no` for in only and `scuba_diving:entry=no` for out only (offered only for a way in or out); in and out is the default and writes nothing. Rules that change with the time or season go in `scuba_diving:entry:conditional` or `scuba_diving:exit:conditional` in a full editor; the form says so rather than asking for opening-hours syntax.

A site whose only entry is a boat is always `yes`: the boat stops over it. The page never removes `waterway=access_point`, `steps` or `ladder`, so the form greys out the ones that are already there. Caves, caverns and flooded mine tunnels that are dive sites don't get `waterway=access_point`, because the water is often below ground and the pin marks the entrance, not the waterline; if the water does start at the entrance, add it in a full editor. A slipway doesn't get it either, because it's a way in already.

**What divers dive and what water.** `scuba_diving:feature` is what the dive is mainly on: `reef`, `wall`, `wreck`, `cavern`, `cave`, `mine` or `artificial_reef`. It takes one value, and is left out when another tag on the point already says it, such as `historic=wreck`. Anything else, such as a sculpture, is **Other** and writes nothing. A way in or out has no feature. A reef dive is `scuba_diving:feature=reef`, but the point never gets `natural=reef` or `reef=*`: a reef is almost always bigger than a dive site, so it belongs on the reef's own area. A point never repeats a feature that an area around it already maps: a site in a lake tagged `water=sinkhole` doesn't get `natural=sinkhole`.

`waterbody` is the kind of water divers get into: `lagoon`, `lake`, `reservoir`, `river`, `quarry` (a flooded quarry or open pit), `cenote`, `sinkhole`, `spring`, `underground` (a freshwater cave or flooded mine reached from land, with no spring, sinkhole or lake) or `pool` (a swimming pool), borrowing `water=*` values where one fits. The best values for quarries, flooded caves and mines are still open questions. It's left out for the sea, which includes sea caves, and when another tag on the point already says it, such as `natural=spring`. Inside a mapped lake or other water, the form fills it in for a new point, so that apps don't have to look for the lake. Whether the water is salt isn't asked: the kind of water implies it nearly always, and OSM's `salt=*` belongs on the water's own area, not on a point.

**Older tags.** `scuba_diving:type`, `scuba_diving:waterbody`, and `scuba_diving:entry` with a list of methods such as `shore;steps`, are still read, so the form starts with the right answers. Answering a question replaces its old tag; the others stay as they are until someone answers them.

**The bottom** uses the nautical chart scheme, so chart apps can read it too: `seamark:seabed_area:surface` is a semicolon list of `sand`, `mud`, `gravel`, `stones`, `rocky`, `coral`, `shells` and `lava`. What grows on it is a separate chart object: `seamark:seagrass:category=unspecified` (a species already given, such as `posidonia`, is kept) and `seamark:weed:category=kelp` or `sea_weed`. These go on the dive point as attributes, for divers. The page never writes `seamark:type`: a wreck is already `seamark:type=wreck`, and a node can have only one. On a node that is itself a charted seabed area, weed or seagrass patch, the form shows the field as read-only. Older edits wrote the bottom as `scuba_diving:bottom_type`; the page moves it to `seamark:seabed_area:surface` on save.

OSM-divespot edits points that describe dive sites, attractions and ways in. It deliberately does not add `sport=scuba_diving` to whole lakes, beaches, reefs, seas or other large physical features. Mappers who want to classify an entire venue as a dive area should do that in a full OSM editor.

The page also recognises `sport:scuba_diving=yes` as an existing indication that a physical feature supports scuba diving. It is not rewritten automatically: the primary feature tags on existing OSM objects are preserved.

### Useful first-pass data

OSM-divespot favours adding useful, directly observed dive information over blocking a contribution because a surrounding reef, water body or shoreline has not yet been mapped as a perfect area. A new point may therefore begin as a standalone node. Where the site is a way in, the form asks for it to be placed precisely at the waterline, and ideally a later edit will connect that node to an existing shoreline, pier or path. The nearby water or shore remains context and is not tagged as a dive venue by this tool.

This is not permission to guess. Position and other saved facts still need to come from the diver's own visit, or from a note for a local mapper to verify.

Access rules have their own keys rather than free text in `description`: `access`, `fee`, `reservation` (`required`, `recommended`, `yes` or `no`) and `website`, where divers find permits or bookings. They're under **Access and bookings** in the form. A wreck's history (`wreck:type`, `wreck:date_sunk`, and a `wikipedia` or `wikidata` link) is under **About the wreck**.

Depth is written only as `scuba_diving:maxdepth`, in unsigned metres.

The form explains each question with a (?) tip, which opens on hover with a mouse or on a tap on a touch screen.

The form is deliberately narrow. It records maximum depth rather than also asking for typical depth, and leaves optional information such as hazards and drift for mappers to add later in a full OSM editor. Keeping the workflow short is intended to make first-hand reporting easy without turning the page into a complete scuba-diving schema. (Who knows, that might come later if there's a lot of enthusiasm?)

### What the page may edit

The page changes only the tags matched by [`docs/editable-tags.txt`](docs/editable-tags.txt), one regular expression per line. Every other tag is shown read-only and sent back unchanged. So nautical chart tags (`seamark:*`, `depth`), addresses and opening hours are never touched. The code adds a few rules a pattern can't express:

- `natural`, `sinkhole`, `historic`, `waterway`, `steps` and `ladder` may be added, but never changed;
- the `seamark:` seabed, seagrass and weed attributes are never changed on a node whose `seamark:type` is that object, and `seamark:type` itself is never written;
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
