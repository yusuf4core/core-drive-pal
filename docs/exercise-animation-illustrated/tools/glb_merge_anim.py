# python3 tools/glb_merge_anim.py <rigged .glb> <animation .glb> <out .glb>
# Hyper3D's retargeted animations come as a bare list of the rig's nodes with local rotation and translation keys, no
# hierarchy and no mesh. This copies the animation into the rigged model's own file, matching nodes by name, so that
# any glTF importer reads it as the rig's action.
import json
import struct
import sys


def read(path):
    b = open(path, "rb").read()
    assert b[:4] == b"glTF"
    off, js, binc = 12, None, b""
    while off < len(b):
        n, kind = struct.unpack("<I4s", b[off:off + 8])
        data = b[off + 8:off + 8 + n]
        if kind == b"JSON":
            js = json.loads(data)
        elif kind == b"BIN\x00":
            binc = data
        off += 8 + n
    return js, binc


def write(path, js, binc):
    j = json.dumps(js, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    binc += b"\x00" * (-len(binc) % 4)
    total = 12 + 8 + len(j) + 8 + len(binc)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total))
        f.write(struct.pack("<I4s", len(j), b"JSON") + j)
        f.write(struct.pack("<I4s", len(binc), b"BIN\x00") + binc)


def main():
    base, bbin = read(sys.argv[1])
    anim, abin = read(sys.argv[2])
    bbin += b"\x00" * (-len(bbin) % 4)
    shift = len(bbin)
    nv, na = len(base.get("bufferViews", [])), len(base.get("accessors", []))
    for v in anim["bufferViews"]:
        v = dict(v, buffer=0, byteOffset=v.get("byteOffset", 0) + shift)
        base["bufferViews"].append(v)
    for a in anim["accessors"]:
        base["accessors"].append(dict(a, bufferView=a["bufferView"] + nv))
    by_name = {n.get("name"): i for i, n in enumerate(base["nodes"])}
    names = [n.get("name") for n in anim["nodes"]]
    base.setdefault("animations", [])
    for an in anim["animations"]:
        an = json.loads(json.dumps(an))
        for s in an["samplers"]:
            s["input"] += na
            s["output"] += na
        an["channels"] = [dict(c, target=dict(c["target"], node=by_name[names[c["target"]["node"]]]))
                          for c in an["channels"] if names[c["target"]["node"]] in by_name]
        base["animations"].append(an)
    base["buffers"][0]["byteLength"] = shift + len(abin)
    write(sys.argv[3], base, bbin + abin)
    print("MERGED", sys.argv[3], len(base["animations"]), "animation(s)")


main()
