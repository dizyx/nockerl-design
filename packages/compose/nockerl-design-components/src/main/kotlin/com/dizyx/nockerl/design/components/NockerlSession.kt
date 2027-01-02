package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.vector.ImageVector
import kotlin.math.roundToInt

/** How a session is doing. It is never two of these at once. */
enum class NockerlSessionState(
    /** What a screen reader says. */
    internal val said: String?,
    /** The drawing. A ring and a dot are none. */
    internal val sign: ImageVector? = null,
) {
    /** It waits for an answer. A yellow hand. */
    ASKS("waits for an answer", HandSign),

    /** Something went wrong. A red x. */
    FAILED("failed", CrossSign),

    /** It works right now. A thin ring that turns. */
    WORKS("works"),

    /** It has said something that nobody has read yet. A cyan dot. */
    NEW("something new"),

    /** Nothing goes on there. A gray dot. */
    RESTS(null),
}

/** One session of a project, for a [NockerlSessionChip] and a [NockerlSessionChipsBar]. */
@Immutable
data class NockerlSession(
    /** Its own name for the app. No other session of the project has the same one. */
    val id: String,
    /** What it is called: "Builder 2". */
    val name: String,
    val state: NockerlSessionState = NockerlSessionState.RESTS,
    /** How full its context is, from 0 to 1. Without it, the line below the name stays empty. */
    val context: Float? = null,
    /** How many subagents run for it. */
    val subagents: Int = 0,
    /** Which model answers there, and whose budget that uses. */
    val runsOn: NockerlRunsOn? = null,
    /**
     * The `id` of a panel row marked with [nockerlPanelRow] that this session came out of. When the session arrives in
     * the same update in which the panel closes, that row flies into this session's chip. May stay on the session
     * afterwards; it counts only in the moment the session arrives.
     */
    val from: String? = null,
    /**
     * The program that runs the session. Its logo is the sign of the session then: a ring turns around it while the
     * session works, a dot at its corner says that something is new, and the yellow hand and the red x take its place.
     */
    val harness: NockerlHarness? = null,
) {
    /** "Builder 1, Large, works, 2 subagents, context 72 percent full". */
    internal val said: String
        get() =
            listOfNotNull(
                name,
                harness?.name?.takeIf { it.isNotBlank() },
                state.said,
                if (subagents == 1) "1 subagent" else "$subagents subagents".takeIf { subagents > 0 },
                context?.let { "context ${(it.coerceIn(0f, 1f) * 100).roundToInt()} percent full" },
            ).joinToString()
}

/** The program that runs a [NockerlSession]. Its logo stands in front of the name of the session. */
@Immutable
data class NockerlHarness(
    /** What the program is called: "Large". A screen reader says it after the name of the session. */
    val name: String,
    /** Its logo, kept in its own colors. A screen reader does not read it. */
    val logo: ImageVector,
)

/** What a [NockerlSession] runs on. It stands in the lower edge of a [NockerlSessionChipsBar]. */
@Immutable
data class NockerlRunsOn(
    /** What answers: "Large 2.1". */
    val model: String,
    /** Whose budget it uses: "Personal 2". A model on a machine of one's own has none. */
    val account: String? = null,
    /** A sign for where it runs, like a cloud. */
    val icon: ImageVector? = null,
    /** How much of that budget is left, from 0 to 1. Without it, nobody knows. */
    val left: Float? = null,
    /** When the budget begins anew, ready to read: "7 AM". */
    val until: String? = null,
) {
    /** From here on somebody should know it. */
    internal val isLow: Boolean get() = left != null && left <= LOW
    internal val isEmpty: Boolean get() = left != null && left <= 0f

    /** "12% left", or "empty until 7 AM". */
    internal val warning: String?
        get() =
            when {
                isEmpty -> if (until == null) "empty" else "empty until $until"
                // Whatever is left is never nothing.
                isLow -> "${((left ?: 0f) * 100).roundToInt().coerceAtLeast(1)}% left"
                else -> null
            }

    private companion object {
        const val LOW = 0.15f
    }
}

/** Something that belongs to a whole project, like its tasks or its files. */
@Immutable
data class NockerlTool(
    /** Its own name for the app. */
    val id: String,
    /** What it is called: "Tasks". Where there is little room, one only sees its [icon]. */
    val label: String,
    val icon: ImageVector,
    /** A number behind its name, like how many tasks are open. */
    val count: Int = 0,
    /** It says what the project is. A tap on the name of the project opens it, and it has no sign in the pill. There is one of them at most. */
    val isAbout: Boolean = false,
) {
    internal val said: String get() = if (count > 0) "$label, $count" else label
}
