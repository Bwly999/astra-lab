"""Public, deterministic transformations of the second case.

An optional evaluator-selected seed exposes a different transfer problem
without disclosing private fixtures. This is a small family, not a holdout.
"""

from copy import deepcopy
from datetime import date, timedelta
from hashlib import sha256


def checked_seed(value):
    if value is not None and (type(value) is not int or not 0 <= value <= 2**31 - 1):
        raise ValueError("Choose an integer challenge seed between 0 and 2147483647")
    return value


def variant(name, original, seed):
    if checked_seed(seed) is None:
        return original
    f = deepcopy(original)
    entropy = iter(sha256(f"astra-v1/{name}/{seed}".encode("ascii")).digest())

    def draw(n):
        return next(entropy) % n

    def rotate(items):
        i = 1 + draw(len(items) - 1)
        return items[i:] + items[:i]

    if name == "afterlight":
        f.update(
            edition=4 + draw(8),
            doors=f"{17 + draw(6)}:{5 * draw(12):02d}",
            minutes=100 + 5 * draw(50),
            lineup=rotate(f["lineup"]),
            date=str(date(2028, 1, 1) + timedelta(days=draw(256))),
        )
    elif name == "marks":
        f["signs"] = rotate(f["signs"])
        f["place"] = ("West", "Upper", "East")[draw(3)] + " Wetlands"
    elif name == "tide":
        for record in f["records"]:
            old = record["cm"]
            if old is not None:
                value = 25 + draw(11) if old > 0 else -6 - draw(10) if old < 0 else 0
                record.update(cm=value, low=value - draw(5) - 1, high=value + 1 + draw(5))
        f["records"] = rotate(f["records"])
    elif name == "relay":
        for node in f["steps"]:
            node["minutes"] = 6 + draw(37)
        f["edges"] = rotate(f["edges"])
    elif name == "briefing":
        f["options"] = rotate(f["options"])
        f["budget"] = 500 + draw(180)
        for bid in f["options"]:
            bid.update(sessions=8 + draw(7), cost=490 + draw(160))
    elif name == "ferry":
        rows = f["rows"]
        for _ in range(1 + draw(3)):
            rows = ["".join(col) for col in zip(*reversed(rows))]
        f["rows"] = rows
    elif name == "press":
        f["jobs"] = rotate(f["jobs"])
        f["setup"] = 1 + draw(5)
        # Keep seven ink units free. Both failure modes stay independently reachable.
        f["budget"] = 7 + sum(f["setup"] + j["copies"] * j["cost"] for j in f["jobs"])
    elif name == "vessel":
        f.update(yaw=draw(180) * 2, sides=8 + draw(6), step=50 + draw(26))
        for ring in f["sections"]:
            ring[1] += draw(5) - 2
    elif name == "loom":
        f.update(seed=1 + 256 * draw(200) + draw(256), palette=rotate(f["palette"]))
    elif name == "salvage":
        f["records"] = rotate(f["records"])
        f["records"].append(
            {"code": f"QZ-{draw(100):02d}", "name": "Coral bean", "count": 100 + draw(200), "rev": draw(100)}
        )
    else:
        raise ValueError("No input transformation for this task")
    return f
