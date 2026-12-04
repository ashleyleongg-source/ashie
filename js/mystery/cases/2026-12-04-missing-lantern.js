/* Komorebi Daily Case · 4 December 2026 · The Missing Lantern */
KomorebiMystery.addCase({
  id: "missing-lantern",
  edition: "2026-12-04",
  title: "The Missing Lantern",
  difficulty: "Beginner",
  intro: "On the eve of the winter illumination, the ceremonial lantern that hangs above Komorebi Garden’s gate has disappeared. Three people stayed late last night, each in a different corner of the garden and each with a reason to borrow it. Work out who took the lantern, where they took it from, and why.",
  categories: {
    people: { label: "People", items: [
      { id: "aoi", name: "Aoi", art: "lantern-blossom.png", note: "The head gardener. Knows every path by heart." },
      { id: "ren", name: "Ren", art: "lantern-bamboo.png", note: "The tea master. Fussy about candlelight." },
      { id: "mei", name: "Mei", art: "lantern-maple.png", note: "A calligrapher who paints the lantern papers." }
    ] },
    places: { label: "Places", items: [
      { id: "stone-garden", name: "Stone Garden", art: "place-garden.png", note: "Raked gravel and a squat stone lantern." },
      { id: "tea-house", name: "Tea House", art: "place-tea-house.png", note: "Paper screens, a low table and a kettle." },
      { id: "moon-bridge", name: "Moon Bridge", art: "place-bridge.png", note: "A red arch over the koi pond." }
    ] },
    motives: { label: "Motives", items: [
      { id: "impress", name: "Impress a guest", art: "lantern-blossom-slim.png", note: "Someone important was visiting." },
      { id: "favour", name: "Gain favour", art: "lantern-maple-slim.png", note: "The garden’s patron rewards initiative." },
      { id: "curiosity", name: "Satisfy curiosity", art: "lantern-wave.png", note: "What do the koi do by lantern light?" }
    ] }
  },
  clues: [
    { text: "Whoever was curious spent the evening on the Moon Bridge.", rule: { type: "same", a: "curiosity", b: "moon-bridge" } },
    { text: "Ren never set foot on the Moon Bridge.", rule: { type: "different", a: "ren", b: "moon-bridge" } },
    { text: "The person hoping to impress a guest was not in the Stone Garden.", rule: { type: "different", a: "impress", b: "stone-garden" } },
    { text: "Aoi had no interest in winning anyone’s favour.", rule: { type: "different", a: "aoi", b: "favour" } },
    { text: "Mei was not curious about anything last night.", rule: { type: "different", a: "mei", b: "curiosity" } },
    { text: "Mei didn’t step inside the Tea House.", rule: { type: "different", a: "mei", b: "tea-house" } },
    { text: "The lantern was taken from the Tea House.", rule: { type: "culprit", item: "tea-house" } }
  ],
  answer: { who: "ren", where: "tea-house", why: "impress" },
  resolution: "Ren took the lantern from the Tea House to impress a guest. A poet he admired had come for evening tea, and the room’s own candles looked dim beside the ceremonial lantern’s amber glow. He meant to hang it back before sunrise, but the poet stayed talking until dawn. Aoi, meanwhile, was on the Moon Bridge watching the koi, and Mei was in the Stone Garden, hoping the patron would notice her new lantern papers."
});
