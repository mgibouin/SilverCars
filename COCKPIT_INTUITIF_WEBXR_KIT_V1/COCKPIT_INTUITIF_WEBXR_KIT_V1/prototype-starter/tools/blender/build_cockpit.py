"""
Construit le cockpit WebXR à partir de la modélisation de l'équipe (citadine_ev_cockpit.blend).

Le fichier de l'équipe n'est JAMAIS modifié : il est ouvert, transformé en mémoire, puis
  - enregistré sous  assets/models/source/citadine_ev_cockpit_webxr.blend  (ouvrable dans Blender)
  - exporté en       assets/models/cockpit.glb                              (chargé par le prototype)

Lancement (Blender 4.2+ ; testé avec 5.1) :
  blender -b <chemin>/citadine_ev_cockpit.blend --python tools/blender/build_cockpit.py -- <dossier prototype-starter>
ou simplement :  npm run model

Ce que fait le script (tout est paramétré plus bas) :
  1. retire les pièces invisibles depuis l'habitacle (roues, soubassement, optiques…) ;
  2. déplace le panneau phares / antibrouillards / dégivrage hors de l'ombre de la jante du volant ;
  3. agrandit le bouton vocal (AGENT_BUTTON) et l'entoure d'une bague métal ;
  4. remplace les 3 blocs LED par une bande pleine largeur de 15 segments (LED_SEG_01…15),
     regroupés sous LED_LEFT / LED_CENTER / LED_RIGHT (noms du contrat §09) ;
  5. matériaux PBR réalistes + textures de grain générées (cuir, tissu, toucher doux) ;
  6. vitrage avant clair, vitrage arrière teinté (masque la personne qui filmait la vidéo 360°) ;
  7. lissage des normales, UV en projection cubique (échelle réelle) ;
  8. fusion des pièces décoratives par matériau (moins d'appels de rendu, budget casque) ;
     les pièces interactives et nommées par le contrat restent des objets séparés.
"""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix

# ---------------------------------------------------------------- paramètres
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
STARTER = os.path.abspath(ARGS[0]) if ARGS else os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT_DIR = os.path.join(STARTER, 'assets', 'models')
TEX_DIR = os.path.join(OUT_DIR, 'textures')
SRC_OUT = os.path.join(OUT_DIR, 'source')
for d in (OUT_DIR, TEX_DIR, SRC_OUT):
    os.makedirs(d, exist_ok=True)

ROOT = 'CITADINE_EV_COCKPIT'

# Pièces invisibles depuis la place conducteur (sous le capot, sous la caisse, côté extérieur).
# Les 4 roues sont retirées par hiérarchie (WHEEL_FL…) : un préfixe « WHEEL_ » supprimerait aussi
# les pièces du VOLANT (WHEEL_RIM, WHEEL_HUB, WHEEL_SPOKE_…).
REMOVE_TREES = ('WHEEL_FL', 'WHEEL_FR', 'WHEEL_RL', 'WHEEL_RR', 'PEDALS')
REMOVE_PREFIXES = (
    'ARCH_FLARE_', 'ARCH_LINER_', 'SHUTLINE_', 'DOOR_HANDLE_',
    'FRONT_UNDERBODY', 'REAR_UNDERBODY', 'UNDERBODY_BATTERY', 'REAR_DIFFUSER', 'BUMPER_', 'LOWER_INTAKE',
    'GRILLE_PANEL', 'HEADLAMP', 'FOG_LAMP_', 'DRL_', 'TAIL_LAMP_', 'PLATE_', 'SIDE_SKIRT_',
    'DASH_FABRIC_BAND_DRIVER',  # remplacée par le panneau de commandes déplacé
)
# Objets conservés séparés (interactifs, écrans, contrat §09, transparents).
KEEP_SEPARATE = {
    'FOG_LIGHT_BUTTON', 'HEADLIGHT_BUTTON', 'REAR_DEMIST_BUTTON', 'HAZARD_BUTTON', 'AGENT_BUTTON', 'AGENT_BUTTON_RING',
    'CLIMATE_KEY_1', 'CLIMATE_KEY_2', 'CLIMATE_KEY_4', 'CLIMATE_KEY_5', 'CLIMATE_TEMP_L', 'CLIMATE_TEMP_R',
    'ASSISTANT_INDICATOR', 'SCREEN_CENTER', 'SCREEN_CLUSTER', 'HUD_NAVIGATION', 'FOG_LIGHT_HIGHLIGHT',
    'LEFT_SWITCH_PANEL', 'WHEEL_RIM', 'WINDSHIELD',
}

