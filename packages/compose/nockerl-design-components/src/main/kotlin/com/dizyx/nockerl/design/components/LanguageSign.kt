package com.dizyx.nockerl.design.components

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.dp
import java.util.concurrent.ConcurrentHashMap

/**
 * The sign of a language, for the head of a code box. The [language] is the one that somebody writes behind three
 * backticks, in any spelling. Without one, the ending of the [file] says it. A language that has no sign here gets none.
 */
internal fun languageSign(
    language: String?,
    file: String = "",
): ImageVector? {
    val (_, name) = languageNames(language, file)
    return name?.let { Drawn.getOrPut(it) { drawing(it) } }
}

/** The sign in front of the name of a file: the one of its language, or a sheet of paper. */
internal fun fileSign(path: String): ImageVector = languageSign(language = null, file = path) ?: SheetSign

/** What a language is called: as somebody has written it, and as it is called here, if it has a sign. */
internal fun languageNames(
    language: String?,
    file: String,
): Pair<String, String?> {
    val written = language?.let(::nockerlLanguageLabel) ?: file.ending()
    return written to ByName[written]
}

/** What stands behind the last dot of a file. "Dockerfile" has none, and says it by itself. */
private fun String.ending(): String =
    substring(lastIndexOfAny(charArrayOf('/', '\\')) + 1).substringAfterLast('.').lowercase()

/** Every spelling, and the language that it is. */
private val ByName: Map<String, String> =
    LanguagePaths.keys
        .flatMap { language ->
            val others = OtherLanguageNames[language]?.split(' ').orEmpty()
            (others + language).map { it to language }
        }.toMap()

/** The ones that somebody has seen already. */
private val Drawn = ConcurrentHashMap<String, ImageVector>()

private fun drawing(language: String): ImageVector =
    ImageVector
        .Builder(
            name = language,
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(LanguagePaths.getValue(language)).toNodes(),
            fill = SolidColor(Color.Black),
        ).build()
