"""
Exporte le cockpit de l'équipe pour le prototype WebXR. Même modélisation (mêmes noms, même repère), deux versions :
  - « citadine_pebble_cockpit_v30_COMPLET.blend » (v30, cockpit par défaut) → assets/models/cockpit-pebble-v30.glb
  - « cockpit Stellantis_COMPLET.blend » (version précédente)                → assets/models/cockpit-stellantis.glb

Le fichier de l'équipe n'est JAMAIS modifié ni réenregistré : il est ouvert, exporté, puis refermé.
Export « tel quel » (décision de l'équipe, 10/12/2026) : aucune pièce retirée, aucun maillage simplifié, textures d'origine.

Seules opérations :
  1. Repère du prototype (contrat §09) : avant du véhicule vers -Z, +X à droite du conducteur, +Y en haut.
     Dans le fichier Blender, l'avant est en +X et la gauche (conducteur) en +Y : on fait tourner l'ENSEMBLE de 90°
     autour de l'axe vertical, à l'export. Les positions relatives, orientations et dimensions sont inchangées.
  2. Seuls les objets rendus sont exportés : les volumes de découpe booléenne (cut_*, CUPHOLDER_CUTTER) et les
     pièces marquées « remplace_par » (ancien volant, klaxon) sont masqués au rendu dans le fichier, donc exclus.
  3. Les modificateurs sont appliqués à l'export (booléens, biseaux, subdivision) : la géométrie est celle vue dans Blender.

Lancement :  npm run model:pebble          (v30)
             npm run model:stellantis      (version précédente)
       ou :  blender -b "<fichier>.blend" --python tools/blender/build_cockpit_stellantis.py -- <prototype-starter> [<nom>.glb]
"""
import bpy, math, os, sys

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
STARTER = os.path.abspath(ARGS[0]) if ARGS else os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(STARTER, 'assets', 'models', ARGS[1] if len(ARGS) > 1 else 'cockpit-stellantis.glb')
os.makedirs(os.path.dirname(OUT), exist_ok=True)

# Repères attendus par le prototype (vérifiés avant export : sinon le fichier n'est pas celui attendu).
REQUIRED = ['COCKPIT_ROOT', 'ANCHOR_DRIVER_HEAD', 'BTN_VOICE', 'CTRL_VOICE', 'KNOB_FOG_RING', 'CTRL_FOG_RING',
            'TT_FOG_FRONT', 'KNOB_LIGHT_RING', 'BTN_AC', 'SCREEN_MAIN', 'RING_LIGHT_VOICE'] + \
           [f'LEDSTRIP_SEG_{i:02d}' for i in range(1, 17)]
missing = [n for n in REQUIRED if n not in bpy.data.objects]
if missing:
    raise SystemExit(f'Objets attendus absents du fichier : {", ".join(missing)}')

# 1. Rotation d'ensemble (repère du prototype) par un parent commun.
root = bpy.data.objects.new('STELLANTIS_EXPORT_ROOT', None)
bpy.context.scene.collection.objects.link(root)
for o in [o for o in bpy.data.objects if o.parent is None and o is not root]:
    mw = o.matrix_world.copy()
    o.parent = root
    o.matrix_world = mw
root.rotation_euler = (0.0, 0.0, math.radians(90))
bpy.context.view_layer.update()

# Bilan (objets rendus, modificateurs appliqués).
dg = bpy.context.evaluated_depsgraph_get()
tris = meshes = 0
for o in bpy.data.objects:
    if o.type == 'MESH' and not o.hide_render:
        me = o.evaluated_get(dg).to_mesh()
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
        meshes += 1
        o.evaluated_get(dg).to_mesh_clear()
print(f'[cockpit] {meshes} maillages rendus, {tris} triangles')

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format='GLB',
    use_renderable=True, use_active_collection=False,
    export_apply=True, export_yup=True,
    export_texcoords=True, export_normals=True, export_materials='EXPORT', export_image_format='AUTO',
    export_cameras=False, export_lights=False, export_extras=False, export_animations=False,
)
print(f'[cockpit] export : {OUT} ({os.path.getsize(OUT) / 1e6:.1f} Mo)')
