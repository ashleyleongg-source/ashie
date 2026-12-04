/* Komorebi Daily Case · 1 December 2026 · The Silent Wind Chime */
KomorebiMystery.addCase({
  id: "silent-wind-chime",
  edition: "2026-12-01",
  title: "The Silent Wind Chime",
  difficulty: "Beginner",
  intro: "The glass wind chime by the garden gate has gone quiet: someone slipped out its little clapper overnight. Three regulars were in the garden after closing, each somewhere different and each with a reason to want it. Find out who silenced the chime, where they were, and why.",
  categories: {
    people: { label: "People", items: [
      { id: "haru", name: "Haru", art: "lantern-moon.png", note: "Poles the little boat around the pond." },
      { id: "sora", name: "Sora", art: "lantern-maple-slim.png", note: "A visiting poet who writes late at night." },
      { id: "kiko", name: "Kiko", art: "lantern-amber.png", note: "Makes lanterns and chimes in her workshop." }
    ] },
    places: { label: "Places", items: [
      { id: "garden-gate", name: "Garden Gate", art: "torii.png", note: "Where the wind chime hangs." },
      { id: "koi-pond", name: "Koi Pond", art: "koi-pond.png", note: "Lily pads, stones and sleepy koi." },
      { id: "tea-house", name: "Tea House", art: "place-tea-house.png", note: "Warm, dry and out of the wind." }
    ] },
    motives: { label: "Motives", items: [
      { id: "quiet", name: "Get some quiet", art: "fan.png", note: "The chime rings all night long." },
      { id: "tune", name: "Tune the chime", art: "ribbon.png", note: "It has sounded a little flat lately." },
      { id: "new-chime", name: "Copy the design", art: "lantern-wave.png", note: "A chime like that would sell well." }
    ] }
  },
  clues: [
    { text: "Kiko spent the evening in the Tea House, out of the wind.", rule: { type: "same", a: "kiko", b: "tea-house" } },
    { text: "Haru never left the water’s edge: he was at the Koi Pond.", rule: { type: "same", a: "haru", b: "koi-pond" } },
    { text: "Whoever wanted to copy the design was not at the Garden Gate.", rule: { type: "different", a: "new-chime", b: "garden-gate" } },
    { text: "Haru sleeps like a stone and doesn’t mind noise at all.", rule: { type: "different", a: "haru", b: "quiet" } },
    { text: "Whoever meant to tune the chime was nowhere near the Koi Pond.", rule: { type: "different", a: "tune", b: "koi-pond" } },
    { text: "Sora has no ear for music and has never tuned anything.", rule: { type: "different", a: "sora", b: "tune" } },
    { text: "The clapper was taken by someone who wanted some quiet.", rule: { type: "culprit", item: "quiet" } }
  ],
  answer: { who: "sora", where: "garden-gate", why: "quiet" },
  resolution: "Sora took the clapper at the Garden Gate to get some quiet. The poet had been trying to finish a winter haiku, and the chime kept interrupting every line. Kiko was in the Tea House, planning to tune the chime in the morning, and Haru was at the Koi Pond, sketching the chime’s pattern to copy later. Sora has promised to return the clapper once the poem is done."
});
