package com.dizyx.nockerl.design.components

/*
 * The measures of the frame around an app, and how much one sees of what in each moment. Only numbers, in dp from the edges
 * of the screen, and nothing of Android. So the web can take them as they are.
 */

/**
 * The screen of an app, and what the system needs at its edges. [start] is the side where one begins to read, so mostly the
 * left one.
 *
 * @param grown how much larger the signs are, with large letters.
 */
internal data class NavLineScreen(
    val width: Double,
    val height: Double,
    val start: Double = 0.0,
    val end: Double = 0.0,
    val top: Double = 0.0,
    val bottom: Double = 0.0,
    val grown: Double = 1.0,
)

/** Where everything has to stand on a screen. */
internal data class NavLineRoom(
    val screen: NavLineScreen,
    val shape: NavLineShape,
    /** Where the line is: so far from the side, or from the top. */
    val base: Double,
    /** Where the page begins. */
    val strip: Double,
    /** Where the line is when it stays pulled out with all names, and whether the page then stands beside it. */
    val outBase: Double,
    val isBeside: Boolean,
    /** Where it is with the list of all projects. */
    val allBase: Double,
    /** The middle of each sign, along the line. */
    val at: Map<String, Double>,
    /** Whoever has no room. */
    val hidden: List<NavSign>,
) {
    /** The sign on the line that stands for [id]: its own, or the dots (or plus) when it has none. */
    fun signOf(id: String): String = listOf(id, NAV_DOTS.id, NAV_PLUS.id).firstOrNull { it in at } ?: id

    /** Whoever has no sign of his own is behind the dots, or behind the plus. */
    fun placeOf(id: String): Double = at[signOf(id)] ?: NAV_FIRST

    /** The sign that the list of all projects stands behind. */
    val leadsToAll: String get() = if (NAV_PLUS.id in at) NAV_PLUS.id else NAV_DOTS.id

    /** How far the signs stand away from the line, toward the page. Across the top they stand above it. */
    val besideLine: Double get() = if (shape == NavLineShape.SIDE) 0.0 else -NAV_HEAD * screen.grown / 2
}

/** A wide screen has the line at its side, and a small one across its top. The [open] pages never leave it. */
internal fun NavSigns.roomOn(
    screen: NavLineScreen,
    open: Set<String>,
): NavLineRoom = if (screen.width >= WIDE_ENOUGH) atTheSide(screen, open) else acrossTheTop(screen, open)

private fun NavSigns.atTheSide(
    screen: NavLineScreen,
    open: Set<String>,
): NavLineRoom =
    screen.run {
        val length = height - top - bottom
        val stand = on.downTheSide(length, NAV_PITCH * grown, hasPlus, { it.id in open }, NavSign::weight)
        val own = listOf(NAV_LOGO to NAV_FIRST.takeIf { stand.hasLogo }, NAV_DOTS to stand.dots, NAV_PLUS to stand.plus)
        val at = stand.at + own.mapNotNull { (sign, at) -> at?.let { sign to it } }
        val outBase = minOf(start + NAMES + WITH_NAMES * grown, width - NAV_PITCH)
        NavLineRoom(
            screen = this,
            shape = NavLineShape.SIDE,
            base = start + FROM_SIDE,
            strip = start + FROM_SIDE + NAV_BESIDE * grown,
            outBase = outBase,
            isBeside = width >= WIDE_FOR_NAMES,
            allBase = minOf(start + WITH_ALL, width - NAV_PITCH).coerceAtLeast(outBase),
            at = at.entries.associate { (sign, at) -> sign.id to top + at },
            hidden = stand.hidden,
        )
    }

private fun NavSigns.acrossTheTop(
    screen: NavLineScreen,
    open: Set<String>,
): NavLineRoom =
    screen.run {
        val stand = on.acrossTheTop(width - start - end, NAV_PITCH * grown, { it.id in open }, NavSign::weight)
        // The list with all names goes down as far as it needs, but one always sees some of the page.
        val rows = on.projects.size + if (hasPlus) 1 else 0
        val list = LIST_HEAD + (rows * NAV_PITCH + LIST_PLACES) * grown
        NavLineRoom(
            screen = this,
            shape = NavLineShape.TOP,
            base = top + NAV_HEAD * grown,
            strip = top + NAV_HEAD * grown,
            outBase = minOf(top + list, height - bottom - 2 * NAV_PITCH),
            isBeside = false,
            allBase = height - bottom - NAV_PITCH,
            at = (stand.at + (NAV_DOTS to stand.dots!!)).entries.associate { (sign, at) -> sign.id to start + at },
            hidden = stand.hidden,
        )
    }

/** Two pages beside each other, seen from the side of the line. */
internal data class NavLineTwoPages(
    /** Where the first one ends. */
    val firstEnds: Double,
    /** Where the card with the second one begins, and how wide it is. */
    val secondAt: Double,
    val secondWide: Double,
)

/**
 * The card comes from the other side of the screen, and the first page makes room for it. So nobody lies above the other
 * one in any moment.
 *
 * @param from where the first page begins.
 * @param part how much of the card is there, from 0 to 1.
 */
internal fun NavLineScreen.twoPages(
    from: Double,
    part: Double,
): NavLineTwoPages {
    val wide = (width - end - from - LEAST_FIRST - 2 * NAV_AROUND_SECOND).coerceIn(LEAST_SECOND, WIDEST_SECOND)
    val secondAt = width - (end + NAV_AROUND_SECOND + wide) * part
    return NavLineTwoPages(firstEnds = secondAt - NAV_AROUND_SECOND * part, secondAt, wide)
}

