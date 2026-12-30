// «Informe»: adaptada de biz-report, de Gareth Webber (Apache-2.0; cambiada: textos en español, tamaños y portada).
#import "comun.typ": *
#import "portada.typ": portada

#show: base.with(margen: (x: 12.5%, top: 13%, bottom: 11%))
#set par(justify: false)
#portada
#set page(header: context { let t = capitulo-aqui(); if t != none { block(width: 100%, inset: (bottom: 5pt), stroke: (bottom: .5pt + tinta), text(size: .85em, fill: tinta)[#upper(t) #h(1fr) #folio()]) } })
#show heading: set text(font: "IBM Plex Sans", weight: "semibold")
#show heading.where(level: 1): it => { abre(); block(width: 100%, below: 1.7em, inset: (bottom: .55em), stroke: (bottom: .6pt + tinta), text(size: 1.75em, fill: tinta, if it.numbering == none { align(right, it.body) } else { grid(columns: (auto, 1fr), column-gutter: 1em, align: (left, right), counter(heading).display("1."), it.body) })) }
#show heading.where(level: 2): it => block(above: 1.9em, below: 1em, text(size: 1.35em)[#counter(heading).display() #h(.4em) #it.body])
#show link: it => underline(text(fill: tinta, it))
#set table(stroke: .5pt + agua(tinta, 60%), fill: (_, y) => if calc.even(y) { agua(color, 14%) })
#indice(estilo: it => { show outline.entry.where(level: 1): e => aire(cuanto: 1em, strong(e)); it })
#cuerpo(texto => block(width: 100%, above: 1.5em, below: 1.5em, fill: agua(color, 14%), stroke: .8pt + tinta, radius: 7pt, inset: 1em, grid(columns: (auto, 1fr), column-gutter: 1em, align: horizon, circle(radius: .8em, fill: tinta, align(center + horizon, text(font: "Libertinus Serif", style: "italic", weight: "bold", fill: white, size: 1.1em, "i"))), texto)))
