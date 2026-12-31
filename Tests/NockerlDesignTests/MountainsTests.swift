// The mountains of NockerlPeakChart. The first tests have the same values as the ones for the web and for Android, so the
// same month gives the same mountains everywhere.
import SwiftUI
import XCTest

@testable import NockerlDesign

final class MountainsTests: XCTestCase {
    private let days: [Double] = [
        31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 5, 52, 47, 90, 64, 73, 18, 11, 58, 96, 77, 69, 102, 34, 15, 81, 54,
    ]

    private func high(_ value: Double, top: Double, height: CGFloat) -> CGFloat {
        MountainLine.high(value, top: top, height: height, hasWords: height >= MountainLine.withWords)
    }

    private func slope(_ height: CGFloat, _ wide: CGFloat, _ many: Int) -> CGFloat {
        MountainLine.slope(height: height, wide: wide, many: many, hasWords: height >= MountainLine.withWords)
    }

    func testTheHighestHasRoomForItsNumberAndAZeroIsNoMountain() {
        XCTAssertEqual(high(102, top: 102, height: 132), 108)
        XCTAssertEqual(high(0, top: 102, height: 132), 0)
        XCTAssertEqual(high(0, top: 0, height: 132), 0)
        XCTAssertEqual(high(1, top: 1000, height: 132), 5.1, accuracy: 0.05)
        // A small one is as high as its drawing.
        XCTAssertEqual(high(52, top: 52, height: 26), 25.4, accuracy: 0.001)
        XCTAssertEqual(high(0, top: 52, height: 26), 0)
        XCTAssertEqual(high(1, top: 1000, height: 26), 3, accuracy: 0.05)
        // Nothing is higher than the drawing, also with a `max` that is too small.
        XCTAssertEqual(high(300, top: 100, height: 132), 108)
    }

    func testTheFirstBeginsAndTheLastEndsWithTheLine() {
        let highs = days.map { high($0, top: 102, height: 110) }
        let middles = MountainLine.middles(highs, wide: 395, slope: slope(110, 395, 30))
        XCTAssertEqual(middles[0], highs[0] / 2, accuracy: 0.001)
        XCTAssertEqual(middles[29], 395 - highs[29] / 2, accuracy: 0.001)
        let steps = zip(middles, middles.dropFirst()).map { $1 - $0 }
        XCTAssertEqual(steps.max()!, steps.min()!, accuracy: 0.001)
    }

    func testWithManyInLittleRoomAllAreSteeper() {
        XCTAssertEqual([slope(110, 395, 30), slope(110, 395, 24), slope(80, 171, 24)], [0.5, 0.5, 0.5])
        XCTAssertEqual(slope(26, 132, 14), 0.42)
        XCTAssertEqual(slope(132, 168, 30), 0.23, accuracy: 0.005)
    }

    func testTheFirstAndTheLastNameAreAlwaysThere() {
        func names(_ wide: CGFloat, _ many: Int, _ each: CGFloat) -> [Int] {
            let there = MountainLine.namesThere(many: many, wide: wide)
            let middles = (0..<many).map { CGFloat($0) * wide / CGFloat(many - 1) }
            return MountainLine.namesWithRoom(there, widths: there.map { _ in each }, middles: middles, wide: wide)
        }
        XCTAssertEqual(names(395, 30, 38), [0, 15, 29])
        XCTAssertEqual(names(395, 24, 38), [0, 12, 23])
        XCTAssertEqual(names(168, 30, 38), [0, 29])
        XCTAssertEqual(names(760, 30, 38), [0, 7, 15, 22, 29])
        XCTAssertEqual(names(168, 30, 150), [0, 29])
    }

    // MARK: Only here

    func testAsHighAsItsPlaceAndLowOnesHaveNoWords() {
        // The same month in a card of 352, on the web 132 high down to its line.
        let plan = MountainsPlan(values: days, max: nil, size: CGSize(width: 352, height: 158))
        XCTAssertTrue(plan.hasWords)
        XCTAssertEqual(plan.low, 132)
        XCTAssertEqual(plan.highs[25], 108)
        XCTAssertTrue(MountainsPlan(values: days, max: nil, size: CGSize(width: 352, height: 74)).hasWords)
        let row = MountainsPlan(values: days, max: nil, size: CGSize(width: 120, height: 24))
        XCTAssertFalse(row.hasWords)
        XCTAssertEqual(row.highs[25], 23.4, accuracy: 0.001)
        XCTAssertEqual(row.low, 23.4, accuracy: 0.001)
    }

