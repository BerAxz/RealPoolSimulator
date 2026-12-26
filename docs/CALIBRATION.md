# Calibración reproducible · T-16 y T-18

Desde la raíz, ejecutar `npm run calibrate` para reproducir el [ejemplo analítico](../fixtures/calibration/synthetic.json). Para datos propios usar `npm run calibrate -- mediciones/serie.json lab-output/serie`. Se escriben report.json y errors.svg en el destino. El juego nunca instala el ajuste automáticamente. Conservar originales y metadatos con identificador de versión y huella SHA-256. Los CSV de ejemplo proceden de rodadura pura con a = 0,012 g, τ = min(t,v₀/a), s = v₀τ − aτ²/2 y v = v₀ − aτ. Se muestrearon 41 instantes por dirección de 0 a 4 s. No hay mediciones reales.

## Adquisición y formato

1. Pesar bolas y taco, medir diámetros, paño, alturas y aberturas con incertidumbre instrumental. Registrar fecha, nivelación, humedad, temperatura, desgaste y limpieza en conditions. Comparar la geometría con la de 9 pies antes de ajustar rozamiento.
2. Sincronizar cámaras superior y lateral con pulso común. Calibrar intrínsecos y extrínsecos mediante patrón de escala conocido, corregir distorsión y verificar la reconstrucción a varias alturas. Usar exposición corta y alta velocidad para impactos. Registrar frecuencia real, error de reproyección y resolución temporal. Estimar el giro con varios marcadores y la velocidad mediante ajuste local que nunca cruce el impacto. Medir la velocidad del taco aparte.
3. Separar sesiones completas de ajuste y validación antes de analizar. Repetir en ambas direcciones, cambiando velocidad, contacto y elevación. Incluir rodadura libre, deslizamiento, corte con giro, bandas, entradas y rechazos, salto y massé. Filmar hasta el reposo. Reservar repeticiones para estimar dispersión y anotar captura, ángulos de entrada y salida y altura máxima de manera independiente.
4. Copiar el manifiesto, indicar source igual a measured y sigma por componente en m, m/s y rad/s, derivada de incertidumbres de escala, sincronización y repetición. Cada tiro aporta id único, split fit o validation, balls iniciales (centros en el paño, v y w iniciales), strike opcional como en [massé](../fixtures/masse.json) y ruta csv relativa. Usar punto decimal, t en segundos desde el inicio, id 0 para blanca, origen en centro del paño, X longitudinal, Z arriba. El encabezado exacto es `time,id,x,y,z,vx,vy,vz,wx,wy,wz`. Para variables ausentes usar samples JSON en lugar de csv, por ejemplo `[{"time":0,"id":0,"p":[0,0,0.028575]}]` con v y w opcionales. No completar faltantes con ceros.
5. Definir profile inicial y fit con intervalos físicos que lo incluyan. Comenzar con rodadura, después deslizamiento y por último impactos aislados. Evitar parámetros correlacionados sin observaciones independientes. El programa rechaza series idénticas, pero la independencia entre sesiones debe verificarse en origen.

## Interpretación

El optimizador interpola entre ticks consecutivos y promedia por tiro los errores cuadrados normalizados por sigma por componente. Busca por coordenadas en 10 pasadas con 8 pasos por lado y mitad de paso en cada pasada. No optimiza frecuencia, selector de modelo ni geometría. Es un mínimo local y supone ruido independiente. Sigma registra incertidumbre de entrada, sin estimar intervalos de confianza de los coeficientes.

Examinar history, validationBefore, validation y las curvas de error euclídeo para cada bola. travel compara longitudes poligonales en instantes observados y separa el error de posición final. El umbral por recorrido es max(30 mm, 5 % del observado). El submuestreo sesga la longitud cerca de rebotes. Evaluar por separado T-05 con ángulo y módulo de velocidad en ventanas inmediatamente anteriores y posteriores, y tabular falsos positivos y negativos de captura. Estos dos análisis experimentales siguen pendientes. Si se retocan parámetros tras ver la validación, reservar una sesión nueva.

## Comparación de software

`npm run benchmark:advanced` usa los valores numéricos versionados de [Pooltool](../fixtures/reference-advanced.json). Para reproducir el oráculo sin añadir dependencias al juego, usar un entorno temporal con uv y Python 3.12.

```sh
d=$(mktemp -d)
uv venv -p 3.12 "$d/env"
echo panda3d==1.10.16 >"$d/override"
uv pip install --python "$d/env/bin/python" --override "$d/override" pooltool-billiards==0.4.4 numpy==2.5.5
"$d/env/bin/python" benchmarks/reference-advanced.py >"$d/reference.json"
```

Se fijó Panda3D por falta de rueda de desarrollo compatible. El script usa una función privada de Pooltool 0.4.4. Comparar JSON parseado con la referencia antes de actualizarla. Versionar los cambios junto con los resultados y la explicación de cualquier divergencia.

## Snooker y carambolas

Sin ajuste ni medidas propias. Son provisionales la plantilla de troneras y la altura de banda de snooker, la separación de 182,5 mm de la salida de carambolas y todos los coeficientes de ambas, que son los de pool. El paño calefactado de carambolas rueda más de lo que se simula. Para calibrarlas hace falta repetir el procedimiento de arriba en cada mesa.
