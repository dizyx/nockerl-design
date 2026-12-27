/**
 * look.ts: what every page in this folder needs before the first part appears.
 */
import '@fontsource/outfit/100.css';
import '@fontsource/outfit/200.css';
import '@fontsource/outfit/300.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/400-italic.css';
import '@fontsource/space-mono/700.css';
import './page.css';

// Normally a font loads when the first letter needs it. In a test nothing may depend on how fast.
export const fonts = Promise.all([...document.fonts].map((font) => font.load()));
