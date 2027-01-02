package com.dizyx.nockerl.design.tokens

/**
 * The animated geometric ground behind every page. An app sets it in [NockerlTheme] or reads it
 * from [LocalNockerlGround].
 */
enum class NockerlGround {
    /** Thin triangular plates at changing heights with bright upper edges and hard shadows. */
    PLATES,

    /** A folded zigzag sheet that opens and closes slowly across the page. */
    PAPER,

    /** Parallel horizontal lines rising into straight-sided peaks that drift across each row. */
    LINES,

    /** Layered mountain ridges whose light and shade turn as the sun passes over them. */
    MOUNTAINS,

    /** Seven stepped contour layers that rise and sink slowly like a map from above. */
    TERRACES,

    /** Stacked triangles turning into a slow spiral with hard shadows between layers. */
    TWIST,

    /** A field of thin two-sided blades leaning together in a slow wind. */
    NEEDLES,

    /** Hanging bands of flat paper pieces turning slowly toward and away from the light. */
    RIBBONS,
}
