# Where a set of clips lives. The clips on the Meshy bodies are in this folder's build/ and out/, as they always
# were. Any other pair of bodies is a "set" with a name (CLIP_SET in the environment, set by render_library.py), and
# everything of it is kept apart under out/bodies/<set>/, laid out the same way: build/textured, out/measures,
# out/frames, out/webp, out/checks.json.
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))


def root():
    name = os.environ.get("CLIP_SET", "")
    return os.path.join(ROOT, "out", "bodies", name) if name else ROOT
