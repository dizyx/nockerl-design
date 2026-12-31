// NockerlPeakChart: a number for each day of a month, or for each hour of a day, as the mountains of the logo.
//
// The same part is on the web and on Android. There, up to ten values are peaks in one line with a name and a number at
// each. Here all of them are mountains, however many there are. The card, its title and its sum belong to the app.

import SwiftUI

/// One value of a ``NockerlPeakChart``.
public struct NockerlPeak: Identifiable, Equatable {
    /// What it is, different from all others.
    public let id: String
    /// Its name, such as "Dec 7".
    public let label: String
    /// How high it is.
    public let value: Double
    /// What stands there in place of the number, such as "8 GB".
    public let said: String?

    /// Create a value.
    public init(id: String, label: String, value: Double, said: String? = nil) {
        self.id = id
        self.label = label
        self.value = value
        self.said = said
    }
}

/// Many values as mountains on a line, in front of each other. The higher a mountain, the more there is.
///
/// Only the highest one has its number. When the mouse is over the graph, the line rises around the mountain below it, and
/// its name and its number stand above it. Names stand below the line as often as they have room, always the first and the
/// last one.
///
/// It is as wide and as high as its place. In one that is lower than 74 there are only the line and the mountains, without
/// words, so it fits into a row. Where the place says nothing, as in a `ScrollView`, it is 158 high.
///
/// ```swift
/// NockerlCard {
///     NockerlPeakChart(
///         peaks: days.map { NockerlPeak(id: $0.id, label: $0.name, value: $0.messages) },
///         accessibilityLabel: "Messages of the last 30 days"
///     )
///     .padding(NockerlSpace.space4)
/// }
/// ```
///
/// VoiceOver goes from one value to the next, and it can play all of them as a sound.
public struct NockerlPeakChart: View {
    private let peaks: [NockerlPeak]
    private let name: String
    private let max: Double?
    private let written: [String]

    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// The mountains rise out of the line as soon as the graph is there.
    @State private var isSeen = false
    /// The one below the mouse, and where the line has risen last. It sinks again at that place.
    @State private var over: Int?
    @State private var last = 0
    @State private var leftAt: Date?

    /// Create a graph.
    /// - Parameters:
    ///   - peaks: the values, from left to right.
    ///   - accessibilityLabel: what it shows, for VoiceOver, such as "Messages of the last 30 days".
    ///   - max: the value of a mountain that is as high as it can be. Without it, that is the largest one.
    ///   - valueFormat: makes the words out of a number. Without it, 2967 is "2,967".
    public init(
        peaks: [NockerlPeak],
        accessibilityLabel: String,
        max: Double? = nil,
        valueFormat: (Double) -> String = { $0.formatted() }
    ) {
        self.peaks = peaks
        self.name = accessibilityLabel
        self.max = max
        self.written = peaks.map { $0.said ?? valueFormat($0.value) }
    }

    public var body: some View {
        GeometryReader { room in
            let plan = MountainsPlan(values: peaks.map(\.value), max: max, size: room.size)
            MountainsDrawing(
                plan: plan,
                names: peaks.map(\.label),
                written: written,
                chosen: chosen,
                palette: .resolve(colorScheme),
                isDark: colorScheme == .dark,
                highs: MountainHeights(all: plan.highs),
                risen: isSeen || reduceMotion ? 1 : 0,
                around: plan.middles.indices.contains(place) ? plan.middles[place] : 0,
                rise: chosen.map { plan.highs[$0] } ?? 0
            )
            .animation(motion, value: isSeen)
            .animation(motion, value: peaks)
            .accessibilityLabel(name)
            .accessibilityChildren { rooms(of: plan) { Heard(peak: peaks[$0], written: written[$0]) } }
            .accessibilityChartDescriptor(self)
            .overlay(alignment: .leading) {
                if plan.hasWords {
                    rooms(of: plan) { i in
                        Color.clear.contentShape(Rectangle()).onHover { $0 ? point(at: i) : leave(i) }
                    }
                }
            }
        }
        .frame(idealHeight: Self.idealHeight)
        // From left to right in every language, as the time in it.
        .environment(\.layoutDirection, .leftToRight)
        .onAppear { isSeen = true }
    }

    /// One thing beside the other, each one as wide as the room of its mountain.
    private func rooms<Room: View>(of plan: MountainsPlan, @ViewBuilder _ room: @escaping (Int) -> Room) -> some View {
        HStack(spacing: 0) {
            ForEach(Array(zip(peaks.indices, plan.rooms)), id: \.0) { i, wide in room(i).frame(width: wide) }
        }
    }

    private var chosen: Int? { over.flatMap { peaks.indices.contains($0) ? $0 : nil } }
    private var place: Int { chosen ?? last }

    /// As fast as the peaks on the web and on Android, and it goes a very little too far first.
    private var motion: Animation? { reduceMotion ? nil : .spring(response: 0.307, dampingFraction: 0.9) }

    /// The line rises at this one. From one to the next, its peak goes along.
    private func point(at i: Int) {
        let isSinking = leftAt.map { Date().timeIntervalSince($0) < 0.4 } ?? false
        // Nothing is risen any more, so nobody sees that the peak goes to its new place.
        if over == nil, !isSinking { last = i }
        withAnimation(motion) {
            over = i
            last = i
        }
    }

    /// The mouse has left this one. When it is over the next one by then, that one has already said so.
    private func leave(_ i: Int) {
        DispatchQueue.main.async {
            guard over == i else { return }
            leftAt = Date()
            withAnimation(motion) { over = nil }
        }
    }

    /// The drawing is 132 high down to its line, as on the web and on Android.
    private static let idealHeight = 132 + MountainsPlan.below
}

/// What VoiceOver finds at the place of one mountain. Without a trait, macOS would not know what it is.
private struct Heard: View {
    let peak: NockerlPeak
    let written: String

    var body: some View {
        Rectangle()
            .accessibilityLabel(peak.label)
            .accessibilityValue(written)
            .accessibilityAddTraits(.isStaticText)
    }
}

/// VoiceOver can play all values as a sound, and describe them. A graph from Apple does that by itself.
extension NockerlPeakChart: AXChartDescriptorRepresentable {
    public func makeChartDescriptor() -> AXChartDescriptor {
        let top = Swift.max(max ?? 0, peaks.map(\.value).max() ?? 0, 1)
        return AXChartDescriptor(
            title: name,
            summary: nil,
            // By number and not by name, because two of them can have the same one.
            xAxis: AXNumericDataAxisDescriptor(
                title: "From left to right", range: 0...Double(Swift.max(1, peaks.count - 1)), gridlinePositions: []
            ) { at in
                let i = Int(at.rounded())
                return peaks.indices.contains(i) ? peaks[i].label : ""
            },
            yAxis: AXNumericDataAxisDescriptor(title: name, range: 0...top, gridlinePositions: []) { value in
                peaks.firstIndex { $0.value == value }.map { written[$0] } ?? value.formatted()
            },
            additionalAxes: [],
            series: [
                AXDataSeriesDescriptor(
                    name: name,
                    isContinuous: false,
                    dataPoints: peaks.enumerated().map { AXDataPoint(x: Double($0), y: $1.value, label: $1.label) }
                ),
            ]
        )
    }
}
