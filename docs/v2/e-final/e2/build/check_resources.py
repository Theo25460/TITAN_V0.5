"""Depuis mobile/, vérifier les ressources Android après un prebuild propre."""
from pathlib import Path
import xml.etree.ElementTree as ET

RES = Path("android/app/src/main/res")
LABELS = {
    "values": ["Session", "New session", "Log", "My log", "Progress", "My progress"],
    "values-fr": ["Séance", "Nouvelle séance", "Journal", "Mon journal", "Progrès", "Mes progrès"],
    "values-de": ["Einheit", "Neue Einheit", "Tagebuch", "Mein Tagebuch", "Fortschritt", "Mein Fortschritt"],
}
for directory, labels in LABELS.items():
    strings = ET.parse(RES / directory / "titan_shortcuts.xml").getroot()
    keys = [f"titan_shortcut_{route}_{kind}" for route in ("seance", "journal", "progres") for kind in ("short", "long")]
    assert [(s.get("name"), s.text) for s in strings] == list(zip(keys, labels)), directory
print("3 ressources, 18 libellés, repli anglais")
