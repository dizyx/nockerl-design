#if os(macOS)
import AppKit
import SwiftUI
import XCTest

@testable import NockerlDesign

/// A part that a mouse can use, VoiceOver and the keyboard can use, too.
@MainActor
final class PressTests: XCTestCase {
    private final class State: ObservableObject {
        @Published var value = "one"
        @Published var closed: [String] = []
        @Published var words = ""
    }

    private let state = State()

    // MARK: - VoiceOver

    private struct Tabs: View {
        @ObservedObject var state: State
        var closes = false

        var body: some View {
            VStack {
                NockerlTabs(
                    tabs: [
                        NockerlTabItem(value: "one", label: "Overview"), NockerlTabItem(value: "two", label: "Activity", count: 3),
                        NockerlTabItem(value: "off", label: "Archived", disabled: true), NockerlTabItem(value: "three", label: "Settings"),
                    ],
                    selection: $state.value, label: "Sections", onClose: closes ? { state.closed.append($0) } : nil
                ) { Text("The panel of \($0)") }
                TextField("", text: $state.words).accessibilityLabel("Below them")
            }
        }
    }

    private var page: InAWindow!

    override func tearDown() async throws {
        page?.close()
        page = nil
    }

    func testVoiceOverPressesATab() throws {
        page = InAWindow { Tabs(state: state) }
        XCTAssertTrue(try page.heard("Activity").isButton)
        XCTAssertTrue(try page.heard("Activity").press())
        XCTAssertEqual(state.value, "two")

        XCTAssertFalse(try page.heard("Archived").isButton, "it is turned off")
        XCTAssertFalse(try page.heard("Archived").press())
        XCTAssertEqual(state.value, "two")
    }

    func testTheXOfATabIsAnActionOfIt() throws {
        page = InAWindow { Tabs(state: state, closes: true) }
        let actions = try page.heard("Settings").actions
        XCTAssertEqual(actions.map(\.name), ["Close"])
        XCTAssertEqual(actions.first?.handler?(), true)
        XCTAssertEqual(state.closed, ["three"])
        XCTAssertEqual(state.value, "one", "it is closed, and not chosen")
    }

    func testATabWithoutAnXHasNoSuchAction() throws {
        page = InAWindow { Tabs(state: state) }
        XCTAssertEqual(try page.heard("Settings").actions.map(\.name), [])
    }

    func testVoiceOverPressesASegment() throws {
        page = InAWindow {
            NockerlSegmented(
                options: ["One", "Two", "Three"], selected: "One", label: { $0 }, segmentEnabled: { $0 != "Three" },
                onSelect: { [state] in state.value = $0 }
            )
        }
        XCTAssertTrue(try page.heard("Two").isButton)
        XCTAssertTrue(try page.heard("Two").press())
        XCTAssertEqual(state.value, "Two")

        XCTAssertFalse(try page.heard("Three").press(), "it is turned off")
        XCTAssertEqual(state.value, "Two")
    }

    func testVoiceOverPressesAStyleOfThePill() throws {
        var isOpen = true
        page = InAWindow {
            NockerlHudStyleDrawer(selector: NockerlHudStyleSelector(
                styles: [NockerlHudStyle(id: "plain", label: "Plain"), NockerlHudStyle(id: "mail", label: "Mail")], selectedID: "plain",
                isOpen: Binding(get: { isOpen }, set: { isOpen = $0 }), onSelect: { [state] in state.value = $0.id }
            ))
        }
        XCTAssertTrue(try page.heard("Mail").isButton)
        XCTAssertTrue(try page.heard("Mail").press())
        XCTAssertEqual(state.value, "mail")
        XCTAssertFalse(isOpen)
    }

    private struct Choice: View {
        @ObservedObject var state: State
        var body: some View {
            NockerlSelect(
                options: [
                    NockerlSelectOption(value: "one", label: "Oak"), NockerlSelectOption(value: "two", label: "Beech"),
                    NockerlSelectOption(value: "off", label: "Ash", disabled: true),
                ],
                selection: $state.value
            )
        }
    }

    func testVoiceOverPressesAnOptionOfAList() throws {
        page = InAWindow { Choice(state: state) }
        XCTAssertTrue(try page.heard("Oak").press())
        page.settle(0.5)
        XCTAssertFalse(try page.heard("Ash").press(), "it is turned off")
        XCTAssertTrue(try page.heard("Beech").press())
        XCTAssertEqual(state.value, "two")
    }

    // MARK: - The keyboard

