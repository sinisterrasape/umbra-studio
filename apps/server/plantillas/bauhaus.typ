// «Bauhaus»: adaptada de obelisk, de atzlt (MIT). Títulos enormes y una línea que recorre el libro.
#import "comun.typ": *
#import "portada.typ": portada

#let gris = luma(180)
#show: base.with(fuente: "TeX Gyre Pagella", margen: (left: 20%, right: 11%, top: 13%, bottom: 13%))
#portada
#let eje = 16%
#set page(background: context { place(top + left, dx: eje, line(angle: 90deg, length: 100%, stroke: .75pt + gris)); for i in range(48) { place(top + right, dx: -4.5%, dy: 13% + i * 1.55%, line(length: 3pt, stroke: .4pt + luma(205))) } },
  footer: context { place(left + horizon, dx: -4% * page.width, place(center + horizon, box(fill: white, inset: 4pt, text(font: "Inter", size: .85em, folio())))); text(font: "Inter", size: .8em, fill: luma(110), capitulo-aqui()) })
#show heading: set text(font: "Inter")
#show heading.where(level: 1): it => {
  abre()
  context {
  if it.numbering != none {
    place(top + left, dx: -20% * page.width, dy: -13% * page.height, box(width: 32% * page.width, height: 32% * page.width, fill: white, stroke: .75pt + gris, align(center + horizon, text(size: 21% * page.width, weight: "bold", fill: white, stroke: 1.4pt + tinta, top-edge: "bounds", bottom-edge: "bounds", counter(heading).display("1")))))
  }
  v(if it.numbering != none { 17% * page.height } else { 0pt })
  set par(leading: .32em)
  if it.numbering != none { block(below: .5em, text(size: 1.9em, weight: "light")[Capítulo #counter(heading).display("1")]) }
  block(below: 1.2em, text(size: 2.3em, weight: "black", tracking: -.02em, it.body))
  }
}
#show heading.where(level: 2): it => block(above: 2em, below: 1em, { context place(left + horizon, dx: -4% * page.width, place(center + horizon, circle(radius: .38em, fill: tinta))); text(size: 1.35em, weight: "bold")[#counter(heading).display() #it.body] })
#show link: set text(fill: tinta)
#set table(stroke: .5pt + luma(150))
#show table.cell.where(y: 0): set text(font: "Inter", size: .92em)
#indice(estilo: it => { show outline.entry.where(level: 1): e => aire(cuanto: .8em, text(font: "Inter", weight: "bold", size: .95em, e)); it })
#cuerpo(texto => block(width: 100%, above: 1.6em, below: 1.6em, stroke: 1.2pt + tinta, inset: 1em, texto))
