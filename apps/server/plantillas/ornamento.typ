// «Ornamento»: adaptada de min-book, de Maycon F. Melo (MIT-0), con su marco. Cada capítulo se abre con una página enmarcada.
#import "comun.typ": *
#import "portada.typ": portada

#show: base.with(fuente: "TeX Gyre Pagella", margen: (x: 15%, top: 13%, bottom: 13%))
#set par(leading: .66em, spacing: .85em, first-line-indent: 1.2em)
#portada
#set page(footer: context align(center, text(size: .95em, folio())))
#let adorno(tono, ancho) = image(bytes(read("adorno.svg").replace("#9B681B", tono.to-hex())), width: ancho)
#show heading.where(level: 1): it => if it.numbering == none { align(center, block(below: 1.4em, text(size: 1.8em, weight: "regular", it.body))) } else {
  abre()
  page(footer: none, background: { let a = adorno(agua(tinta, 55%), 93%); place(top + center, dy: 1.8%, a); place(bottom + center, dy: -1.8%, rotate(180deg, a)) },
    align(center + horizon, { text(size: 1.15em, font: "Cinzel", fill: tinta, tracking: .08em)[Capítulo #counter(heading).display("I")]; v(1em); block(width: 82%, text(size: 1.95em, weight: "regular", it.body)) }))
}
#show heading.where(level: 2): it => align(center, block(above: 2em, below: 1.2em, text(size: 1.3em, weight: "regular", it.body)))
#show link: set text(fill: tinta)
#set table(stroke: (_, y) => (top: if y == 0 { .8pt + tinta }, bottom: if y == 0 { .5pt + tinta } else { .3pt + agua(tinta, 45%) }))
#indice(estilo: it => {
  set outline.entry(fill: repeat(gap: .3em)[.])
  show outline.entry.where(level: 1): e => aire(cuanto: .8em, strong(link(e.element.location(), e.indented(numbering("I.", ..counter(heading).at(e.element.location())), e.inner()))))
  show outline.entry.where(level: 2): e => link(e.element.location(), pad(left: 2em, e.inner()))
  it
})
#cuerpo(texto => align(center, block(width: 88%, above: 1.6em, below: 1.6em, inset: (x: 1em, y: 1em), stroke: (y: .6pt + tinta), align(left, { set par(first-line-indent: 0pt); texto }))))
