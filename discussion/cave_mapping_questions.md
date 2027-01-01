# Questions for the flooded cave mapping topic

Parked while the dive site tags get settled with Kovoschiz on the OSM forum. Row numbers refer to [dive_types.md](dive_types.md).

## Passages

- **What main tag should a flooded passage drawn as a line have?** (row 25, Dos Ojos) The Gordons Bay trail line (row 18) has the same gap, but is fine as it is for now.
- How much survey detail is welcome in OSM? Plenty of divers have Mnemo surveys that could become stick maps.
- Who owns a survey, and can it be released under OSM's licence?
- Is `layer=-1` enough for passages that cross at different depths?
- How should depth be recorded along a passage: on each point?

## Haloclines

Settled for now: `halocline=yes` on a dive site or cave entrance, with no `scuba_diving:` prefix.

- **Should the points of a stick map carry `halocline:depth=`, `halocline:depth:min=` and `halocline:depth:max=`?** Kovoschiz suggested the last two for where it starts and ends.
- Do min and max mean the top and bottom of the layer at one time, or how far it moves over the year? They need one meaning.
- How do we handle movement after heavy rain? Adrian_Shobrooke says the level depends on the place in the system and the rainfall history.

What we found:

- The fresh water layer generally thickens inland, so the halocline gets deeper away from the sea. We didn't find a depth-by-distance figure for caves.
- On the Caribbean coast of Yucatán, the mixed layer was 0.3 to 4 m thick, and its depth stayed within 1 m ([Beddows, 2004](https://digitalcommons.usf.edu/kip_articles/2309)).
- After eight days of heavy rain, the halocline in a Cozumel cave dropped 5 m ([study](https://pmc.ncbi.nlm.nih.gov/articles/PMC10425610)).

## Entrances and sites

- **Where is the line between `cavern` and `cave`?** The wiki needs a definition based on daylight, because it matters to safety. (rows 22, 23)
- Dos Ojos is dived as both a cavern and a cave, but `:feature` takes one value. Is the description enough of a warning? (row 25)
- Should a cenote be `natural=sinkhole` or `natural=cave_entrance`? OSM has both, and Kilsby's should match. (rows 24, 25, 34)
- Is Fish Rock Cave open at both ends? If so, it belongs with row 25. (row 23)
- Where does the pin go when the water starts well inside a dry cave or mine? GPS doesn't work there. (rows 26, 27)
- Should underground gates be mapped, as `barrier=gate` + `layer=-1`? (row 26)
- Is `natural=arch` right for an underwater swim-through? (row 21)
