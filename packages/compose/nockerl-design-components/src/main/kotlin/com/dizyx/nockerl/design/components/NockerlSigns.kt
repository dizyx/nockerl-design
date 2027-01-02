package com.dizyx.nockerl.design.components

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.unit.dp

/*
 * The small signs that stand beside a word, as thin lines, the same ones as on the web. Material's
 * own set has only some of them, and those are solid.
 *
 * Lucide: check, triangle-alert, circle-x, square, clock, x, hand, ban, brain, chevron-down.
 * Lucide: scissors, cog, bot, git-branch, cpu, chevrons-down-up, copy, repeat, images, image-off, zap, corner-down-right.
 * Lucide: plus, search, rotate-cw, circle-check, alarm-clock, archive, flag, check-check, ellipsis, inbox, arrow-down.
 * Lucide: arrow-left, arrow-right, file, file-text, file-exclamation-point, file-question-mark, file-x, layout-grid, layers, undo-2.
 * Lucide: refresh-cw, maximize-2, minimize-2, pencil, mic, move, minus, external-link.
 * Feather: folder, message-square.
 */

/** Done, arrived, or fine. */
internal val CheckSign: ImageVector = sign("Check", CHECK_PATH)

/** The same with a thicker line, on a filled cyan circle. */
internal val BoldCheckSign: ImageVector = sign("BoldCheck", CHECK_PATH, thick = 2.2f)

/** The same with a thinner line, where it is alone in a table. */
internal val ThinCheckSign: ImageVector = sign("ThinCheck", CHECK_PATH, thick = 1.75f)

/** And with the thinnest one, before a name in a widget. */
internal val FineCheckSign: ImageVector = sign("FineCheck", CHECK_PATH, thick = 1.5f)

/** Not certain, or something to be careful with. */
internal val TriangleSign: ImageVector =
    sign(
        "Triangle",
        "m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3M12 9v4M12 17h.01",
    )

/** Somebody has stopped it. The square is empty. */
internal val SquareSign: ImageVector =
    sign("Square", "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z")

/** To press: this one is full, and stops something. */
internal val FullSquareSign: ImageVector =
    sign(
        name = "FullSquare",
        path = "M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z",
        isFull = true,
    )

/** It is not its turn yet. */
internal val ClockSign: ImageVector = sign("Clock", "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0ZM12 6v6l4 2")

/** Now. */
internal val BoltSign: ImageVector =
    sign(
        "Bolt",
        "M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63" +
            "l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z",
    )

/** At the next step. */
internal val CornerArrowSign: ImageVector = sign("CornerArrow", "m15 10 5 5-5 5M4 4v7a4 4 0 0 0 4 4h12")

/** Back to where it was. */
internal val UndoSign: ImageVector =
    sign("Undo", "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11")

/** All of it is as it was at the beginning. */
internal val RefreshSign: ImageVector =
    sign(
        "Refresh",
        "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5" +
            "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5",
        thick = 1.6f,
    )

/** It has failed. On something that can be pressed, it closes that or takes it away. */
internal val CrossSign: ImageVector = sign("Cross", CROSS_PATH)

/** The same with a thinner line, where it is alone before a name. */
internal val ThinCrossSign: ImageVector = sign("ThinCross", CROSS_PATH, thick = 1.75f)

/** In a red coin the line is thicker, or nobody would see it. */
internal val ThickCrossSign: ImageVector = sign("ThickCross", CROSS_PATH, thick = 2.6f)

/** The error of a code box, in front of its name. */
internal val CrossInCircleSign: ImageVector =
    sign("CrossInCircle", "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM15 9l-6 6M9 9l6 6")

/** It waits for somebody, and goes on after the answer. */
internal val HandSign: ImageVector = sign("Hand", HAND_PATH)

/** The same with a thinner line, where it is alone before a name. */
internal val ThinHandSign: ImageVector = sign("ThinHand", HAND_PATH, thick = 1.75f)

/** And with the thinnest one, before a name in a widget. */
internal val FineHandSign: ImageVector = sign("FineHand", HAND_PATH, thick = 1.5f)

