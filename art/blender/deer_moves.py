"""The deer of art/models/deer.glb with its movements baked in, for Unreal. python deer_moves.py <repository> <folder> [pics]"""
import bpy, math, sys
REPO, OUT = sys.argv[1] + '/', sys.argv[2] + '/'
from mathutils import Matrix, Vector, Quaternion
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.fps=30; sc.unit_settings.scale_length=1
bpy.ops.import_scene.gltf(filepath=REPO + 'art/models/deer.glb')
for o in list(bpy.data.objects):
    if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
rig=next(o for o in bpy.data.objects if o.type=='ARMATURE')
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
deer,ant=bpy.data.objects['deer'],bpy.data.objects['antlers']
for pb in rig.pose.bones: pb.rotation_mode='QUATERNION'; pb.custom_shape=None
REST={b.name:b.matrix_local.to_3x3() for b in rig.data.bones}
HIP=rig.data.bones['hips'].head_local.copy()
clamp=lambda x,a,b:max(a,min(b,x)); lerp=lambda a,b,t:a+(b-a)*t; sm=lambda t:(lambda u:u*u*(3-2*u))(clamp(t,0,1))
G=dict(walk=dict(sides=[0,.25,.5,.75],down=.62,reach=.36,bend=1),run=dict(sides=[0,.48,.09,.57],down=.27,reach=.72,bend=1.55))
FEET=['hind_l','fore_l','hind_r','fore_r']
def R(x=0,y=0,z=0): # turns as in the browser: x nods, y looks aside, z leans
    return Matrix.Rotation(y,3,'Z')@Matrix.Rotation(-z,3,'Y')@Matrix.Rotation(x,3,'X')
def turn(n,m):
    M=REST[n]; rig.pose.bones[n].rotation_quaternion=(M.inverted()@m@M).to_quaternion()
def low():
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    e=deer.evaluated_get(dg); me=e.to_mesh(); W=e.matrix_world; z=min((W@v.co).z for v in me.vertices); e.to_mesh_clear(); return z
BASE=None
def pose(neck=0,head=0,face=0,tail=0,wag=0,gait=None,ph=0,arch=0,roll=0,pitch=0,fold=0,ffold=0,loose=0,kick=0,air=0,ears=0):
    global BASE
    body=R(pitch,0,roll); hips=body@R(arch*.6)
    turn('chest',R(-arch)); turn('neck',R(neck,face*.55)); turn('head',R(head,face*.5)); turn('tail',R(tail,wag))
    for i,f in enumerate(FEET):
        fore=f[0]=='f'; swing=lift=0
        if gait:
            g=G[gait]; p=(ph-g['sides'][i]+2)%1; s=g['down']; up=(p-s)/(1-s) if p>s else 0
            swing=lerp(g['reach'],-g['reach'],up*up*(3-2*up)) if p>s else lerp(-g['reach'],g['reach'],p/s)
            lift=math.sin(up*math.pi)*g['bend'] if p>s else 0
        if fore:
            a,b,c,d=swing+lift*.18,-lift*.75,lift*1.25,lift*.5-.3*max(0,swing)
            q=ffold; a,b,c=lerp(a,.55,q),lerp(b,-1.62,q),lerp(c,-.35,q)
        else:
            a,b,c,d=swing-lift*.3,lift*.85,-lift*.75,lift*.45
            q=fold; a,b,c=lerp(a,-1.0,q),lerp(b,1.25,q),lerp(c,-1.72,q)
        l=loose*(.25 if i%2 else -.2)+kick*(1 if i>1 else .5)*(1 if fore else -1)
        sg=1 if fore else -1; n=lambda k:f.replace('_',k+'_')
        turn(f,R(a+l)); turn(n('low'),R(b-sg*l)); turn(n('foot'),R(c+sg*l)); turn(n('toe'),R(d))
    turn('hips',hips); pb=rig.pose.bones['hips']
    at=body@HIP
    pb.location=REST['hips'].inverted()@(at-HIP)
    z=low()
    if BASE is None: BASE=z
    at.z+= -z+air
    pb.location=REST['hips'].inverted()@(at-HIP)
def action(name,frames,fn):
    act=bpy.data.actions.new(name); act.use_fake_user=True
    rig.animation_data_create(); rig.animation_data.action=act; last={}
    for f in range(frames+1):
        fn(f/30, f/frames)
        for pb in rig.pose.bones:
            q=pb.rotation_quaternion
            if pb.name in last and last[pb.name].dot(q)<0: q.negate()
            last[pb.name]=q.copy(); pb.keyframe_insert('rotation_quaternion',frame=f)
            if pb.name=='hips': pb.keyframe_insert('location',frame=f)
    return act
