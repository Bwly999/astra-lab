from model.sample import Sample


def decode_row(row: str) -> Sample:
    station, timestamp, height, wind = row.strip().split(",")
    return Sample(station, timestamp, float(height), float(wind))
