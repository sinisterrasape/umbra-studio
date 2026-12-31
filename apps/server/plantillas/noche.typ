// «Noche»: adaptada de noteworks, de Sihoo Lee y Hojun Lee (MIT), con su paleta «aether».
#import "comun.typ": *
#import "portada.typ": portada

#let (noche, caja, claro, apagado) = (rgb("#0f172a"), rgb("#1e293b"), rgb("#d5deea"), rgb("#8b9bb1"))
#show: base.with(fuente: "Libertinus Serif", fondo: noche, texto: claro)
#set text(size: 1.12em)
#portada
#set page(footer: context { set text(size: .85em, fill: apagado); [#capitulo-aqui() #h(1fr) #folio()] })
#show heading.where(level: 1): it => { abre(); v(1.2em); block(below: 1.5em, inset: (y: .9em), stroke: (y: .6pt + apagado), width: 100%, text(size: 1.8em, fill: brillo)[#if it.numbering != none [#counter(heading).display("1") #h(.3em)]#it.body]) }
#show heading.where(level: 2): it => block(above: 1.9em, below: 1em, text(size: 1.28em, fill: brillo)[#counter(heading).display() #h(.3em) #it.body])
#show link: set text(fill: brillo)
#show figure.caption: set text(fill: apagado)
#set table(stroke: .5pt + rgb("#3b4a63"), fill: (_, y) => if y == 0 { caja })
#set list(marker: text(fill: brillo, sym.bullet))
#indice(estilo: it => { show outline.entry.where(level: 1): e => aire(cuanto: .8em, strong(e)); it })
#cuerpo(recuadro(caja, brillo))
