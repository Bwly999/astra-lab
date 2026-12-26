"""Reopen saved documents, check linked assets and render through Blender, without rewriting sources."""
import bpy,json
from pathlib import Path
R=Path(__file__).resolve().parent
config=json.loads((R/"factory.json").read_text(encoding="utf8"))
result={}
for key in config["assets"]:
    scene=R/"scenes"/(key+".blend")
    bpy.ops.wm.open_mainfile(filepath=str(scene), load_ui=False)
    sc=bpy.context.scene
    assert sc.camera.data.type=="ORTHO"
    assert sc.render.film_transparent
    assert sc.render.image_settings.color_mode=="RGBA"
    assert Path(bpy.path.abspath(sc.render.filepath)).resolve()==(R/"renders"/(key+".png")).resolve()
    assert not list(bpy.data.libraries)
    assert not any(img.source=="FILE" and img.filepath and not img.packed_file for img in bpy.data.images)
    rec=json.loads((R/"work"/(key+".json")).read_text(encoding="utf8"))
    assert sum(o.type=="MESH" for o in sc.objects)==rec["mesh_objects"]
    assert sum(o.type=="CURVE" for o in sc.objects)==rec["curve_objects"]
    sc.render.resolution_percentage=25
    sc.cycles.samples=4
    sc.render.filepath=str(R/"work"/(key+"-reopen.png"))
    bpy.ops.render.render(write_still=True)
    result[key]=dict(objects=len(sc.objects),collections=len(sc.collection.children),external_libraries=0,external_images=0,smoke_render=[512,384],passed=True)
    print("REOPEN",key,result[key],flush=True)
(R/"work"/"reopened.json").write_text(json.dumps(result,indent=2)+"\n",encoding="utf8")
