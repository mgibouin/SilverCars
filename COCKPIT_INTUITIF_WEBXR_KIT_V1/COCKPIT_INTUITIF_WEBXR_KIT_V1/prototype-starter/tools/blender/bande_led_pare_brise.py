# Éteint (ou rallume) la bande LED au bas du pare-brise : groupe GRP_LEDSTRIP, segments LEDSTRIP_SEG_01..16
# et LEDSTRIP_SIDE_L/R_01..06 (fichier « cockpit Stellantis_COMPLET.blend »).
#
# Dans Blender : espace de travail « Scripting » → Ouvrir (ou Nouveau + coller ce texte) → ▶ Exécuter.
# Lancer une 1re fois : la bande s'éteint. Relancer : elle se rallume avec ses valeurs d'origine.
# Seule l'émission des matériaux de la bande change (la géométrie et les autres lumières ne bougent pas).
# Enregistrer ensuite le fichier (Ctrl+S) pour garder le changement.

import bpy

KEY = 'led_strength_on'  # intensité d'origine, gardée dans le matériau pour pouvoir rallumer
PREFIXES = ('LEDSTRIP_SEG_', 'LEDSTRIP_SIDE_')


def strip_materials():
    mats = []
    for obj in bpy.data.objects:
        if obj.type == 'MESH' and obj.name.startswith(PREFIXES):
            for slot in obj.material_slots:
                if slot.material and slot.material not in mats:
                    mats.append(slot.material)
    return mats


def emission_inputs(mat):
    if not mat.node_tree:
        return []
    found = []
    for node in mat.node_tree.nodes:
        if node.type == 'BSDF_PRINCIPLED' and 'Emission Strength' in node.inputs:
            found.append(node.inputs['Emission Strength'])
        elif node.type == 'EMISSION':
            found.append(node.inputs['Strength'])
    return [i for i in found if not i.is_linked]


mats = strip_materials()
turn_on = bool(mats) and all(KEY in m for m in mats)
for m in mats:
    inputs = emission_inputs(m)
    if turn_on:
        for i in inputs:
            i.default_value = m[KEY]
        del m[KEY]
    else:
        m[KEY] = max((i.default_value for i in inputs), default=0.0)
        for i in inputs:
            i.default_value = 0.0

state = 'rallumée' if turn_on else 'éteinte'
print(f'Bande LED du pare-brise {state} : {len(mats)} matériaux.')
if not bpy.app.background and bpy.context.window:
    bpy.context.window_manager.popup_menu(lambda self, ctx: self.layout.label(text=f'{len(mats)} matériaux de la bande'),
                                          title=f'Bande LED du pare-brise {state}', icon='LIGHT')
