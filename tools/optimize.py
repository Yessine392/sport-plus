import sys, os
from PIL import Image

SRC, DST = sys.argv[1], sys.argv[2]
MAX_W = 560
before = after = n = 0
for root, _, files in os.walk(SRC):
    for f in sorted(files):
        if not f.lower().endswith('.jpg'):
            continue
        sp = os.path.join(root, f)
        rel = os.path.relpath(sp, SRC)
        dp = os.path.join(DST, rel)
        os.makedirs(os.path.dirname(dp), exist_ok=True)
        before += os.path.getsize(sp)
        im = Image.open(sp)
        im = im.convert('RGB')
        if im.width > MAX_W:
            im = im.resize((MAX_W, round(im.height * MAX_W / im.width)), Image.LANCZOS)
        im.save(dp, 'JPEG', quality=78, optimize=True, progressive=True)
        after += os.path.getsize(dp)
        n += 1
print(f"{n} images : {before/1e6:.1f} Mo -> {after/1e6:.1f} Mo ({100-after/before*100:.0f} % de gain)")
