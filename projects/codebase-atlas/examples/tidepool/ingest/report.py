from .reader import read_buoy
from model.stats import average_height


def summarize(rows: list[str]) -> dict:
    readings = read_buoy(rows)
    return {"count": len(readings), "mean": average_height(readings)}
