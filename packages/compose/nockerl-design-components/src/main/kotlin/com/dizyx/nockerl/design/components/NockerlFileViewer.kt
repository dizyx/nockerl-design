package com.dizyx.nockerl.design.components

import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.activity.compose.PredictiveBackHandler
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.union
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.layout.positionOnScreen
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Elevation
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha
import kotlinx.coroutines.CancellationException

/**
 * **The window in which a file opens.** It grows out of the name of the file in a text, or out of its row in a list, and
 * goes back into it. It shows what has changed in the file, a page to read, code, or a picture. For everything else it
 * says in a few words why there is nothing to see. What it shows comes from the app, because only that can load a file.
 *
 * With less than 600 dp it takes all of the screen. Its arrow leads back there, and so does pulling it down at its head.
 * With more room, one sees the app around it, and a tap beside it closes it too.
 *
 * @param file the file that is open, or `null` while it is closed. As long as it has no `content`, it still loads. With
 *   a `change`, the window begins with what has changed.
 * @param onDismiss called when somebody closes it.
 * @param from what the window grows out of. Without it, the window comes and goes where it stands.
 */
@Composable
fun NockerlFileViewer(
    file: NockerlFile?,
    onDismiss: () -> Unit,
    from: NockerlPlace? = null,
) {
    // It is still there while it goes back into the name.
    var last by remember { mutableStateOf<OpenFile?>(null) }
    val now = last.next(file, from)
    SideEffect { last = now }
    if (now == null) return
    val isLight = LocalNockerlColors.current.cardAlt.luminance() > 0.5f
    key(now.times) {
        AboveTheApp(onDismiss, isLight, isLive = now.isOpen) { FileStage(now, onDismiss) { last = null } }
    }
}

/** What the window shows, also when the app has let go of it. */
@Immutable
private data class OpenFile(
    val file: NockerlFile,
    val from: NockerlPlace?,
    val isOpen: Boolean = true,
    val times: Int = 0,
)

private fun OpenFile?.next(
    file: NockerlFile?,
    from: NockerlPlace?,
): OpenFile? {
    if (file == null) return this?.copy(isOpen = false)
    if (this == null) return OpenFile(file, from)
    // One that opens out of another name, while this one still goes back, is a new window.
    val isNew = !isOpen && (from !== this.from || file.name.path != this.file.name.path)
    return OpenFile(file, from, times = if (isNew) times + 1 else times)
}

/** @param onGone called when it is back in the name. */
@Composable
private fun FileStage(
    open: OpenFile,
    onDismiss: () -> Unit,
    onGone: () -> Unit,
) {
    // After the phone was turned or unfolded, it stands there at once.
    var wasThere by rememberSaveable { mutableStateOf(false) }
    val motion = remember { FileMotion(isThere = wasThere) }
    SideEffect { wasThere = true }
    val gone by rememberUpdatedState(onGone)
    val dismiss by rememberUpdatedState(onDismiss)
    LaunchedEffect(motion) { motion.live { if (motion.isGoingBack) gone() } }
    LaunchedEffect(open.from) {
        // A name in the page leads on in the same window. That still goes back into the first one.
        if (open.from?.isIn(motion.stage) != true) motion.from = open.from
    }
    LaunchedEffect(open.isOpen) { if (!open.isOpen || !motion.isUp) motion.settle(open.isOpen) }
    FollowsBack(motion, open.isOpen) { dismiss() }

    val path = open.file.name.path
    val haptic = LocalHapticFeedback.current
    BoxWithConstraints(
        modifier =
            Modifier
                .fillMaxSize()
                .onGloballyPositioned {
                    motion.origin = it.positionOnScreen()
                    motion.stage = it
                }.semantics { paneTitle = FileWords(path).said }
                .onKeyEvent { event ->
                    val closes = event.key == Key.Escape
                    if (closes && event.type == KeyEventType.KeyDown) dismiss()
                    closes
                }.pointerInput(motion) {
                    pullsDown(
                        motion = motion,
                        onFar = { haptic.performHapticFeedback(HapticFeedbackType.GestureThresholdActivate) },
                        onDismiss = { dismiss() },
                    )
                },
    ) {
        val isWide = maxWidth >= WIDE_WINDOW.dp
        val system = systemEdges()
        val dp = LocalDensity.current.density.toDouble()
        val room = Extent(constraints.maxWidth.toDouble(), constraints.maxHeight.toDouble())
        motion.stands = WindowStands(placeIn(room, system, dp), !isWide, if (isWide) 0.0 else system.top, dp)

        val scrim = LocalNockerlColors.current.scrim
        Box(
            Modifier
                .fillMaxSize()
                .drawBehind { drawRect(scrim, alpha = motion.look().dark.toFloat()) }
                .pointerInput(motion) { detectTapGestures { dismiss() } },
        )
        FileWindow(open.file, motion, isWide, bar = if (isWide) 0.0 else system.bottom) { dismiss() }
    }
}

