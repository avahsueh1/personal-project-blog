"""Build the interactive homepage terrain and camera in Blender 4.5.
blender --background --factory-startup --python tools/build_orbit.py [-- path/to/rig.blend]
The site uses the compact mesh data and a baked, interpolated camera track.
"""
import base64
import json
import math
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import noise

ROOT = Path(__file__).resolve().parents[1]
WIDTH, ROWS = 361, 44
ASPECT = 16 / 9
FPS = 24
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
scene.render.fps = FPS
scene.world = bpy.data.worlds.new('Night')
scene.world.color = (.008, .011, .038)

# A regular grid in the camera frustum preserves detail at the far shore.
# Each range has its own profile, with multiple summits offset in depth.
ranges = [
    ('Beyond the channel', 10.0, 20.0, [
        (.17,.14,.21,.49), (.32,.19,.09,.55), (.45,.084,.075,.29),
        (.51,.045,.067,.40), (.66,.105,.078,.67), (.73,.144,.12,.48), (.92,.22,.13,.55)]),
    ('Glacier pass', 4.55, 10.0, [
        (-.05,.185,.20,.42), (.085,.208,.11,.62), (.227,.262,.122,.39),
        (.326,.147,.12,.53), (.43,.079,.091,.45), (.703,.126,.10,.45),
        (.82,.192,.146,.62), (.97,.246,.129,.52)]),
    ('Obsidian cliffs', 1.84, 4.55, [
        (-.03,.332,.212,.45), (.085,.236,.123,.35), (.19,.186,.105,.52),
        (.29,.103,.13,.58), (.375,.056,.061,.57), (.733,.132,.091,.41),
        (.838,.215,.132,.44), (.913,.305,.127,.52), (1.07,.247,.193,.58)]),
    ('Basalt foreshore', .685, 1.84, [
        (-.09,.357,.194,.32), (.036,.172,.139,.42), (.145,.102,.084,.31),
        (1.05,.346,.184,.32), (.95,.185,.119,.51), (.835,.083,.126,.57)])]

def mineral(x, z, layer):
    # Distort the watershed before the ridged multifractal evaluation, so
    # the tributaries don't carve straight parallel lines down the slope.
    u=x*13.5+19.0*layer
    v=z*3.3+3.72*layer
    warp=noise.noise((u*.64, v*.68, 3.4), noise_basis='PERLIN_NEW')
    return noise.ridged_multi_fractal((u+.76*warp, v+.34*warp, 5.), .94, 2.04, 5, 1., 2., noise_basis='PERLIN_NEW')

def make_range(i, title, start, end, peaks):
    r, c = np.mgrid[0:ROWS, 0:WIDTH]
    # Widen the border cells for the high opening shot and extreme view angles.
    # The same projection is used to reconstruct X in the vertex shader.
    offset = (c/(WIDTH-1)-.5)*1.38
    x = .5 + offset + np.sign(offset)*np.maximum(0.,np.abs(offset)-.37)**2*7.5
    t = r/(ROWS-1)
    d = start + (end-start)*t
    field = np.array([[mineral(float(px), float(py), i) for px,py in zip(xs,ys)] for xs,ys in zip(x,t)])
    watershed = np.clip(x,-.14,1.14) + .014*(field-.94) + .044*(t-.47)*np.sin(x*15.+3.5*i)
    # Blend pyramid-shaped shoulder profiles, keeping the silhouettes legible.
    shapes = []
    for center, height, breadth, crest in peaks:
        a=(watershed-center)/breadth
        b=(t-crest)/.48
        shapes.append(height*np.exp(-1.09*(a*a+b*b+.001)**.62))
    total = np.power(np.sum(np.power(shapes, 4),axis=0), .25)
    roughness = np.minimum(.058,total*.49)
    alt = total + roughness*(field-.86) - .019
    gap = .55+.023*np.sin(7.*t+i)
    alt -= np.exp(-((x-gap)/(.046+.038*i))**2)*(.021+.047*i)
    alt -= .39*np.maximum(0.,np.abs(t-.5)*2.-.74)**2/.0676
    alt = np.maximum(-.009,alt)
    pts = np.stack([(x-.5)*ASPECT*d, d, alt*d],axis=2).reshape(-1,3)
    quads = []
    for row in range(ROWS-1):
        for col in range(WIDTH-1):
            a = row*WIDTH+col
            quads.append((a,a+1,a+WIDTH+1,a+WIDTH))
    mesh = bpy.data.meshes.new(title)
    mesh.from_pydata(pts.tolist(), [], quads)
    mesh.update()
    obj = bpy.data.objects.new(title,mesh)
    scene.collection.objects.link(obj)
    mat = bpy.data.materials.new(title)
    mat.diffuse_color = (.082-.018*i,.087-.017*i,.18-.038*i,1.)
    mesh.materials.append(mat)
    for face in mesh.polygons:
        face.use_smooth=True
    # Apply Blender smoothing only along the elevations. Preserve topology so
    # that the browser can reconstruct X/Y without downloading those channels.
    smooth = obj.modifiers.new('Eroded edges','SMOOTH')
    smooth.factor=.26
    smooth.iterations=2
    smooth.use_x=smooth.use_y=False
    smooth.use_z=True
    final=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    raw=np.empty((len(pts),3),np.float32)
    normal=np.empty_like(raw)
    final.vertices.foreach_get('co',raw.ravel())
    final.vertices.foreach_get('normal',normal.ravel())
    assert len(final.vertices)==WIDTH*ROWS
    packed=np.empty((len(pts),4),dtype='u1')
    height=np.clip(np.rint((raw[:,2]/raw[:,1]+.01)*131070),0,65535).astype('<u2')
    packed[:,:2]=height.view('u1').reshape(-1,2)
    # Octahedral normal encoding, upper hemisphere only.
    unit=normal/np.maximum(.0001,np.abs(normal).sum(axis=1,keepdims=True))
    packed[:,2:]=np.clip(np.round((unit[:,:2]*.5+.5)*255.),0,255)
    return packed.tobytes()

