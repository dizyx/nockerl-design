package com.dizyx.nockerl.design.components

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt

/**
 * Keeps [TextFieldState] in sync with the app's `value` without jumping the cursor while somebody types quickly.
 * What is typed goes to the app and into [sent]; an echo from the app removes up to that entry without touching the
 * state. Any other text from the app replaces the state with the cursor at the end.
 */
@Stable
internal class TextSync(
    initial: String,
) {
    val state = TextFieldState(initialText = initial, initialSelection = TextRange(initial.length))
    private val sent = ArrayDeque<String>()
    private var lastAppValue: String = initial
    private var lastStateText: String = initial

    /** The last text confirmed from the app so layout knows synchronously if the user is typing. */
    var appText: String = initial
        private set

    /** True when the latest text update came from the app rather than user typing. */
    var softGrowth: Boolean = false
        private set

    var scrollToEndTick by mutableIntStateOf(0)
        private set

    val hasPending: Boolean get() = sent.isNotEmpty()

    /** Called synchronously during composition with the app's latest [value]. */
    fun fromApp(value: String) {
        if (value == lastAppValue) return
        lastAppValue = value
        val echoIndex = sent.indexOf(value)
        if (echoIndex >= 0) {
            repeat(echoIndex + 1) { sent.removeFirst() }
            if (sent.isEmpty()) appText = value
            return
        }
        sent.clear()
        appText = value
        lastStateText = value
        softGrowth = true
        Snapshot.withoutReadObservation {
            if (state.text.toString() != value) {
                state.edit {
                    replace(0, length, value)
                    selection = TextRange(value.length)
                }
            } else {
                state.edit { selection = TextRange(length) }
            }
            scrollToEndTick++
        }
    }

    /** Called from `snapshotFlow` when [state] changes. */
    fun fromUser(
        typed: String,
        onValueChange: (String) -> Unit,
    ) {
        if (typed == lastStateText) return
        lastStateText = typed
        softGrowth = false
        sent.addLast(typed)
        onValueChange(typed)
    }

    /** Called after 300 ms without an echo: the app refused the edit, so revert to [appValue]. */
    fun revertRefused(appValue: String) {
        if (sent.isEmpty()) return
        sent.clear()
        appText = appValue
        lastStateText = appValue
        softGrowth = false
        if (state.text.toString() != appValue) {
            state.edit {
                replace(0, length, appValue)
                selection = TextRange(appValue.length)
            }
        }
    }

    fun moveCursorToEnd() {
        state.edit { selection = TextRange(length) }
    }
}

/** Pulls the well's height with the 380/0.9 spring on app updates, recording, and rest changes; snaps while typing. */
@Stable
internal class AreaHeight : SpringClock(moves = false) {
    private val high = Moving(0.0)
    private var goal = 0.0
    private var lastWidth = -1
    private var lastAtRest: Boolean? = null
    private var isReady = false

    val isMoving: Boolean get() = moves

    fun heightFor(
        wanted: Int,
        wide: Int,
        softly: Boolean,
        isAtRest: Boolean,
        isStillSystem: Boolean,
    ): Int {
        val target = wanted.toDouble()
        val widthChanged = lastWidth != -1 && lastWidth != wide
        val restTurn = lastAtRest != null && lastAtRest != isAtRest
        lastWidth = wide
        lastAtRest = isAtRest
        val animate = softly || restTurn || (moves && target == goal)
        if (!isReady || widthChanged || !animate) {
            isReady = true
            goal = target
            high.rest(target)
            Snapshot.withoutReadObservation { moves = false }
            return wanted
        }
        if (target != goal) {
            goal = target
            if (isStillSystem) {
                high.rest(target)
                Snapshot.withoutReadObservation { moves = false }
                return wanted
            }
            Snapshot.withoutReadObservation { moves = true }
        }
        if (moves) frame
        return high.at.roundToInt().coerceAtLeast(1)
    }

    override fun step() = high.step(goal, AREA_GROWS)

    override fun isStill(): Boolean = high.isStill(goal, close = 0.5)

    override fun rest() = high.rest(goal)
}

/** Remembers where the recording overlay stood so it fades in place when recording ends. */
internal class RecordingAnchor {
    var top = 0
    var height = 0
}

/** Draw-only switch so the ellipsized rest copy replaces the field only when settled small. */
internal class RestDisplay {
    var showRest by mutableStateOf(false)
}

