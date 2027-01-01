package com.dizyx.nockerl.design.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.role
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.delay

/** What is seen of a file. [WAITS] is for its text, and with [LATER] nothing is seen of it yet. */
internal enum class FileShows { TEXT, PICTURE, NOTHING, WAITS, LATER }

/** What one sees of which file. It can be its change, a page to read, or its code. */
@Immutable
internal class FileSeen(
    val file: NockerlFile,
    val sights: FileSights,
    val diff: DiffText?,
    val copies: String?,
    val shows: FileShows,
    val view: FileView,
) {
    /** The same one keeps its place, also when a session has written something else into it meanwhile. */
    val key: String get() = "$shows ${file.name.path}"
}

/**
 * What stands in the window for a file, below its head: its code, a picture, a few words about why nothing can be shown,
 * or gray lines while it still loads. One of them goes when another one comes.
 *
 * @param isWide whether the button that copies stands in the head.
 * @param below what the bar of the system takes at the lower edge.
 * @param onScrolled called when a page to read has left its beginning, or is back there.
 */
@Composable
internal fun FilePage(
    seen: FileSeen,
    isWide: Boolean,
    below: Dp,
    motion: FileMotion,
    onScrolled: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    val places = rememberSaveableStateHolder()
    AnimatedContent(
        targetState = seen,
        modifier = modifier.fillMaxSize(),
        transitionSpec = { fadeIn(fades(comes = true)) togetherWith fadeOut(fades(comes = false)) using null },
        contentKey = { it.key },
        label = "nockerlFile",
    ) { now ->
        val (path, content) = now.file.run { name.path to content }
        val name = remember(path) { FileWords(path).name }
        val middle = Modifier.fillMaxSize().padding(bottom = below).inTheMiddle(motion)
        places.SaveableStateProvider(now.key) {
            when (now.shows) {
                FileShows.TEXT -> {
                    FileViews(now.view) { view, keys ->
                        when (view) {
                            FileView.CHANGE ->
                                if (now.sights.why != null) {
                                    Box(
                                        middle,
                                        Alignment.Center,
                                    ) { Nothing(path, content = null, why = now.sights.why) }
                                } else if (now.diff != null) {
                                    Change(now.diff, path, isWide, below, now.copies, keys)
                                }
                            FileView.CODE -> {
                                val text = now.sights.text
                                if (text != null) Code(now.file.name, name, text, isWide, below, keys)
                            }
                            FileView.PREVIEW ->
                                if (content is NockerlFileContent.Picture) {
                                    Picture(name, content, middle)
                                } else {
                                    val page = (content as? NockerlFileContent.Text)?.page
                                    PageToRead(name, isWide, below, motion, keys, onScrolled) { page?.invoke() }
                                }
                        }
                    }
                }
                FileShows.PICTURE ->
                    Picture(name, if (now.sights.waits) null else content as? NockerlFileContent.Picture, middle)
                FileShows.NOTHING -> Box(middle, Alignment.Center) { Nothing(path, content) }
                FileShows.WAITS -> Lines(name, isPage = now.file.waitsAs == FileLook.PAGE, isWide, motion)
                FileShows.LATER -> Unit
            }
        }
    }
}

/** Keeps something in the middle of the window all the way, and not only when that stands there. */
internal fun Modifier.inTheMiddle(
    motion: FileMotion,
    isAcross: Boolean = false,
): Modifier =
    graphicsLayer {
        val (box, place) = motion.run { look().box to stands.place }
        translationX = ((box.width - place.width) / 2).toFloat()
        if (!isAcross) translationY = ((box.height - place.height) / 2).toFloat()
    }

/** How something fades in, or out. */
internal fun fades(comes: Boolean) =
    tween<Float>(if (comes) PAGE_COMES else PAGE_GOES, easing = NockerlMotionEasing.standard)

@Composable
private fun Code(
    about: NockerlFileName,
    name: String,
    text: String,
    isWide: Boolean,
    below: Dp,
    keys: FocusRequester,
) {
    val lines = rememberCodeLines(text, filename = name)
    // No more than the file has. Somebody can write any number behind its name.
    val marked =
        remember(about, lines) {
            val first = about.line ?: return@remember emptySet()
            (first..minOf(about.lastLine ?: first, maxOf(first, lines.size))).map { it - 1 }.toSet()
        }
    WordsToMark {
        // In a wide window, the line of the head lies on its first pixel.
        val top = Modifier.padding(top = if (isWide) EDGE else 0.dp)
        CodePage(lines, name, firstNumber = 1, marked, copyText = { text }.takeIf { !isWide }, keys, top, below)
    }
}

@Composable
private fun Change(
    diff: DiffText,
    path: String,
    isWide: Boolean,
    below: Dp,
    copies: String?,
    keys: FocusRequester,
) = WordsToMark {
    // In a wide window, the line of the head lies on its first pixel.
    val top = Modifier.padding(top = if (isWide) EDGE else 0.dp)
    DiffPage(
        text = diff,
        path = path,
        wantsHalves = false,
        context = 3,
        hasNumbers = true,
        wrap = !isWide,
        copyText = copies?.let { { it } }.takeIf { !isWide },
        keys = keys,
        modifier = top,
        below = below,
    )
}

