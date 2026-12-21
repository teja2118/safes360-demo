# Demo guide

About 5 minutes. Needs internet for the map. Start with `npm run dev` (or `.\safes.cmd dev`).

**Prepare:** log in to the demo, open Settings and press **Reset demo data**.

1. **Website** (http://localhost:3000). Show the headline and the interactive shoe, then switch between MK and EN.
2. **Public GPS demo** (`/demo`). Start a scenario without logging in. It runs only in the browser with invented data. No family's data is on the public site.
3. **Log in** with "Try the demo". Point out the **DEMO MODE** label on every screen with simulated data.
4. **Simulate the walk to school.** Open GPS Map, choose "Home to school", press Start, set 2x. The child follows real streets. On leaving home a notification appears, and at the end: *Your child has safely arrived at school.*
5. **Route deviation.** Choose "Child changes route". After the turn: *Warning: Your child has moved away from the usual route.* The dotted line is the usual route. Drag the timeline to show any moment.
6. **Anywhere in the world.** Choose your own route, search two addresses in any city, and press Simulate.
7. **Device conditions.** In Device Management press "Low battery" or "Lose GPS signal". Each one creates a real notification.
8. **Mobile app.** Run `npm run dev:mobile:web` and narrow the window, or use a phone. It is the same account: start a simulation on one and watch it on the other.
9. **Admin panel.** Log out and log in as the admin (`ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`). Admins see devices, tickets and events, never a child's location or pulse. Names stay hidden unless the parent allows support access.

## Questions you may get

**Is this real GPS?** The map, addresses and routes are real. The movement is simulated until a shoe is connected.

**What does the shoe need?** A GPS receiver only calculates a position. To send it anywhere, the shoe needs a cellular/IoT module or a phone as a gateway. See [HARDWARE.md](HARDWARE.md).

**Can you show a live device?** Yes, with the emulator in [HARDWARE.md](HARDWARE.md#test-without-hardware). It sends data through the same gateway a real shoe would use. Say that it is an emulator.

**Is the pulse medical?** No. It is for activity and wellness. The platform suggests no limits.

**Is it waterproof?** No certification exists, and the site does not claim one.

Time runs faster in simulations: at 1x, one real second is 15 simulated seconds.
