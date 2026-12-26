"""Pure structural tests. Never produce a slide, scene or deck."""
from pathlib import Path
import random
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"src"))
from reading import Graph, exclusive_order


def graph(spec, ids, rng, terms=None):
    nodes = [{"id":a,"name":str(rng.randrange(9)),"owner":"team",
              "type":"start" if k==0 else "end" if k==len(ids)-1 else "action"}
             for k,a in enumerate(ids)]
    edges = [{"id":str(k),"from":ids[i],"to":ids[j],"when":(terms or {}).get((i,j),"condition")}
             for k,(i,j) in enumerate(spec)]
    rng.shuffle(nodes)
    rng.shuffle(edges)
    return Graph({"nodes":nodes,"edges":edges})


class Structure(unittest.TestCase):
    def test_shared_retry_destination(self):
        rng = random.Random(181)
        for n in range(5,11):
            for _ in range(18):
                ids = rng.sample(["X8","B4","R9","T","Q1","96","火","ZX","P7","L","M3","N8"],n)
                spec = [(k,k+1) for k in range(n-1)] + [(k,1) for k in range(2,n-1)]
                g = graph(spec,ids,rng)
                self.assertEqual(g.ids,ids)
                self.assertEqual([e["to"] for e in g.edges if g.back(e)],[ids[1]]*(n-3))
    def test_rejoining_branches(self):
        rng = random.Random(255)
        for _ in range(45):
            ids = rng.sample(["火","R","C4","Q3","8","N","L","P4"],6)
            spec = [(0,1),(0,2),(1,3),(2,3),(3,1),(3,2),(3,4),(4,5)]
            g = graph(spec,ids,rng)
            self.assertEqual(set(g.layers[1]),set(ids[1:3]))
            self.assertEqual({e["to"] for e in g.edges if g.back(e)},set(ids[1:3]))
            self.assertFalse(g.choice)
    def test_partial_returns(self):
        rng = random.Random(144)
        ids = ["X1","A5","Q7","WX","J", "E"]
        trunk = [(0,1),(0,2),(0,3),(1,4),(2,4),(3,4),(4,5)]
        for branches,aligned in [([1,2,3],True),([1,2],False),([1,1,2],False),([1,2,0],False)]:
            g=graph(trunk+[(4,k) for k in branches],ids,rng)
            returns=[e for e in g.out["J"] if g.back(e)]
            self.assertEqual(g.mirrors_branches("J",returns),aligned)
    def test_alternatives(self):
        def order(left,right):
            return exclusive_order([dict(to="X",when=left),dict(to="Y",when=right)])
        self.assertEqual(order("Above ¥2,580","Up to ¥2,580"),["Y","X"])
        self.assertEqual(order("少于 9 个","大于 9 个"),None)
        self.assertEqual(order("超过 15 件","不超过 15 件"),["Y","X"])
        self.assertEqual(order("At least 9","Up to 9"),None)
        self.assertEqual(order("Below $800","At least $900"),None)
        self.assertEqual(order("Below $800","At least ¥800"),None)
        self.assertEqual(order("Rejected","Returned"),None)
    def test_prefix_reachability(self):
        rng = random.Random(182)
        for n in range(5,11):
            for _ in range(12):
                ids = list("ZYQJRNKVWX"[:n])
                arcs = {(rng.randrange(k),k) for k in range(1,n)}
                arcs |= {(rng.randrange(1,n-1),rng.randrange(1,n)) for k in range(n)}
                g = graph(sorted(arcs),ids,rng)
                for i in g.ids[1:]:
                    self.assertTrue(any(g.pos[e["from"]]<g.pos[i] for e in g.inc[i]))


if __name__=="__main__":
    unittest.main(verbosity=2)