/** The bars of the system, and what the camera takes. */
@Composable
private fun systemEdges(): SystemEdges {
    val (density, direction) = LocalDensity.current to LocalLayoutDirection.current
    return WindowInsets.systemBars.union(WindowInsets.displayCutout).run {
        SystemEdges(
            left = getLeft(density, direction).toDouble(),
            top = getTop(density).toDouble(),
            right = getRight(density, direction).toDouble(),
            bottom = getBottom(density).toDouble(),
        )
    }
}

/** The way back of the system shows on its way what it does. */
@Composable
private fun FollowsBack(
    motion: FileMotion,
    isOpen: Boolean,
    onDismiss: () -> Unit,
) {
    if (LocalOnBackPressedDispatcherOwner.current == null) return
    PredictiveBackHandler(isOpen) { progress ->
        try {
            progress.collect { motion.peek(it.progress) }
        } catch (stopped: CancellationException) {
            motion.letGo()
            throw stopped
        }
        // It comes back by itself when the app leaves it open.
        motion.letGo()
        onDismiss()
    }
}

/**
 * The window itself. What is in it has its last size all the way, and is only cut off. So nothing there is measured again
 * while it grows.
 *
 * @param bar what the system takes at the lower edge, in pixels.
 */
@Composable
private fun FileWindow(
    file: NockerlFile,
    motion: FileMotion,
    isWide: Boolean,
    bar: Double,
    onDismiss: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val content = file.content
    val sights = remember(file) { sightsOf(file) }
    // It stays as long as the window is open, also for the next file.
    var chosen by rememberSaveable { mutableStateOf<FileView?>(null) }
    val view = chosen?.takeIf { it in sights.views } ?: sights.first
    val photo =
        if (!sights.waits && content is NockerlFileContent.Picture && (view == null || view == FileView.PREVIEW)) {
            content
        } else {
            null
        }
    val look =
        when {
            sights.waits -> file.waitsAs
            photo != null -> FileLook.PICTURE
            view == FileView.PREVIEW -> FileLook.PAGE
            else -> FileLook.CODE
        }
    val areShort = listOfNotNull(sights.text, sights.change?.before).all { it.isShort() }
    val shows =
        when {
            sights.waits -> if (look == FileLook.PICTURE) FileShows.PICTURE else FileShows.WAITS
            photo != null -> FileShows.PICTURE
            view == null -> FileShows.NOTHING
            motion.isThere || areShort -> FileShows.TEXT
            else -> FileShows.LATER
        }
    val compares = sights.change != null && (motion.isThere || areShort)
    val diff =
        remember(compares, sights.change) {
            val change = if (compares) sights.change else null
            when {
                change == null -> null
                change.lines != null -> DiffText.of(change.lines)
                else -> DiffText.of(change.before.orEmpty(), change.after.orEmpty())
            }
        }
    val counts = if (diff != null && diff.isCompared) LineSum(diff.added, diff.removed) else null
    // A file that is gone still has its old text.
    val copies =
        when {
            sights.text != null -> sights.text.takeIf { it.isNotBlank() }
            sights.change?.before != null -> sights.change.before
            sights.change?.lines != null ->
                sights.change.lines
                    .filter { it.kind != NockerlDiffKind.REMOVED }
                    .joinToString("\n") { it.text }
            else -> null
        }
    val isDark = look != FileLook.PAGE && shows != FileShows.NOTHING && !(view == FileView.CHANGE && sights.why != null)
    val isPage = look == FileLook.PAGE
    var isScrolled by remember(file.name.path) { mutableStateOf(false) }
    val (clock, below) =
        with(LocalDensity.current) { listOf(motion.stands.clock, bar).map { it.toFloat().toDp() } }
    Box(
        Modifier
            .fillMaxSize()
            .graphicsLayer {
                val look = motion.look()
                val middle = look.box.run { Offset((x + width / 2).toFloat(), (y + height / 2).toFloat()) }
                transformOrigin = TransformOrigin(middle.x / size.width, middle.y / size.height)
                scaleX = look.scale.toFloat()
                scaleY = look.scale.toFloat()
                alpha = look.seen.toFloat()
            }.drawWithContent { drawWindow(motion.look(), isWide, colors) },
    ) {
        Column(
            Modifier
                .insideOf(motion, isWide)
                // What somebody touches here doesn't go to the app behind it.
                .pointerInput(Unit) {}
                .padding(top = clock),
        ) {
            FileHead(
                path = file.name.path,
                facts = photo?.said(),
                counts = counts,
                isNew = sights.isNew,
                isWide = isWide,
                views = if (sights.waits) emptyList() else sights.views,
                view = view,
                onView = { chosen = it },
                copyText = copies?.let { { it } },
                onDismiss = onDismiss,
                modifier =
                    Modifier
                        .onSizeChanged { motion.headEnds = motion.stands.clock.toFloat() + it.height }
                        .asWideAs(motion)
                        .graphicsLayer { alpha = motion.look().head.toFloat() },
            )
            OnSolid {
                FilePage(
                    seen =
                        remember(file, sights, diff, copies, shows, view) {
                            FileSeen(file, sights, diff, copies, shows, view ?: FileView.CODE)
                        },
                    isWide = isWide,
                    below = below,
                    motion = motion,
                    onScrolled = { isScrolled = it },
                    modifier =
                        Modifier
                            .weight(1f)
                            .graphicsLayer { alpha = motion.look().page.toFloat() }
                            .onGround(isDark = isDark, isPage && isScrolled, isWide),
                )
            }
        }
    }
}

