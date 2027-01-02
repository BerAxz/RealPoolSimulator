# 0032 · Música, ambiente y público grabados

2 de enero de 2027. SRS 1.15 sin cambios, a petición del propietario del producto, a quien la música calculada le sonaba artificial. AUD-02, AUD-03 y UX-02. Sustituye el apartado de música del [ADR 0017](0017-venues-cues-chat.md).

## Grabaciones

El propietario generó 18 audios con ChatGPT a partir de un guion propio: una canción y un ambiente por escenario, tres de tiza, tres aplausos cortos, uno final y tres lamentos. La canción calculada se retira del código.

Los choques, el taco, las bandas, la rodadura y las troneras siguen calculándose con los contactos del motor, como pide AUD-01. Los poderes tampoco cambian, ni el sonido al colocar las bolas: el propietario descartó las grabaciones que probó.

## Archivos

Los originales WAV, 290 MB, se quedan en assets/sounds fuera de Git. tools/sounds.mjs los convierte en los MP3 de apps/web/public/sounds, 16 MB. Se eligió MP3 porque lo decodifican todos los navegadores previstos, también los iPhone que no abren Opus en Ogg.

MP3 añade un retardo que cada navegador trata de una forma. Cada bucle lleva 0,25 s de su otro extremo a cada lado y se repite entre dos puntos interiores, de modo que la unión no depende de ese retardo.

## Reproducción

- Solo se descarga lo del escenario en uso, al empezar la partida y si su volumen no es cero. Son unos 3,7 MB.
- Una canción decodificada ocupa unos 58 MB de memoria y el ambiente, a 24 kHz, unos 15. Al cambiar de lugar se sueltan los anteriores.
- En el menú, en el laboratorio o con la página oculta se detienen. Luego siguen donde estaban.
- Ambiente tiene su propio volumen, que también gobierna al público. Con los dos controles iguales queda por debajo de la música 15 dB en el club, 17 en la gran final, 19 en el sótano y 18 en la azotea.
- Si un archivo no llega, la partida sigue sin él.

## Público

Solo en la Gran final, que es donde hay gradas. Aplaude desde la segunda jugada seguida que conserva el turno, lamenta las faltas y celebra el final. Una bola suelta no se aplaude, para no cansar. No interviene en reglas ni física.

Sin validar: el resultado de oído, teléfonos reales y las condiciones de redistribución del servicio que generó los audios.
