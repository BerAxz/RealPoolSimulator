# Ayudas y alineación · alineación local y diseño de ayudas

| Política | Representación autorizada |
|---|---|
| OFF | Sin predicción automática |
| BASIC | Blanca hasta primer contacto o captura |
| EXTENDED | Añade salida inicial de blanca y primera objetivo |
| manualAxisExtensionEnabled | Solo en ALI, recta recortada derivada del eje elegido |
| overheadCameraEnabled | Permiso de vista artificial independiente |

En la entrega 03 la cenital y la prolongación empiezan desactivadas. V crea una referencia horizontal de 1,47 m con altura de 94 a 340 mm, por encima de bolas y bandas. El centro se limita al paño con margen de 1 cm. L proyecta la recta del eje sobre el paño cuando el permiso está activo. projectAxis intersecta los intervalos en ambos ejes, sin consultar bolas ni troneras. Salir del modo borra la recta.

Para futuras ayudas automáticas se propone OFF de inicio. En práctica aplicar G o ajustes solo en reposo sin gesto, preservando historial. Contra bot congelar al inicio sin variar dificultad. En sala invalidar confirmaciones al cambiar revisión y renegociar únicamente antes de otro rack.

GUI usa worker, copia inmutable, mismo motor y velocidad de referencia explícita. Etiquetar aproximación, ocultarla durante gesto, turno rival y movimiento. Descartar revisiones obsoletas y no modificar RNG, audio, reglas ni impulso. ALI permite orientar el taco incluso con GUI apagada. Sin collider activo sobre bolas, snap, bola fantasma o rebotes calculados. Respetar obstáculos y retirar la línea al salir. T-19–21 y T-25 verifican consenso, precisión inicial de 5 mm en casos no ambiguos, proyección y cancelación. Efectos avanzados solo tras validación P1.
