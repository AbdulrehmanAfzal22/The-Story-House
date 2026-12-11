import bpy
import bmesh
import math
import os
from pathlib import Path
from mathutils import Vector
from math import pi, sin, cos, exp

work=Path(os.getenv('MIDNIGHT_RENDER_DIR', '/tmp/midnight-studio-light')).resolve()
(work / 'final-frames').mkdir(parents=True, exist_ok=True)
reference=Path(__file__).resolve().parents[1] / 'dist/assets/fragrances/midnight-2.webp'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.use_denoising=False
scene.cycles.adaptive_min_samples=8
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.075
scene.cycles.sample_clamp_indirect=2.8
scene.cycles.sample_clamp_direct=9
scene.cycles.use_light_tree=True
scene.cycles.max_bounces=10
scene.cycles.diffuse_bounces=2
scene.cycles.glossy_bounces=5
scene.cycles.transmission_bounces=8
scene.cycles.volume_bounces=1
scene.cycles.caustics_reflective=False
scene.cycles.caustics_refractive=False
scene.render.resolution_x=720
scene.render.resolution_y=900
scene.render.resolution_percentage=100
scene.render.use_persistent_data=True
# Leave a soft margin for the studio floor and spray while skipping the empty sides.
scene.render.use_border=True
scene.render.use_crop_to_border=False
scene.render.border_min_x=.11
scene.render.border_max_x=.89
scene.render.border_min_y=.035
scene.render.border_max_y=.97
scene.render.image_settings.color_mode='RGB'
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=.08

def surface(name, color, roughness, metal=0, transmission=0, ior=1.45):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    data={'Base Color':(*color,1),'Roughness':roughness,'Metallic':metal,'Transmission Weight':transmission,'IOR':ior}
    for key,value in data.items():
        shader.inputs[key].default_value=value
    return mat,shader

def bump(mat, shader, scale, strength, distance):
    nodes=mat.node_tree.nodes
    noise=nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=scale
    normal=nodes.new('ShaderNodeBump')
    normal.inputs['Strength'].default_value=strength
    normal.inputs['Distance'].default_value=distance
    mat.node_tree.links.new(noise.outputs['Fac'],normal.inputs['Height'])
    mat.node_tree.links.new(normal.outputs['Normal'],shader.inputs['Normal'])

def attach(obj, mat, parent=None):
    obj.parent=parent
    if mat:
        obj.data.materials.append(mat)
    return obj