/** The picture, and a ring as long as it is on its way. */
@Composable
private fun Picture(
    name: String,
    picture: NockerlFileContent.Picture?,
    modifier: Modifier,
) = Box(modifier, contentAlignment = Alignment.Center) {
    val isLoading = picture == null || picture.isLoading
    if (isLoading) Late { NockerlSpinner(contentDescription = "Loading $name", track = true) }
    if (picture == null) return@Box
    // One that is here already comes with the page.
    val comes = remember { Animatable(if (isLoading) 0f else 1f) }
    LaunchedEffect(isLoading) { if (isLoading) comes.snapTo(0f) else comes.animateTo(1f, fades(comes = true)) }
    Box(
        modifier =
            Modifier
                .fillMaxSize()
                .graphicsLayer { alpha = comes.value }
                .clearAndSetSemantics {
                    contentDescription = name
                    role = Role.Image
                },
        contentAlignment = Alignment.Center,
    ) { picture.content() }
}

/** Why there is nothing to see. With [why], somebody would like to see what has changed. */
@Composable
private fun Nothing(
    path: String,
    content: NockerlFileContent?,
    why: String? = null,
) {
    val sheet = Modifier.padding(Space.space5).widthIn(max = 352.dp)
    if (why != null) {
        NockerlEmptyState(
            icon = OtherSheetSign,
            title = "Nothing to compare",
            modifier = sheet,
            description = why,
        ) { Buttons(path) }
        return
    }
    when (content) {
        is NockerlFileContent.Large ->
            NockerlEmptyState(
                icon = LargeSheetSign,
                title = "Too large to show",
                modifier = sheet,
                description = "It has ${bytesSaid(content.bytes)}. Up to ${bytesSaid(content.most)} can be shown here.",
            ) { Buttons(path) }
        is NockerlFileContent.Other ->
            NockerlEmptyState(
                icon = OtherSheetSign,
                title = "Nothing to read",
                modifier = sheet,
                description = content.what?.let { "This file is $it." } ?: "There is no text in this file.",
            ) { Buttons(path) }
        is NockerlFileContent.Failed ->
            NockerlEmptyState(
                icon = FailedSheetSign,
                title = "It can't be opened",
                modifier = sheet,
                description = content.why,
                tone = NockerlInsetIconTone.ERROR,
            ) { Buttons(path, content.onRetry) }
        else -> NockerlEmptyState(EmptySheetSign, "Nothing in it", sheet)
    }
}

/** "Copy its path" says for a moment that it has done so. */
@Composable
private fun Buttons(
    path: String,
    onRetry: (() -> Unit)? = null,
) = InRows(RowsLayout(gap = Space.space2, betweenRows = 0.dp, side = Alignment.CenterHorizontally)) {
    if (onRetry != null) {
        NockerlButton("Try again", onRetry, variant = NockerlButtonVariant.SECONDARY, size = NockerlButtonSize.SM)
    }
    val copying = rememberCopying()
    NockerlButton(
        text = copying.news ?: "Copy its path",
        onClick = { copying.take(path) },
        variant = NockerlButtonVariant.SECONDARY,
        size = NockerlButtonSize.SM,
    )
}

/** Most files are there before anybody sees that they load. */
@Composable
private fun Late(content: @Composable () -> Unit) {
    val comes = remember { Animatable(0f) }
    LaunchedEffect(comes) {
        delay(LATE)
        comes.animateTo(1f, fades(comes = true))
    }
    Box(Modifier.graphicsLayer { alpha = comes.value }) { content() }
}

/** Gray lines, in the shape of what comes. A page begins with a heading, and code has free room for its numbers. */
@Composable
private fun Lines(
    name: String,
    isPage: Boolean,
    isWide: Boolean,
    motion: FileMotion,
) = Late {
    val room =
        when {
            !isPage -> Modifier.padding(start = Space.space12, top = 14.dp, end = Space.space3)
            isWide -> Modifier.padding(top = Space.space8).widthIn(max = PAGE_WIDTH)
            else -> Modifier.padding(start = Space.space5, top = Space.space8, end = Space.space5)
        }
    val inTheMiddle = if (isPage) Modifier.inTheMiddle(motion, isAcross = true) else Modifier
    Box(inTheMiddle.fillMaxWidth(), Alignment.TopCenter) {
        Column(
            modifier =
                room.fillMaxWidth().clearAndSetSemantics {
                    contentDescription = "Loading $name"
                    liveRegion = LiveRegionMode.Polite
                },
            verticalArrangement = Arrangement.spacedBy(if (isPage) Space.space4 else 11.dp),
        ) {
            for ((wide, other) in if (isPage) GrayPage else GrayCode) {
                val high = if (isPage) other.dp else 11.dp
                when {
                    wide == 0 -> Spacer(Modifier.height(if (isPage) 0.dp else high))
                    isPage -> GrayLine(Modifier.fillMaxWidth(wide / 100f), high)
                    else -> GrayLine(Modifier.padding(start = Space.space8 * other).size(LETTER * wide, high), high)
                }
            }
        }
    }
}

/** How wide the gray lines of code are, in letters, and how far they are set in. Nothing stands in an empty one. */
private val GrayCode =
    listOf(34 to 0, 38 to 1, 52 to 1, 30 to 1, 3 to 0, 0 to 0, 28 to 0, 46 to 1) +
        listOf(41 to 2, 26 to 2, 14 to 1, 3 to 0, 0 to 0, 36 to 0, 24 to 1, 3 to 0)

/** The same for a page: in percent, and how high they are. */
private val GrayPage =
    listOf(52 to 28, 0 to 0, 100 to 12, 96 to 12, 58 to 12, 0 to 0, 0 to 0) +
        listOf(34 to 20, 0 to 0, 98 to 12, 100 to 12, 94 to 12, 42 to 12)

/** A letter of the code. */
private val LETTER = 8.6.dp

/** What goes needs so long to be gone, and what comes a little longer. */
private const val PAGE_GOES = 170
private const val PAGE_COMES = 240

/** After so many milliseconds, one sees that something loads. */
private const val LATE = 300L
