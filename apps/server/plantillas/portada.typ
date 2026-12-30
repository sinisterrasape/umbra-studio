// Las portadas de Umbra. Sirven con cualquier plantilla. El título se encoge hasta que cabe entero.
#import "comun.typ": agua, brillo, color, con-luz, diseno, encima, libro, luz, papel, tinta

/// Escribe un texto lo más grande que quepa en ese ancho y ese alto, sin cortar palabras.
#let papel-ancho() = page.width
#let encajar(texto, ancho, alto, maximo, ..estilo) = {
  set par(justify: false, leading: if maximo > .06 * papel-ancho() { .3em } else { .5em })
  let pone(t) = text(size: t, hyphenate: false, ..estilo, texto)
  let cabe(t) = measure(pone(t), width: ancho).height <= alto and texto.split(regex("\\s+")).all(p => measure(text(size: t, ..estilo, p)).width <= ancho)
  let t = maximo
  while t > 9pt and not cabe(t) { t = t * .94 }
  block(width: ancho, pone(t))
}
#let titulo = libro.titulo
#let hay-imagen = diseno.imagen != none

// Cada portada recibe el ancho (w) y el alto (h) de la hoja.
#let pie(w, h, tono) = if diseno.autor != "" { place(bottom + left, dx: 9% * w, dy: -6% * h, block(width: 82% * w, text(size: .026 * w, fill: tono, tracking: .04em, diseno.autor))) }
#let lisa(w, h) = {
  let t = encima(color)
  place(top + left, rect(width: w, height: h, fill: color))
  place(horizon + left, dx: 12% * w, dy: -5% * h, {
    encajar(titulo, 76% * w, 42% * h, .125 * w, weight: "bold", fill: t)
    v(.045 * w)
    line(length: 17% * w, stroke: .005 * w + t)
    v(.045 * w)
    encajar(libro.subtitulo, 70% * w, 18% * h, .042 * w, fill: t)
  })
  place(bottom + left, dx: 12% * w, dy: -7% * h, text(size: .03 * w, fill: t, diseno.autor))
}
#let bloques(w, h) = {
  let f = if luz(color) > 60% { con-luz(color, 52%) } else { color }
  let clara = con-luz(f, 78%)
  let honda = con-luz(f, calc.max(luz(f) - 22%, 14%))
  place(top + left, rect(width: w, height: h, fill: f))
  let filas = ((0, 34, white), (36, 20, clara), (59, 41, white), (8, 47, honda), (58, 42, white), (0, 19, clara), (21, 54, white), (77, 23, honda), (27, 34, white), (63, 37, clara), (0, 45, honda), (46, 17, white))
  for (n, (x, a, c)) in filas.enumerate() {
    let y = (0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4).at(n)
    place(top + left, dx: x * w / 100, dy: (8 + y * 6.6) * h / 100, rect(width: a * w / 100, height: 5.4 * h / 100, fill: c))
  }
  place(top + left, dx: 60% * w, dy: 5% * h, line(angle: 90deg, length: 40% * h, stroke: .004 * w + white))
  place(top + left, dx: 60% * w - .014 * w, dy: 3.8% * h, circle(radius: .014 * w, fill: white))
  place(top + left, dx: 9% * w, dy: 49% * h, {
    encajar(titulo, 80% * w, 27% * h, .135 * w, font: "Inter", weight: "black", fill: white)
    v(.035 * w)
    line(length: 82% * w, stroke: .003 * w + white)
    v(.05 * w)
    encajar(libro.subtitulo, 78% * w, 9% * h, .038 * w, fill: white)
  })
  pie(w, h, white)
}
#let eclipse(w, h) = {
  place(top + left, rect(width: w, height: h, fill: rgb("#0b0c10")))
  let r = .33 * w
  let halo = 1.55 * r
  place(top + left, dx: w / 2 - halo, dy: .33 * h - halo, circle(radius: halo, fill: gradient.radial((brillo.transparentize(20%), 0%), (brillo.transparentize(20%), 62%), (brillo.transparentize(72%), 74%), (brillo.transparentize(100%), 100%))))
  place(top + left, dx: w / 2 - r, dy: .33 * h - r, circle(radius: r, fill: rgb("#0b0c10"), stroke: .006 * w + con-luz(brillo, 88%)))
  place(top + center, dy: .64 * h, align(center, {
    encajar(titulo, 80% * w, 18% * h, .1 * w, font: "Libertinus Serif", fill: rgb("#f7f4ee"))
    v(.05 * w)
    encajar(libro.subtitulo, 70% * w, 8% * h, .034 * w, fill: rgb("#c9c6bf"))
  }))
  place(bottom + center, dy: -5% * h, text(size: .026 * w, fill: rgb("#c9c6bf"), diseno.autor))
}
#let ondas(w, h) = {
  place(top + left, rect(width: w, height: h, fill: white))
  let n = 40
  for i in range(n) {
    let x = i / (n - 1)
    let a = calc.sin(x * 180deg) * (.35 + .65 * calc.abs(calc.sin(x * 1400deg) * calc.cos(x * 520deg + 40deg)))
    let alto = calc.max(.02, a) * .4 * h
    place(top + left, dx: (.09 + .82 * x) * w - .005 * w, dy: .32 * h - alto / 2, rect(width: .01 * w, height: alto, radius: .005 * w, fill: if calc.rem(i, 3) == 0 { tinta } else { agua(color, 62%) }))
  }
  place(top + left, dx: 9% * w, dy: 58% * h, {
    encajar(titulo, 82% * w, 20% * h, .1 * w, font: "Mulish", weight: "black", fill: tinta)
    v(.045 * w)
    encajar(libro.subtitulo, 76% * w, 9% * h, .038 * w, font: "Mulish", fill: rgb("#4a4f57"))
  })
  pie(w, h, rgb("#4a4f57"))
}
#let marco(w, h) = {
  let f = con-luz(color, calc.min(luz(color), 28%))
  let oro = if luz(color) < 34% { rgb("#b8872f") } else { con-luz(color, 70%) }
  place(top + left, rect(width: w, height: h, fill: f))
  let adorno = image(bytes(read("adorno.svg").replace("#9B681B", oro.to-hex())), width: 93% * w)
  place(top + center, dy: 1.8% * h, adorno)
  place(bottom + center, dy: -1.8% * h, rotate(180deg, adorno))
  place(horizon + center, align(center, {
    encajar(titulo, 62% * w, 27% * h, .085 * w, font: "Cinzel", fill: rgb("#faf6ee"))
    v(.05 * w)
    encajar(libro.subtitulo, 60% * w, 11% * h, .038 * w, font: "TeX Gyre Pagella", fill: rgb("#e0d8c8"))
  }))
  place(bottom + center, dy: -13% * h, text(size: .032 * w, font: "TeX Gyre Pagella", fill: rgb("#e0d8c8"), diseno.autor))
}
#let franja(w, h) = {
  place(top + left, rect(width: w, height: h, fill: white))
  place(bottom + left, polygon(fill: agua(color, 26%), (0pt, 0pt), (w, 0pt), (w, -.26 * h), (.56 * w, -.26 * h)))
  place(top + left, rect(width: 9% * w, height: h, fill: tinta))
  place(top + left, dx: 17% * w, dy: 17% * h, {
    encajar(titulo, 73% * w, 34% * h, .1 * w, font: "IBM Plex Sans", weight: "semibold", fill: rgb("#16181d"))
    v(.055 * w)
    encajar(libro.subtitulo, 70% * w, 13% * h, .042 * w, font: "IBM Plex Sans", fill: tinta)
  })
  place(bottom + left, dx: 17% * w, dy: -6% * h, text(size: .03 * w, font: "IBM Plex Sans", fill: rgb("#16181d"), diseno.autor))
}
#let raices(w, h) = {
  let c = con-luz(color, calc.min(calc.max(luz(color), 42%), 62%))
  place(top + left, rect(width: w, height: h, fill: black))
  // Líneas que nacen en los bordes y se curvan hacia el centro, iguales a los dos lados.
  for i in range(15) {
    let y = (i / 14) * h
    let sube = if calc.rem(i, 2) == 0 { 1 } else { -1 }
    let largo = (.2 + .22 * calc.abs(calc.sin(i * 67deg))) * w
    for lado in (1, -1) {
      let x(v) = if lado == 1 { v } else { w - v }
      place(top + left, curve(stroke: (paint: c, thickness: .011 * w, cap: "round"), curve.move((x(-.02 * w), y)),
        curve.cubic((x(.3 * largo), y - sube * .05 * h), (x(.55 * largo), y + sube * .07 * h), (x(largo), y + sube * .02 * h)),
        curve.cubic((x(largo + .05 * w), y), (x(largo + .07 * w), y - sube * .04 * h), (x(largo + .05 * w), y - sube * .075 * h))))
      place(top + left, curve(stroke: (paint: c, thickness: .007 * w, cap: "round"), curve.move((x(.52 * largo), y + sube * .012 * h)), curve.cubic((x(.7 * largo), y + sube * .05 * h), (x(.6 * largo), y + sube * .07 * h), (x(.82 * largo), y + sube * .085 * h))))
    }
  }
  let r = .36 * w
  place(top + left, dx: w / 2 - r, dy: h / 2 - r, circle(radius: r, fill: c, stroke: .02 * w + black))
  place(horizon + center, align(center, {
    encajar(titulo, 56% * w, .34 * w, .09 * w, font: "Libertinus Serif", fill: encima(c))
    if libro.subtitulo != "" { v(.035 * w); encajar(libro.subtitulo, 50% * w, .15 * w, .032 * w, font: "Libertinus Serif", fill: encima(c)) }
  }))
  if diseno.autor != "" { place(bottom + center, dy: -5% * h, box(fill: black, inset: .02 * w, text(size: .03 * w, font: "Libertinus Serif", fill: white, diseno.autor))) }
}
/// Si aún no hay foto, círculos del color elegido.
#let foto(w, h) = if hay-imagen { image(diseno.imagen, width: w, height: h, fit: "cover", alt: "") } else {
  box(width: w, height: h, clip: true, fill: con-luz(color, 62%), {
    for (x, y, r, l) in ((.2, .75, .5, 52%), (.8, .3, .42, 74%), (.62, .95, .34, 42%)) { place(top + left, dx: x * w - r * w, dy: y * h - r * w, circle(radius: r * w, fill: con-luz(color, l).transparentize(25%))) }
  })
}
#let foto-arriba(w, h) = {
  let t = encima(color)
  place(top + left, rect(width: w, height: h, fill: color))
  place(top + left, foto(w, 56% * h))
  place(top + left, dx: 9% * w, dy: 61% * h, {
    encajar(titulo, 82% * w, 19% * h, .1 * w, weight: "bold", fill: t)
    v(.045 * w)
    encajar(libro.subtitulo, 78% * w, 8% * h, .038 * w, fill: t)
  })
  pie(w, h, t)
}
#let foto-entera(w, h) = {
  place(top + left, foto(w, h))
  place(bottom + left, rect(width: w, height: 72% * h, fill: gradient.linear((black.transparentize(100%), 0%), (black.transparentize(35%), 45%), (black.transparentize(12%), 100%), angle: 90deg)))
  place(bottom + left, dx: 9% * w, dy: -12% * h, {
    encajar(titulo, 82% * w, 26% * h, .115 * w, weight: "bold", fill: white)
    v(.045 * w)
    encajar(libro.subtitulo, 78% * w, 9% * h, .04 * w, fill: white)
  })
  pie(w, h, white)
}

#let portada = page(paper: papel, margin: 0pt, header: none, footer: none, background: none, fill: white, context {
  set text(font: "Lato", lang: "es", hyphenate: false)
  set par(justify: false, spacing: 0pt)
  (lisa: lisa, bloques: bloques, eclipse: eclipse, ondas: ondas, marco: marco, franja: franja, raices: raices, "foto-arriba": foto-arriba, "foto-entera": foto-entera).at(diseno.portada)(page.width, page.height)
})
