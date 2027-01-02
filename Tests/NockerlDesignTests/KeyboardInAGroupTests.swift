#if os(macOS)
import AppKit
import SwiftUI
import XCTest

@testable import NockerlDesign

/// The keyboard in a group in which one thing is chosen. It is always at that one, Tab goes through the group in one step, and nothing
/// else in the window gets it by accident. Something that can have it stands above each group, because that is where it lands then.
@MainActor
final class KeyboardInAGroupTests: XCTestCase {
    private final class Chosen<Value>: ObservableObject {
        @Published var value: Value
        @Published var closed: Set<String> = []
        init(_ value: Value) { self.value = value }
    }

    private struct Grounds: View {
        @ObservedObject var chosen: Chosen<NockerlGround>
        let wide: CGFloat

        var body: some View {
            VStack {
                Text("Above").focusable()
                NockerlGroundChoice(selection: $chosen.value).frame(width: wide)
                Text("Below").focusable()
            }
            .environment(\._accessibilityReduceMotion, true)
        }
    }

    private struct Tabs: View {
        @ObservedObject var chosen: Chosen<String>
        let variant: NockerlTabsVariant
        private static let all = [
            NockerlTabItem(value: "one", label: "Overview"), NockerlTabItem(value: "two", label: "Activity"),
            NockerlTabItem(value: "off", label: "Archived", disabled: true), NockerlTabItem(value: "three", label: "Settings"),
        ]

        var body: some View {
            VStack {
                Text("Above").focusable()
                NockerlTabs(
                    tabs: Self.all.filter { !chosen.closed.contains($0.value) }, selection: $chosen.value, label: "Sections", variant: variant,
                    onClose: { value in
                        chosen.closed.insert(value)
                        if chosen.value == value { chosen.value = Self.all.first { !chosen.closed.contains($0.value) }!.value }
                    }
                ) { Text("The panel of \($0)") }
                Text("Below").focusable()
            }
        }
    }

    private var page: InAWindow!

    override func setUp() async throws {
        guard #available(macOS 14.0, *) else { throw XCTSkip("an arrow needs macOS 14") }
    }

    override func tearDown() async throws {
        page?.close()
        page = nil
    }

    private enum Key {
        case left, right, home, end, delete
        var letters: String {
            switch self {
            case .left: String(UnicodeScalar(NSLeftArrowFunctionKey)!)
            case .right: String(UnicodeScalar(NSRightArrowFunctionKey)!)
            case .home: String(UnicodeScalar(NSHomeFunctionKey)!)
            case .end: String(UnicodeScalar(NSEndFunctionKey)!)
            case .delete: "\u{7f}"
            }
        }
        var code: UInt16 {
            switch self {
            case .left: 123
            case .right: 124
            case .home: 115
            case .end: 119
            case .delete: 51
            }
        }
    }

    private func press(_ key: Key) throws { try page.type(key.letters, code: key.code) }

    /// What is chosen has the keyboard.
    private func expect(
        _ name: String, _ isChosen: Bool, _ what: String, file: StaticString = #filePath, line: UInt = #line
    ) {
        XCTAssertTrue(isChosen, "\(name) is chosen after \(what)", file: file, line: line)
        XCTAssertEqual(page.atKeyboard, name, "who has the keyboard after \(what)", file: file, line: line)
    }

    // MARK: - The choice of a ground, with strips beside each other and below each other

    func testTheKeyboardStaysInTheChoiceOfAGround() throws {
        for (wide, high) in [(760.0, 360.0), (380.0, 860.0)] as [(CGFloat, CGFloat)] {
            let chosen = Chosen(NockerlGround.plates)
            page = InAWindow(width: wide + 40, height: high) { Grounds(chosen: chosen, wide: wide) }
            try page.click("Twist")
            expect("Twist", chosen.value == .twist, "a click, \(wide) wide")
            try press(.right)
            expect("Needles", chosen.value == .needles, "an arrow after the click, \(wide) wide")
            try press(.left)
            expect("Twist", chosen.value == .twist, "an arrow back, \(wide) wide")
            try press(.end)
            expect("Ribbons", chosen.value == .ribbons, "End, \(wide) wide")
            try press(.right)
            expect("Plates", chosen.value == .plates, "an arrow at the end, \(wide) wide")
            try press(.left)
            try press(.home)
            expect("Plates", chosen.value == .plates, "Home, \(wide) wide")
            page.close()
        }
    }