    func testNoFootGoesBeyondTheLineAndEveryPlaceBelongsToOne() {
        let sets: [[Double]] = [
            days, [1, 90] + days, days + [100, 1], [102] + days + [102], [0, 0, 102] + days.map { _ in 0 }, days.map { _ in 7 },
            // On the web and on Android, so few are peaks in one line.
            [3], [3, 7], [9, 9, 9], [0, 5, 0, 5, 0], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        ]
        for values in sets {
            for wide: CGFloat in [40, 168, 224, 395, 760] {
                for height: CGFloat in [20, 90, 158, 400] {
                    let plan = MountainsPlan(values: values, max: nil, size: CGSize(width: wide, height: height))
                    let what = "\(values.count) in \(wide) x \(height)"
                    for (high, x) in zip(plan.highs, plan.middles) {
                        XCTAssertGreaterThan(x - plan.slope * high, -0.01, what)
                        XCTAssertLessThan(x + plan.slope * high, wide + 0.01, what)
                    }
                    let steps = zip(plan.middles, plan.middles.dropFirst()).map { $1 - $0 }
                    XCTAssertTrue(steps.allSatisfy { $0 > 0 }, "\(what): two stand at the same place")
                    XCTAssertEqual(plan.rooms.reduce(0, +), wide, accuracy: 0.001, what)
                    XCTAssertEqual(plan.rooms.count, values.count, what)
                }
            }
        }
    }

    func testNothingToShow() {
        let none = MountainsPlan(values: [], max: nil, size: CGSize(width: 352, height: 158))
        XCTAssertTrue(none.highs.isEmpty && none.middles.isEmpty && none.rooms.isEmpty)
        // A place that isn't there yet, as SwiftUI asks it sometimes.
        let nowhere = MountainsPlan(values: days, max: nil, size: .zero)
        XCTAssertTrue((nowhere.highs + nowhere.middles + nowhere.rooms).allSatisfy { $0.isFinite && $0 >= 0 })
    }

    func testAMonthMovesToOneWithOtherDays() {
        // Halfway between two lists that are not equally long.
        let (one, two) = (MountainHeights(all: [10, 20, 30]), MountainHeights(all: [20, 0]))
        var way = two - one
        way.scale(by: 0.5)
        XCTAssertEqual((one + way).all, [15, 10, 15])
        XCTAssertEqual((one + .zero).all, one.all)
        XCTAssertEqual(MountainHeights(all: [3, 4]).magnitudeSquared, 25)
    }

    func testWhatVoiceOverSaysOfTheWholeGraph() throws {
        let peaks = [
            NockerlPeak(id: "a", label: "Monday", value: 12), NockerlPeak(id: "b", label: "Tuesday", value: 2967),
            NockerlPeak(id: "c", label: "Monday", value: 8, said: "8 GB"),
        ]
        let chart = NockerlPeakChart(peaks: peaks, accessibilityLabel: "Messages", valueFormat: { "\(Int($0)) messages" })
            .makeChartDescriptor()
        XCTAssertEqual(chart.title, "Messages")
        XCTAssertEqual(chart.series.first?.dataPoints.count, 3)
        // Two of them have the same name, and each one still has a place of its own.
        let days = try XCTUnwrap(chart.xAxis as? AXNumericDataAxisDescriptor)
        XCTAssertEqual((0...2).map { days.valueDescriptionProvider(Double($0)) }, ["Monday", "Tuesday", "Monday"])
        let values = try XCTUnwrap(chart.yAxis)
        XCTAssertEqual(values.range, 0...2967)
        XCTAssertEqual([12, 2967, 8].map(values.valueDescriptionProvider), ["12 messages", "2967 messages", "8 GB"])
        // Without anything there is still a range.
        let none = NockerlPeakChart(peaks: [], accessibilityLabel: "Messages").makeChartDescriptor()
        XCTAssertEqual(none.yAxis?.range, 0...1)
    }

    #if os(macOS)
    @MainActor
    func testTheLineGoesFromOneEndToTheOther() throws {
        guard #available(macOS 13, *) else { throw XCTSkip("needs macOS 13 to draw a view") }
        let peaks = days.enumerated().map { NockerlPeak(id: "\($0)", label: "Day \($0 + 1)", value: $1) }
        for theme in [ColorScheme.dark, .light] {
            let chart = NockerlPeakChart(peaks: peaks, accessibilityLabel: "Messages")
                .frame(width: 352)
                .fixedSize()
                .background(NockerlPalette.resolve(theme).cardSurface1)
                .environment(\.colorScheme, theme)
            let picture = try Pixels(chart)
            // It takes 158 where nothing says how high it is.
            XCTAssertEqual([picture.wide, picture.high], [352, 158])
            let cyan = try Pixels(NockerlPalette.resolve(theme).accentPrimary.frame(width: 3, height: 3)).color(at: 1, 1)
            func isLine(_ x: Int, _ y: Int) -> Bool {
                // A foot of a mountain is below it, and the edge of the line lets a little of that through.
                zip(picture.color(at: x, y), cyan).allSatisfy { abs(Int($0) - Int($1)) < 30 }
            }
            XCTAssertTrue([1, 120, 350].allSatisfy { isLine($0, 131) }, "\(theme): the line has a gap")
            XCTAssertFalse(isLine(1, 120))
            // The highest one stands where the plan says so, and right below its tip it is no longer the ground.
            let plan = MountainsPlan(values: days, max: nil, size: CGSize(width: 352, height: 158))
            let x = Int(plan.middles[25])
            XCTAssertNotEqual(picture.color(at: x, 132 - 100), picture.color(at: 1, 32), "\(theme): no mountain")
        }
    }
    #endif
}
