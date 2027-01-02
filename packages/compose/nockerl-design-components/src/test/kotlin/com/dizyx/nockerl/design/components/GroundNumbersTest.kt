package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.ground.SIZE
import com.dizyx.nockerl.design.components.ground.Shapes
import com.dizyx.nockerl.design.components.ground.View
import com.dizyx.nockerl.design.components.ground.Wave
import com.dizyx.nockerl.design.components.ground.buildGround
import com.dizyx.nockerl.design.tokens.NockerlGround
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import kotlin.math.abs

/**
 * Verifies every ground in all three views against `scripts/ground-numbers.json`, so Kotlin
 * produces the exact same triangle lists as TypeScript and Swift.
 */
class GroundNumbersTest {
    @Test
    fun `all eight grounds match ground-numbers json in all three views`() {
        val file = findGroundNumbersFile()
        val root = JsonParser(file.readText()).parseObject()
        val views = parseViews(root["views"] as List<*>)
        val groundsMap = root["grounds"] as Map<*, *>

        assertEquals(3, views.size)
        assertEquals(NockerlGround.entries.size, groundsMap.size)

        val shapes = Shapes()
        for (ground in NockerlGround.entries) {
            val key = ground.name.lowercase()
            val expectedViews = groundsMap[key] as List<*>
            assertEquals("$key view count", views.size, expectedViews.size)

            for (viewIndex in views.indices) {
                val view = views[viewIndex]
                val expected = expectedViews[viewIndex] as Map<*, *>
                val expectedMany = (expected["many"] as Number).toInt()
                val expectedSums = (expected["sums"] as List<*>).map { (it as Number).toDouble() }
                val expectedInOrder = (expected["inOrder"] as List<*>).map { (it as Number).toDouble() }
                val expectedCorners =
                    (expected["corners"] as List<*>).map { row ->
                        (row as List<*>).map { (it as Number).toDouble() }
                    }

                shapes.begin(view.dpr)
                buildGround(ground, shapes, view)

                assertEquals("$key view $viewIndex many", expectedMany, shapes.many)

                val sums = DoubleArray(SIZE)
                val inOrder = DoubleArray(SIZE)
                var sampleIndex = 0
                for (i in 0 until shapes.many) {
                    val base = i * SIZE
                    val weight = i % 97
                    for (k in 0 until SIZE) {
                        val value = shapes.all[base + k].toDouble()
                        sums[k] += value
                        inOrder[k] += value * weight
                    }
                    if (i % EVERY == 0) {
                        val wanted = expectedCorners[sampleIndex++]
                        for (k in 0 until SIZE) {
                            val actual = shapes.all[base + k].toDouble()
                            val diff = abs(actual - wanted[k])
                            assertTrue(
                                "$key view $viewIndex corner $i number $k: expected ${wanted[k]} got $actual (diff $diff)",
                                diff <= CORNER_TOLERANCE,
                            )
                        }
                    }
                }
                assertEquals("$key view $viewIndex sampled corners", expectedCorners.size, sampleIndex)

                for (k in 0 until SIZE) {
                    val sumDiff = abs(sums[k] - expectedSums[k])
                    assertTrue(
                        "$key view $viewIndex sums number $k: expected ${expectedSums[k]} got ${sums[k]} (diff $sumDiff)",
                        sumDiff <= SUM_TOLERANCE,
                    )
                    val orderDiff = abs(inOrder[k] - expectedInOrder[k])
                    assertTrue(
                        "$key view $viewIndex inOrder number $k: expected ${expectedInOrder[k]} got ${inOrder[k]} (diff $orderDiff)",
                        orderDiff <= SUM_TOLERANCE,
                    )
                }
            }
        }
    }

    private fun parseViews(raw: List<*>): List<View> =
        raw.map { item ->
            val obj = item as Map<*, *>
            val waves =
                (obj["waves"] as List<*>)
                    .map { w ->
                        val wo = w as Map<*, *>
                        Wave(
                            x = (wo["x"] as Number).toDouble(),
                            y = (wo["y"] as Number).toDouble(),
                            age = (wo["age"] as Number).toDouble(),
                            much = (wo["much"] as Number).toDouble(),
                        )
                    }.toTypedArray()
            View(
                w = (obj["w"] as Number).toDouble(),
                h = (obj["h"] as Number).toDouble(),
                dpr = (obj["dpr"] as Number).toDouble(),
                time = (obj["time"] as Number).toDouble(),
                waves = waves,
            )
        }

    private fun findGroundNumbersFile(): File {
        var dir: File? = File(".").canonicalFile
        while (dir != null) {
            val candidate = File(dir, "scripts/ground-numbers.json")
            if (candidate.isFile) return candidate
            dir = dir.parentFile
        }
        error("Could not find scripts/ground-numbers.json above ${File(".").canonicalPath}")
    }

    /** Minimal JSON reader for ground-numbers.json so pure-JVM tests need no external JSON jar. */
    private class JsonParser(
        private val text: String,
    ) {
        private var pos = 0

        fun parseObject(): Map<String, Any?> {
            skipWhitespace()
            expect('{')
            val map = LinkedHashMap<String, Any?>()
            skipWhitespace()
            if (peek() == '}') {
                pos++
                return map
            }
            while (true) {
                skipWhitespace()
                val key = parseString()
                skipWhitespace()
                expect(':')
                val value = parseValue()
                map[key] = value
                skipWhitespace()
                when (peek()) {
                    ',' -> pos++
                    '}' -> {
                        pos++
                        return map
                    }
                    else -> error("Unexpected char '${peek()}' at $pos")
                }
            }
        }

        private fun parseArray(): List<Any?> {
            expect('[')
            val list = ArrayList<Any?>()
            skipWhitespace()
            if (peek() == ']') {
                pos++
                return list
            }
            while (true) {
                list.add(parseValue())
                skipWhitespace()
                when (peek()) {
                    ',' -> pos++
                    ']' -> {
                        pos++
                        return list
                    }
                    else -> error("Unexpected char '${peek()}' at $pos")
                }
            }
        }

        private fun parseValue(): Any? {
            skipWhitespace()
            return when (peek()) {
                '{' -> parseObject()
                '[' -> parseArray()
                '"' -> parseString()
                else -> parseNumber()
            }
        }

        private fun parseString(): String {
            expect('"')
            val start = pos
            while (text[pos] != '"') pos++
            val result = text.substring(start, pos)
            pos++
            return result
        }

        private fun parseNumber(): Double {
            val start = pos
            while (pos < text.length && text[pos] in "0123456789.-+eE") pos++
            return text.substring(start, pos).toDouble()
        }

        private fun skipWhitespace() {
            while (pos < text.length && text[pos] <= ' ') pos++
        }

        private fun peek(): Char = text[pos]

        private fun expect(ch: Char) {
            check(text[pos] == ch) { "Expected '$ch' at $pos, got '${text[pos]}'" }
            pos++
        }
    }

    private companion object {
        const val EVERY = 61
        const val CORNER_TOLERANCE = 0.0002
        const val SUM_TOLERANCE = 0.002
    }
}
