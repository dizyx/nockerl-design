package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyItemScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filterNotNull
import kotlin.math.max

/** The name of the app beside its logo, when the names are there. */
@Composable
internal fun NavLineHead(modifier: Modifier = Modifier) =
    Box(modifier, contentAlignment = Alignment.CenterStart) {
        Text(
            text = "Nockerl",
            color = LocalNockerlColors.current.onChrome,
            style = MaterialTheme.typography.headlineMedium,
            maxLines = 1,
            softWrap = false,
        )
    }

/**
 * What goes on in a project, at the end of its row. Each thing has a column of its own, so that one can go down it: how many
 * subagents run, how many of its sessions wait to be read, and the hand or the red sign.
 */
@Composable
internal fun NavGoesOn(
    stop: NockerlNavStop,
    grown: Float,
    modifier: Modifier = Modifier,
) = WithLargeSigns(grown) {
    val colors = LocalNockerlColors.current
    Row(modifier.clearAndSetSemantics {}, verticalAlignment = Alignment.CenterVertically) {
        SignAndNumber(Modifier.width(34.dp), stop.subagents) {
            Icon(RobotSign, contentDescription = null, Modifier.size(16.dp), tint = colors.accentPrimary)
        }
        NavToRead(stop.count, Modifier.width(30.dp))
        Box(Modifier.width(22.dp)) { stop.mark?.let { NavWhyThere(it) } }
    }
}

/** The yellow hand of somebody who waits, or a red x. */
@Composable
internal fun NavWhyThere(
    mark: NockerlNavMark,
    modifier: Modifier = Modifier.size(18.dp),
) {
    val colors = LocalNockerlColors.current
    val ink = if (mark == NockerlNavMark.ASKS) colors.statusWarning else colors.statusError
    Icon(mark.sign, contentDescription = null, modifier, tint = ink)
}

/** A dot, and how much there is to read. */
@Composable
internal fun NavToRead(
    count: Int,
    modifier: Modifier = Modifier,
) = SignAndNumber(modifier, count) {
    Spacer(Modifier.size(8.dp).background(LocalNockerlColors.current.accentPrimary, CircleShape))
}

/** A sign and a number. When there are none, only the room for them stays. */
@Composable
private fun SignAndNumber(
    modifier: Modifier,
    count: Int,
    sign: @Composable () -> Unit,
) = Row(
    modifier = modifier,
    horizontalArrangement = Arrangement.spacedBy(4.dp),
    verticalAlignment = Alignment.CenterVertically,
) {
    if (count == 0) return@Row
    sign()
    Text(
        text = nockerlBadgeCountText(count),
        color = LocalNockerlColors.current.accentPrimary,
        style = MaterialTheme.typography.bodyMedium,
        maxLines = 1,
        softWrap = false,
    )
}

/** The end of a row: what goes on there, and at the open project the x that takes it off the line. */
@Composable
internal fun NavRowEnd(
    sign: NavSign,
    model: NavLineModel,
    grown: Float,
    modifier: Modifier = Modifier,
) = Box(modifier, contentAlignment = Alignment.CenterEnd) {
    val part =
        animateFloatAsState(
            targetValue = if (model.hasCross(sign)) 1f else 0f,
            animationSpec = tween(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard),
            label = "x",
        )
    val hasCross by remember { derivedStateOf { part.value > 0 } }
    // The x goes with its project. Whoever has done that with the keyboard is at the next one then.
    var isReached by remember { mutableStateOf(false) }
    LaunchedEffect(model.shown) { if (isReached) model.keys.comeBack() }
    NavGoesOn(sign.stop, grown, Modifier.graphicsLayer { alpha = 1 - part.value })
    if (hasCross) {
        NockerlIconButton(
            icon = CrossSign,
            contentDescription = "Close ${sign.stop.name}",
            onClick = { model.close(sign) },
            modifier =
                Modifier
                    .offset(x = BESIDE_CROSS)
                    .graphicsLayer { alpha = part.value }
                    .size(FOR_CROSS)
                    .onFocusChanged { isReached = it.hasFocus },
            tint = LocalNockerlColors.current.accentPrimary,
            size = FOR_CROSS,
        )
    }
}

