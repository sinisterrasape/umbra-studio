// Lo que comparten las plantillas de Umbra. El libro llega como datos (JSON): lo que escribe la persona nunca se ejecuta como código.
#let libro = json(sys.inputs.libro)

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
    show figure: set block(breakable: true)
    if b.pie.len() > 0 { figure(t, kind: table, caption: linea(b.pie)) } else { align(center, t) }
  }
  if b.tipo == "imagen" {
    let i = [#marca(b.id)#image(b.archivo, width: 88%)]
    if b.pie.len() > 0 { figure(i, kind: image, caption: linea(b.pie)) } else { align(center, i) }
  }
}

#let cuerpo(aviso) = {
  for c in libro.capitulos {
    [#heading(level: 1, c.titulo)#label(c.id)]
    for b in c.bloques { bloque(b, aviso) }
  }
  marca("fin")
}
