// GroundMetal: one shared Metal device, command queue, pipeline, and serial render queue for all
// grounds in an app. Compiles the single shader from source on first use and draws each picture in
// one draw call from the corner buffer produced by `Ground.Shapes`.

#if canImport(Metal) && os(macOS)
import CoreGraphics
import Foundation
import Metal
import QuartzCore

/// Optional convex quad clip in logical points (used by slanted strips when AppKit views are not
/// clipped by a SwiftUI shape). Four half-planes plus optional rounding on the outer corners of `rect`.
struct GroundClipSpec: Equatable, Sendable {
    var plane0: SIMD4<Float>
    var plane1: SIMD4<Float>
    var plane2: SIMD4<Float>
    var plane3: SIMD4<Float>
    var planeCount: Int
    var rect: SIMD4<Float>
    var cornerRadius: Float
    var corners: SIMD4<Float> // (topLeft, topRight, bottomRight, bottomLeft), 1 if rounded

    static let none = GroundClipSpec(
        plane0: .zero, plane1: .zero, plane2: .zero, plane3: .zero,
        planeCount: 0,
        rect: .zero,
        cornerRadius: 0,
        corners: .zero
    )

    /// Builds a 4-plane clip from four clockwise vertices `(p0, p1, p2, p3)` in top-down points.
    static func quad(
        _ p0: CGPoint, _ p1: CGPoint, _ p2: CGPoint, _ p3: CGPoint,
        rect: CGRect, cornerRadius: CGFloat,
        roundTL: Bool, roundTR: Bool, roundBR: Bool, roundBL: Bool
    ) -> GroundClipSpec {
        func plane(_ a: CGPoint, _ b: CGPoint) -> SIMD4<Float> {
            // For clockwise points in top-down coordinates, interior lies to the right of (a -> b):
            // normal pointing inward is (-(b.y - a.y), b.x - a.x).
            let dx = Double(b.x - a.x)
            let dy = Double(b.y - a.y)
            let len = hypot(dx, dy)
            guard len > 1e-6 else { return SIMD4<Float>(0, 0, 1e6, 0) }
            let nx = -dy / len
            let ny = dx / len
            let d = -(nx * Double(a.x) + ny * Double(a.y))
            return SIMD4<Float>(Float(nx), Float(ny), Float(d), 0)
        }
        return GroundClipSpec(
            plane0: plane(p0, p1), plane1: plane(p1, p2), plane2: plane(p2, p3), plane3: plane(p3, p0),
            planeCount: 4,
            rect: SIMD4<Float>(Float(rect.minX), Float(rect.minY), Float(rect.maxX), Float(rect.maxY)),
            cornerRadius: Float(cornerRadius),
            corners: SIMD4<Float>(roundTL ? 1 : 0, roundTR ? 1 : 0, roundBR ? 1 : 0, roundBL ? 1 : 0)
        )
    }
}

/// Snapshot of everything needed to render one ground frame on the render queue.
struct GroundRenderJob: Sendable {
    let ground: NockerlGround
    /// Pixel dimensions of the target drawable.
    let pixelWidth: Int
    let pixelHeight: Int
    /// Screen scale (pixels per point) of the drawable.
    let screenScale: Double
    /// Effective draw scale (`screenScale * zoom`) for triangle density and dithering.
    let drawScale: Double
    /// Logical width and height passed to the ground generator (in ground points).
    let logicalWidth: Double
    let logicalHeight: Double
    let time: Double
    let waves: [Ground.Wave]
    let baseR: Double
    let baseG: Double
    let baseB: Double
    let clip: GroundClipSpec
}

/// Thread-safe pool of reusable shared `MTLBuffer`s returned via command-buffer completion handlers.
private final class GroundBufferPool: @unchecked Sendable {
    private let lock = NSLock()
    private var available: [MTLBuffer] = []

    func acquire(device: MTLDevice, minBytes: Int) -> MTLBuffer? {
        lock.lock()
        var chosen: MTLBuffer?
        for i in 0..<available.count {
            if available[i].length >= minBytes {
                chosen = available.remove(at: i)
                break
            }
        }
        lock.unlock()
        if let chosen { return chosen }
        var cap = 65_536
        while cap < minBytes { cap *= 2 }
        return device.makeBuffer(length: cap, options: .storageModeShared)
    }

    func recycle(_ buffer: MTLBuffer) {
        lock.lock()
        if available.count < 24 {
            available.append(buffer)
        }
        lock.unlock()
    }
}

/// Shared Metal renderer for all grounds. All triangle generation and Metal encoding run on one
/// serial queue so `nextDrawable()` never blocks the main thread during playback.
final class GroundMetalEngine: @unchecked Sendable {
    static let shared: GroundMetalEngine? = GroundMetalEngine()