/** The line in one moment, in dp. */
internal data class NavLineNow(
    /** Where it is: so far from the side, or from the top. */
    val base: Double,
    /** Where the tip of its peak is, along the line. */
    val along: Double,
    /** How far that is pulled from its place at rest, and how far the feet of the peak are away from it. */
    val pulled: Double = 0.0,
    val feet: Double = NAV_PEAK_HALF,
    /** How far the whole line is pulled out, from 0 to 1: with the names, and with all projects. */
    val out: Double = 0.0,
    val all: Double = 0.0,
    val shape: NavLineShape = NavLineShape.SIDE,
    /** How wide the screen is. */
    val wide: Double = 0.0,
    /** Whether the names stand beside the page, and do not lie above it. */
    val isBeside: Boolean = false,
    /** Where the sign of a second page is, along the line, and how much of its peak is there. */
    val second: Double = 0.0,
    val secondPart: Double = 0.0,
    /** How deep the peak is when nobody pulls it. It is deeper behind its sign in somebody's hand. */
    val deep: Double = NAV_PEAK_DEEP,
    /** The same for the line behind another sign that somebody holds, and where that is. */
    val bend: Double = 0.0,
    val bendsAt: Double = 0.0,
) {
    /** All peaks. One that is flat is none, so the sign there has its gap. */
    val peaks: List<NavLinePeak>
        get() {
            val bent = NavLinePeak(bendsAt, bend)
            val beside = NavLinePeak(second).secondBeside(first, secondPart)?.secondBeside(bent, part = 1.0)
            return listOfNotNull(first, beside, bent).filter { it.deep > FLAT }
        }

    /** The peak at the open page, or at the finger. */
    val first: NavLinePeak
        get() =
            when (shape) {
                NavLineShape.SIDE -> NavLinePeak(along, deep + pulled, feet)
                NavLineShape.TOP -> peakAcross(along, pulled, feet, wide).copy(deep = deep + pulled)
            }

    /** How much larger the name is that the finger is at, from 0 to 1. */
    val large: Double get() = (pulled / SOLID_AT).coerceIn(0.0, 1.0)

    /** How much one sees of the ground with the names. Beside the page, the triangles go through. */
    val solid: Double
        get() =
            when {
                shape == NavLineShape.TOP -> 1.0
                isBeside -> maxOf(large, softly(all, 0.0, 0.4))
                else -> maxOf(large, softly(maxOf(out, all), 0.0, 0.4))
            }

    /** How much one sees of the names that stay, and of all projects. What was there before goes first. */
    val namesSeen: Double get() = namesStay * (1 - softly(all, 0.0, HALF_GONE))

    /** How much one sees of what comes with names that stay: their organizations, and what goes on there. */
    val namesStay: Double get() = softly(out, HALF_GONE, 1.0)
    val allSeen: Double get() = softly(all, HALF_GONE, 1.0)

    /** The names beside the signs are there as soon as the line has left them behind, and also for a finger. */
    val besideSeen: Double get() = if (out > 0 || pulled > 0) 1 - softly(all, 0.0, HALF_GONE) else 0.0

    /** Across the top, the signs go before their names come. */
    val acrossSeen: Double get() = 1 - softly(maxOf(out, all), 0.0, HALF_GONE)

    private companion object {
        const val HALF_GONE = 0.35

        /** So far the line has to be pulled that one sees nothing any more through the ground of the names. */
        const val SOLID_AT = 130.0

        /** With less than that, nobody sees a peak. */
        const val FLAT = 0.5
    }
}

/** What a sign stands for, and how much of the line is free before and behind its middle. */
internal enum class NavSignKind(
    val free: Double,
) {
    LOGO(20.0),
    PROJECT(16.0),

    /** Whoever has no room. */
    DOTS(12.0),

    /** One more project. */
    PLUS(13.0),
    PLACE(16.0),
}

/** So much is free around a ring: the line ends right at its edge. */
internal const val NAV_AROUND_RING = 20.0

/** From this width on, the line stands at the side. */
private const val WIDE_ENOUGH = 600.0

/** So far from the edge it stands there. A finger that begins closer to the edge means "Back" for Android. */
private const val FROM_SIDE = 44.0

/** So much room beside the line belongs to it. The peak needs 27 of that. */
internal const val NAV_BESIDE = 32.0

/** So far from the side the names begin, and so much room they have when they stay. */
internal const val NAMES = 84.0
private const val WITH_NAMES = 284.0

/** From this width on, the page has room beside the names. */
private const val WIDE_FOR_NAMES = 1000.0

/** So far from the side the list of all projects begins, and there the line stands then. */
internal const val NAV_ALL_FROM = 82.0
private const val WITH_ALL = 442.0

/** Two pages: the first one has at least so much room, and the second one is a card with some room around it. */
private const val LEAST_FIRST = 480.0
private const val LEAST_SECOND = 360.0
private const val WIDEST_SECOND = 560.0
internal const val NAV_AROUND_SECOND = 16.0

/** How high the head of a small screen is. The line is its lower edge. */
internal const val NAV_HEAD = 54.0

/** The list with all names there: its head, and the row with the places. */
internal const val LIST_HEAD = 60.0
internal const val LIST_PLACES = 64.0

/** So much is free in a list between whoever has no room on the line and everybody else. */
internal const val BETWEEN_ROWS = 12.0
