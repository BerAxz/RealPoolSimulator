# Modelo físico · rps-physics-1

Etapa 01, laboratorio especializado. Implementación propia en [packages/physics](../packages/physics/src). Perfil nominal de 9 pies del SRS §3.1. Coeficientes provisionales, sin calibración sobre una mesa real. [Resultados y límites](TEST_REPORT.md).

## Estado y parámetros

Float64 de JavaScript, SI y radianes. X longitudinal hacia el rack, Y transversal, Z arriba, origen en el centro del paño. Posición p en m, velocidad v en m/s, giro ω en rad/s, orientación q unitaria en orden xyzw. Cada ID usa la misma masa de perfil y radio geométrico. La escena futura aplicará (x,z,−y). El motor no necesita DOM, GPU, tiempo de pared ni red.

| Magnitud | Valor de partida | Procedencia o decisión |
|---|---|---|
| Superficie entre narices | 2.540 × 1.270 m | WPA, SRS §3.1. Altura de instalación nominal 0.762 m fuera del marco local |
| Radio R, masa m y gravedad g | 0.028575 m, 0.1701 kg, 9.81 m/s² | SRS §3.1 |
| Deslizamiento, rodadura y frenado axial | 0.20, 0.010 y 10 rad/s² | SRS, intervalos de Alciatore |
| Contacto bola–bola | e=0.95, μ=0.05 | SRS y Alciatore |
| Taco | e=0.73, masa efectiva 0.54 kg | Punta de cuero nominal. Masa supuesta, falta medir |
| Banda | e=0.75, μ=0.14, altura 1.27R | Restitución SRS, fricción inicial inspirada en Mathavan, altura 63.5% del diámetro |
| Mandíbulas y revestimiento | e=0.65, μ=0.18 en cara, e=0.20 en revestimiento | Hipótesis diferenciadas sin mediciones |
| Tronera esquina / lateral | Boca 0.115 / 0.128 m, corte 142° / 104°, repisa 0.038 / 0.007 m | Selección dentro de especificaciones WPA |
| Fondo y revestimiento | Captura a z ≤ −0.090 m, pared posterior 0.115 m tras repisa | Parámetros de laboratorio |

El perfil serializado contiene los coeficientes configurables y frecuencia. La versión fija geometría y ecuaciones. Cambios incompatibles requieren nueva versión. La restitución vertical del paño se reserva para P1.

## Impulso y golpe

Esfera homogénea con I=2mR²/5. Para impulso J en N·s y brazo r, Δv=J/m y Δω=(r×J)/I. La energía cinética es (m|v|²+I|ω|²)/2. En el taco horizontal, d=(cos a,sin a,0), lateral derecho l=(sin a,−cos a,0). Para offsets x,z, sea ρ²=x²+z². El punto superficial relativo es r=−√(R²−ρ²)d+xl+zẑ.

Proyectar la velocidad relativa de la punta y la superficie sobre d da una masa inversa efectiva 1/M+1/m+ρ²/I. Con blanca quieta y velocidad s, aplicar J=d(1+e)s/(1/M+1/m+ρ²/I). Si ρ=0 se recupera v=(1+e)Ms/(M+m). El término angular absorbe parte del impulso en impactos excéntricos. El método presupone adherencia durante el contacto. Con μ nominal 0.60, ρ≤0.45R limita la razón tangencial/normal a 0.504. Validar este margen con tiza y punta reales.

El comando exige reposo, blanca presente, s entre 0.05 y 8 m/s y elevación cero por defecto. No admite salto, massé, miscue ni swerve. El eje y los offsets se reciben ya alineados. En etapa 03 el cliente admite inclinación mediante contactModel=supported. Para elevación β entre 0 y 12° usar d=(cos a cos β, sin a cos β, −sin β) y sustituir ẑ por u=(cos a sin β, sin a sin β, cos β). El centro de la punta esférica de radio h=0,006 m se sitúa en p+(1+h/R)r al tocar la blanca. Las superficies son tangentes en p+r. El impulso conserva la ecuación anterior. Una reacción normal inelástica del paño anula la velocidad vertical descendente sin modificar el momento angular. Es una aproximación sin vuelo ni deformación validada experimentalmente.

