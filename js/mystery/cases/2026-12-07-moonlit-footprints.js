/* Komorebi Daily Case · 7 December 2026 · The Moonlit Footprints */
KomorebiMystery.addCase({
  id: "moonlit-footprints",
  edition: "2026-12-07",
  title: "The Moonlit Footprints",
  difficulty: "Medium",
  intro: "A trail of muddy footprints runs right across the freshly raked Stone Garden. Three people were out under the full moon last night, each somewhere different, each with a reason to be there. Whose footprints are they, where was that person, and why?",
  categories: {
    people: { label: "People", items: [
      { id: "kiko", name: "Kiko", art: "lantern-amber.png", note: "The lantern-maker. Nervous around the koi." },
      { id: "haru", name: "Haru", art: "lantern-moon.png", note: "The boatman. Never in a hurry." },
      { id: "ren", name: "Ren", art: "lantern-bamboo.png", note: "The tea master. Lost something at the tea gathering." }
    ] },
    places: { label: "Places", items: [
      { id: "stone-garden", name: "Stone Garden", art: "place-garden.png", note: "Where the footprints are." },
      { id: "koi-pond", name: "Koi Pond", art: "koi-pond.png", note: "Muddy at the edges." },
      { id: "garden-gate", name: "Garden Gate", art: "torii.png", note: "A shortcut to the village road." }
    ] },
    motives: { label: "Motives", items: [
      { id: "shortcut", name: "Take a shortcut", art: "sprig-small.png", note: "It saves ten minutes." },
      { id: "cat", name: "Chase the garden cat", art: "lantern-blossom-slim.png", note: "It had stolen a glove." },
      { id: "earring", name: "Find a lost earring", art: "ribbon.png", note: "A small jade drop." }
    ] }
  },
  clues: [
    { text: "Whoever took the shortcut came through the Garden Gate.", rule: { type: "same", a: "shortcut", b: "garden-gate" } },
    { text: "Kiko kept well away from the Koi Pond.", rule: { type: "different", a: "kiko", b: "koi-pond" } },
    { text: "Haru was not at the Koi Pond either.", rule: { type: "different", a: "haru", b: "koi-pond" } },
    { text: "Haru was in no hurry to get home.", rule: { type: "different", a: "haru", b: "shortcut" } },
    { text: "Haru has never worn an earring.", rule: { type: "different", a: "haru", b: "earring" } },
    { text: "Whoever was searching for an earring never set foot on the sand.", rule: { type: "notCulprit", item: "earring" } },
    { text: "The footprints didn’t come from anyone at the Garden Gate.", rule: { type: "notCulprit", item: "garden-gate" } }
  ],
  answer: { who: "haru", where: "stone-garden", why: "cat" },
  resolution: "The footprints are Haru’s. He chased the garden cat straight across the Stone Garden after it ran off with his glove, and caught it on the far side. Ren was searching the edge of the Koi Pond for his lost jade earring, and Kiko slipped out through the Garden Gate on her shortcut home. Haru has offered to rake the gravel smooth again."
});
