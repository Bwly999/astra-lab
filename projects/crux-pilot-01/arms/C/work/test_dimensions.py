"""Width and capacity tests. No scenes, slides or export calls."""
import random
import sys
import time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"src"))
from layout import Canvas, partition, wrap, width
from ledger import Ledger
from reading import Graph
from paths import Paths,select


class Metrics:
    """Only width and height operations, deliberately no rendering methods."""
    lines,h,length,tr,fit = Canvas.lines,Canvas.h,Canvas.length,Canvas.tr,Canvas.fit
    node_metrics,table_plan,dense_plan = Ledger.node_metrics, Ledger.table_plan, Ledger.dense_plan

    grid_plan = Ledger.grid_plan
    hero_plan,fact_label,comparison_plan = Paths.hero_plan,Paths.fact_label,Paths.comparison_plan
    sidebar,split_plan = Paths.sidebar, Paths.split_plan
    supporting_plan,scope_block = Paths.supporting_plan,Paths.scope_block
    returns,edge_metrics,structured = Paths.returns,Paths.edge_metrics,Paths.structured
    instructions,spine,branch_plan = Paths.instructions,Paths.spine,Paths.branch_plan

    def __init__(self,zh):
        self.zh=zh
        self.font="Noto Sans CJK SC" if zh else "Lato"


def test_width():
    for lang,seq in (("Lato","− 24.8 pp"),("Lato","YB → Z1"),
                     ("Noto Sans CJK SC","¥ 7,800"),("Noto Sans CJK SC","1.5 个百分点。")):
        for w in (105,140,195):
            line=wrap("Some text before "+seq+" 继续检查后续记录。",w,lang,13,False)
            assert seq in line,(line,w,seq)
    randoms = random.Random(317)
    for font in ("Lato","Noto Sans CJK SC"):
        for _ in range(150):
            raw=" ".join(randoms.choices(["文字。","AB12","−19%","≥ 2 kg","注意（变化）","April,","different","B → Z4","$12,500"],k=8))
            w=randoms.randint(55,230)
            z=randoms.choice([11,12,13,14,14.5])
            rendered=wrap(raw,w,font,z,True)
            assert "".join(rendered.split())=="".join(raw.split())
            assert max(width(t,font,z,True) for t in rendered.splitlines())<=w,(raw,w,z,rendered)


def probe(zh,n):
    m=Metrics(zh)
    phrase="未核对初次清点的临时记录，按最新公开信息计算。" if zh else "Measurements reflect the original sample excluding late corrections. "
    def s(k):return (phrase*12)[:k*n]
    rows=[dict(id=str(i),name=s(14 if zh else 35)+str(i),comparison=s(11 if zh else 17),value="¥2,430.00  ± 3%",note=s(38 if zh else 92)+str(i),priority="normal") for i in range(12)]
    start=time.process_time()
    plan=m.table_plan(rows,273)
    print(zh,n,'table',plan and (plan[1],plan[3]),round(time.process_time()-start,3))
    ids=["Z"+str(i) for i in range(10)]
    nodes=[dict(id=i,name=s(12 if zh else 30),owner=s(6 if zh else 15),detail=s(38 if zh else 95),type='start' if i=='Z0' else 'action') for i in ids]
    edges=[dict(id='K'+str(k),when=s(15 if zh else 36),to=ids[j],**{'from':ids[i]}) for k,(i,j) in enumerate([(j,j+1) for j in range(9)]+[(1,4),(3,1),(4,7),(5,6),(7,5),(8,1)])]
    g=Graph(dict(nodes=nodes,edges=edges))
    start=time.process_time()
    for z in [14,13,12,11.5,11,10.5,10,9.5]:
        heights=[m.node_metrics(g,i,z)[0] for i in g.ids]
        parts=partition(heights,273)
        if parts: break
    print(zh,n,'process',parts,z,round(sum(heights)),round(max(heights)),round(time.process_time()-start,3))
    tight = m.dense_plan(g,273)
    reduced = m.dense_plan(g,339) if not tight or tight[1]<11 else None
    print("condensed", tight and (tight[1],tight[-1]),"compact header", reduced and (reduced[1],reduced[-1]))
    assert plan and (parts or tight or reduced)
    return plan,parts


def test_derived_plans():
    m=Metrics(False)
    m.bottom,m.body = 445,110
    rows=[]
    for i in range(12):
        rows.append(dict(id="R"+str(i),name=["Alert","Threshold","Review","Forecast","Cost range","Pending"][i%6]+" "+str(i),
                         value="N/A" if i==4 else "33",
                         comparison="Model only" if i==8 else "No change",
                         priority="alert" if i<2 else "focus" if i==2 else "normal",
                         note="Refer to the working record for details."))
    m.c=dict(title="Scope",task="Check changes",decision="Review the last cycle",metrics=rows)
    selected=select(m.c)
    assert not m.sidebar(*selected)
    plan,chosen,support=m.split_plan(*selected)
    front=selected[0]+[x for _,group in chosen for x in group]
    assert all(item in front for item in rows[:2])
    assert set(v["id"] for v in front+support[1])==set(v["id"] for v in rows)
    assert len(support[1])>=3
    print("Dense evidence measurements",len(front),len(support[1]),plan[0],support[0][3])
    ids=["A1","AA","BB","CC","D2","EF"]
    nodes=[dict(id=i,name="Verify",owner="Shared team",detail="Confirm receipt.",type="start" if k==0 else "end" if k==5 else "action")
           for k,i in enumerate(ids)]
    for backlinks in ([1,2],[1,2,3],[1,1,3]):
        trunk=[(0,1),(0,2),(0,3),(1,4),(2,4),(3,4),(4,5)]
        edges=[dict(id="e"+str(k),when="Failed" if i>j else "Confirmed",to=ids[j],**{"from":ids[i]})
               for k,(i,j) in enumerate(trunk+[(4,j) for j in backlinks])]
        g=Graph(dict(nodes=nodes,edges=edges))
        assert m.structured(g)
        h,returns=m.returns(g,"D2",13)
        assert len(returns)==len(backlinks)
        alignment=backlinks==[1,2,3]
        assert h==(max if alignment else sum)(v[-1] for v in returns)
        assert m.instructions(g)
        print("Return heights",len(backlinks),alignment,h)


def test_many_edges():
    m=Metrics(False)
    ids=["Z"+str(k) for k in range(10)]
    nodes=[dict(id=i,name="Review",owner="Staff",detail="Check status.",type="start" if i==ids[0] else "action") for i in ids]
    edges=[{"id":i+j,"from":i,"to":j,"when":"Signal received"} for i in ids for j in ids if i!=j]
    g=Graph(dict(nodes=nodes,edges=edges))
    parts,rows,z,w,pw,cw=m.grid_plan(g,370)
    assert len(parts)<=3 and z>=11
    assert sum(len(line) for _,_,_,choices in rows for line,_ in choices)==90
    assert all(sum(r[0] for r in rows[a:b])<=370 for a,b in parts)
    print("Directed grid capacity",len(edges),"edges",z,"pt",parts)


if __name__=="__main__":
    test_many_edges()
    test_derived_plans()
    test_width()
    for zh in (False,True):
        for n in (1,2,3):
            probe(zh,n)

