THE REGULARS - ROOM OPPONENT SELECT ASSETS

CONCEPT
- One continuous cafe room. All regulars are in the room at the same time, each doing their own idle activity.
- Swipe = camera pans across the room and zooms in on the next person. Not cards, not panels, not a carousel.
- Tap the zoomed person = picked reaction, then enter match. Match mood sprites stay as the existing FINAL v4 pack.
- Foreground layer moves faster than characters, characters faster than background, for depth.

LAYERS
- room/interior.webp: empty room. Mirror CRT is already in the right corner.
- room/foreground.webp: chroma green #00B140, key out to transparent.
- characters/*_room.webp: chroma green #00B140, key out to transparent. Chair and personal props are included in each cutout. Do not add duplicate chairs/tables in the room.
- Mirror has no cutout. Overlay screen states on the CRT screen in the interior.

SKIN TONE - IMPORTANT
- Adjust skin tone per character to match the existing mood sprites first, then grade to the warm interior light.
- Queen and Intern: palest warm ivory. Gremlin: pale tired, slight grey. Accountant: pale neutral.
- Monk: warmer aged tan. Sumo: warm deeper tan.
- After chroma keying, remove green spill from skin, hair edges and glasses. Do not flatten everyone to one skin tone.

LAYOUT
- See layout.json for anchor, height ratio and camera center per character. Tune on device screenshots, keep head sizes consistent.
- Idle loops stay subtle like video: writing hand, steam, screen flicker, page, breathing. No bounce, no confetti, no eval bar, no generic result card.
