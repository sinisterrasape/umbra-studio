// «Ondas»: adaptada de ilkman, de ilkermansur (MIT). Mucho aire a la izquierda del texto.
#import "comun.typ": *
#import "portada.typ": portada

#let honda = con-luz(color, 27%)
#show: base.with(fuente: "Mulish", texto: honda, margen: (left: 24%, right: 11%, top: 13%, bottom: 12%))
#portada
#set page(header: context { let t = capitulo-aqui(); if t != none { block(width: 100%, inset: (bottom: 5pt), stroke: (bottom: .4pt + agua(color, 40%)), align(right, text(size: .82em, fill: honda.lighten(35%), t))) } },
  footer: context align(right, text(size: .85em, fill: honda.lighten(35%), folio())))
#show heading.where(level: 1): it => {
  abre()
  v(1.6em)
  if it.numbering != none { block(below: .7em, text(size: .92em, fill: tinta, weight: "bold", tracking: .06em, upper[Capítulo #counter(heading).display("1")])) }
  block(below: .7em, text(size: 1.85em, weight: "extrabold", fill: tinta, it.body))
  line(length: 100%, stroke: 1.2pt + agua(color, 45%))
  v(1em)
}
#show heading.where(level: 2): it => block(above: 1.9em, below: 1em, { place(left, dx: -3.1em, text(size: 1.02em, weight: "bold", fill: agua(tinta, 75%), counter(heading).display())); text(size: 1.22em, weight: "extrabold", fill: tinta, it.body) })
#show link: set text(fill: tinta)
#show figure.caption: it => [#text(weight: "bold", fill: tinta)[#it.supplement #context it.counter.display(it.numbering).] #it.body]
#set table(stroke: .5pt + agua(color, 40%), fill: (_, y) => if y == 0 { tinta } else if calc.odd(y) { agua(color, 12%) })
#show table.cell.where(y: 0): set text(fill: white)
#set list(marker: text(fill: tinta, sym.bullet))
#indice(estilo: it => {
  show heading: it => block(below: 1.5em, text(size: 1.85em, weight: "extrabold", fill: tinta, it.body))
  show outline.entry.where(level: 1): e => aire(cuanto: .7em, strong(e))
  it
})
#cuerpo(recuadro(agua(color, 12%), tinta))
