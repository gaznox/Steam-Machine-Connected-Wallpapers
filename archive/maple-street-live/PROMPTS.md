## Maple Street Live · plates

Built-in imagegen via `codex exec -i`, each an edit of the approved [maple-street.png](../../concepts/maple-street.png) (xclean edits xray.png). `tools/maple-live-cast.py` aligns and color-matches every plate to the 4K master before cutting the cast.

### [clean](concepts/maple-live/clean.png) · an empty street

Use case: animation background plate. Perform a very precise local cleanup of the supplied hand-drawn pixel-art town illustration. Keep the EXACT same crop, framing, camera angle, scale, palette, warm afternoon lighting, and every building, roof, chimney, window, door, awning, shop interior, tree, lamp post, bench, railing, fence, planter, flower, fountain, bus shelter, scaffolding, ladder, parked bicycles, phone box, delivery van, crates and boxes, coffee cart, café tables and umbrellas, flower stall, fallen leaves, road markings, crosswalks, curbs, paving and asphalt texture in exactly the same positions and shapes. Nothing may move.

The ONLY change: remove every vehicle and every person and animal that is OUTDOORS. Remove all six cars (parked and driving), the red and cream city bus, the cyclist and his bicycle, every pedestrian, every child, the dogs, the football, the pigeons, the people sitting on benches and at the bus stop, the busker, the street sweeper and the leaf raker, the mail carrier, the people outside the diner, the vendor and customers at the cart, the café diners and waiter, the painter, the window cleaner, the people on the balcony and on the rooftop terrace. Where they were, continue the surroundings seamlessly and plainly: empty asphalt with its existing speckle and leaves, empty paving, empty bench seats, empty grass and path, empty chairs. Keep people who are INSIDE shops, the bakery, the grocery and the diner behind glass. Do not add anything new. No text, no border, no watermark, no change of lighting, no sharpening or blur.

### [pose](concepts/maple-live/pose.png) · the same people in a second pose

Use case: second animation frame for a pixel-art screensaver. Edit the supplied hand-drawn pixel-art town illustration to create the NEXT FRAME of a subtle looping animation, like a classic two-frame pixel-art idle animation. Keep the EXACT same crop, framing, camera angle, scale, palette, lighting, and every building, window, roof, tree, vehicle, sign, object and ground texture in exactly the same position. Every person stays in exactly the same place with the same clothes, colors and size. Only small parts of each figure change pose:

- every walking pedestrian, the mail carrier, the two children walking, the people carrying bags, the woman pushing the stroller and the dog walkers: the opposite stride, the other leg forward and arms swung the other way;
- the dogs: tails wagging to the other side, one paw lifted;
- the old man reading a newspaper on the park bench: the newspaper with its page being turned, one page lifted;
- the busker with the guitar: his strumming hand lower on the strings, head tilted;
- the children playing football: legs in different kicking positions, the ball slightly to the right;
- the couple on the park bench and the elderly people at the bus stop: heads turned slightly toward each other;
- the street sweeper: broom swept to the other side; the man raking leaves: rake pulled back toward him;
- the window cleaner on the ladder: squeegee arm raised higher; the painter on the scaffolding: roller lower on the wall;
- the cyclist: pedals in the opposite position;
- the men chatting outside the diner: one gesturing with a raised hand, heads turned;
- the café diners: cups raised to their mouths; the waiter's tray arm lower;
- the vendor at the cart: scoop raised; the delivery man: hand truck tilted further back;
- the pigeons on the roof: heads down pecking; the cat in the window: tail curled the other way;
- the couple on the balcony and the rooftop diners: heads turned.

Nothing else changes. Do not move, add or remove any person, object, vehicle or building. No text, no border, no watermark, no change of lighting, no sharpening or blur.

### [xray](concepts/maple-live/xray.png) · foreground roofs, lamp and gable removed

Use case: animation sprite reference ("x-ray" plate). Perform a very precise local edit of the supplied hand-drawn pixel-art town illustration. Keep the EXACT same crop, framing, camera angle, scale, palette and warm afternoon lighting. Every vehicle must stay in exactly the same position, size, orientation and colors.

