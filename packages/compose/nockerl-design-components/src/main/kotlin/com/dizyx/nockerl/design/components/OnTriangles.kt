package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.compositeOver
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.nockerlHardShadow
import com.dizyx.nockerl.design.tokens.nockerlLitSurface
import com.dizyx.nockerl.design.tokens.nockerlSurfaceGradient

/** Everything in it stands on the triangles, up to the next thing that is solid. */
@Composable
internal fun OnTriangles(content: @Composable () -> Unit) =
    CompositionLocalProvider(LocalNockerlOnTriangles provides true, content = content)

/** Everything in it stands on something solid, like a card. So no part in it has to be solid by itself. */
@Composable
internal fun OnSolid(content: @Composable () -> Unit) =
    CompositionLocalProvider(LocalNockerlOnTriangles provides false, content = content)

/**
 * The ground of a field. It is the same wherever something solid is below it, and [faint] when nobody can write there.
 * On the triangles it is darker than they are and lets none of them through, also when it is turned off.
 */
@Composable
internal fun fieldGround(faint: Boolean = false): Color {
    val colors = LocalNockerlColors.current
    if (LocalNockerlOnTriangles.current) return colors.surfaceFacetField
    return if (faint) colors.canvasAlt.copy(alpha = DISABLED_ALPHA) else colors.canvasAlt
}

/** The ground of a small label, which is only a breath of a color. The triangles have edges, and none may go through the words. */
@Composable
internal fun Color.asWash(): Color =
    if (LocalNockerlOnTriangles.current) compositeOver(LocalNockerlColors.current.chatBg) else this

/**
 * On the triangles, a button with an edge is solid like a card and lies on them. One that is turned off has the ground,
 * and nothing that lifts it. Anywhere else this does nothing, because there it is only its edge and its wash.
 */
@Composable
internal fun Modifier.solidOnTriangles(
    shape: Shape,
    isRaised: Boolean,
): Modifier {
    if (!LocalNockerlOnTriangles.current) return this
    val lifted = if (isRaised) nockerlHardShadow(NockerlElevation.Level1, shape) else this
    val ground = lifted.clip(shape).background(nockerlSurfaceGradient(), shape)
    return if (isRaised) ground.nockerlLitSurface(shape) else ground
}