# ---------------------------------------------------------------- utilitaires
def obj(name):
    return bpy.data.objects.get(name)

def world_bbox(o):
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi

def single_user(o):
    if o.type == 'MESH' and o.data.users > 1:
        o.data = o.data.copy()

def place(o, center, size=None):
    """Déplace (et redimensionne) un objet maillé pour que sa boîte englobante monde = center/size.
    Les parents de ces objets n'ont ni rotation ni échelle (vérifié) : on agit sur les sommets."""
    single_user(o)
    lo, hi = world_bbox(o)
    cur_c, cur_s = (lo + hi) / 2, hi - lo
    inv = o.matrix_world.inverted()
    sx, sy, sz = (size[i] / cur_s[i] if size and cur_s[i] > 1e-6 else 1.0 for i in range(3)) if size else (1, 1, 1)
    m = (inv @ Matrix.Translation(center) @ Matrix.Diagonal((sx, sy, sz, 1)) @ Matrix.Translation(-cur_c) @ o.matrix_world)
    o.data.transform(m)
    o.data.update()

def new_mesh_obj(name, bm, parent=None, material=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    if material:
        me.materials.append(material)
    return o

def rounded_box(size, bevel):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=3, affect='EDGES', profile=0.5)
    return bm

# ---------------------------------------------------------------- 1. retrait des pièces invisibles
removed = 0
for tree in REMOVE_TREES:
    top = obj(tree)
    if not top:
        continue
    for o in list(top.children_recursive) + [top]:
        bpy.data.objects.remove(o, do_unlink=True)
        removed += 1
for o in list(bpy.data.objects):
    if o.name.startswith(REMOVE_PREFIXES):
        bpy.data.objects.remove(o, do_unlink=True)
        removed += 1
print(f'[1] pièces retirées : {removed}')

# ---------------------------------------------------------------- 2. panneau d'éclairage hors de l'ombre du volant
# Avant : x -0.70…-0.50, z 0.725…0.785 → en partie derrière la jante depuis l'œil (-0.37, -0.4, 1.15).
# Après : pile verticale à gauche (x ≈ -0.715), sous l'aérateur, clairement hors de la jante.
PANEL_X, FACE_Y = -0.715, 0.495
place(obj('LEFT_SWITCH_PANEL'), Vector((PANEL_X, 0.505, 0.745)), (0.080, 0.020, 0.140))
for name, z in (('HEADLIGHT_BUTTON', 0.789), ('FOG_LIGHT_BUTTON', 0.745), ('REAR_DEMIST_BUTTON', 0.701)):
    place(obj(name), Vector((PANEL_X, FACE_Y, z)), (0.060, 0.020, 0.036))
place(obj('FOG_LIGHT_HIGHLIGHT'), Vector((PANEL_X, 0.482, 0.745)), (0.074, 0.0, 0.050))
print('[2] panneau phares / antibrouillards / dégivrage déplacé')

# Écrans : dans la source, l'écran central est enfoncé ~6 cm DERRIÈRE la face avant de son cadre (SCREEN_BEZEL,
# volume plein) et n'est donc presque pas visible. On ramène les deux écrans au ras du cadre (inclinaison conservée).
bezel_front = world_bbox(obj('SCREEN_BEZEL'))[0].y
for name in ('SCREEN_CENTER', 'SCREEN_CLUSTER'):
    o = obj(name)
    lo, hi = world_bbox(o)
    place(o, (lo + hi) / 2 + Vector((0, (bezel_front - 0.002) - lo.y, 0)))
print('[2b] écrans ramenés au ras du cadre')

# ---------------------------------------------------------------- 3. bouton vocal (micro) plus visible
agent = obj('AGENT_BUTTON')
lo, hi = world_bbox(agent)
ac = (lo + hi) / 2
place(agent, ac, (0.036, hi.y - lo.y, 0.036))
bm = bmesh.new()
bmesh.ops.create_circle(bm, cap_ends=False, radius=0.0215, segments=48)
ring_bm = bmesh.new()
# bague = tube : on extrude un cercle en anneau plat légèrement épais
bmesh.ops.create_cone(ring_bm, cap_ends=False, cap_tris=False, segments=48, radius1=0.0225, radius2=0.0225, depth=0.006)
bm.free()
ring = new_mesh_obj('AGENT_BUTTON_RING', ring_bm, parent=agent.parent)
ring.matrix_world = Matrix.Translation(ac + Vector((0, -0.002, 0))) @ Matrix.Rotation(math.radians(90), 4, 'X')
print('[3] bouton vocal agrandi + bague')

