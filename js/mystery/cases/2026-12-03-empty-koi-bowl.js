/* Komorebi Daily Case · 3 December 2026 · The Empty Koi Bowl */
KomorebiMystery.addCase({
  id: "empty-koi-bowl",
  edition: "2026-12-03",
  title: "The Empty Koi Bowl",
  difficulty: "Easy",
  intro: "This morning the koi food bowl was empty and the koi were far too round. Someone scattered a whole week’s food last night. Three people were in the garden at dusk, each somewhere different, each with their own reason. Who emptied the bowl, where, and why?",
  categories: {
    people: { label: "People", items: [
      { id: "ren", name: "Ren", art: "lantern-bamboo.png", note: "The tea master, who prunes the maples on Thursdays." },
      { id: "kiko", name: "Kiko", art: "lantern-amber.png", note: "The lantern-maker. Fond of a wager." },
      { id: "mei", name: "Mei", art: "lantern-maple.png", note: "A calligrapher who has named every koi." }
    ] },
    places: { label: "Places", items: [
      { id: "koi-pond", name: "Koi Pond", art: "koi-pond.png", note: "Where the food bowl sits." },
      { id: "stone-garden", name: "Stone Garden", art: "place-garden.png", note: "A good place for quiet bets." },
      { id: "maple-grove", name: "Maple Grove", art: "maple-leaves.png", note: "Freshly pruned, a little too short." }
    ] },
    motives: { label: "Motives", items: [
      { id: "spoil", name: "Spoil the koi", art: "lantern-wave.png", note: "They look so hungry at dusk." },
      { id: "bet", name: "Win a bet", art: "ribbon.png", note: "Can you get a koi to jump?" },
      { id: "hide", name: "Hide a mistake", art: "sprig-small.png", note: "Something happened that afternoon." }
    ] }
  },
  clues: [
    { text: "The person trying to win a bet was in the Stone Garden.", rule: { type: "same", a: "bet", b: "stone-garden" } },
    { text: "Whoever was hiding a mistake was in the Maple Grove.", rule: { type: "same", a: "hide", b: "maple-grove" } },
    { text: "Kiko has no soft spot for the koi.", rule: { type: "different", a: "kiko", b: "spoil" } },
    { text: "Ren made a mistake with the pruning shears that afternoon, and wanted to hide it.", rule: { type: "same", a: "ren", b: "hide" } },
    { text: "The food was scattered from the water’s edge.", rule: { type: "culprit", item: "koi-pond" } }
  ],
  answer: { who: "mei", where: "koi-pond", why: "spoil" },
  resolution: "Mei emptied the bowl at the Koi Pond. She only wanted to spoil the koi a little, but every time she stopped, they gathered and looked at her. Kiko was in the Stone Garden trying to win a bet about jumping koi, and Ren was in the Maple Grove, gathering up branches he had pruned far too short."
});