    private struct Uniforms {
        var pixels: SIMD2<Float>
        var dpr: Float
        var screenScale: Float
        var base: SIMD3<Float>
        var clipCount: Float
        var clipPlane0: SIMD4<Float>
        var clipPlane1: SIMD4<Float>
        var clipPlane2: SIMD4<Float>
        var clipPlane3: SIMD4<Float>
        var clipRect: SIMD4<Float>
        var clipCorners: SIMD4<Float>
        var clipCornerRadius: Float
        var pad0: Float = 0
        var pad1: Float = 0
        var pad2: Float = 0
    }

    private static let shaderSource = """
    #include <metal_stdlib>
    using namespace metal;

    struct Uniforms {
        float2 pixels;
        float dpr;
        float screenScale;
        float3 base;
        float clipCount;
        float4 clipPlane0;
        float4 clipPlane1;
        float4 clipPlane2;
        float4 clipPlane3;
        float4 clipRect;
        float4 clipCorners;
        float clipCornerRadius;
        float pad0;
        float pad1;
        float pad2;
    };

    struct Vertex {
        packed_float2 place;
        packed_float2 tone;
        packed_float2 near;
    };

    struct Out {
        float4 position [[position]];
        float2 tone;
        float2 near;
    };

    vertex Out groundVertex(uint vid [[vertex_id]],
                            const device Vertex *verts [[buffer(0)]],
                            constant Uniforms &u [[buffer(1)]]) {
        Vertex v = verts[vid];
        Out o;
        o.position = float4(float2(v.place) * u.dpr / u.pixels * float2(2.0, -2.0) + float2(-1.0, 1.0), 0.0, 1.0);
        o.tone = float2(v.tone);
        o.near = float2(v.near);
        return o;
    }

    static inline float dither(float2 p) {
        return fract(52.9829189 * fract(dot(p, float2(0.06711056, 0.00583715))));
    }

    fragment float4 groundFragment(Out in [[stage_in]],
                                   constant Uniforms &u [[buffer(1)]]) {
        if (u.clipCount > 0.5) {
            float2 pt = in.position.xy / u.screenScale;
            float dist = u.clipPlane0.x * pt.x + u.clipPlane0.y * pt.y + u.clipPlane0.z;
            dist = min(dist, u.clipPlane1.x * pt.x + u.clipPlane1.y * pt.y + u.clipPlane1.z);
            dist = min(dist, u.clipPlane2.x * pt.x + u.clipPlane2.y * pt.y + u.clipPlane2.z);
            dist = min(dist, u.clipPlane3.x * pt.x + u.clipPlane3.y * pt.y + u.clipPlane3.z);
            if (u.clipCornerRadius > 0.0) {
                float r = u.clipCornerRadius;
                if (u.clipCorners.x > 0.5 && pt.x < u.clipRect.x + r && pt.y < u.clipRect.y + r) {
                    dist = min(dist, r - length(pt - float2(u.clipRect.x + r, u.clipRect.y + r)));
                }
                if (u.clipCorners.y > 0.5 && pt.x > u.clipRect.z - r && pt.y < u.clipRect.y + r) {
                    dist = min(dist, r - length(pt - float2(u.clipRect.z - r, u.clipRect.y + r)));
                }
                if (u.clipCorners.z > 0.5 && pt.x > u.clipRect.z - r && pt.y > u.clipRect.w - r) {
                    dist = min(dist, r - length(pt - float2(u.clipRect.z - r, u.clipRect.w - r)));
                }
                if (u.clipCorners.w > 0.5 && pt.x < u.clipRect.x + r && pt.y > u.clipRect.w - r) {
                    dist = min(dist, r - length(pt - float2(u.clipRect.x + r, u.clipRect.w - r)));
                }
            }
            if (dist < 0.0) discard_fragment();
        }
        float a = in.tone.y * clamp(min(in.near.x, in.near.y) * u.dpr + 0.5, 0.0, 1.0);
        float n = dither(in.position.xy);
        float3 rgb = u.base + in.tone.x + (n - 0.5) / 255.0;
        return float4(rgb * a, a);
    }
    """

    let device: MTLDevice
    let commandQueue: MTLCommandQueue
    let pipeline: MTLRenderPipelineState
    let renderQueue = DispatchQueue(label: "com.dizyx.nockerl.ground.render", qos: .userInteractive)

    // Owned exclusively by `renderQueue`.
    private let shapes = Ground.Shapes()
    private let bufferPool = GroundBufferPool()

    /// Optional timing hook for benchmarks: `(arithmeticMs, gpuMs, corners)`.
    var onFrameMeasured: ((Double, Double, Int) -> Void)?

