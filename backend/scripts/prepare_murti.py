"""Convert exterior near-black background of murti-2026.jpg to transparent PNG (edge floodfill)."""
from collections import deque
from pathlib import Path
from PIL import Image

src = Path("frontend/public/assets/murti-2026.jpg")
dst = Path("frontend/public/assets/murti-2026.png")

img = Image.open(src).convert("RGBA")
w, h = img.size
# Resize if very large to keep poster renders super fast & crisp
max_dim = 1400
if max(w, h) > max_dim:
    ratio = max_dim / max(w, h)
    img = img.resize((int(w * ratio), int(h * ratio)), Image.Resampling.LANCZOS)
    w, h = img.size

pixels = img.load()
visited = bytearray(w * h)
q = deque()

def is_bg(r: int, g: int, b: int) -> bool:
    return r <= 24 and g <= 24 and b <= 24

# Seed BFS from all 4 border edges
for x in range(w):
    for y in (0, h - 1):
        idx = y * w + x
        if not visited[idx]:
            r, g, b, _ = pixels[x, y]
            if is_bg(r, g, b):
                visited[idx] = 1
                q.append((x, y))
for y in range(h):
    for x in (0, w - 1):
        idx = y * w + x
        if not visited[idx]:
            r, g, b, _ = pixels[x, y]
            if is_bg(r, g, b):
                visited[idx] = 1
                q.append((x, y))

while q:
    x, y = q.popleft()
    pixels[x, y] = (0, 0, 0, 0)
    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
        if 0 <= nx < w and 0 <= ny < h:
            idx = ny * w + nx
            if not visited[idx]:
                r, g, b, _ = pixels[nx, ny]
                if is_bg(r, g, b):
                    visited[idx] = 1
                    q.append((nx, ny))

# Crop tight to visible murti bounding box
bbox = img.getbbox()
if bbox:
    img = img.crop(bbox)

img.save(dst, "PNG", optimize=True)
print(f"Saved transparent murti PNG: {dst} ({img.size[0]}x{img.size[1]}, {dst.stat().st_size} bytes)")
