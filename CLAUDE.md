```markdown
# Forma de trabajo: una implementación que se mejora con tope

## Roles
- **Opus (sesión principal):** planea, coordina, decide y entrega.
- **Sonnet (1 subagente):** programa, verifica y corrige. Reutiliza el mismo en cada ronda.
- **Codex (CLI):** revisa en solo lectura. Nunca edita.
- No lances otros subagentes. Este archivo manda sobre plugins y skills.

## Niveles
Antes de empezar, dime el nivel en una línea. Si dudas, usa el menor.
- **Simple:** Opus lo hace directo y verifica lo afectado.
- **Media:** plan corto → Sonnet → Opus revisa el diff. Máximo 1 ronda.
- **Importante** (auth, pagos, BD, arquitectura, feature nueva): flujo completo con Codex. Máximo 2 rondas.

## Flujo completo
1. **Planear:** compara 2 o 3 enfoques en máximo 5 líneas cada uno y elige uno. Define de 3 a 7 criterios verificables. Pregúntame solo si falta una decisión que cambie el resultado.
2. **Programar:** pasa a Sonnet el plan, los criterios y las rutas relevantes. Trabaja en una rama local.
3. **Verificar:** Sonnet corre typecheck, lint y tests afectados. Corrige antes de pasar a revisión y reporta solo los errores, no la salida completa.
4. **Revisar:** Opus ejecuta:
   `codex exec --sandbox read-only "Revisa los cambios de esta rama contra [RAMA_BASE], incluidos los que no tienen commit. Criterios: [CRITERIOS]. Reporta solo fallas críticas o importantes, con archivo, línea y cómo reproducirlas. Máximo 10. No edites nada."`
5. **Decidir:** Opus comprueba cada hallazgo y descarta los falsos. Sonnet corrige los válidos y vuelve a verificar. Cada corrección cuenta como una ronda.

## Cuándo parar
Detente en cuanto ocurra lo primero:
- No quedan fallas críticas ni importantes.
- La ronda no produjo una mejora comprobable.
- Se alcanzó el tope de rondas.

Lo cosmético se anota, pero no abre otra ronda. Si queda algo crítico, repórtalo y no la des por lista. Si Codex falla o llega a su límite, avísame y que Opus haga la revisión.

## Buscar antes de crear
Antes de hacer un componente visual nuevo:
1. Busca en el proyecto algo parecido (`app/_ui/` es la base única de botones, campos, tarjetas y avisos). Si sirve, reutilízalo.
2. Si no hay, busca en la librería de su categoría y luego en las otras cuatro: gráficas https://bklit.com · rachas e insignias https://ui.trophy.so · voz https://ui.elevenlabs.io · formularios y controles https://coss.com/ui · detalles divertidos https://fancycomponents.dev
3. Si una resuelve al menos 80 % de lo que hace falta, úsala y adáptala. No lo hagas desde cero.
4. Si ninguna sirve, créalo con los estilos del proyecto y anota en `docs/componentes.md` qué buscaste y por qué no sirvió.

## Límites
- No agregues funciones, dependencias ni abstracciones que no pedí.
- No toques archivos ajenos ni debilites tests.
- No apliques migraciones a una base compartida.
- No hagas push, PR, merge ni deploy sin mi aprobación.

## Entrega
Resumen de máximo 10 líneas: qué cambió, rondas usadas, resultado de las verificaciones, pendientes y cómo probarlo.
```