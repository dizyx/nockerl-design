package com.dizyx.nockerl.design.tokens

/**
 * The animated geometric ground behind every page. An app sets it in [NockerlTheme] or reads it
 * from [LocalNockerlGround].
 *
 * @property id stable identifier shared across platforms for saving and restoring the choice.
 * @property title human-readable name shown in settings.
 */
enum class NockerlGround(
    val id: String,
    val title: String,
) {
    /** Thin triangular plates at changing heights with bright upper edges and hard shadows. */
    PLATES("plates", "Plates"),

    /** A folded zigzag sheet that opens and closes slowly across the page. */
    PAPER("paper", "Folded paper"),

    /** Parallel horizontal lines rising into straight-sided peaks that drift across each row. */
    LINES("lines", "Lines"),

    /** Layered mountain ridges whose light and shade turn as the sun passes over them. */
    MOUNTAINS("mountains", "Mountains"),

    /** Seven stepped contour layers that rise and sink slowly like a map from above. */
    TERRACES("terraces", "Terraces"),

    /** Stacked triangles turning into a slow spiral with hard shadows between layers. */
    TWIST("twist", "Twist"),

    /** A field of thin two-sided blades leaning together in a slow wind. */
    NEEDLES("needles", "Needles"),

    /** Hanging bands of flat paper pieces turning slowly toward and away from the light. */
    RIBBONS("ribbons", "Ribbons"),
    ;

    companion object {
        /** Returns the ground matching [id], or [PLATES] when [id] is null or unknown. */
        fun of(id: String?): NockerlGround = entries.firstOrNull { it.id == id } ?: PLATES
    }
}
