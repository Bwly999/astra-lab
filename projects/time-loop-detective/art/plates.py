"""Mount the game's six typographic plates and pack them inside the blend."""
import bpy,json,math
from pathlib import Path

def mount():
    inventory=Path(__file__).resolve().parents[1]/'assets'/'plates'/'plates.json'
    for name,info in json.loads(inventory.read_text()).items():
        parent=bpy.data.objects[name]
        label='Print • '+name
        w=info['w']/2;h=info['h']/2
        plane=bpy.data.meshes.new(label)
        plane.from_pydata([(-w,-h,0),(w,-h,0),(w,h,0),(-w,h,0)],[],[(0,1,2,3)])
        layer=plane.uv_layers.new(name='Print')
        for i,p in enumerate([(0,0),(1,0),(1,1),(0,1)]):
            layer.data[i].uv=p
        plane.update()
        obj=bpy.data.objects.new(label,plane)
        bpy.context.collection.objects.link(obj)
        obj.parent=parent
        x,y,z=info['p']
        obj.location=(x,-z,y)
        obj.rotation_euler.x=math.pi/2+info['angle']
        mat=bpy.data.materials.new(label)
        mat.use_nodes=True;tree=mat.node_tree
        bs=tree.nodes.get('Principled BSDF')
        tex=tree.nodes.new('ShaderNodeTexImage');tex.location=(-535,226)
        # Keep the packed name relative, even when opened away from this tree.
        image=bpy.data.images.load('//../assets/plates/'+name+'.png',check_existing=False)
        if image.size[0]<8:raise RuntimeError('Could not read plate '+name)
        image.pack()
        for item in image.packed_files:
            # Blender stores a fixed-size field and leaves bytes after the
            # terminator untouched when assigning a shorter path.
            destination=image.filepath_raw
            item.filepath=destination.ljust(len(item.filepath.encode('utf-8')))
            item.filepath=destination
        tex.image=image
        tree.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
        tree.links.new(tex.outputs['Alpha'],bs.inputs['Alpha'])
        tree.links.new(tex.outputs['Color'],bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value=.28
        bs.inputs['Roughness'].default_value=.61
        plane.materials.append(mat)
        obj.visible_shadow=False
        obj.display_type='WIRE'
    print('Six packed plates, from the game artwork.')