internal class TextAreaLayout(
    private val isPrompt: Boolean,
    private val hasCorner: Boolean,
    private val isAtRest: Boolean,
    private val isRecording: Boolean,
    private val isOver: Boolean,
    private val saysIsFree: Boolean,
    private val saysIsLive: Boolean,
    private val saysIsError: Boolean,
    private val livePart: Float,
    private val isStill: Boolean,
    private val sync: TextSync,
    private val areaHeight: AreaHeight,
    private val anchor: RecordingAnchor,
    private val restDisplay: RestDisplay,
) : ArrangedLayout() {
    private fun shouldAnimateHeight(): Boolean =
        isPrompt && (isRecording || isOver || (sync.softGrowth && sync.state.text.toString() == sync.appText))

    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val chrome = parts[0].singleOrNull()
        val field = parts[1].single()
        val rest = parts[2].singleOrNull()
        val corner = parts[3].singleOrNull()
        val accessory = parts[4].singleOrNull()
        val cancel = parts[5].singleOrNull()
        val pill = parts[6].singleOrNull()
        val again = parts[7].singleOrNull()
        val end = parts[8].singleOrNull()

        val b = AREA_BORDER.roundToPx()
        val padSide = PROMPT_SIDE.roundToPx()
        val cornerW = CORNER_WIDE.roundToPx()
        val cornerH = CORNER_HIGH.roundToPx()

        val rowStart = ROW_START.roundToPx()
        val rowEnd = ROW_END.roundToPx()
        val againEnd = maxOf(0, rowEnd - 4.dp.roundToPx())
        val gap = ROW_GAP.roundToPx()
        val padY = ROW_PAD_Y.roundToPx()
        val stackGap = STACK_GAP.roundToPx()
        val endVisual = END_VISUAL.roundToPx()
        val hasSays = cancel != null && pill != null
        val narrowPx = (NARROW.toPx() * fontScale.coerceAtLeast(1f)).roundToInt()

        if (width == Constraints.Infinity) {
            val endInset = if (isPrompt && hasCorner) cornerW else padSide
            val wordsW = field.wanted + padSide + endInset + 2 * b
            val saysW =
                if (isPrompt && hasSays) {
                    val left = rowStart + cancel.wanted + gap
                    val rightBtn =
                        when {
                            saysIsLive -> endVisual
                            again != null -> again.wanted
                            else -> 0
                        }
                    val rightEdge = if (again != null) againEnd else rowEnd
                    val right = if (rightBtn > 0) rightEdge + rightBtn + gap else rowEnd + endVisual + gap
                    val minErrorPill = (140.dp.toPx() * fontScale.coerceAtLeast(1f)).roundToInt()
                    val pillNeed = if (saysIsError) maxOf(pill.wanted, minErrorPill) else pill.wanted
                    maxOf(narrowPx, 2 * b + left + pillNeed + right)
                } else {
                    0
                }
            val w = maxOf(wordsW, saysW)
            val h =
                if (isPrompt) {
                    val fullWordsH = field.heightIn(Constraints.Infinity)
                    val shownWordsH =
                        if (isAtRest && rest != null) {
                            minOf(fullWordsH, rest.heightIn(Constraints.Infinity))
                        } else {
                            fullWordsH
                        }
                    val wordsH = PROMPT_TOP.roundToPx() + shownWordsH
                    val base = wordsH + LOWER.roundToPx()
                    val says =
                        if (hasSays) {
                            maxOf(
                                LOWER.roundToPx(),
                                pill.heightIn(Constraints.Infinity) + 2 * padY,
                                cancel.heightIn(Constraints.Infinity),
                                again?.heightIn(Constraints.Infinity) ?: 0,
                                if (saysIsLive) endVisual + 2 * padY else 0,
                            )
                        } else {
                            0
                        }
                    b + maxOf(base, if (saysIsFree) says else wordsH + says) + b
                } else {
                    b + PLAIN_TOP.roundToPx() + field.heightIn(Constraints.Infinity) + PLAIN_BOTTOM.roundToPx() + b
                }
            return IntSize(w, h)
        }

        val innerW = maxOf(0, width - 2 * b)
        if (!isPrompt) {
            val padTop = PLAIN_TOP.roundToPx()
            val padBottom = PLAIN_BOTTOM.roundToPx()
            val wordsW = maxOf(0, innerW - 2 * padSide)
            field.across(wordsW)
            val targetH = b + padTop + field.height + padBottom + b
            val shownH =
                if (field.isReal) {
                    areaHeight.heightFor(
                        targetH,
                        width,
                        softly = shouldAnimateHeight(),
                        isAtRest = false,
                        isStillSystem = isStill,
                    )
                } else {
                    targetH
                }
            if (field.isReal) Snapshot.withoutReadObservation { restDisplay.showRest = false }
            chrome?.fill(IntSize(width, shownH))?.at(0, 0)
            field.at(b + padSide, b + padTop)
            return IntSize(width, shownH)
        }

        val padTop = PROMPT_TOP.roundToPx()
        val lowerMin = LOWER.roundToPx()
        val wordsEndInset = if (hasCorner) cornerW else padSide
        val wordsW = maxOf(0, innerW - padSide - wordsEndInset)
        val hasRest = rest != null
        val fullFieldH = field.heightIn(wordsW)
        val restH =
            if (hasRest) {
                rest.across(wordsW)
                rest.height
            } else {
                fullFieldH
            }
        val targetFieldH = if (isAtRest && hasRest) minOf(fullFieldH, restH) else fullFieldH
        val clipsAtRest = isAtRest && hasRest && fullFieldH > restH

        if (corner != null) {
            corner.fit(maxOf(cornerW, END_TOUCH.roundToPx()))
            corner.at(b + innerW - cornerW + (cornerW - corner.width) / 2, b + (cornerH - corner.height) / 2)
        }

        if (accessory != null) accessory.fit(maxOf(0, innerW - END_TOUCH.roundToPx()))
        val accExtra = maxOf(0, (accessory?.height ?: 0) - END_TOUCH.roundToPx())
        val baseLowerH = lowerMin + accExtra
        val baseInnerH = padTop + targetFieldH + baseLowerH

        var isStacked = false
        var buttonsWrap = false
        var buttonsH = 0
        var saysH = 0
        var leftUsed = 0
        var rightUsed = 0

        if (hasSays) {
            cancel.fit(innerW)
            again?.fit(innerW)
            leftUsed = rowStart + cancel.width + gap
            val rightBtnW =
                when {
                    saysIsLive -> endVisual
                    again != null -> again.width
                    else -> 0
                }
            val rightEdge = if (again != null) againEnd else rowEnd
            rightUsed = if (rightBtnW > 0) rightEdge + rightBtnW + gap else rowEnd + endVisual + gap
            val availBetween = innerW - leftUsed - rightUsed
            val minErrorPill = (140.dp.toPx() * fontScale.coerceAtLeast(1f)).roundToInt()
            val pillWanted = pill.wanted
            isStacked =
                width < narrowPx ||
                (if (saysIsError) availBetween < minErrorPill else pillWanted > availBetween)

            if (!isStacked) {
                val symRoom = innerW - 2 * maxOf(leftUsed, rightUsed)
                val pillRoom = if (pillWanted <= symRoom) symRoom else availBetween
                pill.fit(maxOf(0, pillRoom))
                // Buttons carry their own 48 dp touch padding; only visual boxes (pill and check) add vertical pad.
                saysH =
                    maxOf(
                        lowerMin,
                        pill.height + 2 * padY,
                        cancel.height,
                        again?.height ?: 0,
                        if (saysIsLive) endVisual + 2 * padY else 0,
                    )
            } else {
                pill.fit(maxOf(0, innerW - rowStart - rowEnd))
                val buttonsNeedW = rowStart + cancel.width + gap + rightBtnW + rightEdge
                buttonsWrap = rightBtnW > 0 && buttonsNeedW > innerW
                val rightH = maxOf(again?.height ?: 0, if (saysIsLive) endVisual else 0)
                buttonsH = if (buttonsWrap) cancel.height + stackGap + rightH else maxOf(cancel.height, rightH)
                saysH = padY + pill.height + stackGap + buttonsH + padY
            }
        }

        val targetInnerH =
            if (isRecording && hasSays) {
                if (saysIsFree) maxOf(baseInnerH, saysH) else padTop + targetFieldH + maxOf(baseLowerH, saysH)
            } else {
                baseInnerH
            }
        val targetH = b + targetInnerH + b
        val shownH =
            if (field.isReal) {
                areaHeight.heightFor(
                    targetH,
                    width,
                    softly = shouldAnimateHeight(),
                    isAtRest = isAtRest,
                    isStillSystem = isStill,
                )
            } else {
                targetH
            }
        val shownInnerH = maxOf(0, shownH - 2 * b)
        val shownFieldH =
            if (isRecording) targetFieldH else maxOf(0, shownInnerH - padTop - baseLowerH).coerceAtMost(fullFieldH)
        field.across(wordsW, 0..shownFieldH)

        val showRestNow = clipsAtRest && !areaHeight.isMoving
        if (field.isReal) {
            Snapshot.withoutReadObservation {
                restDisplay.showRest = showRestNow
            }
        }

        chrome?.fill(IntSize(width, shownH))?.at(0, 0)
        field.at(b + padSide, b + padTop)
        if (rest != null && showRestNow) rest.at(b + padSide, b + padTop)

        val micFromBottom = maxOf(MIC_CENTER.roundToPx(), (accessory?.height ?: 0) / 2)
        val micY = b + shownInnerH - micFromBottom
        if (accessory != null) {
            accessory.at(b, micY - accessory.height / 2)
        }

        var checkCenterY = micY
        if (hasSays) {
            val bandTop: Int
            val bandH: Int
            if (isRecording) {
                bandTop = if (saysIsFree) b else b + padTop + targetFieldH
                bandH = if (saysIsFree) shownInnerH else maxOf(0, shownInnerH - padTop - targetFieldH)
                if (field.isReal) {
                    Snapshot.withoutReadObservation {
                        anchor.top = bandTop
                        anchor.height = bandH
                    }
                }
            } else {
                bandTop = anchor.top
                bandH = anchor.height
            }

            if (!isStacked) {
                val centerY = bandTop + bandH / 2
                cancel.at(b + rowStart, centerY - cancel.height / 2)
                val cx = b + innerW / 2
                val minX = b + leftUsed
                val maxX = maxOf(minX, b + innerW - rightUsed - pill.width)
                pill.at((cx - pill.width / 2).coerceIn(minX, maxX), centerY - pill.height / 2)
                again?.at(b + innerW - againEnd - again.width, centerY - again.height / 2)
                checkCenterY = centerY
            } else {
                val groupH = pill.height + stackGap + buttonsH
                val groupTop = bandTop + maxOf(padY, bandH - padY - groupH)
                pill.at(b + (innerW - pill.width) / 2, groupTop)
                val buttonsTop = groupTop + pill.height + stackGap
                if (!buttonsWrap) {
                    val btnCenterY = buttonsTop + buttonsH / 2
                    cancel.at(b + rowStart, btnCenterY - cancel.height / 2)
                    again?.at(b + innerW - againEnd - again.width, btnCenterY - again.height / 2)
                    checkCenterY = btnCenterY
                } else {
                    cancel.at(b + rowStart, buttonsTop)
                    val secondRowTop = buttonsTop + cancel.height + stackGap
                    again?.at(b + innerW - againEnd - again.width, secondRowTop)
                    checkCenterY = secondRowTop + endVisual / 2
                }
            }
        }

        if (end != null) {
            end.fit(END_TOUCH.roundToPx())
            val micX = b + innerW - MIC_CENTER.roundToPx()
            val checkX = b + innerW - CHECK_CENTER_X.roundToPx()
            val endX = (micX + (checkX - micX) * livePart).roundToInt()
            val endY = (micY + (checkCenterY - micY) * livePart).roundToInt()
            end.at(endX - end.width / 2, endY - end.height / 2)
        }

        return IntSize(width, shownH)
    }
}

private val AREA_GROWS = Pull(380.0, 0.9)
internal val AREA_BORDER = 1.dp
private val PLAIN_TOP = 10.dp
private val PLAIN_BOTTOM = 10.dp
private val PROMPT_TOP = 11.dp
private val PROMPT_SIDE = 12.dp
private val LOWER = 53.dp
private val CORNER_WIDE = 40.dp
private val CORNER_HIGH = 44.dp
private val NARROW = 340.dp
private val ROW_START = 6.dp
private val ROW_END = 7.dp
private val ROW_GAP = 2.dp
private val ROW_PAD_Y = 5.dp
private val STACK_GAP = 4.dp
internal val END_VISUAL = 40.dp
internal val END_TOUCH = 48.dp
internal val END_ICON = 20.dp
private val MIC_CENTER = 24.dp
private val CHECK_CENTER_X = 27.dp