def create_mesh(name,vertices,faces,mat,parent):
    data=bpy.data.meshes.new(name)
    data.from_pydata(vertices,[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    return attach(obj,mat,parent)

def profile_mesh(name, profiles, mat, parent):
    def outline(w,d,r):
        for cx,cy,base in [(w/2-r,d/2-r,0),(-w/2+r,d/2-r,90),(-w/2+r,-d/2+r,180),(w/2-r,-d/2+r,270)]:
            for n in range(9):
                angle=math.radians(base+n*90/8)
                yield cx+r*cos(angle),cy+r*sin(angle)
    stride=36
    vertices=[(x,y,z) for z,w,d,r in profiles for x,y in outline(w,d,r)]
    faces=[tuple(reversed(range(stride)))]
    for ring in range(len(profiles)-1):
        k=ring*stride
        for i in range(stride):
            j=(i+1)%stride
            faces.append((k+i,k+j,k+stride+j,k+stride+i))
    faces.append(tuple(range(len(vertices)-stride,len(vertices))))
    obj=create_mesh(name,vertices,faces,mat,parent)
    editable=bmesh.new()
    editable.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(editable,faces=list(editable.faces))
    editable.to_mesh(obj.data)
    editable.free()
    for face in obj.data.polygons:
        face.use_smooth=len(face.vertices)==4
    return obj

def bevel(obj,width):
    mod=obj.modifiers.new('Rounded edges','BEVEL')
    mod.width=width
    mod.segments=3
    obj.modifiers.new('Weighted surface normals','WEIGHTED_NORMAL').keep_sharp=True

def box(name, size, mat, radius, position, parent):
    bpy.ops.mesh.primitive_cube_add(size=1,location=position)
    obj=bpy.context.object
    obj.name=name
    obj.dimensions=size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel(obj,radius)
    return attach(obj,mat,parent)

def cylinder(name,radius,depth,z,mat,parent):
    bpy.ops.mesh.primitive_cylinder_add(vertices=80,radius=radius,depth=depth,location=(0,0,z))
    obj=bpy.context.object
    obj.name=name
    for f in obj.data.polygons:
        f.use_smooth=len(f.vertices)==4
    bevel(obj,min(.02,depth/3))
    return attach(obj,mat,parent)

def band(name,radius,thickness,z,mat,parent):
    bpy.ops.mesh.primitive_torus_add(major_segments=56,minor_segments=12,major_radius=radius,minor_radius=thickness,location=(0,0,z))
    obj=bpy.context.object
    obj.name=name
    for f in obj.data.polygons:
        f.use_smooth=True
    return attach(obj,mat,parent)

def empty(name,parent=None):
    obj=bpy.data.objects.new(name,None)
    scene.collection.objects.link(obj)
    obj.parent=parent
    return obj

body=empty('Midnight')
cap=empty('Removable gold cap',body)
nozzle=empty('Atomizer actuator',body)
glass,shader=surface('Hollow optical glass',(.995,.999,1),.015,transmission=1,ior=1.48)

liquid,shader=surface('Amber liquid',(1,1,1),.05,transmission=1,ior=1.351)
absorption=liquid.node_tree.nodes.new('ShaderNodeVolumeAbsorption')
absorption.inputs['Color'].default_value=(.84,.73,.42,1)
absorption.inputs['Density'].default_value=.95
liquid.node_tree.links.new(absorption.outputs[0],liquid.node_tree.nodes.get('Material Output').inputs['Volume'])
gold,shader=surface('Satin gold',(.82,.53,.17),.17,metal=1)
bump(gold,shader,180,.08,.00035)
trim,_=surface('Polished gold',(.89,.60,.19),.125,metal=1)
black,_=surface('Gloss black collar',(.012,.009,.006),.27,metal=.2)
outer=[(.0,1.94,.85,.078),(.034,2.027,.926,.098),(.09,2.07,.966,.105),
 (2.55,2.07,.966,.103),(2.66,2.05,.951,.113),(2.72,1.967,.874,.13),
 (2.758,1.79,.766,.16),(2.775,.92,.71,.30),(2.784,.73,.71,.347),
 (2.84,.726,.721,.355),(2.908,.726,.721,.355)]
inner=[(2.908,.456,.445,.218),(2.846,.456,.445,.218),(2.793,.49,.462,.219),
 (2.69,.72,.586,.255),(2.62,1.63,.73,.14),(2.56,1.839,.778,.115),
 (.304,1.839,.778,.114),(.245,1.718,.708,.118),(.231,1.65,.675,.115)]
profile_mesh('Glass wall and solid glass heel',outer+inner,glass,body)
profile_mesh('Liquid and meniscus',[(.236,1.636,.663,.11),(.257,1.725,.714,.105),(.315,1.824,.764,.10),
 (2.417,1.826,.767,.10),(2.430,1.820,.761,.101),(2.434,1.763,.710,.096)],liquid,body)
dip_tube,_=surface('Clear dip tube',(.98,.97,.91),.14,transmission=.82,ior=1.43)
cylinder('Dip tube',.023,2.4,1.47,dip_tube,body)
cylinder('Gold collar',.425,.121,2.826,trim,body)
cylinder('Black collar',.399,.192,2.975,black,body)
band('Lower gold trim',.390,.023,2.878,trim,body)
band('Upper gold trim',.390,.026,3.062,trim,body)
cylinder('Pump stem',.131,.228,3.138,trim,body)
cylinder('Pump head',.233,.218,.118,trim,nozzle)
bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=10,radius=.041,location=(0,-.231,.129))
outlet=attach(bpy.context.object,black,nozzle)
outlet.name='Nozzle outlet'
outlet.scale=(1,.22,1)
cylinder('Cap stem sleeve',.292,.21,.095,gold,cap)
band('Cap polished lower ring',.318,.042,.084,trim,cap)
band('Cap scalloped band',.347,.028,.18,gold,cap)
for i in range(44):
    angle=2*pi*i/44
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8,ring_count=6,radius=1,
        location=(.342*cos(angle),.342*sin(angle),.16))
    rib=attach(bpy.context.object,trim,cap)
    rib.scale=(.021,.021,.079)
