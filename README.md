# The Story House

Serve the `dist/` directory from a static HTTP server.

Midnight’s homepage hero plays 96 frames on a pinned GSAP ScrollTrigger timeline. Blender Cycles renders every pose directly. The player decodes the current sheet and its neighbors and uses a smaller edition on narrow screens. The preview sheet supplies every second pose during rapid scroll jumps. A rolling window keeps nearby full-resolution frames available for forward and reverse scrolling. The opening screen traces the house mark and reveals the wordmark while the first full-detail sheet and scroll preview decode. The site opens with the product photo on load failure or after an eight-second timeout. The hero text follows the bottle, cap, and mist stages. Reduced-motion visitors see the supplied product image. The following fragrance showcase uses six existing campaign photos and supports scroll playback and manual navigation.

The model uses the supplied Midnight front label and separate geometry for the clear glass, liquid, gold cap and atomizer. Narrow studio lights shape the gold and glass reflections, and a veined stone surface grounds the shot. The side, back and atomizer dimensions are approximations from the available photos. See `tools/render-midnight.py` and `tools/pack-midnight.py` for the source and asset workflow.

Rebuild the sequence from this checkout with Blender 4.3+, FFmpeg and Pillow installed.

```sh
blender -b -P tools/render-midnight.py
python tools/pack-midnight.py
```

Set `MIDNIGHT_RENDER_DIR` to choose a different location for intermediate frames.


## Saved animation checkpoint

**First EQ Animation** is also called **first wq animation**. Both names refer to the exact owner-private Sites version 12 of The Story House.

- Site version ID: `appgprj_6b1b0913735c81918d360a654a68ef9e~appgver_991d49a7e8b481919ebb8b448f64ea1a`
- Source commit: `6f270471e2d04a8fc86af504f94e39e05f176112`

Use that saved version for an exact restore of the checkpoint.
