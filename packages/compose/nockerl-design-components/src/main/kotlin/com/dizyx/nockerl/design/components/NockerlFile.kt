package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import java.util.Locale
import kotlin.math.floor

/** What has changed in a file. As long as there is nothing in it, that still loads. */
@Immutable
data class NockerlFileChange(
    /** All of its text from before. A new file has none. */
    val before: String? = null,
    /** All of its text as it is now, and what "Code" and "Copy" take. A file that is gone has none. */
    val after: String? = null,
    /** The lines, when somebody else has compared them already, as for a [NockerlDiff]. */
    val lines: List<NockerlDiffLine>? = null,
    /** Why nobody can show the change. It is a sentence: "This file is larger than 1 MB." */
    val why: String? = null,
)

/** A file for a [NockerlFileViewer]. */
@Immutable
data class NockerlFile(
    /** Its path, and the lines that somebody means in it. Code begins there, and they are marked. */
    val name: NockerlFileName,
    /** What is in it. Without it, the file still loads, unless its [change] has the text. */
    val content: NockerlFileContent? = null,
    /** What has changed in it. The window begins with that, and one can choose "Code" to see all of the file. */
    val change: NockerlFileChange? = null,
)

/** What is in a file, or why it can't be shown. */
@Immutable
sealed interface NockerlFileContent {
    /** A text. It is shown as code, in the colors of its language, or as a page to read. */
    @Immutable
    data class Text(
        val text: String,
        /**
         * The page that an app has made out of the text, like the one of a Markdown file. It takes its styles from
         * [nockerlProseStyle] with [NockerlProseDensity.PAGE]. Its room and its scrolling come from the window, and
         * somebody can still switch to the code.
         */
        val page: (@Composable () -> Unit)? = null,
    ) : NockerlFileContent

    /** A picture. How large it is stands in the place of its folder, as far as somebody knows it. */
    @Immutable
    data class Picture(
        /** How wide it is in pixels. */
        val width: Int? = null,
        /** How high it is in pixels. */
        val height: Int? = null,
        /** How large the file is. */
        val bytes: Long? = null,
        /** It is still on its way. A ring turns in its place until then. */
        val isLoading: Boolean = false,
        /**
         * The picture itself, as an `Image` with `ContentScale.Fit`, or in the same way with the part of a library that
         * loads it. It gets all of the room below the head.
         */
        val content: @Composable () -> Unit,
    ) : NockerlFileContent

    /** It is larger than what can be shown. */
    @Immutable
    data class Large(
        /** How large the file is. */
        val bytes: Long,
        /** How large it could be at most. */
        val most: Long,
    ) : NockerlFileContent

    /** Nobody can read it, like a font. */
    @Immutable
    data class Other(
        /** What it is, like "a font". */
        val what: String? = null,
    ) : NockerlFileContent

    /** It could not be loaded. */
    @Immutable
    data class Failed(
        /** One sentence about the reason. */
        val why: String? = null,
        /** Tries it again. Without it, there is no button for that. */
        val onRetry: (() -> Unit)? = null,
    ) : NockerlFileContent
}

/** "214 KB" or "1.5 MB". */
internal fun bytesSaid(bytes: Long): String {
    if (bytes < 1000) return if (bytes == 1L) "1 byte" else "$bytes bytes"
    var value = bytes.toDouble()
    var unit = -1

    // Half of one goes up, as on the web.
    fun shown() = if (value < 10) floor(value * 10 + 0.5) / 10 else floor(value + 0.5)
    while (shown() >= 1000 && unit < UNITS.lastIndex) {
        value /= 1000
        unit++
    }
    return "%s %s".format(Locale.US, "%.1f".format(Locale.US, shown()).removeSuffix(".0"), UNITS[unit])
}

private val UNITS = listOf("KB", "MB", "GB")

/** "2560 × 1600 · 214 KB", as far as somebody knows it. */
internal fun NockerlFileContent.Picture.said(): String? {
    val size = if (width == null || height == null || width <= 0 || height <= 0) null else "$width × $height"
    return listOfNotNull(size, bytes?.let(::bytesSaid)).joinToString(" · ").takeIf { it.isNotEmpty() }
}

/** What a file will look like. */
internal enum class FileLook { PAGE, CODE, PICTURE }

/** The same, as far as its name says it. A page has no lines, so with one behind its name it opens as code. */
internal val NockerlFileName.look: FileLook
    get() =
        when (path.substringAfterLast('.', missingDelimiterValue = "").lowercase()) {
            "png", "jpg", "jpeg", "gif", "webp", "avif", "heic", "svg", "ico" -> FileLook.PICTURE
            "md", "mdx", "markdown" -> if (line == null) FileLook.PAGE else FileLook.CODE
            else -> FileLook.CODE
        }

/** What there is to see of a file. */
@Immutable
internal data class FileSights(
    /** What one can choose from, in the order in which it stands there. */
    val views: List<FileView>,
    /** What is there at first. */
    val first: FileView?,
    /** Its text as it is now. */
    val text: String?,
    /** What has changed in it, when there is anything to see of that. */
    val change: NockerlFileChange?,
    /** Why nobody can see that. */
    val why: String?,
    val isNew: Boolean,
    /** Something of it is still missing. */
    val waits: Boolean,
)

internal fun sightsOf(file: NockerlFile): FileSights {
    val content = file.content
    val change = file.change
    val before = change?.before
    val after = change?.after
    val lines = change?.lines
    val why = change?.why
    val was = before != null
    val hasAfter = after != null
    val isGone = was && !hasAfter && lines == null
    val isNew = hasAfter && !was && lines == null
    val written = content as? NockerlFileContent.Text
    val text = if (isGone) null else after ?: written?.text
    val isThere = lines != null || was || hasAfter
    // Everything in a new file would be green.
    val isShown = isThere && !isNew && (lines != null || before != after)
    // A picture, for example, says more than the reason why nobody can compare it.
    val says = if (!isThere && (content == null || written != null)) why else null
    val hasPage = written?.page != null || content is NockerlFileContent.Picture
    val ways =
        if (!text.isNullOrBlank()) {
            if (hasPage) listOf(FileView.PREVIEW, FileView.CODE) else listOf(FileView.CODE)
        } else {
            emptyList()
        }
    val views = if (isShown || says != null) listOf(FileView.CHANGE) + ways else ways
    return FileSights(
        views = views,
        // Only the code has lines, so a name with one behind it opens with that.
        first = if (file.name.line != null && ways.isNotEmpty()) FileView.CODE else views.firstOrNull(),
        text = text,
        change = if (isShown) NockerlFileChange(before = before, after = after, lines = lines) else null,
        why = says,
        isNew = isNew,
        waits = if (change != null) !isThere && why == null else content == null,
    )
}

/** What it looks like while it loads. What has changed in it comes first, and those are lines of code, also in a page. */
internal val NockerlFile.waitsAs: FileLook
    get() = if (change != null && name.look == FileLook.PAGE) FileLook.CODE else name.look

/** Whether the text is there at once. A longer one waits until its window stands still. */
internal fun String.isShort(): Boolean {
    var lines = 0
    var at = indexOf('\n')
    while (at >= 0 && lines <= SHORT) {
        lines++
        at = indexOf('\n', at + 1)
    }
    return lines <= SHORT
}

private const val SHORT = 200