/** All names below each other, on a small screen. The line goes down like a blind, and they stand above it. */
@Composable
internal fun NavLineList(
    model: NavLineModel,
    grown: Float,
) {
    val room = model.room ?: return
    val on = model.on
    val open = remember { FocusRequester() }
    val byKeys = LocalInputModeManager.current.inputMode == InputMode.Keyboard
    LaunchedEffect(Unit) { if (byKeys) open.requestFocus() }
    Column(Modifier.fillMaxSize().behindLine(model).padding(top = room.screen.top.dp)) {
        Row(Modifier.height(LIST_HEAD.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.padding(start = BESIDE_SIGN).size(NAV_SIGN), contentAlignment = Alignment.Center) {
                NockerlLogo(size = 28.dp, contentDescription = null)
            }
            NavLineHead(Modifier.padding(start = BEFORE_NAME))
        }
        LazyColumn(Modifier.weight(1f), rememberStays(model)) {
            items(on.projects, key = { it.id }) { sign ->
                val focus = if (sign.id == model.shown) Modifier.focusRequester(open) else Modifier
                NavLineRow(sign, model, grown, Modifier.closesUp(this).then(focus))
            }
            if (model.hasPlus) item(NAV_PLUS.id) { NavLineRow(NAV_PLUS, model, grown, Modifier.closesUp(this)) }
        }
        Row(
            modifier = Modifier.fillMaxWidth().height((LIST_PLACES * grown).dp).padding(horizontal = BESIDE_SIGN),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            for (place in on.places) key(place.id) { PlaceInRow(place, model, grown) }
        }
    }
}

/**
 * A list goes along with whoever stands first in it, so nobody would see any more what comes before that one when somebody
 * moves it. This one stays where it is, and only goes on when the row that he moves leaves the screen.
 */
@Composable
private fun rememberStays(model: NavLineModel): LazyListState {
    val state = rememberLazyListState()
    val ids = model.on.projects.map { it.id }
    var before by remember { mutableStateOf(ids) }
    SideEffect {
        if (before != ids) state.requestScrollToItem(state.firstVisibleItemIndex, state.firstVisibleItemScrollOffset)
        before = ids
    }
    LaunchedEffect(model) {
        snapshotFlow { model.hold.moved }.drop(1).filterNotNull().collectLatest { moved ->
            withFrameNanos {}
            state.animateScrollBy(state.wayTo(moved.place))
        }
    }
    return state
}

/** How far a list has to go until one sees all of this row. All of them are equally high. */
private fun LazyListState.wayTo(place: Int): Float {
    val rows = layoutInfo.visibleItemsInfo
    val (first, last) = (rows.firstOrNull() ?: return 0f) to rows.last()
    return when {
        place <= first.index -> first.offset - (first.index - place) * first.size
        place < last.index -> 0
        else -> max(0, last.offset + (place - last.index + 1) * first.size - layoutInfo.viewportEndOffset)
    }.toFloat()
}

/** When one of them goes, the others close up, as on the line itself. */
private fun Modifier.closesUp(scope: LazyItemScope): Modifier =
    with(scope) {
        val fades = tween<Float>(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard)
        animateItem(fades, NAV_RUNS_ALONG.run { spring(damping.toFloat(), stiffness.toFloat()) }, fades)
    }