# ---------------------------------------------------------------- 4. bande LED pleine largeur
for n in ('LED_LEFT', 'LED_CENTER', 'LED_RIGHT'):
    if obj(n):
        bpy.data.objects.remove(obj(n), do_unlink=True)
strip = obj('LED_STRIP')
SEG_N, X0, X1, GAP = 15, -0.70, 0.70, 0.006
SEG_W = (X1 - X0 - GAP * (SEG_N - 1)) / SEG_N
LED_Y, LED_Z = 0.590, 1.100
groups = {}
for gname in ('LED_LEFT', 'LED_CENTER', 'LED_RIGHT'):
    e = bpy.data.objects.new(gname, None)
    bpy.context.scene.collection.objects.link(e)
    e.parent = strip
    e.matrix_world = Matrix.Identity(4)
    groups[gname] = e
rail = new_mesh_obj('LED_RAIL', rounded_box((X1 - X0 + 0.02, 0.012, 0.020), 0.003), parent=strip)
rail.matrix_world = Matrix.Translation((0, LED_Y + 0.006, LED_Z))
for i in range(SEG_N):
    g = 'LED_LEFT' if i < 5 else ('LED_CENTER' if i < 10 else 'LED_RIGHT')
    seg = new_mesh_obj(f'LED_SEG_{i + 1:02d}', rounded_box((SEG_W, 0.006, 0.011), 0.0025), parent=groups[g])
    seg.matrix_world = Matrix.Translation((X0 + SEG_W / 2 + i * (SEG_W + GAP), LED_Y, LED_Z))
    KEEP_SEPARATE.add(seg.name)
print(f'[4] bande LED : {SEG_N} segments de {SEG_W * 100:.1f} cm')

# ---------------------------------------------------------------- 5. textures de grain générées (tuilables)
rng = np.random.default_rng(7)

def bandpass_noise(n, lo, hi):
    f = np.fft.fft2(rng.standard_normal((n, n)))
    ky, kx = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n, indexing='ij')
    k = np.sqrt(kx ** 2 + ky ** 2)
    h = np.real(np.fft.ifft2(f * ((k >= lo) & (k <= hi))))
    return (h - h.min()) / (np.ptp(h) + 1e-9)

def height_leather(n=512):
    cells = bandpass_noise(n, 10, 26)
    h = 1.0 - np.abs(cells - 0.5) * 2.0          # sillons entre les « grains »
    return 0.8 * h ** 2 + 0.2 * bandpass_noise(n, 60, 160)

def height_fabric(n=512, threads=48):
    y, x = np.mgrid[0:n, 0:n] / n * threads * 2 * math.pi
    warp, weft = np.cos(x) * 0.5 + 0.5, np.cos(y) * 0.5 + 0.5
    over = ((np.floor(x / (2 * math.pi)) + np.floor(y / (2 * math.pi))) % 2) > 0
    return np.where(over, warp, weft) * 0.85 + 0.15 * bandpass_noise(n, 80, 200)

def height_grain(n=512):
    return 0.7 * bandpass_noise(n, 40, 120) + 0.3 * bandpass_noise(n, 120, 250)

def normal_image(name, h, strength):
    n = h.shape[0]
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * strength
    nz = np.ones_like(h)
    norm = np.sqrt(dx ** 2 + dy ** 2 + nz ** 2)
    rgb = np.stack([(-dx / norm) * 0.5 + 0.5, (-dy / norm) * 0.5 + 0.5, (nz / norm) * 0.5 + 0.5, np.ones_like(h)], -1)
    img = bpy.data.images.new(name, n, n, alpha=False)
    img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(rgb.astype(np.float32).ravel())
    img.filepath_raw = os.path.join(TEX_DIR, f'{name}.png')
    img.file_format = 'PNG'
    img.save()
    img.pack()
    return img

TEX = {
    'leather': normal_image('n_leather', height_leather(), 6.0),
    'fabric': normal_image('n_fabric', height_fabric(), 4.0),
    'grain': normal_image('n_grain', height_grain(), 3.0),
}
print('[5] textures de grain générées :', ', '.join(TEX))

# ---------------------------------------------------------------- 6. matériaux PBR
def set_material(name, base, metallic=0.0, roughness=0.5, normal=None, normal_strength=0.5,
                 coat=0.0, coat_rough=0.05, alpha=1.0, emission=None, emission_strength=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    bsdf.inputs['Base Color'].default_value = (*base, 1.0)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Coat Weight'].default_value = coat
    bsdf.inputs['Coat Roughness'].default_value = coat_rough
    bsdf.inputs['Alpha'].default_value = alpha
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*emission, 1.0)
        bsdf.inputs['Emission Strength'].default_value = emission_strength
    if normal:
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = TEX[normal]
        nmap = nt.nodes.new('ShaderNodeNormalMap')
        nmap.inputs['Strength'].default_value = normal_strength
        nt.links.new(tex.outputs['Color'], nmap.inputs['Color'])
        nt.links.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])
    if alpha < 1.0:
        m.surface_render_method = 'BLENDED'
    return m

