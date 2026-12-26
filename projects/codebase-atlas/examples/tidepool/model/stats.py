from statistics import fmean
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from .sample import Sample


def average_height(samples: list["Sample"]) -> float | None:
    return fmean(s.height_cm for s in samples) if samples else None
