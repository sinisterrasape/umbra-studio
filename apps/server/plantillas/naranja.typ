// «Naranja»: adaptada de orange-book, de Flavio Barisi (MIT-0). Una franja a todo color abre cada capítulo.
#import "comun.typ": *
#import "portada.typ": foto, portada

#show: base.with(margen: (x: 15%, top: 14%, bottom: 11%))
#portada
#set page(header: context {
  let t = capitulo-aqui()
  if t != none { block(width: 100%, inset: (bottom: 5pt), stroke: (bottom: .5pt + tinta), text(size: .88em)[*#numero()* #h(.5em) #t #h(1fr) #folio()]) }
})
#show heading.where(level: 1): it => {
  abre()
  context {
    let (w, h) = (page.width, page.height)
    let caja = block(inset: (left: 1.6em, right: 15% * w, y: 1.3em), width: 85% * w, stroke: (right: none, rest: 1.5pt + tinta), radius: (left: 9pt), fill: white.transparentize(8%), text(size: 1.75em, fill: rgb("#1d1f24"))[#counter(heading).display("1.") #it.body])
    let (alto, banda) = (measure(caja).height, 31% * h)
    place(top + left, dx: -15% * w, dy: -14% * h, box(width: w, height: banda, clip: true, foto(w, banda)))
    // El título va al pie de la franja; si es muy largo, la franja se queda corta y el texto baja.
    let y = calc.max(-7% * h, banda - 14% * h - alto + .6em.to-absolute())
    place(top + left, dy: y, caja)
    v(calc.max(banda - 14% * h, y + alto) + 2em.to-absolute())
  }
}
#show heading.where(level: 2): it => block(above: 1.9em, below: 1em, text(size: 1.2em, fill: tinta)[#counter(heading).display() #h(.4em) #it.body])
#show link: set text(fill: tinta)
#set table(stroke: none, fill: (_, y) => if y == 0 { tinta } else if calc.even(y) { agua(color, 16%) })
#show table.cell.where(y: 0): set text(fill: white)
#set list(marker: text(fill: tinta, sym.bullet))
#indice(estilo: it => {
  show outline.entry.where(level: 1): e => aire(cuanto: .9em, link(e.element.location(), block(width: 100%, fill: agua(color, 24%), inset: 0pt, grid(columns: (2.6em, 1fr, auto), align: horizon, inset: (x: .7em, y: .6em), grid.cell(fill: tinta, align(center, text(fill: white, weight: "bold", e.prefix()))), strong(e.body()), strong(e.page())))))
  show outline.entry.where(level: 2): e => link(e.element.location(), block(inset: (left: 3.3em, right: .7em), above: .7em)[#text(fill: tinta, e.prefix()) #h(.4em) #e.body() #box(width: 1fr, repeat(gap: .3em)[.]) #e.page()])
  show heading: it => block(below: 1.4em, text(size: 1.7em, fill: tinta, it.body))
  it
})
#cuerpo(texto => block(above: 1.5em, below: 1.5em, grid(columns: (auto, 1fr), column-gutter: 1em, align: (top, horizon), circle(radius: .85em, fill: agua(color, 30%), stroke: .8pt + tinta, align(center + horizon, text(fill: tinta, weight: "bold", "!"))), texto)))