La vista usa el mismo cálculo y desplaza el taco en s d antes del impacto, con s la coordenada axial de [los controles](CAMERA_CONTROLS.md). El cliente comprueba el barrido de 1,47+0,35 m con radio conservador de 16 mm contra las demás bolas y la envolvente de banda de 55 mm. Esta guarda local no sustituye la validación de un futuro servidor.

## Paño y orientación

Con r_c=(0,0,−R), u=(v+ω×r_c) horizontal. Mientras exista deslizamiento, F=−μ_s mg u/|u|, a=F/m y α=(r_c×F)/I. La derivada del módulo de u es −7μ_s g/2. Integrar p+vt+at²/2 hasta t_s=2|u|/(7μ_s g), dividir el intervalo y pasar el resto a rodadura. Un lanzamiento sin giro llega a 5v₀/7. Con fricción nula el deslizamiento continúa. Tolerancia numérica de transición 10⁻¹¹ m/s.

Rodadura pura impone ω_xy=(−v_y,v_x)/R. Reducir la rapidez a razón de μ_r g hasta cero, sin sumar una segunda resistencia angular. Frenar ω_z independientemente hacia cero. El impulso excéntrico, el choque y el signo de u producen avance, retroceso y parada. El giro lateral cambia el deslizamiento en contactos. Integrar q por multiplicación izquierda de la rotación de velocidad angular media en cada fase y normalizar. Es una aproximación de segundo orden para ejes variables suaves.

## Detección continua y rack

Paso de 1/480 s por defecto. El reloj externo solo solicita ticks enteros. Para cada vuelo calcular el extremo libre por fases y barrer la cuerda del desplazamiento relativo U. Para separación inicial X resolver |X+λU|²=D², D=2R. Con b=X·U, c=X·X−D² y b<0 usar la raíz estable c/(−b+√(b²−|U|²c)). Probar también líneas desplazadas por R con proyección dentro del segmento y círculos de los extremos. Avanzar todos al primer λ, evaluar velocidades al tiempo parcial y repetir sobre el tiempo restante. La cuerda aproxima curvas aceleradas, con error de posición de orden Δt² en cada tramo de aceleración constante. No hay garantía analítica para roces arbitrariamente próximos a la tangencia.

El rack usa semilla de 32 bits, 8 central, esquinas de grupos opuestos y separación adicional de 10 nm. Resolver contactos próximos a 1 nm por ID estable. Normal n de A hacia B y cierre c_i=(v_A−v_B)·n positivo. Acumular por bola Δ_i sumando −c_i n en A y +c_i n en B para cada contacto simultáneo. Definir W=Σ c_i² sobre contactos y Q=Σ |Δ_i|² sobre bolas. Aplicar v_i ← v_i + αΔ_i con α=(1+e)W/Q. La suma de cambios es cero y la variación de energía traslacional es m(−αW+α²Q/2)≤0. Un par aislado obtiene J_n=m(1+e)c/2. En un grupo la restitución es colectiva. Repetir ondas hasta agotar contactos de cierre superiores a 10⁻¹⁰ m/s. La solución simultánea es una hipótesis de impacto rígido y no resuelve deformación elástica individual.

Calcular velocidad relativa tangente de las superficies incluyendo ambos giros. Cancelar deslizamiento usando masa inversa 2/m+2R²/I en horizontal y 2R²/I en vertical, con |J_t|≤μ J_n. Aplicar impulsos opuestos y pares de giro. El apoyo absorbe el impulso vertical traslacional. Procesar fricción en orden estable tras cada onda. La aproximación restringida al plano omite efectos tridimensionales del modelo completo de Mathavan 2014.

