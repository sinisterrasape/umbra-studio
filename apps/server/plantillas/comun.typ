// Lo que comparten las plantillas de Umbra. El libro llega como datos (JSON): lo que escribe la persona nunca se ejecuta como código.
#let libro = json(sys.inputs.libro)
#let diseno = libro.diseno

// ---- Tamaño y color
#let papel = (a5: "a5", "15x23": "us-trade", a4: "a4").at(diseno.tamano)
#let letra = (a5: 9.5pt, "15x23": 10.5pt, a4: 11.5pt).at(diseno.tamano)
#let color = rgb(diseno.color)
#let luz(c) = oklch(c).components().at(0)
/// El mismo color con otra luz, para que siempre se lea.
#let con-luz(c, l) = { let (_, croma, tono, _) = oklch(c).components(); rgb(oklch(l, croma, tono)) }
/// Para letras y líneas sobre papel blanco, y sobre papel oscuro.
#let tinta = if luz(color) > 48% { con-luz(color, 48%) } else { color }
#let brillo = if luz(color) < 74% { con-luz(color, 74%) } else { color }
/// El color muy aguado, para fondos.
#let agua(c, cuanto) = std.color.mix((c, cuanto), (white, 100% - cuanto), space: std.rgb)
/// Blanco o casi negro: lo que se lea mejor encima.
#let encima(c) = if luz(c) < 66% { white } else { rgb("#16181d") }

/// En qué página cae cada bloque: así el editor enseña la página de lo que se está escribiendo.
#let marca(id) = context [#metadata((id: id, pag: here().page()))<marca>]

// Los títulos llevan una etiqueta y no una marca: su texto se repite en el índice y en la cabecera.
#let marcas() = query(<marca>).map(m => m.value) + query(heading).filter(h => h.has("label")).map(h => (id: str(h.label), pag: h.location().page()))

