"""Low-variance Cycles setup for a miniature room full of tiny brass lights.
The game has its own fragment shader. Here the lacquer keeps a physical
Principled surface, with a small amount of baked, painted fill underneath.
"""
import bpy
from enamel import enamel

def finish(scene):
    for mat in bpy.data.materials:
        if not mat.use_nodes:continue
        # Most faces of these multi-colour meshes are not emissive. Treating
        # every triangle as a potential lamp starves the actual key lights.
        mat.cycles.emission_sampling='NONE'
        tree=mat.node_tree
        bs=tree.nodes.get('Principled BSDF')
        if not bs:continue
        if mat.name=='Optical glass':
            tree.nodes.remove(bs)
            trans=tree.nodes.new('ShaderNodeBsdfTransparent')
            trans.location=(-275,250)
            trans.inputs['Color'].default_value=(.954,.984,.999,1)
            edge=tree.nodes.new('ShaderNodeFresnel')
            edge.inputs['IOR'].default_value=1.31
            edge.location=(-573,-60)
            glow=tree.nodes.new('ShaderNodeEmission')
            glow.inputs['Color'].default_value=(.043,.087,.116,1)
            glow.location=(-272,-35)
            add=tree.nodes.new('ShaderNodeAddShader');add.location=(2,124)
            tree.links.new(edge.outputs[0],glow.inputs['Strength'])
            tree.links.new(trans.outputs[0],add.inputs[0])
            tree.links.new(glow.outputs[0],add.inputs[1])
            tree.links.new(add.outputs[0],tree.nodes.get('Material Output').inputs['Surface'])
        elif mat.name.startswith('Fired enamel'):
            enamel(bs,tree)
        elif mat.name.startswith('Print •'):
            # Reduce specular glare on the old paper and the embossed labels.
            bs.inputs['Specular IOR Level'].default_value=.03
            bs.inputs['Emission Strength'].default_value=.53
    scene.cycles.max_bounces=4
    scene.cycles.diffuse_bounces=1
    scene.cycles.glossy_bounces=2
    scene.cycles.transparent_max_bounces=14
    scene.cycles.sample_clamp_indirect=1.5
    scene.cycles.sample_clamp_direct=12
    scene.cycles.use_light_tree=True
    scene.cycles.use_adaptive_sampling=True
    scene.cycles.adaptive_threshold=.042
    scene.cycles.adaptive_min_samples=8
    for obj in bpy.data.objects:
        if obj.type=='LIGHT' and obj.data.type=='AREA':
            obj.data.energy*=.278
    def point(name,p,power,hue,r):
        source=bpy.data.lights.new(name,'POINT')
        light=bpy.data.objects.new(name,source)
        bpy.context.collection.objects.link(light)
        light.location=p
        source.energy=power;source.color=hue;source.shadow_soft_size=r
    point('Glass case light',(.14,-.437,2.375),10,(1,.686,.316),.195)
    for side,x in [('east',4.34),('west',-4.34)]:
        point('Over the '+side+' counter',(x,-2.934,2.60),19,(.85,.91,1),.51)
    point('Foyer fill',(-.77,2.64,2.449),46,(1,.73,.39),.596)
