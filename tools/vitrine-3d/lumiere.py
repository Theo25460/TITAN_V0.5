"""Lumière naturelle, caméra et réglages de rendu communs."""
import os, math, bpy
import numpy as np
from mathutils import Vector


def soleil(vers_, energie=4., couleur=(1, .72, .46), taille=1.2):
    """vers_ : d'où vient la lumière."""
    l = bpy.data.lights.new("soleil", "SUN"); l.energy = energie; l.color = couleur; l.angle = math.radians(taille); o = bpy.data.objects.new("soleil", l); o.rotation_euler = Vector(vers_).to_track_quat("Z", "Y").to_euler(); bpy.context.scene.collection.objects.link(o); return o


def ciel(nom="sunrise", force=1., tourne=0., couleur=None):
    """Photo de ciel fournie avec Blender (Poly Haven, CC0) : elle éclaire, elle ne se voit pas forcément."""
    sc = bpy.context.scene; w = bpy.data.worlds.new("ciel"); sc.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links; e = N.new("ShaderNodeTexEnvironment"); e.image = bpy.data.images.load(os.path.join(bpy.utils.system_resource("DATAFILES"), "studiolights", "world", nom + ".exr"))
    m = N.new("ShaderNodeMapping"); m.inputs["Rotation"].default_value[2] = math.radians(tourne); t = N.new("ShaderNodeTexCoord"); L.new(t.outputs["Generated"], m.inputs[0]); L.new(m.outputs[0], e.inputs[0]); L.new(e.outputs[0], N["Background"].inputs[0]); N["Background"].inputs[1].default_value = force; return w


def camera(de, vers_, mm=85, f=None, net=None, dx=0, dy=0):
    sc = bpy.context.scene; c = bpy.data.cameras.new("cam"); c.lens = mm; o = bpy.data.objects.new("cam", c); o.location = de; o.rotation_euler = (Vector(vers_) - Vector(de)).to_track_quat("-Z", "Y").to_euler(); c.shift_x, c.shift_y = dx, dy; sc.collection.objects.link(o); sc.camera = o
    if f: c.dof.use_dof = True; c.dof.aperture_fstop = f; c.dof.focus_distance = (Vector(net or vers_) - Vector(de)).length
    return o


def rendu(sortie, l, h, spp=64, transparent=False, expo=0., pose=None, look="AgX - Medium High Contrast", fils=4):
    sc = bpy.context.scene; r = sc.render; r.engine = "CYCLES"; c = sc.cycles; c.device = "CPU"; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.max_bounces = 8; c.transparent_max_bounces = 12; c.caustics_reflective = c.caustics_refractive = False
    if pose: r.use_motion_blur = True; r.motion_blur_shutter = pose * r.fps  # temps de pose, en secondes
    r.resolution_x, r.resolution_y = l, h; r.film_transparent = transparent; r.threads_mode = "FIXED"; r.threads = fils; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = look; sc.view_settings.exposure = expo; r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA" if transparent else "RGB"; r.image_settings.color_depth = "16" if transparent else "8"; r.filepath = sortie; bpy.ops.render.render(write_still=True)
