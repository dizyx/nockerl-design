package com.dizyx.nockerl.design.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.isSpecified
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.constrainWidth
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import kotlin.math.roundToInt

/**
 * A **picture** in a formatted text: each of its points is one dp, never wider than the words may be, and capped at
 * [NockerlProseStyle.pictureHeightShare] of the app's own window height (70 % in `COMPACT` and `COMFORTABLE`, no limit
 * in `PAGE`), in its own proportions. As long as its size is not known, it is 180dp high. It stands in the middle, and
 * does not make a message wider than its words and its picture need.
 *
 * A tap opens it in [NockerlPhotoViewer] out of its place, and "Back" closes it. An app that shows several pictures in
 * one text can pass [onOpen], [places] and [id] so somebody can go from one to the next.
 *
 * @param painter what is drawn.
 * @param contentDescription what it shows, for a screen reader. Blank falls back to "Picture".
 * @param modifier outer modifier.
 * @param style the style of the text around it, for its corners and window height limit.
 * @param onOpen called on tap instead of opening a viewer of its own, for a text with several pictures.
 * @param places where the picture stands, for an app's own [NockerlPhotoViewer] together with [onOpen] and [id].
 * @param id the id of this picture in [places].
 */
@Composable
fun NockerlProsePicture(
    painter: Painter,
    contentDescription: String,
    modifier: Modifier = Modifier,
    style: NockerlProseStyle = nockerlProseStyle(),
    onOpen: (() -> Unit)? = null,
    places: NockerlPhotoPlaces? = null,
    id: String = "",
) {
    val said = contentDescription.ifBlank { "Picture" }
    val points = painter.intrinsicSize
    val hasSize = points.isSpecified && points.minDimension > 0f
    val windowHeight = LocalWindowInfo.current.containerSize.height
    val maxHeightShare = style.pictureHeightShare
    val userBubble = LocalUserBubbleWidth.current
    val ownsViewer = onOpen == null
    val activePlaces = places ?: if (ownsViewer) rememberNockerlPhotoPlaces() else null
    val activeId = id.ifEmpty { SELF_ID }
    var isOpen by rememberSaveable { mutableStateOf(false) }
    if (ownsViewer) StaysInItsList(isNeeded = isOpen)

    val canOpen = hasSize
    val touches = remember { MutableInteractionSource() }
    val isFocused by touches.collectIsFocusedAsState()
    val focusColor = LocalNockerlColors.current.accentPrimary
    val placeModifier = if (activePlaces != null) Modifier.nockerlPhotoPlace(activePlaces, activeId) else Modifier

    Layout(
        modifier = modifier,
        measurePolicy =
            remember(points, windowHeight, maxHeightShare, userBubble) {
                ProsePicturePolicy(points, windowHeight, maxHeightShare, userBubble)
            },
        content = {
            Box(
                modifier =
                    Modifier
                        .then(placeModifier)
                        .clip(style.pictureShape)
                        .semantics { this.contentDescription = said }
                        .clickable(
                            interactionSource = touches,
                            indication = null,
                            enabled = canOpen,
                            onClickLabel = "Make it large",
                            role = Role.Button,
                        ) {
                            if (onOpen != null) onOpen() else isOpen = true
                        }.then(
                            if (isFocused) Modifier.focusEdge(focusColor, style.pictureShape) else Modifier,
                        ).clearAndSetSemantics {},
            ) {
                Image(
                    painter = painter,
                    contentDescription = null,
                    modifier = Modifier.fillMaxSize(),
                    contentScale = ContentScale.Fit,
                )
            }
        },
    )

    if (ownsViewer && hasSize) {
        val photo =
            remember(activeId, said, points, painter) {
                NockerlPhoto(
                    id = activeId,
                    contentDescription = said,
                    width = points.width.roundToInt().coerceAtLeast(1),
                    height = points.height.roundToInt().coerceAtLeast(1),
                ) {
                    Image(
                        painter = painter,
                        contentDescription = null,
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Fit,
                    )
                }
            }
        NockerlPhotoViewer(
            photos = listOf(photo),
            shown = if (isOpen) activeId else null,
            onShow = {},
            onDismiss = { isOpen = false },
            places = activePlaces,
        )
    }
}

/** Holds the inner width of a user message bubble once its column has been measured. */
internal class UserBubbleWidth {
    var width by mutableIntStateOf(0)
}

/** Non-null inside a `NockerlMessage(from = USER)`, so a picture does not widen the bubble beyond its words. */
internal val LocalUserBubbleWidth = staticCompositionLocalOf<UserBubbleWidth?> { null }

private class ProsePicturePolicy(
    private val points: Size,
    private val windowHeight: Int,
    private val maxHeightShare: Float?,
    private val userBubble: UserBubbleWidth?,
) : MeasurePolicy {
    private fun Density.pictureSize(
        maxWidth: Int,
        maxHeight: Int = Constraints.Infinity,
    ): IntSize {
        val windowMax =
            if (maxHeightShare != null && windowHeight > 0) {
                windowHeight * maxHeightShare
            } else {
                Float.POSITIVE_INFINITY
            }
        val boundH = if (maxHeight == Constraints.Infinity) Float.POSITIVE_INFINITY else maxHeight.toFloat()
        val maxH = minOf(windowMax, boundH)
        val maxW = if (maxWidth == Constraints.Infinity) Float.POSITIVE_INFINITY else maxWidth.toFloat()
        if (!points.isSpecified || points.minDimension <= 0f) {
            val high = minOf(UNTIL_IT_COMES.toPx(), maxH).roundToInt().coerceAtLeast(1)
            val wide = minOf(UNTIL_IT_COMES.toPx(), maxW).roundToInt().coerceAtLeast(1)
            return IntSize(wide, high)
        }
        val intrinsicW = points.width.dp.toPx()
        val intrinsicH = points.height.dp.toPx()
        val scale = minOf(1f, maxW / intrinsicW, maxH / intrinsicH)
        return IntSize(
            (intrinsicW * scale).roundToInt().coerceAtLeast(1),
            (intrinsicH * scale).roundToInt().coerceAtLeast(1),
        )
    }

    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val size = pictureSize(constraints.maxWidth, constraints.maxHeight)
        val picture = measurables.single().measure(Constraints.fixed(size.width, size.height))
        val boxW =
            constraints.constrainWidth(
                if (userBubble == null && constraints.hasBoundedWidth) constraints.maxWidth else picture.width,
            )
        val boxH = constraints.constrainHeight(picture.height)
        return layout(boxW, boxH) {
            val room =
                if (userBubble != null && userBubble.width > 0) {
                    minOf(userBubble.width, constraints.maxWidth)
                } else {
                    boxW
                }
            val x = ((room - picture.width) / 2).coerceAtLeast(0)
            val y = ((boxH - picture.height) / 2).coerceAtLeast(0)
            picture.placeRelative(x, y)
        }
    }

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = pictureSize(Constraints.Infinity).width

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = pictureSize(Constraints.Infinity).width

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = pictureSize(width).height

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = pictureSize(width).height
}

private fun Modifier.focusEdge(
    color: Color,
    shape: Shape,
): Modifier =
    drawWithContent {
        drawContent()
        val stroke = FOCUS_EDGE.toPx()
        val outline: Outline = shape.createOutline(size, layoutDirection, this)
        drawOutline(outline = outline, color = color, style = Stroke(stroke))
    }

/** The room for a picture that is not there yet. */
private val UNTIL_IT_COMES = 180.dp

private val FOCUS_EDGE = 2.dp
private const val SELF_ID = "prose-picture"
