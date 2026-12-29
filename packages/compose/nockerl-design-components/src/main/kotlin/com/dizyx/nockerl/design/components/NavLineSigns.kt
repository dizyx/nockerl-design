package com.dizyx.nockerl.design.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import kotlinx.coroutines.delay

/** The line with everything that stands on it, and with the names when somebody has pulled it out. */
@Composable
internal fun NavLineSigns(
    model: NavLineModel,
    grown: Float,
) {
    val colors = LocalNockerlColors.current
    val names = rememberNavLineNames()
    val haptics = LocalHapticFeedback.current
    val isMirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    val isSide = model.room?.shape != NavLineShape.TOP
    val hasNames by remember(model) { derivedStateOf { model.isOut || model.outPart > 0 } }
    val hasAll by remember(model) { derivedStateOf { model.isAll || model.allPart > 0 } }
    Layout(
        contents =
            listOf(
                {
                    WithLargeSigns(grown) {
                        for (state in model.signs) {
                            if (!state.isSeen) continue
                            key(state.sign.id) { NavLineSign(state, model, Modifier.layoutId(state)) }
                        }
                    }
                },
                { if (hasNames && isSide) NavLineHead(Modifier.behindLine(model, from = NAMES)) },
                {
                    if (hasNames && isSide) {
                        for (state in model.signs) {
                            if (!state.isSeen || !state.sign.leads) continue
                            key(state.sign.id) { NavGoesOn(state.sign.stop, grown, Modifier.layoutId(state)) }
                        }
                    }
                },
                { if (hasNames && !isSide) NavLineList(model, grown) },
                { if (hasAll) NavLineAll(model, grown) },
            ),
        modifier =
            Modifier
                .semantics { isTraversalGroup = true }
                .selectableGroup()
                .then(model.keys.leaves())
                .pointerInput(model, isMirrored) { hearsMouse(model, isMirrored) }
                .pointerInput(model, isMirrored) {
                    pullsLine(
                        model = model,
                        isMirrored = isMirrored,
                        onSign = { haptics.performHapticFeedback(HapticFeedbackType.SegmentFrequentTick) },
                    )
                }.pointerInput(model, isMirrored, isSide) {
                    detectTapGestures {
                        val away =
                            when {
                                !isSide -> it.y
                                isMirrored -> size.width - it.x
                                else -> it.x
                            }
                        model.tap(away / density.toDouble())
                    }
                }.drawBehind { drawNavLine(model, names, colors) },
        measurePolicy = remember(model) { NavLineStrip(model) },
    )
}

/** A sign is a picture. With large letters all of it gets larger, and not only its letters. */
@Composable
internal fun WithLargeSigns(
    grown: Float,
    content: @Composable () -> Unit,
) {
    val density = LocalDensity.current.density * grown
    CompositionLocalProvider(LocalDensity provides remember(density) { Density(density, fontScale = 1f) }, content)
}

@Composable
private fun NavLineSign(
    state: NavSignState,
    model: NavLineModel,
    modifier: Modifier,
) {
    val isSide = model.room?.shape != NavLineShape.TOP
    val sign = if (state.sign.kind == NavSignKind.DOTS) model.dots() else state.sign
    val isOpen = model.isOpen(sign.id)
    val source = remember { MutableInteractionSource() }
    val isMirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    UnderMouse(source, sign.id, model)
    val tap =
        if (sign.leads) {
            Modifier.selectable(isOpen, source, indication = null, sign.stop.enabled, Role.Tab) { model.tap(sign) }
        } else {
            Modifier.clickable(source, indication = null, role = Role.Button) { model.tap(sign) }
        }
    // Where a tap leads to no other page, a screen reader says what it does.
    val does = if (model.isOut) "Hide the names" else "Show the names"
    // A tap on something that is off is no tap on the line between two signs either.
    val nothing = if (sign.stop.enabled) Modifier else Modifier.pointerInput(Unit) { detectTapGestures {} }
    Box(
        modifier =
            modifier
                .semantics {
                    contentDescription = sign.said()
                    if (sign.id == model.shown) onClick(does, action = null)
                    if (sign.kind == NavSignKind.LOGO) hideFromAccessibility()
                }.then(nothing)
                .then(model.keys.reaches(state, isSide, isMirrored))
                .then(tap),
        contentAlignment = Alignment.CenterStart,
    ) {
        NavSignPicture(
            sign = sign,
            isOpen = isOpen,
            isLit = isOpen || sign.id == model.lit,
            onSolid = !isSide,
            source = source,
            // At the side, the peak of the open one is where its mark would be.
            isMarkAtStart = isOpen && isSide,
            ring = if (state.hasRing) ({ model.frame.let { state.ring.at.toFloat() } }) else null,
            mark = { model.frame.let { 1 - model.namesStay.toFloat() } },
        )
    }
}

/** Where a mouse is, the signs are larger. It does not have to press anything for that. */
private suspend fun PointerInputScope.hearsMouse(
    model: NavLineModel,
    isMirrored: Boolean,
) = awaitPointerEventScope {
    while (true) {
        val event = awaitPointerEvent()
        val mouse = event.changes.firstOrNull { it.type == PointerType.Mouse } ?: continue
        val room = model.room ?: continue
        val isThere = event.type != PointerEventType.Exit && !mouse.pressed
        model.mouseAt(if (isThere) onLine(mouse.position, room, isMirrored).along else null)
    }
}

/** A mouse that rests on a sign gets to see its name, as at every button that is only a sign. */
@Composable
private fun UnderMouse(
    source: InteractionSource,
    id: String,
    model: NavLineModel,
) {
    val isThere by source.collectIsHoveredAsState()
    LaunchedEffect(isThere) {
        if (isThere) {
            delay(RESTS)
            model.hovered = id
        } else if (model.hovered == id) {
            model.hovered = null
        }
    }
}

/** So long a mouse has to rest there, in thousandths of a second. */
private const val RESTS = 400L
