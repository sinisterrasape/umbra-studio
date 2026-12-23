"""Regenera apps/server/src/voces/catalogo.json: las voces de edge-tts con su ficha y sus rasgos MEDIDOS en el audio.

  python scripts/catalogo_voces.py        (internet y ffmpeg; unos 3 minutos; las muestras van a una carpeta temporal)

Microsoft describe casi todas las voces igual («amable, positiva»): por eso tono, ritmo y entonación se miden aquí.
"""
import asyncio, json, re, subprocess, tempfile
from pathlib import Path
import edge_tts, numpy as np
RAIZ = Path(__file__).resolve().parent.parent; MUESTRAS = Path(tempfile.gettempdir()) / "umbra-muestras"; MUESTRAS.mkdir(exist_ok=True)
UMBRA = RAIZ / "apps/server/src/proyectos/opciones.ts"; DESTINO = RAIZ / "apps/server/src/voces/catalogo.json"
IDI = {"es":"Español","en":"Inglés","pt":"Portugués","fr":"Francés","de":"Alemán","it":"Italiano","hi":"Hindi","ar":"Árabe","id":"Indonesio","ru":"Ruso","ja":"Japonés"}
PAIS = dict(zip("ES MX AR BO CL CO CR CU DO EC GQ GT HN NI PA PE PR PY SV US UY VE GB AU IN BR PT FR CA BE CH DE AT IT AE EG MA SA ID RU JP KR".split(),
 "España|México|Argentina|Bolivia|Chile|Colombia|Costa Rica|Cuba|Rep. Dominicana|Ecuador|Guinea Ecuatorial|Guatemala|Honduras|Nicaragua|Panamá|Perú|Puerto Rico|Paraguay|El Salvador|EE. UU.|Uruguay|Venezuela|Reino Unido|Australia|India|Brasil|Portugal|Francia|Canadá|Bélgica|Suiza|Alemania|Austria|Italia|Emiratos|Egipto|Marruecos|Arabia Saudí|Indonesia|Rusia|Japón|Corea".split("|")))
RASGO = {"Friendly":"amable","Positive":"positiva","Warm":"cálida","Confident":"segura","Authentic":"auténtica","Honest":"honesta","Expressive":"expresiva","Caring":"cercana","Pleasant":"agradable","Approachable":"accesible","Casual":"informal","Sincere":"sincera","Cheerful":"alegre","Clear":"clara","Conversational":"conversacional","Cute":"infantil","Reliable":"fiable","Authority":"con autoridad","Rational":"racional","Passion":"apasionada","Considerate":"atenta","Comfort":"reconfortante","Lively":"animada"}
texto_ts = UMBRA.read_text(encoding="utf-8")
FRASE = {m[0]: m[2] for m in re.findall(r"codigo: '(\w\w)'.*?muestra: (['\"])(.*?)\2,\n", texto_ts, re.S)}
EN_UMBRA = re.findall(r"v\('([\w-]+Neural)'", texto_ts)

