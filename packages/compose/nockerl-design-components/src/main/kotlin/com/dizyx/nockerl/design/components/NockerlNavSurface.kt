package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.width
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles

/**
 * The **nav surface** is the ONE edge-anchored navigation panel: the
 * SAME component in two modes, so the drawer and the persistent sidebar/nav-rail
 * are one surface, not two (mirroring the web's unified `NockerlNavSurface` /
 * `NockerlDrawer`).
 *
 * - [NockerlNavSurfaceMode.INLINE] is the persistent nav-rail / sidebar role: no
 *   scrim, the app stays live beside it.
 * - [NockerlNavSurfaceMode.OVERLAY] is the drawer role: a palette scrim behind the
 *   panel (tap [onScrimClick] to dismiss).
 *
 * The panel offers **BOTH surface options** (token-driven):
 *
 * - [NockerlNavSurfaceStyle.TRANSLUCENT] (default for a sidebar) is the single
 *   translucent surface (the one place that lets the ground through): `surfaceTranslucencySidebar`,
 *   a FIXED token alpha (never a slider), so a [NockerlFacetedBackground] behind
 *   it whispers through (the Nockerl-voice look). One-translucent-layer-max still
 *   holds: the facet is the OPAQUE ground, this panel is the ONE translucent
 *   layer above it.
 * - [NockerlNavSurfaceStyle.SOLID] (default for a drawer) is the opaque
 *   `chromeSurface` plane, matching the top bar: no see-through. A drawer covers
 *   the app, and the app must not show through the menu.
 *
 * A hairline on the content-facing edge separates the rail from the app.
 *
 * Both layers keep their touches: a tap on an empty spot of the panel does nothing, and
 * a tap on the scrim never reaches the app behind it, also when there is no
 * [onScrimClick].
 *
 * @param modifier outer modifier (size the host region; the panel fills its height).
 * @param mode inline (persistent rail, default) or overlay (drawer + scrim).
 * @param side which edge the panel anchors to (default [NockerlNavSurfaceSide.LEFT]).
 * @param width the panel width.
 * @param surface solid (opaque chrome) or translucent (facet whispers through).
 *   Solid by default in overlay mode, and translucent inline.
 * @param onScrimClick overlay-mode dismiss (tapping the scrim); ignored inline.
 * @param content the nav body (nav items, header, footer), a [ColumnScope]. Text and
 *   icons without a color of their own use `onChrome`.
 */
@Composable
fun NockerlNavSurface(
    modifier: Modifier = Modifier,
    mode: NockerlNavSurfaceMode = NockerlNavSurfaceMode.INLINE,
    side: NockerlNavSurfaceSide = NockerlNavSurfaceSide.LEFT,
    width: Dp = 248.dp,
    surface: NockerlNavSurfaceStyle = mode.defaultSurface,
    onScrimClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LocalNockerlColors.current
    val onLeft = side == NockerlNavSurfaceSide.LEFT

    Box(modifier = modifier) {
        // OVERLAY = the drawer role: a scrim behind the panel, tap to dismiss.
        if (mode == NockerlNavSurfaceMode.OVERLAY) {
            Box(
                modifier =
                    Modifier
                        .matchParentSize()
                        .background(colors.scrim)
                        .then(
                            if (onScrimClick != null) {
                                Modifier
                                    .clickable(role = Role.Button, onClick = onScrimClick)
                                    .semantics { contentDescription = "Close" }
                            } else {
                                Modifier.pointerInput(Unit) {}
                            },
                        ),
            )
        }

        // The panel itself: the ONE translucent layer, or the opaque
        // chrome plane.
        Column(
            modifier =
                Modifier
                    .align(if (onLeft) Alignment.TopStart else Alignment.TopEnd)
                    .fillMaxHeight()
                    .width(width)
                    // Listening is enough to keep a touch: without this, a tap on an
                    // empty spot falls through to the scrim and closes the drawer.
                    .pointerInput(Unit) {}
                    .background(
                        when (surface) {
                            NockerlNavSurfaceStyle.SOLID -> colors.chromeSurface
                            NockerlNavSurfaceStyle.TRANSLUCENT -> colors.surfaceTranslucencySidebar
                        },
                    )
                    // A hairline on the CONTENT-facing edge (right of a left rail,
                    // left of a right rail) separates the rail from the app.
                    .drawBehind {
                        val hairline = HAIRLINE_PX * density
                        val x = if (onLeft) size.width - hairline else 0f
                        drawRect(
                            color = colors.chromeHairline,
                            topLeft = Offset(x, 0f),
                            size = Size(hairline, size.height),
                        )
                    },
        ) {
            val lets = LocalNockerlOnTriangles.current && surface == NockerlNavSurfaceStyle.TRANSLUCENT
            CompositionLocalProvider(
                LocalContentColor provides colors.onChrome,
                LocalNockerlOnTriangles provides lets,
            ) {
                content()
            }
        }
    }
}

/**
 * The nav-surface **opacity options**: both token-driven,
 * mirroring the web's `navSurface: 'solid' | 'translucent'`.
 */
enum class NockerlNavSurfaceStyle {
    /** Opaque `chromeSurface`: matches the top bar, no see-through. */
    SOLID,

    /** The one place that lets the ground through: `surfaceTranslucencySidebar`, facet whispers through. */
    TRANSLUCENT,
}

/** The unified nav-surface modes: persistent rail vs drawer overlay. */
enum class NockerlNavSurfaceMode(
    /** What the panel is made of when you do not say. */
    val defaultSurface: NockerlNavSurfaceStyle,
) {
    /** The persistent nav-rail / sidebar. No scrim, app stays live. */
    INLINE(NockerlNavSurfaceStyle.TRANSLUCENT),

    /** The drawer, with a scrim behind the panel. */
    OVERLAY(NockerlNavSurfaceStyle.SOLID),
}

/** The edge the nav surface anchors to. */
enum class NockerlNavSurfaceSide {
    /** Anchored to the leading edge. */
    LEFT,

    /** Anchored to the trailing edge. */
    RIGHT,
}

/** Content-edge hairline thickness (scaled by density in the draw scope). */
private const val HAIRLINE_PX = 1f
