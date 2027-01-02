package com.dizyx.nockerl.design.components.ground

import com.dizyx.nockerl.design.tokens.NockerlGround

/**
 * Grounds.kt: the grounds that there are. An app lets somebody choose one of them, right beside
 * light and dark.
 */

/** What a ground that stands still shows, in seconds. Each of them looks good there. */
internal const val STILL: Double = 24.0

private val groundLock = Any()

/** Builds the triangle list for [ground] into [shapes] for [view]. */
internal fun buildGround(
    ground: NockerlGround,
    shapes: Shapes,
    view: View,
) {
    // Ground scratch arrays, crossing fields, and kept meshes are shared across all grounds and still frames, so only one thread may build at a time.
    synchronized(groundLock) {
        when (ground) {
            NockerlGround.PLATES -> plates(shapes, view)
            NockerlGround.PAPER -> paper(shapes, view)
            NockerlGround.LINES -> lines(shapes, view)
            NockerlGround.MOUNTAINS -> mountains(shapes, view)
            NockerlGround.TERRACES -> terraces(shapes, view)
            NockerlGround.TWIST -> twist(shapes, view)
            NockerlGround.NEEDLES -> needles(shapes, view)
            NockerlGround.RIBBONS -> ribbons(shapes, view)
        }
    }
}
