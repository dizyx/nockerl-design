# tokens/

The design tokens, written once and built for every platform.

```
core/        the raw values: the color ramps, dimensions, type and motion
semantic/    what those values are for, in light and dark, with shared sizes such as radius and elevation
platform/    what one platform does differently, in web/, android/ or swift/
```

`bun run build` stacks the layers in that order and writes CSS, Kotlin and Swift. A later layer replaces
only the tokens it names, and everything else falls through. So colors, type and corner sizes are the
same everywhere, unless a file under `platform/` says otherwise. Today Android has two: a chat message is a
little wider there, and Compose has a cut corner, which is outdated and goes with 3.0.

To change a value everywhere, edit `core/` or `semantic/`. To change it on one platform, add a file for it
under `platform/`.
