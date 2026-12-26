"""Optional regeneration of the stage chooser's miniature contact sheet."""

from base64 import b64decode
from io import BytesIO
import os
import shutil
from PIL import Image
from playwright.sync_api import sync_playwright
from build import CORE, bundle, ASSETS


def render():
    page_script = (
        bundle(CORE)
        + """
const canvas=document.createElement('canvas');
canvas.width=360;canvas.height=320;
const v=new CachedStudio(canvas);
const cam=new Camera();
function draw(id) {
  const l=LEVELS[id];
  const w=new ToyWorld(l.pieces);
  cam.level(l.pieces,false);
  cam.size(360,320,1,-16);
  v.load(l.pieces);
  v.draw(w.toys,cam,0);
  return canvas.toDataURL();
}
"""
    )
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get("CHROMIUM") or shutil.which("chromium")
        )
        page = browser.new_page()
        page.set_content("<!DOCTYPE html><script>" + page_script + "</script>")
        count = page.evaluate("LEVELS.length")
        sheet = Image.new("RGBA", (135 * count, 120))
        for i in range(count):
            data = page.evaluate("(i)=>draw(i)", i).split(",")[1]
            image = Image.open(BytesIO(b64decode(data)))
            sheet.paste(image.resize((135, 120), Image.Resampling.LANCZOS), (135 * i, 0))
        browser.close()
    sheet.save(ASSETS / "thumbs.webp", quality=77, method=6)


if __name__ == "__main__":
    render()
