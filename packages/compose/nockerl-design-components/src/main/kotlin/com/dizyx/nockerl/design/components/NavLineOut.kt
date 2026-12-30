package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/**
 * The line that stays pulled out, with all names beside their signs. On a wide screen the page stands beside it and gets
 * narrower, for as long as somebody wants that. On all others it lies above the page, and only for a moment. And it goes
 * out farther, with a list of all projects. That one always lies above the page.
 *
 * @param stays whether it stands beside the page in the beginning.
 * @param onStays called when somebody has changed that.
 */
@Stable
internal class NavLineOut(
    stays: Boolean,
    private val onStays: (Boolean) -> Unit,
) {
    private var standsBeside by mutableStateOf(stays)
    private var liesAbove by mutableStateOf(false)

    /** Whether the list of all projects is there. */
    var isAll by mutableStateOf(false)

    private val names = Moving(0.0)
    private val all = Moving(0.0)

    /** Where the line is with all names. Across the top that is farther for each project. */
    private val end = Moving(0.0)

    /** A finger that pushes the line back right now, and how far. */
    private var pushed: Double? = null

    /** How far it is out, from 0 to 1: with the names, and with all projects. */
    val now: Double get() = names.at
    val allNow: Double get() = all.at

    /** The same for whoever measures or composes. */
    var part by mutableDoubleStateOf(0.0)
        private set
    var allPart by mutableDoubleStateOf(0.0)
        private set
    var far by mutableDoubleStateOf(0.0)
        private set

    fun isOut(room: NavLineRoom): Boolean = if (room.isBeside) standsBeside else liesAbove

    fun go(
        out: Boolean,
        room: NavLineRoom,
    ) {
        if (!room.isBeside) {
            liesAbove = out
        } else if (out != standsBeside) {
            standsBeside = out
            onStays(out)
        }
    }

    /** On another screen, nothing lies above the page any more. */
    fun forget() {
        liesAbove = false
        isAll = false
        pushed = null
    }

    /** @param by how far a finger has pushed the line back, or nothing when it has let go. */
    fun push(
        by: Double?,
        room: NavLineRoom,
    ) {
        pushed = by
        if (by == null) return
        val (way, long) = if (isAll) all to room.allBase - room.nameBase(now) else names to end.at - room.base
        way.rest((1 - by / long).coerceIn(0.0, 1.0))
        tell()
    }

    /** Where the line is. */
    fun base(room: NavLineRoom): Double = room.nameBase(now).let { it + (room.allBase - it) * allNow }

    fun step(room: NavLineRoom) {
        if (pushed != null) return
        names.step(goal(room), NAV_STAYS_OUT)
        all.step(if (isAll) 1.0 else 0.0, NAV_STAYS_OUT)
        end.step(room.outBase, NAV_RUNS_ALONG)
    }

    fun isStill(room: NavLineRoom): Boolean =
        pushed != null ||
            names.isStill(goal(room), CLOSE) &&
            all.isStill(if (isAll) 1.0 else 0.0, CLOSE) &&
            end.isStill(room.outBase, close = 0.05)

    fun rest(room: NavLineRoom) {
        if (pushed == null) {
            names.rest(goal(room))
            all.rest(if (isAll) 1.0 else 0.0)
            end.rest(room.outBase)
        }
        tell()
    }

    /** One picture for whoever measures, after all the steps for it. */
    fun tell() {
        part = names.at
        allPart = all.at
        far = end.at
    }

    private fun goal(room: NavLineRoom) = if (isOut(room)) 1.0 else 0.0

    private fun NavLineRoom.nameBase(part: Double) = base + (end.at - base) * part

    private companion object {
        /** Closer than that is there. The line goes up to a thousand far. */
        const val CLOSE = 0.0002
    }
}
