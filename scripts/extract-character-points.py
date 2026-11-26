"""Extract original black pixels without tracing or redrawing. Requires Pillow.

Run from the project root: python3 scripts/extract-character-points.py
The input JPGs are the nine original conversation attachments, saved byte-for-byte.
Only the black artwork is sampled. Uniform normalization preserves its proportions.
"""
from pathlib import Path
import json
import math
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
NAMES = ['별 이마 호랑이', '동그란 귀 백호', '하트 눈썹 사자', '작은 뿔 하얀 친구', '긴 귀 토끼', '동글동글 곰', '하트 집게 게', '말랑한 푸딩', '파란 모자 고양이']
result = []
for index, name in enumerate(NAMES, 1):
    source = ROOT / 'public' / 'characters' / f'face-{index:02d}.jpg'
    image = Image.open(source).convert('RGB')
    width, height = image.size
    # Test all channels, so colored cheeks, blue fur, and the brown cap stay out.
    pixels = image.load()
    black = {(x, y) for y in range(height) for x in range(width)
             if max(pixels[x, y]) < 85}
    if not black:
        raise ValueError(f'No black artwork in {source}')
    left = min(x for x, y in black)
    top = min(y for x, y in black)
    right = max(x for x, y in black)
    bottom = max(y for x, y in black)
    spacing = max(2, math.ceil(math.sqrt(len(black) / 1400)))
    cells = {}
    for x, y in black:
        key = ((x - left) // spacing, (y - top) // spacing)
        cells.setdefault(key, []).append((x, y))
    points = []
    for (cx, cy), samples in sorted(cells.items()):
        # Deterministic jitter within the original black region avoids a rigid
        # dotted grid, while never moving a spark outside the source artwork.
        x, y = min(samples, key=lambda point: (((point[0] * 73856093) ^ (point[1] * 19349663) ^ (index * 83492791)) & 0xffffffff, point[0], point[1]))
        coverage = max(.25, len(samples) / spacing ** 2)
        # Every coordinate is an actual original black pixel, including edge cells.
        assert max(pixels[x, y]) < 85
        points.append([x, y, round(coverage, 2)])
    result.append({'name': name, 'source': f'/characters/face-{index:02d}.jpg',
                   'width': width, 'height': height,
                   'bounds': [left, top, right, bottom], 'points': points})
    print(f'{name}: {len(points)} sparks, {len(black)} original black pixels')
output = ROOT / 'src' / 'assets' / 'character-points.json'
output.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')) + '\n')
