// «Sobria»: adaptada de ilm, de Muhammad Talal Anwar (MIT-0). Solo texto, muy fácil de leer.
#import "comun.typ": *
#import "portada.typ": portada

#show: base.with(fuente: "Libertinus Serif", margen: (x: 15%, top: 13%, bottom: 13%))
#set text(size: 1.16em)
#portada
#set page(footer: context align(right, { let t = capitulo-aqui(max: 44); if t != none { text(size: .78em, tracking: .06em, upper(t)); h(1em) }; folio() }))
#show heading: set text(font: "Lato")
#show heading.where(level: 1): it => { abre(); block(below: 1.4em, text(size: 1.6em, if it.numbering == none { it.body } else { grid(columns: (auto, 1fr), column-gutter: .5em, text(fill: tinta, counter(heading).display("1")), it.body) })) }
#show heading.where(level: 2): it => block(above: 1.9em, below: 1.1em, text(size: 1.2em, grid(columns: (auto, 1fr), column-gutter: .5em, text(fill: tinta, counter(heading).display()), it.body)))
#show link: set text(fill: tinta)
#show figure.caption: it => [*#it.supplement #context it.counter.display(it.numbering):* #it.body]
#set table(stroke: .5pt + luma(200))
#indice(estilo: it => { set outline.entry(fill: repeat(gap: .5em)[.]); show outline.entry.where(level: 1): e => aire(cuanto: 1em, strong(e)); it })
#cuerpo(texto => block(width: 100%, above: 1.5em, below: 1.5em, fill: luma(246), stroke: (y: .5pt + luma(200)), inset: 1.1em, texto))