    private init?() {
        guard let device = MTLCreateSystemDefaultDevice(),
              let queue = device.makeCommandQueue(),
              let library = try? device.makeLibrary(source: Self.shaderSource, options: nil),
              let vs = library.makeFunction(name: "groundVertex"),
              let fs = library.makeFunction(name: "groundFragment") else {
            return nil
        }
        let desc = MTLRenderPipelineDescriptor()
        desc.vertexFunction = vs
        desc.fragmentFunction = fs
        let att = desc.colorAttachments[0]!
        att.pixelFormat = .bgra8Unorm
        att.isBlendingEnabled = true
        att.rgbBlendOperation = .add
        att.alphaBlendOperation = .add
        att.sourceRGBBlendFactor = .one
        att.destinationRGBBlendFactor = .oneMinusSourceAlpha
        att.sourceAlphaBlendFactor = .one
        att.destinationAlphaBlendFactor = .oneMinusSourceAlpha
        guard let pipeline = try? device.makeRenderPipelineState(descriptor: desc) else {
            return nil
        }
        self.device = device
        self.commandQueue = queue
        self.pipeline = pipeline
    }

    private func makeUniforms(_ job: GroundRenderJob) -> Uniforms {
        Uniforms(
            pixels: SIMD2<Float>(Float(job.pixelWidth), Float(job.pixelHeight)),
            dpr: Float(job.drawScale),
            screenScale: Float(job.screenScale),
            base: SIMD3<Float>(Float(job.baseR), Float(job.baseG), Float(job.baseB)),
            clipCount: Float(job.clip.planeCount),
            clipPlane0: job.clip.plane0,
            clipPlane1: job.clip.plane1,
            clipPlane2: job.clip.plane2,
            clipPlane3: job.clip.plane3,
            clipRect: job.clip.rect,
            clipCorners: job.clip.corners,
            clipCornerRadius: job.clip.cornerRadius
        )
    }

    /// Renders one frame into `layer` on `renderQueue`. When `synchronous` is true (used only for
    /// initial display or live window resize), presents inside the active transaction so nothing
    /// stretches or flashes blank.
    func render(to layer: CAMetalLayer, job: GroundRenderJob, synchronous: Bool, completion: (() -> Void)? = nil) {
        guard job.pixelWidth > 0, job.pixelHeight > 0 else {
            completion?()
            return
        }
        let work = { [self] in
            defer { completion?() }
            renderOnQueue(to: layer, job: job, synchronous: synchronous)
        }

        if synchronous {
            renderQueue.sync(execute: work)
        } else {
            renderQueue.async(execute: work)
        }
    }

    private func renderOnQueue(to layer: CAMetalLayer, job: GroundRenderJob, synchronous: Bool) {
        let arithStart = CFAbsoluteTimeGetCurrent()
        shapes.begin(job.drawScale)
        job.ground.make(shapes, Ground.Place(
            w: job.logicalWidth,
            h: job.logicalHeight,
            dpr: job.drawScale,
            time: job.time,
            waves: job.waves
        ))
        let arithMs = (CFAbsoluteTimeGetCurrent() - arithStart) * 1000.0
        let vertexCount = shapes.many
        let byteCount = vertexCount * Ground.size * MemoryLayout<Float>.stride

        guard let drawable = layer.nextDrawable() else { return }
        let tex = drawable.texture
        let pass = MTLRenderPassDescriptor()
        let color = pass.colorAttachments[0]!
        color.texture = tex
        color.loadAction = .clear
        color.storeAction = .store
        if job.clip.planeCount > 0 {
            color.clearColor = MTLClearColor(red: 0, green: 0, blue: 0, alpha: 0)
        } else {
            color.clearColor = MTLClearColor(red: job.baseR, green: job.baseG, blue: job.baseB, alpha: 1)
        }

        guard let cmd = commandQueue.makeCommandBuffer(),
              let enc = cmd.makeRenderCommandEncoder(descriptor: pass) else { return }

        var bufferToRecycle: MTLBuffer?
        if vertexCount > 0, byteCount > 0, let buf = bufferPool.acquire(device: device, minBytes: byteCount) {
            memcpy(buf.contents(), shapes.all, byteCount)
            var uniforms = makeUniforms(job)
            // Always match the actual drawable texture dimensions so nothing stretches on resize.
            uniforms.pixels = SIMD2<Float>(Float(tex.width), Float(tex.height))
            enc.setRenderPipelineState(pipeline)
            enc.setVertexBuffer(buf, offset: 0, index: 0)
            enc.setVertexBytes(&uniforms, length: MemoryLayout<Uniforms>.stride, index: 1)
            enc.setFragmentBytes(&uniforms, length: MemoryLayout<Uniforms>.stride, index: 1)
            enc.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: vertexCount)
            bufferToRecycle = buf
        }
        enc.endEncoding()