box('Cap crown',(1.59,.755,.52),gold,.045,(0,0,.433),cap)
box('Cap top plate',(1.53,.708,.048),trim,.016,(0,0,.701),cap)
box('Cap bottom plate',(1.53,.708,.043),trim,.014,(0,0,.186),cap)
for sign in [-1,1]:
    for col in range(23):
        box('Fluting',(.036,.04,.414),gold,.012,((col-11)*.059,sign*.375,.435),cap)
    for col in range(10):
        box('End fluting',(.038,.035,.414),gold,.012,(sign*.792,(col-4.5)*.062,.435),cap)

label,shader=surface('Original Midnight label',(.81,.48,.1),.55,metal=.01)
shader.inputs['Specular IOR Level'].default_value=.18
texture=label.node_tree.nodes.new('ShaderNodeTexImage')
texture.image=bpy.data.images.load(os.getenv('MIDNIGHT_REFERENCE', str(reference)))
label.node_tree.links.new(texture.outputs['Color'],shader.inputs['Base Color'])
art=create_mesh('Midnight printed face',[(-.797,-.485,.602),(.797,-.485,.602),(.797,-.485,2.224),(-.797,-.485,2.224)],[(0,1,2,3)],label,body)
for loop,uv in zip(art.data.uv_layers.new().data,[(.328,.274),(.655,.274),(.655,.544),(.328,.544)]):
    loop.uv=uv

def look(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

world=bpy.data.worlds.new('Dark studio HDR')
scene.world=world
world.use_nodes=True
nodes=world.node_tree.nodes
link=world.node_tree.links.new
env=bpy.data.images.new('Linear HDR softboxes',width=256,height=128,float_buffer=True)
lobes=[(-1.10,.40,.29,(2.6,2.2,1.6)),(2.1,.5,.34,(1.5,1.7,2.0)),(.31,1.1,.38,(1.45,1.28,1.03))]
pixels=[]
for y in range(128):
    elev=((y+.5)/128-.5)*pi
    for x in range(256):
        az=((x+.5)/256-.5)*2*pi
        channels=[.032,.025,.02]
        for phi,el,width,color in lobes:
            dot=sin(elev)*sin(el)+cos(elev)*cos(el)*cos(az-phi)
            for i in range(3):
                channels[i]+=color[i]*exp(-(1-dot)/(width*width*.35))
        pixels.extend((*channels,1))
env.pixels.foreach_set(pixels)
hdr=nodes.get('Background')
hdr.inputs['Strength'].default_value=.60
environment=nodes.new('ShaderNodeTexEnvironment')
environment.image=env
link(environment.outputs['Color'],hdr.inputs['Color'])
flat=nodes.new('ShaderNodeBackground')
flat.inputs['Color'].default_value=(.013,.013,.014,1)
flat.inputs['Strength'].default_value=.55
ray=nodes.new('ShaderNodeLightPath')
matte=nodes.new('ShaderNodeBackground')
matte.inputs['Color'].default_value=(.125,.105,.063,1)
matte.inputs['Strength'].default_value=.65
through=nodes.new('ShaderNodeMixShader')
link(ray.outputs['Is Transmission Ray'],through.inputs[0])
link(hdr.outputs[0],through.inputs[1])
link(matte.outputs[0],through.inputs[2])
mix=nodes.new('ShaderNodeMixShader')
for start,end in [(ray.outputs['Is Camera Ray'],mix.inputs[0]),(through.outputs[0],mix.inputs[1]),(flat.outputs[0],mix.inputs[2]),(mix.outputs[0],nodes.get('World Output').inputs['Surface'])]:
    link(start,end)

def area(name,loc,target,energy,width,height,color):
    lamp=bpy.data.lights.new(name,'AREA')
    lamp.energy=energy
    lamp.shape='RECTANGLE'
    lamp.size=width
    lamp.size_y=height
    lamp.color=color
    obj=bpy.data.objects.new(name,lamp)
    scene.collection.objects.link(obj)
    obj.location=loc
    # Let the dark studio environment show through the bottle.
    obj.visible_transmission=False
    look(obj,target)

area('Warm key',(-4,-4,5),(0,0,1.7),255,1.1,5,(1,.93,.82))
area('Cool glass edge',(3,2,4),(0,0,1.6),185,.50,5.5,(.92,.96,1))
area('Front strip',(3,-3,3.5),(0,0,1.6),110,.30,4,(1,.97,.91))
area('Top strip',(.1,1,7),(0,0,2.5),125,2.6,.72,(1,.97,.91))
area('Mist edge light',(4,-.2,5),(1,-1,3),185,.48,1.45,(1,.95,.87))
area('Rear bounce',(.0,4,1.65),(0,0,1.36),4,2.4,3.4,(1,.89,.66))
floor,shader=surface('Espresso studio floor',(.009,.009,.009),.195,metal=.10)
shader.inputs['Specular IOR Level'].default_value=.25
nodes=floor.node_tree.nodes
link=floor.node_tree.links.new
geo=nodes.new('ShaderNodeNewGeometry')
noise=nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value=.78
noise.inputs['Detail'].default_value=4
link(geo.outputs['Position'],noise.inputs['Vector'])
warp=nodes.new('ShaderNodeVectorMath')
warp.operation='SCALE'
warp.inputs['Scale'].default_value=1.0
link(noise.outputs['Color'],warp.inputs[0])
warped=nodes.new('ShaderNodeVectorMath')
warped.operation='ADD'
link(geo.outputs['Position'],warped.inputs[0])
link(warp.outputs[0],warped.inputs[1])
veins=nodes.new('ShaderNodeTexVoronoi')
veins.feature='DISTANCE_TO_EDGE'
veins.inputs['Scale'].default_value=2.65
link(warped.outputs[0],veins.inputs['Vector'])
stone=nodes.new('ShaderNodeValToRGB')
stone.color_ramp.elements[0].position=.005
stone.color_ramp.elements[0].color=(.031,.029,.027,1)
stone.color_ramp.elements[1].position=.033
stone.color_ramp.elements[1].color=(.009,.009,.009,1)
link(veins.outputs['Distance'],stone.inputs[0])
link(stone.outputs['Color'],shader.inputs['Base Color'])
rad=nodes.new('ShaderNodeVectorMath')
rad.operation='LENGTH'
link(geo.outputs['Position'],rad.inputs[0])
fade=nodes.new('ShaderNodeMapRange')
fade.interpolation_type='SMOOTHERSTEP'
fade.inputs['From Min'].default_value=1.15
fade.inputs['From Max'].default_value=5.25
link(rad.outputs['Value'],fade.inputs['Value'])
ambient=nodes.new('ShaderNodeEmission')
ambient.inputs['Color'].default_value=(.016,.011,.008,1)
ambient.inputs['Strength'].default_value=.55
mix=nodes.new('ShaderNodeMixShader')
for start,end in [(fade.outputs[0],mix.inputs[0]),(shader.outputs[0],mix.inputs[1]),(ambient.outputs[0],mix.inputs[2]),(mix.outputs[0],nodes.get('Material Output').inputs['Surface'])]:
    link(start,end)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.07))
