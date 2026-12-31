// The reader behind the docs gate. A page is only as right as what it is compared with.
import { expect, test } from 'bun:test';
import { mask, readKotlin, readSwift, type NativeApi } from './native-api.ts';

const kotlin = (src: string): NativeApi => { const api: NativeApi = new Map(); readKotlin(src, 'X.kt', api); return api; };
const swift = (src: string): NativeApi => { const api: NativeApi = new Map(); readSwift(src, 'X.swift', api); return api; };

test('mask blanks comments and strings and keeps every index', () => {
  const src = 'a("}") /* { /* nested */ ( */ b // )\nc("${x("}")}") d("""\n}""") e(\'{\')';
  const out = mask(src);
  expect(out.length).toBe(src.length);
  expect(out.split('\n').length).toBe(src.split('\n').length);
  expect(out.replace(/\s+/g, '')).toBe('a()bc()d()e()');
});

test('kotlin: parameters keep their types and defaults, also when those hold commas, arrows and brackets', () => {
  const api = kotlin(`package com.dizyx.nockerl.design.components
@Composable
fun <T> NockerlThing(
    /** Not a parameter: (a, b). */
    items: Map<String, List<T>>,
    onPick: (T, Int) -> Unit = { _, _ -> },
    label: String = "a, b",
    content: @Composable () -> Unit,
) { }`);
  expect(api.get('NockerlThing')!.signatures).toEqual([
    [
      { label: 'items', name: 'items', type: 'Map<String, List<T>>' },
      { label: 'onPick', name: 'onPick', type: '(T, Int) -> Unit', default: '{ _, _ -> }' },
      { label: 'label', name: 'label', type: 'String', default: '"a, b"' },
      { label: 'content', name: 'content', type: '@Composable () -> Unit' },
    ],
  ]);
});

test('kotlin: overloads are kept apart, and private or internal declarations are left out', () => {
  const api = kotlin(`package p
fun NockerlDot(color: Color) {}
fun NockerlDot(status: Status) {}
private fun NockerlHelper(x: Int) {}
internal object NockerlSecret { val A = 1 }
fun Modifier.nockerlShadow(depth: Dp = 1.dp): Modifier = this
fun AnnotatedString.Builder.appendNockerlName(name: String) {}`);
  expect(api.get('NockerlDot')!.signatures.map((s) => s[0]!.name)).toEqual(['color', 'status']);
  expect(api.has('NockerlHelper')).toBe(false);
  expect(api.has('NockerlSecret')).toBe(false);
  expect(api.get('nockerlShadow')!.signatures[0]![0]!.default).toBe('1.dp');
  expect(api.get('appendNockerlName')!.signatures[0]![0]!.type).toBe('String');
});

test('kotlin: enum entries and object members are members', () => {
  const api = kotlin(`package p
enum class NockerlSize(val diameter: Dp) { SMALL(1.dp), LARGE(2.dp), ; fun half() = diameter / 2 }
object NockerlDefaults { val Gap = 4.dp
    private val Hidden = 1 }`);
  expect([...api.get('NockerlSize')!.members].sort()).toEqual(['LARGE', 'SMALL', 'diameter', 'half']);
  expect([...api.get('NockerlDefaults')!.members]).toEqual(['Gap']);
});

test('swift: the label is what a caller writes, and the name is what the table shows', () => {
  const api = swift(`public struct NockerlSlider: View {
    public init(_ label: String, value: Binding<Double>, in bounds: ClosedRange<Double> = 0...1,
                @ViewBuilder icon: () -> some View, action: @escaping (Int) -> Void = { _ in }) {}
    init(secret: Int) {}
}`);
  expect(api.get('NockerlSlider')!.signatures).toEqual([
    [
      { label: '', name: 'label', type: 'String' },
      { label: 'value', name: 'value', type: 'Binding<Double>' },
      { label: 'in', name: 'bounds', type: 'ClosedRange<Double>', default: '0...1' },
      { label: 'icon', name: 'icon', type: '() -> some View' },
      { label: 'action', name: 'action', type: '@escaping (Int) -> Void', default: '{ _ in }' },
    ],
  ]);
});

test('swift: cases are members, a case inside a switch is not, and extensions add to the type', () => {
  const api = swift(`public enum NockerlTone: Equatable {
    case light, dark
    case custom(Color)
    var hue: Int { switch self { case .light: return 1; default: return 0 } }
}
public extension NockerlTone { static let house = NockerlTone.dark }
extension View { public func nockerlGlow(radius: CGFloat = 2) -> some View { self }
    func nockerlHidden() {} }`);
  expect([...api.get('NockerlTone')!.members].sort()).toEqual(['custom', 'dark', 'house', 'light']);
  expect(api.get('nockerlGlow')!.signatures[0]![0]!.default).toBe('2');
  expect(api.has('nockerlHidden')).toBe(false);
});

test('swift: a declaration behind a compiler condition is still found', () => {
  const api = swift(`#if os(macOS)
public struct NockerlMac: View { public init(size: CGFloat = 1) {} }
#endif`);
  expect(api.get('NockerlMac')!.signatures[0]![0]!.name).toBe('size');
});