        let pool = bufferPool
        let hook = onFrameMeasured
        if bufferToRecycle != nil || hook != nil {
            cmd.addCompletedHandler { cb in
                if let buf = bufferToRecycle { pool.recycle(buf) }
                if let hook {
                    let gpuMs = (cb.gpuEndTime - cb.gpuStartTime) * 1000.0
                    hook(arithMs, gpuMs, vertexCount)
                }
            }
        }

        if synchronous {
            cmd.commit()
            cmd.waitUntilScheduled()
            drawable.present()
        } else {
            cmd.present(drawable)
            cmd.commit()
        }
    }

    /// Renders one ground into an offscreen `.bgra8Unorm` texture and returns RGBA bytes, for tests
    /// that compare Metal output pixel-by-pixel against `Ground.fill` and for bitmap display caching.
    func renderOffscreen(
        ground: NockerlGround,
        w: Double, h: Double, dpr: Double,
        time: Double, waves: [Ground.Wave] = [],
        baseR: Double, baseG: Double, baseB: Double,
        zoom: Double = 1.0,
        logicalSize: CGSize? = nil,
        clip: GroundClipSpec = .none
    ) -> [UInt8]? {
        let pw = Int((w * dpr + 0.5).rounded(.down))
        let ph = Int((h * dpr + 0.5).rounded(.down))
        guard pw > 0, ph > 0 else { return nil }

        let texDesc = MTLTextureDescriptor.texture2DDescriptor(
            pixelFormat: .bgra8Unorm, width: pw, height: ph, mipmapped: false
        )
        texDesc.usage = [.renderTarget, .shaderRead]
        texDesc.storageMode = .shared
        guard let texture = device.makeTexture(descriptor: texDesc) else { return nil }

        let lw = logicalSize.map { Double($0.width) } ?? w
        let lh = logicalSize.map { Double($0.height) } ?? h
        let drawScale = dpr * zoom
        let job = GroundRenderJob(
            ground: ground,
            pixelWidth: pw, pixelHeight: ph,
            screenScale: dpr, drawScale: drawScale,
            logicalWidth: lw / zoom, logicalHeight: lh / zoom,
            time: time, waves: waves,
            baseR: baseR, baseG: baseG, baseB: baseB,
            clip: clip
        )

        var ok = false
        renderQueue.sync {
            shapes.begin(drawScale)
            ground.make(shapes, Ground.Place(w: lw / zoom, h: lh / zoom, dpr: drawScale, time: time, waves: waves))
            let vertexCount = shapes.many
            let byteCount = vertexCount * Ground.size * MemoryLayout<Float>.stride
            let pass = MTLRenderPassDescriptor()
            let color = pass.colorAttachments[0]!
            color.texture = texture
            color.loadAction = .clear
            color.storeAction = .store
            if clip.planeCount > 0 {
                color.clearColor = MTLClearColor(red: 0, green: 0, blue: 0, alpha: 0)
            } else {
                color.clearColor = MTLClearColor(red: baseR, green: baseG, blue: baseB, alpha: 1)
            }

            guard let cmd = commandQueue.makeCommandBuffer(),
                  let enc = cmd.makeRenderCommandEncoder(descriptor: pass) else { return }

            var buf: MTLBuffer?
            if vertexCount > 0, byteCount > 0, let acquired = bufferPool.acquire(device: device, minBytes: byteCount) {
                memcpy(acquired.contents(), shapes.all, byteCount)
                var uniforms = makeUniforms(job)
                enc.setRenderPipelineState(pipeline)
                enc.setVertexBuffer(acquired, offset: 0, index: 0)
                enc.setVertexBytes(&uniforms, length: MemoryLayout<Uniforms>.stride, index: 1)
                enc.setFragmentBytes(&uniforms, length: MemoryLayout<Uniforms>.stride, index: 1)
                enc.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: vertexCount)
                buf = acquired
            }
            enc.endEncoding()
            cmd.commit()
            cmd.waitUntilCompleted()
            if let buf { bufferPool.recycle(buf) }
            ok = cmd.error == nil
        }
        guard ok else { return nil }

        var bgra = [UInt8](repeating: 0, count: pw * ph * 4)
        texture.getBytes(&bgra, bytesPerRow: pw * 4, from: MTLRegionMake2D(0, 0, pw, ph), mipmapLevel: 0)
        // Swizzle BGRA to RGBA so it matches `Ground.fill`.
        var rgba = [UInt8](repeating: 0, count: bgra.count)
        var i = 0
        while i < bgra.count {
            rgba[i] = bgra[i + 2]
            rgba[i + 1] = bgra[i + 1]
            rgba[i + 2] = bgra[i]
            rgba[i + 3] = bgra[i + 3]
            i += 4
        }
        return rgba
    }
}
#endif
