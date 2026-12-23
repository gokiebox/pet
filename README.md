# mascota-viva

Una mascota en pixel-art para la terminal de Claude Code. Aparece encima del prompt y cambia según lo que Claude está haciendo. Cuando lanza subagentes, cada uno tiene su propio ayudante, con su nombre y su actividad.

## Instalar

En una sesión de Claude Code:

```
/plugin install mascota-viva --marketplace gokiebox/pet
```

Confirma con `y` para agregar el marketplace y elige el alcance. Desde una terminal:

```
claude plugin install mascota-viva --marketplace gokiebox/pet
```

En las sesiones que ya estaban abiertas, ejecuta `/reload-plugins`.

## Qué muestra

| Estado | Escena |
| --- | --- |
| Pensando | Una nube de pensamiento |
| Programando | Saca su laptop, la abre y teclea |
| Analizando | Recorre un documento con una lupa |
| Conectándose | Intercambia datos con un planeta que gira |
| Ejecutando | Una terminal con barra de progreso |
| Respondiendo | Un globo de texto |
| Coordinando agentes | Dirige a su equipo con un megáfono |
| Esperándote | Levanta la mano con un «?» |
| Terminado | Salta con confeti y un check |
| Sin tareas | Parpadea y, al rato, se duerme |

## Uso

`/mascota` la oculta o la vuelve a mostrar.

Funciona en la terminal, no en la app de escritorio. Ocupa 7 líneas y se oculta sola si la ventana es muy pequeña. Solo observa: no aprueba, bloquea ni modifica lo que hace Claude, y no envía datos a ningún sitio.

## Desarrollo

- `hooks/sprites.ts`: los dibujos.
- `hooks/classify.ts`: qué escena corresponde a cada herramienta.
- `hooks/team.ts`: los subagentes y su actividad.
- `hooks/register.tsx`: la conexión con Claude Code.

```
claude plugin validate .
claude plugin test .
```
