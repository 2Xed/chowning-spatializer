# How it works

The device follows John Chowning's *"The Simulation of Moving Sound Sources"* (1971/1977):
distance through the ratio of direct to reverberant sound, angle through an energy ratio between a
loudspeaker pair, and velocity through a Doppler shift. This page maps the paper to the device,
then lists every parameter, the display, the inputs and outputs, and how to edit the sources.

[Back to the README](../README.md)

---

## What follows the paper

| Paper | Device |
| :--- | :--- |
| Direct signal ∝ 1/D, with D measured in units of **L** (distance from the listener to the midpoint between two loudspeakers) | `Distance` is a multiple of L, which the device calls `Room Size` (shown as ×). D = 1 is the boundary of the listening space; inside it the source stays on the boundary. |
| Reverberant signal ∝ 1/√D, attenuated by "some %" before the reverberators (block 41, Fig. 7) | `Reverb` (%). |
| **Global** reverb (equal on all channels) ∝ 1/D, **local** reverb ∝ 1 − 1/D, distributed like the direct signal | Global goes out of both channels with the center gain of the selected pan law. Local is panned per virtual source. |
| Angle: energy ratio between the pair, **linear** (θ/θmax) or **tangent** ((1 + tan(θ − θmax/2)) / 2), amplitudes summing to 1 (Fig. 6) | `Pan Law`: Tangent (default), Linear, plus Sin/Cos (equal power) as a modern option. |
| Doppler: "scale the unit distance L to some distance in feet" and shift frequency with dD/dt | Variable delay line driven by D·L / c (c = 343.4 m/s). `Room Size` sets L in meters; the paper uses 20 ft ≈ 6.1 m. |
| Reverberators shared by several sources, after the adders (Fig. 7) | The reverb send leaves on outputs 3-4 towards a Return track, so many instances can share one reverb. |
| Moving sources drawn with a CRT and an arm; a geometric circular path (Fig. 2) | XY display (drag) and a circular orbit around the chosen position, clockwise by default as in Fig. 2. Orbit points are plotted at a constant rate like the paper's CRT, so their spacing shows the speed. |

### Stereo version

The paper describes four channels; this device renders the front pair (CH2 left, CH1 right,
±45°). Sources behind the listener are folded onto the front pair, which is the same as
summing CH4 into CH1 and CH3 into CH2. Sources at the sides stay on the nearest loudspeaker.

The input is treated as Chowning's point source: with `Width` = 0, L and R sit at the same
position, giving (L+R)/2 at the center with the Tangent and Linear laws. With `Width` > 0, L
and R become two virtual sources rotated by ±Width/2 around the listener. At 90°, with the
source in front at D = 1, they land exactly on the two loudspeakers, which is a bypass.

### Beyond the paper

* **Velocity limit**: the delay can change by at most 0.5 samples per sample, so the Doppler
  ratio stays between 0.5× and 1.5×. Jumps never play backwards or shoot up in pitch. A large
  jump in distance becomes a glide limited to −12 / +7 semitones.
* **Two-pole smoothing** of the position (`Smooth`, in ms): the velocity stays continuous, so
  Live automation steps do not produce Doppler steps.
* **Air absorption** (`Air`): a one-pole low-pass at 55.4 kHz / √(meters × Air%), about 5.5 kHz at
  100 m when set to 100%. The paper names this distance cue but does not simulate it.
* **Delay buffer** of 6 s at any sample rate (2000 m: 100 L with L = 20 m).

---

## Parameter reference

The three sections of the device are also its three Push banks. The Info View in Live describes
every control.

### Space

| Parameter | Range | Meaning |
| :--- | :--- | :--- |
| Azimuth | −180° … 180° | 0 = front, positive = right. Also the orbit center. Turning past ±180° wraps around. |
| Distance | 1 … 100 × | Multiples of Room Size (1 = the loudspeakers). Logarithmic dial: the middle is 10×. |
| Width | 0° … 90° | Spread between the L and R virtual sources. |
| Reverb | 0 … 100 % | Amount sent to the reverb (1/√D law). |
| Air | 0 … 100 % | Air absorption. |
| Room Size | 0.5 … 20 m | Size of the listening space (L in the paper): scales delay, Doppler and air. |
| Doppler | Off / Doppler / Doppler + Delay | **Off**: no delay. **Doppler**: delay relative to D = 1 (pitch shift with little latency). **Doppler + Delay**: the whole travel time (D·L / c). |
| Pan Law | Tangent / Linear / Sin/Cos | Angular law. Sin/Cos is the equal power law. |

