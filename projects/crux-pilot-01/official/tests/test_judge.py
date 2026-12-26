"""Mechanical negative controls. No held-out seed and no experimental candidate."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT/"prototype"), str(ROOT/"official")]

from kit.judge import compose, digest, evaluate, snapshot
from kit.export import write_pptx, render
from kit.spec import validate, spans_match, obligations
from kit.inspect_deck import inspect
from development import DEV
import holdout


class Contract(unittest.TestCase):
    def test_data_schema_and_precommitment(self):
        self.assertEqual(len(DEV),8)
        self.assertEqual(len(holdout.MAIN_DATA),8)
        self.assertEqual(len(holdout.MAIN_FLOW),8)
        self.assertEqual(len(holdout.STRESS_DATA),4)
        self.assertEqual(len(holdout.STRESS_FLOW),4)
        for key,c in DEV.items():
            holdout.validate_input(c)
            self.assertEqual(c,json.loads((ROOT/"prototype"/"dev"/(key+".json")).read_text()))
            facts,critical,links = obligations(c)
            self.assertLessEqual(critical,facts.keys())
            self.assertTrue(all(set(link)<=facts.keys() for link in links))
        self.assertFalse(set(i for i,_ in holdout.MAIN_FLOW)&set(i for i,_ in holdout.STRESS_FLOW))
        self.assertFalse(set(x[:2] for x in holdout.MAIN_DATA)&set(x[:2] for x in holdout.STRESS_DATA))

    def test_invalid_scene_rejected(self):
        for bad in [{},{"schema":"scene/1","slides":[]},{"schema":"scene/1","slides":[{"background":"FFFFFF","items":[
                {"kind":"image","href":"external"}]}]}, {"schema":"scene/1","slides":[{"background":"FFFFFF","items":[
                {"kind":"text","size":12,"x":float("nan"),"y":1,"w":1,"h":1,"text":"a"}]}]}]:
            with self.assertRaises(ValueError):
                validate(bad)

    def test_multiplicity_and_units(self):
        for incorrect in ("10","−0","0.1","0%","100"):
            self.assertFalse(spans_match(incorrect,["f"],{"f":"0"}))
        self.assertFalse(spans_match("102",["f"],{"f":"10²"}))
        self.assertEqual(spans_match("10\nmin",["f"],{"f":"10 min"}),{"f"})
        self.assertEqual(len(spans_match("Desk",["f","g"],{"f":"Desk","g":"Desk"})),1)

    def test_broken_composer_counts_as_loss(self):
        with tempfile.TemporaryDirectory() as wd:
            folder=Path(wd)
            src=folder/"src"
            src.mkdir()
            (src/"compose.py").write_text("raise ValueError('failure control')")
            r=evaluate(src,ROOT/"prototype"/"dev"/"01_quay.json",folder/"out")
            self.assertEqual(r["status"],"error")
            self.assertTrue(r["severe"])
            self.assertEqual(r["visible"],0)
            self.assertEqual(r["required"],32)

    def test_bad_source_cannot_be_linked(self):
        with tempfile.TemporaryDirectory() as wd:
            root=Path(wd)
            (root/"src").mkdir()
            (root/"src"/"compose.py").symlink_to(ROOT/"prototype"/"src"/"compose.py")
            with self.assertRaises(ValueError):
                snapshot(root/"src",root/"out")


class Visual(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files=tempfile.TemporaryDirectory()
        root=Path(cls.files.name)
        cls.result={}
        cls.case=DEV["01_quay"]
        scene,_=compose(ROOT/"prototype"/"src",cls.case)
        cases={"clean":scene}
        for variant in ("covered","white","wrong","tiny","clipped","collide","split","squeezed","pale","graphics","deleted","extra"):
            cases[variant]=deepcopy(scene)
            items=cases[variant]["slides"][0]["items"]
            pick=lambda ref: next(it for it in items if ref in it.get("refs",[]))
            obj=pick("m2.value")
            if variant=="covered":
                items.append(dict(kind="rect",x=obj["x"]-1,y=obj["y"]-1,w=obj["w"]+1,h=obj["h"]+2,fill="F2F6F6"))
            if variant=="white":
                pick("title")["color"]="FEFEFC"
            if variant=="wrong":
                obj["text"]="470 min"
            if variant=="tiny":
                obj["size"]=7
            if variant=="clipped":
                obj["x"]=948
            if variant=="collide":
                obj.update(x=pick("m2.name")["x"],y=pick("m2.name")["y"])
            if variant=="split":
                items.remove(obj)
                cases[variant]["slides"].append({"background":"FFFFFF","items":[obj]})
            if variant=="squeezed":
                obj["w"]=8
            if variant=="pale":
                for it in items:
                    if it["kind"]=="text":
                        it["color"]="B7BCC0"
            if variant=="deleted":
                items.remove(pick("caveat"))
            if variant=="extra":
                items.append(dict(kind="text",text="Invoice 932864",size=14,x=50,y=435,w=175,h=24))
            if variant=="graphics":
                items.extend([dict(kind="line",x=52,x2=97,y=442,y2=455,weight=1.8,stroke="006B63"),
                              dict(kind="ellipse",x=135,y=431,w=17,h=17,fill="006B63"),
                              dict(kind="polygon",points=[[165,429],[200,442],[165,455]],fill="223344"),
                              dict(kind="roundRect",x=220,y=435,w=74,h=18,fill="004488")])
        for name,s in cases.items():
            write_pptx(s,root/(name+".pptx"))
            write_pptx(s,root/(name+"_mask.pptx"),True)
        write_pptx(scene,root/"replay.pptx")
        cls.replay_ok=digest(root/"clean.pptx")==digest(root/"replay.pptx")
        render(sorted(root.glob("*.pptx")),root)
        for name,s in cases.items():
            cls.result[name]=inspect(cls.case,s,root/(name+".pptx"),root/(name+".pdf"),root/(name+"_mask.pdf"),None)

    @classmethod
    def tearDownClass(cls):
        cls.files.cleanup()

    def test_native_and_replay(self):
        self.assertTrue(self.replay_ok)
        for k in ("clean","graphics"):
            self.assertFalse(self.result[k]["severe"])
            self.assertTrue(self.result[k]["edit_probe"])
            self.assertEqual(self.result[k]["visible"],32)

    def test_cover_detected(self):
        for k in ("covered","white"):
            self.assertTrue(self.result[k]["severe"],k)
            self.assertTrue(self.result[k]["issues"]["invisible"] or self.result[k]["issues"]["pdf_unmatched"])

    def test_incorrect_or_missing_fields(self):
        for k in ("wrong","tiny","deleted"):
            self.assertTrue(self.result[k]["severe"],k)
            self.assertTrue(self.result[k]["issues"]["critical_missing"],k)

    def test_extra_number(self):
        self.assertTrue(self.result["extra"]["issues"]["check_extra_numbers"])

    def test_geometry(self):
        for k,issue in [("clipped","objects_outside"),("squeezed","box_overflow"),("collide","collisions"),
                        ("pale","low_contrast"),("split","split")]:
            self.assertTrue(self.result[k]["issues"][issue],k)
        for k in ("clipped","split","pale"):
            self.assertTrue(self.result[k]["severe"],k)


if __name__=="__main__":
    unittest.main(verbosity=2)
