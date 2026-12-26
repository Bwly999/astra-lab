"""Read an Arena export locally. Only the chosen style reaches the compiler."""
from check_deck import check


def winner(export, manifest, ids):
    check(export["schema"] == "astra.personal.arena/1" and export["case"] == manifest["case"],
          "请选择同一案例的个人排序 JSON")
    eligible = {entry["id"] for entry in export["objective"]
                if entry["pass"] and all(entry["tests"].get(t) for t in ("facts", "bounds", "size", "contrast"))}
    ratings = {key: 1500 for key in ids}
    played = {key: 0 for key in ids}
    for event in export["history"]:
        a, b, picked = (event[k] for k in ("a", "b", "choice"))
        check(a in ids and b in ids and a != b and picked in {"a", "b", "skip", "tie"},
              "个人排序中存在无效记录")
        if picked == "skip":
            continue
        outcome = {"a": 1, "b": 0, "tie": .5}[picked]
        diff = 32 * (outcome - 1 / (1 + 10 ** ((ratings[b] - ratings[a]) / 400)))
        ratings[a] += diff
        ratings[b] -= diff
        played[a] += 1
        played[b] += 1
    valid = [k for k in ids if played[k] and k in eligible]
    check(valid and sum(played.values()) == 2 * export["rated"], "没有有效投票，请先参与盲选")
    ranking = {r["id"]: r for r in export["ranking"]}
    for key in valid:
        check(played[key] == ranking[key]["played"] and abs(ratings[key] - ranking[key]["elo"]) < .0001,
              "导出分数与投票记录不符")
    # Equal ratings retain the Arena catalogue order.
    return max(valid, key=ratings.get)
