"""Pure reading logic only. No calls to layout or render."""
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"src"))
from overview import find_pair, matching_scope, reported_pair
from paths import select, grouped
from reading import amounts
from reading import basis


def metric(label,value="17 kg",comparison="+4 kg",note="Based on recorded samples.",priority="normal"):
    return dict(id=label,name=label,value=value,comparison=comparison,note=note,priority=priority)


class Facts(unittest.TestCase):
    def test_money(self):
        self.assertEqual(amounts("Reserve $2.5m."),amounts("$2,500,000"))
        self.assertEqual(amounts("$2.5 million"),amounts("$2,500,000"))
        self.assertEqual(amounts("€5 billion"),amounts("€5000m"))
        self.assertFalse(amounts("$2 million to $3 million"))
        for text in ("$0.2–2m","−$50","-$4k","$4k to $8k","$20 – $40","≤ €40","¥70至¥90"):
            self.assertFalse(amounts(text),text)
        self.assertNotEqual(amounts("¥400"),amounts("$400"))
        self.assertEqual(amounts("€27k"),amounts("€27,000"))
        m = [metric(s,"$400") for s in ("Old price","New quote")]+[metric(s) for s in ("Stock","Weight","Loads")]
        c = dict(title="Budget",task="Check costs",metrics=m,decision="Set aside $400.")
        self.assertFalse(select(c)[2])
        c["metrics"][0]["value"]="−$400"
        self.assertEqual(select(c)[2],{"New quote"})
    def test_scope(self):
        n = metric("Expected annual savings","€22k")
        q = metric("Hours avoided","4",comparison="Model only",note="No savings booked yet.")
        self.assertEqual(matching_scope([n,q]),(n,q))
        self.assertFalse(matching_scope([n,q,metric("Expected weekly saving","€1k")]))
        self.assertFalse(matching_scope([n,dict(q,note="No expenses booked.")]))
        self.assertFalse(matching_scope([n,q,dict(q,id="other",note="Savings booked later.")]))
        self.assertFalse(matching_scope([n,dict(q,note="Savings are possible.")]))
    def test_units(self):
        p = metric("Urban service duration","12 min","±2 min",priority="alert")
        q = metric("Rural service duration","40 min","±4 min")
        self.assertEqual(find_pair([p,q]),[p,q])
        for alt in [dict(q,comparison="±5 pp"),dict(q,value="40 s",comparison="±4 s"),
                    dict(q,value="≤40 min"),dict(q,name="Rural transfer cost"),dict(q,value="−40 min")]:
            self.assertFalse(find_pair([p,alt]))
        for warning in ("Different definitions apply.","The method has changed.","比较的分母不同。","估算采用不同的口径。"):
            self.assertFalse(find_pair([p,dict(q,note=warning)]))
        self.assertFalse(reported_pair([p,q]))
        l = dict(p,comparison="+2 min")
        r = dict(q,comparison="−7 min")
        self.assertTrue(reported_pair([l,r]))
        self.assertFalse(reported_pair([l,dict(r,value="40 s")]))
        self.assertFalse(reported_pair([dict(l,value="20 USD"),dict(r,value="40 USD")]))
        self.assertFalse(reported_pair([l,dict(r,note="Do not compare across divisions.")]))
        self.assertFalse(reported_pair([l,dict(r,name="Mean service duration")]))
        self.assertFalse(reported_pair([l,dict(r,comparison="Not comparable")]))
        self.assertFalse(reported_pair([l,dict(r,note="Model prediction.")]))
    def test_priority_and_model_group(self):
        rows = [metric("Expected production cost","¥600"),
                metric("Expected material cost","¥150"),
                metric("Work hours","4 hours","Model only"),
                metric("Unserved","N/A",priority="alert"),
                metric("Exceptions","6",priority="alert")]
        c = dict(title="Review",decision="Follow up",task="Review exceptions",metrics=rows)
        lead,groups,_,_ = select(c)
        self.assertEqual({m["id"] for m in lead},{"Unserved","Exceptions"})
        self.assertEqual([k for k,g in groups],["model"])
        self.assertEqual(len(groups[0][1]),3)
        self.assertEqual(grouped(c,list(reversed(rows[:3]))),groups)
        c["metrics"] += [metric(s+" service hours","4 h") for s in ("One","Two","Three")]
        self.assertTrue(all(m in select(c)[0] for m in lead))
    def test_unknown(self):
        self.assertEqual(basis(metric("A","N/A"),False),"Data gap")
        self.assertEqual(basis(metric("B","Not mature","No estimate"),False),"Not mature")
        self.assertEqual(basis(metric("C","<15","Suppressed"),False),"Suppressed")
        self.assertEqual(basis(metric("D","0","No change"),False),"Context")


if __name__=="__main__":
    unittest.main(verbosity=2)

