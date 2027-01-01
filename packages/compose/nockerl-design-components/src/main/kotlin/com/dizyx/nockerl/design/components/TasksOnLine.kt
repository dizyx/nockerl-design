package com.dizyx.nockerl.design.components

import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/*
 * A whole project as one line. What is done stands at the left as mountains, then comes a peak for each task that somebody works
 * on, and what nobody has begun lies ahead. Where everything stands is worked out here, and `NockerlTaskRange` draws it. The web
 * has the same numbers, and the same table in its tests. Everything is in dp.
 */

/** A task that somebody works on. It is as high as its sign, from 0 to 1. */
internal data class TaskAtWork(
    val id: String,
    val rise: Double,
    val isReview: Boolean = false,
    val waits: Boolean = false,
)

/** All that the line of a project shows. */
internal data class TasksToShow(
    val running: List<TaskAtWork>,
    val done: Int,
    val todo: Int,
    val backlog: Int,
) {
    companion object {
        /** Whoever works on something, and then whatever waits for a look. The ones that nobody has listed come last. */
        fun of(
            tasks: List<NockerlTask>,
            more: NockerlTaskCounts,
        ): TasksToShow {
            fun running(
                state: NockerlTaskState,
                besides: Int,
            ): List<TaskAtWork> {
                val isReview = state == NockerlTaskState.IN_REVIEW
                return allOf(tasks)
                    .filter { it.state == state }
                    .map { TaskAtWork("task ${it.id}", riseOf(state, it.itsSteps), isReview, it.isWaiting) } +
                    List(maxOf(0, besides)) { TaskAtWork("$state $it", riseOf(state), isReview) }
            }
            val counts = countOf(tasks, more)
            return TasksToShow(
                running =
                    running(NockerlTaskState.IN_PROGRESS, more.inProgress) +
                        running(NockerlTaskState.IN_REVIEW, more.inReview),
                done = counts.done,
                todo = counts.todo,
                backlog = counts.backlog,
            )
        }
    }
}

internal data class TaskMountain(
    val x: Double,
    val high: Double,
)

/** @property id the one that it shows. With very many it stands for the ones behind it, too. */
internal data class TaskPeak(
    val id: String,
    val x: Double,
    val high: Double,
    val isReview: Boolean,
    val waits: Boolean,
)

/**
 * Where everything stands on the line of a project.
 *
 * @property small how small the peaks are, 1 when all of them have enough room.
 * @property worked where the work ends.
 * @property todo where what is to do ends. After that comes the backlog.
 */
internal data class TasksOnLine(
    val mountains: List<TaskMountain>,
    val peaks: List<TaskPeak>,
    val small: Double,
    val worked: Double,
    val todo: Double,
) {
    companion object {
        /** How high the drawing is, and where the line lies. */
        const val HIGH = 62f
        const val BASE = 58f

        /** How wide a mountain and a peak are to each side of their top, for a height of 1. */
        const val MOUNTAIN = 0.57
        const val PEAK = 0.45

        /** So high a task in review is. */
        const val HIGHEST = 49.0

        fun of(
            all: TasksToShow,
            wide: Double,
        ): TasksOnLine {
            val rooms = Rooms.of(all, wide)
            val small = smallOf(all.running.size, rooms.runs)
            val worked = rooms.done + rooms.runs
            return TasksOnLine(
                mountains = mountainsOf(all.done, rooms.done),
                peaks = peaksOf(all.running, rooms, small),
                small = small,
                worked = worked,
                todo = worked + rooms.todo,
            )
        }

        /** Mountains that have no room get closer and smaller. From 12 on, one of them stands for several. */
        private fun mountainsOf(
            done: Int,
            room: Double,
        ): List<TaskMountain> {
            val many = min(done, max(1, floor(room / 12).toInt()))
            if (many == 0) return emptyList()
            val size = (room / many / 30).coerceIn(0.72, 1.0)
            // The heights say nothing. They are the same each time, and no two beside each other are alike.
            val drawn = List(many) { size * (24 + 24 * ((it * 0.618034 + 0.21) % 1)) }
            val fits = min(1.0, room / (2 * MOUNTAIN * max(1.0, drawn.max())))
            val highs = drawn.map { it * fits }
            if (many == 1) return listOf(TaskMountain(room / 2, highs.single()))
            val from = MOUNTAIN * highs.first()
            val to = room - MOUNTAIN * highs.last()
            return highs.mapIndexed { i, high -> TaskMountain(from + (to - from) * i / (many - 1), high) }
        }

        /** Below that, one peak stands for several. */
        private fun peaksIn(
            running: Int,
            room: Double,
        ): Int = min(running, max(1, floor(room / 16).toInt()))

        /** Peaks get smaller, all of them in the same measure, so that one can still compare them. */
        private fun smallOf(
            running: Int,
            room: Double,
        ): Double = if (running == 0) 1.0 else min(1.0, room / peaksIn(running, room) / 46)

        private fun peaksOf(
            running: List<TaskAtWork>,
            rooms: Rooms,
            small: Double,
        ): List<TaskPeak> {
            val many = peaksIn(running.size, rooms.runs)
            return List(many) { i ->
                val mine = running.subList(i * running.size / many, (i + 1) * running.size / many)
                TaskPeak(
                    id = mine.first().id,
                    x = rooms.done + rooms.runs / many * (i + 0.5),
                    high = HIGHEST * small * mine.sumOf { it.rise } / mine.size,
                    isReview = mine.any { it.isReview },
                    waits = mine.any { it.waits },
                )
            }
        }
    }
}

/** How much of the width each part of the line gets, or wants. */
private data class Rooms(
    val done: Double,
    val runs: Double,
    val todo: Double,
    val backlog: Double,
) {
    val all: Double get() = done + runs + todo + backlog

    /** One of [this] and one of the [other] become one, for each part. */
    private fun with(
        other: Rooms,
        one: (Double, Double) -> Double,
    ) = Rooms(one(done, other.done), one(runs, other.runs), one(todo, other.todo), one(backlog, other.backlog))

    companion object {
        fun of(
            all: TasksToShow,
            wide: Double,
        ): Rooms {
            val (running, done, todo, backlog) = all
            val many = running.size
            val least =
                Rooms(
                    done = min(30.0 * done, wide * 0.25),
                    runs = min(24.0 * many, wide * 0.45),
                    todo = if (todo > 0) 24.0 else 0.0,
                    backlog = if (backlog > 0) 24.0 else 0.0,
                )
            val wants =
                Rooms(30.0 * done, 44.0 * many, max(least.todo, 18.0 * todo), max(least.backlog, 18.0 * backlog))
            val free = wide - wants.all
            if (free >= 0) return wants.spread(free, todo, backlog, wide)
            // Too narrow for that. Each one keeps what it needs at least, and whoever still wants more gets more of the rest.
            val rest = wide - least.all
            if (rest < 0) return least.with(least) { one, _ -> one * wide / least.all }
            return least.with(wants) { one, wanted -> one + rest * (wanted - one) / (wants.all - least.all) }
        }

        /** Everybody has room, and the rest lies ahead. When nothing lies ahead, the work goes from edge to edge. */
        private fun Rooms.spread(
            free: Double,
            todo: Int,
            backlog: Int,
            wide: Double,
        ): Rooms {
            val ahead = todo + backlog
            if (ahead > 0) {
                return copy(todo = this.todo + free * todo / ahead, backlog = this.backlog + free * backlog / ahead)
            }
            val larger = if (all > 0) wide / all else 0.0
            return copy(done = done * larger, runs = runs * larger)
        }
    }
}
