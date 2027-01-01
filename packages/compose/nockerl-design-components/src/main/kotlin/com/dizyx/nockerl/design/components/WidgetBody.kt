package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable

/**
 * Draws what stands in a [NockerlWidget] when it comes as plain data. Where a thing leads, and what a word looks like as a
 * sign, knows only the app.
 *
 * @param title what a screen reader calls a graph.
 * @param picture loads a picture of the body.
 * @param onOpen called with the `id` that a server has sent for a row, a line or a picture.
 * @param canOpen whether that leads somewhere.
 */
@Composable
internal fun WidgetBody(
    body: NockerlWidgetBody,
    title: String,
    picture: (@Composable (src: String) -> Unit)?,
    onOpen: ((id: String) -> Unit)?,
    canOpen: (id: String) -> Boolean,
) {
    fun leads(id: String): Boolean = sentId(id)?.let(canOpen) ?: false
    val opens: ((String) -> Unit)? = onOpen?.let { open -> { id -> sentId(id)?.let(open) } }
    when (body) {
        is NockerlWidgetBody.Peaks ->
            NockerlPeakChart(body.peaks, max = body.max, contentDescription = title, fillsHeight = true)

        is NockerlWidgetBody.Marks ->
            NockerlMarkLine(body.marks, body.from, body.to, contentDescription = title)

        is NockerlWidgetBody.Bars ->
            NockerlBarList(body.bars, max = body.max, more = body.more, fillsHeight = true)

        is NockerlWidgetBody.Rows ->
            NockerlWidgetRows(
                rows = body.rows.map { if (it.canOpen && !leads(it.id)) it.copy(canOpen = false) else it },
                lines = body.lines,
                more = body.more,
                onOpen = opens,
            )

        is NockerlWidgetBody.Table ->
            NockerlWidgetTable(
                rows = body.rows.map { if (it.canOpen && !leads(it.id)) it.copy(canOpen = false) else it },
                columns = body.columns,
                more = body.more,
                onOpen = opens,
            )

        is NockerlWidgetBody.Log -> WidgetLog(body, opens, ::leads)
        is NockerlWidgetBody.Words -> WidgetWords(body)
        is NockerlWidgetBody.Pictures -> WidgetPictures(body, picture, opens, ::leads)
    }
}
