# Chowning Spatializer

A stereo spatializer for Max for Live, built in gen~ after John Chowning's
*"The Simulation of Moving Sound Sources"* (1971). Place a source by hand or send it on an orbit:
distance, direction and speed come from the paper's cues (direct-to-reverb ratio, energy ratio
between the loudspeakers, Doppler shift), plus air absorption.

![Chowning Spatializer in action](docs/chowning_spatializer.gif)

**[Download the device](https://github.com/2Xed/chowning-spatializer/releases/latest/download/chowning_spatializer.amxd)** · [Releases](https://github.com/2Xed/chowning-spatializer/releases) · [How it works](docs/THEORY.md)

## Quick start

1. Drop `chowning_spatializer.amxd` on an audio track in Ableton Live (Max for Live required).
2. Put a reverb at 100% wet on a Return track, then select that Return under **Reverb Send** in the device.
3. Drag the source on the display, or turn on **Orbit**.

Tested on Ableton Live 12.4.1 (Windows 11): about 1-2% CPU usage.

## Controls

The device has three sections, which are also its three Push banks.

**Space**: where the source is and how the space sounds

| Control | What it does |
| :--- | :--- |
| Azimuth | Direction of the source: 0° = front, positive = right |
| Distance | Distance from the listener, in multiples of Room Size (1× = the loudspeakers) |
| Width | Spread between the left and right channels of the source |
| Reverb | How much of the source goes to the reverb |
| Air | Air absorption: far sources lose their highs |
| Room | Size of the space in meters; scales the delay, the Doppler shift and the air |
| Doppler | Off · Doppler (pitch only) · Doppler + Delay (the whole travel time) |
| Pan Law | Tangent and Linear (from the paper) or Sin/Cos |

**Motion**: the orbit

| Control | What it does |
| :--- | :--- |
| Orbit | Moves the source on a circle around the Azimuth / Distance point |
| Rate | Speed in Hz, or a note value locked to Live's song position (Hz / ♪ button) |
| Radius | Size of the orbit, in multiples of Room Size |
| Direction | Clockwise or counterclockwise |
| Smooth | Glide time of position changes |

**Output**: where the sound goes

| Control | What it does |
| :--- | :--- |
| Reverb Send · Send Level | Sends the reverb signal to the Return you choose, and sets its level |
| Direct · Direct Level | Turns the direct signal on the track on or off, and sets its level |

## The display

* **Drag** to move the source, **Shift + drag** to set the orbit radius, **double click** to go back to the front.
* The corners show the distance in meters, the air cutoff, the azimuth and the Doppler shift.
* **Blue patches** show the reverb, a **gray veil** shows the air absorption, and an **arrow** shows the
  orbit's direction and speed.

The mapping to the paper, the full parameter list and the signal flow are in **[How it works](docs/THEORY.md)**.

## Credits

* Chowning, J. M. (1971). *"The Simulation of Moving Sound Sources"*. Journal of the Audio Engineering Society 19(1), 2-6.
  Reprinted in Computer Music Journal 1(3), 48-52 (1977).
* The reverb send routing comes from Cycling '74's Audio Sender.

## License

GPL-3.0, see [LICENSE](LICENSE). Contributions are welcome, especially ideas and optimizations for the gen~ engine.
