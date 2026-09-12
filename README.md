# Uniphony

Uniphony is my entry into the WebXR category of [the 2026 js13k game jam](https://js13kgames.com/2026/games/uniphony). It's a chill narrative game that is really a loose wrapper around a tiny little digital audio workstation with which I invite you to create a song! 🎵

You are the maestro, and the world is ending. Along your flight to the White Tower, you'll inspire the denizens of Utopia with your music. Tested on my Quest 2 and Apple Vision Pro. Unfortunately, there was no room for a desktop/mobile adaptation in the same build. 😭

You can watch a playthrough of the entire game on [YouTube](https://youtu.be/FK7V_AYGrr4).

[![Uniphony full playthrough](https://img.youtube.com/vi/FK7V_AYGrr4/0.jpg)](https://www.youtube.com/watch?v=FK7V_AYGrr4)

# Construction

This game is written in TypeScript, with a now fairly standard build pipeline of _Rollup_ (w/ TypeScript, to transpile and combine everything into a single file) => _Terser_ (standard minification) => [some custom automated golfing, mostly turning const into let] => _Roadroller_ (crazy golfing minification) => _zip_. I did pick two (relatively, I think) unique dev strategies to focus on this year: a single-shader WebXR renderer and an audio worklet sound system.

## General golfing tips

Because it's never not fun to talk about golfing in general, here are a few standard things that worked out for this game:

- Religiously avoiding un-mangle-able keywords. Practically, that means a range of things from using `()=>{}` instead of `function(){}`, to reversing early out conditions, so it's `()=>{if(!out){}}` rather than `()=>{if(out)return;}`. Also: no classes means no unmangleable `this.`!
- Aliasing the remaining keywords, if you use them more than once. Yes, both Roadroller and zip help reduce the cost of redundant statements, but locality affects both of them, so declaring `const sin=Math.sin;` once and then using just `sin` everywhere does make a difference!
- For data that is specified often, that is to say it shows up in many places, switch your units so that you can use small whole integers. For example, instead of specifying angles from `0-360`, why not accept values from `0-99` and then do a single expansion in the function that applies the rotation, i.e. `angle/99*PI*2` (don't worry, Terser will collapse static math).
- You don't have to give up type safety, legibility, or file organization when you're golfing. Rollup and Terser will combine everything into a single file and then systematically do things like inline const values and remove function calls that resolve into short single statements, even before minification gets rid of trivial bytes like extra whitespace.
- It's OK to run out of space, I was out of space on day 2. Make it exist first, then you'll know how to make it good! A lot of golfing may or may not work depending on the context of your whole game, so it's good to do some obvious things up front, but keep the intensive golfing for after you have a lot of code to experiment with.

## Graphics

The WebXR category this year allows importing the three.js library outside of your 13 KB budget. I'm a huge three.js fan—I use it on my other game projects—but sticking with the spirit of js13k, for the shits and giggles, I really only wanted to use what the browser standards gave me. So Uniphony uses a tiny little raw WebXR renderer with these strategies:

- In WebGL2 you don't _have_ to bind buffers to get valid draw calls, so instead of writing all the buffer filling and binding code in JS, I abuse the built-ins `gl_VertexID` and `gl_InstanceID` to generate repeating integer patterns on the GPU, which I then fold into grids and such.
- It takes a lot of code overhead to create a shader and pin down its uniform locations, and you usually end up with quite a bit of shared code across shaders. Instead of orchestrating all that, I just have one shader for everything. To make that work, I pass in an integer uniform that runs an if/else chain in the shader to create different things, e.g. the terrain, the flying carpet, or the text.
- The GL spec has fixed values for all the enumerations, e.g. `gl.DEPTH_TEST` will always be `2929`, so instead of the unmangleable `DEPTH_TEST`, I just have a custom GL enum with those values directly.

It's hard to do any kind of narrative game without text, and blurry text in VR is notoriously a turnoff, so I ended up generating a 2K font atlas using canvas, and then rendered all text as quads which index that texture. I did compromise a little here: I wanted an outline for legibility, but the Quest 2 was having trouble with an uncompressed 2K texture, so I'm using a luminance-only texture and doing a hard alpha cutoff at 0. A little crunchy around the edges, but at least it's nice and sharp!

![Image of the text "Look behind you, maestro" rendered in game](font-rendering.png)

One place I was a little lavish in terms of space is that all my colors are specified in OKLab rather than RGB, so the very last step in the fragment shader is the big ol' OKLab-to-sRGB conversion. I think this ultimately paid off for a couple of reasons:

- I think color interpolation looks so much nicer in OKLab, so all the gradients feel fresh to me, without dipping into grays.
- All my actual color data is specified in OKLCH, which is luminance, saturation, and hue. The conversion between them is just a sin/cos, but that format is super intuitive to use and makes compressing the numeric representations really easy. I ended up using single-digit integers for luminance and saturation, and double-digit integers for hue. Bear in mind that these are still continuous values: interpolating between them still makes sense, and you can still use overbright or oversaturated values. It's just that, in the code, your colors can be as simple as `[7,7,6]` for a nice vibrant orange.

Because my color space _is_ slightly different from real OKLab (I golfed it down for size), and because I need the compressed range values anyway, I added a color picker to the game in the dev build. Clicking it copies the color values directly to the clipboard.

![Image of custom OKLCH color picker in game](color-picker.png)

For the meshes, as mentioned above, everything was procedural. I ended up, err, golfing, I suppose, a single primitive to use for almost everything. I'm calling it a capsulite. I think they worked out great, and they're very cheap to store. They're also innately LOD-able, and modelling with them gives you a natural animation hierarchy too. The downside of the way I've hacked them together here, though, is that each one is its own draw call. Yikes! Anyway, the capsulite breaks down like this:

- It is effectively two hemispheres joined by a cylinder, so a capsule, but you can specify the start and end radius separately, and that value is interpolated pole to pole, so it's a _tapered_ capsule. Hey look, we already have a unicorn horn!
- The circular cross-section is calculated in squircle form, and the power is variable, so you can dial that up to get a rounded square capsule. Round capsule to rounded square capsule.
- There is an aspect value that scales it locally to squash the whole thing along the diameter of the hemispheres, so a 3D capsule turns into a 2D capsule. This is always local, so it's useful as a modelling tool separate from mesh scaling because it happens before transformation and doesn't get inherited by children.

![Image of capsulite frog being edited in Blender](blender.png)

I mirrored the capsulite code in Blender using Geometry Nodes. This let me model my meshes in the Blender viewports, with all the lovely tools in there, and then just export the transform and primitive numbers with a little Python script. Super handy. Next time I might even just do it the other way around: screw around in Blender to discover the primitive I want, then port that to GLSL. One neat trick: I exported the data as a TypeScript file, as flat arrays, but I also exported const enum values with the bone names, so I could use those in the code to animate with! Nice names in code that just disappear into numbers for the final build.

![Image of the code export of the above frog](frog-code.png)

Aside from the capsulites, there were a few other meshes. The terrain and flying carpet are basically the same tessellated grids with animated height offsets. The text was a little weird: to fit the attributeless hack, it's also a tessellated grid, and the data for the letters is actually passed in as a uniform array. Sorry not sorry :)

## Audio

OK, so audio is clearly the point of this project. A few years ago I made [Robin of Thirteensley](https://js13kgames.com/2023/games/robin-of-thirteensley), a js13k entry where I wanted to do something unique with the sound, so I implemented a little Karplus–Strong guitar simulator in an audio worklet. That lets you just skip most of the Web Audio node graph and write directly to the output buffers. (Bonus: this means you have very few un-mangle-able Web Audio names.) It sounded so good (at least to me!) that, to this day, I continue to tinker with the idea, playing with various kinds of audio generators, instruments, and effects in a worklet. Once you've paid for the overhead of setting up the worklet, the code in the update loop is generally pretty simple! So this year I cherry-picked that collection to set up a little synthwave-ish band and started from there. I ended up with:

- A kick drum
- A clap
- Three variants of cymbals, from a closed hit to a ring
- A warm synth bass
- The guitar made a comeback!
- A formant-based choir as synth pads—oh gods, I love this one
- A ping-pong delay (standing in for reverb)
- A low-pass filter to ride for swells
- A flanger to get really trippy
- A wind/surf noise

From 10,000 feet, the worklet is like an independent synth program, operating in its own thread, with its own state. There's a fixed looper built into the system, counting up beats, measures, and loops using the audio clock. The synth transmits that info back to the JS to keep everything in sync. The game logic generates MIDI-like instructions and sends those over to the synth to interpret. The looper's recording functionality is just a set of buffers that record and replay the same instructions. In the actual audio processing loop, everything is basically either a random noise generator or oscillator of some kind, being fed and attenuated into a bunch of accumulators that are summed to generate the audio.

It was interesting trying to get a UI that works for playing and recording all the instruments. I went down a bunch of different rabbit holes but settled on this setup:

- Each instrument is an array made up of one of three button types: simple taps for percussion and guitar, holds for the bass, and "squeezes" for the effects and choir.

![Image of all the instruments](instruments.png)

_A view of all the instruments in VR, choir on left, percussion in the center, guitar top right, bass below it, and the looper dots above all._

- The squeeze is an x/y variable pair, calculated either from finger distances if you're using hands or from the stick if you're using a controller. The choir uses these to blend formants, so you can make "aoieieoa" talking sounds with it.
- The loopers are a set of bubbles above the instruments. Hold one until it turns red to start recording; it records the next full two-measure loop, then starts looping. All the loops play back in sync. Once a looper has data, you can tap it to toggle it on and off or hold to re-record over it.
- It was really tricky to know when the recording loop started and stopped, so I added a wristwatch metronome/loop meter. I'm unreasonably happy about it; I could stare at it for ages.

![Image of the VR hands in game, with the loop meter on the wrist](wrist-beat-meter.png)

_A view of the VR hands in game, represented by red blobs on the wrist and fingertips, as well as the beat meter on the left wrist._



The synth is a hefty part of the final build size, especially the rather complex choir, but I'm super happy with how complex the final sound is, and I hope y'all enjoy the act of making music with it!

## Build

Install the dependencies and create the VR release:

```sh
npm install
npm run build
```

The build writes the standalone game to `dist/index.html`, the submission archive to `dist/game.zip`, and the music lab to `dist/lab.html`. The lab is part of the source project but is not included in the submission ZIP.
