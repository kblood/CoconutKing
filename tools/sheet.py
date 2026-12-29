# Puts pictures side by side: python tools/sheet.py out.png a.png b.png ...
import sys
from PIL import Image
f = sys.argv[2:]; s = Image.new('RGB', (1600, 450 * ((len(f) + 1) // 2)))
for i, n in enumerate(f): s.paste(Image.open(n).convert('RGB').resize((800, 450)), (i % 2 * 800, i // 2 * 450))
s.save(sys.argv[1])
