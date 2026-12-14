"""Lo que el usuario eligió para este vídeo (Umbra Studio lo deja en umbra_opciones.json, en la raíz del proyecto).

Sin ese archivo (la skill usada fuera de Umbra) todo vale como siempre: vídeo largo + Short y los 10 idiomas
completos. Lo usan localize.py, verificar.py, tempos.py, gen_voice.py y gen_audio.py.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ARCHIVO = ROOT / "umbra_opciones.json"


def cargar():
    return json.loads(ARCHIVO.read_text(encoding="utf-8")) if ARCHIVO.exists() else None


OPC = cargar()


def formato(nombre: str) -> bool:
    """"horizontal" (vídeo largo 16:9) o "vertical" (Short 9:16)."""
    return True if OPC is None else bool(OPC["formatos"][nombre])


def idiomas():
    """{código: {principal, carpeta, voz, velocidad, horizontal, vertical, subtitulos, metadatos}} o None (todo)."""
    return None if OPC is None else OPC["idiomas"]


def lleva(code: str, que: str) -> bool:
    """¿El idioma `code` lleva `que` (horizontal = audio del vídeo largo, vertical = audio del Short,
    subtitulos, metadatos)? Sin opciones: todo. Respeta los formatos elegidos."""
    if OPC is None:
        return True
    d = OPC["idiomas"].get(code)
    if not d or not d.get(que):
        return False
    if que in ("horizontal", "vertical"):
        return formato(que)
    return True
