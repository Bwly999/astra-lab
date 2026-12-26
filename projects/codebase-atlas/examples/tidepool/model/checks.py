from math import isfinite

from .sample import Sample


def valid(sample: Sample) -> bool:
    return isfinite(sample.height_cm) and abs(sample.wind) <= 120