    func testTabGoesThroughTheChoiceOfAGroundInOneStep() throws {
        let chosen = Chosen(NockerlGround.plates)
        page = InAWindow(width: 800, height: 360) { Grounds(chosen: chosen, wide: 760) }
        try page.click("Lines")
        try press(.right)
        try page.tab()
        XCTAssertEqual(page.atKeyboard, "Below")
        try page.tab(back: true)
        expect("Mountains", chosen.value == .mountains, "Tab back")
        try press(.right)
        expect("Terraces", chosen.value == .terraces, "an arrow after Tab")
        try page.tab(back: true)
        XCTAssertEqual(page.atKeyboard, "Above")
    }

    func testTheKeyboardFollowsAnAppThatChoosesByItself() throws {
        let chosen = Chosen(NockerlGround.plates)
        page = InAWindow(width: 800, height: 360) { Grounds(chosen: chosen, wide: 760) }
        try page.click("Lines")
        chosen.value = .needles
        page.settle()
        expect("Needles", true, "the app has chosen something")

        try page.tab()
        chosen.value = .paper
        page.settle()
        XCTAssertEqual(page.atKeyboard, "Below", "the app takes the keyboard from nobody")
    }

    func testVoiceOverGoesThroughTheGroundsInTheirOrder() throws {
        let chosen = Chosen(NockerlGround.lines)
        page = InAWindow(width: 800, height: 360) { Grounds(chosen: chosen, wide: 760) }
        _ = try page.heard("Lines")
        let all = NockerlGround.allCases.map(\.name)
        XCTAssertEqual(page.names.filter(all.contains), all, "each one once, and the chosen one between its neighbors")
    }

    // MARK: - Tabs

    func testVoiceOverGoesThroughTheTabsInTheirOrder() throws {
        let chosen = Chosen("two")
        page = InAWindow(width: 500, height: 300) { Tabs(chosen: chosen, variant: .underline) }
        XCTAssertEqual(try page.heard("Activity").actions.map(\.name), ["Close"], "the chosen one can be closed, too")
        let all = ["Overview", "Activity", "Archived", "Settings"]
        XCTAssertEqual(page.names.filter(all.contains), all + ["Activity"], "the last one is the panel, which has the name of its tab")
    }

    func testTheKeyboardStaysInTheTabs() throws {
        for variant in [NockerlTabsVariant.underline, .enclosed] {
            let chosen = Chosen("one")
            page = InAWindow(width: 500, height: 300) { Tabs(chosen: chosen, variant: variant) }
            // The first one scrolls, and the second one does not.
            if variant == .underline { XCTAssertTrue(try page.heard("Activity").press()) } else { try page.click("Activity") }
            page.settle()
            expect("Activity", chosen.value == "two", "a click, \(variant)")
            try press(.right)
            expect("Settings", chosen.value == "three", "an arrow after the click, past one that is off, \(variant)")
            try press(.left)
            expect("Activity", chosen.value == "two", "an arrow back, \(variant)")
            try press(.left)
            expect("Overview", chosen.value == "one", "one more, \(variant)")
            try press(.end)
            expect("Settings", chosen.value == "three", "End, \(variant)")
            try page.tab()
            XCTAssertEqual(page.atKeyboard, "Below", "Tab leaves the tabs in one step, \(variant)")
            try page.tab(back: true)
            expect("Settings", chosen.value == "three", "Tab back, \(variant)")
            try page.tab(back: true)
            XCTAssertEqual(page.atKeyboard, "Above", "and out at the top, \(variant)")
            page.close()
        }
    }

    func testTheKeyboardGoesToTheNextOneWhenATabIsClosed() throws {
        let chosen = Chosen("one")
        page = InAWindow(width: 500, height: 300) { Tabs(chosen: chosen, variant: .enclosed) }
        try page.click("Activity")
        try press(.delete)
        XCTAssertEqual(chosen.closed, ["two"])
        expect("Overview", chosen.value == "one", "Delete")
        try press(.right)
        expect("Settings", chosen.value == "three", "an arrow after Delete")
    }
}
#endif
