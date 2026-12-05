/*
 * Komorebi Strands — the authored word lists
 * ------------------------------------------------------------------
 * One entry per daily edition, in date order. Each has a theme title, a
 * clue, the featured word (it runs from one edge of the board to the
 * opposite edge and sums up the theme) and the theme words.
 *
 * The letters of the featured word and theme words together must add up to
 * exactly 48, the size of the 6 × 8 board. The featured word needs at least
 * 6 letters (left to right) or 8 letters (top to bottom).
 *
 * tools/build-strands.js lays these out on boards and writes
 * js/strands/editions.js. See README.md, "Komorebi Strands".
 */
var STRANDS_SOURCE = [
  { date: "2026-12-05", title: "Along the Pond", clue: "Life at the water’s edge",
    featured: "WATERSIDE", words: ["LILY", "REEDS", "LOTUS", "HERON", "DRAGONFLY", "CATTAIL", "FROG"] },
  { date: "2026-12-06", title: "A Pot of Tea", clue: "Steeped slowly",
    featured: "TEATIME", words: ["SENCHA", "MATCHA", "OOLONG", "KETTLE", "TEACUP", "SAUCER", "HONEY"] },
  { date: "2026-12-07", title: "Fresh from the Oven", clue: "A baker’s morning",
    featured: "PATISSERIE", words: ["CROISSANT", "BAGUETTE", "ECLAIR", "BRIOCHE", "TART", "FLAN"] },
  { date: "2026-12-08", title: "Night Sky", clue: "Look up after dark",
    featured: "STARGAZING", words: ["COMET", "ORION", "NEBULA", "GALAXY", "METEOR", "PLANET", "MOON"] },
  { date: "2026-12-09", title: "Paper Crafts", clue: "Fold, cut and stick",
    featured: "ORIGAMI", words: ["CRANE", "COLLAGE", "STENCIL", "SCISSORS", "RIBBONS", "STICKER"] },
  { date: "2026-12-10", title: "Garden Shed", clue: "Tools for the flower beds",
    featured: "POTTINGSHED", words: ["TROWEL", "SHEARS", "SPADE", "SEEDS", "TWINE", "RAKE", "GLOVES"] },
  { date: "2026-12-11", title: "Rainy Day", clue: "Pitter-patter outside",
    featured: "RAINYDAY", words: ["PUDDLE", "UMBRELLA", "GALOSHES", "THUNDER", "CLOUDS", "STORM"] },
  { date: "2026-12-12", title: "Sushi Counter", clue: "Fresh from the chef’s knife",
    featured: "SUSHIBAR", words: ["NIGIRI", "WASABI", "GINGER", "SALMON", "SASHIMI", "NORI", "SHOYU"] },
  { date: "2026-12-13", title: "Bookshop", clue: "Browsing the shelves",
    featured: "BOOKSHOP", words: ["NOVEL", "POETRY", "ATLAS", "MEMOIR", "FABLE", "CHAPTER", "AUTHOR"] },
  { date: "2026-12-14", title: "Orchestra", clue: "Tuning up before the concert",
    featured: "ORCHESTRA", words: ["VIOLIN", "CELLO", "FLUTE", "OBOE", "HARP", "TRUMPET", "CLARINET"] },
  { date: "2026-12-15", title: "Seaside Walk", clue: "Sand between your toes",
    featured: "SHORELINE", words: ["DRIFTWOOD", "PEBBLES", "SEAGULL", "TIDEPOOL", "CRAB", "KITE"] },
  { date: "2026-12-16", title: "Winter Layers", clue: "Bundled against the cold",
    featured: "KNITWEAR", words: ["SCARF", "MITTENS", "BEANIE", "GLOVES", "SWEATER", "SHAWL", "HOOD"] },
  { date: "2026-12-17", title: "Brush and Ink", clue: "The art of beautiful writing",
    featured: "CALLIGRAPHY", words: ["INKSTONE", "BRUSH", "SCROLL", "STROKE", "QUILL", "LETTERS"] },
  { date: "2026-12-18", title: "Spice Rack", clue: "A pinch of flavour",
    featured: "SEASONING", words: ["CUMIN", "PAPRIKA", "NUTMEG", "SAFFRON", "CLOVES", "TURMERIC"] },
  { date: "2026-12-19", title: "Forest Floor", clue: "Beneath the tall trees",
    featured: "WOODLAND", words: ["FERNS", "ACORNS", "MUSHROOM", "PINECONE", "LICHEN", "BRACKEN"] },
  { date: "2026-12-20", title: "Snowy Morning", clue: "Fresh flakes outside",
    featured: "SNOWFALL", words: ["SLEIGH", "SNOWMAN", "ICICLES", "BLIZZARD", "FROSTY", "FLURRY"] },
  { date: "2026-12-21", title: "Cosy Evening", clue: "Curled up at home",
    featured: "FIRESIDE", words: ["CANDLES", "BLANKET", "COCOA", "SLIPPERS", "CUSHION", "EMBERS"] },
  { date: "2026-12-22", title: "Fruit Bowl", clue: "Sweet and ripe",
    featured: "FRUITBOWL", words: ["MANGO", "PEACH", "LYCHEE", "PAPAYA", "CHERRY", "DURIAN", "GUAVA"] },
  { date: "2026-12-23", title: "Desk Drawer", clue: "A writer’s little helpers",
    featured: "STATIONERY", words: ["PENCIL", "ERASER", "STAPLER", "NOTEBOOK", "RULER", "CRAYON"] },
  { date: "2026-12-24", title: "Hawker Centre", clue: "Lunch, Singapore style",
    featured: "HAWKERFOOD", words: ["LAKSA", "SATAY", "ROJAK", "KAYA", "CHENDOL", "BAKKWA", "POPIAH"] },
  { date: "2026-12-25", title: "Festive Table", clue: "Merry and bright",
    featured: "CHRISTMAS", words: ["TINSEL", "WREATH", "HOLLY", "STOCKING", "REINDEER", "CAROLS"] },
  { date: "2026-12-26", title: "Butterfly Garden", clue: "From leaf to wing",
    featured: "BUTTERFLY", words: ["COCOON", "NECTAR", "WINGS", "MONARCH", "POLLEN", "CHRYSALIS"] },
  { date: "2026-12-27", title: "Pottery Studio", clue: "Shaped on the wheel",
    featured: "CERAMICS", words: ["CLAY", "KILN", "GLAZE", "VASE", "BOWLS", "WHEEL", "TEAPOT", "POTTERY"] },
  { date: "2026-12-28", title: "Morning Market", clue: "Fresh at dawn",
    featured: "MARKETDAY", words: ["BASIL", "TOMATO", "HONEY", "SPINACH", "RADISH", "TURNIP", "FIGS"] },
  { date: "2026-12-29", title: "Ballet Class", clue: "Pointe shoes on",
    featured: "BALLERINA", words: ["PIROUETTE", "BARRE", "POINTE", "LEOTARD", "CURTSY", "STUDIO"] },
  { date: "2026-12-30", title: "Cat Café", clue: "Purring company",
    featured: "WHISKERS", words: ["PURRS", "KITTEN", "TABBY", "CALICO", "PAWS", "CATNIP", "MEOW", "YARN"] },
  { date: "2026-12-31", title: "Midnight Toast", clue: "Ringing in the new year",
    featured: "COUNTDOWN", words: ["FIREWORKS", "SPARKLER", "CONFETTI", "CHEERS", "MIDNIGHT"] },
  { date: "2027-01-01", title: "Picnic", clue: "Lunch on the lawn",
    featured: "PICNICBASKET", words: ["BLANKET", "SANDWICH", "LEMONADE", "GRAPES", "THERMOS"] },
  { date: "2027-01-02", title: "All Aboard", clue: "A journey by rail",
    featured: "TRAINRIDE", words: ["TICKET", "PLATFORM", "STATION", "TUNNEL", "LUGGAGE", "RAILS"] },
  { date: "2027-01-03", title: "Hot Springs", clue: "A long, warm soak",
    featured: "HOTSPRINGS", words: ["STEAM", "TOWEL", "PEBBLES", "MINERAL", "YUKATA", "SOAK", "BATH"] },
  { date: "2027-01-04", title: "Weekend Hike", clue: "Boots on the trail",
    featured: "HIKINGTRAIL", words: ["SUMMIT", "COMPASS", "BACKPACK", "BOOTS", "CANTEEN", "PEAK"] }
];
if (typeof window !== "undefined") window.STRANDS_SOURCE = STRANDS_SOURCE;