# Palette d'origine de l'équipe conservée ; seules les propriétés physiques sont rendues réalistes.
M = {
    'int_plastic':        set_material('int_plastic', (0.030, 0.033, 0.040), roughness=0.62, normal='grain', normal_strength=0.25),
    'int_plastic_dark':   set_material('int_plastic_dark', (0.012, 0.013, 0.016), roughness=0.55, normal='grain', normal_strength=0.2),
    'int_softtouch':      set_material('int_softtouch', (0.045, 0.050, 0.062), roughness=0.78, normal='grain', normal_strength=0.35),
    'int_piano_black':    set_material('int_piano_black', (0.006, 0.006, 0.007), roughness=0.12, coat=1.0, coat_rough=0.03),
    'int_wheel_leather':  set_material('int_wheel_leather', (0.020, 0.018, 0.017), roughness=0.48, normal='leather', normal_strength=0.7),
    'int_fabric_dash':    set_material('int_fabric_dash', (0.078, 0.122, 0.238), roughness=0.95, normal='fabric', normal_strength=0.6),
    'int_fabric_seat':    set_material('int_fabric_seat', (0.032, 0.050, 0.100), roughness=0.95, normal='fabric', normal_strength=0.6),
    'int_fabric_accent':  set_material('int_fabric_accent', (0.144, 0.212, 0.381), roughness=0.95, normal='fabric', normal_strength=0.6),
    'int_headliner':      set_material('int_headliner', (0.52, 0.50, 0.46), roughness=0.95, normal='fabric', normal_strength=0.3),
    'int_carpet':         set_material('int_carpet', (0.015, 0.016, 0.020), roughness=1.0, normal='grain', normal_strength=0.8),
    'int_pillar_trim':    set_material('int_pillar_trim', (0.060, 0.062, 0.070), roughness=0.85, normal='fabric', normal_strength=0.25),
    'int_accent_yellow':  set_material('int_accent_yellow', (0.871, 0.451, 0.017), roughness=0.45),
    'metal_satin':        set_material('metal_satin', (0.62, 0.64, 0.67), metallic=1.0, roughness=0.32),
    'glass':              set_material('glass', (0.82, 0.88, 0.90), roughness=0.02, alpha=0.10),
    'glass_privacy':      set_material('glass_privacy', (0.015, 0.018, 0.022), roughness=0.05, alpha=0.90),
    'screen_center':      set_material('screen_center', (0.004, 0.005, 0.008), roughness=0.08, coat=1.0, coat_rough=0.02),
    'screen_cluster':     set_material('screen_cluster', (0.004, 0.005, 0.008), roughness=0.08, coat=1.0, coat_rough=0.02),
    'btn_switch':         set_material('btn_switch', (0.030, 0.034, 0.042), roughness=0.38, coat=0.4, coat_rough=0.2),
    'btn_hazard':         set_material('btn_hazard', (0.45, 0.025, 0.018), roughness=0.38, coat=0.4, coat_rough=0.2),
    'btn_agent':          set_material('btn_agent', (0.05, 0.11, 0.55), roughness=0.35, coat=0.6, coat_rough=0.1, emission=(0.02, 0.05, 0.25), emission_strength=0.5),
    'led_off':            set_material('led_off', (0.020, 0.024, 0.032), roughness=0.30, coat=0.6, coat_rough=0.05),
    'ext_black_gloss':    set_material('ext_black_gloss', (0.006, 0.006, 0.007), metallic=0.1, roughness=0.18, coat=1.0),
    'ext_paint':          set_material('ext_paint', (0.871, 0.451, 0.017), metallic=0.4, roughness=0.30, coat=1.0, coat_rough=0.03),
}

def assign(o, mat):
    if o.type != 'MESH':
        return
    o.data.materials.clear()
    o.data.materials.append(mat)

for n in ('FOG_LIGHT_BUTTON', 'HEADLIGHT_BUTTON', 'REAR_DEMIST_BUTTON', 'CLIMATE_KEY_1', 'CLIMATE_KEY_2', 'CLIMATE_KEY_4', 'CLIMATE_KEY_5'):
    if obj(n): assign(obj(n), M['btn_switch'])