/**
 * Code and pictures stand on a darker ground, from one side to the other. With much room, only that has a line below the
 * head, and a page as soon as it has left its beginning.
 */
@Composable
private fun Modifier.onGround(
    isDark: Boolean,
    isScrolled: Boolean,
    isWide: Boolean,
): Modifier {
    val colors = LocalNockerlColors.current
    val dark = animateFloatAsState(if (isDark) 1f else 0f, tween(DARKENS, easing = NockerlMotionEasing.standard))
    val line =
        animateFloatAsState(if (isDark || isScrolled) 1f else 0f, tween(DARKENS, easing = NockerlMotionEasing.standard))
    return drawWithContent {
        drawRect(colors.canvasAlt, alpha = dark.value)
        drawContent()
        if (isWide) drawRect(colors.cardHairline, size = Size(size.width, EDGE.toPx()), alpha = line.value)
    }
}

/** Its buttons stay at its edge while the window grows. */
private fun Modifier.asWideAs(motion: FileMotion): Modifier =
    layout { measurable, constraints ->
        val narrower = motion.run { stands.place.width - look().box.width }
        val wide = (constraints.maxWidth - narrower).toInt().coerceAtLeast(0)
        val head = measurable.measure(constraints.copy(minWidth = wide, maxWidth = wide))
        layout(constraints.maxWidth, head.height) { head.place(0, 0) }
    }

/** Beside the line around the window, so that this one is as light around code as around a page. */
private fun Modifier.insideOf(
    motion: FileMotion,
    isWide: Boolean,
): Modifier =
    layout { measurable, constraints ->
        val line = if (isWide) EDGE.roundToPx() else 0
        val last = motion.stands.place.sizeInside(line)
        val inside = measurable.measure(Constraints.fixed(last.width.toInt(), last.height.toInt()))
        layout(constraints.maxWidth, constraints.maxHeight) {
            inside.placeWithLayer(0, 0) {
                val look = motion.look()
                // A whole one has room for the clock at its top. The name out of which it grows has none.
                val up = motion.stands.clock * (1 - look.part)
                translationX = (look.box.x + line).toFloat()
                translationY = (look.box.y + line - up).toFloat()
                clip = true
                val area = Rect(Offset(0f, up.toFloat()), look.box.sizeInside(line))
                shape = Cut(RoundRect(area, CornerRadius(maxOf(0f, look.round.toFloat() - line))))
            }
        }
    }

/** Without a line of so many pixels at every side. */
private fun Frame.sizeInside(line: Int) =
    Size(maxOf(0f, width.toFloat() - 2 * line), maxOf(0f, height.toFloat() - 2 * line))

/** Its shadow, its ground and the lines around it, in the size that it has in this moment. */
private fun ContentDrawScope.drawWindow(
    look: WindowLook,
    isWide: Boolean,
    colors: NockerlColors,
) {
    val at = look.box.run { Offset(x.toFloat(), y.toFloat()) }
    val size = look.box.run { Size(width.toFloat(), height.toFloat()) }
    val round = CornerRadius(look.round.toFloat())
    val seen = look.ground.toFloat()
    if (isWide) {
        val shadow = colors.shadowTint.copy(alpha = NockerlShadowTintAlpha.sheet * seen)
        drawRoundRect(shadow, at + Offset(0f, Elevation.sheet.toPx()), size, round)
    }
    val (top, bottom) = colors.run { if (isWide) cardSurface2 to cardSurface1 else cardAlt to canvasAlt }
    drawRoundRect(Brush.verticalGradient(listOf(top, bottom), at.y, at.y + size.height), at, size, round, seen)
    if (isWide) drawAround(at, size, round, colors.cardHairline, EDGE.toPx(), seen)
    drawContent()
    drawAround(at, size, round, colors.accentPrimary, NockerlFloatingBorderWidth.toPx(), look.edge.toFloat())
}

/** A line along the inside of a box. */
private fun DrawScope.drawAround(
    at: Offset,
    size: Size,
    round: CornerRadius,
    color: Color,
    thick: Float,
    seen: Float,
) {
    if (seen == 0f) return
    val inner = Size(size.width - thick, size.height - thick)
    val corner = CornerRadius(maxOf(0f, round.x - thick / 2))
    drawRoundRect(color, at + Offset(thick / 2, thick / 2), inner, corner, Stroke(thick), seen)
}

private const val DARKENS = 170
