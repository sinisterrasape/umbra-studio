// «Pestañas»: el tema pretty de Bookly (MIT).
#import "@preview/bookly:5.3.2": *
#import "comun.typ": agua, color, con-luz, cuerpo, diseno, letra, libro, luz, papel, tinta
#import "portada.typ": portada

#show: bookly.with(title: libro.titulo, author: diseno.autor, theme: pretty, lang: "es", fonts: (size: letra + .5pt, body: "Mulish"), colors: (primary: tinta, secondary: agua(tinta, 30%)),
  title-page: portada, config-options: (open-right: false, justify-headings: false, paper-size: papel))
#show heading: set text(hyphenate: false)
#show: main-matter
#tableofcontents
#cuerpo(texto => custom-box(icon: "tip", color: tinta, texto))
