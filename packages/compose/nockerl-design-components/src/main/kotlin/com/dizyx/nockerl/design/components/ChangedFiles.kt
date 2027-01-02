package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable
import java.util.Locale
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/*
 * What has changed in some files, as numbers and words. How many lines, and a mountain for each file: the more has
 * changed in it, the higher it is. Whatever is being written right now is a peak at the end of the line. The web has
 * the same numbers, and the same table in its tests.
 */

/** What happened to a file in a [NockerlChanges] list. */
enum class NockerlChangedFileState {
    /** It did not exist before. */
    NEW,

    /** Its text has changed. */
    CHANGED,

    /** It is no longer there. */
    GONE,
}

/** A file that has changed in a project. */
@Immutable
data class NockerlChangedFile(
    /** Where it is, like `packages/compose/src/Line.kt`. */
    val path: String,
    /** Names the file, when the same [path] can be there twice, like in two repositories. Without it, that is the [path]. */
    val id: String? = null,
    /** Where it was before, when it has moved or has another name now. */
    val from: String? = null,
    /** How many lines are new in it. A picture has none. */
    val added: Int? = null,
    /** How many of the old lines are gone. */
    val removed: Int? = null,
    /** Whether it is a new one, or gone. */
    val state: NockerlChangedFileState = NockerlChangedFileState.CHANGED,
    /** Whether somebody writes it right now. Without any new or old lines yet, the row cannot be opened. */
    val isWriting: Boolean = false,
) {
    /** What identifies this file in `open` and `onOpen`. */
    internal val key: String get() = id ?: path
}

/** How many files and lines have changed in all. */
@Immutable
internal data class ChangedSum(
    val files: Int,
    val added: Int,
    val removed: Int,
)

internal fun sumOf(files: List<NockerlChangedFile>): ChangedSum =
    ChangedSum(
        files = files.size,
        added = files.sumOf { max(0, it.added ?: 0) },
        removed = files.sumOf { max(0, it.removed ?: 0) },
    )

/** "124 new lines, 31 old lines", for a screen reader. A zero is left out. */
internal fun linesSaid(
    added: Int,
    removed: Int,
): String =
    listOfNotNull(
        if (added > 0) countOf(added, "new line") else null,
        if (removed > 0) countOf(removed, "old line") else null,
    ).joinToString(", ")

/** "5 files changed, 222 new lines, 89 old lines", as one sentence for a screen reader. */
internal fun sumSaid(sum: ChangedSum): String {
    val head = "%,d %s".format(Locale.US, sum.files, if (sum.files == 1) "file changed" else "files changed")
    return listOfNotNull(head, linesSaid(sum.added, sum.removed).takeIf { it.isNotEmpty() }).joinToString(", ")
}

/** What a screen reader says about a row. Its folder comes after everything that is new about it. */
internal fun fileSaid(file: NockerlChangedFile): String {
    val at = file.path.lastIndexOf('/')
    val name = file.path.substring(at + 1)
    val folder = if (at > 0) file.path.substring(0, at) else null
    return listOfNotNull(
        name,
        "being written".takeIf { file.isWriting },
        "new file".takeIf { file.state == NockerlChangedFileState.NEW },
        "gone".takeIf { file.state == NockerlChangedFileState.GONE },
        linesSaid(file.added ?: 0, file.removed ?: 0).takeIf { it.isNotEmpty() },
        if (file.from != null) "it was ${file.from} before" else folder?.let { "in $it" },
    ).joinToString(", ")
}

internal data class ChangedMountain(
    val id: String,
    val x: Double,
    val high: Double,
)

/** Where the mountains and peaks of changed files stand, in dp. */
internal data class ChangesOnLine(
    /** What is done, the oldest at the left. */
    val done: List<ChangedMountain>,
    /** What is being written, at the end of the line. */
    val writing: List<ChangedMountain>,
    /** How far a peak goes to each side for each dp of its height. With several of them, all are steeper. */
    val slope: Double,
) {
    companion object {
        /** So far above the lower edge is the line, and so high is the drawing. */
        const val BASE = 78f
        const val HIGH = BASE + 2f
        private const val LEAST = 12.0
        private const val MORE = 62.0

        /** Whoever has changed only a few lines has no high mountain, also when there is no other one. */
        private const val FEW = 24.0

        /** Each mountain has at least so much of the line. When there are more, the oldest ones fall off. */
        private const val ROOM = 14.0

        /** What is being written has so much, and all of them together never more than this part of the line. */
        private const val WRITES = 70.0
        private const val PART = 0.6

        private fun linesOf(file: NockerlChangedFile): Int = max(0, file.added ?: 0) + max(0, file.removed ?: 0)

        /** [files] has the newest first, as an app gives them. */
        fun of(
            files: List<NockerlChangedFile>,
            width: Double,
        ): ChangesOnLine {
            val most = files.fold(FEW) { so, file -> max(so, linesOf(file).toDouble()) }

            fun newest(
                all: List<NockerlChangedFile>,
                room: Double,
            ): List<NockerlChangedFile> = all.take(max(0, floor(room / ROOM).toInt())).asReversed()

            fun placed(
                all: List<NockerlChangedFile>,
                middles: (FloatArray) -> FloatArray,
            ): List<ChangedMountain> {
                if (all.isEmpty()) return emptyList()
                val highs = FloatArray(all.size) { (LEAST + MORE * sqrt(linesOf(all[it]) / most)).toFloat() }
                val xs = middles(highs)
                return all.mapIndexed { i, file -> ChangedMountain(file.key, xs[i].toDouble(), highs[i].toDouble()) }
            }

            val writing = newest(files.filter { it.isWriting }, width * PART)
            val slot = if (writing.isNotEmpty()) min(WRITES, (width * PART) / writing.size) else 0.0
            val room = width - slot * writing.size
            val done = newest(files.filter { !it.isWriting }, room)
            return ChangesOnLine(
                done =
                    placed(done) { highs ->
                        MountainLine.middlesOf(
                            highs = highs,
                            wide = room.toFloat(),
                            slope = TasksOnLine.MOUNTAIN.toFloat(),
                            least = (room / done.size / 2).toFloat(),
                        )
                    },
                writing =
                    placed(writing) { highs ->
                        FloatArray(highs.size) { (room + slot * (it + 0.5)).toFloat() }
                    },
                slope = min(TasksOnLine.PEAK, (if (slot > 0.0) slot else WRITES) / 2.0 / (LEAST + MORE)),
            )
        }
    }
}
