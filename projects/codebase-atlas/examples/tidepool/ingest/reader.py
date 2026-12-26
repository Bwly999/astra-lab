from .decode import decode_row
from model.checks import valid
from model.sample import Sample


def read_buoy(rows: list[str]) -> list[Sample]:
    output = []
    for row in rows:
        sample = decode_row(row)
        if valid(sample):
            output.append(sample)
    return output
