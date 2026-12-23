"""IMAGEN REAL: busca y descarga clips (o imágenes) de Wikimedia Commons con licencia libre.

Uso (desde la carpeta del vídeo):
  npm run real -- --buscar "leucochloridium"              lista vídeos de Commons con su licencia
  npm run real -- --buscar "succinea putris" --imagenes   lista imágenes (láminas, fotos)
  npm run real -- --commons "File:Leucochloridium.ogv" --archivo leucochloridium.mp4 [--desde 2] [--dura 6]

Descarga solo si la licencia es libre (CC0, dominio público, CC BY, CC BY-SA). Convierte a MP4 H.264 sin audio,
1280 px de ancho y como mucho --dura segundos (por defecto 8; una imagen se convierte en un clip quieto con zoom
suave). Guarda en public/real/<archivo> (no va a git) y añade el crédito a public/real/CREDITOS.json.
Imprime la línea de crédito para el campo `credito` del plano.
"""
import argparse
import json
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
REAL = RAIZ / "public" / "real"
API = "https://commons.wikimedia.org/w/api.php"
CABECERA = {"User-Agent": "Animatomia-video-tool/1.0 (Umbra Studio; uso local)"}
LIBRES = re.compile(r"^(cc0|public domain|pd\b|pd-|cc[ -]by(-sa)?[ -]?\d|cc[ -]by(-sa)?$)", re.I)


def pedir(params: dict) -> dict:
    url = API + "?" + urllib.parse.urlencode({**params, "format": "json"})
    for intento in range(5):  # la búsqueda de Commons a veces responde «too busy»
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=CABECERA), timeout=60) as r:
                d = json.load(r)
        except urllib.error.HTTPError as e:  # 429: demasiadas peticiones seguidas
            d = {"error": {"info": f"HTTP {e.code}"}}
        if "error" not in d:
            return d
        print(f"  Commons: {d['error'].get('info', d['error'])} (reintento {intento + 1})", file=sys.stderr)
        time.sleep(3 * (intento + 1))
    sys.exit("Commons no responde ahora; vuelve a intentarlo en un rato.")


def limpiar(html: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip()


def info(titulo: str) -> dict:
    d = pedir({"action": "query", "titles": titulo, "prop": "imageinfo", "iiprop": "url|extmetadata|mime|size"})
    pag = next(iter(d["query"]["pages"].values()))
    if "imageinfo" not in pag:
        sys.exit(f"No existe en Commons: {titulo}")
    ii = pag["imageinfo"][0]
    m = ii.get("extmetadata", {})
    return {
        "titulo": pag["title"],
        "url": ii["url"],
        "mime": ii.get("mime", ""),
        "licencia": limpiar(m.get("LicenseShortName", {}).get("value", "")),
        "autor": limpiar(m.get("Artist", {}).get("value", "")) or "autor desconocido",
        "pagina": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(pag["title"].replace(" ", "_")),
    }


def buscar(texto: str, imagenes: bool) -> None:
    tipo = "bitmap" if imagenes else "video"
    # una sola petición: búsqueda + licencia y autor de cada resultado
    d = pedir({"action": "query", "generator": "search", "gsrsearch": f"{texto} filetype:{tipo}", "gsrnamespace": 6,
               "gsrlimit": 15, "prop": "imageinfo", "iiprop": "extmetadata"})
    paginas = sorted(d.get("query", {}).get("pages", {}).values(), key=lambda x: x.get("index", 0))
    if not paginas:
        print("Sin resultados. Prueba otras palabras (en inglés o el nombre científico).")
    for pag in paginas:
        m = (pag.get("imageinfo") or [{}])[0].get("extmetadata", {})
        lic = limpiar(m.get("LicenseShortName", {}).get("value", ""))
        autor = limpiar(m.get("Artist", {}).get("value", ""))
        libre = "LIBRE" if LIBRES.search(lic) else "no libre"
        print(f"{libre:8} | {lic[:20]:20} | {pag['title']} | {autor[:40]}")


def bajar(titulo: str, archivo: str, desde: float, dura: float) -> None:
    i = info(titulo if titulo.startswith("File:") else "File:" + titulo)
    if not LIBRES.search(i["licencia"]):
        sys.exit(f"Licencia no libre ({i['licencia'] or 'sin licencia'}): busca otro archivo.")
    REAL.mkdir(parents=True, exist_ok=True)
    crudo = REAL / ("_crudo" + Path(urllib.parse.urlparse(i["url"]).path).suffix)
    with urllib.request.urlopen(urllib.request.Request(i["url"], headers=CABECERA), timeout=300) as r:
        crudo.write_bytes(r.read())
    destino = REAL / archivo
    escala = "scale=1280:-2:flags=lanczos,format=yuv420p"
    if i["mime"].startswith("image/"):
        cmd = ["ffmpeg", "-v", "error", "-y", "-loop", "1", "-i", str(crudo), "-t", str(dura),
               "-vf", f"scale=1400:-2,zoompan=z='min(zoom+0.0008,1.08)':d=1:s=1280x720:fps=30,format=yuv420p",
               "-c:v", "libx264", "-crf", "20", "-an", str(destino)]
    else:
        cmd = ["ffmpeg", "-v", "error", "-y", "-ss", str(desde), "-i", str(crudo), "-t", str(dura),
               "-vf", escala, "-r", "30", "-c:v", "libx264", "-crf", "20", "-an", str(destino)]
    subprocess.run(cmd, check=True)
    crudo.unlink()
    credito = f"{i['autor']} · Wikimedia Commons · {i['licencia']}"
    creditos = REAL / "CREDITOS.json"
    lista = json.loads(creditos.read_text(encoding="utf-8")) if creditos.exists() else {}
    lista[archivo] = {"credito": credito, "fuente": i["pagina"], "licencia": i["licencia"], "autor": i["autor"]}
    creditos.write_text(json.dumps(lista, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"OK public/real/{archivo}")
    print(f"credito: {credito}")
    print(f"fuente: {i['pagina']}")


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--buscar")
    p.add_argument("--imagenes", action="store_true")
    p.add_argument("--commons")
    p.add_argument("--archivo")
    p.add_argument("--desde", type=float, default=0)
    p.add_argument("--dura", type=float, default=8)
    a = p.parse_args()
    if a.buscar:
        buscar(a.buscar, a.imagenes)
    elif a.commons and a.archivo:
        bajar(a.commons, a.archivo, a.desde, a.dura)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
