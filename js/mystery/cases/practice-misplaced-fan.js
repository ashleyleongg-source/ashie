/* Komorebi Daily Case · Practice · The Misplaced Fan */
KomorebiMystery.addCase({
  id: "practice-misplaced-fan",
  practice: true,
  title: "The Misplaced Fan",
  difficulty: "Practice",
  intro: "A painted fan has been left behind somewhere in the garden. Start here if you’re new: read each clue, mark the grid with ✓ where two things go together and × where they don’t, then name who left the fan, where and why. Each person was in exactly one place and had exactly one reason for being there.",
  categories: {
    people: { label: "People", items: [
      { id: "aoi", name: "Aoi", art: "lantern-blossom.png", note: "The head gardener." },
      { id: "ren", name: "Ren", art: "lantern-bamboo.png", note: "The tea master." },
      { id: "mei", name: "Mei", art: "lantern-maple.png", note: "A calligrapher." }
    ] },
    places: { label: "Places", items: [
      { id: "stone-garden", name: "Stone Garden", art: "place-garden.png", note: "Raked gravel in the sun." },
      { id: "tea-house", name: "Tea House", art: "place-tea-house.png", note: "Where the brazier is." },
      { id: "moon-bridge", name: "Moon Bridge", art: "place-bridge.png", note: "A breezy spot over the pond." }
    ] },
    motives: { label: "Motives", items: [
      { id: "cool", name: "Keep cool", art: "fan.png", note: "Raking is hot work." },
      { id: "brazier", name: "Fan the brazier", art: "lantern-amber.png", note: "The kettle needs a hotter fire." },
      { id: "wave", name: "Wave to a friend", art: "ribbon.png", note: "A friend was passing in a boat." }
    ] }
  },
  clues: [
    { text: "Aoi was raking the Stone Garden.", rule: { type: "same", a: "aoi", b: "stone-garden" } },
    { text: "Ren was in the Tea House.", rule: { type: "same", a: "ren", b: "tea-house" } },
    { text: "Whoever needed to fan the brazier was in the Tea House.", rule: { type: "same", a: "brazier", b: "tea-house" } },
    { text: "Mei wasn’t hot at all.", rule: { type: "different", a: "mei", b: "cool" } },
    { text: "The fan was left behind on the Moon Bridge.", rule: { type: "culprit", item: "moon-bridge" } }
  ],
  answer: { who: "mei", where: "moon-bridge", why: "wave" },
  resolution: "Mei left the fan on the Moon Bridge after waving it to a friend passing below in Haru’s boat. Aoi was keeping cool in the Stone Garden with her sleeve, and Ren needed his own fan for the brazier in the Tea House. You’ve finished the practice case. Today’s case works the same way."
});
