// Plantilla «Moderna»: el tema modern de Bookly (MIT), con la portada de Umbra.
#import "@preview/bookly:5.3.2": *
#import "comun.typ": cuerpo, libro

#let azul = rgb("#1d5fa8")
#let portada = page(margin: (x: 14%, y: 16%), header: none, footer: none, fill: azul)[
  #set text(fill: white)
  #set par(justify: false)
  #v(1fr)
  #text(size: 2.6em, weight: "bold", libro.titulo)
  #v(1em)
  #line(length: 22%, stroke: 2pt + white)
  #v(1em)
  #text(size: 1.25em, libro.subtitulo)
  #v(2fr)
]

#show: bookly.with(title: libro.titulo, author: "", theme: modern, lang: "es", fonts: (body: "Lato"), colors: (primary: azul, secondary: rgb("#bcd3ec")),
  title-page: portada, config-options: (open-right: false, paper-size: "a5"))
#show: main-matter
#tableofcontents
#cuerpo(texto => custom-box(icon: "tip", texto))
