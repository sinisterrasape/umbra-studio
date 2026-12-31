// «Abismo»: inspirada en twilight-book, de CrossDark (MIT). Páginas negras con un marco de raíces, dibujado aquí para que imprima nítido.
#import "comun.typ": *
#import "portada.typ": portada

#let vivo = con-luz(color, calc.min(calc.max(luz(color), 42%), 62%))
#show: base.with(fuente: "Libertinus Serif", fondo: black, texto: rgb("#f1eeee"), margen: (x: 15%, top: 14%, bottom: 14%))
#set text(size: 1.12em)
#portada
// Dos hebras que se cruzan por todo el borde.
#let marco = context {
  let (w, h) = (page.width, page.height)
  let hebra(largo, fase, pasa) = { let n = 60; curve(stroke: (paint: vivo, thickness: .006 * w, cap: "round"), ..range(n + 1).map(i => { let p = pasa(i / n * largo, (.034 + .017 * calc.sin(i / n * largo / w * 1900deg + fase)) * w); if i == 0 { curve.move(p) } else { curve.line(p) } })) }
  for fase in (0deg, 150deg) {
    place(top + left, hebra(h, fase, (l, o) => (o, l))); place(top + left, hebra(h, fase, (l, o) => (w - o, l)))
    place(top + left, hebra(w, fase, (l, o) => (l, o))); place(top + left, hebra(w, fase, (l, o) => (l, h - o)))
  }
  for (x, y) in ((0pt, 0pt), (w, 0pt), (0pt, h), (w, h)) { place(top + left, dx: x - .045 * w, dy: y - .045 * w, circle(radius: .045 * w, fill: vivo)) }
}
#set page(background: marco, footer: context align(center, text(size: .85em, fill: rgb("#c9bfbf"), { let t = capitulo-aqui(); if t != none { upper(text(size: .85em, t)); linebreak() }; folio() })))
#show heading.where(level: 1): it => { abre(); v(1em); block(below: 1.5em, text(size: 2em)[#if it.numbering != none [#text(fill: brillo, counter(heading).display("1.")) ]#it.body]) }
#show heading.where(level: 2): it => block(above: 1.9em, below: 1em, inset: (left: .8em), stroke: (left: 2pt + vivo), text(size: 1.3em)[#counter(heading).display() #h(.2em) #it.body])
#show link: set text(fill: brillo)
#set table(stroke: .5pt + rgb("#5d5658"), fill: (_, y) => if y == 0 { con-luz(color, 26%) })
#set list(marker: text(fill: brillo, sym.bullet))
#indice(estilo: it => { show outline.entry.where(level: 1): e => aire(cuanto: .8em, strong(e)); it })
#cuerpo(recuadro(con-luz(color, 26%), brillo))
