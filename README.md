# Arrow Lab

Build the right arrow for your bow and what you hunt or shoot. Open the site, enter your bow, pick what the arrow is for, and build.

**Live site:** https://mp1130.github.io/arrow-builder/

## What it does

* **Spine pick** from draw weight, draw length, IBO speed, arrow length, point and insert weight, release and bow type (compound, recurve, barebow, longbow, self bow, crossbow).
* **Shaft database**: Easton, Gold Tip, Victory and Black Eagle shafts with GPI and diameter by spine, plus custom and wood shafts.
* **Real broadheads**: G5 Montec, Montec M3, Striker V2, Deadmeat V2, Slick Trick Standard and Magnum, QAD Exodus, Muzzy Trocar, 3 Blade and Trocar HB, Ramcat, Day Six Evo, Iron Will, Cutthroat, Magnus and NAP single bevels, Rage Hypodermic and Trypan, SEVR, NAP Spitfire, Grim Reaper RazorCut and Zwickey Judo, each with its real weights, cut, blade count and shape.
* **Every component**: field points, target points, generic fixed, single bevel, hybrid and mechanical shapes, judo and blunt points, inserts, half-outs, outserts, collars, footers, brass weights, nocks, lighted nocks, pin nocks, wraps, vanes, feathers and spin wings.
* **Total weight in grains and grams, glue included**, with a part by part breakdown.
* **FOC and balance point**, and the point weight needed to hit any FOC.
* **Speed, kinetic energy, momentum**, a downrange table to 100 yd, pin gaps, wind drift and point blank range for the vital zone.
* **3D view** to scale, built from the real parts: airflow, spin direction, shaft flex (bending mode), x-ray, exploded parts with every weight, balance point, gold balance zone and aero center.
* **Sweet spots** beside the 3D view: flex (spine), weight, FOC, energy, drop, wind drift, broadhead steering, spin and a 100 shot group, each with full numbers, a graph and a gold zone set by bow type, release and use.
* **Shot simulator**: shoot the build 25 to 1000 times with realistic errors (aim, speed, arrow tolerances, bow tune, head alignment, wind gusts, range estimation) and see the group, flight paths and which error opens the group most. Compare broadheads with field points.
* **Build it for me**: searches every shaft, spine, insert and point weight and ranks the builds for your use.
* **Rules**: World Archery, NFAA, ASA and IBO speed and diameter limits.
* **Save, compare, share link, printable build sheet.**

## Files

* `index.html` page shell
* `css/style.css` styles
* `js/data.js` shafts, parts, purposes, rules
* `js/physics.js` weight, balance, spine, speed, drag, trajectory, stability, bending
* `js/sim.js` rigid body flight and the shot simulator
* `js/optimizer.js` build it for me
* `js/viewer3d.js` 3D view (Three.js, in `vendor/three`)
* `js/heads3d.js` broadhead and point models
* `js/flow.js` airflow model
* `js/gauges.js` sweet spot gauges and graphs
* `js/app.js` interface
* `tests/physics.test.js` checks (`node tests/physics.test.js`)

The "How it works" tab on the site explains the math and lists sources. It is a planning tool: weigh, chronograph and tune your real arrows.
