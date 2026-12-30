/**
 * Self-contained, copy-pasteable & iframe-embeddable Test Engine package.
 * Zero imports outside `src/test-engine/`.
 */

// Types
export * from './types';

// Core (pure, framework-agnostic logic)
export * from './core/languages';
export * from './core/mathParser';
export * from './core/richText';
export * from './core/scoring';
export * from './core/proctoring';
export * from './core/protocol';
export * from './core/controller';

// UI Components (React)
export { ExamEngineView, type ExamEngineFinishPayload, type ExamEngineViewProps } from './components/ExamEngineView';
export { DiagramRenderer } from './components/DiagramRenderer';
export { MathText } from './components/MathText';

// Standalone Iframe Host
export { EmbedTestHost, type EmbedTestHostProps } from './embed/EmbedTestHost';
