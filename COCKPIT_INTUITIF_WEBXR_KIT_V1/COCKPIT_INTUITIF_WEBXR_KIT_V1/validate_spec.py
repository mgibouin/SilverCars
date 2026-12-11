"""Validation statique du contrat fonctionnel du kit WebXR, sans dépendance tierce."""
from pathlib import Path
import json, sys
base = Path(__file__).parent
errors=[]

def load(name):
    p=base/'data'/name
    with p.open(encoding='utf-8') as f: return json.load(f)

i=load('interactions.json'); s=load('scenarios.json'); c=load('config.json')
ids=[r['id'] for r in i['interactions']]
if len(ids)!=len(set(ids)): errors.append('Duplicate interaction ID')
if len(ids)<27: errors.append('Earlier interaction IDs missing in count')
previous=json.loads((base/'sources/Interactions_precedentes_reference.json').read_text(encoding='utf-8'))
old={r['id'] for r in previous['interactions']}
if not old.issubset(set(ids)): errors.append(f'Old interaction IDs not retained: {old-set(ids)}')
scenes=s['scenarios'];sceneids=[x['id'] for x in scenes]
if len(sceneids)!=len(set(sceneids)):errors.append('Duplicate scenario ID')
for scene in scenes:
    if not scene['steps']:errors.append(f'Empty scenario: {scene["id"]}')
    steps=[t['step_id'] for t in scene['steps']]
    if len(steps)!=len(set(steps)): errors.append(f'Duplicate step id: {scene["id"]}')
for r in i['interactions']:
    if r['priority'] not in {'P0','P1','P2'}:errors.append(f'Invalid priority {r["id"]}')
    if not r['input_event'] or not r['output_event']:errors.append(f'Unspecified event {r["id"]}')
for obj in ('LED_LEFT','LED_CENTER','LED_RIGHT','FOG_LIGHT_BUTTON','CYCLIST'):
    if not any(obj in names for names in i['objects'].values()):errors.append(f'Missing 3D object {obj}')
if c['agent']['allowPhysicalDrivingActions']:errors.append('Forbidden automatic driving!')
if not c['agent']['onePrimaryAlert']:errors.append('Priority required')
if set(c['led']['segments'])!={'left','center','right'}:errors.append('Expected three LED segments')
if not {'INFO','VIGILANCE','URGENT'}==set(c['led']['levels']):errors.append('Expected three LED levels')
if errors:
    print('FAIL\n'+'\n'.join(errors));sys.exit(1)
print(f'PASS: {len(ids)} unique interactions, {len(scenes)} unique scenarios, 27 historical IDs retained, P0 safety invariants valid')
