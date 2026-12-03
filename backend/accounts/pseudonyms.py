"""Random dreamy pseudonyms, so people don't have to sign up under their real name."""
import secrets

ADJECTIVES = [
    "Silver", "Velvet", "Drowsy", "Lunar", "Misty", "Quiet", "Wandering", "Hidden",
    "Starlit", "Hazy", "Gentle", "Midnight", "Floating", "Amber", "Cobalt", "Sleepy",
    "Distant", "Curious", "Dusky", "Glimmering", "Restless", "Twilight", "Pale", "Secret",
]
NOUNS = [
    "Owl", "Moth", "Comet", "Lantern", "Fox", "Cloud", "Tide", "Willow", "Raven",
    "Nebula", "Feather", "Harbor", "Meadow", "Echo", "Ember", "Firefly", "Pebble",
    "Orbit", "Heron", "Drifter", "Wisp", "Sparrow", "Lotus", "Voyager",
]


def random_pseudonym():
    return f"{secrets.choice(ADJECTIVES)}{secrets.choice(NOUNS)}{secrets.randbelow(900) + 100}"
