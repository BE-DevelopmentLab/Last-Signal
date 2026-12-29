# The pictures of game/items-data.js as .png files, for the Unreal version. Run it with Blender, which reads .webp:
#   blender -b --factory-startup -P tools/unreal/items.py -- <a folder>
import base64, os, re, sys, tempfile
import bpy

out = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
os.makedirs(out, exist_ok=True)
here = os.path.dirname(os.path.abspath(__file__))
text = open(os.path.join(here, "..", "..", "game", "items-data.js"), encoding="utf8").read()
found = re.findall(r'["\']?(\w+)["\']?\s*:\s*["\']data:image/webp;base64,([A-Za-z0-9+/=]+)["\']', text)
with tempfile.TemporaryDirectory() as tmp:
    for name, data in found:
        src = os.path.join(tmp, name + ".webp")
        with open(src, "wb") as f:
            f.write(base64.b64decode(data))
        im = bpy.data.images.load(src)
        im.alpha_mode = "STRAIGHT"
        im.file_format = "PNG"
        im.save(filepath=os.path.join(out, name + ".png"))
print("pictures:", len(found))
