// «Guía corta»: adaptada de guido, de Jomaway (MIT). Los capítulos van seguidos, sin saltar de página.
#import "comun.typ": *
#import "portada.typ": portada

#let texto = rgb("#454862")
#show: base.with(fuente: "Mulish", texto: texto, margen: (x: 11%, top: 12%, bottom: 12%))
#portada
#set page(header: context { set text(size: .82em); [#capitulo-aqui(siempre: true, max: 36) #h(1fr) #emph(recorta(libro.titulo, 36))] },
  footer: context grid(columns: (1fr, auto, 1fr), column-gutter: 1em, align: horizon, line(length: 100%, stroke: .8pt + tinta), folio(), line(length: 100%, stroke: .8pt + tinta)))
#show heading: set text(font: "Days One", weight: "regular")
#show heading.where(level: 1): it => abre(aparte: false) + block(above: 2.4em, below: 1.1em, text(size: 1.5em, fill: tinta)[#if it.numbering != none [#counter(heading).display("1.") ]#it.body])
#show heading.where(level: 2): it => block(above: 1.7em, below: .9em, text(size: 1.12em)[#counter(heading).display() #it.body])
#show link: set text(fill: tinta)
#set table(stroke: (_, y) => if y == 0 { (bottom: .6pt + luma(180)) }, fill: (_, y) => if y == 0 { luma(232) } else if calc.even(y) { luma(247) })
#show table: it => block(radius: 3pt, clip: true, stroke: .5pt + luma(200), it)
#indice()
#cuerpo(texto => block(width: 100%, above: 1.4em, below: 1.4em, radius: 4pt, clip: true, stroke: (left: 3pt + tinta), fill: agua(color, 13%), inset: 1em, texto))
