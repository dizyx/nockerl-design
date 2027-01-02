package com.dizyx.nockerl.design.components

import android.graphics.Bitmap
import android.graphics.BlendMode
import android.graphics.Canvas
import android.graphics.ColorSpace
import android.graphics.Mesh
import android.graphics.MeshSpecification
import android.graphics.Paint
import android.graphics.RectF
import android.os.Build
import androidx.annotation.RequiresApi
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import com.dizyx.nockerl.design.components.ground.SIZE
import com.dizyx.nockerl.design.components.ground.STILL
import com.dizyx.nockerl.design.components.ground.Shapes
import com.dizyx.nockerl.design.components.ground.View
import com.dizyx.nockerl.design.components.ground.buildGround
import com.dizyx.nockerl.design.components.ground.fill
import com.dizyx.nockerl.design.tokens.NockerlGround
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import kotlin.math.floor

/**
 * Hardware renderer for Android 14+ (API 34+): builds an [android.graphics.Mesh] from [Shapes] in
 * a persistent direct [FloatBuffer] (safe to run on a background thread) and draws a built [Mesh]
 * on the main thread by setting only the `base` color uniform and calling `drawMesh`.
 *
 * Each vertex carries 6 floats: `(x, y)` in points, `gray` offset, `solid` opacity, and `(inside,
 * also)` distances to two smooth edges. Fragment shading matches `fill.ts` (`dot` noise on pixel
 * centers, premultiplied alpha).
 */
@RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
internal class GroundMeshDrawer {
    private var buffer: FloatBuffer = allocate(INITIAL_FLOATS)
    private val bounds = RectF()
    private val paint =
        Paint().apply {
            isAntiAlias = false
            isDither = false
        }

    /** Copies [shapes] into the persistent direct buffer and builds one immutable [Mesh]. */
    fun buildMesh(
        shapes: Shapes,
        widthPx: Float,
        heightPx: Float,
        dpr: Float,
    ): Mesh? {
        val spec = specification ?: return null
        val vertexCount = shapes.many
        if (vertexCount <= 0 || widthPx <= 0f || heightPx <= 0f) return null
        val floatCount = vertexCount * SIZE
        if (buffer.capacity() < floatCount) {
            var next = buffer.capacity()
            while (next < floatCount) next *= 2
            buffer = allocate(next)
        }
        buffer.clear()
        buffer.put(shapes.all, 0, floatCount)
        buffer.flip()
        bounds.set(0f, 0f, widthPx, heightPx)
        val mesh = Mesh(spec, Mesh.TRIANGLES, buffer, vertexCount, bounds)
        mesh.setFloatUniform("dpr", dpr)
        return mesh
    }

    /** Draws a pre-built [mesh] on the main thread. A color change updates only the uniform. */
    fun drawMesh(
        canvas: Canvas,
        mesh: Mesh,
        baseR: Float,
        baseG: Float,
        baseB: Float,
    ) {
        mesh.setFloatUniform("base", baseR, baseG, baseB)
        // BlendMode.DST passes the mesh's premultiplied fragment output straight to the canvas
        // (ignoring Paint color), then composites with Paint's default SRC_OVER.
        canvas.drawMesh(mesh, BlendMode.DST, paint)
    }

    /** Convenience for building and drawing in one call. */
    fun draw(
        canvas: Canvas,
        shapes: Shapes,
        widthPx: Float,
        heightPx: Float,
        dpr: Float,
        baseR: Float,
        baseG: Float,
        baseB: Float,
    ): Boolean {
        val mesh = buildMesh(shapes, widthPx, heightPx, dpr) ?: return false
        drawMesh(canvas, mesh, baseR, baseG, baseB)
        return true
    }