tau=2*math.pi
def bump(u,c,w): return sm(1-abs(u-c)/w)
def graze(t,u):
    n=1.98+.03*math.sin(tau*6*u)-.28*bump(u,.55,.1)
    pose(n,-.75+.05*math.sin(tau*12*u),.12*math.sin(tau*u),tail=0,wag=.35*bump(u,.3,.05)*math.sin(tau*24*u))
def look(t,u):
    pose(-.12+.015*math.sin(tau*2*u),.05,.55*(bump(u,.35,.2)-bump(u,.75,.2)),tail=.5,wag=.1*math.sin(tau*3*u))
def lift_(t,u): # head up from grazing, a start
    k=sm(u*1.15); pose(lerp(1.98,-.12,k)-.1*bump(u,.75,.2),lerp(-.75,.05,k),0,tail=.5*k)
def walk(t,u): pose(.28+.04*math.sin(tau*2*u),-.12,gait='walk',ph=u)
def run(t,u):
    b=math.sin(tau*u); pose(.42+.08*b,-.25,tail=2.3,wag=.25*math.sin(tau*u),gait='run',ph=u,arch=.16*b,pitch=.05*b,air=max(0,math.sin(tau*2*u-1.9))*.3)
def fall(t,u): # hit behind the shoulder: a start, the forelegs give way, over on its side, still
    j=bump(t,.13,.13); f=sm((t-.2)/.45); h=sm((t-.4)/.5); r=sm((t-.5)/.75)
    k=.28*math.exp(-max(0,t-1.3)*1.6)*math.sin(max(0,t-1.3)*9) if t>1.3 else 0
    pose(lerp(lerp(-.12,.7,f),.3,r)-.3*j,lerp(.05,.15,f)-.2*j,0,tail=lerp(.5,.1,r),arch=-.15*j,pitch=.32*f*(1-r)-.08*j,
         fold=.75*h*(1-.75*r),ffold=.8*f*(1-.65*r),loose=r,roll=1.5*r+.05*math.sin(sm((t-1.25)/.3)*math.pi),kick=k,air=.06*j)
A=[action('A_Deer_Graze',240,graze),action('A_Deer_HeadUp',18,lift_),action('A_Deer_Look',150,look),action('A_Deer_Walk',27,walk),action('A_Deer_Run',13,run),action('A_Deer_Fall',90,fall)]
# pictures
if 'pics' in sys.argv:
    import os
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.6,.7,.8,1)
    bpy.ops.mesh.primitive_plane_add(size=30); pl=bpy.context.object
    m=bpy.data.materials.new('g'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(.12,.15,.06,1); pl.data.materials.append(m)
    bpy.ops.object.light_add(type='SUN',rotation=(.7,.4,0)); bpy.context.object.data.energy=3
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam
    cam.location=(4,-1.6,1.3); cam.rotation_euler=(Vector((0,0,.6))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.lens=60
    sc.render.engine='CYCLES'; sc.cycles.samples=12; sc.render.resolution_x=360; sc.render.resolution_y=270
    for act,fr in [(A[0],0),(A[1],9),(A[5],30),(A[5],45)]:
        rig.animation_data.action=act; sc.frame_set(fr)
        sc.render.filepath=OUT+f'p_{A.index(act)}_{fr:03d}.png'; bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(pl)
for im in bpy.data.images:
    if im.size[0]: print('IMG',im.name,im.size[:])
# plain names
mat=deer.data.materials[0]; mat.name='M_Deer'
bpy.ops.object.select_all(action='DESELECT'); ant.select_set(True); deer.select_set(True); bpy.context.view_layer.objects.active=deer; bpy.ops.object.join(); deer.name='SK_Deer'
for i,im in enumerate([x for x in bpy.data.images if x.size[0]]):
    n=[l.to_socket.name if l.to_node.type=='BSDF_PRINCIPLED' else l.to_node.type for nd in mat.node_tree.nodes if nd.type=='TEX_IMAGE' and nd.image==im for o in nd.outputs for l in o.links]
    print('USE',im.name,n)
    if not n: continue
    t='BaseColor' if 'Base Color' in n else 'Normal' if 'NORMAL_MAP' in n else 'ORM'
    im.filepath_raw=OUT+f'T_Deer_{t}.png'; im.file_format='PNG'; im.save()
rig.name='root'
def ex(name,objs,anim):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.export_scene.fbx(filepath=OUT+name+'.fbx',use_selection=True,add_leaf_bones=False,bake_anim=anim,bake_anim_use_all_actions=False,bake_anim_use_nla_strips=False,bake_anim_simplify_factor=0,mesh_smooth_type='FACE',object_types={'ARMATURE','MESH'})
rig.animation_data.action=None
for pb in rig.pose.bones: pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
ex('SK_Deer',[rig,deer],False)
for a in A:
    rig.animation_data.action=a; sc.frame_start=0; sc.frame_end=int(a.frame_range[1]); ex(a.name,[rig],True)