/** Nobody allowed it. */
internal val BanSign: ImageVector = sign("Ban", "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0ZM4.9 4.9 19.1 19.1")

/** It thinks. */
internal val BrainSign: ImageVector =
    sign(
        "Brain",
        "M12 18V5M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4M17.7 6.3A3 3 0 1 0 12 5a3 3 0 1 0-5.7 1.3" +
            "M18 5.1a4 4 0 0 1 2.5 5.8M18 18a4 4 0 0 0 2-7.5M20 17.5a4 4 0 1 1-8 .5 4 4 0 1 1-8-.5" +
            "M6 18a4 4 0 0 1-2-7.5M6 5.1a4 4 0 0 0-2.5 5.8",
    )

/** A microphone, for voice input in a field for a prompt. */
internal val MicSign: ImageVector =
    sign(
        "Mic",
        "M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3",
        thick = 1.6f,
    )

/** It says something. */
internal val SpeechSign: ImageVector =
    sign("Speech", "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z")

/** Something was cut off. */
internal val ScissorsSign: ImageVector =
    sign(
        "Scissors",
        "M9 6a3 3 0 1 1-6 0a3 3 0 1 1 6 0ZM9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0Z" +
            "M8.1 8.1 12 12M20 4 8.1 15.9M14.8 14.8 20 20",
    )

/** It works on something. */
internal val CogSign: ImageVector =
    sign(
        "Cog",
        "M14 12a2 2 0 1 1-4 0a2 2 0 1 1 4 0ZM20 12a8 8 0 1 1-16 0a8 8 0 1 1 16 0Z" +
            "M11 10.3 7 3.3M11 13.7l-4 7M12 22v-2M12 2v2M14 12h8M17 20.7l-1-1.8M17 3.3l-1 1.8M2 12h2" +
            "M20.7 17l-1.8-1M20.7 7l-1.8 1M3.3 17l1.8-1M3.3 7l1.8 1",
    )

/** A subagent, and what it did. */
internal val RobotSign: ImageVector =
    sign(
        "Robot",
        "M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z" +
            "M12 8V4H8M2 14h2M20 14h2M15 13v2M9 13v2",
    )

/** Several that were started together. */
internal val BranchSign: ImageVector =
    sign("Branch", "M21 6a3 3 0 1 1-6 0a3 3 0 1 1 6 0ZM9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0ZM15 6a9 9 0 0 0-9 9V3")

/** The model. */
internal val ChipSign: ImageVector =
    sign(
        "Chip",
        "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" +
            "M9 8h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" +
            "M12 20v2M12 2v2M17 20v2M17 2v2M2 12h2M2 17h2M2 7h2M20 12h2M20 17h2M20 7h2M7 20v2M7 2v2",
    )

/** Opens something below it. */
internal val ChevronSign: ImageVector = sign("Chevron", "m6 9 6 6 6-6")

/** The same with a thinner line, at the end of a row. */
internal val ThinChevronSign: ImageVector = sign("ThinChevron", "m6 9 6 6 6-6", thick = 1.5f)

/** Leads down to the end of something, like a chat. */
internal val ArrowDownSign: ImageVector = sign("ArrowDown", "M12 5v14M19 12l-7 7-7-7")

/** Leads back to where somebody has come from. It stands beside thin words, so it is thinner than the others. */
internal val BackSign: ImageVector = sign("Back", "M19 12H5m7 7-7-7 7-7", thick = 1.5f)

/** Starts something, like a new session. */
internal val ArrowRightSign: ImageVector = sign("ArrowRight", ARROW_RIGHT_PATH)

/** A file has moved from its old name to a new one. */
internal val ThinArrowRightSign: ImageVector = sign("ThinArrowRight", ARROW_RIGHT_PATH, thick = 1.5f)

/** Changes a name in place. */
internal val PencilSign: ImageVector =
    sign(
        "Pencil",
        "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622" +
            "l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4",
        thick = 1.6f,
    )

