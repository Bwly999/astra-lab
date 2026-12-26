"""Read-only checks of the existing official draw, outputs and anonymized review kit.
Produces provenance under records/private and records/MECHANICAL_CHECK.md. No grades.
Run only after all 96 output attempts and all four unopened panel kits exist.
"""
from collections import Counter
import csv
from pathlib import Path
from statistics import median
import sys
from PIL import Image
from zipfile import ZipFile
from io import BytesIO
from pptx import Presentation
from hashlib import sha256
from xml.etree import ElementTree as ET
import pymupdf
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"official"))
from core import *
from blind import CSV_FIELDS,material
from holdout import samples,validate_input
from kit.spec import obligations
from results import mechanical

def main():
    frozen()
    pre=read(PRIVATE/'pre_draw_audit.json')
    draw=read(PRIVATE/'draw.json')
    seeds=read(PRIVATE/'seeds.json')
    assert pre['source_digests']==draw['sources']==check_seals()
    assert pre['completed_utc']<seeds['created']<=draw['created']
    assert all(read(source(m).parent/'seal.json')['sealed']<pre['completed_utc'] for m in MODELS[1:])
    assert len(set(seeds['seeds'].values()))==2 and all(len(x)==64 for x in seeds['seeds'].values())
    assert digest(PRIVATE/'seeds.json')==draw['seeds_hash']
    receipt={"verified_utc":now(),"pre_draw_audit":digest(PRIVATE/'pre_draw_audit.json'),"registration_sha256":digest(LOCK),
             "source_sha256":check_seals(),"input_manifest_sha256":digest(PRIVATE/"draw.json"),
             "drawn_utc":draw['created'],"all_samples_replayed":True,"results":{},"review_packages":{},
             "mechanical_only":True,"no_ratings_ingested":not (PRIVATE/'ratings').exists(),
             "interruption_archives":[str(x.relative_to(PRIVATE)) for x in (PRIVATE/'interrupted').glob('*/*/*')]}
    # The unmodified python-pptx template contains one inert printer settings file.
    blank=BytesIO()
    Presentation().save(blank)
    printer='ppt/printerSettings/printerSettings1.bin'
    with ZipFile(blank) as template:
        standard=set(template.namelist())
        expected_printer=template.read(printer)
    assert sha256(expected_printer).hexdigest()=='d7768f87e07d29634782e448ece1cddd05a52b9499254222b1190bc8f6dc579e'
    receipt["supplementary_check_history"]={"initial_result":"v1's additional all-.bin exclusion failed at line 69 when validating the first deck. No official evaluation or pack failed or was repeated.",
        "resolution":"Every deck has only the printer settings binary of the blank python-pptx template. v2 checks its full bytes, the ZIP member list, and relationship targets.",
        "initial_checker_sha256":digest(PRIVATE/"verify_artifacts_v1.py.txt"),"checker_sha256":digest(Path(__file__)),
        "printer_settings_sha256":sha256(expected_printer).hexdigest()}
    checked=0
    page_total=0
    hashes=set()
    rows=[]
    headers=['set','case','family','lang','candidate','status','severe','reasons','required','visible','editable','probe','deterministic','pages','compose_s','replay_s','export_s','total_s','bytes','issues','metrics_sha256']
    for which in SETS:
        scored=all_outputs(which)
        stats=mechanical(scored)
        inputs=Counter()
        expected=0
        for q,case in samples(seeds["seeds"][which],which=="stress"):
            p=questions(which)/(q+".json")
            assert read(p)==case and digest(p)==draw['inputs'][which][p.name]
            assert digest(p) not in hashes
            hashes.add(digest(p))
            validate_input(case)
            expected+=len(obligations(case)[0])
            inputs[case['kind']+'/'+case['language']]+=1
            group=scored[q]
            assert set(group)==set(MODELS)
            for arm,r in group.items():
                folder=records(which)/q/arm
                assert r["case"]==q and r['language']==case['language'] and r["kind"]==case['kind']
                assert r["required"]==len(obligations(case)[0])
                if r["status"]=="ok":
                    assert digest(folder/'brief.pptx')==r["pptx_sha256"]
                    assert digest(folder/'scene.json')==r["scene_sha256"]
                    scene=read(folder/'scene.json')
                    assert len(scene['slides'])==r['pages']
                    assert len(list(folder.glob("page-*.png")))==r['pages']
                    with pymupdf.open(folder/'brief.pdf') as pdf:
                        assert len(pdf)==r['pages']
                    with ZipFile(folder/'brief.pptx') as z:
                        assert z.testzip() is None
                        assert z.read(printer)==expected_printer
                        assert [n for n in z.namelist() if n.lower().endswith(('.bin','.js','.exe'))]==[printer]
                        slide_files={n for k in range(1,r["pages"]+1) for n in [f"ppt/slides/slide{k}.xml",f"ppt/slides/_rels/slide{k}.xml.rels"]}
                        assert set(z.namelist())==standard|slide_files and len(z.namelist())==len(set(z.namelist()))
                        for n in z.namelist():
                            if n.endswith('.rels'):
                                assert all(rel.get('TargetMode','Internal')=='Internal' for rel in ET.fromstring(z.read(n)))
                    for imagefile in folder.glob("page-*.png"):
                        with Image.open(imagefile) as image:
                            assert image.format=='PNG' and image.size[0] in (1440,1441) and image.size[1]==810
                            image.verify()
                        page_total+=1
                else:
                    assert r["severe"] and r["visible"]==0
                checked+=1
                issues=','.join(k+'='+str(v) for k,v in r["issue_counts"].items() if v)
                rows.append([which,q,r['kind'],r['language'],arm,r['status'],r['severe'],' '.join(r["reasons"]),r['required'],r['visible'],r['editable'],r['edit_probe'],r.get('deterministic'),r['pages'],r.get('compose_s'),r.get('replay_s'),r.get('export_s'),r['total_s'],r.get('bytes'),issues,digest(folder/'metrics.json')])
        assert all(stats['all'][arm]['required']==expected for arm in MODELS)
        receipt["results"][which]=dict(cases=len(scored),distribution=inputs,fields_per_candidate=expected,objective=stats)
    assert checked==96 and len(hashes)==24
    receipt.update(output_attempts=checked,verified_png_pages=page_total)
    covered=set()
    all_items=set()
    for i in range(1,5):
        name=f'panel{i}'
        dest=RECORDS/'blind'/name
        kp=PRIVATE/'keys'/(name+'.json')
        key=read(kp)
        assert key['set']=='main' and key['index']==i and key['parts']==4
        assert key['materials']==material(dest)
        assert digest(dest/'READ_ME.md')==digest(LAB/'prompts'/'BLIND.md')
        assert digest(dest/'RUBRIC.md')==digest(PROTO/'RUBRIC.md')
        assert all(not f.is_symlink() for f in dest.rglob('*'))
        for anchor in ['anchor-1.png','anchor-3.png','anchor-5.png','brief.json']:
            assert digest(dest/'calibration'/anchor)==digest(RECORDS/'calibration'/anchor)
        with (dest/'ratings.csv').open(encoding='utf-8-sig',newline='') as f:
            reader=csv.DictReader(f)
            assert reader.fieldnames==CSV_FIELDS
            originals=list(reader)
        assert len(originals)==16 and {r['item'] for r in originals}==set(key['items'])
        assert all(not r[c] for c in CSV_FIELDS[1:] for r in originals)
        assert not all_items.intersection(key['items'])
        all_items.update(key['items'])
        cases=set()
        pages=missing=0
        for token,entry in key['items'].items():
            q=entry['case']
            cases.add(q)
            source_dir=records("main")/q/entry['source']
            folder=dest/entry['task']
            assert read(folder/'source.json')==read(questions("main")/(q+".json"))
            assert read(folder/'task.json')=={k:read(folder/'source.json')[k] for k in ("language","audience","task")}
            deck=folder/token
            if entry['missing']:
                assert (deck/'missing.txt').is_file()
                missing+=1
            else:
                original={p.name:digest(p) for p in source_dir.glob("page-*.png")}
                assert original and inventory(deck)==original
                for page in deck.glob('page-*.png'):
                    with Image.open(page) as im:
                        assert not im.getexif() and not im.text
                pages+=len(original)
        assert len(cases)==4 and not cases.intersection(covered)
        for q in cases:
            items=[x for x in key['items'].values() if x['case']==q]
            assert len(items)==4 and {x['source'] for x in items}==set(MODELS)
            assert len({x['task'] for x in items})==1
        assert len(list(dest.glob('task-*')))==4
        covered.update(cases)
        receipt['review_packages'][name]=dict(briefs=len(cases),items=len(originals),actual_pages=pages,
            missing=missing,entry=str(dest/'READ_ME.md'),csv=str(dest/'ratings.csv'),
            original_blank_csv_sha256=digest(dest/'ratings.csv'),private_key_sha256=digest(kp),
            copied_png_hashes_match=True,no_annotation_or_exif=True,calibration_images=3)
    assert covered=={p.stem for p in questions("main").glob('*.json')} and len(all_items)==64
    assert receipt['no_ratings_ingested']
    receipt['score_log_sha256']=digest(PRIVATE/'score-execution.log')
    with (PRIVATE/'objective_cases.csv').open("x",newline="") as f:
        w=csv.writer(f)
        w.writerow(headers)
        w.writerows(rows)
    receipt['per_case_csv_sha256']=digest(PRIVATE/'objective_cases.csv')
    once(PRIVATE/'phase2-receipt.json',receipt)
    lines=['# CRUX · 第二阶段机械验收','',
           '预注册审查已通过。所有正式输入均在三份候选冻结和源码审计之后一次抽取。抽样回放与已锁定输入逐题摘要一致。每题四份代码使用相同输入，成绩包含所有尝试。这里没有盲评、平均档位或审美排序。','',
           '共核对 24 题、96 次成品尝试及 '+str(page_total)+' 张实际页面图。核验封条、逐题材料、程序回执、ZIP 完整性、PDF 页数和 PNG 解码。','']
    for which in SETS:
        block=receipt['results'][which]
        lines+=[f"## {which} · {block['cases']} 题",'',
          '|候选|成功|两次编排一致|页数|可见 / 必需|可编辑|编辑复测|严重|提示题号|单次编排中位秒|',
          '|---|---:|---:|---:|---:|---:|---:|---:|---|---:|']
        for arm in MODELS:
            r=block['objective']['all'][arm]
            lines.append(f"|{arm}|{r['completed']}|{r['matching_replays']}|{r['pages']}|{r['visible']} / {r['required']}|{r['editable']}|{r['edit_probes']}|{r['severe']}|{', '.join(r['manual_check_cases']) or '无'}|{r['timings']['compose_s']['median']}|")
        lines+=['']
    lines+=['补充核验第一版误把系统空白 PPTX 模板自带的打印设置文件判为未知二进制文件。保留初版脚本和出错记录后，逐个核对了所有成品的打印设置原始字节、包内文件清单及关系目标。未见额外二进制载荷或外部引用。未改动正式程序、候选及结果，也没有重新抽样、运行或分包。','','## 盲评材料','',
        '|评审包|题数|成品数|正片页数|缺失|','|---|---:|---:|---:|---:|']
    for name,v in receipt['review_packages'].items():
        lines.append(f"|{name}|{v['briefs']}|{v['items']}|{v['actual_pages']}|{v['missing']}|")
    lines+=['','4 包覆盖全部常规题，题目互不重复，匿名成品和原图逐字节一致。每包另有 3 张教学锚点，不计入正片页数。评分表交付时为空白。','',
            '时长来自共享环境的单次观测。字段匹配与可见性不会验证所有条件语义、图形编码和结论。只有独立评审能提供相应的成品档位。模型和真人回执分开，单次开发运行不能支持普遍因果结论。','',
            '保留文件包括 SOURCE_AUDIT.md、private/pre_draw_audit.json、private/score-execution.log、private/objective_cases.csv、private/phase2-receipt.json、scored/ 和 blind/。协调者记录不可交给盲评员。']
    with (RECORDS/'MECHANICAL_CHECK.md').open('x') as f:
        f.write('\n'.join(lines)+'\n')
    print('\n'.join(lines))
    print('Receipt SHA-256',digest(PRIVATE/'phase2-receipt.json'))

if __name__=='__main__':
    main()