stage_floor=attach(bpy.context.object,floor)
bpy.ops.object.camera_add()
camera=bpy.context.object
camera.data.lens=59
scene.camera=camera

mist=empty('Perfume mist direction',nozzle)
mist.location=(0,-.258,.128)
medium=bpy.data.materials.new('Fine staggered fragrance cloud')
medium.use_nodes=True
nodes=medium.node_tree.nodes
nodes.clear()
link=medium.node_tree.links.new
scatter=nodes.new('ShaderNodeVolumeScatter')
scatter.inputs['Color'].default_value=(.89,.81,.69,1)
scatter.inputs['Anisotropy'].default_value=.47
link(scatter.outputs[0],nodes.new('ShaderNodeOutputMaterial').inputs['Volume'])
coord=nodes.new('ShaderNodeTexCoord')
noise=nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value=10
noise.inputs['Detail'].default_value=2.4
link(coord.outputs['Generated'],noise.inputs[0])
ramp=nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position=.31
ramp.color_ramp.elements[1].position=.78
link(noise.outputs['Fac'],ramp.inputs[0])
axis=nodes.new('ShaderNodeSeparateXYZ')
link(coord.outputs['Generated'],axis.inputs[0])
tip=nodes.new('ShaderNodeMapRange')
tip.interpolation_type='SMOOTHERSTEP'
tip.inputs['From Max'].default_value=.45
link(axis.outputs['Z'],tip.inputs['Value'])
density=nodes.new('ShaderNodeMath')
density.operation='MULTIPLY'
link(ramp.outputs[0],density.inputs[0])
edge=nodes.new('ShaderNodeMath')
edge.operation='MULTIPLY'
link(density.outputs[0],edge.inputs[0])
link(tip.outputs[0],edge.inputs[1])
radial=nodes.new('ShaderNodeVectorMath')
radial.operation='SUBTRACT'
radial.inputs[1].default_value=(.5,.5,0)
link(coord.outputs['Generated'],radial.inputs[0])
flatten=nodes.new('ShaderNodeVectorMath')
flatten.operation='MULTIPLY'
flatten.inputs[1].default_value=(1,1,0)
link(radial.outputs[0],flatten.inputs[0])
length=nodes.new('ShaderNodeVectorMath')
length.operation='LENGTH'
link(flatten.outputs[0],length.inputs[0])
radius=nodes.new('ShaderNodeMapRange')
radius.inputs['To Min'].default_value=.5
radius.inputs['To Max'].default_value=.033
link(axis.outputs['Z'],radius.inputs['Value'])
divide=nodes.new('ShaderNodeMath')
divide.operation='DIVIDE'
link(length.outputs['Value'],divide.inputs[0])
link(radius.outputs[0],divide.inputs[1])
soft=nodes.new('ShaderNodeMapRange')
soft.interpolation_type='SMOOTHERSTEP'
soft.inputs['From Min'].default_value=.03
soft.inputs['From Max'].default_value=1
soft.inputs['To Min'].default_value=1
soft.inputs['To Max'].default_value=0
link(divide.outputs[0],soft.inputs['Value'])
blend=nodes.new('ShaderNodeMath')
blend.operation='MULTIPLY'
link(edge.outputs[0],blend.inputs[0])
link(soft.outputs[0],blend.inputs[1])
link(blend.outputs[0],scatter.inputs['Density'])
bpy.ops.mesh.primitive_cone_add(vertices=48,radius1=.43,radius2=.028,depth=1,location=(0,-.5,0),rotation=(-pi/2,0,0))
cloud=attach(bpy.context.object,medium,mist)