The ONLY change: remove the foreground objects that currently hide parts of three vehicles, so that each of those vehicles is shown COMPLETE and unobstructed, and continue the road around it plainly.
1. The red and cream city bus at the bus stop (lower left): remove the grey slate roof with its chimneys in the lower middle of the picture that covers the back half of the bus. Show the whole bus: its full side with windows, the red lower body, both rear wheels and the back corner, sitting on asphalt road.
2. The pale green station wagon with the roof rack (left of center, beside the end of the row of terraced houses): remove the end wall and gable of the last terraced house that hides the back of the wagon, and remove the street lamp in front of its nose. Show the whole station wagon including its rear doors, rear wheel and tailgate, on asphalt.
3. The cream sedan parked below the bookshop (right side): remove the stone rooftop in front of it. Show the whole sedan including its lower body and wheels, on asphalt.
Draw the newly revealed vehicle parts in exactly the same hand-drawn style, colors and outline weight as the visible parts. Do not change anything else. No text, no border, no watermark, no sharpening or blur.

### [xclean](concepts/maple-live/xclean.png) · the x-ray without its three vehicles

Use case: animation background plate. Perform a very precise local cleanup of the supplied hand-drawn pixel-art town illustration. Keep the EXACT same crop, framing, camera angle, scale, palette, warm afternoon lighting, and everything else in exactly the same positions and shapes. Nothing may move.

The ONLY change: remove exactly three vehicles and continue the empty road plainly where they were, with the existing asphalt speckle, fallen leaves, lane dashes, parking lines and curbs:
1. the red and cream city bus at the bus stop in the lower left (keep the bus shelter, the people at the stop and the street lamp);
2. the pale green station wagon with the roof rack left of center (keep the mail carrier and the other cars);
3. the cream sedan parked below the bookshop on the right.
Do not remove or change any other car, person, building or object. No text, no border, no watermark, no change of lighting, no sharpening or blur.

### [matte-a](concepts/maple-live/matte-a.png) · silhouettes of the painted people; matte-b.png is the same prompt on pose.png

Use case: segmentation matte for animation. Perform a precise local recolor of the supplied hand-drawn town illustration. Keep the EXACT same crop, framing, camera angle and scale. Nothing may move, grow, shrink or change shape.

The ONLY change: recolor every OUTDOOR person, dog and the cyclist with his whole bicycle into a completely flat, solid, pure neon green silhouette (#00FF00) with no outlines, shading or detail inside. Each silhouette must cover exactly the same pixels as that figure in the source: hair, hat, face, hands, clothes, shoes, and everything they carry or push (shopping bags, satchel, briefcase, backpack, newspaper, leash, broom, rake, stroller, guitar). Include the two dog walkers and both dogs, the mail carrier, the street sweeper, all pedestrians on every sidewalk and crosswalk, the three children, the people on benches, the busker, the people at the bus stop, the cart customers, the leaf raker, the man with the cane, the woman with the stroller, the couple crossing, the men outside the diner, the people by the bookshop.

Do not color their shadows, the pavement between their legs, fences, posts, bollards, lamp posts or plants: those stay exactly as drawn, and any post or fence in front of a person stays visible in front of the green. Everything else in the picture stays unchanged. No other green areas, no text, no border, no blur.

### [feet](concepts/maple-live/feet.png) · the street without the hatchback

Use case: clean plate for animation. Perform a precise local edit of the supplied hand-drawn autumn town illustration. Keep the EXACT same crop, framing, camera angle, scale, line work, palette and lighting. Nothing else may move or change.

The ONLY change: remove the grey-green hatchback car that is parked at the curb in front of the bakery (left of center, just below the two women talking by the bakery window with the red and white striped awning). Draw what was behind and beneath it: the stone sidewalk, the curb, the asphalt with a few scattered leaves and the white parking line.

The two women who were standing behind that car stay exactly where they are, in the same pose and clothes. The car had hidden their lower legs, so complete them naturally: the woman with the brown jacket and backpack has blue jeans down to brown shoes on the sidewalk, and the blonde woman with the blue top and white bag has tan trousers down to dark shoes on the sidewalk. Their feet stand on the paving just above where the car roof was drawn, with legs of natural length.

All other cars, the bus, people, plants, lamps and buildings stay exactly as drawn. No text, no border.
