<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->


- Home screen shows the whole map at once through react-zoom-pan-pinch with panning off: pure overviewMapView (game/map-view.ts) fits it between the top and bottom bars, map-world leans back by OVERVIEW_TILT, and a tiled grass apron inside map-world fills the rest of the screen; controls stay outside the transform. Why: owner wants an overhead view of everything with a slight angle and never an empty strip.
- Map controls use buttons or data-map-control; GameMap skips drag start on both so control gestures never pan the world. Fan spin is rAF-driven with eased speed for smooth start/stop.
- The machine's vertical power slider and ON/OFF buttons share one React state so either control stays synchronized.
- Reference-derived scenery overlays retain their source canvas and world placement to preserve object alignment; replace only edited regions and trim attached terrain without resizing sprite canvases so controls stay aligned.
- Custom road overlays use fixed world coordinates calibrated against the annotation's unchanged landmarks, not viewport sizing, so panning and different screen sizes keep paths aligned with scenery.
- Roadside fences share the road overlay's world placement; railway cutouts render above terrain to keep original rail pixels visible.
- Water-delivery timing and road waypoints live in a pure TypeScript module; one requestAnimationFrame stepper shares each deterministic state with the 3D worker and separate water-level bucket so panning never changes the route.
- HomeMapBackground shows the uploaded 1331×1182 map with bounded drag; profile, balance and tabs stay outside its transform.
- GameMap owns shared mining ON; MachineDrumLever and the plan-driven miner (never player proximity) drive the reference fan through MachineGear; the old drum overlay stays unmounted so it cannot obscure the replacement.
- MachineGear clears the old drum with a native map patch and draws only three curved metallic blades over a clean dark opening; the body asset has no grille, rim, hub or baked blades; why: only the blades move.
- GameMap owns the water ON state (independent of mining) and passes it to WaterPumpControl, which keeps its world-positioned glass-pipe/lever overlays; only pipe pixels are replaced, and ON-only SVG currents travel from pond to pump to mine so map panning cannot detach the water animation.
- PlayerCharacter renders the owner-supplied red-hoodie GLB; red-hoodie-rig.ts skins its original T-pose geometry and boy-gait.ts supplies blended limb poses facing +Z. Keep road movement/turning in player.ts so appearance changes preserve controls.
- PlayerCharacter applies visual size changes on the outer model group, keeping the rig's bind height and foot anchor unchanged. Why: scaling the bind geometry alone changes body proportions and limb poses.
- MiningAttendant steps the miner (LeverAttendant step prop), PlayerCharacter the rest; mining rules live in pure src/game/sim/miner.ts, while MiningAttendant only renders a cloned worker rig and two-arm CCD hand contact against the map-space lever knob (leverKnob must match the handle MachineDrumLever draws); stepMiner returns the new mining state only when a push completes, and the stepper calls runtime.drawLever in the same frame so the handle never trails the hands, so map panning cannot detach the interaction.
- Development verification uses window.__game.state, movePlayer(x,y), setMining(on), and sim(seconds), plus data-scene-ready and data-phase on the miner wrapper; fixed stepping avoids software-renderer timing distortion.
- Handle-working characters share LeverAttendant (rig, colours, two-arm grip) configured by an AttendantSpec; each has its own pure sim (miner.ts, keeper.ts) with the same phases and state shape, stepped by PlayerCharacter, which then calls that handle's runtime draw callback; why: a new attendant is a spec plus a sim, never a second renderer or stepper.
- An AttendantSpec with natural: true uses attendant-body.ts (exact two-bone arm and leg reach, hip drop, back lean) instead of arm-only CCD; its restore() runs in a useFrame subscribed before useAnimations, because the mixer does not rewrite bones whose clip value is unchanged and a posed bone would otherwise accumulate.
- Player walking uses current-art dirt plus the gate-connected field in sim/walking-area.ts; scenery and shoe clearance carve the union swept by road.ts. Why: collision matches the visible map regardless of panning; retrace when art changes.
- The F1 car's physics live in pure src/game/sim/car.ts (bicycle model: gradual front-wheel steer, heading 0 = map up); F1Car only renders the owner-supplied Formula GLB from that state, and the "drive" toggle routes the same joystick/keyboard to the car while the player stands idle; kerb contact (scrape below 70°, square-on stop at or above) is resolved in stepCar too. Why: driving stays testable and independent of rendering.
- Track contact uses locally fitted native-mask boundary normals, swept full-footprint projection and rear-axle integration; wheel rotation follows actual travel and tyre radius. Why: pixel steps cannot snag either kerb or make stationary rear tyres spin.
- Driving shows DriveView3D: a full-screen R3F scene (map texture as ground, instanced fences from fence-layout.ts traced off track-mask, the F1Car model in visual mode) with a smoothed chase camera behind the car; the map Car still runs the physics. Why: one sim, a real 3D behind view without rotating the 2D map (user rejected that).
- fence-layout.ts traces the track mask outline as ordered closed loops, offset off the kerb, smoothed and evenly resampled, with rails only between consecutive posts and a gap at the map's Entry mouth; why: nearest-neighbour joining zigzagged and laid rails across the road.
- Car size is one CAR_SCALE in sim/car.ts applied to the footprint, tyre radius and the F1Car model group in both views; why: a visual-only shrink left an invisible gap between the tyres and the kerb's outer edge.
- TelegramProfile reads Mini App user data after hydration for display only; keep it outside the map transform and never trust initDataUnsafe for permissions or financial actions. Why: the header stays screen-fixed without treating unverified client identity as authentication.
- WithdrawPage: full-screen tab page like Refer/Task; cards are empty shells for now.
- MineScene3D animates native map pixels; why: match the art.

- The selected Formula model is normalized once during Blender export (Y-up GLB, nose along -Z, 3.2-unit length, ground at y=0) and rendered with CAR_SCALE in both views; clone its static scene per instance. Why: model placement and dimensions stay shared without mutating cached assets.
- GameMap parks the imported Formula on the current map’s left straight; parked rendering never steps the outdated driving mask. Why: an appearance replacement must not re-enable driving against obsolete boundaries.

- Load the Telegram Mini App script in the root component effect after hydration, not in the document head during SSR. Why: its viewport CSS mutations otherwise cause an HTML hydration mismatch.

- EntryGlow renders the owner-marked entrance effect in native map coordinates inside map-world, with CSS-only rising light and reduced-motion fallback. Why: panning cannot detach the ground ring and decorative animation never changes gameplay. SpeedLimitBoards: same placement.

- Race mode (GameMap `racing`) starts from EntryPrompt on the entry spot; fitMapRegion frames RACE_BOUNDS between header and tab bar, never below cover scale (the region's edges may crop); browseMapScale is never below cover either. Why: owner wants no empty area past the map on any screen.
- The race car is on rails: pure sim/race.ts advances along race-line.json (the asphalt's smoothed medial line) from gas/brake only, eases steer toward the bend's bicycle-model angle, and F1Car's `step` prop writes the pose into the parked car. Why: the old track-mask is obsolete, a raw trace weaved, and the owner wants no steering control. Retrace when the track art changes.
- F1Car's rigWheels splits the cloned Formula's front-axle meshes into left/right wheels on YXZ pivots and groups the rear axle, driven by CarState.steer and wheelSpin. Why: the GLB stores each axle's wheel pair as single meshes.