def ease(p,a,b):
    t=min(1,max(0,(p-a)/(b-a)))
    return t*t*(3-2*t)

def pose(p):
    rise=ease(p,.25,.40)
    reseat=ease(p,.72,.85)
    lift=.92*rise+.18*ease(p,.4,.46)-1.10*reseat
    tip=-.17*rise+.07*ease(p,.4,.46)+.10*reseat
    spray=1.03*(ease(p,.4,.46)-ease(p,.65,.77))
    turn=1.6*pi*ease(p,0,.17)+.4*pi*ease(p,.17,.25)+spray
    body.rotation_euler.z=turn
    body.location.z=-.066-5.4*max(0,(p-.85)/.15)**2
    stage_floor.location.z = -.07 + min(0,body.location.z+.066)
    cap.location.z=3.055+lift
    cap.rotation_euler=(tip*.53,tip,.52*(rise-reseat))
    nozzle.location.z=3.19-.075*(ease(p,.45,.475)-ease(p,.52,.56))
    gain=ease(p,.476,.514)*(1-ease(p,.535,.65))
    cloud.hide_render=gain<=.002
    width=.62+.94*ease(p,.48,.64)
    mist.scale=(width,.24+2.05*ease(p,.475,.64),width)
    density.inputs[1].default_value=gain*1.9
    orbit=-.11+.28*ease(p,0,.18)-.17*ease(p,.18,.26)-.16*ease(p,.4,.46)+.16*ease(p,.65,.77)
    distance=11.4-.36*ease(p,0,.44)+.6*ease(p,.475,.54)-.6*ease(p,.59,.73)+1.2*ease(p,.85,1)
    camera.location=(sin(orbit)*distance,-cos(orbit)*distance,3.18+.26*lift)
    look(camera,(.16*gain,0,1.76+.27*lift))

first,last=map(int,os.getenv('MIDNIGHT_RANGE','0:96').split(':'))
for index in range(first,last):
    file=work/'final-frames'/f'{index:03}.png'
    if file.exists() and 'MIDNIGHT_RANGE' not in os.environ:
        continue
    pose(index/95)
    scene.render.filepath=str(file)
    bpy.ops.render.render(write_still=True)
