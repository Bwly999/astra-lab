"""Local unit tests only. No deck creation or alternative evaluation."""
from pathlib import Path
import random
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1] / "src"))
from analysis import Graph, cue, split_rows
from relations import select, quantity, table_options
from reflow import layout as compact_layout
from register import measure_row
from paths import simple
from surface import Page, horizon
from surface import face, width, wrapped


def graph(keys, pairs, seed=7):
    r = random.Random(seed)
    nodes = [dict(id=k,type="start" if k==keys[0] else ("end" if k==keys[-1] else "action"))
             for k in keys]
    edges = [{"id":str(i),"from":keys[j],"to":keys[k],"when":"condition"} for i,(j,k) in enumerate(pairs)]
    r.shuffle(nodes)
    r.shuffle(edges)
    return Graph(dict(nodes=nodes,edges=edges))


class Paths(unittest.TestCase):
    def test_feedback_fan(self):
        # Two independent failures point back to a shared earlier stage.
        keys = ["K2","H","N2","B","A","X9"]
        connections = [(0,1),(1,2),(2,3),(3,4),(4,5),(3,1),(4,1)]
        for seed in range(6):
            g = graph(keys, connections, seed)
            self.assertEqual(g.order, keys)
            self.assertEqual([(e["from"],e["to"]) for e in g.returns],[("B","H"),("A","H")])

    def test_parallel_return(self):
        keys = ["X","R2","K","J","Y","B3"]
        g = graph(keys,[(0,2),(0,1),(1,3),(2,3),(3,2),(3,1),(3,4),(4,5)])
        self.assertEqual(g.layers,[["X"],["K","R2"],["J"],["Y"],["B3"]])
        self.assertEqual(len(g.returns),2)

    def test_skip_links(self):
        keys = ["H","P","Q","E","A"]
        g = graph(keys,[(0,3),(0,1),(1,2),(2,3),(3,4)])
        self.assertEqual(g.returns,[])
        self.assertEqual(g.order,keys)

    def test_branch_cases(self):
        r=random.Random(139)
        for _ in range(50):
            n = r.randint(5,10)
            keys=r.sample(list("EHFQMZJPRW"),n)
            chain = [(j,j+1) for j in range(n-1)]
            extra = [(r.randrange(1,n-1),r.randrange(1,n)) for _ in range(6)]
            g=graph(keys,chain+extra)
            self.assertTrue(all(g.before(v) for v in g.order if v!=keys[0]))
            self.assertTrue(all(g.forward(v) for v in g.order if v!=keys[-1]))
            self.assertEqual(sum(len(g.forward(v)) for v in g.order)+len(g.returns),len(chain+extra))


    def test_aligned_lanes(self):
        keys = ["X2", "C", "A", "A9", "Y", "D"]
        g=graph(keys, [(0,1),(0,2),(1,3),(2,4),(3,5),(4,5),(0,5),(5,1)])
        self.assertTrue(simple(g))
        self.assertEqual(g.layers[1],["A","C"])
        self.assertEqual(g.layers[2],["Y","A9"])
        self.assertEqual([(e["from"],e["to"]) for e in g.extras],[("X2","D"),("D","C")])

    def test_irregular_graph(self):
        g=graph(list("HMPSXQ"),[(0,1),(0,2),(1,3),(2,4),(2,3),(3,5),(4,5)])
        self.assertFalse(simple(g))


def record(**fields):
    row=dict(id="s",name="Uptown travel",value="23 min",comparison="+3 min",note="Timing sample.",priority="alert")
    row.update(fields)
    return row


