#!/usr/bin/env python3
"""Cross-check AE-1 reports with independent Python code and brute insertion costs.

No Node process or third-party dependency is used. Run without -O.
"""

import argparse
from collections import namedtuple
import json
import math
from pathlib import Path
import sys

Job = namedtuple('Job', 'p d w')
FAMILIES = ('mixed', 'tight', 'loose', 'cluster', 'uneven', 'linked', 'long')
MASK = (1 << 32) - 1


def draws(seed, label):
    state = seed ^ 0x811c9dc5
    for char in label:
        state = ((state ^ ord(char)) * 16777619) & MASK
    while True:
        state = (state + 0x6d2b79f5) & MASK
        v = ((state ^ (state >> 15)) * (state | 1)) & MASK
        v ^= (v + (v ^ (v >> 7)) * (61 | v)) & MASK
        yield v ^ (v >> 14)


def instance(seed, split, family, i):
    source = draws(seed, f'jobs/{split}-{family}-{i + 1:02d}')

    def integer(low, high):
        return low + ((next(source) * (high + 1 - low)) >> 32)

    n = integer(7, 12) if split == 'tiny' else (
        integer(52, 76) if family == 'long' else integer(18, 36))
    jobs = []
    for _ in range(n):
        if family == 'uneven':
            duration = integer(1, 5) if next(source) / (1 << 32) < 0.78 else integer(40, 85)
        else:
            duration = integer(1, 24)
        weight = 1 + 3 * duration // 4 + integer(0, 2) if family == 'linked' else integer(1, 10)
        jobs.append((duration, weight))
    total = sum(p for p, _ in jobs)
    center = integer(*{'tight': (18, 40), 'loose': (70, 93)}.get(family, (35, 75)))
    spread = integer(20, 65)
    result = []
    for duration, weight in jobs:
        if family == 'cluster':
            percent = (22, 51, 86)[integer(0, 2)] + integer(-2, 2)
        else:
            percent = center + integer(-spread, spread)
        result.append(Job(duration, max(0, (total * percent + 50) // 100), weight))
    return result


def cases(seed, split):
    if split == 'tiny':
        return [instance(seed, split, FAMILIES[i % 6], i) for i in range(16)]
    count = {'train': 12, 'validation': 8, 'test': 16}[split]
    families = FAMILIES if split == 'test' else FAMILIES[:3]
    return [instance(seed, split, f, i) for f in families for i in range(count)]


def penalty(order):
    # order is a list of Job tuples, not the engine's order of indices.
    result = t = 0
    for p, d, w in order:
        t += p
        if t > d:
            result += (t - d) * w
    return result


def optimum(jobs):
    # Forward DP, extending a partial schedule one job at a time.
    size = 1 << len(jobs)
    costs = [math.inf] * size
    costs[0] = 0
    for subset in range(size):
        t = sum(job.p for i, job in enumerate(jobs) if (1 << i) & subset)
        for i, (p, d, w) in enumerate(jobs):
            enlarged = subset | (1 << i)
            if enlarged != subset:
                costs[enlarged] = min(costs[enlarged], costs[subset] + w * max(0, t + p - d))
    return costs[-1]


def dispatch(jobs, rule, k):
    def priority(i):
        p, d, w = jobs[i]
        slack = max(0, d - t - p)
        if rule == 'edd':
            return -d
        if rule == 'mdd':
            return -max(p, d - t)
        if rule == 'wmdd':
            return -max(p, d - t) / w
        if rule == 'wspt':
            return w / p
        if rule in ('atc', 'tuned', 'insert', 'sweep'):
            scale = 2 if rule in ('atc', 'insert') else k
            return math.log(w / p) - slack / (scale * mean)
        b = min(1, slack / mean)
        features = (math.log(w), math.log(p), slack / mean, math.log1p(slack / p), b,
                    min(1, max(0, t + p - d) / p), min(1, slack / p),
                    b * math.log(w), b * math.log(p / mean), pressure * slack / mean)
        return sum(g * math.floor(1024 * x + 0.5) for g, x in zip(rule, features))

    remaining = list(range(len(jobs)))
    order = []
    t = 0
    while remaining:
        total = sum(jobs[i].p for i in remaining)
        mean = total / len(remaining)
        pressure = sum(jobs[i].p for i in remaining if jobs[i].d <= t + total / 2) / total
        index = max(remaining, key=priority)
        remaining.remove(index)
        order.append(index)
        t += jobs[index].p
    return order


def solve(jobs, rule, k):
    if rule == 'exact':
        return optimum(jobs)
    indices = dispatch(jobs, rule, k)
    order = [jobs[i] for i in indices]
    value = penalty(order)

    def destinations(source):
        # Full candidate schedules, in destination order. No delta formula.
        shortened = order[:source] + order[source + 1:]
        for dest in range(len(order)):
            trial = shortened[:dest] + [order[source]] + shortened[dest:]
            yield penalty(trial), dest

    def apply(source, dest):
        indices.insert(dest, indices.pop(source))
        order.insert(dest, order.pop(source))

    if rule == 'insert':
        for _ in range(3):
            new, source, dest = min((v, i, j) for i in range(len(jobs)) for v, j in destinations(i))
            if new >= value:
                break
            apply(source, dest)
            value = new
    else:
        visits = [1, 2, 1] if rule == 'sweep' else rule[10:] if isinstance(rule, list) else []
        for code in visits:
            if not code:
                continue
            t = 0
            late = {}
            for i in indices:
                t += jobs[i].p
                late[i] = jobs[i].w * max(0, t - jobs[i].d)
            keys = {3: lambda i: -late[i], 4: lambda i: -jobs[i].p,
                    5: lambda i: jobs[i].w / jobs[i].p, 6: lambda i: jobs[i].d}
            sequence = (indices[:] if code == 1 else indices[::-1] if code == 2 else
                        sorted(range(len(jobs)), key=keys[code]))
            previous = value
            for i in sequence:
                source = indices.index(i)
                new, dest = min(destinations(source))
                if new < value:
                    apply(source, dest)
                    value = new
            if previous == value:
                break
    assert sorted(indices) == list(range(len(jobs)))
    assert order == [jobs[i] for i in indices]
    assert penalty(order) == value
    return value


def normalized(cost, jobs):
    return cost * 100 / (sum(j.p for j in jobs) * sum(j.w for j in jobs))


def check_report(report, full=False):
    assert report['schema'] == 'algorithm-evolution/AE-1'
    seed = report['config']['dataSeed']
    sets = {name: cases(seed, name) for name in ('train', 'validation', 'test', 'tiny')}
    k = report['baselines']['k']
    count = 0

    def verify(record, split, rule, parameter=k, recompute=True):
        nonlocal count
        data = sets[split]
        assert len(record['costs']) == len(data)
        if recompute:
            for i, jobs in enumerate(data):
                expected = solve(jobs, rule, parameter)
                assert record['costs'][i] == expected, (split, i, rule, record['costs'][i], expected)
                count += 1
        mean = sum(normalized(cost, jobs) for cost, jobs in zip(record['costs'], data)) / len(data)
        assert abs(record['mean'] - mean) < 1e-10

    rules = {}
    for group, name in [('evolution', 'winner'), ('control', 'random')]:
        arm = report[group]

        def rank(item):
            return item['train']['mean'], sum(x != 0 for x in item['genes']), item['id']

        pool = sorted((item for item in arm['log'] if 'train' in item), key=rank)
        assert len(pool) == arm['accepted']
        top = sorted(pool[:6], key=lambda item: (item['validation']['mean'], rank(item)))
        assert [item['id'] for item in top] == arm['finalists']
        rules[name] = top[0]['genes']
        for i, candidate in enumerate(pool):
            genes = candidate['genes']
            assert len(genes) == 13 and all(isinstance(x, int) for x in genes)
            assert all(-24 <= g <= 24 for g in genes[:10])
            assert 1 <= sum(g != 0 for g in genes[:10]) <= 8
            assert all(0 <= g <= 6 for g in genes[10:])
            verify(candidate['train'], 'train', genes, recompute=full or i < 6)
            if i < 6:
                verify(candidate['validation'], 'validation', genes)
            else:
                assert 'validation' not in candidate
            if full and (i + 1) % 100 == 0:
                print(group, i + 1, 'policies checked', file=sys.stderr, flush=True)
    assert report['control']['accepted'] == report['evolution']['accepted']
    baseline = report['baselines']
    assert k == min(baseline['grid'], key=lambda row: row['train']['mean'])['k']
    for row in baseline['grid']:
        verify(row['train'], 'train', 'tuned', row['k'])
    for name, records in baseline['records'].items():
        for split in ['train', 'validation']:
            verify(records[split], split, name)
    assert min(baseline['records'], key=lambda name: baseline['records'][name]['validation']['mean']) == baseline['reference']
    rules['raw'] = rules['winner'][:10] + [0, 0, 0]
    for split in ('test', 'tiny'):
        group = report[split]
        names = set(baseline['records']) | {'winner', 'random', 'insert', 'sweep', 'raw'}
        if split == 'tiny':
            names.add('exact')
        assert set(group['scores']) == names
        selected = group['scores']['winner']
        for name, record in group['scores'].items():
            verify(record, split, rules.get(name, name))
            pairs = list(zip(selected['costs'], record['costs']))
            summary = group['summary']['against'][name]
            assert summary['wins'] == sum(a < b for a, b in pairs)
            assert summary['losses'] == sum(a > b for a, b in pairs)
            assert summary['ties'] == sum(a == b for a, b in pairs)
            assert abs(summary['delta'] - (record['mean'] - selected['mean'])) < 1e-10
            if name == 'exact':
                assert all(a >= b for a, b in pairs)
    return count


def check_study(report, study):
    """Re-solve the frozen-policy study and recompute its two paired aggregates."""
    assert study['config'] == report['config']
    assert study['reference'] == report['baselines']['reference']
    assert study['k'] == report['baselines']['k']
    rules = {}
    for group, label in [('evolution', 'winner'), ('control', 'random')]:
        arm = report[group]
        rules[label] = arm['log'][arm['finalists'][0] - 1]['genes']
        assert study['frozen'][label] == rules[label]
    rules['raw'] = rules['winner'][:10] + [0, 0, 0]
    names = set(report['test']['scores'])
    seeds = [i for i in range(31001, 31010) if i != report['config']['dataSeed']][:8]
    assert [row['seed'] for row in study['bySeed']] == seeds
    aggregates = {group: {name: [] for name in names} for group in ('overall', 'unseen')}
    for row in study['bySeed']:
        assert set(row['scores']) == names
        data = cases(row['seed'], 'test')
        for key, item in row['scores'].items():
            values = [solve(queue, rules.get(key, key), study['k']) for queue in data]
            assert values == item['costs'], (row['seed'], key)
            delays = [normalized(v, q) for q, v in zip(data, values)]
            assert abs(item['mean'] - sum(delays) / 112) < 1e-10
            aggregates['overall'][key].extend(delays)
            aggregates['unseen'][key].extend(delays[48:])
    for group, methods in aggregates.items():
        for key, costs in methods.items():
            base = methods['winner']
            pair = study[group][key]
            assert pair['n'] == len(costs)
            assert pair['wins'] == sum(a < b for a, b in zip(base, costs))
            assert pair['losses'] == sum(a > b for a, b in zip(base, costs))
            assert pair['ties'] == sum(a == b for a, b in zip(base, costs))
            assert abs(pair['delta'] - (sum(costs) - sum(base)) / len(costs)) < 1e-10
    return len(seeds) * 112 * len(names)


def main():
    if not __debug__:
        raise SystemExit('Run without -O so that the cross-checks are enabled.')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file', type=Path, nargs='?', default=Path(__file__).resolve().parents[1] / 'demo/reference.json')
    parser.add_argument('--full', action='store_true', help='also solve all non-finalist training queues')
    parser.add_argument('--study', type=Path, help='Optional frozen-study record to check')
    args = parser.parse_args()
    data = json.loads(args.file.read_text(encoding='utf-8'))
    count = check_report(data, args.full)
    print(f'Python oracle verified {count:,} schedule scores, both finalist lists and held-out comparisons.', flush=True)
    if args.study:
        extra = check_study(data, json.loads(args.study.read_text(encoding='utf-8')))
        print(f'Python oracle verified {extra:,} additional frozen-study schedule scores.')


if __name__ == '__main__':
    main()