/// Un texto ya partido en trozos: normal, negrita, cursiva o enlace.
#let linea(trozos) = for x in trozos {
  let t = x.t.split("\n").map(p => [#p]).join(linebreak())
  if x.at("n", default: false) { t = strong(t) }
  if x.at("c", default: false) { t = emph(t) }
  if "e" in x { link(x.e, t) } else { t }
}

/// Solo al revisar: avisa si una palabra es más ancha que su columna. Typst reparte el sitio entre las columnas que no caben.
#let mide-tabla(id, celdas) = if "revisar" in sys.inputs {
  layout(s => {
    let sola(c) = measure(table(columns: 1, inset: 7pt, align: left, c)).width
    let natural = range(celdas.first().len()).map(k => calc.max(..celdas.map(f => sola(f.at(k).entera))))
    let (queda, faltan, ancho) = (s.width, range(natural.len()), natural)
    while faltan.len() > 0 {
      let parte = queda / faltan.len()
      let caben = faltan.filter(k => natural.at(k) <= parte)
      if caben.len() == 0 { for k in faltan { ancho.at(k) = parte }; break }
      queda -= caben.map(k => natural.at(k)).sum()
      faltan = faltan.filter(k => k not in caben)
    }
    let mal = celdas.any(f => f.enumerate().any(((k, c)) => c.palabras.any(p => sola(p) > ancho.at(k) + .5pt)))
    if mal [#metadata(id)<no-cabe>]
  })
}

#let bloque(b, aviso) = {
  if b.tipo == "apartado" [#heading(level: 2, linea(b.texto))#label(b.id)]
  if b.tipo == "texto" { par[#marca(b.id)#linea(b.texto)] }
  if b.tipo == "lista" {
    let items = b.items.enumerate().map(((n, x)) => [#if n == 0 { marca(b.id) }#linea(x)])
    if b.numerada { enum(..items) } else { list(..items) }
  }
  if b.tipo == "aviso" { aviso([#marca(b.id)#if b.titulo.len() > 0 [*#linea(b.titulo)* ]#linea(b.texto)]) }
  if b.tipo == "tabla" {
    let columnas = b.filas.first().len()
    let celdas = b.filas.enumerate().map(((n, f)) => f.enumerate().map(((k, c)) => [#if n + k == 0 { marca(b.id) }#linea(c)]))
    let t = table(columns: columnas, align: left, inset: 7pt, table.header(..celdas.first()), ..celdas.slice(1).flatten())
    mide-tabla(b.id, b.filas.enumerate().map(((n, f)) => f.map(c => (entera: if n == 0 { strong(linea(c)) } else { linea(c) }, palabras: c.map(x => x.t.split(regex("[\\s/-]+"))).flatten().map(p => if n == 0 { strong(p) } else { p })))))
    // Una tabla corta no se parte entre dos páginas; una larga sí, repitiendo su cabecera.
    show figure: set block(breakable: b.filas.len() > 14)
    if b.pie.len() > 0 { figure(t, kind: table, caption: linea(b.pie)) } else { align(center, t) }
  }
  if b.tipo == "imagen" {
    // Nunca más alta que media página larga: una captura de móvil no se come la hoja.
    let i = [#marca(b.id)#layout(s => {
      let x = image(b.archivo, width: 88%, alt: b.pie.map(t => t.t).join(default: ""))
      let alto = measure(x, width: s.width).height
      if alto > 62% * page.height { image(b.archivo, height: 62% * page.height, alt: b.pie.map(t => t.t).join(default: "")) } else { x }
    })]
    if b.pie.len() > 0 { figure(i, kind: image, caption: linea(b.pie)) } else { block(width: 100%, above: 1.6em, below: 1.6em, align(center, i)) }
  }
}

#let cuerpo(aviso) = {
  for c in libro.capitulos {
    [#heading(level: 1, c.titulo)#label(c.id)]
    for b in c.bloques { bloque(b, aviso) }
  }
  // Las fotos con licencia llevan su crédito al final, sin contar como capítulo.
  let creditos = libro.at("creditos", default: ())
  if creditos.len() > 0 {
    pagebreak(weak: true)
    block(below: 1.2em, text(size: 1.3em, weight: "bold")[Créditos de las imágenes])
    set par(justify: false)
    set text(size: .88em)
    for c in creditos { block(below: .8em, linea(c)) }
  }
  marca("fin")
}

// ---- Para las plantillas hechas aquí
/// El capítulo de esta página, recortado si es muy largo. Nada en la página donde empieza uno.
#let recorta(t, max) = if t.clusters().len() > max { t.clusters().slice(0, max - 2).join().trim() + "…" } else { t }
#let capitulo-aqui(siempre: false, max: 58) = {
  let pag = here().page()
  let hs = query(heading.where(level: 1)).filter(h => h.has("label"))
  if not siempre and hs.any(h => h.location().page() == pag) { return none }
  let h = hs.filter(h => h.location().page() <= pag).at(-1, default: none)
  if h == none { return none }
  recorta(libro.capitulos.find(c => c.id == str(h.label)).titulo, max)
}
#let numero() = counter(heading).get().first()
#let folio() = str(here().page() - 1)

/// Lo que tienen todas: papel, letra, español, figuras numeradas por capítulo. Lo propio de cada una va encima.
#let base(fuente: "Lato", fondo: white, texto: rgb("#1d1f24"), margen: (x: 14%, top: 13%, bottom: 13%), it) = {
  set document(title: libro.titulo, author: diseno.autor)
  set page(paper: papel, margin: margen, fill: fondo)
  set text(font: fuente, size: letra, lang: "es", fill: texto)
  set par(justify: true, leading: .72em, spacing: 1.15em)
  set heading(numbering: "1.1")
  set list(indent: .4em, body-indent: .6em, spacing: .85em)
  set enum(indent: .4em, body-indent: .6em, spacing: .85em)
  set figure(numbering: n => numbering("1.1", numero(), n), gap: .9em)
  show figure: set block(above: 1.6em, below: 1.6em)
  show figure.caption: set text(size: .88em)
  show figure.where(kind: table): set figure.caption(position: top)
  show table: set par(justify: false)
  show table: set text(size: .94em, hyphenate: false)
  show table.cell.where(y: 0): set text(weight: "bold")
  show heading: set text(hyphenate: false)
  show heading: set par(justify: false)
  show heading: set block(sticky: true)
  show outline: set par(justify: false)
  it
}
/// Lo primero de cada capítulo: página nueva y figuras desde 1.
#let abre(aparte: true) = {
  if aparte { pagebreak(weak: true) }
  for k in (image, table) { counter(figure.where(kind: k)).update(0) }
}
/// Una línea del índice con aire encima.
#let aire(e, cuanto: 1em) = block(above: cuanto, e)
/// El aviso sencillo: un recuadro con una raya a la izquierda.
#let recuadro(fondo, raya, ..mas) = texto => block(width: 100%, inset: (x: 1.1em, y: .95em), above: 1.5em, below: 1.5em, fill: fondo, stroke: (left: 2.5pt + raya), ..mas, texto)
/// El índice, en su propia página y sin contar como capítulo.
#let indice(titulo: "Índice", estilo: it => it) = {
  counter(page).update(1)
  estilo[#outline(title: titulo, depth: 2, indent: auto)]
  pagebreak(weak: true)
}
