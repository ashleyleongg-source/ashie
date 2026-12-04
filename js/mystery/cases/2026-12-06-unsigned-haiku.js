/* Komorebi Daily Case · 6 December 2026 · The Unsigned Haiku */
KomorebiMystery.addCase({
  id: "unsigned-haiku",
  edition: "2026-12-06",
  title: "The Unsigned Haiku",
  difficulty: "Medium",
  intro: "A cheeky haiku about the head gardener’s hat appeared overnight, pinned to the pavilion post with no name on it. Three people were in the garden after the lanterns were lit, each somewhere different, each with a reason to write something. Who pinned up the haiku, where were they, and why?",
  categories: {
    people: { label: "People", items: [
      { id: "mei", name: "Mei", art: "lantern-maple.png", note: "A calligrapher with very recognisable handwriting." },
      { id: "sora", name: "Sora", art: "lantern-maple-slim.png", note: "A visiting poet who wants to win this year’s prize." },
      { id: "haru", name: "Haru", art: "lantern-moon.png", note: "The boatman. Lost an argument about hats last spring." }
    ] },
    places: { label: "Places", items: [
      { id: "lantern-path", name: "Lantern Path", art: "post-lantern.png", note: "A winding path lit by post lanterns." },
      { id: "pavilion", name: "Pavilion", art: "pavilion.png", note: "Where the haiku was pinned." },
      { id: "moon-bridge", name: "Moon Bridge", art: "place-bridge.png", note: "Good light for writing." }
    ] },
    motives: { label: "Motives", items: [
      { id: "grudge", name: "Settle a grudge", art: "ribbon.png", note: "Some arguments are never forgotten." },
      { id: "prize", name: "Win the poetry prize", art: "fan.png", note: "Entries close on Sunday." },
      { id: "joke", name: "Play a joke", art: "sprig-small.png", note: "Everyone needs a laugh in winter." }
    ] }
  },
  clues: [
    { text: "Whoever wanted to play a joke walked the Lantern Path.", rule: { type: "same", a: "joke", b: "lantern-path" } },
    { text: "Sora was not on the Lantern Path.", rule: { type: "different", a: "sora", b: "lantern-path" } },
    { text: "The person holding a grudge was not on the Moon Bridge.", rule: { type: "different", a: "grudge", b: "moon-bridge" } },
    { text: "Haru doesn’t care about poetry prizes.", rule: { type: "different", a: "haru", b: "prize" } },
    { text: "Mei wasn’t chasing the prize either.", rule: { type: "different", a: "mei", b: "prize" } },
    { text: "Mei did not visit the Pavilion.", rule: { type: "different", a: "mei", b: "pavilion" } },
    { text: "The haiku was written by someone settling a grudge.", rule: { type: "culprit", item: "grudge" } }
  ],
  answer: { who: "haru", where: "pavilion", why: "grudge" },
  resolution: "Haru pinned the haiku in the Pavilion to settle an old grudge: last spring the head gardener laughed at his straw hat, and he has been working on a reply ever since. Sora was on the Moon Bridge polishing a contest entry, and Mei walked the Lantern Path, planning a joke of her own for next week."
});
