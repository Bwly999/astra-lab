/* All traversals use resolved local imports. Inferred calls never enter these lists. */
const AtlasGraph = (() => {
  const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const key = (from, to) => from + '\0' + to;
  const by = (paths, factory) => new Map(paths.map((p) => [p, factory()]));

  function index(snapshot, includeTypes = true) {
    if (!snapshot) return null;
    const files = new Map(snapshot.files.map((f) => [f.path, f]));
    const paths = [...files.keys()].sort(order);
    const forward = by(paths, () => []),
      reverse = by(paths, () => []);
    const incomingCalls = by(paths, () => []);
    const modules = new Map(),
      edges = new Map();
    const external = [],
      missing = [],
      unavailable = [];
    for (const path of paths) {
      const file = files.get(path);
      if (!modules.has(file.module)) modules.set(file.module, []);
      modules.get(file.module).push(path);
      if (file.status !== 'ok') unavailable.push(path);
      for (const call of file.calls) {
        incomingCalls.get(call.target)?.push({ from: path, call });
      }
      for (const dep of file.imports) {
        if (dep.typeOnly && !includeTypes) continue;
        const target = dep.target;
        if (dep.resolution !== 'local' || !files.has(target)) {
          (dep.resolution === 'external' ? external : missing).push({ from: path, dep });
          continue;
        }
        const id = key(path, target);
        if (!edges.has(id)) {
          edges.set(id, { from: path, to: target, evidence: [], typeOnly: true });
          forward.get(path).push(target);
          reverse.get(target).push(path);
        }
        const edge = edges.get(id);
        edge.evidence.push(dep);
        edge.typeOnly &&= dep.typeOnly;
      }
    }
    for (const paths of forward.values()) paths.sort(order);
    for (const paths of reverse.values()) paths.sort(order);
    const graph = {
      snapshot,
      paths,
      files,
      modules,
      forward,
      reverse,
      edges,
      incomingCalls,
      external,
      missing,
      unavailable,
      includeTypes,
    };
    graph.components = components(graph);
    graph.cycles = graph.components
      .filter((c) => c.length > 1 || edges.has(key(c[0], c[0])))
      .sort((a, b) => b.length - a.length || order(a[0], b[0]));
    return graph;
  }

  // Iterative Kosaraju. Long generated chains should not depend on JS call stack size.
  function components(graph) {
    const visited = new Set(),
      finished = [],
      result = [];
    for (const path of graph.paths) {
      if (visited.has(path)) continue;
      const stack = [[path, 0]];
      visited.add(path);
      while (stack.length) {
        const top = stack[stack.length - 1],
          out = graph.forward.get(top[0]);
        if (top[1] < out.length) {
          const next = out[top[1]++];
          if (!visited.has(next)) {
            visited.add(next);
            stack.push([next, 0]);
          }
        } else {
          finished.push(stack.pop()[0]);
        }
      }
    }
    visited.clear();
    while (finished.length) {
      const first = finished.pop();
      if (visited.has(first)) continue;
      const component = [],
        stack = [first];
      visited.add(first);
      while (stack.length) {
        const item = stack.pop();
        component.push(item);
        for (const next of graph.reverse.get(item)) {
          if (visited.has(next)) continue;
          visited.add(next);
          stack.push(next);
        }
      }
      result.push(component.sort(order));
    }
    return result;
  }

  function path(graph, start, end, allowed = null) {
    if (!graph?.files.has(start) || !graph.files.has(end)) return null;
    if (allowed && (!allowed.has(start) || !allowed.has(end))) return null;
    const queue = [start],
      parent = new Map([[start, null]]);
    for (let i = 0; i < queue.length; i++) {
      const here = queue[i];
      if (here === end) {
        const chain = [];
        for (let x = here; x != null; x = parent.get(x)) chain.push(x);
        return chain.reverse();
      }
      for (const next of graph.forward.get(here)) {
        if (parent.has(next) || (allowed && !allowed.has(next))) continue;
        parent.set(next, here);
        queue.push(next);
      }
    }
    return null;
  }

  function cycle(graph, component, start = component[0]) {
    const allowed = new Set(component);
    const neighbor = graph.forward.get(start).find((x) => allowed.has(x) && x !== start) ?? start;
    if (!graph.edges.has(key(start, neighbor))) return null;
    const back = path(graph, neighbor, start, allowed);
    return back ? [start, ...back] : null;
  }

  function impact(graph, seeds) {
    const parent = new Map(),
      distance = new Map(),
      queue = [];
    if (graph)
      for (const p of [...new Set(seeds)].sort(order)) {
        if (!graph.files.has(p)) continue;
        queue.push(p);
        parent.set(p, null);
        distance.set(p, 0);
      }
    for (let i = 0; i < queue.length; i++) {
      const here = queue[i];
      for (const next of graph.reverse.get(here)) {
        if (parent.has(next)) continue;
        parent.set(next, here);
        distance.set(next, distance.get(here) + 1);
        queue.push(next);
      }
    }
    function witness(consumer) {
      if (!parent.has(consumer)) return null;
      const chain = [];
      for (let x = consumer; x != null; x = parent.get(x)) chain.push(x);
      return chain;
    }
    return { parent, distance, queue, witness };
  }

  // Never walk a union graph. Edges from different revisions can create fictional routes.
  function compare(base, head, seeds) {
    const before = impact(base, seeds),
      after = impact(head, seeds);
    const delta = new Map();
    for (const name of new Set([...before.queue, ...after.queue])) {
      delta.set(name, !before.parent.has(name) ? 'new' : !after.parent.has(name) ? 'lost' : 'both');
    }
    return { before, after, delta };
  }

  function difference(base, head) {
    const added = [],
      deleted = [],
      modified = [];
    if (base && head) {
      for (const [id, edge] of head.edges) {
        const old = base.edges.get(id);
        if (!old) added.push(edge);
        else if (old.typeOnly !== edge.typeOnly) modified.push({ before: old, after: edge });
      }
      for (const [id, edge] of base.edges) if (!head.edges.has(id)) deleted.push(edge);
    }
    return { added, deleted, modified };
  }

  function moduleGraph(graph, visible) {
    const groups = new Map(),
      connections = new Map();
    for (const p of visible) {
      const dir = graph.files.get(p).module;
      if (!groups.has(dir)) groups.set(dir, []);
      groups.get(dir).push(p);
    }
    for (const edge of graph.edges.values()) {
      if (!visible.has(edge.from) || !visible.has(edge.to)) continue;
      const from = graph.files.get(edge.from).module,
        to = graph.files.get(edge.to).module;
      if (from === to) continue;
      const id = key(from, to);
      if (!connections.has(id)) connections.set(id, { from, to, edges: [], typeOnly: true });
      const conn = connections.get(id);
      conn.edges.push(edge);
      conn.typeOnly &&= edge.typeOnly;
    }
    return { groups, connections };
  }

  // Collapse SCCs, then assign longest-path ranks on the resulting DAG.
  function ranks(graph) {
    const ids = new Map(),
      rank = graph.components.map(() => 0);
    const outgoing = graph.components.map(() => new Set()),
      indegree = rank.slice();
    graph.components.forEach((members, id) => members.forEach((p) => ids.set(p, id)));
    for (const { from, to } of graph.edges.values()) {
      const a = ids.get(from),
        b = ids.get(to);
      if (a !== b && !outgoing[a].has(b)) {
        outgoing[a].add(b);
        indegree[b]++;
      }
    }
    const queue = indegree.flatMap((n, i) => (n === 0 ? [i] : []));
    for (let i = 0; i < queue.length; i++) {
      const a = queue[i];
      for (const b of outgoing[a]) {
        rank[b] = Math.max(rank[b], rank[a] + 1);
        if (--indegree[b] === 0) queue.push(b);
      }
    }
    return new Map(graph.paths.map((p) => [p, rank[ids.get(p)]]));
  }

  // A bounded, undirected neighborhood is for display only. Directed queries use
  // the complete graph even when the camera shows a smaller working set.
  function neighborhood(graph, start, depth = 1, limit = 320, allowed = null) {
    if (!graph.files.has(start)) return new Set();
    const seen = new Set([start]),
      queue = [[start, 0]];
    for (let i = 0; i < queue.length && seen.size < limit; i++) {
      const [node, level] = queue[i];
      if (level >= depth) continue;
      for (const neighbors of [graph.forward.get(node), graph.reverse.get(node)]) {
        for (const next of neighbors) {
          if (seen.size >= limit) break;
          if (seen.has(next) || (allowed && !allowed.has(next))) continue;
          seen.add(next);
          queue.push([next, level + 1]);
        }
      }
    }
    return seen;
  }

  function match(file, raw, changes, cycles) {
    const query = raw.toLowerCase().trim();
    if (!query) return true;
    return query.split(/\s+/).every((term) => {
      const negative = term.startsWith('-') && term.length > 1;
      const word = negative ? term.slice(1) : term;
      let pass;
      if (word === 'is:changed') pass = changes.has(file.path);
      else if (word === 'is:cycle') pass = cycles.has(file.path);
      else if (word === 'is:unavailable') pass = file.status !== 'ok';
      else if (word.startsWith('lang:')) {
        const lang = word.slice(5);
        pass =
          file.language.toLowerCase() ===
          ({ js: 'javascript', ts: 'typescript', py: 'python' }[lang] ?? lang);
      } else if (word.startsWith('dir:')) pass = file.module.toLowerCase().includes(word.slice(4));
      else if (word.startsWith('sym:'))
        pass = file.symbols.some((s) => s.name.toLowerCase().includes(word.slice(4)));
      else
        pass =
          file.path.toLowerCase().includes(word) ||
          file.symbols.some((s) => s.name.toLowerCase().includes(word));
      return pass !== negative;
    });
  }

  return {
    order,
    key,
    index,
    path,
    cycle,
    impact,
    compare,
    difference,
    moduleGraph,
    ranks,
    neighborhood,
    match,
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = AtlasGraph;
