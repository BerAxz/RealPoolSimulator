# Modelo físico previsto

Perfil documental pool-9ft-v0, provisional. El inventario completo, intervalos y procedencia están en SRS §3.1 y §15 [1,3]. No hay parámetros calibrados ni solver ejecutable.

## Unidades y estado

Usar float64, m, kg, s, rad, m/s, rad/s, N y N·s. Propuesta de origen en centro del paño, X longitudinal, Y transversal, Z vertical. Paño z=0, centro apoyado a R. Transformación a escena Y arriba mediante (x,z,−y), aplicando la misma rotación de base a vectores y orientaciones. Superficie útil 2.540 × 1.270 m entre narices. Para las 16 esferas, R=0.028575 m, m=0.1701 kg y g=9.81 m/s². Registrar posición, velocidad, quaternion normalizado, velocidad angular, estado de §3.2 e ID. Integrar orientación desde giro.

## Hipótesis y comprobaciones

- Esfera homogénea con I=2mR²/5. Impulso J aplicado a r desde el centro produce Δv=J/m y Δω=(r×J)/I. Para impacto central ideal y blanca quieta, v=(1+e)m_eff v_taco/(m_eff+m). T-01 exige error ≤1% y momento conservado en sistema aislado. Falta medir masa efectiva. No extrapolar a golpes oblicuos.
- En paño horizontal, r=(0,0,−R), u=v+ω×r. Si hay deslizamiento, F=−μN u_t/|u_t|, N=mg en apoyo sin aceleración vertical. Integrar F/m y (r×F)/I hasta u_t=0. Con μ constante y sin otros contactos, la rapidez de deslizamiento cae a razón de 7μg/2. T-03 compara tiempo y distancia con error ≤2%. Evitar normalizar cero y duplicar pérdidas de rodadura. Calibrar giro axial aparte.
- Resolver el primer tiempo de impacto dentro de 1/480 s contra esferas, planos, segmentos y curvas. Agrupar simultáneos con orden estable por ID, limitar |J_t|≤μ|J_n| y subdividir si la iteración no converge. Medir energía Σ(m|v|²+I|ω|²)/2 y momento en ensayos aislados. T-02 permite 0.1% con e=1 sin fricción. T-04 verifica signos y corte. T-05 requiere datos de ángulo y velocidad.
- Tronera con mandíbulas, repisa, gravedad y región irreversible. Una boca no determina la captura. T-06 incluye rechazos. T-07 exige 1000 escenarios sin túneles, valores inválidos ni penetración estabilizada superior a 0.1 mm. Reposo provisional bajo 0.001 m/s y 0.05 rad/s durante 250 ms de simulación.
- Emitir tick, IDs y magnitudes de contacto, captura, salida y reposo. Versionar perfil, semilla, comando y tolerancias. Comparar con medio paso. Definir epsilon temporal, límite iterativo y radio seguro antes de validar. Bloquear saltos y massé hasta disponer de modelo.

Separar análisis matemático, comparación con Pooltool y mediciones. Antes de portar modelos revisar bibliografía y licencias de §15 [3–5]. Para T-16/18 medir mesa y condiciones, calibrar vídeo cenital y separar ajuste de validación. Publicar distribución de errores e incertidumbre. El recorrido objetivo admite el mayor entre 5% y 30 mm. Las referencias proceden del SRS y no se han validado experimentalmente.
