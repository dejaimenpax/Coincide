"""Genera server/data/seed.json con los asistentes de la demo: 40 perfiles de scripts/nova_mcp.json
y las personas de demo de scripts/nova_facts.py.

Uso: python3 scripts/build_seed.py ../kit_hackathon_networking
"""
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from nova_facts import DEMO_ME, DEMO_REGISTRANT, DEMO_REGISTRANT_2, NOVA_FACTS  # noqa: E402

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
    facts = ([("trabajo", c, None) for c in p["trabajos"]] + [("estudios", s, y) for s, y in p["estudios"]]
             + [("vivido", c, None) for c in p["vividos"]] + [("tema", p["tema"], None)])
    facts = [{"id": f"{pid}-{k}", "category": c, "label": l, "year": y, "visible": True, "source": "dataset"}
             for k, (c, l, y) in enumerate(facts)]
    # Solo para el buscador por chat: nunca se envía a la app.
    work = {"sector": p["company"], "area": p["tema"], "rol": p["role"],
            "trayectoria": f"{p['role']} en {p['company']}. Vive en {p['city']}. Antes en: {', '.join(c for c in p['trabajos'] if c != p['company']) or 'sin datos'}. Estudios: {', '.join(s for s, _ in p['estudios']) or 'sin datos'}.",
            "busca": "", "contratando": "No", "puede_ayudar": ""}
    attendees.append({"id": pid, "eventCode": "nova-claude", "name": p["name"], "photo": p["photo"],
                      "facts": facts, "seed": True, "work": work})

attendees.append({
    "id": DEMO_ME["id"], "eventCode": "nova-claude", "name": DEMO_ME["name"], "photo": DEMO_ME["photo"],
    "facts": [{"id": f"me-{k}", "category": c, "label": l, "year": y, "visible": True, "source": "usuario",
               **({"detail": d} if d else {})}
              for k, (c, l, y, d) in enumerate(DEMO_ME["facts"])],
    "demoMe": True,
})

# Inscritos en Luma que aún no han entrado en Coincide. Sin demoMe: el presentador sigue siendo DEMO_ME.
for reg in (DEMO_REGISTRANT, DEMO_REGISTRANT_2):
    attendees.append({"id": reg["id"], "eventCode": "nova-claude", "name": reg["name"], "photo": reg["photo"],
                      "facts": [], "registration": reg["registration"]})

OUT.write_text(json.dumps({
    "seedVersion": 10,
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
    sex = "women" if p["genero"].lower().startswith("muj") else "men"
    pool.append({"id": pid, "name": p["nombre_ficticio"], "photo": f"https://randomuser.me/api/portraits/{sex}/{rng.randrange(100)}.jpg",
                 "area": p["area"], "city": p["ciudad"],
                 "events": [{"label": e, "year": rng.choice([2023, 2024, 2025])} for e in rng.sample(POOL_EVENTS, rng.choice([1, 2, 2, 3]))]})
(OUT.parent / "pool.json").write_text(json.dumps(pool, ensure_ascii=False, indent=2))
print(f"OK {len(pool)} perfiles -> pool.json")
