"""Bake contact occlusion into a fourth, compact vertex stream.
Only stationary fixtures share a tree. A moving actor samples its own tree,
so there is no ghost of a previous pose on a wall or on the floor.
"""
from forms import *
from mathutils.bvhtree import BVHTree

def passAO(objs):
    moving=set('Cover Grip Cam Winder Arrow Hour Minute Seconds LedgerLid LocketLid ReturnA ReturnB ArchiveA ArchiveB NestL NestR WestA WestB EastA EastB Flag'.split())
    stationary=[]
    groups={'He':[],'Ji':[],'Luo':[],'Seven':[]}
    for name,o in objs.items():
        if not o.data or nodes[name].glass or name in moving or name in ['Mosaic','Skyline','Ceiling']: continue
        top=o
        while top.parent:top=top.parent
        groups.get(top.name,stationary).append(o)
    t0=time.time()
    for key,obs in [('fixture',stationary),*groups.items()]:
        pts=[]; tris=[]
        for o in obs:
            m=o.data; offset=len(pts); mat=o.matrix_world
            pts.extend([mat@v.co for v in m.vertices])
            tris.extend([tuple(a+offset for a in f.vertices) for f in m.polygons])
        if not tris:continue
        tree=BVHTree.FromPolygons(pts,tris,all_triangles=True)
        dirs=[]
        for j in range(18):
            a=j*2.399963; b=(j+.5)/18
            dirs.append(V((sqrt(b)*cos(a),sqrt(b)*sin(a),sqrt(1-b))))
        size=.46 if key=='fixture' else .153
        cache={}
        for o in obs:
            m=o.data; mat=o.matrix_world
            layer=m.attributes.new(name='Cavity',type='FLOAT',domain='POINT')
            ns=m.attributes['Form'].data
            mask=[]
            for vert,a in zip(m.vertices,ns):
                p=mat@vert.co; n=a.vector
                if not n.length_squared:mask.append(.22);continue
                k=(*p,*n)
                if k in cache:mask.append(cache[k]);continue
                p+=n*.0031
                q=n.to_track_quat('Z','Y')
                total=0
                for d in dirs:
                    dist=tree.ray_cast(p,q@d,size)[3]
                    if dist!=None:total+=1-dist/size
                f=min(.984,total/16.2)
                cache[k]=f;mask.append(f)
            layer.data.foreach_set('value',mask)
        print('Baked',key,len(cache),'samples in %.2f s' % (time.time()-t0),flush=True)
