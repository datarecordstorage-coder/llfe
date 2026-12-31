"""Generate the looping blood-cell study with Blender 4.5 in background mode."""
import bpy
import math
from math import sin, cos, pi, sqrt
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=30
scene.frame_start=1
scene.frame_end=241
# Radial biconcave disc with a shallow dimple on each face.
# This is an illustrative cell, independent of any biological measurement.
verts=[]
faces=[]
rings=52
steps=80
for k in range(rings+1):
    theta=pi*k/rings
    r=sin(theta)
    z=0.5*cos(theta)*(.207+2.002*r*r-1.123*r**4)
    for j in range(steps):
        t=j*2*pi/steps
        verts.append((r*cos(t),r*sin(t),z))
for k in range(rings):
    for j in range(steps):
        a=k*steps+j
        b=k*steps+(j+1)%steps
        faces.append((a,a+steps,b+steps,b))
mesh=bpy.data.meshes.new('Biconcave erythrocyte')
mesh.from_pydata(verts,[],faces)
mesh.update()
for p in mesh.polygons:
    p.use_smooth=True
material=bpy.data.materials.new('Oxygenated red')
material.diffuse_color=(.66,.009,.021,1)
material.roughness=.37
mesh.materials.append(material)
poses=[
 (0,.02,.06,.84,.74,-.43,.07),
 (.99,-.52,.51,.41,-.85,.68,.55),
 (-1.05,.75,-.46,.51,1.25,-.2,1.2),
 (-.48,-1.01,.06,.35,1.41,.29,-.59),
 (.73,1.02,-.23,.37,.4,.61,-.4),
 (-1.21,-.16,-1.11,.28,.68,-1.15,.2),
 (.32,-1.28,-1.31,.22,1.3,.3,.7),
 (1.25,.32,-1.34,.23,.25,-1.28,.5),
 (.05,1.31,-1.24,.22,1.01,-1.2,-.2)]
for i,(x,y,z,r,a,b,c) in enumerate(poses):
    ob=bpy.data.objects.new('Corpuscle %02d'%i,mesh)
    scene.collection.objects.link(ob)
    ob.scale=(r,r,r)
    for f in range(1,242,8):
        t=2*pi*(f-1)/240
        ob.location=(x+.115*sin(t+i),-z+.15*sin(t+2*i),y+.105*cos(2*t+i))
        ob.rotation_euler=(pi/2+a+.33*cos(t+i),b+.32*sin(t-i),c+.14*sin(2*t+i))
        for key in ['location','rotation_euler']:
            ob.keyframe_insert(data_path=key,frame=f)
scene.frame_set(1)
out=Path(__file__).resolve().parents[1]/"data"/"blood.glb"
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_animations=True,export_animation_mode='SCENE',export_frame_step=4,export_force_sampling=True,export_materials='EXPORT')
print('Saved study',out.stat().st_size)