    func testOnlyALetterIsForTheTabsAndEveryOtherKeyForTheWindow() throws {
        guard #available(macOS 14, *) else { throw XCTSkip("the tabs take no keys there") }
        page = InAWindow { Tabs(state: state) }
        // The tabs come first, and the field below them has a cursor.
        for _ in 0 ..< 2 where page.window.firstResponder === page.window || page.editor != nil {
            page.window.selectNextKeyView(nil)
            page.settle()
        }

        try page.type("s", code: 1)
        XCTAssertEqual(state.value, "three", "a letter jumps to its tab, or this test shows nothing")
        XCTAssertEqual(page.window.left, [])

        try page.type("\t", code: 48)
        try page.type("\u{19}", code: 48, with: .shift)
        try page.type("\u{1B}", code: 53)
        try page.type("w", code: 13, with: .command)
        XCTAssertEqual(page.window.left, ["\t", "\u{19}", "\u{1B}", "w"], "Tab leads on, Escape closes, and with Command it is for a menu")
        XCTAssertEqual(state.value, "three")
    }

    func testWhatALetterIs() {
        XCTAssertEqual(nockerlTypedLetter("s"), "s")
        XCTAssertEqual(nockerlTypedLetter("S", .shift), "s")
        XCTAssertEqual(nockerlTypedLetter("ü"), "ü")
        XCTAssertEqual(nockerlTypedLetter("4"), "4")
        for key in ["\t", "\u{19}", "\u{1B}", "\r", ",", "", "ab"] { XCTAssertNil(nockerlTypedLetter(key), key.debugDescription) }
        for held in [EventModifiers.command, .control, .option, [.command, .shift]] { XCTAssertNil(nockerlTypedLetter("w", held)) }
    }

    // MARK: - The mouse

    /// Up to macOS 26, a line that lies over a field takes the click there at every fifth to tenth height.
    func testAClickInTheExactMiddleIsForTheField() {
        let heights = Array(20 ... 60)
        let grounds: [(String, (AnyView) -> AnyView)] = [
            ("a field", { AnyView($0.nockerlFieldWell()) }),
            ("a well", { AnyView($0.nockerlWell(.field)) }),
            ("a card", { AnyView($0.nockerlSurface()) }),
        ]
        for (name, on) in grounds {
            page = InAWindow(width: 300, height: 3000) {
                VStack {
                    ForEach(heights, id: \.self) { height in
                        on(AnyView(TextField("", text: .constant("")).textFieldStyle(.plain).frame(width: 200, height: CGFloat(height))))
                    }
                }
            }
            XCTAssertEqual(page.fields.count, heights.count)
            let lost = zip(heights, page.fields).filter { !page.isHitInItsMiddle($1) }.map(\.0)
            XCTAssertEqual(lost, [], "the line around \(name) takes the click at these heights")
            page.close()
        }
    }

    // MARK: - The gray words of the search

    private struct Search: View {
        @ObservedObject var state: State
        var body: some View { NockerlSearchField(text: $state.words, placeholder: "Words that reach far to the right") }
    }

    /// The words reach far to the right, and what these tests type does not.
    private func areTheWordsThere() throws -> Bool {
        let picture = try page.picture()
        let y = picture.pixelsHigh / 2
        func light(_ x: Int, _ y: Int) -> CGFloat { picture.colorAt(x: x, y: y)?.usingColorSpace(.sRGB)?.brightnessComponent ?? 0 }
        let ground = light(picture.pixelsWide * 9 / 10, y)
        return (picture.pixelsWide / 3 ..< picture.pixelsWide / 2).contains { x in
            (y - 20 ..< y + 20).contains { abs(light(x, $0) - ground) > 0.1 }
        }
    }

    private func compose(_ letters: String) throws {
        if page.editor == nil {
            page.window.makeFirstResponder(try XCTUnwrap(page.fields.first))
            page.settle()
        }
        try XCTUnwrap(page.editor).setMarkedText(
            letters, selectedRange: NSRange(location: (letters as NSString).length, length: 0), replacementRange: NSRange(location: NSNotFound, length: 0)
        )
        page.settle()
    }

    func testTheGrayWordsGoWhileALetterIsComposed() throws {
        page = InAWindow(width: 400, height: 60) { Search(state: state) }
        XCTAssertTrue(try areTheWordsThere())

        try compose("´")
        XCTAssertEqual(state.words, "", "the app doesn't know about it, or this test shows nothing")
        XCTAssertFalse(try areTheWordsThere(), "it is being composed")

        try compose("")
        XCTAssertTrue(try areTheWordsThere(), "somebody has given up")
    }
}
#endif
