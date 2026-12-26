"""Convert a single title to outlines. No font files needed at runtime."""
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from pathlib import Path
f=TTFont('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',fontNumber=2)
g=f.getGlyphSet()
out=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 5460 1020" fill="currentColor" role="img" aria-label="梦境摄像机">']
for i,k in enumerate('梦境摄像机'):
    p=SVGPathPen(g)
    g[f.getBestCmap()[ord(k)]].draw(p)
    out.append(f'<path transform="translate({i*1115} 880) scale(1 -1)" d="{p.getCommands()}"/>')
out.append('</svg>')
Path('assets/lettering.svg').write_text(''.join(out))