Corregir penetración residual repartiendo la separación entre centros sin inyectar velocidad. Error explícito ante penetración de más de 1% del diámetro, 128 iteraciones de resolución agotadas o estado no finito. Tras 48 vuelos subdividir el tiempo restante a la mitad, hasta 8 niveles. No descartar ticks. Ante error de solver descartar la instancia y recuperar el último snapshot válido.

## Banda y tronera

Para normal interior horizontal n, h=0.27, c=√(1−h²), normal de contacto N=cn−hẑ y r=−RN. Integrar en incrementos de impulso normal por masa δ=|v·n| inicial/256, hasta 2048 iteraciones. Calcular deslizamiento tangente u_c de v+ω×r y u_b en la base. Usar f=N−μ_c unit(u_c) y reacción tangente del paño μ_s f_z unit(u_b), con unit(u)=u/max(|u|,4δ) para regularizar la transición al agarre. Sumar sus momentos en r y r_c. El apoyo cancela aceleración vertical. Partir el intervalo al anular v·n. Integrar el trabajo normal mediante trapecios en impulso hasta devolver e² del trabajo de compresión. El factor c común se cancela. Verificar energía final. La comparación de software cubre 1 m/s normal. Por encima de 2.5 m/s normales tratarlo como extrapolación sin validación.

Seis bandas y doce caras de mandíbula delimitan aberturas reales. La distancia a los extremos redondea el obstáculo en el espacio del centro. No se ha medido el radio de goma. El plano de apoyo continúa hasta el fin de la repisa, donde el centro cruza hacia fuera dentro de la boca. Desde entonces FALLING integra z=z₀+v_z t−gt²/2. El revestimiento y el labio limitan el movimiento horizontal con pérdidas. Solo emitir POCKETED al alcanzar profundidad. El modelo asume caída irreversible al perder apoyo. No modela recuperación sobre un bisel ni rebote vertical del fondo. Durante la caída se usa una envolvente horizontal conservadora para pares con diferencia vertical menor que D. Más allá se separan. El contacto esférico 3D completo dentro de la bolsa sigue pendiente.

## Reposo y reproducción

Todos los cuerpos bajo 0.001 m/s y 0.05 rad/s durante 250 ms consecutivos, sin caídas activas. Los eventos incluyen tick, ID, contraparte o índice de geometría, impulso y rapidez. El orden del array distingue eventos del mismo tick. Drenar periódicamente, límite 65536. La restauración incluye perfil, versión, cuerpos, contador de estabilidad, tick y cola sin consumir. No tratar estos snapshots internos como entradas de red confiables. Repetibilidad exigida dentro del mismo build.

## Fuentes estudiadas

- [WPA, especificaciones de equipo, apartados 8 y 9](https://wpapool.com/wp-content/uploads/2024/01/RECOMMENDED-EQUIPMENT-SPECIFICATIONS.pdf). Geometría y rangos de repisa. Pendiente reproducir bisel y ángulo vertical reales.
- David Alciatore, [propiedades físicas](https://drdavepoolinfo.com/faq/physics/physical-properties/) y [TP 4.1 sobre transición a rodadura](https://drdavepoolinfo.com/technical-proof/). Rangos e hipótesis de fricción.
- Mathavan, Jackson y Parkin, [impacto de banda, 2010](https://doi.org/10.1243/09544062JMES1964) y [esferas sobre superficie rugosa, 2014](https://doi.org/10.1007/s12283-014-0158-y). Referencias para separar las superficies de fricción y distinguir el modelo incremental del modelo plano.
- [Pooltool 0.4.4, Mathavan 2010](https://pooltool.readthedocs.io/en/v0.4.4/_modules/pooltool/physics/resolve/ball_cushion/mathavan_2010/model.html). Oráculo externo de movimiento y rebote. Datos numéricos generados por [reference.py](../benchmarks/reference.py). No se incorporaron textos, diagramas ni código de terceros al motor.
