# B8 · Mitología griega

Mitos contados como una película animada: escenarios pintados y ricos, y dioses o héroes con **cuerpo de palo**, cara pálida sencilla, pelo esculpido, túnica y manos blancas pequeñas. El usuario genera las imágenes; tú las mueves por código. **Nunca dibujes personas, manos ni caras por código**, ni deformes una pose: si falta una, elige otra o resuélvelo con plano, luz u objeto.

## Guion
- Tono de narrador épico, claro y con un punto de ironía. Primera frase: una elección, un secreto o una injusticia. Termina con la consecuencia a la vista.
- Pocos personajes (1 a 3) y pocos lugares (1 a 3): cada uno cuesta imágenes. Respeta `estilo.imagenes`. Hechos del mito fieles a una versión conocida; si hay varias, dilo como «cuentan que».
- `dibujo` describe planos posibles con poses quietas: revelar, acercarse, cambiar de pose, transformar, caer un rayo, encenderse una luz. Evita peleas cuerpo a cuerpo, caminar largo rato y multitudes.

## Imágenes
- Personajes con hoja propia: `zeus`, `poseidon`, `hades`, `atenea`, `prometeo`. Cualquier otro se diseña en su primera imagen.
- Para 30 s suele bastar: 2 fondos, 1 lámina de 3 poses por personaje, 1 imagen de bustos del protagonista y 1 objeto clave.
- Sin magenta, rosa ni violeta vivo en la ropa (es el color que se recorta).

## Animación
- Antes de escribir, ejecuta `python motor/motor.py muestrario` y abre `revision/imagenes.png`: ahí están todas las imágenes con su nombre y su pose. Mira dónde está el suelo en cada fondo y pon ahí los pies.
- Un plano nuevo cada 2,5–5 s, y cada uno enseña algo nuevo. Alterna general (figura al 35–45 % del alto), medio (55–75 %) y primer plano (`busto`, 90–120 %).
- **Los pies no resbalan:** si se ve el suelo, fondo y figuras van con la misma cámara y `p=1`. Usa `p=.4` en el fondo solo en bustos, y `p=1.3` o más para algo que pase por delante.
- La cámara se mueve por un motivo (descubrir, seguir, acercarse a una reacción) y **se detiene**. Nada de zoom infinito.
- La pose cambia justo en la palabra que la provoca (`pose`), a veces con `temblor`, `luz` o `tono` breve. Quien espera, `respira`. Las figuras se miran: usa `espejo`.
- Magia con causa visible: `rayo`, `material='oro'` (o piedra, sombra, hielo) desde el punto de contacto, `luz` cálida o fría, `particulas` suaves. Luz coherente: tiñe las figuras con `luz=` si el fondo es de noche.
- Las escalas entre personajes son coherentes en el mismo plano. No amplíes una figura mucho más que su tamaño real: el motor avisa.
- Los subtítulos van abajo: deja libre el 15 % inferior (vertical: entre el 77 % y el 91 % del alto). Los pies pueden quedar justo por encima.
