/* Komorebi Daily Case · 2 December 2026 · The Borrowed Brush */
KomorebiMystery.addCase({
  id: "borrowed-brush",
  edition: "2026-12-02",
  title: "The Borrowed Brush",
  difficulty: "Beginner",
  intro: "Mei’s finest calligraphy brush has vanished from her writing desk, two days before the garden’s poetry contest. Three people passed her desk yesterday afternoon, then went off to different parts of the garden, each with a use for a good brush. Who borrowed it, where did they take it, and why?",
  categories: {
    people: { label: "People", items: [
      { id: "aoi", name: "Aoi", art: "lantern-blossom.png", note: "The head gardener. Not known for neat handwriting." },
      { id: "haru", name: "Haru", art: "lantern-moon.png", note: "The boatman, who looks after the bridge." },
      { id: "sora", name: "Sora", art: "lantern-maple-slim.png", note: "A visiting poet." }
    ] },
    places: { label: "Places", items: [
      { id: "pavilion", name: "Pavilion", art: "pavilion.png", note: "A quiet roofed seat among the trees." },
      { id: "cherry-walk", name: "Cherry Walk", art: "sprig-blossom.png", note: "The path under the blossom trees." },
      { id: "moon-bridge", name: "Moon Bridge", art: "place-bridge.png", note: "Its name sign has faded badly." }
    ] },
    motives: { label: "Motives", items: [
      { id: "contest", name: "Enter the contest", art: "fan.png", note: "The prize is a year of free tea." },
      { id: "sign", name: "Repaint a sign", art: "sprig-small.png", note: "Some letters are almost gone." },
      { id: "paint-lantern", name: "Paint a lantern", art: "lantern-blossom-slim.png", note: "Plain paper lanterns need decorating." }
    ] }
  },
  clues: [
    { text: "Sora spent the afternoon in the Pavilion.", rule: { type: "same", a: "sora", b: "pavilion" } },
    { text: "Haru did not walk the Cherry Walk.", rule: { type: "different", a: "haru", b: "cherry-walk" } },
    { text: "Whoever wanted to paint a lantern was not on the Moon Bridge.", rule: { type: "different", a: "paint-lantern", b: "moon-bridge" } },
    { text: "Nobody on the Moon Bridge was entering the contest.", rule: { type: "different", a: "moon-bridge", b: "contest" } },
    { text: "Aoi has no intention of entering a poetry contest.", rule: { type: "different", a: "aoi", b: "contest" } },
    { text: "The brush was carried onto the Moon Bridge.", rule: { type: "culprit", item: "moon-bridge" } }
  ],
  answer: { who: "haru", where: "moon-bridge", why: "sign" },
  resolution: "Haru borrowed the brush and took it onto the Moon Bridge to repaint its faded name sign. He didn’t think Mei would miss it for an hour. Aoi was on the Cherry Walk painting lanterns with her own stubby brush, and Sora sat in the Pavilion drafting a contest entry in pencil. The brush is back on Mei’s desk, with a little red paint on the handle."
});