/** A project: its sign, its name with its organization, and what goes on there. Or the plus. */
@Composable
private fun NavLineRow(
    sign: NavSign,
    model: NavLineModel,
    grown: Float,
    modifier: Modifier,
) {
    val source = remember { MutableInteractionSource() }
    val isOpen = model.isOpen(sign.id)
    val all = model.on.projects.map { it.id }
    val tap =
        if (sign.kind == NavSignKind.PLUS) {
            Modifier.clickable(source, indication = null, role = Role.Button) { model.goAll(true) }
        } else {
            Modifier.selectable(isOpen, source, indication = null, sign.stop.enabled, Role.Tab) { model.goTo(sign.id) }
        }
    Row(
        modifier =
            modifier
                .fillMaxWidth()
                .heightIn(min = (NAV_PITCH * grown).dp)
                .saysNavSign(sign, model, all)
                .then(model.keys.moves(sign.id) { all })
                .then(tap)
                .padding(start = BESIDE_SIGN, end = Space.space3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        PictureInRow(sign, isOpen, grown, source)
        NameInRow(sign, isOpen, Modifier.weight(1f).padding(horizontal = BEFORE_NAME))
        NavRowEnd(sign, model, grown)
    }
}

/** A name, and small below it the organization that it belongs to. */
@Composable
private fun NameInRow(
    sign: NavSign,
    isOpen: Boolean,
    modifier: Modifier,
) = Column(modifier.clearAndSetSemantics {}) {
    val colors = LocalNockerlColors.current
    val ink =
        when {
            isOpen -> colors.accentPrimary
            sign.isQuiet -> colors.onChromeMuted
            else -> colors.onChrome
        }
    val name = MaterialTheme.typography.bodyLarge.copy(lineHeight = 1.25.em)
    Text(sign.stop.name, color = ink, style = name, maxLines = 1, overflow = TextOverflow.Ellipsis)
    sign.group?.let { NavSmallWords(it) }
}

/** A place has only its icon here, because there are few of them, and everybody knows them. */
@Composable
private fun PlaceInRow(
    place: NavSign,
    model: NavLineModel,
    grown: Float,
) {
    val source = remember { MutableInteractionSource() }
    val isOpen = model.isOpen(place.id)
    Box(
        Modifier
            .semantics { contentDescription = place.said() }
            .selectable(isOpen, source, indication = null, place.stop.enabled, Role.Tab) { model.goTo(place.id) },
    ) { PictureInRow(place, isOpen, grown, source, mark = { 1f }) }
}

@Composable
private fun PictureInRow(
    sign: NavSign,
    isOpen: Boolean,
    grown: Float,
    source: InteractionSource,
    mark: (() -> Float)? = null,
) = WithLargeSigns(grown) {
    val ring = { 1f }.takeIf { sign.stop.works }
    NavSignPicture(sign, isOpen, isLit = isOpen, onSolid = true, source, ring = ring, mark = mark)
}

/** The organization of a project, as small as below its name. */
@Composable
internal fun NavSmallWords(words: String) =
    Text(
        text = words,
        modifier = Modifier.clearAndSetSemantics {},
        color = LocalNockerlColors.current.onChromeMuted,
        style = MaterialTheme.typography.labelMedium,
        maxLines = 1,
    )

/**
 * Nothing of a list is seen beyond the line, while that is on its way.
 *
 * @param from where the list begins, so far from the side of the screen.
 */
internal fun Modifier.behindLine(
    model: NavLineModel,
    from: Double = 0.0,
): Modifier =
    drawWithContent {
        model.frame
        val room = model.room ?: return@drawWithContent
        val end = (model.now(room).base - from).dp.toPx() - NockerlFloatingBorderWidth.toPx() / 2
        val (isTop, isMirrored) = (room.shape == NavLineShape.TOP) to (layoutDirection == LayoutDirection.Rtl)
        clipRect(
            left = if (!isTop && isMirrored) size.width - end else 0f,
            right = if (!isTop && !isMirrored) end else size.width,
            bottom = if (isTop) end else size.height,
        ) { this@drawWithContent.drawContent() }
    }

/** So far from the side a sign begins, so that its middle is where the line would be. And so far from it its name begins. */
private val BESIDE_SIGN = 20.dp
private val BEFORE_NAME = 16.dp

/** The x is larger for a finger than for the eye, so its room goes a little beyond the end of the row. */
private val FOR_CROSS = 44.dp
private val BESIDE_CROSS = 6.dp