### Motion

| Parameter | Range | Meaning |
| :--- | :--- | :--- |
| Orbit | Off / On | Circular orbit around the Azimuth/Distance point. |
| Orbit Sync | Hz / ♪ | Rate in Hertz (free) or in note values. The button under the Rate dial switches between the two. |
| Orbit Rate | 0.01 … 10 Hz | Turns per second (Hz mode). |
| Orbit Sync Rate | 1/32 … 16 Bars | Duration of one turn (♪ mode), locked to Live's song position, so renders are reproducible. Between 1/32 and 1 Bar there are also triplets (T) and dotted values (D). |
| Orbit Radius | 0 … 50 × | Orbit radius, in multiples of Room Size. |
| Orbit Direction | ↻ / ↺ | Clockwise or counterclockwise. |
| Smooth | 0 … 2000 ms | Settling time of position changes. |

### Output

| Parameter | Range | Meaning |
| :--- | :--- | :--- |
| Reverb Send | Off / On | Sends the reverb signal (outputs 3-4) to the track chosen below it. |
| Send Level | −70 … +30 dB | Level of the reverb send. |
| Direct | Off / On | Direct signal on the track (outputs 1-2). |
| Direct Level | −70 … +24 dB | Level of the direct signal. |

---

## The XY display

* Drag to set Azimuth and Distance (the orbit center when an orbit is on).
* Shift + drag to set the orbit radius.
* Double click to return to the front at 2× (the source starting point in Fig. 1).
* Top left: the current distance of the source in meters (Distance × Room Size).
  Top right: the current `Air` cutoff. Bottom left: the azimuth. Bottom right: the Doppler shift in semitones.
* Blue blurred patches show the reverb. They grow with `Reverb` and follow the paper's split: around
  the listener for the global part (1/D), around the source for the local part (1 − 1/D), so they
  gather on the source as it moves away.
* A warm gray veil shows the air absorption. It thickens towards the edge as much as a source at that
  distance would be low-passed, starting where the cutoff falls below about 16 kHz, so it also follows
  `Room Size`. The source dot fades from orange to dull amber as it gets muffled.
* An arrow travels along the orbit just ahead of the source, showing direction and speed. On very
  small orbits it runs on a small guide circle around the orbit center.
* With the audio off (in Max) the display shows the position set by the controls and previews the
  orbit: free at `Orbit Rate`, synced at 120 BPM. With the audio on, it follows the engine and Live's transport.

---

## Inputs and outputs

| Output | Content | Destination |
| :--- | :--- | :--- |
| 1-2 | Direct signal | The track (to the master) |
| 3-4 | Reverb send (global + local) | A Return track with a reverb at 100% wet, selected under *Reverb Send* |

Set the reverb's pre-delay to 0 ms if you want to stay close to the paper.

---

## Development

The device in the repository is frozen: everything below is embedded in `chowning_spatializer.amxd`.
The separate files are the sources. To change them, unfreeze the device in the Max editor (snowflake
button), keep all files in the same folder, edit, then freeze it again.

* `chowning_spatializer.amxd`: the device.
* `chowning_simulation.gendsp`: the engine (gen~ codebox).
* `chowning_pad.js`: the XY display (v8ui).
* `orbit_cw.svg`, `orbit_ccw.svg`: icons of the Orbit Direction switch.
* `BrowseRouting.maxpat`, `RoutingObjects.maxpat`, `M4L.MixerObserver.js`: routing of the reverb send,
  from Cycling '74's Audio Sender.

---

## References

Chowning, J. M. (1971). *"The Simulation of Moving Sound Sources"*. Journal of the Audio Engineering Society 19(1), 2-6.
Reprinted in Computer Music Journal 1(3), 48-52 (1977).

Cycling '74 - Audio Sender (Max for Live): `BrowseRouting.maxpat`, `M4L.MixerObserver.js`, `RoutingObjects.maxpat`.
