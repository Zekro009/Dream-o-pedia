"""
Automatic dream categorisation.

A transparent, rule-based classifier: each category has a list of word patterns,
and a dream gets a category when enough of them appear in its title and text.
It is fast, needs no external service, and every result can be explained
("matched: chased, running away"). The category list is loosely inspired by
dream-content research (common typical dreams, settings and characters). It can
later be swapped for a machine-learning model that uses the same categories.

Patterns are regular expressions matched case-insensitively at word starts, so
"fall" matches "fall", "falling", "fell" is listed separately, etc.
"""
import re
from dataclasses import dataclass, field

THEME, SETTING, CHARACTER = "theme", "setting", "character"


@dataclass
class Category:
    slug: str
    name: str
    group: str
    patterns: list
    min_hits: int = 1
    exclude: list = field(default_factory=list)


CATEGORIES = [
    # ---- Typical dream themes ----
    Category("falling", "Falling", THEME,
             [r"fall(ing|s)?\b", r"fell\b", r"plummet", r"dropp(ed|ing) (down|from)", r"off (a|the) (cliff|edge|building|roof)"],
             exclude=[r"fall(ing|s)? (asleep|in love|out|apart)", r"fell (asleep|in love|out|apart)"]),
    Category("flying", "Flying", THEME,
             [r"fl(y|ying|ew|own)\b", r"floating", r"float(ed)?\b", r"levitat", r"soar", r"glid(e|ed|ing)\b"],
             exclude=[r"fl(ew|y|ying) (back|home|to|from|out) ", r"(plane|flight)"]),
    Category("being-chased", "Being chased", THEME,
             [r"chas(e|ed|ing)", r"pursu", r"hunt(ed|ing)", r"follow(ed|ing) me", r"running (away|from)", r"ran (away|from)", r"r[au]n for my life", r"escap"]),
    Category("teeth", "Teeth falling out", THEME,
             [r"teeth", r"tooth", r"dentist"]),
    Category("death", "Death and dying", THEME,
             [r"\bdie[ds]?\b", r"dying", r"dead\b", r"death", r"funeral", r"killed", r"corpse", r"grave"]),
    Category("school-exams", "School and exams", THEME,
             [r"exam", r"\btest\b", r"class(room)?\b", r"homework", r"teacher", r"school", r"college", r"universit", r"lecture"]),
    Category("being-late", "Being late", THEME,
             [r"\blate\b", r"miss(ed|ing) (the|my) (train|bus|flight|plane|exam)", r"running late", r"hurry", r"clock"],
             exclude=[r"(my|our|his|her|their|the) late (grand\w*|mother|father|mom|mum|dad|husband|wife|friend|uncle|aunt|brother|sister)", r"late (at night|evening)", r"lately"]),
    Category("lost", "Being lost", THEME,
             [r"\blost\b", r"couldn'?t find (my|the) way", r"can'?t find (my|the) way", r"maze", r"labyrinth", r"wrong (way|turn|room)"]),
    Category("exposed", "Embarrassed or exposed", THEME,
             [r"naked", r"nude", r"no clothes", r"undress", r"embarrass", r"everyone (was )?(staring|laughing)"]),
    Category("trapped", "Trapped or stuck", THEME,
             [r"trapped", r"stuck", r"couldn'?t (move|escape|get out|breathe)", r"can'?t (move|escape|get out)", r"locked (in|inside)", r"paralys"]),
    Category("violence", "Fighting and violence", THEME,
             [r"fight", r"attack", r"gun", r"shoot", r"stab", r"knife", r"blood", r"war\b", r"soldier", r"hit me", r"punch"]),
    Category("romance", "Love and romance", THEME,
             [r"kiss", r"love", r"date\b", r"dating", r"crush", r"romantic", r"wedding", r"married", r"boyfriend", r"girlfriend", r"partner"],
             exclude=[r"love (it|this|that)\b", r"would love"]),
    Category("pregnancy", "Pregnancy and babies", THEME,
             [r"pregnan", r"baby", r"babies", r"giving birth", r"newborn"]),
    Category("supernatural", "Supernatural", THEME,
             [r"ghost", r"spirit", r"demon", r"angel", r"magic", r"witch", r"supernatural", r"possess", r"haunt", r"portal", r"alien"]),
    Category("disaster", "Disasters", THEME,
             [r"flood", r"tsunami", r"earthquake", r"fire\b", r"burning", r"explosion", r"tornado", r"storm", r"apocalyp", r"end of the world", r"crash"]),
    Category("injury-illness", "Injury and illness", THEME,
             [r"injur", r"hurt", r"wound", r"bleed", r"sick", r"ill(ness)?\b", r"hospital", r"doctor", r"broken (arm|leg|bone)"]),
    Category("transformation", "Transformation", THEME,
             [r"turn(ed|ing) into", r"transform", r"became a", r"shape.?shift", r"morph"]),
    Category("new-rooms", "Hidden rooms and places", THEME,
             [r"(hidden|secret|new|extra) (room|door|floor|passage|staircase)", r"rooms? i (had )?never seen", r"discover(ed)? (a|another) (room|door)"]),
    Category("broken-technology", "Things not working", THEME,
             [r"phone (wouldn'?t|didn'?t|won'?t|doesn'?t) work", r"couldn'?t (dial|call|type|read)", r"(lights?|switch) (wouldn'?t|didn'?t) (work|turn on)", r"screen (was )?(broken|cracked|blank)"]),
    Category("sleep-paralysis", "Sleep paralysis", THEME,
             [r"sleep paralysis", r"couldn'?t move.{0,40}(bed|room)", r"presence in (my|the) room", r"pressure on my chest"]),
    Category("false-awakening", "False awakening", THEME,
             [r"false awakening", r"(woke|wake) up.{0,60}(still|was) (dreaming|in the dream)", r"thought i (had )?woke? up"]),
    Category("lucid", "Lucid awareness", THEME,
             [r"lucid", r"(realis|realiz)ed (i was|it was a) dream", r"knew i was dreaming", r"reality check", r"became aware"]),

    # ---- Settings ----
    Category("home", "Home", SETTING,
             [r"my (house|home|room|bedroom|kitchen|apartment|flat)", r"childhood home", r"my parents'? (house|home)", r"living room"]),
    Category("water", "Water and the sea", SETTING,
             [r"ocean", r"\bsea\b", r"underwater", r"swim", r"river", r"lake", r"beach", r"waves?\b", r"drown"]),
    Category("nature", "Nature", SETTING,
             [r"forest", r"woods\b", r"jungle", r"mountain", r"field", r"garden", r"desert", r"meadow", r"trees?\b", r"cave"]),
    Category("city", "City and streets", SETTING,
             [r"\bcity\b", r"street", r"road", r"town", r"market", r"building", r"traffic", r"mall"]),
    Category("workplace", "Work", SETTING,
             [r"office", r"my (job|work|boss|colleague|coworker|manager)", r"at work", r"meeting", r"lab\b", r"laboratory"]),
    Category("travel", "Travel and vehicles", SETTING,
             [r"\bcar\b", r"\bbus\b", r"train", r"airport", r"plane", r"flight", r"driv(e|ing)", r"journey", r"trip\b", r"station", r"boat", r"ship"]),
    Category("sky-space", "Sky and space", SETTING,
             [r"\bsky\b", r"clouds?\b", r"\bspace\b", r"planet", r"\bstars?\b", r"\bmoon\b", r"galax", r"universe"]),

    # ---- Characters ----
    Category("family", "Family", CHARACTER,
             [r"\bmom\b", r"\bmum\b", r"mother", r"\bdad\b", r"father", r"\bparents?\b", r"sister", r"brother", r"sibling", r"grand(ma|pa|mother|father|parents)", r"aunt", r"uncle", r"cousin", r"\bson\b", r"daughter", r"family",
              # Common Hindi/Indian kinship words
              r"\bmaa\b", r"\bpapa\b", r"\bnani\b", r"\bnana(ji)?\b", r"\bdadi\b", r"\bdada(ji)?\b",
              r"\bbhai(ya)?\b", r"\bdidi\b", r"\bchacha\b", r"\bchachi\b", r"\bmausi\b", r"\bmama(ji)?\b", r"\bbua\b"],
             exclude=[r"family of \w+", r"a family (of|that)"]),
    Category("friends", "Friends", CHARACTER,
             [r"friends?\b", r"best friend", r"classmate", r"roommate"]),
    Category("strangers", "Strangers", CHARACTER,
             [r"stranger", r"someone i (didn'?t|don'?t) know", r"unknown (man|woman|person|people)", r"a (man|woman|figure) i"]),
    Category("animals", "Animals", CHARACTER,
             [r"\bdogs?\b", r"\bcats?\b", r"snake", r"spider", r"bird", r"horse", r"lion", r"tiger", r"wolf", r"wolves", r"bear\b", r"fish", r"animal", r"insect", r"shark", r"elephant",
              r"whales?\b", r"dolphin", r"\bcows?\b", r"monkey", r"peacock", r"owl", r"rabbit", r"mouse", r"\brats?\b"]),
    Category("deceased", "People who have passed away", CHARACTER,
             [r"(late|dead|deceased) (grand(ma|pa|mother|father)|mother|father|mom|dad|friend|nani|nana|dadi|dada)", r"who (has |had )?(died|passed away)", r"passed away"]),
    Category("creatures", "Monsters and creatures", CHARACTER,
             [r"monster", r"creature", r"zombie", r"shadow (figure|person|man)", r"dragon", r"beast"]),
    Category("famous", "Famous people", CHARACTER,
             [r"celebrit", r"famous", r"actor", r"actress", r"singer", r"president", r"prime minister"]),
]

BY_SLUG = {c.slug: c for c in CATEGORIES}

_compiled = {
    c.slug: (
        [re.compile(r"(?<![a-z])" + p, re.I) for p in c.patterns],
        [re.compile(p, re.I) for p in c.exclude],
    )
    for c in CATEGORIES
}


def classify(text):
    """
    Return {slug: [matched words]} for every category that applies to `text`.
    """
    text = " ".join(text.split())
    results = {}
    for cat in CATEGORIES:
        patterns, excludes = _compiled[cat.slug]
        cleaned = text
        for ex in excludes:
            cleaned = ex.sub(" ", cleaned)
        matches = []
        for p in patterns:
            matches.extend(m.group(0).strip().lower() for m in p.finditer(cleaned))
        if len(matches) >= cat.min_hits:
            # Keep unique matches, in order.
            results[cat.slug] = list(dict.fromkeys(matches))[:5]
    return results


def classify_dream(dream):
    return classify(f"{dream.title}. {dream.content}")
