package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlHardShadow
import kotlin.math.roundToInt

/** What a sign lies on in somebody's hand: a disc of its own, with an edge right around it. [up] is how much of it is there. */
@Composable
internal fun Modifier.discInHand(up: () -> Float): Modifier {
    val colors = LocalNockerlColors.current
    return drawBehind {
        val (seen, edge, radius) = Triple(up(), NockerlFloatingBorderWidth.toPx(), size.minDimension / 2)
        drawCircle(colors.chromeSurface, radius, alpha = seen)
        drawCircle(colors.accentPrimary, radius + edge / 2, alpha = seen, style = Stroke(edge))
    }
}

/** A whole row in somebody's hand: a card of its own, and the name on it. Its sign and what goes on there lie above that. */
@Composable
internal fun NavRowInHand(
    state: NavSignState,
    model: NavLineModel,
    names: NavLineNames,
) {
    val colors = LocalNockerlColors.current
    val room = model.room ?: return
    val screen = room.screen
    val high = (NAV_PITCH * screen.grown).dp + ROW_BEYOND * 2
    Box(
        Modifier.fillMaxSize().drawWithContent {
            drawContent()
            model.frame
            drawNameOf(state, 0.0, 1f, model, names, model.now(room), colors)
        },
    ) {
        Spacer(
            Modifier
                .offset(x = screen.start.dp + ROW_ASIDE)
                .size(width = (room.outBase - screen.start).dp - ROW_ASIDE * 2, height = high)
                .graphicsLayer {
                    model.frame
                    translationY =
                        (
                            state.along.at.dp
                                .toPx() - high.toPx() / 2
                        ).roundToInt().toFloat()
                    alpha = state.inHand.toFloat()
                }.nockerlHardShadow(NockerlElevation.Level3, RowShape)
                .background(colors.chromeSurface, RowShape)
                .border(NockerlBorder.widthSelection, colors.accentPrimary, RowShape),
        )
    }
}

/** Says beside a sign in somebody's hand that letting go takes it off the line. */
@Composable
internal fun LetGoHint(model: NavLineModel) {
    val colors = LocalNockerlColors.current
    val part =
        animateFloatAsState(
            targetValue = if (model.hold.isOff) 1f else 0f,
            animationSpec = tween(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard),
            label = "hint",
        )
    val isSeen by remember { derivedStateOf { part.value > 0 } }
    if (!isSeen) return
    Text(
        text = "Let go to close it",
        modifier =
            Modifier
                .graphicsLayer { alpha = part.value }
                .background(colors.onCanvas, NockerlControlShape)
                .padding(horizontal = Space.space3, vertical = Space.space2)
                .clearAndSetSemantics {},
        color = colors.canvas,
        style = MaterialTheme.typography.bodyMedium,
        maxLines = 1,
        softWrap = false,
    )
}

/**
 * Somebody has moved a project with the keyboard, or with a screen reader. That one says where it is now. It only says what
 * changes in a place that was there before, so this one is always there.
 */
@Composable
internal fun SaysPlace(model: NavLineModel) = SaysPlace(model.hold.moved?.says)

/** Announces [said] politely to a screen reader whenever it changes. Always composed so TalkBack hears the first one. */
@Composable
internal fun SaysPlace(said: String?) {
    // Without any size, no screen reader would find it.
    Spacer(
        Modifier.size(1.dp).semantics {
            liveRegion = LiveRegionMode.Polite
            if (said != null) contentDescription = said
        },
    )
}

/** The card of a row is a little higher than that, and ends so far before the line. */
private val ROW_BEYOND = 3.dp
private val ROW_ASIDE = 11.dp

/** Its edge goes around a card. */
private val RowShape = RoundedCornerShape(Radius.card + NockerlBorder.widthSelection)
