/*
 * Komorebi — The Daily Edit edition data
 * ------------------------------------------------------------------
 * Everything the newspaper panel shows comes from DAILY_EDIT_EDITION.
 * To publish a new edition, replace the values below (or later, fill this
 * object from a live source and call window.renderDailyEdit()).
 *
 *  date        "YYYY-MM-DD", or null to show today's date
 *  tagline     the small caps strip under the masthead
 *  label       shown once in the date strip, e.g. "Sample explainers"
 *              ("" or null to hide it, e.g. once a live source is used)
 *  stories[]   one per column (two columns are designed for)
 *    section   column label, e.g. "Singapore Politics"
 *    headline  the story headline
 *    summary   1–2 sentence standfirst of about 25–40 words, always visible
 *    body[]    paragraphs shown when the reader presses "Read the full story"
 *    image     path to the column illustration ("" to hide it)
 *    imageAlt  short description of the image ("" if decorative)
 *    source    { name, url } of real source material, or null for none.
 *              The source link only appears when a url is given.
 */
window.DAILY_EDIT_EDITION = {
  date: null,
  tagline: ["ideas", "context", "a wider view"],
  label: "Sample explainers",
  stories: [
    {
      section: "Singapore Politics",
      headline: "How a bill becomes law in Singapore",
      summary:
        "A simple walk through Singapore's law-making process — from the moment a bill is introduced in Parliament, through debate and scrutiny, to the day it comes into effect.",
      body: [
        "Most bills start life in a ministry, which drafts the proposed law, often after a public consultation. A minister then introduces it in Parliament at the First Reading, where only its title is read and the text is published for everyone to study.",
        "At the Second Reading, Members of Parliament debate the bill's general principles and then vote on it. Next comes the committee stage: the bill is examined clause by clause, usually by the whole House sitting as a committee, or occasionally by a Select Committee that can hear from the public.",
        "After a Third Reading, the passed bill normally goes to the Presidential Council for Minority Rights, which checks that it does not discriminate against any racial or religious community. Money bills and bills certified as urgent skip this step.",
        "Finally, the President gives assent and the new Act is published in the Government Gazette. It takes effect on that date or on a commencement date set out later."
      ],
      image: "assets/img/singapore-parliament.png",
      imageAlt: "",
      source: null
    },
    {
      section: "Global Politics",
      headline: "How governments negotiate climate agreements",
      summary:
        "A look at how nearly 200 countries come together under the UN to set shared climate goals, balance very different interests, and turn commitments into action.",
      body: [
        "Global climate talks run under the UN Framework Convention on Climate Change. Every year its members meet at a Conference of the Parties, or COP, where decisions are made by consensus — so a single country can hold up an agreement.",
        "Countries rarely negotiate alone. They work in blocs such as the G77 and China, the Alliance of Small Island States, the Least Developed Countries and the European Union, pooling their influence around shared concerns like rising seas or development finance.",
        "The 2015 Paris Agreement changed the approach: instead of fixed targets handed down to each country, every government sets its own national plan (an NDC) and is expected to strengthen it every five years. A global stocktake checks whether the plans add up.",
        "The hardest debates are usually about money — who pays for cutting emissions, adapting to climate impacts and repairing loss and damage. Turning promises into action then depends on national laws, budgets and transparent reporting back home."
      ],
      image: "assets/img/globe.png",
      imageAlt: "",
      source: null
    }
  ]
};
