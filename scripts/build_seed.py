"""Genera server/data/seed.json con los asistentes de la demo: 40 perfiles de scripts/nova_mcp.json
y las personas de demo de scripts/nova_facts.py.

Uso: python3 scripts/build_seed.py ../kit_hackathon_networking
"""
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from nova_facts import DEMO_ME, DEMO_REGISTRANT, DEMO_REGISTRANT_2, NOVA_FACTS, SEMBRADO  # noqa: E402

KIT = Path(sys.argv[1] if len(sys.argv) > 1 else "../kit_hackathon_networking")
OUT = Path(__file__).resolve().parent.parent / "server" / "data" / "seed.json"

resp = {p["id"]: p for p in json.loads((KIT / "json" / "respuestas.json").read_text())}

EVENTOS = [  # (label, años, peso) · sin Mutua Madrid Open ni Mad Cool: esos van en CURATED
    ("Mobile World Congress", [2023, 2024, 2025, 2026], 3),
    ("South Summit", [2023, 2024, 2025], 4),
    ("Web Summit Lisboa", [2022, 2023, 2024], 3),
    ("Maratón de Madrid", [2023, 2024, 2025], 3),
    ("Primavera Sound", [2023, 2024, 2025], 2),
    ("Final de la Champions en Madrid", [2019], 2),
    ("Sanfermines", [2022, 2023, 2024], 2),
]

# 40 perfiles traídos del MCP de Nova (ya anonimizados allí): trayectoria real, sin eventos ni aficiones inventadas.
# Ocupan los ids del kit para no romper contactos ni escenarios. Los tres primeros son los de los escenarios.
NOVA = json.loads((Path(__file__).resolve().parent / "nova_mcp.json").read_text())
FIRST = ["R183", "R056", "R081"]
IDS = FIRST + [i for i in NOVA_FACTS if i not in FIRST]

attendees = []
for pid, p in zip(IDS, NOVA):
    # Valencia no va en "vivido" a propósito: la tienen casi todos y taparía las coincidencias que dicen algo.
    facts = ([("busca", p["busca"], None), ("ofrece", p["ofrece"], None)]
             + [("trabajo", c, p["anos"].get(c, [None])[0]) for c in p["trabajos"]] + [("estudios", s, y) for s, y in p["estudios"]]
             + [("vivido", c, None) for c in p["vividos"]] + [("tema", p["tema"], None)])
    facts = [f for f in facts if f[1]]
    sembrado = len(facts)  # a partir de aquí, inventados
    facts += SEMBRADO.get(pid, [])
    facts = [{"id": f"{pid}-{k}", "category": c, "label": l, "year": y, "visible": True, "source": "sintetico" if c in ("busca", "ofrece") or k >= sembrado else "dataset",
              **({"until": p["anos"][l][1]} if c == "trabajo" and l in p["anos"] else {})}
             for k, (c, l, y) in enumerate(facts)]
    # Solo para el buscador por chat: nunca se envía a la app.
    work = {"sector": p["company"], "area": p["company"], "rol": p["role"],
            "trayectoria": f"{p['role']} en {p['company']}. Vive en {p['city']}. Antes en: {', '.join(c for c in p['trabajos'] if c != p['company']) or 'sin datos'}. Estudios: {', '.join(s for s, _ in p['estudios']) or 'sin datos'}.",
            "busca": "", "contratando": "No", "puede_ayudar": ""}
    attendees.append({"id": pid, "eventCode": "nova-claude", "name": p["name"], "photo": p["photo"],
                      "facts": facts, "seed": True, "work": work})

attendees.append({
    "id": DEMO_ME["id"], "eventCode": "nova-claude", "name": DEMO_ME["name"], "photo": DEMO_ME["photo"],
    "facts": [{"id": f"me-{k}", "category": c, "label": l, "year": y, "visible": True, "source": "usuario",
               **({"until": 2022} if (c, l) == ("trabajo", "Singularu") else {}),
               **({"detail": d} if d else {})}
              for k, (c, l, y, d) in enumerate(DEMO_ME["facts"])],
    "demoMe": True,
})

# Inscritos en Luma que aún no han entrado en Coincide. Sin demoMe: el presentador sigue siendo DEMO_ME.
for reg in (DEMO_REGISTRANT, DEMO_REGISTRANT_2):
    attendees.append({"id": reg["id"], "eventCode": "nova-claude", "name": reg["name"], "photo": reg["photo"],
                      "facts": [], "registration": reg["registration"]})

OUT.write_text(json.dumps({
    "seedVersion": 19,
    "events": {"nova-claude": {"code": "nova-claude", "name": "Claude x Nova Hackathon", "organizer": "Nova Talent",
                               "date": "11–13 dic 2026", "venue": "Oficina de Nova · Madrid", "city": "Madrid"}},
    "attendees": attendees,
}, ensure_ascii=False, indent=2))
print(f"OK {len(attendees)} asistentes -> {OUT}")

# Base de Coincide: gente del kit que NO está en este evento, con los eventos a los que fue (sintéticos).
# La usa el organizador para encontrar participantes.
POOL_EVENTS = [e[0] for e in EVENTOS] + ["HackUPC", "JOTB Málaga", "Codemotion Madrid", "Product Fest", "4YFN", "Maratón de Valencia"]
pool = []
for pid, p in resp.items():
    if pid in NOVA_FACTS:
        continue
    rng = random.Random(f"pool-{pid}")
    sex = "female" if p["genero"].lower().startswith("muj") else "male"
    faces = [36, 48, 27, 54, 1, 2, 11, 29, 38, 47, 49, 56, 59, 68, 70, 71, 74, 77, 78, 85, 86, 88, 89, 99, 25, 40] if sex == "female" else [78, 9, 42, 48, 54, 90, 93, 96, 39, 24, 60, 75, 2, 4, 13, 14, 16, 28, 32, 35, 40, 41, 46, 62, 80, 99]
    FIXED = {"Agustina S.": 38}  # su retrato salía repetido junto a otro entre los recomendados
    pool.append({"id": pid, "name": p["nombre_ficticio"], "photo": f"https://recruiter-public-assets.s3.eu-west-1.amazonaws.com/anon-portraits/{sex}/{(faces[rng.randrange(100) % len(faces)], FIXED.get(p['nombre_ficticio']))[p['nombre_ficticio'] in FIXED]}.jpg",
                 "area": p["area"], "city": p["ciudad"],
                 "events": [{"label": e, "year": rng.choice([2023, 2024, 2025])} for e in rng.sample(POOL_EVENTS, rng.choice([1, 2, 2, 3]))]})
(OUT.parent / "pool.json").write_text(json.dumps(pool, ensure_ascii=False, indent=2))
print(f"OK {len(pool)} perfiles -> pool.json")
