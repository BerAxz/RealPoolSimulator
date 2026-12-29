# ADR 0028 · Troneras redondas, tiza, rastros y ciudad

29 de diciembre de 2026. SRS 1.13, a petición del propietario del producto. FIS-15, FIS-17, FIS-18, CAM-08, NET-16, NET-17, VIS-16, REG-15 y T-35.

## Troneras redondas

El agujero era un polígono de pocos lados, igual en el motor y en el dibujo. Ahora es un círculo de 57,5 mm de radio en la mesa de pool. Las mandíbulas se cortan donde lo tocan y el forro sigue el mismo círculo. El dibujo sale de esa misma geometría.

La bola que se detenía en el borde era un fallo del motor. Al pasar sobre el borde, el trabajo de subir se descontaba de toda la velocidad, y una bola lenta quedaba retenida segundos. El borde solo empuja a lo largo de su normal, así que ahora solo se descuenta de esa parte.

Los resultados de los tiros cambian. El motor pasa a rps-physics-4 y un snapshot anterior no se acepta. Las dos partidas grabadas de fixtures se generaron de nuevo.

## Tiza

La fricción entre la punta y la bola va de 0,2 sin tiza a 0,7 recién puesta. Si el golpe cae fuera del cono de fricción, la punta resbala: la fuerza queda en el borde del cono y la blanca sale desviada, lenta y con poco efecto. Con tiza, el límite del modelo se alcanza sin resbalar. Cada golpe gasta entre un 6 % y un 20 %. Frotar repone un 25 %.

Son valores provisionales, sin medidas propias. Sin el dato de fricción el motor calcula como antes. En sala la tiza la lleva el servidor. El bot no gasta tiza ni falla por ella.

## Rastros

Ventisca, kraken, agujero negro y mesa inclinada dejan algo para el siguiente golpe: bolas en su hielo, un tentáculo que devuelve lo que se acerca y un charco que frena, un tirón suave, y un cuarto de grado de inclinación. Forma parte del estado, dura un golpe y solo toca bolas que ya se mueven. Así una mesa quieta sigue quieta.

## Dos poderes más

- Turbinas: las troneras se abren y sus ventiladores tiran de las bolas a menos de 40 cm. Se llevan cinco como máximo.
- Mesa inclinada: dos manos levantan la mesa cuatro grados hacia la esquina más cercana a la línea del taco. Las bolas ruedan por su peso.

La mesa se dibuja con casi el doble de inclinación para que se note. El motor usa cuatro grados. El límite de la partida baja de 100 a 50.

## Regla y toques

La regla va en la mano: entre 40 cm y 1,05 m del cuerpo, con 30 cm de taco por delante. Su posición viaja en la postura, que ya se enviaba.

Un toque es un mensaje aparte que no cambia la revisión, para no rechazar un golpe en curso. Decide el servidor con las últimas posturas: menos de 2,1 m y de frente. Un toque cada 0,9 s y 3,5 s para recuperarse. No mueve bolas, por la prioridad de la física sobre los efectos.

## En línea

Cada página abierta avisa cada 15 s con un número al azar, distinto cada vez que se abre. Caduca a los 50 s. No se guarda nada más. Se prefirió a contar cuentas o sesiones porque no identifica a nadie.

## Ciudad

city.ts dibuja las calles, los edificios y los autos con piezas repetidas. Cada auto sigue su carril, guarda distancia y para en rojo. Desde la vista superior no se ven y se detienen, para no gastar.

## Menú

Es el paño de una mesa con sus troneras y las opciones como bolas. Se quitaron explicaciones y se conservó un nombre corto por opción. El anterior está en respaldos/menu-anterior. En teléfonos, las opciones de la pausa van en cuadrícula.

## Protocolo 13

settings añade pokes, la postura añade rule y el estado añade chalk. Mensajes nuevos: cue.chalk, player.poke y player.poked. Cliente y servidor deben desplegarse juntos.
