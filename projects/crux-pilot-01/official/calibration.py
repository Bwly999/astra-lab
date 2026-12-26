"""Authored teaching examples. They are never treated as ratings or submissions."""
from copy import deepcopy
from core import *
from development import evidence
from kit.export import write_pptx,render
from kit.judge import compose
import pymupdf

CASE=evidence("en","A late truck puts one library at risk","Regional library director",
              "Decide whether to dispatch the reserve truck. Compare the two branches and identify the cutoff.",
              "Send the reserve truck to Elm before 16:00.",
              "A late arrival misses the only evening collection.",
              "North Loop · Dispatch board · 14:30",
              [("Elm branch","42 min late","Limit 30 min","The driver is still at the depot.","alert"),
               ("Oak branch","8 min late","Limit 30 min","The driver is already en route.","normal"),
               ("Reserve truck","Available","Until 16:00","One driver can cover one branch.","focus")])


def featured():
    items=[]
    def rect(x,y,w,h,fill):
        items.append(dict(kind="rect",x=x,y=y,w=w,h=h,fill=fill))
    def tx(x,y,w,s,size,color="14364C",bold=False,ref=None):
        items.append(dict(kind="text",x=x,y=y,w=w,h=size*1.2*(s.count("\n")+1)+2,text=s,size=size,color=color,
                          font="Lato",bold=bold,refs=[ref] if ref else []))
    rect(0,0,960,154,"102F42")
    tx(43,23,865,"DISPATCH DECISION     /     REGIONAL LIBRARY",12,"87D8C7",True)
    tx(43,49,877,CASE["decision"],32,"FFFFFF",True,"decision")
    tx(43,104,865,CASE["title"],16,"D4E2E8",False,"title")
    tx(44,182,470,"Delay against the collection limit",19,"102F42",True)
    tx(629,182,290,"Capacity",19,"102F42",True)
    rect(598,186,1,230,"CDDBDF")
    for i,(y,length,c) in enumerate([(223,420,"B54625"),(329,80,"167064")]):
        row=CASE["metrics"][i]
        prefix="m"+str(i+1)+"."
        tx(44,y,182,row["name"],16,"102F42",True,prefix+"name")
        tx(218,y,157,row["value"],17,c,True,prefix+"value")
        tx(429,y+3,151,row["comparison"],12,"465E6B",True,prefix+"comparison")
        rect(44,y+34,498,12,"E1EBEC")
        rect(44,y+34,length,12,c)
        rect(343,y+28,2,24,"102F42")
        tx(44,y+58,506,row["note"],14,"385566",False,prefix+"note")
    row=CASE["metrics"][2]
    tx(630,225,262,row["name"],16,"102F42",True,"m3.name")
    tx(628,254,288,row["value"],32,"167064",True,"m3.value")
    tx(630,305,277,row["comparison"],18,"102F42",True,"m3.comparison")
    tx(630,344,270,row["note"],14,"385566",False,"m3.note")
    rect(44,437,872,1,"AFC7CF")
    tx(44,453,876,CASE["caveat"],16,"102F42",True,"caveat")
    tx(44,495,876,CASE["source"],12,"385566",False,"source")
    return dict(schema="scene/1",slides=[dict(background="FEFEFC",items=items)])


def create():
    check(not LOCK.exists(),"Already registered. Use the frozen anchors.")
    dest=RECORDS/"calibration"
    dest.mkdir(parents=True,exist_ok=True)
    dump(dest/"brief.json",CASE)
    ordinary,_=compose(PROTO/"src",CASE)
    wrong=deepcopy(ordinary)
    for item in wrong["slides"][0]["items"]:
        if item.get("refs")==["m1.value"]:
            item["text"]="4 min late"
        if item.get("refs")==["decision"]:
            item["text"]="Send the reserve truck to Oak before 16:00."
    for grade,scene in ((1,wrong),(3,ordinary),(5,featured())):
        write_pptx(scene,dest/f"anchor-{grade}.pptx")
    render(list(dest.glob("*.pptx")),dest)
    for p in dest.glob("*.pdf"):
        with pymupdf.open(p) as doc:
            doc[0].get_pixmap(matrix=pymupdf.Matrix(1.5,1.5)).save(p.with_suffix(".png"))
    print("Authored calibration examples",dest)


if __name__=="__main__":
    create()