terrain=b''.join(make_range(i,*r) for i,r in enumerate(ranges))
bpy.ops.mesh.primitive_plane_add(size=44,location=(0,10,0))
sea=bpy.context.object
sea.name='Waterline'
mat=bpy.data.materials.new('Deep water')
mat.diffuse_color=(.013,.022,.060,1)
mat.metallic=.78
mat.roughness=.16
sea.data.materials.append(mat)
bpy.ops.object.light_add(type='SUN',location=(0,4,10),rotation=(.85,-.64,.1))
bpy.context.object.data.energy=2.3
bpy.ops.object.camera_add(rotation=(math.pi/2,0,0))
camera=scene.camera=bpy.context.object
camera.name='Glide through the channel'
camera.data.clip_start=.035
camera.data.lens=36/ASPECT
camera.data.shift_y=.157/ASPECT

# Travel from high and to the left, then loop a smooth figure of eight.
# Two extra keys on either side of the loop preserve tangents at the join.
keys=[
    (0,-.27,-.56,.57), (1.4,-.105,-.24,.374),
    (4,0.,0.,.275), (7,.163,.12,.304), (10,.21,.23,.273),
    (13,.137,.116,.239), (16,0.,0.,.275), (19,-.163,.12,.304),
    (22,-.21,.23,.273), (25,-.137,.116,.239), (28,0.,0.,.275),
    (31,.163,.12,.304)]
for sec, x, y, z in keys:
    camera.location=(x,y,z)
    camera.keyframe_insert('location',frame=round(sec*FPS))
for curve in camera.animation_data.action.fcurves:
    for key in curve.keyframe_points:
        key.interpolation='BEZIER'
        key.handle_left_type=key.handle_right_type='AUTO_CLAMPED'
scene.frame_start=0
scene.frame_end=28*FPS-1
track=[]
for f in range(0,28*FPS,3):
    scene.frame_set(f)
    track.append([round(float(v),6) for v in camera.location])
data=dict(cols=WIDTH,rows=ROWS,depths=[[a,b] for _,a,b,_ in ranges],rate=FPS//3,
          intro=4,track=track,vertices=base64.b64encode(terrain).decode('ascii'))
out=ROOT/'assets/orbit/fjord.js'
out.write_text('// Generated by Blender with tools/build_orbit.py\nwindow.orbitRig = '+json.dumps(data,separators=(',',':'))+';\n',encoding='utf8')
print('Exported',len(terrain)//4,'vertices and',len(track),'camera samples to',out)
scene.frame_set(4*FPS)
if '--' in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--')+1],compress=True)
