// «Crema»: adaptada de craken-book, de Pietro Agnoli (MIT-0). Papel cálido y números grandes de color.
#import "comun.typ": *
#import "portada.typ": portada

#let (papel-crema, calido, raya, suave) = (rgb("#fbf7f0"), rgb("#f4eadc"), rgb("#e3d5c1"), rgb("#6c5849"))
#let vivo = if luz(color) > 64% { con-luz(color, 64%) } else { color }
#let rotulo(t, ..x) = text(font: "Fraunces", weight: 600, size: .84em, ..x, t)
#show: base.with(fuente: "Libertinus Serif", fondo: papel-crema, texto: rgb("#2e221b"), margen: (left: 12%, right: 19%, top: 12%, bottom: 12%))
#set text(size: 1.1em)
#portada
#set page(header: context align(right, rotulo(fill: suave, capitulo-aqui())), footer: context align(right, rotulo(fill: suave, folio())))
#show heading: set text(font: "Fraunces", weight: 600)
#show heading.where(level: 1): it => {
  abre()
  v(8%)
  if it.numbering != none {
    block(below: .5em, rotulo(fill: suave)[Capítulo])
    block(below: 1.1em, text(size: 5em, weight: 500, fill: vivo, top-edge: "cap-height", bottom-edge: "baseline", counter(heading).display("1")))
  }
  block(below: 1.3em, { set par(leading: .4em); text(size: 2em, it.body) })
}
#show heading.where(level: 2): it => block(above: 1.8em, below: .9em, text(size: 1.32em)[#counter(heading).display() #h(.3em) #it.body])
#show link: set text(fill: tinta)
#set list(marker: text(fill: vivo, sym.bullet))
#set enum(numbering: n => rotulo(fill: tinta, str(n) + "."))
#show figure.caption: it => align(left, text(fill: suave)[#rotulo(fill: tinta, size: 1em)[#it.supplement #context it.counter.display(it.numbering)] #h(.4em) #it.body])
#set table(stroke: (_, y) => (bottom: .5pt + if y == 0 { suave } else { raya }))
#show table.cell.where(y: 0): set text(font: "Fraunces", weight: 600, fill: suave)
#indice(estilo: it => {
  show heading: it => block(above: 0pt, below: 1.4em, text(size: 2em, it.body))
  show outline.entry.where(level: 1): e => aire(cuanto: .8em, text(font: "Fraunces", weight: 600, size: .95em, e))
  it
})
#cuerpo(texto => block(width: 100%, above: 1.5em, below: 1.5em, fill: calido, radius: 5pt, inset: 1.1em, grid(columns: (auto, 1fr), column-gutter: .8em, pad(top: .25em, circle(radius: .3em, fill: vivo)), texto)))
