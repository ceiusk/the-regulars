THE REGULARS - OPPONENT PICKER IDLE FRAMES

- Intern 2 frames, Gremlin 2, Accountant 4, Monk 2, Sumo 4, Queen 2. Mirror stays as CRT screen states in the room interior.
- Same canvas and anchor per character. Play ping-pong: 1-2-1-2 for two-frame loops, 1-2-3-4-3-2 for four-frame loops.
- Timing: Intern 550ms, Gremlin 380ms, Accountant 600ms, Monk 900ms with a pause on frame 1, Sumo 500ms, Queen 650ms.
- Do not warp, mesh-deform, breathing-scale or parallax the character sprite. That is what tears the edges.
- Chroma key background #00B140 to transparent. Grade skin tone per character as in the room assets README.

BREATHING
- Breathing is a uniform transform on the whole sprite container, independent from the activity frames.
- Transform origin at the seat contact point, about 50% x, 92% y.
- Inhale: scaleY 1.000 to 1.005, scaleX 1.000 to 1.002, translateY 0 to -2px at display size. Exhale returns to rest.
- Ease sine in-out. No mesh warp, no chest-only deformation, no background movement, no bounce.
- Rhythm per character, phase offset so the room never breathes in sync:
  Intern 3.6s shallow tired, Gremlin 2.8s shallow irregular, Accountant 4.0s controlled,
  Monk 6.0s slowest deep, Sumo 5.0s deep, Queen 4.5s calm.
- Activity frames keep playing during breathing. Pause breathing on picked reaction and during camera swipe, resume when settled.
- If chroma edges shimmer while scaling, pre-render the transform at display size instead of scaling live.

PICKED
- Each character has picked_01.webp on the same canvas and anchor as the idle frames.
- On tap, cut from idle to picked_01, hold 700-1000ms, pause breathing and activity frames, then enter the match.
- Intern tired but alert, Gremlin caught annoyed, Accountant interrupted, Monk calm direct gaze, Sumo mid-bite, Queen gentle surprise.
- Mirror picked is a CRT screen state change in the room interior, no cutout.
- Do not warp between idle and picked. Hard panel cut only.

PICKED EFFECT
- Timeline 700-1000ms. No screen shake, no confetti, no glow outline, no badge, no bounce.
- 0ms: tap. Activity frames and breathing pause. Room sound ducks.
- 0-120ms: other regulars dim about 25% and desaturate slightly. Chosen regular stays sharp, warm light up about 8%.
- 120ms: hard panel cut to picked_01. A thin ink panel frame draws around the chosen corner over about 180ms.
- Screentone burst behind the head fades in at about 15% opacity, then fades out as the match transition starts.
- Character micro effect at about 200ms, with one diegetic sound:
  Intern pen tap on notebook, Gremlin console click and tiny screen flicker,
  Accountant glasses glint and pen set down, Monk tea steam stills and ceramic cup sound,
  Sumo chopstick click and bento steam puff, Queen page corner lifts and pearl glint,
  Mirror CRT static burst and cursor blink.
- Hold picked until 700-1000ms, ink frame fades, camera pushes into the match. Background never shakes.