def medir(mp3, n):
    a = np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",str(mp3),"-ac","1","-ar","16000","-f","f32le","-"],capture_output=True,check=True).stdout, np.float32)
    w, f0, energia = 1024, [], np.sqrt(np.convolve(a*a, np.ones(1024)/1024, "same"))
    umbral = energia.max()*.12
    for i in range(0, len(a)-w, 320):
        if energia[i+w//2] < umbral: continue
        x = a[i:i+w]*np.hanning(w); r = np.fft.irfft(abs(np.fft.rfft(x, 4096))**2); r /= r[0]+1e-9
        k = 40+int(r[40:229].argmax())            # 70–400 Hz
        if r[k] > .35: f0.append(16000/k)
    f0 = np.array(f0); st = 12*np.log2(f0/np.median(f0)); st = st[abs(st) < 9]
    voz = np.flatnonzero(energia > umbral); dur = (voz[-1]-voz[0])/16000
    return {"hz": round(float(np.median(f0))), "expr": round(float(st.std()),2), "cps": round(n/dur,1), "dur": round(len(a)/16000,1)}

async def generar(sem, voz, idi, nombre):
    sal = MUESTRAS/f"{voz}.{idi}.mp3"; t = FRASE[idi].replace("{n}", nombre)
    async with sem:
        for intento in range(3):
            try:
                if not sal.exists() or sal.stat().st_size < 5000: await asyncio.wait_for(edge_tts.Communicate(t, voz).save(str(sal)), 25)
                return await asyncio.to_thread(medir, sal, len(t))
            except Exception as e:
                err = f"{type(e).__name__}: {e}"; sal.unlink(missing_ok=True); await asyncio.sleep(1+intento)
    return {"error": err[:140]}

async def main():
    todas = await edge_tts.list_voices(); disp = {v["ShortName"]: v for v in todas}
    multi = [k for k in disp if "Multilingual" in k]
    # Siguen funcionando aunque Microsoft ya no las liste: Umbra las ofrece, así que entran en el catálogo.
    faltan = [k for k in EN_UMBRA if k not in disp]; GEN = dict(re.findall(r"v\('([\w-]+Neural)', '[^']*', '(\w+)'\)", texto_ts))
    for k in faltan: disp[k] = {"Gender":"Female" if GEN[k]=="mujer" else "Male","VoiceTag":{"VoicePersonalities":[]}}
    elegidas = [k for k in disp if k in multi or k.split("-")[0] in IDI and (k[:2] in ("es","pt","fr","de","it","hi","id","ru","ja") or k[:5] in ("en-US","en-GB","en-AU","en-IN","ar-SA","ar-EG","ar-AE","ar-MA"))]
    sem, trabajos = asyncio.Semaphore(8), []
    for k in elegidas:
        nombre = re.sub(r"(Multilingual|Expressive)?Neural$", "", k.split("-")[2])
        for i in (list(IDI) if k in multi else [k[:2]]): trabajos.append((k, i, nombre))
    res = await asyncio.gather(*(generar(sem, *t) for t in trabajos))
    voces, fallos = {}, []
    for (k, i, nombre), m in zip(trabajos, res):
        if "error" in m: fallos.append((k, i, m["error"])); continue
        d = disp[k]; _, p, _ = k.split("-")
        x = voces.setdefault(k, {"id":k,"nombre":nombre,"genero":"mujer" if d["Gender"]=="Female" else "hombre","pais":PAIS.get(p,p),"base":k[:2],"multi":k in multi,
          "rasgos":[RASGO.get(r.strip(), r.strip()) for r in d["VoiceTag"]["VoicePersonalities"]],"enUmbra":k in EN_UMBRA,"idiomas":[],"medidas":{}})
        x["idiomas"].append(i); x["medidas"][i] = m
    if fallos: raise SystemExit(f"Sin muestra, no se escribe nada: {fallos}")
    fichas = clasificar(list(voces.values()))
    DESTINO.write_text("[\n" + ",\n".join(" " + json.dumps(v, ensure_ascii=False) for v in fichas) + "\n]\n", encoding="utf-8", newline="\n")
    print(len(disp), "en el servicio;", len(fichas), "en el catálogo")

def clasificar(voces):
    """Tercios de tono (dentro de cada género), entonación y ritmo (frente a la media de su idioma)."""
    base = lambda v: v["base"] if v["base"] in v["medidas"] else v["idiomas"][0]
    m = lambda v: v["medidas"][base(v)]
    tres = lambda x, a, b, t: t[0] if x < a else t[2] if x > b else t[1]
    ritmo = {i: np.median([v["medidas"][i]["cps"] for v in voces if i in v["medidas"]]) for i in IDI}
    hz = {g: np.percentile([m(v)["hz"] for v in voces if v["genero"] == g], [33, 67]) for g in ("hombre", "mujer")}; ex = np.percentile([m(v)["expr"] for v in voces], [33, 67])
    return [{"id": v["id"], "nombre": v["nombre"], "genero": v["genero"], "acento": v["pais"], "idiomas": v["idiomas"],
             "tono": tres(m(v)["hz"], *hz[v["genero"]], ["grave", "tono medio", "aguda"]), "ritmo": tres(m(v)["cps"] / ritmo[base(v)], .96, 1.04, ["pausada", "ritmo medio", "ágil"]),
             "entonacion": tres(m(v)["expr"], *ex, ["serena", "entonación media", "muy entonada"]), "rasgos": v["rasgos"], "hz": m(v)["hz"]} for v in sorted(voces, key=lambda v: (v["nombre"], v["id"]))]

if __name__ == "__main__": asyncio.run(main())
