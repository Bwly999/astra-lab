"""Optional, offline render step. No runtime dependency on the art tools."""

from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance
import oidn


def clean(img, mix=0.87):
    img = img.convert("RGBA")
    col = (np.asarray(img.convert("RGB"), dtype=np.float32) / 255) ** 2.2
    dst = np.empty_like(col, order="C")
    device = oidn.NewDevice()
    oidn.CommitDevice(device)
    filt = oidn.NewFilter(device, "RT")
    try:
        for name, data in (("color", col), ("output", dst)):
            oidn.SetSharedFilterImage(filt, name, data, oidn.FORMAT_FLOAT3, *img.size)
        oidn.CommitFilter(filt)
        oidn.ExecuteFilter(filt)
        err = oidn.GetDeviceError(device)
        if err:
            raise RuntimeError(f"Failed to denoise: {err}")
    finally:
        oidn.ReleaseFilter(filt)
        oidn.ReleaseDevice(device)
    arr = (dst.clip(0, 1) ** (1 / 2.2) * 255 + 0.5).astype("uint8")
    out = Image.fromarray(arr)
    out = Image.blend(img.convert("RGB"), out, mix)
    out.putalpha(img.getchannel("A"))
    return out


def grade(src, sat=1.14, contrast=1.03, mix=0.85):
    img = clean(Image.open(src), mix)
    img = ImageEnhance.Color(img).enhance(sat)
    img = ImageEnhance.Contrast(img).enhance(contrast)
    return img


if __name__ == "__main__":
    import sys

    for path in sys.argv[1:]:
        path = Path(path)
        grade(path).save(path.with_suffix(".graded.png"))
