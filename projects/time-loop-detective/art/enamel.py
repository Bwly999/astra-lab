"""Node-group for the painted bounce light on the native Cycles miniatures.
The Principled layer still casts shadows and reflects the real area lights.
"""
import bpy

def enamel(bs,tree):
    dye=bs.inputs['Base Color'].links[0].from_socket
    lit=bs.inputs['Emission Strength'].links[0].from_socket
    metal=bs.inputs['Metallic'].links[0].from_socket
    nodes=bpy.data.node_groups.new('Enamel • painted bounce','ShaderNodeTree')
    for name,kind in [('Lacquer','Color'),('Metal','Float'),('Lamp','Float')]:
        nodes.interface.new_socket(name=name,in_out='INPUT',socket_type='NodeSocket'+kind)
    nodes.interface.new_socket(name='Bounce',in_out='OUTPUT',socket_type='NodeSocketColor')
    def element(kind,x,y,caption=''):
        n=nodes.nodes.new(kind)
        n.location=(x,y);n.label=caption
        return n
    def wire(n,index,v):
        if hasattr(v,'is_output'):nodes.links.new(v,n.inputs[index])
        else:n.inputs[index].default_value=v
    def vec(x,y,op,a,b):
        n=element('ShaderNodeVectorMath',x,y);n.operation=op
        wire(n,0,a);wire(n,'Scale' if op=='SCALE' else 1,b)
        return n.outputs['Value' if op=='DOT_PRODUCT' else 'Vector']
    def math(x,y,op,a,b):
        n=element('ShaderNodeMath',x,y);n.operation=op
        wire(n,0,a);wire(n,1,b)
        return n.outputs[0]
    inputs=element('NodeGroupInput',-1810,480)
    geo=element('ShaderNodeNewGeometry',-1810,254)
    cavity=element('ShaderNodeAttribute',-590,855,'Baked contact shadow')
    cavity.attribute_name='Cavity'
    occlusion=math(-385,860,'MULTIPLY',cavity.outputs['Fac'],-.59)
    occ=math(-180,860,'ADD',occlusion,1)
    normal=geo.outputs['Normal']
    key=vec(-1530,408,'DOT_PRODUCT',normal,(-.38,-.64,.665))
    key=math(-1320,408,'MAXIMUM',key,0)
    warm=vec(-1090,408,'SCALE',(.62,.452,.253),key)
    sky=vec(-1530,140,'DOT_PRODUCT',normal,(.36,.83,.42))
    sky=math(-1320,140,'MAXIMUM',sky,0)
    cool=vec(-1090,140,'SCALE',(.116,.279,.41),sky)
    tone=vec(-852,408,'ADD',warm,cool)
    tone=vec(-618,408,'ADD',tone,(.125,.187,.227))
    tone=vec(-386,408,'MULTIPLY',tone,inputs.outputs['Lacquer'])
    # Exhibition windows caught in the curved gold trim.
    out=vec(-1530,-190,'SCALE',geo.outputs['Incoming'],-1)
    reflected=vec(-1320,-190,'REFLECT',out,normal)
    h=vec(-1090,-190,'DOT_PRODUCT',reflected,(.447,-.528,.72))
    h=math(-852,-190,'MAXIMUM',h,0)
    h=math(-618,-190,'POWER',h,12)
    sparkle=math(-386,-190,'MULTIPLY',h,inputs.outputs['Metal'])
    spec=vec(-175,-190,'SCALE',(1.21,.941,.613),sparkle)
    painted=vec(26,411,'ADD',tone,spec)
    dimmed=vec(237,411,'SCALE',painted,occ)
    lamp=math(-174,-491,'MULTIPLY',inputs.outputs['Lamp'],1.75)
    selflit=vec(237,-317,'SCALE',inputs.outputs['Lacquer'],lamp)
    result=vec(449,407,'ADD',dimmed,selflit)
    wire(element('NodeGroupOutput',659,406),'Bounce',result)
    group=tree.nodes.new('ShaderNodeGroup');group.node_tree=nodes
    group.location=(-204,-268);group.width=235
    for k,v in [('Lacquer',dye),('Metal',metal),('Lamp',lit)]:tree.links.new(v,group.inputs[k])
    tree.links.new(group.outputs[0],bs.inputs['Emission Color'])
    tree.links.remove(bs.inputs['Emission Strength'].links[0])
    bs.inputs['Emission Strength'].default_value=1.
    bs.inputs['Roughness'].default_value=.354