/** Copies something, everywhere the same. */
internal val CopyTextSign: ImageVector =
    sign(
        name = "CopyText",
        path =
            "M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z" +
                "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2",
    )

/** Something between two others is folded up. */
internal val UnfoldSign: ImageVector = sign("Unfold", "m7 4 5 5 5-5M7 20l5-5 5 5")

/** It comes again. */
internal val RepeatSign: ImageVector =
    sign("Repeat", "m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3")

/** Several photos. */
internal val PhotosSign: ImageVector =
    sign(
        name = "Photos",
        path =
            "M18 22H4a2 2 0 0 1-2-2V6M8 2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" +
                "M14 8a2 2 0 1 1-4 0a2 2 0 1 1 4 0Zm8 5-1.3-1.3a2.4 2.4 0 0 0-3.4 0L11 18",
    )

/** A photo that is no longer there. */
internal val PhotoOffSign: ImageVector =
    sign(
        name = "PhotoOff",
        path =
            "M2 2l20 20M10.4 10.4a2 2 0 1 1-2.8-2.8M13.5 13.5 6 21M18 12l3 3" +
                "M3.6 3.6A2 2 0 0 0 3 5v14a2 2 0 0 0 2 2h14c.5 0 1-.2 1.4-.6M21 15V5a2 2 0 0 0-2-2H9",
    )

/** It can be tried again. */
internal val AgainSign: ImageVector =
    sign("Again", "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5")

/** Something new. It stands alone and is larger than the others here, so its lines are thinner. */
internal val PlusSign: ImageVector = sign("Plus", "M5 12h14M12 5v14", thick = 1.5f)

/** Finds something. It is as thin as the plus beside it. */
internal val SearchSign: ImageVector =
    sign("Search", "M19 11a8 8 0 1 1-16 0a8 8 0 1 1 16 0ZM21 21l-4.3-4.3", thick = 1.5f)

/** Somebody has read it. */
internal val ReadSign: ImageVector =
    sign("Read", "M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0ZM16 9l-5.5 5.5L8 12", thick = 1.5f)

/** A message of a timer. */
internal val AlarmSign: ImageVector =
    sign(
        "Alarm",
        "M20 13a8 8 0 1 1-16 0a8 8 0 1 1 16 0ZM12 9v4l2 2M5 3 2 6M22 6l-3-3M6.38 18.7 4 21M17.64 18.67 20 21",
        thick = 1.5f,
    )

/** It lies in the archive, or goes there. */
internal val ArchiveSign: ImageVector =
    sign(
        "Archive",
        "M3 3h18a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM4 8v11a2 2 0 0 0 2 2h12" +
            "a2 2 0 0 0 2-2V8M10 12h4",
        thick = 1.5f,
    )

/** It matters more than others. */
internal val FlagSign: ImageVector = sign("Flag", FLAG_PATH, thick = 1.75f)

/** It matters most. */
internal val FullFlagSign: ImageVector = sign("FullFlag", FLAG_PATH, isFull = true, thick = 1.75f)

/** Reads all of them at once. */
internal val TwoChecksSign: ImageVector =
    sign("TwoChecks", "M18 6 7 17l-5-5M22 10l-7.5 7.5L13 16", thick = 1.75f)

/** More that one can do. */
internal val DotsSign: ImageVector =
    sign(
        "Dots",
        "M13 12a1 1 0 1 1-2 0a1 1 0 1 1 2 0ZM20 12a1 1 0 1 1-2 0a1 1 0 1 1 2 0ZM6 12a1 1 0 1 1-2 0a1 1 0 1 1 2 0Z",
        thick = 1.5f,
    )

/** An inbox without anything in it. */
internal val TraySign: ImageVector =
    sign(
        "Tray",
        "M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89" +
            "A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z",
        thick = 1.5f,
    )

/** The thinnest one closes something with a large word in its head, or what lies above the app. */
internal val CloseSign: ImageVector = sign("Close", CROSS_PATH, thick = 1.5f)

