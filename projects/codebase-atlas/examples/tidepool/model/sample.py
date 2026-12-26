from dataclasses import dataclass


@dataclass(frozen=True)
class Sample:
    station: str
    time: str
    height_cm: float
    wind: float