    private companion object {
        const val INITIAL_FLOATS = SIZE * 3 * 2048

        const val VERTEX_SHADER =
            "uniform float dpr;\n" +
                "Varyings main(const Attributes k) {\n" +
                "    Varyings v;\n" +
                "    v.position = k.place * dpr;\n" +
                "    v.data = k.look;\n" +
                "    return v;\n" +
                "}"

        const val FRAGMENT_SHADER =
            "uniform float dpr;\n" +
                "uniform float3 base;\n" +
                "float dotNoise(float2 p) {\n" +
                "    float a = 0.06711056 * p.x + 0.00583715 * p.y;\n" +
                "    float b = 52.9829189 * fract(a);\n" +
                "    return fract(b);\n" +
                "}\n" +
                "float2 main(const Varyings v, out float4 color) {\n" +
                "    float2 p = floor(v.position) + 0.5;\n" +
                "    float a = v.data.y * clamp(min(v.data.z, v.data.w) * dpr + 0.5, 0.0, 1.0);\n" +
                "    float3 rgb = saturate(base + v.data.x + (dotNoise(p) - 0.5) / 255.0);\n" +
                "    color = float4(rgb * a, a);\n" +
                "    return v.position;\n" +
                "}"

        fun allocate(floats: Int): FloatBuffer =
            ByteBuffer
                .allocateDirect(floats * Float.SIZE_BYTES)
                .order(ByteOrder.nativeOrder())
                .asFloatBuffer()

        val specification: MeshSpecification? by lazy {
            runCatching {
                MeshSpecification.make(
                    arrayOf(
                        MeshSpecification.Attribute(MeshSpecification.TYPE_FLOAT2, 0, "place"),
                        MeshSpecification.Attribute(MeshSpecification.TYPE_FLOAT4, 2 * Float.SIZE_BYTES, "look"),
                    ),
                    SIZE * Float.SIZE_BYTES,
                    arrayOf(
                        MeshSpecification.Varying(MeshSpecification.TYPE_FLOAT2, "position"),
                        MeshSpecification.Varying(MeshSpecification.TYPE_FLOAT4, "data"),
                    ),
                    VERTEX_SHADER,
                    FRAGMENT_SHADER,
                    ColorSpace.get(ColorSpace.Named.SRGB),
                    MeshSpecification.ALPHA_TYPE_PREMULTIPLIED,
                )
            }.getOrNull()
        }
    }
}

/** Shared single-thread daemon executor for off-main-thread ground arithmetic and Mesh building. */
internal object GroundWorker {
    val executor: ExecutorService by lazy {
        Executors.newSingleThreadExecutor { runnable ->
            Thread(runnable, "nockerl-ground").apply { isDaemon = true }
        }
    }
}

/**
 * Software fallback for Android < 14, Robolectric, previews, and offscreen bitmaps: rasterizes one
 * still frame at [STILL] via [fill] and caches the [ImageBitmap] until size, density, base color,
 * or ground changes.
 */
internal class GroundStillCache {
    private var cachedWidth: Int = 0
    private var cachedHeight: Int = 0
    private var cachedDpr: Double = 0.0
    private var cachedBaseArgb: Int = 0
    private var cachedGround: NockerlGround? = null
    private var cachedBitmap: ImageBitmap? = null
    private val stillView = View(time = STILL)

    fun get(
        shapes: Shapes,
        ground: NockerlGround,
        widthPx: Int,
        heightPx: Int,
        dpr: Double,
        baseArgb: Int,
        baseR: Double,
        baseG: Double,
        baseB: Double,
    ): ImageBitmap? {
        if (widthPx <= 0 || heightPx <= 0 || dpr <= 0.0) return null
        val existing = cachedBitmap
        if (
            existing != null &&
            cachedWidth == widthPx &&
            cachedHeight == heightPx &&
            cachedDpr == dpr &&
            cachedBaseArgb == baseArgb &&
            cachedGround == ground
        ) {
            return existing
        }
        val w = widthPx / dpr
        val h = heightPx / dpr
        stillView.w = w
        stillView.h = h
        stillView.dpr = dpr
        stillView.time = STILL
        stillView.waveCount = 0
        shapes.begin(dpr)
        buildGround(ground, shapes, stillView)
        val pixels = fill(shapes, w, h, dpr, baseR, baseG, baseB)
        val wide = floor(w * dpr + 0.5).toInt()
        val high = floor(h * dpr + 0.5).toInt()
        if (wide <= 0 || high <= 0) return null
        val bitmap = Bitmap.createBitmap(pixels, wide, high, Bitmap.Config.ARGB_8888).asImageBitmap()
        cachedWidth = widthPx
        cachedHeight = heightPx
        cachedDpr = dpr
        cachedBaseArgb = baseArgb
        cachedGround = ground
        cachedBitmap = bitmap
        return bitmap
    }
}