assign(obj('AGENT_BUTTON_RING'), M['metal_satin'])
assign(rail, M['int_plastic_dark'])
for o in bpy.data.objects:
    if o.name.startswith('LED_SEG_'):
        assign(o, M['led_off'])
for n in ('A_PILLAR_L', 'A_PILLAR_R'):
    if obj(n): assign(obj(n), M['int_pillar_trim'])   # face intérieure des montants : garniture, pas laque
for n in ('REAR_WINDOW', 'WINDOW_REAR_L', 'WINDOW_REAR_R'):
    if obj(n): assign(obj(n), M['glass_privacy'])
print('[6] matériaux PBR appliqués')

# ---------------------------------------------------------------- 7. normales lissées + UV cubiques à l'échelle
TEXTURED = {'int_plastic': 40, 'int_plastic_dark': 40, 'int_softtouch': 30, 'int_wheel_leather': 14, 'int_fabric_dash': 22,
            'int_fabric_seat': 18, 'int_fabric_accent': 22, 'int_headliner': 20, 'int_carpet': 12, 'int_pillar_trim': 20}

def box_uv(o, scale):
    single_user(o)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    uv = bm.loops.layers.uv.verify()
    mw = o.matrix_world
    nmat = mw.to_3x3().inverted().transposed()
    for f in bm.faces:
        n = (nmat @ f.normal).normalized()
        ax = max(range(3), key=lambda i: abs(n[i]))
        for loop in f.loops:
            p = mw @ loop.vert.co
            u, v = ((p.y, p.z), (p.x, p.z), (p.x, p.y))[ax]
            loop[uv].uv = (u * scale, v * scale)
    bm.to_mesh(o.data)
    bm.free()

for o in bpy.data.objects:
    if o.type != 'MESH' or not o.data.polygons:
        continue
    single_user(o)
    o.data.shade_smooth()
    o.data.set_sharp_from_angle(angle=math.radians(38))
    mat = o.data.materials[0] if o.data.materials else None
    if mat and mat.name in TEXTURED:
        box_uv(o, TEXTURED[mat.name])
print('[7] normales et UV')

# ---------------------------------------------------------------- 8. fusion du décor par matériau
root = obj(ROOT)
eye = obj('CAMERA_DRIVER')
eye_empty = bpy.data.objects.new('DRIVER_EYE', None)   # position de l'œil exportée (la caméra n'est pas exportée)
bpy.context.scene.collection.objects.link(eye_empty)
eye_empty.parent = root
eye_empty.matrix_world = Matrix.Translation(eye.matrix_world.translation)

def is_kept(o):
    return o.name in KEEP_SEPARATE or o.name.startswith('LED_SEG_')

by_mat = {}
for o in list(bpy.data.objects):
    if o.type != 'MESH' or is_kept(o) or not o.data.polygons:
        continue
    key = o.data.materials[0].name if o.data.materials else 'none'
    by_mat.setdefault(key, []).append(o)

for key, objs in by_mat.items():
    target = objs[0]
    for o in objs:
        single_user(o)
    with bpy.context.temp_override(active_object=target, selected_editable_objects=objs, selected_objects=objs):
        bpy.ops.object.join()
    target.name = f'DECOR_{key}'
    mw = target.matrix_world.copy()
    target.parent = root
    target.matrix_world = mw
print(f'[8] décor fusionné en {len(by_mat)} objets')

# Le parent racine doit rester à l'origine : les noms de contrat (DASHBOARD, STEERING_WHEEL…) restent des nœuds vides.
for o in bpy.data.objects:
    if o.type == 'CAMERA':
        bpy.data.objects.remove(o, do_unlink=True)

# ---------------------------------------------------------------- 9. bilan, enregistrement, export
dg = bpy.context.evaluated_depsgraph_get()
tris, meshes = 0, 0
for o in bpy.data.objects:
    if o.type == 'MESH':
        me = o.evaluated_get(dg).to_mesh()
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
        meshes += 1
        o.evaluated_get(dg).to_mesh_clear()
print(f'[9] bilan : {meshes} maillages, {tris} triangles')

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SRC_OUT, 'citadine_ev_cockpit_webxr.blend'), copy=True)
bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT_DIR, 'cockpit.glb'),
    export_format='GLB', export_apply=True, export_yup=True,
    export_texcoords=True, export_normals=True, export_materials='EXPORT', export_image_format='AUTO',
    export_cameras=False, export_lights=False, export_extras=False, export_animations=False,
)
print('[9] export :', os.path.join(OUT_DIR, 'cockpit.glb'), f'{os.path.getsize(os.path.join(OUT_DIR, "cockpit.glb")) / 1e6:.2f} Mo')
