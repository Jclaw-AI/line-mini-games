# Oshiri Kick Championship — game design

The platformer design tool classified the game by its side view and gravity. Its stock combat/jump scene is not the game loop; keep the Vite/TypeScript/Phaser scaffold and use a purpose-built scene and deterministic fixed-step launch model. The open route needs no tilemap.

## Round
Title → angle → power → flight → skid → dizzy wave → sports extra. The same input handles each timing action: touch, pointer, or Space. Angle oscillates 15–75°, sweet inclusive 35–50°; power oscillates 0–100%. Sweet angle with power strictly above 90% adds 10% launch speed, a hit stop and a slow-motion impact panel. Flight allows one follow-up per round: the shrinking outer ring meets the fixed inner at vertical velocity zero. Red means the flyer's rear faces the oncoming kick, multiplying the follow-up by 1.3; a timed rear hit is Godlike. Follow-up and obstacle boosts reset the arc; no input is needed to land. Finish with dust, spiral eyes and a wave. Results tally coins and retain a local best.

## Route and cast
A stylized rail route starts at Tokyo Station (1 game m = 100 real m); station names progress through Shimbashi, Tamachi, Shinagawa, Ōimachi, Ōmori and Kamata. Shopping street rolls into rice paddies then seaside; high arcs expose a cloud layer. Props are authored in world coordinates: awnings bounce, balloons lift, fireworks give a strong boost, crows brake, vending machines stop horizontal travel, and pedestrians fly away on contact, bouncing the flyer up. Six recurring silhouettes: office worker, ramen chef, sumo apprentice, grandpa, delinquent, and bookworm. Every character uses jointed ink drawings for full-body expressive poses.

## Presentation
Cream paper, sumi ink, vermilion hanko, indigo, moss and ochre. Header and controls borrow from a championship ticket; result borrows from a sports extra. The opening shopping street, the collision props and every character are drawn in code. Use halftones, motion ink, hand-lettered katakana, and procedural afterimages, hits, dust and stars. Music and the result jingle are synthesized by scripts/make-audio.mjs. Use clear DOM controls and responsive framing. English, Japanese, Simplified Chinese; localize controls, results, route and cast.

## Verification
Unit-test launch boundaries, apex and rear timing, each collision, skid/result and stations. Browser-test title, keyboard/pointer/touch, complete flight and result, replay, language and local best persistence at desktop and mobile dimensions.