/** Makes a card larger: two arrows pointing away from each other. */
internal val GrowSign: ImageVector = sign("Grow", "M15 3h6v6M21 3l-7 7M3 21l7-7M9 21H3v-6", thick = 1.5f)

/** It leads to the page of another site: a square that an arrow leaves at its top right. Lucide: external-link. */
internal val OutsideSign: ImageVector =
    sign(
        "Outside",
        "M14 5h5v5M19 5 10 14M19 13.5V18a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18V7a1.5 1.5 0 0 1 1.5-1.5H11",
        thick = 1.6f,
    )

/** Makes a card small again: two arrows pointing toward each other. */
internal val ShrinkSign: ImageVector = sign("Shrink", "M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7", thick = 1.5f)

/** Moves something to another place. */
internal val MoveSign: ImageVector =
    sign("Move", "M12 2v20M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M5 9l-3 3 3 3M9 5l3-3 3 3", thick = 1.5f)

/** Takes something away from a page. */
internal val MinusSign: ImageVector = sign("Minus", "M5 12h14", thick = 1.5f)

/** Everything: four squares. */
internal val AllSign: ImageVector =
    sign(
        "All",
        "M3 3${SQUARE}M14 3${SQUARE}M14 14${SQUARE}M3 14$SQUARE",
        thick = 1.5f,
    )

/** All projects of a group: three layers. */
internal val LayersSign: ImageVector =
    sign(
        "Layers",
        "M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" +
            "M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" +
            "M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17",
        thick = 1.5f,
    )

/** A folder, closed. */
internal val FolderSign: ImageVector =
    sign("Folder", "M4 6a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z")

/** The same, open: somebody has opened it, and what is in it stands below. */
internal val OpenFolderSign: ImageVector =
    sign(
        "OpenFolder",
        "M3 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2H6l-2 9M4 18h14l2-7H6z",
    )

/** A file whose language has no sign of its own. */
internal val SheetSign: ImageVector = sign("Sheet", "$SHEET$SHEET_FOLD M10 9H8M16 13H8M16 17H8", thick = 1.5f)

/** A file that nobody can see here: there is nothing in it, it is too large, it is no text, or it could not be loaded. */
internal val EmptySheetSign: ImageVector = sign("EmptySheet", SHEET + SHEET_FOLD)
internal val LargeSheetSign: ImageVector = sign("LargeSheet", "$SHEET M12 9v4M12 17h.01")
internal val OtherSheetSign: ImageVector = sign("OtherSheet", "$SHEET M12 17h.01M9.1 9a3 3 0 0 1 5.82 1c0 2-3 3-3 3")
internal val FailedSheetSign: ImageVector = sign("FailedSheet", "$SHEET$SHEET_FOLD M14.5 12.5l-5 5M9.5 12.5l5 5")

/** A sheet of paper, and its corner that is folded over. */
private const val SHEET =
    "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"
private const val SHEET_FOLD = "M14 2v5a1 1 0 0 0 1 1h5"

private const val SQUARE = "m1 0h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z"
private const val FLAG_PATH =
    "M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8" +
        "A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"
private const val ARROW_RIGHT_PATH = "M5 12h14m-7-7 7 7-7 7"
private const val CHECK_PATH = "M20 6 9 17l-5-5"
private const val CROSS_PATH = "M18 6 6 18M6 6l12 12"
private const val HAND_PATH =
    "M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6" +
        "a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"

/** A line of 2 in a box of 24. It has no color of its own: `Icon` gives it one. */
private fun sign(
    name: String,
    path: String,
    isFull: Boolean = false,
    thick: Float = 2f,
): ImageVector =
    ImageVector
        .Builder(name = name, defaultWidth = 24.dp, defaultHeight = 24.dp, viewportWidth = 24f, viewportHeight = 24f)
        .addPath(
            pathData = PathParser().parsePathString(path).toNodes(),
            fill = if (isFull) SolidColor(Color.Black) else null,
            stroke = SolidColor(Color.Black),
            strokeLineWidth = thick,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
