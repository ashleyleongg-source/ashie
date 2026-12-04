/* Komorebi Daily Case · 5 December 2026 · The Spilled Tea */
KomorebiMystery.addCase({
  id: "spilled-tea",
  edition: "2026-12-05",
  title: "The Spilled Tea",
  difficulty: "Easy",
  intro: "Someone knocked over the good tea set last night, mopped up in a hurry and hid a cracked cup behind the screen. Three people were in the garden after dark, each in a different place, each with something to do. Who spilled the tea, where were they, and why?",
  categories: {
    people: { label: "People", items: [
      { id: "aoi", name: "Aoi", art: "lantern-blossom.png", note: "The head gardener. Secretly learning the tea ceremony." },
      { id: "ren", name: "Ren", art: "lantern-bamboo.png", note: "The tea master. Always carrying a water jug." },
      { id: "kiko", name: "Kiko", art: "lantern-amber.png", note: "The lantern-maker. Can nap anywhere." }
    ] },
    places: { label: "Places", items: [
      { id: "tea-house", name: "Tea House", art: "place-tea-house.png", note: "Where the tea set lives." },
      { id: "garden-gate", name: "Garden Gate", art: "torii.png", note: "Next to the spring water tap." },
      { id: "cherry-walk", name: "Cherry Walk", art: "sprig-blossom.png", note: "Benches under the trees." }
    ] },
    motives: { label: "Motives", items: [
      { id: "practise", name: "Practise the ceremony", art: "fan.png", note: "Every movement has to be just so." },
      { id: "nap", name: "Find a nap spot", art: "lantern-moon.png", note: "Somewhere warm and quiet." },
      { id: "water", name: "Fetch fresh water", art: "lantern-wave.png", note: "Tomorrow’s tea needs it." }
    ] }
  },
  clues: [
    { text: "Whoever fetched fresh water was at the Garden Gate.", rule: { type: "same", a: "water", b: "garden-gate" } },
    { text: "Kiko didn’t go anywhere near the Tea House.", rule: { type: "different", a: "kiko", b: "tea-house" } },
    { text: "Aoi was wide awake and not looking for a nap.", rule: { type: "different", a: "aoi", b: "nap" } },
    { text: "Ren never naps before midnight.", rule: { type: "different", a: "ren", b: "nap" } },
    { text: "Aoi didn’t carry any water.", rule: { type: "different", a: "aoi", b: "water" } },
    { text: "The tea was spilled by someone practising.", rule: { type: "culprit", item: "practise" } }
  ],
  answer: { who: "aoi", where: "tea-house", why: "practise" },
  resolution: "Aoi spilled the tea in the Tea House while practising the ceremony in secret. She meant to surprise Ren at the spring gathering, but her whisk caught the edge of the tray. Ren was at the Garden Gate fetching fresh water, and Kiko was napping on a bench along the Cherry Walk. Ren has offered Aoi lessons, and a cheaper cup to practise with."
});