class Examples(unittest.TestCase):
    def test_cue(self):
        cases=[
            (dict(name="Actual receipts",value="£50,000",comparison="−15% vs forecast"),"reported"),
            (dict(name="Expected payment",value="£20k",comparison="−£3k vs actuals"),"forecast"),
            (dict(name="预计费用",value="¥1,000",comparison="较预算下降"),"forecast"),
            (dict(value="—",comparison="No estimate"),"unknown"),
            (dict(value="Not observed",comparison="No estimate"),"unknown"),
            (dict(name="Model X orders",value="4,900",comparison="+1%"),"alert"),
            (dict(value="43 kg",comparison="No baseline"),"basis"),
            (dict(value="43 kg",comparison="N/A"),"basis"),
            (dict(value="Not mature",comparison="No estimate"),"pending"),
            (dict(value="<12",comparison="Suppressed"),"suppressed"),
        ]
        for kwargs,label in cases:
            self.assertEqual(cue(record(**kwargs)),label)

    def test_forbid_false_scales(self):
        base=record()
        other=record(name="Downtown travel",value="18 min",priority="normal")
        self.assertIsNotNone(select([base,other]))
        for delta in (dict(value="18 h"),dict(value="18%"),dict(value="−18 min"),
                      dict(value="Approx. 18 min"),dict(value="18–25 min"),
                      dict(name="Mean travel"),dict(comparison="Not comparable"),
                      dict(comparison="±3 kg"),dict(comparison="±5 min")):
            self.assertIsNone(select([base,dict(other,**delta)]),delta)

    def test_matching_units(self):
        self.assertEqual(quantity(record(value="1,231.0 kg",comparison="±2.5 kg")).delta,2.5)
        self.assertIsNone(quantity(record(value="3 km",comparison="±4 km")))
        self.assertIsNone(quantity(record(value="1 km",comparison="±30 m")))

    def test_long_records_without_rendering(self):
        page=Page({"language":"zh"})
        page.bottom=345
        data=[record(id=str(i),name="较长的中文指标名称和不同的比较细则与时间规则"*4,
                     value="¥123,456,750.30–872,032,187.90",
                     comparison="按目标修订后的实际执行情况比较值 −4.60 个百分点",
                     note="需要注意有一定的覆盖范围，表示有些数据我们还未获得，这类属于已知不可比的异常状态，统计时请注意范围。"*4)
              for i in range(12)]
        fixed=[measure_row(page,m,11)["h"] for m in data]
        self.assertIsNone(split_rows(fixed,page.room-25,3))
        records,cuts=compact_layout(page,None,data,11)
        self.assertEqual(cuts,[(0,4),(4,8),(8,12)])
        for h,strips in records:
            self.assertLessEqual(h,81)
            value=strips[0].cells[1].label.text
            self.assertIn("¥123,456,750.30",value)
            self.assertIn("872,032,187.90",value)

    def test_repeated_owner_and_wide_branch(self):
        keys=["X","4","MA","W","N2","U3","P","V","23","MP"]
        g=graph(keys, [(0,i) for i in range(1,9)]+[(i,9) for i in range(1,9)]+[(5,0)])
        page=Page({"language":"en"})
        page.bottom=333
        for v in g.order:
            g.nodes[v].update(name="Record approval "+v,owner="Shared unit",
                              detail="Identify the pending condition before resuming.")
        blocks,cuts=compact_layout(page,g,g.order,12)
        self.assertIsNotNone(cuts)
        names=[cell.key for _,strips in blocks for st in strips for cell in st.cells]
        self.assertEqual(len(names),len(g.order)*4+len(g.edges)*2)
        self.assertEqual(len(names),len(set(names)))

    def test_table_widths(self):
        page=Page({"language":"en"})
        data=[record(name="A longer label for one measure",value="−£1,560,320.50"),
              record(name="Result",value="Not mature",note="The reporting period is still incomplete.")]
        for _,_,widths,prefix,groups in table_options(page,data,13.5,8):
            self.assertAlmostEqual(sum(widths)+prefix+50,896)
            self.assertEqual(sum(len(g[-1]) for g in groups),len(data))


class Type(unittest.TestCase):
    def test_fullwidth_metrics(self):
        family="Noto Sans CJK SC"
        for size in (11,13.5,15,15.25,22):
            for bold in (True,False):
                for s in ("说明、口径与范围。","发货时，核查到账情况！","（复查）","业绩 −3.4%","Estimated ¥400"):
                    self.assertEqual(width(s,family,bold,size),face(family,bold,size).getlength(s)/4)

    def test_shuffled_words(self):
        from surface import recurrent_pairs
        words=["保留工单记录","核验工单","复查原始记录"]
        self.assertEqual(recurrent_pairs(tuple(words)),recurrent_pairs(tuple(reversed(words))))
        self.assertTrue({"工单","记录"}<=recurrent_pairs(tuple(words)))
        self.assertEqual(horizon(dict(language="en",task="Do not plan for the next three days.",decision="Hold.")),"")

    def test_measure(self):
        self.assertEqual(width("alpha\nbeta","Lato",True,13),width("alpha beta","Lato",True,13))
        for text in ("17.1% test −4.6 pp for short intervals", "括号（示例），检查换行后是否保留标点。"):
            out=wrapped(text,"Noto Sans CJK SC",False,13,108,True)
            self.assertEqual("".join(out.split()),"".join(text.split()))

    def test_unicode_and_window(self):
        p=Page({"language":"en"})
        self.assertEqual(p.label("测试字号",100).font,"Noto Sans CJK SC")
        self.assertEqual(horizon(dict(language="en",task="Keep for the next two weeks.",decision="Keep.")),"Next two weeks")
        self.assertEqual(horizon(dict(language="zh",task="评估下周成本",decision="下周继续")),"")

    def test_pagination(self):
        self.assertEqual(split_rows([45,43,23,25,29],130),[(0,2),(2,5)])
        self.assertIsNone(split_rows([30,105],100))


if __name__=="__main__":
    unittest.main()
